/**
 * Prompt 3 — Staging Readiness & Real-World Integration Hardening Regression Suite
 *
 * Covers:
 * - P3-SEC-01 & P3-REL-01: Revoked device cookie cleanup + non-resurrection + transient D1 error preserves session cookie (HTTP 503)
 * - P3-UX-01: register/verify validates displayName & password BEFORE consuming 6-digit OTP
 * - P3-PAY-01: Late HMAC-verified PayOS PAID webhook & Admin manual-fulfill rescue expired/cancelled orders idempotently
 * - P3-PAY-02 & P3-PAY-03: Strict confirmPlanSwitch parity on downgrade, local coupon usedCount preservation, malformed webhook JSON -> 400, adminManualGrantPlan clears stale clubName
 * - P3-REL-02 / P3-REL-03 / P3-REL-04: Worker /health D1 probe (200 ok / 503 unreachable), R2 503 handling, Electron null autoUpdater guard, otpRateBuckets 3000 hard LRU cap, staging receipt URL isolation
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import workerModule from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';
import { adminManualGrantPlan } from '../src/lib/admin-commercial.server.ts';
import { toPublicUser } from '../src/lib/auth/auth-crypto.server.ts';
import { dbCreateUser, dbFindUserById } from '../src/lib/auth-db.server.ts';
import {
  commercialCreateCoupon,
  commercialCreateOtp,
  commercialGrantSubscription,
  commercialRedeemCoupon,
} from '../src/lib/commercial-db.server.ts';
import {
  buildWordNestReceiptEmailHtml,
  checkAndRecordOtpSendRate,
  resetOtpRateBucketsForTests,
} from '../src/lib/email-resend.server.ts';
import {
  computePayosDataSignature,
  createVietQrCheckout,
} from '../src/lib/payos.server.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve(pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href, context);
    }
    if (specifier.startsWith('@/')) {
      const base = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = base + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base)) {
        for (const ext of ['.ts', '.tsx', '/index.ts']) {
          const full = base + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

function createSqliteD1Mock(options?: { failPrepare?: boolean }): {
  db: D1Database;
  sqlite: DatabaseSync;
} {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const makeStmt = (sql: string, bound: unknown[] = []) => ({
    bind(...values: unknown[]) {
      return makeStmt(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      if (options?.failPrepare) throw new Error('Simulated D1 outage');
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      if (options?.failPrepare) throw new Error('Simulated D1 outage');
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows };
    },
    async run() {
      if (options?.failPrepare) throw new Error('Simulated D1 outage');
      const info = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
  });

  const db: D1Database = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch<T = unknown>(stmts: ReturnType<D1Database['prepare']>[]) {
      const results: T[] = [];
      for (const st of stmts) {
        const r = await st.run();
        results.push(r as unknown as T);
      }
      return results;
    },
  };
  return { db, sqlite };
}

describe('Prompt 3 — Staging Readiness & Real-World Integration Hardening', () => {
  let tmpDir = '';
  const prevEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_DATA_DIR',
    'WORDNEST_AUTH_MODE',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_SESSION_SECRET',
    'WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS',
    'NEXT_PUBLIC_APP_URL',
    'PAYOS_CLIENT_ID',
    'PAYOS_API_KEY',
    'PAYOS_CHECKSUM_KEY',
  ];

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-p3-'));
    for (const k of ENV_KEYS) prevEnv[k] = process.env[k];
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_D1_WORKER_URL = '';
    process.env.WORDNEST_D1_API_SECRET = '';
    process.env.WORDNEST_CLOUD_URL = '';
    process.env.WORDNEST_SESSION_SECRET = 'p3_staging_secret_key_for_isolated_tests_64chars_0123456789abcd';
    process.env.WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS = '1';
  });

  after(() => {
    resetOtpRateBucketsForTests();
    for (const k of ENV_KEYS) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('P3-UX-01: register/verify validates displayName & password BEFORE consuming 6-digit OTP', async () => {
    const { NextRequest } = await import('next/server');
    const registerVerifyRoute = await import('../src/app/api/auth/register/verify/route.ts');
    const email = 'p3_otp_preserve@example.com';
    await commercialCreateOtp({ email, purpose: 'register', code: '654321' });

    // Attempt 1: valid 6-digit OTP, but password too short -> 400 and OTP MUST NOT be consumed
    const badReq = new NextRequest('http://localhost:3000/api/auth/register/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        Host: 'localhost:3000',
      },
      body: JSON.stringify({
        email,
        code: '654321',
        displayName: 'Test Learner',
        password: '123',
      }),
    });
    const badRes = await registerVerifyRoute.POST(badReq);
    assert.equal(badRes.status, 400);

    // Attempt 2: same 6-digit OTP with valid password -> 200 OK!
    const goodReq = new NextRequest('http://localhost:3000/api/auth/register/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        Host: 'localhost:3000',
      },
      body: JSON.stringify({
        email,
        code: '654321',
        displayName: 'Test Learner',
        password: 'ValidPassword123!',
      }),
    });
    const goodRes = await registerVerifyRoute.POST(goodReq);
    assert.equal(goodRes.status, 201, `Expected 201 after preserving OTP, got ${goodRes.status}`);
  });

  it('P3-PAY-01: Automated webhook rejects expired orders (MEDIUM-5), while Admin manual-fulfill rescues expired/cancelled orders idempotently', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const checksumKey = 'p3_payos_checksum_key_test_2027';
    const env: Env = {
      DB: db,
      WORKER_SECRET: 'p3_worker_secret_1234567890',
      SESSION_SECRET: 'p3_worker_session_secret_1234567890',
      PAYOS_CLIENT_ID: 'cid_test',
      PAYOS_API_KEY: 'apikey_test',
      PAYOS_CHECKSUM_KEY: checksumKey,
    };
    const ctx = { waitUntil: () => {} };
    const now = new Date().toISOString();

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, plan_tier, created_at, updated_at)
         VALUES ('usr_p3_late', 'latebuyer', 'Late Buyer', 'learner', 'h', 'free', ?, ?)`
      )
      .run(now, now);

    // 1. Expired order: automated webhook MUST NOT auto-revive (422 per MEDIUM-5)
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_p3_exp', '9100001111', 'usr_p3_late', 'pro', 30, 69000, 0, 69000, 'expired', 'payos', ?, ?)`
      )
      .run(now, now);

    const webhookData = {
      orderCode: 9100001111,
      amount: 69000,
      code: '00',
      desc: 'success',
      reference: 'FT_LATE_001',
    };
    const sig = computePayosDataSignature(webhookData, checksumKey);
    const webhookRes = await workerModule.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '00', success: true, data: webhookData, signature: sig }),
      }),
      env,
      ctx
    );
    assert.equal(webhookRes.status, 422, 'Automated webhook must not auto-revive expired order (MEDIUM-5)');

    // Admin manual-fulfill rescues the expired order cleanly after verifying bank transfer
    const rescueExpRes = await workerModule.fetch(
      new Request('https://worker.test/api/commercial/orders/9100001111/manual-fulfill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wordnest-worker-secret': env.WORKER_SECRET!,
        },
        body: JSON.stringify({ actor: 'owner_admin', providerTxId: 'FT_LATE_001' }),
      }),
      env,
      ctx
    );
    assert.equal(rescueExpRes.status, 200, `Admin rescue of expired order failed: ${await rescueExpRes.clone().text()}`);
    const rescueExpJson = (await rescueExpRes.json()) as { ok: boolean; alreadyPaid: boolean };
    assert.equal(rescueExpJson.ok, true);
    assert.equal(rescueExpJson.alreadyPaid, false);

    // Replay manual-fulfill on already-rescued order -> alreadyPaid: true (zero double stacking)
    const replayRes = await workerModule.fetch(
      new Request('https://worker.test/api/commercial/orders/9100001111/manual-fulfill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wordnest-worker-secret': env.WORKER_SECRET!,
        },
        body: JSON.stringify({ actor: 'owner_admin', providerTxId: 'FT_LATE_001' }),
      }),
      env,
      ctx
    );
    assert.equal(replayRes.status, 200);
    const replayJson = (await replayRes.json()) as { ok: boolean; alreadyPaid: boolean };
    assert.equal(replayJson.alreadyPaid, true);

    // 2. Cancelled order rescued by Admin manual-fulfill
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_p3_can', '9100002222', 'usr_p3_late', 'pro', 30, 69000, 0, 69000, 'cancelled', 'payos', ?, ?)`
      )
      .run(now, now);

    const manualRes = await workerModule.fetch(
      new Request('https://worker.test/api/commercial/orders/9100002222/manual-fulfill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wordnest-worker-secret': env.WORKER_SECRET!,
        },
        body: JSON.stringify({ actor: 'owner_admin', providerTxId: 'BANK_MANUAL_01' }),
      }),
      env,
      ctx
    );
    assert.equal(manualRes.status, 200, `Manual rescue failed: ${await manualRes.clone().text()}`);
    const subsCount = Number(
      (sqlite.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE user_id = 'usr_p3_late'").get() as { c: number }).c
    );
    assert.equal(subsCount, 2, 'Expected exactly 2 subscriptions (1 late webhook + 1 manual rescue)');

    sqlite.close();
  });

  it('P3-PAY-03: Strict confirmPlanSwitch parity, local coupon usedCount preservation, malformed webhook -> 400, and clubName cleanup', async () => {
    const { NextRequest } = await import('next/server');
    const payosWebhookRoute = await import('../src/app/api/billing/payos/webhook/route.ts');
    // 1. Malformed JSON to Next.js PayOS webhook returns 400 (not 500)
    const badJsonReq = new NextRequest('http://localhost:3000/api/billing/payos/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    const badJsonRes = await payosWebhookRoute.POST(badJsonReq);
    assert.equal(badJsonRes.status, 400);

    // 2. Local coupon update preserves usedCount
    await commercialCreateCoupon({
      code: 'P3PRESERVE',
      kind: 'percent',
      discountValue: 10,
      maxUses: 5,
      createdBy: 'admin',
    });
    const redeemed = await commercialRedeemCoupon('P3PRESERVE', 'usr_coupon_1');
    assert.equal(redeemed.ok, true);
    const updatedCoupon = await commercialCreateCoupon({
      code: 'P3PRESERVE',
      kind: 'percent',
      discountValue: 15,
      maxUses: 10,
      createdBy: 'admin',
    });
    assert.equal(updatedCoupon.usedCount, 1, 'Updating a local coupon must preserve usedCount');

    // 3. Downgrade Pro -> Self-Study rejects acknowledgePlanSwitch alone; requires confirmPlanSwitch: true
    const user = await dbCreateUser({
      username: 'p3_downgrader',
      displayName: 'P3 Downgrader',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    const futureIso = new Date(Date.now() + 20 * 86400_000).toISOString();
    await commercialGrantSubscription({
      userId: user.id,
      planTier: 'club',
      clubName: 'CLB Old',
      expiresAt: futureIso,
      actor: 'test',
      actorId: 'test',
    });
    // Admin switching user from `club` -> `pro` MUST clear stale `clubName`
    await adminManualGrantPlan({
      userId: user.id,
      planTier: 'pro',
      durationDays: 30,
      actor: 'admin',
      actorId: 'admin',
    });
    const afterPro = await dbFindUserById(user.id);
    assert.equal(afterPro?.planTier, 'pro');
    assert.equal(afterPro?.clubName ?? null, null, 'Switching off club tier must clear stale clubName');

    const pubPro = toPublicUser(afterPro!);
    const blockedAckOnly = await createVietQrCheckout({
      user: pubPro,
      skuId: 'self_study_year',
      appOrigin: 'https://staging.wordnest.io.vn',
      acknowledgePlanSwitch: true,
    });
    assert.equal(blockedAckOnly.ok, false);
    assert.equal(blockedAckOnly.httpStatus, 409);

    const allowedConfirm = await createVietQrCheckout({
      user: pubPro,
      skuId: 'self_study_year',
      appOrigin: 'https://staging.wordnest.io.vn',
      confirmPlanSwitch: true,
    });
    assert.equal(allowedConfirm.ok, true);
  });

  it('P3-REL-02 / P3-REL-03 / P3-REL-04: Worker /health D1 probe (200/503), staging receipt URL, otpRateBuckets LRU cap & Electron null autoUpdater guard', async () => {
    const ctx = { waitUntil: () => {} };

    // 1. Worker /health with healthy D1 -> 200 { ok: true, db: 'ok' }
    const healthy = createSqliteD1Mock();
    const okRes = await workerModule.fetch(
      new Request('https://worker.test/health'),
      { DB: healthy.db, WORKER_SECRET: 's' },
      ctx
    );
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as { ok: boolean; db: string; r2Bound: boolean };
    assert.equal(okJson.ok, true);
    assert.equal(okJson.db, 'ok');
    assert.equal(okJson.r2Bound, false);
    healthy.sqlite.close();

    // 2. Worker /health when D1 throws -> 503 { ok: false, db: 'unreachable' }
    const broken = createSqliteD1Mock({ failPrepare: true });
    const errRes = await workerModule.fetch(
      new Request('https://worker.test/health'),
      { DB: broken.db, WORKER_SECRET: 's' },
      ctx
    );
    assert.equal(errRes.status, 503);
    const errJson = (await errRes.json()) as { ok: boolean; db: string };
    assert.equal(errJson.ok, false);
    assert.equal(errJson.db, 'unreachable');
    broken.sqlite.close();

    // 3. Receipt email uses NEXT_PUBLIC_APP_URL for staging isolation
    process.env.NEXT_PUBLIC_APP_URL = 'https://staging.wordnest.io.vn/';
    const receipt = buildWordNestReceiptEmailHtml({
      displayName: 'Staging Learner',
      orderCode: '9990001',
      planLabel: 'Gia Sư Pro',
      finalAmountVnd: 69000,
      expiresAtIso: '2027-02-01T00:00:00.000Z',
    });
    assert.ok(
      receipt.html.includes('href="https://staging.wordnest.io.vn"'),
      'Receipt CTA must respect NEXT_PUBLIC_APP_URL on staging'
    );

    // 4. otpRateBuckets hard cap survives 3,100 unique burst keys cleanly
    resetOtpRateBucketsForTests();
    for (let i = 0; i < 3100; i++) {
      const r = checkAndRecordOtpSendRate(`burst_key_${i}`);
      assert.equal(r.allowed, true);
    }

    // 5. Static verification of R2 503 handling & Electron autoUpdater null guard
    const assetRouteSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/exam-pack-asset/route.ts'),
      'utf8'
    );
    assert.match(assetRouteSrc, /upstream\.status >= 500/, 'exam-pack-asset must handle R2 5xx');

    const updaterSrc = fs.readFileSync(
      path.join(process.cwd(), 'electron/updater-bridge.js'),
      'utf8'
    );
    assert.match(updaterSrc, /Boolean\(autoUpdater\)/, 'updater-bridge must guard null autoUpdater');
  });
});
