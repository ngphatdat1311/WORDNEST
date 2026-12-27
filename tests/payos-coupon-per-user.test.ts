import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';
import {
  createSessionToken,
  mapUserRow,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/helpers.ts';
import {
  fulfillPaidOrderAtomicD1,
  resolvePayosReturnOrigin,
} from '../cloudflare/d1-worker/src/payos-routes.ts';
import { ensureCommercialTables } from '../cloudflare/d1-worker/src/schema.ts';
import type {
  D1Database,
  D1PreparedStatement,
  Env,
  ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import {
  createVietQrCheckout,
  fulfillPaidOrderOnce,
  isLegacyDirectPayosBlockedInProduction,
  queryPayosOrderLiveStatus,
  reconcilePendingPayosOrders,
  redeemClubActivationCode,
} from '../src/lib/payos.server.ts';
import { hashPasswordPbkdf2, type SharedPublicUser } from '../src/lib/shared-auth-core.ts';
import { signPayosPaymentRequestWeb } from '../src/lib/shared-payos-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
  'utf8'
);
const MIGRATION_0004_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'migrations', '0004_coupon_redemptions.sql'),
  'utf8'
);

const TEST_PAYOS = {
  clientId: 'test_payos_client_s2',
  apiKey: 'test_payos_api_key_s2_secret',
  checksumKey: 'test_payos_checksum_s2_secret_2026',
};
const TEST_WORKER_SECRET = 'test_worker_secret_s2_coupon_999888';

