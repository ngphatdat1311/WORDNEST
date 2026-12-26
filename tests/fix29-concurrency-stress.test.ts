import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import worker, {
  ensureSchema,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';
import * as authDb from '../src/lib/auth-db.server.ts';
import * as commercialDb from '../src/lib/commercial-db.server.ts';
import * as payosLib from '../src/lib/payos.server.ts';
import * as quotaGuard from '../src/lib/ai-quota-guard.server.ts';

function createSqliteD1Adapter(): { sqlite: DatabaseSync; db: D1Database } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      totp_secret TEXT,
      totp_recovery_hashes TEXT,
      email TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      google_sub TEXT,
      plan_tier TEXT NOT NULL DEFAULT 'free',
      plan_expires_at TEXT,
      club_name TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );
    CREATE TABLE IF NOT EXISTS user_progress (
      user_id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      words_count INTEGER NOT NULL DEFAULT 0,
      exams_count INTEGER NOT NULL DEFAULT 0,
      lessons_count INTEGER NOT NULL DEFAULT 0,
      streak_count INTEGER NOT NULL DEFAULT 0,
      payload_bytes INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const execRun = () => {
      const res = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes || 0) } };
    };
    const execAll = <T = Record<string, unknown>>() => {
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows };
    };
    const execFirst = <T = Record<string, unknown>>() => {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    };
    return {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>() {
        return execFirst<T>();
      },
      async all<T = Record<string, unknown>>() {
        return execAll<T>();
      },
      async run() {
        return execRun();
      },
    };
  };

  const db: D1Database = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch<T = unknown>(statements: Array<{ run: () => Promise<unknown> }>) {
      const out: unknown[] = [];
      for (const s of statements) {
        out.push(await s.run());
      }
      return out as T[];
    },
  };

  return { sqlite, db };
}

async function runFourConcurrencySuite(tag: 'local_file' | 'cloudflare_d1'): Promise<void> {
  // Create 10 distinct learners for parallel club redemption + dedicated users for order/quota
  const users: Array<Awaited<ReturnType<typeof authDb.dbCreateUser>>> = [];
  for (let i = 0; i < 10; i++) {
    users.push(
      await authDb.dbCreateUser({
        username: `stress_${tag}_u${i}`,
        displayName: `Stress User ${i}`,
        password: 'StressPassword123!',
        role: 'learner',
        actor: 'stress-test',
      })
    );
  }

  // ── 1. fulfillPaidOrderOnce: 10 parallel webhooks on 1 order -> exactly 1 winner, 9 idempotent ──
  const targetUser = users[0];
  const orderCode = `STRESS_${tag.toUpperCase()}_9001`;
  const durationDays = 90;
  await commercialDb.commercialCreateOrder({
    orderCode,
    userId: targetUser.id,
    planTier: 'pro',
    durationDays,
    amountVnd: 149000,
    discountVnd: 0,
    paymentProvider: 'payos',
  });

  const beforeOrderMs = Date.now();
  const fulfillResults = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      payosLib.fulfillPaidOrderOnce({
        orderCode,
        providerTxId: `TX_RACE_${idx}`,
        paidAmountVnd: 149000,
        actor: 'payos_webhook',
      })
    )
  );

  assert.equal(
    fulfillResults.filter((r) => r.ok && !r.alreadyPaid).length,
    1,
    `[${tag}] fulfillPaidOrderOnce must have exactly 1 winner`
  );
  assert.equal(
    fulfillResults.filter((r) => r.ok && r.alreadyPaid).length,
    9,
    `[${tag}] fulfillPaidOrderOnce remaining 9 calls must be idempotent alreadyPaid`
  );

  const subs = await commercialDb.commercialListUserSubscriptions(targetUser.id);
  assert.equal(subs.length, 1, `[${tag}] Exactly 1 subscription granted for 10 parallel webhooks`);
  const refreshedOwner = await authDb.dbFindUserById(targetUser.id);
  assert.equal(refreshedOwner?.planTier, 'pro');
  assert.ok(refreshedOwner?.planExpiresAt);
  const grantedDays = (Date.parse(refreshedOwner.planExpiresAt) - beforeOrderMs) / 86_400_000;
  assert.ok(
    grantedDays >= durationDays - 1 && grantedDays <= durationDays + 1,
    `[${tag}] Plan duration must be ~${durationDays}d (not stacked), got ${grantedDays.toFixed(2)}d`
  );

  // ── 2. redeemClubActivationCode: maxUses=1 and maxUses=3 under 10 parallel users ──
  const clubOneCode = `CLUB1_${tag.toUpperCase()}`;
  await commercialDb.commercialCreateCoupon({
    code: clubOneCode,
    kind: 'club_activation',
    discountValue: 100,
    grantPlanTier: 'club',
    grantDurationDays: 30,
    clubName: 'CLB One Seat',
    maxUses: 1,
    createdBy: 'admin',
  });

  const clubOneResults = await Promise.all(
    users.map((u) =>
      payosLib.redeemClubActivationCode({
        user: authDb.toPublicUser(u),
        code: clubOneCode,
      })
    )
  );
  assert.equal(
    clubOneResults.filter((r) => r.ok).length,
    1,
    `[${tag}] maxUses=1 club code must succeed for exactly 1 user`
  );
  assert.equal(clubOneResults.filter((r) => !r.ok).length, 9);
  const clubOneAfter = await commercialDb.commercialFindCoupon(clubOneCode);
  assert.equal(clubOneAfter?.usedCount, 1);

  const clubThreeCode = `CLUB3_${tag.toUpperCase()}`;
  await commercialDb.commercialCreateCoupon({
    code: clubThreeCode,
    kind: 'club_activation',
    discountValue: 100,
    grantPlanTier: 'club',
    grantDurationDays: 30,
    clubName: 'CLB Three Seats',
    maxUses: 3,
    createdBy: 'admin',
  });

  const clubThreeResults = await Promise.all(
    users.map((u) =>
      payosLib.redeemClubActivationCode({
        user: authDb.toPublicUser(u),
        code: clubThreeCode,
      })
    )
  );
  assert.equal(
    clubThreeResults.filter((r) => r.ok).length,
    3,
    `[${tag}] maxUses=3 club code must succeed for exactly 3 users`
  );
  assert.equal(clubThreeResults.filter((r) => !r.ok).length, 7);
  const clubThreeAfter = await commercialDb.commercialFindCoupon(clubThreeCode);
  assert.equal(clubThreeAfter?.usedCount, 3);

  // ── 3. checkAndConsumeTutorQuota: Free user limit=3 under 10 parallel turns -> exactly 3 allowed, 7 blocked ──
  const quotaUser = await authDb.dbCreateUser({
    username: `stress_${tag}_quota`,
    displayName: 'Quota Free Learner',
    password: 'StressPassword123!',
    role: 'learner',
    actor: 'stress-test',
  });
  const fixedNow = new Date('2026-12-26T10:00:00.000Z');
  const publicQuotaUser = authDb.toPublicUser(quotaUser);

  const quotaResults = await Promise.all(
    Array.from({ length: 10 }, () =>
      quotaGuard.checkAndConsumeTutorQuota(publicQuotaUser, { now: fixedNow })
    )
  );
  assert.equal(
    quotaResults.filter((r) => r.allowed).length,
    3,
    `[${tag}] checkAndConsumeTutorQuota must allow exactly 3 of 10 parallel requests`
  );
  assert.equal(
    quotaResults.filter((r) => !r.allowed).length,
    7,
    `[${tag}] checkAndConsumeTutorQuota must reject 7 of 10 parallel requests`
  );
  const { dayKey } = quotaGuard.getQuotaPeriodKeys(fixedNow);
  const finalUsed = await commercialDb.commercialGetQuotaCount({
    userId: quotaUser.id,
    periodKey: dayKey,
    metric: 'tutor_turns',
  });
  assert.equal(finalUsed, 3, `[${tag}] Final stored quota counter must equal exactly 3`);

  // ── 4. commercialVerifyOtp: 10 parallel calls with valid 6-digit OTP -> strictly 1 succeeds, 9 rejected ──
  const otpEmail = `otp.race.${tag}@example.com`;
  const otpCode = '739204';
  await commercialDb.commercialCreateOtp({
    email: otpEmail,
    purpose: 'register',
    code: otpCode,
    ttlMinutes: 10,
  });

  const otpResults = await Promise.all(
    Array.from({ length: 10 }, () =>
      commercialDb.commercialVerifyOtp({
        email: otpEmail,
        purpose: 'register',
        code: otpCode,
        maxAttempts: 5,
      })
    )
  );
  assert.equal(
    otpResults.filter((r) => r.ok).length,
    1,
    `[${tag}] commercialVerifyOtp must accept strictly 1 of 10 concurrent identical OTP requests`
  );
  assert.equal(otpResults.filter((r) => !r.ok).length, 9);
}