function createSqliteD1(sqlite: DatabaseSync): D1Database {
  interface InternalStmt extends D1PreparedStatement {
    _execSync(): { success: boolean; meta: { changes: number } };
  }

  const makePrepared = (sql: string, bindings: unknown[] = []): InternalStmt => ({
    bind(...values: unknown[]) {
      return makePrepared(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(sql).get(...(bindings as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const results = sqlite.prepare(sql).all(...(bindings as never[])) as T[];
      return { results };
    },
    _execSync() {
      const info = sqlite.prepare(sql).run(...(bindings as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
    async run() {
      return this._execSync();
    },
  });

  return {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const results: T[] = [];
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        for (const s of statements) {
          results.push((s as InternalStmt)._execSync() as unknown as T);
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function createTestCtx(): { ctx: ExecutionContext; flush: () => Promise<void> } {
  const pending: Promise<unknown>[] = [];
  return {
    ctx: {
      waitUntil(promise: Promise<unknown>) {
        pending.push(promise);
      },
    },
    async flush() {
      await Promise.allSettled(pending);
      pending.length = 0;
    },
  };
}

async function setupHarness(extraEnv?: Partial<Env>) {
  resetInMemorySecurityCaches();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);

  const env: Env = {
    DB: db,
    WORKER_SECRET: TEST_WORKER_SECRET,
    APP_ORIGIN: 'https://wordnest.vn',
    PAYOS_CLIENT_ID: TEST_PAYOS.clientId,
    PAYOS_API_KEY: TEST_PAYOS.apiKey,
    PAYOS_CHECKSUM_KEY: TEST_PAYOS.checksumKey,
    ...extraEnv,
  };

  async function seedUser(params: {
    id: string;
    username: string;
    planTier?: 'free' | 'self_study' | 'pro' | 'club';
  }) {
    const now = new Date().toISOString();
    const passwordHash = await hashPasswordPbkdf2('Pass1234!', 10_000);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
         VALUES (?, ?, ?, 'learner', ?, ?, ?, ?, ?)`
      )
      .run(
        params.id,
        params.username,
        `User ${params.username}`,
        passwordHash,
        `${params.username}@wordnest.vn`,
        params.planTier || 'free',
        now,
        now
      );
    const row = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(params.id) as Record<
      string,
      unknown
    >;
    const token = await createSessionToken(mapUserRow(row), 3600, env);
    return { token };
  }

  return { sqlite, db, env, seedUser };
}

test('MR-22: 0004_coupon_redemptions.sql is idempotent, mirrors schema.sql & ensureCommercialTables, and enforces PRIMARY KEY (code, user_id)', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    // 1. Apply schema.sql then re-apply 0004 migration twice (idempotency)
    sqlite.exec(SCHEMA_SQL);
    sqlite.exec(MIGRATION_0004_SQL);
    sqlite.exec(MIGRATION_0004_SQL);

    const cols = sqlite.prepare('PRAGMA table_info(coupon_redemptions)').all() as Array<{
      name: string;
      pk: number;
    }>;
    assert.deepEqual(
      cols.map((c) => ({ name: c.name, pk: c.pk })),
      [
        { name: 'code', pk: 1 },
        { name: 'user_id', pk: 2 },
        { name: 'order_id', pk: 0 },
        { name: 'redeemed_at', pk: 0 },
      ]
    );

    const indexes = sqlite.prepare('PRAGMA index_list(coupon_redemptions)').all() as Array<{
      name: string;
    }>;
    assert.ok(
      indexes.some((idx) => idx.name === 'idx_coupon_redemptions_user_id'),
      'idx_coupon_redemptions_user_id index must exist'
    );

    // 2. Verify composite PRIMARY KEY (code, user_id) rejects duplicate (same code, same user)
    const now = new Date().toISOString();
    sqlite
      .prepare('INSERT INTO coupon_redemptions (code, user_id, order_id, redeemed_at) VALUES (?, ?, ?, ?)')
      .run('PROMO50', 'u_1', 'ord_1', now);
    assert.throws(
      () =>
        sqlite
          .prepare('INSERT INTO coupon_redemptions (code, user_id, order_id, redeemed_at) VALUES (?, ?, ?, ?)')
          .run('PROMO50', 'u_1', 'ord_2', now),
      /UNIQUE constraint failed/
    );
    // Different user CAN redeem same code
    sqlite
      .prepare('INSERT INTO coupon_redemptions (code, user_id, order_id, redeemed_at) VALUES (?, ?, ?, ?)')
      .run('PROMO50', 'u_2', 'ord_3', now);
  } finally {
    sqlite.close();
  }

  // 3. Verify ensureCommercialTables creates identical coupon_redemptions table & index
  const freshSqlite = new DatabaseSync(':memory:');
  try {
    freshSqlite.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        disabled INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
      );
    `);
    const freshDb = createSqliteD1(freshSqlite);
    await ensureCommercialTables(freshDb);
    const tbl = freshSqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='coupon_redemptions'")
      .get() as { name?: string } | undefined;
    assert.equal(tbl?.name, 'coupon_redemptions');
  } finally {
    freshSqlite.close();
  }
});

test('MR-22: Early 409 COUPON_ALREADY_REDEEMED blocks repeat PayOS checkout & 100% coupon concurrency per user', async () => {
  const { sqlite, db, env, seedUser } = await setupHarness();
  const { token: tokenA } = await seedUser({ id: 'u_dup_a', username: 'dup_a' });
  const { token: tokenB } = await seedUser({ id: 'u_dup_b', username: 'dup_b' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;
  let payosCalls = 0;

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('SAVE25', 'percent', 25, 10, 0, 1, 'admin', ?),
                ('FREE100MULTI', 'percent', 100, 10, 0, 1, 'admin', ?)`
      )
      .run(now, now);

    globalThis.fetch = (async () => {
      payosCalls += 1;
      return new Response(
        JSON.stringify({
          code: '00',
          desc: 'success',
          data: {
            paymentLinkId: `plink_${payosCalls}`,
            qrCode: `QR_${payosCalls}`,
            checkoutUrl: `https://pay.payos.vn/web/plink_${payosCalls}`,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    // 1. User A checks out with SAVE25 and pays -> records coupon_redemptions atomically
    const firstCheckout = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ skuId: 'pro_month', couponCode: 'SAVE25' }),
      }),
      env,
      ctx
    );
    assert.equal(firstCheckout.status, 200);
    assert.equal(payosCalls, 1);
    const firstJson = (await firstCheckout.json()) as {
      order: { id: string; orderCode: string; finalAmountVnd: number };
    };

    const fulfillRes = await fulfillPaidOrderAtomicD1(db, {
      orderCode: firstJson.order.orderCode,
      paidAmountVnd: firstJson.order.finalAmountVnd,
      actor: 'test_webhook',
    });
    assert.equal(fulfillRes.ok, true);

    const redemptionRow = sqlite
      .prepare("SELECT code, user_id, order_id FROM coupon_redemptions WHERE code = 'SAVE25' AND user_id = 'u_dup_a'")
      .get() as { code: string; user_id: string; order_id: string } | undefined;
    assert.equal(redemptionRow?.code, 'SAVE25');
    assert.equal(redemptionRow?.order_id, firstJson.order.id);

    // 2. User A tries SAVE25 again -> early 409 COUPON_ALREADY_REDEEMED BEFORE calling PayOS!
    const repeatCheckout = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ skuId: 'pro_month', couponCode: 'SAVE25' }),
      }),
      env,
      ctx
    );
    assert.equal(repeatCheckout.status, 409);
    const repeatJson = (await repeatCheckout.json()) as { ok: boolean; code: string };
    assert.equal(repeatJson.ok, false);
    assert.equal(repeatJson.code, 'COUPON_ALREADY_REDEEMED');
    assert.equal(payosCalls, 1, 'PayOS MUST NOT be called when user already redeemed coupon');

    // 3. User B CAN still use SAVE25 (max_uses=10, per-user check is scoped to user_id)
    const userBCheckout = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({ skuId: 'pro_month', couponCode: 'SAVE25' }),
      }),
      env,
      ctx
    );
    assert.equal(userBCheckout.status, 200);
    assert.equal(payosCalls, 2);

    // 4. 5x concurrent 100%-coupon checkouts from SAME user A (max_uses=10) -> strictly 1 wins, 4 get 409 COUPON_ALREADY_REDEEMED
    const parallel100 = await Promise.all(
      Array.from({ length: 5 }, () =>
        worker.fetch(
          new Request('https://worker.test/public/billing/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
            body: JSON.stringify({ skuId: 'pro_month', couponCode: 'FREE100MULTI' }),
          }),
          env,
          ctx
        )
      )
    );
    await flush();

    const parsed100 = await Promise.all(
      parallel100.map(async (r) => ({ status: r.status, body: (await r.json()) as { code?: string } }))
    );
    assert.equal(parsed100.filter((x) => x.status === 200).length, 1);
    const conflicts = parsed100.filter((x) => x.status === 409);
    assert.equal(conflicts.length, 4);
    assert.ok(conflicts.every((x) => x.body.code === 'COUPON_ALREADY_REDEEMED'));

    const couponAfter = sqlite
      .prepare("SELECT used_count FROM coupons WHERE code = 'FREE100MULTI'")
      .get() as { used_count: number };
    assert.equal(couponAfter.used_count, 1, 'Same user must burn at most 1 coupon use');

    const redemptionsAfter = (
      sqlite
        .prepare("SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE code = 'FREE100MULTI' AND user_id = 'u_dup_a'")
        .get() as { cnt: number }
    ).cnt;
    assert.equal(redemptionsAfter, 1);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('MR-22 & MR-23: Atomic POST /public/billing/redeem-club enforces per-user 409, concurrency safety & rollback without incrementing used_count', async () => {
  const { sqlite, db, env, seedUser } = await setupHarness();
  const { token: tokenA } = await seedUser({ id: 'u_clb_a', username: 'clb_a' });
  const { token: tokenB } = await seedUser({ id: 'u_clb_b', username: 'clb_b' });
  const { token: tokenC } = await seedUser({ id: 'u_clb_c', username: 'clb_c' });
  const { ctx, flush } = createTestCtx();

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, created_by, created_at)
         VALUES ('CLB-MULTI', 'club_activation', 0, 'club', 60, 'CLB FTU', 5, 0, 1, 'admin', ?),
                ('CLB-FAIL',  'club_activation', 0, 'club', 60, 'CLB ROLLBACK', 5, 0, 1, 'admin', ?)`
      )
      .run(now, now);

    // 1. 4x concurrent redemptions by SAME User A on max_uses=5 -> strictly 1 succeeds, 3 get 409 COUPON_ALREADY_REDEEMED
    const parallelA = await Promise.all(
      Array.from({ length: 4 }, () =>
        worker.fetch(
          new Request('https://worker.test/public/billing/redeem-club', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
            body: JSON.stringify({ code: 'CLB-MULTI' }),
          }),
          env,
          ctx
        )
      )
    );
    await flush();

    const parsedA = await Promise.all(
      parallelA.map(async (r) => ({ status: r.status, body: (await r.json()) as { code?: string; ok?: boolean } }))
    );
    assert.equal(parsedA.filter((x) => x.status === 200).length, 1);
    assert.equal(
      parsedA.filter((x) => x.status === 409 && x.body.code === 'COUPON_ALREADY_REDEEMED').length,
      3
    );

    // Early check on subsequent retry by User A also returns 409 COUPON_ALREADY_REDEEMED
    const retryA = await worker.fetch(
      new Request('https://worker.test/public/billing/redeem-club', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ code: 'CLB-MULTI' }),
      }),
      env,
      ctx
    );
    assert.equal(retryA.status, 409);
    assert.equal(((await retryA.json()) as { code?: string }).code, 'COUPON_ALREADY_REDEEMED');

    // User B CAN still redeem CLB-MULTI (used_count goes 1 -> 2)
    const redeemB = await worker.fetch(
      new Request('https://worker.test/public/billing/redeem-club', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({ code: 'CLB-MULTI' }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(redeemB.status, 200);

    const clbMultiRow = sqlite
      .prepare("SELECT used_count FROM coupons WHERE code = 'CLB-MULTI'")
      .get() as { used_count: number };
    assert.equal(clbMultiRow.used_count, 2);

    // 2. MR-23 Atomic rollback test: fail mid-batch via SQLite trigger on users update ->
    //    ENTIRE batch rolls back and `coupons.used_count` remains 0!
    sqlite.exec(`
      CREATE TRIGGER fail_club_user_update
      BEFORE UPDATE OF plan_tier ON users
      WHEN NEW.id = 'u_clb_c'
      BEGIN
        SELECT RAISE(ABORT, 'simulated users update failure');
      END;
    `);

    const failedRedeemC = await worker.fetch(
      new Request('https://worker.test/public/billing/redeem-club', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenC}` },
        body: JSON.stringify({ code: 'CLB-FAIL' }),
      }),
      env,
      ctx
    );
    assert.equal(failedRedeemC.status, 409);
    const failedBody = (await failedRedeemC.json()) as { ok: boolean; code?: string };
    assert.equal(failedBody.ok, false);
    assert.equal(failedBody.code, 'REDEEM_ATOMIC_FAILED');

    // CRITICAL INVARIANT: used_count, subscriptions, and coupon_redemptions MUST ALL remain 0!
    const failCoupon = sqlite
      .prepare("SELECT used_count FROM coupons WHERE code = 'CLB-FAIL'")
      .get() as { used_count: number };
    assert.equal(failCoupon.used_count, 0, 'Failed batch MUST NOT increment coupons.used_count');
    const failSubCnt = (
      sqlite.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE user_id = 'u_clb_c'").get() as {
        cnt: number;
      }
    ).cnt;
    assert.equal(failSubCnt, 0);
    const failRedempCnt = (
      sqlite.prepare("SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE code = 'CLB-FAIL'").get() as {
        cnt: number;
      }
    ).cnt;
    assert.equal(failRedempCnt, 0);

    // 3. Explicit meta.changes mismatch guard (spoofed DB returns 0 changes on coupon update without throwing)
    sqlite.exec('DROP TRIGGER fail_club_user_update;');
    const spoofedEnv: Env = {
      ...env,
      DB: {
        prepare: (sql) => db.prepare(sql),
        async batch<T = unknown>(stmts: D1PreparedStatement[]) {
          return stmts.map((_, i) => ({ success: true, meta: { changes: i === 2 ? 0 : 1 } })) as T[];
        },
      },
    };
    const mismatchRes = await worker.fetch(
      new Request('https://worker.test/public/billing/redeem-club', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenC}` },
        body: JSON.stringify({ code: 'CLB-FAIL' }),
      }),
      spoofedEnv,
      ctx
    );
    assert.equal(mismatchRes.status, 409);
    assert.equal(((await mismatchRes.json()) as { code?: string }).code, 'REDEEM_PARTIAL_MISMATCH');
  } finally {
    sqlite.close();
  }
});

test('MR-34 (D5 & C3): Clean Worker return/cancel URLs (never APP_ORIGIN, zero ? query) + hardened informational HTML endpoints', async () => {
  const { sqlite, env, seedUser } = await setupHarness({
    APP_ORIGIN: 'https://legacy-app-origin.example.com',
  });
  const { token } = await seedUser({ id: 'u_ret', username: 'ret_user' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    // 1. Default return origin derives from request.url origin (NOT APP_ORIGIN!)
    const capturedBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      capturedBodies.push(body);
      return new Response(
        JSON.stringify({
          code: '00',
          desc: 'success',
          data: { paymentLinkId: 'plink_ret_1', qrCode: 'QR_RET', checkoutUrl: 'https://pay.payos.vn/ret' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const res1 = await worker.fetch(
      new Request('https://api.wordnest-worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(res1.status, 200);
    assert.equal(capturedBodies.length, 1);

    const body1 = capturedBodies[0];
    assert.equal(body1.returnUrl, 'https://api.wordnest-worker.test/public/billing/return');
    assert.equal(body1.cancelUrl, 'https://api.wordnest-worker.test/public/billing/return/cancel');
    assert.equal(String(body1.returnUrl).includes('?'), false, 'returnUrl MUST NOT have pre-existing ? query');
    assert.equal(String(body1.cancelUrl).includes('?'), false, 'cancelUrl MUST NOT have pre-existing ? query');
    assert.equal(
      String(body1.returnUrl).includes('legacy-app-origin.example.com'),
      false,
      'returnUrl MUST NOT reuse APP_ORIGIN'
    );

    // Verify exact HMAC-SHA256 signature over clean URLs
    const expectedSig1 = await signPayosPaymentRequestWeb(
      {
        amount: Number(body1.amount),
        cancelUrl: String(body1.cancelUrl),
        description: String(body1.description),
        orderCode: Number(body1.orderCode),
        returnUrl: String(body1.returnUrl),
      },
      TEST_PAYOS.checksumKey
    );
    assert.equal(body1.signature, expectedSig1);

    // 2. Dedicated env.PAYOS_RETURN_BASE_URL overrides request.url origin cleanly
    const dedicatedEnv: Env = {
      ...env,
      PAYOS_RETURN_BASE_URL: 'https://pay-return.wordnest.vn/',
    };
    assert.equal(
      resolvePayosReturnOrigin(new Request('https://worker.test/public/billing/checkout'), dedicatedEnv),
      'https://pay-return.wordnest.vn'
    );
    const res2 = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      dedicatedEnv,
      ctx
    );
    assert.equal(res2.status, 200);
    assert.equal(capturedBodies[1].returnUrl, 'https://pay-return.wordnest.vn/public/billing/return');
    assert.equal(capturedBodies[1].cancelUrl, 'https://pay-return.wordnest.vn/public/billing/return/cancel');

    // 3. Unauthenticated GET /public/billing/return & /public/billing/return/cancel
    //    verify security headers, strict HTML escaping (XSS), and ZERO DB mutations
    const ordersBefore = sqlite.prepare('SELECT id, status FROM orders ORDER BY id').all();
    const userBefore = sqlite.prepare("SELECT plan_tier FROM users WHERE id = 'u_ret'").get() as {
      plan_tier: string;
    };

    const xssPayload = '<script>alert("xss")</script>';
    const returnRes = await worker.fetch(
      new Request(
        `https://worker.test/public/billing/return?orderCode=${encodeURIComponent(xssPayload)}&status=PAID&cancel=false&code=00`,
        { method: 'GET' }
      ),
      env,
      ctx
    );
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(returnRes.headers.get('Cache-Control'), 'no-store');
    assert.equal(
      returnRes.headers.get('Content-Security-Policy'),
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'"
    );
    assert.equal(returnRes.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(returnRes.headers.get('Referrer-Policy'), 'no-referrer');

    const returnHtml = await returnRes.text();
    assert.equal(returnHtml.includes('<script>'), false, 'Raw <script> tag MUST be escaped');
    assert.ok(returnHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(returnHtml.includes('PAID'));

    const cancelRes = await worker.fetch(
      new Request(
        `https://worker.test/public/billing/return/cancel?orderCode=1700001111&status=CANCELLED&cancel=true&code=00`,
        { method: 'GET' }
      ),
      env,
      ctx
    );
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(cancelRes.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(cancelRes.headers.get('Referrer-Policy'), 'no-referrer');
    const cancelHtml = await cancelRes.text();
    assert.ok(cancelHtml.includes('1700001111'));
    assert.ok(cancelHtml.includes('CANCELLED'));

    // Verify ZERO DB mutations & ZERO entitlement fulfillment
    const ordersAfter = sqlite.prepare('SELECT id, status FROM orders ORDER BY id').all();
    const userAfter = sqlite.prepare("SELECT plan_tier FROM users WHERE id = 'u_ret'").get() as {
      plan_tier: string;
    };
    assert.deepEqual(ordersAfter, ordersBefore);
    assert.equal(userAfter.plan_tier, userBefore.plan_tier);
    assert.equal(userAfter.plan_tier, 'free');
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('MR-24: Legacy direct-D1 payos.server.ts blocks in production unless explicitly opted-in & enforces redirect: error', async () => {
  const envKeys = [
    'NODE_ENV',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_AUTH_MODE',
    'WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS',
    'PAYOS_CLIENT_ID',
    'PAYOS_API_KEY',
    'PAYOS_CHECKSUM_KEY',
  ] as const;
  const saved: Record<string, string | undefined> = {};
  for (const k of envKeys) {
    saved[k] = process.env[k];
  }
  const originalFetch = globalThis.fetch;

  const dummyUser: SharedPublicUser = {
    id: 'u_leg',
    username: 'leg_user',
    displayName: 'Legacy User',
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'leg@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'free',
    planExpiresAt: null,
    clubName: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastLoginAt: null,
  };

  try {
    delete process.env.WORDNEST_CLOUD_URL;
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.PAYOS_CLIENT_ID = TEST_PAYOS.clientId;
    process.env.PAYOS_API_KEY = TEST_PAYOS.apiKey;
    process.env.PAYOS_CHECKSUM_KEY = TEST_PAYOS.checksumKey;

    assert.equal(isLegacyDirectPayosBlockedInProduction(), true);

    const coBlocked = await createVietQrCheckout({
      user: dummyUser,
      skuId: 'pro_month',
      appOrigin: 'https://wordnest.vn',
    });
    assert.equal(coBlocked.ok, false);
    assert.equal(coBlocked.httpStatus, 503);
    assert.equal(coBlocked.code, 'LEGACY_PAYOS_DISABLED_IN_PRODUCTION');

    const fulfillBlocked = await fulfillPaidOrderOnce({ orderCode: '1700001234', paidAmountVnd: 59000 });
    assert.equal(fulfillBlocked.ok, false);

    const statusBlocked = await queryPayosOrderLiveStatus('1700001234');
    assert.equal(statusBlocked, null);

    await assert.rejects(() => reconcilePendingPayosOrders(), /blocked in production/i);

    const redeemBlocked = await redeemClubActivationCode({ user: dummyUser, code: 'CLB-PROD' });
    assert.equal(redeemBlocked.ok, false);
    assert.equal(redeemBlocked.httpStatus, 503);

    // Explicit opt-in flag unblocks and uses `redirect: 'error'` on direct PayOS fetch calls
    process.env.WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS = '1';
    assert.equal(isLegacyDirectPayosBlockedInProduction(), false);

    const seenRedirects: Array<RequestRedirect | undefined> = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenRedirects.push(init?.redirect);
      return new Response('', { status: 302, headers: { Location: 'https://evil.example.com' } });
    }) as typeof fetch;

    const statusWithRedirect = await queryPayosOrderLiveStatus('1700001234');
    assert.equal(statusWithRedirect, null, '3xx redirect must be refused');
    assert.equal(seenRedirects[0], 'error', 'GET PayOS fetch must pass redirect: error');

    const checkoutWithRedirect = await createVietQrCheckout({
      user: dummyUser,
      skuId: 'pro_month',
      appOrigin: 'https://wordnest.vn',
    });
    assert.equal(checkoutWithRedirect.ok, false);
    assert.equal(seenRedirects[1], 'error', 'POST PayOS fetch must pass redirect: error');
  } finally {
    globalThis.fetch = originalFetch;
    for (const k of envKeys) {
      if (saved[k] === undefined) delete (process.env as Record<string, string | undefined>)[k];
      else (process.env as Record<string, string | undefined>)[k] = saved[k];
    }
  }
});

test('R2-MED-1: Concurrent pending discounted PayOS checkouts are blocked per (user_id, coupon_code) without breaking cancellation retry or real-money fulfillment', async () => {
  const { sqlite, db, env, seedUser } = await setupHarness();
  const { token: tokenA } = await seedUser({ id: 'u_pend_a', username: 'pend_a' });
  const { token: tokenB } = await seedUser({ id: 'u_pend_b', username: 'pend_b' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;
  let payosCalls = 0;

  try {
    // 1. Verify partial unique index exists in schema.sql & 0004 migration (idempotent)
    sqlite.exec(MIGRATION_0004_SQL);
    const orderIndexes = sqlite.prepare('PRAGMA index_list(orders)').all() as Array<{
      name: string;
      unique: number;
    }>;
    assert.ok(
      orderIndexes.some((idx) => idx.name === 'idx_orders_pending_user_coupon' && idx.unique === 1),
      'idx_orders_pending_user_coupon partial unique index must exist on orders'
    );

    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('SAVE50CONC', 'percent', 50, 10, 0, 1, 'admin', ?)`
      )
      .run(now);

    globalThis.fetch = (async () => {
      payosCalls += 1;
      // Small async yield so parallel checkout calls overlap realistically
      await new Promise((r) => setTimeout(r, 10));
      return new Response(
        JSON.stringify({
          code: '00',
          desc: 'success',
          data: {
            paymentLinkId: `plink_conc_${payosCalls}`,
            qrCode: `QR_CONC_${payosCalls}`,
            checkoutUrl: `https://pay.payos.vn/web/plink_conc_${payosCalls}`,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    // 2. User A fires 2 concurrent checkouts with SAVE50CONC -> exactly 1 succeeds, 1 gets 409 COUPON_ORDER_PENDING
    const makeCheckoutReq = (token: string) =>
      worker.fetch(
        new Request('https://worker.test/public/billing/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ skuId: 'pro_month', couponCode: 'SAVE50CONC' }),
        }),
        env,
        ctx
      );

    const [res1, res2] = await Promise.all([makeCheckoutReq(tokenA), makeCheckoutReq(tokenA)]);
    await flush();

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409], 'Exactly one concurrent discounted checkout may succeed');
    assert.equal(payosCalls, 1, 'Blocked duplicate pending checkout must NOT call PayOS API');

    const okBody = (res1.status === 200 ? await res1.json() : await res2.json()) as {
      ok: boolean;
      order: { orderCode: string; finalAmountVnd: number };
    };
    const conflictBody = (res1.status === 409 ? await res1.json() : await res2.json()) as {
      ok: boolean;
      code: string;
      pendingOrderCode: string | null;
    };
    assert.equal(okBody.ok, true);
    assert.equal(conflictBody.ok, false);
    assert.equal(conflictBody.code, 'COUPON_ORDER_PENDING');
    assert.equal(conflictBody.pendingOrderCode, okBody.order.orderCode);

    // 3. Different user (User B) CAN still check out concurrently with the same multi-use coupon
    const resB = await makeCheckoutReq(tokenB);
    await flush();
    assert.equal(resB.status, 200, 'Different user must be allowed to use multi-use coupon');
    assert.equal(payosCalls, 2);

    // 4. Cancelling User A's pending order releases the partial unique index slot so User A can retry cleanly
    sqlite
      .prepare(`UPDATE orders SET status = 'cancelled', updated_at = ? WHERE order_code = ?`)
      .run(new Date().toISOString(), okBody.order.orderCode);

    const retryA = await makeCheckoutReq(tokenA);
    await flush();
    assert.equal(retryA.status, 200, 'Cancelled pending order must release coupon slot for retry');
    const retryBody = (await retryA.json()) as {
      ok: boolean;
      order: { orderCode: string; finalAmountVnd: number };
    };
    assert.equal(retryBody.ok, true);
    assert.notEqual(retryBody.order.orderCode, okBody.order.orderCode);

    // 5. Real-money fulfillment of User A's retry order works normally & permanently records coupon_redemptions
    const fulfilled = await fulfillPaidOrderAtomicD1(db, {
      orderCode: retryBody.order.orderCode,
      providerTxId: 'tx_real_money_retry',
      paidAmountVnd: retryBody.order.finalAmountVnd,
      actor: 'test_payos_webhook',
    });
    assert.equal(fulfilled.ok, true, 'Real-money fulfillment semantics must remain unchanged');
    assert.equal(fulfilled.alreadyPaid, false);

    // 6. After paid fulfillment, User A attempting another checkout gets 409 COUPON_ALREADY_REDEEMED
    const afterPaidA = await makeCheckoutReq(tokenA);
    await flush();
    assert.equal(afterPaidA.status, 409);
    const afterPaidBody = (await afterPaidA.json()) as { code?: string };
    assert.equal(afterPaidBody.code, 'COUPON_ALREADY_REDEEMED');
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});