describe('Đợt Fix 29 — T10-10: Promise.all Concurrency Stress Tests (local_file & cloudflare_d1)', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_DATA_DIR',
    'WORDNEST_AUTH_MODE',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_SESSION_SECRET',
    'RESEND_API_KEY',
  ];
  let prevFetch: typeof globalThis.fetch;

  before(() => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
    prevFetch = globalThis.fetch;
  });

  after(() => {
    globalThis.fetch = prevFetch;
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    authDb.invalidateLocalAuthDbCache();
    authDb.invalidateD1UsersCache();
    commercialDb.invalidateLocalCommercialDbCache();
    resetInMemorySecurityCaches();
  });

  it('local_file mode: zero race conditions across fulfillPaidOrderOnce, redeemClubActivationCode, checkAndConsumeTutorQuota, commercialVerifyOtp', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix29-race-local-'));
    try {
      process.env.WORDNEST_DATA_DIR = tmpDir;
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_SESSION_SECRET = 'fix29-race-local-secret-0123456789abcdef';
      delete process.env.WORDNEST_D1_WORKER_URL;
      delete process.env.WORDNEST_D1_API_SECRET;
      delete process.env.WORDNEST_CLOUD_URL;
      delete process.env.RESEND_API_KEY;

      authDb.invalidateLocalAuthDbCache();
      commercialDb.invalidateLocalCommercialDbCache();
      assert.equal(authDb.getStorageMode(), 'local_file');

      await runFourConcurrencySuite('local_file');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('cloudflare_d1 mode: zero race conditions across fulfillPaidOrderOnce, redeemClubActivationCode, checkAndConsumeTutorQuota, commercialVerifyOtp', async () => {
    const WORKER_URL = 'https://d1-race-test.wordnest.local';
    const WORKER_SECRET = 'fix29-race-d1-worker-secret-0123456789abcdef';
    const adapter = createSqliteD1Adapter();
    const workerEnv: Env = {
      DB: adapter.db,
      WORKER_SECRET,
      SESSION_SECRET: 'fix29-race-d1-session-secret-0123456789abcdef',
    };
    resetInMemorySecurityCaches();
    await ensureSchema(workerEnv.DB);

    const ctx = {
      waitUntil(p: Promise<unknown>) {
        void p;
      },
    };

    try {
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (urlStr.startsWith(WORKER_URL)) {
          const req = input instanceof Request ? input : new Request(urlStr, init);
          return worker.fetch(req, workerEnv, ctx);
        }
        return prevFetch(input, init);
      }) as typeof fetch;

      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = WORKER_URL;
      process.env.WORDNEST_D1_API_SECRET = WORKER_SECRET;
      process.env.WORDNEST_SESSION_SECRET = workerEnv.SESSION_SECRET;
      delete process.env.WORDNEST_CLOUD_URL;
      delete process.env.RESEND_API_KEY;

      authDb.invalidateD1UsersCache();
      assert.equal(authDb.getStorageMode(), 'cloudflare_d1');

      await runFourConcurrencySuite('cloudflare_d1');
    } finally {
      globalThis.fetch = prevFetch;
      adapter.sqlite.close();
      resetInMemorySecurityCaches();
    }
  });
});
