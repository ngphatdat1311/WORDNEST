import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';
import { createSessionToken, mapUserRow } from '../cloudflare/d1-worker/src/helpers.ts';
import {
  fulfillPaidOrderAtomicD1,
  insertPendingOrderWriteAheadD1,
  reconcilePendingPayosOrdersWorker,
} from '../cloudflare/d1-worker/src/payos-routes.ts';
import type {
  D1Database,
  D1PreparedStatement,
  Env,
  ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import { hashPasswordPbkdf2 } from '../src/lib/shared-auth-core.ts';
import {
  computePayosDataSignatureWeb,
  PAYOS_ORDER_CODE_MAX_RETRIES,
  signPayosPaymentRequestWeb,
} from '../src/lib/shared-payos-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
  'utf8'
);

const TEST_PAYOS = {
  clientId: 'test_payos_client_id_phase2',
  apiKey: 'test_payos_api_key_phase2_secret',
  checksumKey: 'test_payos_checksum_key_phase2_secret_2026',
};
const TEST_WORKER_SECRET = 'test_worker_secret_phase2_999888777';

function createSqliteD1(sqlite: DatabaseSync): D1Database {
  interface InternalStmt extends D1PreparedStatement {
    _execSync(): { success: boolean; meta: { changes: number } };
  }

  const makePrepared = (sql: string, bindings: unknown[] = []): InternalStmt => ({
    bind(...values: unknown[]) {
      return makePrepared(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bindings as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const results = stmt.all(...(bindings as never[])) as T[];
      return { results };
    },
    _execSync() {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bindings as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0) },
      };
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

async function setupWorkerHarness(opts?: { withPayos?: boolean; enable2kSku?: boolean }) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);

  const env: Env = {
    DB: db,
    WORKER_SECRET: TEST_WORKER_SECRET,
    APP_ORIGIN: 'https://wordnest.vn',
    ...(opts?.withPayos !== false
      ? {
          PAYOS_CLIENT_ID: TEST_PAYOS.clientId,
          PAYOS_API_KEY: TEST_PAYOS.apiKey,
          PAYOS_CHECKSUM_KEY: TEST_PAYOS.checksumKey,
        }
      : {}),
    ...(opts?.enable2kSku ? { WORDNEST_ENABLE_2K_TEST_SKU: '1' } : {}),
  };

  async function seedUser(params: {
    id: string;
    username: string;
    planTier?: 'free' | 'self_study' | 'pro' | 'club';
    planExpiresAt?: string | null;
  }) {
    const now = new Date().toISOString();
    const passwordHash = await hashPasswordPbkdf2('Pass1234!', 10_000);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, plan_expires_at, created_at, updated_at)
         VALUES (?, ?, ?, 'learner', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.id,
        params.username,
        `User ${params.username}`,
        passwordHash,
        `${params.username}@wordnest.vn`,
        params.planTier || 'free',
        params.planExpiresAt ?? null,
        now,
        now
      );
    const insertedRow = sqlite
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(params.id) as Record<string, unknown>;
    const token = await createSessionToken(mapUserRow(insertedRow), 3600, env);
    return { token };
  }

  return { sqlite, db, env, seedUser };
}

test('Phase 2.1: Authenticated checkout, Write-Ahead order, PayOS v2 signing, coupon discount, test SKU gating & secret isolation', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_buyer1', username: 'buyer1' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    // 1. Unauthenticated -> 401
    const unauthRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    assert.equal(unauthRes.status, 401);

    // 2. Test SKU blocked unless WORDNEST_ENABLE_2K_TEST_SKU=1
    const blocked2k = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_test_2k' }),
      }),
      env,
      ctx
    );
    assert.equal(blocked2k.status, 400);

    // 3. Seed 20% discount coupon
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, expires_at, created_by, created_at)
         VALUES ('SAVE20', 'percent', 20, 5, 0, 1, '2028-01-01T00:00:00.000Z', 'admin', ?)`
      )
      .run(now);

    let sawWriteAheadBeforePayosResponded = false;
    let capturedPayosBody: Record<string, unknown> | null = null;
    let capturedHeaders: Headers | null = null;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedHeaders = new Headers(init?.headers);
      capturedPayosBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;

      // Verify Write-Ahead pending order ALREADY exists in D1 BEFORE PayOS responds!
      const preRow = sqlite
        .prepare('SELECT status, qr_code, final_amount_vnd FROM orders WHERE order_code = ?')
        .get(String(capturedPayosBody.orderCode)) as
        | { status: string; qr_code: string | null; final_amount_vnd: number }
        | undefined;
      sawWriteAheadBeforePayosResponded =
        preRow?.status === 'pending' && preRow.qr_code === null && preRow.final_amount_vnd === 143_200;

      return new Response(
        JSON.stringify({
          code: '00',
          desc: 'success',
          data: {
            paymentLinkId: 'plink_live_001',
            qrCode: '00020101021238570010A000000727',
            checkoutUrl: 'https://pay.payos.vn/web/plink_live_001',
            bin: '970422',
            accountNumber: '000123456789',
            accountName: 'WORDNEST EDU',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const checkoutRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_quarter', couponCode: 'save20' }),
      }),
      env,
      ctx
    );
    await flush();

    assert.equal(checkoutRes.status, 200);
    assert.equal(sawWriteAheadBeforePayosResponded, true, 'Write-Ahead pending order must exist before PayOS responds');

    const rawText = await checkoutRes.text();
    // PayOS secrets MUST NEVER appear in client response
    assert.equal(rawText.includes(TEST_PAYOS.apiKey), false);
    assert.equal(rawText.includes(TEST_PAYOS.checksumKey), false);
    assert.equal(rawText.includes(TEST_PAYOS.clientId), false);

    const payload = JSON.parse(rawText) as {
      ok: boolean;
      order: { orderCode: string; finalAmountVnd: number; discountVnd: number; status: string };
      qrCode: string;
      checkoutUrl: string;
    };
    assert.equal(payload.ok, true);
    assert.equal(payload.order.finalAmountVnd, 143_200);
    assert.equal(payload.order.discountVnd, 35_800);
    assert.equal(payload.order.status, 'pending');
    assert.equal(payload.qrCode, '00020101021238570010A000000727');

    // Verify PayOS request headers & HMAC-SHA256 signature independently
    assert.ok(capturedHeaders && capturedPayosBody);
    assert.equal((capturedHeaders as Headers).get('x-client-id'), TEST_PAYOS.clientId);
    assert.equal((capturedHeaders as Headers).get('x-api-key'), TEST_PAYOS.apiKey);
    const expectedSig = await signPayosPaymentRequestWeb(
      {
        amount: Number((capturedPayosBody as Record<string, unknown>).amount),
        cancelUrl: String((capturedPayosBody as Record<string, unknown>).cancelUrl),
        description: String((capturedPayosBody as Record<string, unknown>).description),
        orderCode: Number((capturedPayosBody as Record<string, unknown>).orderCode),
        returnUrl: String((capturedPayosBody as Record<string, unknown>).returnUrl),
      },
      TEST_PAYOS.checksumKey
    );
    assert.equal((capturedPayosBody as Record<string, unknown>).signature, expectedSig);

    // 4. Missing PayOS secrets -> 503
    const noPayosEnv: Env = { ...env, PAYOS_CLIENT_ID: '', PAYOS_API_KEY: '', PAYOS_CHECKSUM_KEY: '' };
    const uncfgRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      noPayosEnv,
      ctx
    );
    assert.equal(uncfgRes.status, 503);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.2: Policy PA3 requires explicit acknowledgement when active self_study user upgrades to pro', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const futureExp = new Date(Date.now() + 180 * 86_400_000).toISOString();
  const pastExp = new Date(Date.now() - 10 * 86_400_000).toISOString();
  const { token: activeToken } = await seedUser({
    id: 'u_ss_active',
    username: 'ss_active',
    planTier: 'self_study',
    planExpiresAt: futureExp,
  });
  const { token: expiredToken } = await seedUser({
    id: 'u_ss_expired',
    username: 'ss_expired',
    planTier: 'self_study',
    planExpiresAt: pastExp,
  });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;
  let payosCalls = 0;

  try {
    globalThis.fetch = (async () => {
      payosCalls += 1;
      return new Response(
        JSON.stringify({
          code: '00',
          data: { qrCode: 'QR_PA3', checkoutUrl: 'https://pay.payos.vn/pa3', id: 'plink_pa3' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    // 1. Without acknowledgement -> 409 PLAN_SWITCH_ACK_REQUIRED, 0 orders, 0 PayOS calls
    const blockedRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${activeToken}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    assert.equal(blockedRes.status, 409);
    const blockedJson = (await blockedRes.json()) as {
      ok: boolean;
      code: string;
      requiresAcknowledgement: boolean;
      remainingDays: number;
    };
    assert.equal(blockedJson.ok, false);
    assert.equal(blockedJson.code, 'PLAN_SWITCH_ACK_REQUIRED');
    assert.equal(blockedJson.requiresAcknowledgement, true);
    assert.ok(blockedJson.remainingDays >= 179);
    assert.equal(payosCalls, 0);
    const orderCntBefore = (sqlite.prepare('SELECT COUNT(*) AS cnt FROM orders').get() as { cnt: number }).cnt;
    assert.equal(orderCntBefore, 0);

    // 2. With acknowledgePlanSwitch: true -> 200 & PayOS called
    const ackRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${activeToken}` },
        body: JSON.stringify({ skuId: 'pro_month', acknowledgePlanSwitch: true }),
      }),
      env,
      ctx
    );
    assert.equal(ackRes.status, 200);
    assert.equal(payosCalls, 1);

    // 3. Expired self_study -> does NOT block without acknowledgePlanSwitch
    const expRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${expiredToken}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(expRes.status, 200);
    assert.equal(payosCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.3: OrderCode collision retries up to PAYOS_ORDER_CODE_MAX_RETRIES (5) times cleanly', async () => {
  const { sqlite, db, seedUser } = await setupWorkerHarness();
  try {
    await seedUser({ id: 'u_coll', username: 'colluser' });
    const now = new Date().toISOString();
    for (const code of ['1000000111', '1000000222', '1000000333']) {
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_coll', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(`ord_seed_${code}`, code, now, now);
    }

    // 3 collisions followed by 1 fresh code -> succeeds on 4th attempt
    const seq = ['1000000111', '1000000222', '1000000333', '1000000444'];
    let idx = 0;
    const created = await insertPendingOrderWriteAheadD1(db, {
      userId: 'u_coll',
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 59_000,
      discountVnd: 0,
      finalAmountVnd: 59_000,
      couponCode: null,
      paymentProvider: 'payos',
      orderCodeGenerator: () => seq[idx++],
    });
    assert.equal(created.order_code, '1000000444');
    assert.equal(idx, 4);

    // All 5 attempts collide -> rejects cleanly after exactly PAYOS_ORDER_CODE_MAX_RETRIES attempts
    let failAttempts = 0;
    await assert.rejects(
      () =>
        insertPendingOrderWriteAheadD1(db, {
          userId: 'u_coll',
          planTier: 'pro',
          durationDays: 30,
          amountVnd: 59_000,
          discountVnd: 0,
          finalAmountVnd: 59_000,
          couponCode: null,
          paymentProvider: 'payos',
          orderCodeGenerator: () => {
            failAttempts += 1;
            return '1000000111';
          },
        }),
      /UNIQUE constraint failed/
    );
    assert.equal(failAttempts, PAYOS_ORDER_CODE_MAX_RETRIES);
  } finally {
    sqlite.close();
  }
});

test('Phase 2.4: Write-Ahead timeout recovery keeps order pending on PayOS timeout & rescues cleanly via live poll', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_timeout', username: 'timeout_user' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    // 1. PayOS creates order on its side, but Worker fetch times out before receiving response
    globalThis.fetch = (async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    }) as typeof fetch;

    const timeoutRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    await flush();

    assert.equal(timeoutRes.status, 504);
    const timeoutJson = (await timeoutRes.json()) as {
      ok: boolean;
      retryable: boolean;
      pendingOrderCode: string;
    };
    assert.equal(timeoutJson.ok, false);
    assert.equal(timeoutJson.retryable, true);
    assert.match(timeoutJson.pendingOrderCode, /^[1-9]\d{9}$/);

    // Order MUST remain `pending` in D1 (NEVER `expired` or `cancelled`)!
    const afterTimeoutRow = sqlite
      .prepare('SELECT status FROM orders WHERE order_code = ?')
      .get(timeoutJson.pendingOrderCode) as { status: string };
    assert.equal(afterTimeoutRow.status, 'pending');

    // Audit log recorded timeout event
    const auditRow = sqlite
      .prepare("SELECT action FROM audit_logs WHERE action = 'payos_checkout_timeout' AND target = ?")
      .get(timeoutJson.pendingOrderCode) as { action?: string } | undefined;
    assert.equal(auditRow?.action, 'payos_checkout_timeout');

    // 2. Deterministic PayOS rejection (e.g. code '20') DOES cancel the Write-Ahead order
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ code: '20', desc: 'Invalid request parameters' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const rejectRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    assert.equal(rejectRes.status, 400);
    const cancelledCnt = (
      sqlite.prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'cancelled'").get() as {
        cnt: number;
      }
    ).cnt;
    assert.equal(cancelledCnt, 1);

    // 3. Now rescue the timed-out order via Live Poll when PayOS confirms PAID
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: '00',
          data: { id: 'plink_recovered', status: 'PAID', amount: 69000, amountPaid: 69000 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const pollRes = await worker.fetch(
      new Request(`https://worker.test/public/billing/orders/${timeoutJson.pendingOrderCode}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      ctx
    );
    await flush();

    assert.equal(pollRes.status, 200);
    const pollJson = (await pollRes.json()) as {
      ok: boolean;
      paid: boolean;
      order: { status: string; order_code: string };
      user?: { planTier: string };
    };
    assert.equal(pollJson.ok, true);
    assert.equal(pollJson.paid, true);
    assert.equal(pollJson.order.status, 'paid');
    assert.equal(pollJson.user?.planTier, 'pro');

    const subsCnt = (
      sqlite.prepare('SELECT COUNT(*) AS cnt FROM subscriptions WHERE user_id = ?').get('u_timeout') as {
        cnt: number;
      }
    ).cnt;
    assert.equal(subsCnt, 1);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.5: HTTPS Webhook /webhooks/payos official PayOS v2 schema (data.amount only), HMAC on untouched payload, ping, fail-closed & 5x concurrent idempotency', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  await seedUser({ id: 'u_wh', username: 'wh_buyer' });
  const { ctx, flush } = createTestCtx();

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('WH10', 'percent', 10, 5, 0, 1, 'admin', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, coupon_code, status, payment_provider, created_at, updated_at)
         VALUES ('ord_wh_1', '1700001234', 'u_wh', 'pro', 30, 59000, 5900, 53100, 'WH10', 'pending', 'payos', ?, ?)`
      )
      .run(now, now);

    // Helper matching the exact 16-field official PayOS v2 webhook `data` schema
    const buildOfficialPayosWebhookData = (
      overrides: Record<string, unknown> = {}
    ): Record<string, unknown> => ({
      orderCode: 1700001234,
      amount: 53100,
      description: 'WORDNEST 1700001234',
      accountNumber: '12345678',
      reference: 'TF261227212323',
      transactionDateTime: '2026-12-27 16:25:00',
      currency: 'VND',
      paymentLinkId: '124c33293c43417ab7879e14c8d9eb18',
      code: '00',
      desc: 'Thành công',
      counterAccountBankId: '',
      counterAccountBankName: '',
      counterAccountName: 'NGUYEN VAN A',
      counterAccountNumber: '9876543210',
      virtualAccountName: '',
      virtualAccountNumber: '',
      ...overrides,
    });

    const postWebhook = async (bodyObj: unknown) =>
      worker.fetch(
        new Request('https://worker.test/webhooks/payos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.10' },
          body: JSON.stringify(bodyObj),
        }),
        env,
        ctx
      );

    // 1. Missing signature -> 400; invalid signature -> 401
    assert.equal(
      (await postWebhook({ code: '00', desc: 'success', success: true, data: buildOfficialPayosWebhookData() }))
        .status,
      400
    );
    assert.equal(
      (
        await postWebhook({
          code: '00',
          desc: 'success',
          success: true,
          data: buildOfficialPayosWebhookData(),
          signature: '0'.repeat(64),
        })
      ).status,
      401
    );

    // 2. Oversized >32KB -> 413
    const bigRes = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.11' },
        body: 'x'.repeat(35 * 1024),
      }),
      env,
      ctx
    );
    assert.equal(bigRes.status, 413);

    // 3. Official PayOS webhook URL registration ping (orderCode = 123, full official schema) -> 200 { ok: true, ping: true }
    const pingData = buildOfficialPayosWebhookData({
      orderCode: 123,
      amount: 3000,
      description: 'VQRIO123',
    });
    const pingSig = await computePayosDataSignatureWeb(pingData, TEST_PAYOS.checksumKey);
    const pingRes = await postWebhook({
      code: '00',
      desc: 'success',
      success: true,
      data: pingData,
      signature: pingSig,
    });
    assert.equal(pingRes.status, 200);
    assert.deepEqual(await pingRes.json(), { ok: true, ping: true });

    // 4. HMAC integrity check: mutating ANY field in the 16-field PayOS payload (e.g. counterAccountName or desc)
    // MUST invalidate signature (401) — proves Worker verifies HMAC on raw untouched `data` without stripping fields!
    const officialValidData = buildOfficialPayosWebhookData();
    const officialValidSig = await computePayosDataSignatureWeb(
      officialValidData,
      TEST_PAYOS.checksumKey
    );
    const tamperedFieldRes = await postWebhook({
      code: '00',
      desc: 'success',
      success: true,
      data: { ...officialValidData, counterAccountName: 'TAMPERED NAME' },
      signature: officialValidSig,
    });
    assert.equal(tamperedFieldRes.status, 401);

    // 5. Webhook missing `data.amount` (key completely omitted) -> fail-closed 422
    const omittedAmountData = buildOfficialPayosWebhookData();
    delete omittedAmountData.amount;
    const omittedAmountSig = await computePayosDataSignatureWeb(
      omittedAmountData,
      TEST_PAYOS.checksumKey
    );
    const omittedAmountRes = await postWebhook({
      code: '00',
      desc: 'success',
      success: true,
      data: omittedAmountData,
      signature: omittedAmountSig,
    });
    assert.equal(omittedAmountRes.status, 422);

    // 6. Webhook containing ONLY `data.amountPaid: 53100` and NO `data.amount` -> MUST be rejected 422!
    // (Proves webhook strictly follows PayOS webhook schema `data.amount` and NEVER falls back to `amountPaid`.)
    const amountPaidOnlyData = buildOfficialPayosWebhookData({ amountPaid: 53100 });
    delete amountPaidOnlyData.amount;
    const amountPaidOnlySig = await computePayosDataSignatureWeb(
      amountPaidOnlyData,
      TEST_PAYOS.checksumKey
    );
    const amountPaidOnlyRes = await postWebhook({
      code: '00',
      desc: 'success',
      success: true,
      data: amountPaidOnlyData,
      signature: amountPaidOnlySig,
    });
    assert.equal(
      amountPaidOnlyRes.status,
      422,
      'Webhook with ONLY amountPaid and missing amount MUST fail-closed (422)'
    );

    // 7. Fail-closed on underpaid, zero, negative, null, empty, whitespace, boolean, non-numeric `data.amount` -> 422
    for (const badAmount of [1000, 0, -53100, null, '', '   ', true, 'Infinity', 'NaN']) {
      const badData = buildOfficialPayosWebhookData({ amount: badAmount });
      const badSig = await computePayosDataSignatureWeb(badData, TEST_PAYOS.checksumKey);
      const res = await postWebhook({
        code: '00',
        desc: 'success',
        success: true,
        data: badData,
        signature: badSig,
      });
      assert.equal(res.status, 422, `Webhook data.amount=${String(badAmount)} MUST be rejected with 422`);
    }
    const stillPending = sqlite
      .prepare("SELECT status FROM orders WHERE id = 'ord_wh_1'")
      .get() as { status: string };
    assert.equal(stillPending.status, 'pending');

    // 8. 5x concurrent valid official PayOS v2 webhooks (using `data.amount`, NO `amountPaid`) ->
    // strictly 1 fulfills (`alreadyPaid: false`), 4 idempotent (`alreadyPaid: true`), 1 sub, 1 coupon increment!
    assert.equal(Object.prototype.hasOwnProperty.call(officialValidData, 'amountPaid'), false);
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        postWebhook({
          code: '00',
          desc: 'success',
          success: true,
          data: officialValidData,
          signature: officialValidSig,
        })
      )
    );
    await flush();

    const parsedBodies = await Promise.all(
      responses.map(async (r) => {
        assert.equal(r.status, 200);
        return (await r.json()) as { ok: boolean; alreadyPaid: boolean };
      })
    );
    assert.equal(parsedBodies.filter((b) => b.ok && !b.alreadyPaid).length, 1);
    assert.equal(parsedBodies.filter((b) => b.ok && b.alreadyPaid).length, 4);

    const subs = sqlite.prepare("SELECT * FROM subscriptions WHERE source_order_id = 'ord_wh_1'").all();
    assert.equal(subs.length, 1);
    const coupon = sqlite.prepare("SELECT used_count FROM coupons WHERE code = 'WH10'").get() as {
      used_count: number;
    };
    assert.equal(coupon.used_count, 1);
    const user = sqlite.prepare("SELECT plan_tier, plan_expires_at FROM users WHERE id = 'u_wh'").get() as {
      plan_tier: string;
      plan_expires_at: string;
    };
    assert.equal(user.plan_tier, 'pro');
    assert.ok(user.plan_expires_at);
  } finally {
    sqlite.close();
  }
});

test('Phase 2.6: Atomic D1 batch rollback & meta.changes verification (missing user, subscription constraint, coupon exhausted & mismatch)', async () => {
  // --- 6A: Missing user deleted between pre-read and DB.batch() (even with PRAGMA foreign_keys = OFF!) ---
  {
    const { sqlite, db, seedUser } = await setupWorkerHarness();
    try {
      await seedUser({ id: 'u_ghost', username: 'ghost' });
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES ('ord_ghost', '1700009001', 'u_ghost', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(now, now);

      const res = await fulfillPaidOrderAtomicD1(db, {
        orderCode: '1700009001',
        paidAmountVnd: 59_000,
        _beforeBatchHook: async () => {
          // Simulate user disappearing right before batch even without FK enforcement
          sqlite.exec('PRAGMA foreign_keys = OFF;');
          sqlite.prepare("DELETE FROM users WHERE id = 'u_ghost'").run();
        },
      });

      assert.equal(res.ok, false);
      assert.equal(res.reason, 'atomic_rollback');
      const ordAfter = sqlite
        .prepare("SELECT status FROM orders WHERE id = 'ord_ghost'")
        .get() as { status: string };
      assert.equal(ordAfter.status, 'pending', 'Order MUST roll back to pending when users update affects 0 rows');
      const subCnt = (sqlite.prepare('SELECT COUNT(*) AS cnt FROM subscriptions').get() as { cnt: number }).cnt;
      assert.equal(subCnt, 0, 'Subscription MUST roll back cleanly');
    } finally {
      sqlite.close();
    }
  }

  // --- 6B: Subscription constraint conflict (pre-existing orphan subscription for same source_order_id) ---
  {
    const { sqlite, db, seedUser } = await setupWorkerHarness();
    try {
      await seedUser({ id: 'u_subc', username: 'subc' });
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES ('ord_subc', '1700009002', 'u_subc', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(now, now);
      sqlite
        .prepare(
          `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
           VALUES ('sub_orphan', 'u_subc', 'pro', 'active', ?, ?, 'ord_subc', ?, ?)`
        )
        .run(now, now, now, now);

      const res = await fulfillPaidOrderAtomicD1(db, {
        orderCode: '1700009002',
        paidAmountVnd: 59_000,
      });
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'subscription_constraint');
      const ordAfter = sqlite
        .prepare("SELECT status FROM orders WHERE id = 'ord_subc'")
        .get() as { status: string };
      assert.equal(ordAfter.status, 'pending', 'Order MUST NOT commit paid on subscription constraint conflict');
      const userAfter = sqlite
        .prepare("SELECT plan_tier FROM users WHERE id = 'u_subc'")
        .get() as { plan_tier: string };
      assert.equal(userAfter.plan_tier, 'free');
    } finally {
      sqlite.close();
    }
  }

  // --- 6C-1: 100% coupon concurrency race (5 concurrent checkouts on maxUses=1) ---
  {
    const { sqlite, env, seedUser } = await setupWorkerHarness();
    const { ctx, flush } = createTestCtx();
    try {
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
           VALUES ('FREE100ONE', 'percent', 100, 1, 0, 1, 'admin', ?)`
        )
        .run(now);

      const tokens: string[] = [];
      for (let i = 0; i < 5; i++) {
        const u = await seedUser({ id: `u_free_${i}`, username: `free_${i}` });
        tokens.push(u.token);
      }

      const results = await Promise.all(
        tokens.map((t) =>
          worker.fetch(
            new Request('https://worker.test/public/billing/checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
              body: JSON.stringify({ skuId: 'pro_month', couponCode: 'FREE100ONE' }),
            }),
            env,
            ctx
          )
        )
      );
      await flush();

      const statuses = results.map((r) => r.status);
      assert.equal(statuses.filter((s) => s === 200).length, 1, 'Strictly 1 winner for maxUses=1 coupon');
      assert.equal(statuses.filter((s) => s === 400 || s === 409).length, 4);

      const couponRow = sqlite
        .prepare("SELECT used_count FROM coupons WHERE code = 'FREE100ONE'")
        .get() as { used_count: number };
      assert.equal(couponRow.used_count, 1);

      const paidCnt = (
        sqlite.prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'paid'").get() as { cnt: number }
      ).cnt;
      const pendingCnt = (
        sqlite.prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'pending'").get() as { cnt: number }
      ).cnt;
      const subCnt = (sqlite.prepare('SELECT COUNT(*) AS cnt FROM subscriptions').get() as { cnt: number }).cnt;
      assert.equal(paidCnt, 1);
      assert.equal(pendingCnt, 0, 'Failed 0đ coupon checkouts must not leave orphan pending orders');
      assert.equal(subCnt, 1);
    } finally {
      sqlite.close();
    }
  }

  // --- 6C-2: Real-money PayOS order whose coupon ran out before payment arrived ---
  {
    const { sqlite, db, seedUser } = await setupWorkerHarness();
    try {
      await seedUser({ id: 'u_paid_cex', username: 'paid_cex' });
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
           VALUES ('LASTONE', 'percent', 20, 1, 1, 1, 'admin', ?)`
        )
        .run(now);
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, coupon_code, status, payment_provider, created_at, updated_at)
           VALUES ('ord_cex', '1700009003', 'u_paid_cex', 'pro', 30, 59000, 11800, 47200, 'LASTONE', 'pending', 'payos', ?, ?)`
        )
        .run(now, now);

      const res = await fulfillPaidOrderAtomicD1(db, {
        orderCode: '1700009003',
        paidAmountVnd: 47_200,
        requireCouponAvailable: false,
      });
      assert.equal(res.ok, true);
      assert.equal(res.couponExhaustedWarning, true);
      const cRow = sqlite.prepare("SELECT used_count FROM coupons WHERE code = 'LASTONE'").get() as {
        used_count: number;
      };
      assert.equal(cRow.used_count, 1, 'used_count must NEVER exceed max_uses');
      const warnAudit = sqlite
        .prepare("SELECT action FROM audit_logs WHERE action = 'coupon_exhausted_after_payment'")
        .get() as { action?: string } | undefined;
      assert.equal(warnAudit?.action, 'coupon_exhausted_after_payment');
    } finally {
      sqlite.close();
    }
  }

  // --- 6D: Explicit meta.changes verification catches partial batch mismatch even without SQL throw ---
  {
    const { sqlite, db, seedUser } = await setupWorkerHarness();
    try {
      await seedUser({ id: 'u_mismatch', username: 'mismatch' });
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES ('ord_mm', '1700009004', 'u_mismatch', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(now, now);

      const spoofedDb: D1Database = {
        prepare: (sql) => db.prepare(sql),
        async batch<T = unknown>(stmts: D1PreparedStatement[]) {
          // Simulate broken engine returning 0 changes on user update without throwing
          return stmts.map((_, i) => ({ success: true, meta: { changes: i === 2 ? 0 : 1 } })) as T[];
        },
      };
      const res = await fulfillPaidOrderAtomicD1(spoofedDb, {
        orderCode: '1700009004',
        paidAmountVnd: 59_000,
      });
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'partial_batch_mismatch');
    } finally {
      sqlite.close();
    }
  }
});

test('Phase 2.7: Live Poll isolation + fail-closed amount & Direct Worker 5-Minute Cron 7-state reconciliation', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token: tokenA } = await seedUser({ id: 'u_a', username: 'user_a' });
  const { token: tokenB } = await seedUser({ id: 'u_b', username: 'user_b' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    const nowMs = Date.now();
    const recentIso = new Date(nowMs - 5 * 60 * 1000).toISOString(); // 5m ago (< 15m grace)
    const oldIso = new Date(nowMs - 30 * 60 * 1000).toISOString(); // 30m ago (>= 15m grace)

    const seedOrder = (id: string, code: string, createdAt: string) => {
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_a', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(id, code, createdAt, createdAt);
    };

    seedOrder('ord_1', '1700010001', recentIso); // PAID valid
    seedOrder('ord_2', '1700010002', recentIso); // PAID missing amountPaid (fail-closed!)
    seedOrder('ord_3', '1700010003', recentIso); // CANCELLED
    seedOrder('ord_4', '1700010004', recentIso); // EXPIRED
    seedOrder('ord_5', '1700010005', recentIso); // NETWORK_ERROR (must stay pending!)
    seedOrder('ord_6', '1700010006', recentIso); // NOT_FOUND < 15m grace (must stay pending!)
    seedOrder('ord_7', '1700010007', oldIso); // NOT_FOUND >= 15m grace (orphan -> expired)

    let payosFetchCount = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      payosFetchCount += 1;
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.endsWith('/1700010001')) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p1', status: 'PAID', amount: 59000, amountPaid: 59000 } }),
          { status: 200 }
        );
      }
      if (urlStr.endsWith('/1700010002')) {
        // Missing amountPaid even though amount=59000 -> MUST fail closed!
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p2', status: 'PAID', amount: 59000 } }),
          { status: 200 }
        );
      }
      if (urlStr.endsWith('/1700010003')) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p3', status: 'CANCELLED', amount: 59000, amountPaid: 0 } }),
          { status: 200 }
        );
      }
      if (urlStr.endsWith('/1700010004')) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p4', status: 'EXPIRED', amount: 59000, amountPaid: 0 } }),
          { status: 200 }
        );
      }
      if (urlStr.endsWith('/1700010005')) {
        throw new Error('simulated network reset');
      }
      if (urlStr.endsWith('/1700010006') || urlStr.endsWith('/1700010007')) {
        return new Response(JSON.stringify({ code: '101', desc: 'Not found' }), { status: 404 });
      }
      return new Response(JSON.stringify({ code: '500' }), { status: 500 });
    }) as typeof fetch;

    // 1. Cross-tenant isolation: User B polling User A's order returns null WITHOUT calling PayOS
    const crossRes = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/1700010001', {
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
      env,
      ctx
    );
    assert.equal(crossRes.status, 200);
    assert.deepEqual(await crossRes.json(), { ok: true, order: null, paid: false });
    assert.equal(payosFetchCount, 0);

    // 2. Live poll on ord_2 (PAID missing amountPaid) -> MUST fail-closed and keep pending!
    const failClosedPoll = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/1700010002', {
        headers: { Authorization: `Bearer ${tokenA}` },
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(failClosedPoll.status, 200);
    const fcJson = (await failClosedPoll.json()) as { ok: boolean; paid: boolean; order: { status: string } };
    assert.equal(fcJson.paid, false);
    assert.equal(fcJson.order.status, 'pending');

    // 3. Run direct Worker Cron reconciliation across all 7 orders
    const summary = await reconcilePendingPayosOrdersWorker(env, { nowMs });
    assert.equal(summary.checked, 7);
    assert.equal(summary.rescued, 1); // ord_1
    assert.equal(summary.cancelled, 1); // ord_3
    assert.equal(summary.expired, 2); // ord_4 + ord_7 (aged NOT_FOUND)
    assert.equal(summary.pendingKept, 2); // ord_5 (NETWORK_ERROR) + ord_6 (fresh NOT_FOUND)
    assert.equal(summary.errors, 2); // ord_2 (missing amountPaid) + ord_5 (network error)

    const statusOf = (code: string) =>
      (sqlite.prepare('SELECT status FROM orders WHERE order_code = ?').get(code) as { status: string }).status;
    assert.equal(statusOf('1700010001'), 'paid');
    assert.equal(statusOf('1700010002'), 'pending');
    assert.equal(statusOf('1700010003'), 'cancelled');
    assert.equal(statusOf('1700010004'), 'expired');
    assert.equal(statusOf('1700010005'), 'pending');
    assert.equal(statusOf('1700010006'), 'pending');
    assert.equal(statusOf('1700010007'), 'expired');

    // 4. Verify worker.scheduled() invokes direct Worker reconciliation cleanly
    await worker.scheduled({ cron: '*/5 * * * *' }, env);

    // 5. Verify payos-routes.ts and all payos/* sub-modules use strictly Web-standard APIs (zero node:* / Buffer / process.)
    const payosModulePaths = [
      path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'src', 'payos-routes.ts'),
      ...fs
        .readdirSync(path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'src', 'payos'))
        .filter((f) => f.endsWith('.ts'))
        .map((f) => path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'src', 'payos', f)),
    ];
    for (const filePath of payosModulePaths) {
      const payosRoutesSrc = fs
        .readFileSync(filePath, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');
      assert.ok(!/from\s+['"]node:/.test(payosRoutesSrc), `${filePath} must not import node:*`);
      assert.ok(!/from\s+['"]next\//.test(payosRoutesSrc), `${filePath} must not import next/*`);
      assert.ok(!/\bBuffer\b/.test(payosRoutesSrc), `${filePath} must not reference Buffer`);
      assert.ok(!/\bprocess\./.test(payosRoutesSrc), `${filePath} must not reference process.`);
    }
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2 REMEDIATION TESTS (HIGH-1 & MEDIUM-1..MEDIUM-5)
// ═══════════════════════════════════════════════════════════════════════════

function buildOfficialWebhookDataHelper(
  orderCode: number,
  amount: number,
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    orderCode,
    amount,
    description: `WORDNEST ${orderCode}`,
    accountNumber: '12345678',
    reference: `TF${orderCode}`,
    transactionDateTime: '2026-12-27 16:45:00',
    currency: 'VND',
    paymentLinkId: `plink_${orderCode}`,
    code: '00',
    desc: 'Thành công',
    counterAccountBankId: '',
    counterAccountBankName: '',
    counterAccountName: 'NGUYEN VAN TEST',
    counterAccountNumber: '9876543210',
    virtualAccountName: '',
    virtualAccountNumber: '',
    ...overrides,
  };
}

test('Phase 2.8 (HIGH-1): 5x concurrent duplicate fulfillment on SAME coupon_100 order consumes coupon ONCE & paid order stays immutable', async () => {
  const { sqlite, db, seedUser } = await setupWorkerHarness();
  try {
    await seedUser({ id: 'u_dup_c100', username: 'dup_c100' });
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('DUPFREE100', 'percent', 100, 10, 0, 1, 'admin', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, coupon_code, status, payment_provider, created_at, updated_at)
         VALUES ('ord_c100_same', '1700020001', 'u_dup_c100', 'pro', 30, 59000, 59000, 0, 'DUPFREE100', 'pending', 'coupon_100', ?, ?)`
      )
      .run(now, now);

    // Fire 5 concurrent fulfillments on the EXACT SAME coupon_100 order
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        fulfillPaidOrderAtomicD1(db, {
          orderCode: '1700020001',
          paidAmountVnd: 0,
          skipAmountCheck: true,
          requireCouponAvailable: true,
          providerTxId: `coupon_tx_${idx}`,
          actor: 'worker_coupon_100',
        })
      )
    );

    assert.equal(results.filter((r) => r.ok && !r.alreadyPaid).length, 1, 'Strictly 1 winner must fulfill');
    assert.equal(results.filter((r) => r.ok && r.alreadyPaid).length, 4, 'Remaining 4 must be idempotent alreadyPaid');

    const couponAfter = sqlite
      .prepare("SELECT used_count FROM coupons WHERE code = 'DUPFREE100'")
      .get() as { used_count: number };
    assert.equal(couponAfter.used_count, 1, 'used_count MUST increment strictly once (never 5!)');

    const subsAfter = sqlite
      .prepare("SELECT id, expires_at FROM subscriptions WHERE source_order_id = 'ord_c100_same'")
      .all() as Array<{ id: string; expires_at: string }>;
    assert.equal(subsAfter.length, 1, 'Strictly 1 subscription row must exist');

    const orderSnapshot = sqlite
      .prepare("SELECT status, paid_at, provider_tx_id, updated_at FROM orders WHERE id = 'ord_c100_same'")
      .get() as { status: string; paid_at: string; provider_tx_id: string; updated_at: string };
    assert.equal(orderSnapshot.status, 'paid');
    const userSnapshot = sqlite
      .prepare("SELECT plan_tier, plan_expires_at FROM users WHERE id = 'u_dup_c100'")
      .get() as { plan_tier: string; plan_expires_at: string };
    assert.equal(userSnapshot.plan_tier, 'pro');

    // Call fulfillment a 6th time later on the already-paid order -> MUST NOT mutate anything
    const replayRes = await fulfillPaidOrderAtomicD1(db, {
      orderCode: '1700020001',
      paidAmountVnd: 0,
      skipAmountCheck: true,
      requireCouponAvailable: true,
      providerTxId: 'coupon_tx_replay_late',
      nowMs: Date.now() + 60_000,
    });
    assert.equal(replayRes.ok, true);
    assert.equal(replayRes.alreadyPaid, true);

    const couponReplay = sqlite
      .prepare("SELECT used_count FROM coupons WHERE code = 'DUPFREE100'")
      .get() as { used_count: number };
    const orderReplay = sqlite
      .prepare("SELECT status, paid_at, provider_tx_id, updated_at FROM orders WHERE id = 'ord_c100_same'")
      .get() as { status: string; paid_at: string; provider_tx_id: string; updated_at: string };
    const userReplay = sqlite
      .prepare("SELECT plan_tier, plan_expires_at FROM users WHERE id = 'u_dup_c100'")
      .get() as { plan_tier: string; plan_expires_at: string };
    const subsReplay = sqlite
      .prepare("SELECT id FROM subscriptions WHERE source_order_id = 'ord_c100_same'")
      .all();

    assert.equal(couponReplay.used_count, 1, 'Replay on paid order must NEVER increment coupon');
    assert.deepEqual(orderReplay, orderSnapshot, 'Paid order row must remain immutable');
    assert.deepEqual(userReplay, userSnapshot, 'User entitlement must remain immutable');
    assert.equal(subsReplay.length, 1);
  } finally {
    sqlite.close();
  }
});

test('Phase 2.9 (MEDIUM-4): Overpayment via Webhook AND Live Poll fulfills, preserves order amount, and writes payos_overpayment_detected audit', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_overpay', username: 'overpay_user' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_op_wh', '1700021001', 'u_overpay', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?),
                ('ord_op_poll', '1700021002', 'u_overpay', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now, now, now);

    // 1. Overpayment via Webhook (paid 100,000đ for 59,000đ order -> excess +41,000đ)
    const whData = buildOfficialWebhookDataHelper(1700021001, 100_000);
    const whSig = await computePayosDataSignatureWeb(whData, TEST_PAYOS.checksumKey);
    const whRes = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.11' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: whData, signature: whSig }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(whRes.status, 200);
    const whJson = (await whRes.json()) as { ok: boolean; alreadyPaid: boolean };
    assert.equal(whJson.ok, true);
    assert.equal(whJson.alreadyPaid, false);

    const ordWh = sqlite
      .prepare("SELECT status, final_amount_vnd FROM orders WHERE id = 'ord_op_wh'")
      .get() as { status: string; final_amount_vnd: number };
    assert.equal(ordWh.status, 'paid');
    assert.equal(ordWh.final_amount_vnd, 59_000, 'Must NOT mutate orders.final_amount_vnd on overpayment');

    const whAudit = sqlite
      .prepare("SELECT action, target, detail FROM audit_logs WHERE action = 'payos_overpayment_detected' AND target = '1700021001'")
      .get() as { action: string; target: string; detail: string } | undefined;
    assert.ok(whAudit, 'Webhook overpayment MUST write payos_overpayment_detected audit log');
    assert.match(whAudit.detail, /1700021001/);
    assert.match(whAudit.detail, /59000/);
    assert.match(whAudit.detail, /100000/);
    assert.match(whAudit.detail, /41000/);
    assert.ok(!whAudit.detail.includes(TEST_PAYOS.checksumKey));
    assert.ok(!whAudit.detail.includes(TEST_PAYOS.apiKey));

    // 2. Overpayment via Live Poll (paid 75,000đ for 59,000đ order -> excess +16,000đ)
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: '00',
          data: { id: 'plink_op_poll', status: 'PAID', amount: 59000, amountPaid: 75000 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const pollRes = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/1700021002', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(pollRes.status, 200);
    const pollJson = (await pollRes.json()) as { ok: boolean; paid: boolean };
    assert.equal(pollJson.paid, true);

    const ordPoll = sqlite
      .prepare("SELECT status, final_amount_vnd FROM orders WHERE id = 'ord_op_poll'")
      .get() as { status: string; final_amount_vnd: number };
    assert.equal(ordPoll.status, 'paid');
    assert.equal(ordPoll.final_amount_vnd, 59_000);

    const pollAudit = sqlite
      .prepare("SELECT action, target, detail FROM audit_logs WHERE action = 'payos_overpayment_detected' AND target = '1700021002'")
      .get() as { action: string; target: string; detail: string } | undefined;
    assert.ok(pollAudit, 'Live Poll overpayment MUST write payos_overpayment_detected audit log');
    assert.match(pollAudit.detail, /1700021002/);
    assert.match(pollAudit.detail, /59000/);
    assert.match(pollAudit.detail, /75000/);
    assert.match(pollAudit.detail, /16000/);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.10 (MEDIUM-5): Webhook <-> Live Poll interleaving in both directions is strictly idempotent', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token: token1 } = await seedUser({ id: 'u_int_1', username: 'int_1' });
  const { token: token2 } = await seedUser({ id: 'u_int_2', username: 'int_2' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_wh_first', '1700022001', 'u_int_1', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?),
                ('ord_poll_first', '1700022002', 'u_int_2', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now, now, now);

    let payosFetches = 0;
    globalThis.fetch = (async () => {
      payosFetches += 1;
      return new Response(
        JSON.stringify({
          code: '00',
          data: { id: 'plink_poll_first', status: 'PAID', amount: 59000, amountPaid: 59000 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    // Direction A: Webhook first -> Live Poll second
    const data1 = buildOfficialWebhookDataHelper(1700022001, 59_000);
    const sig1 = await computePayosDataSignatureWeb(data1, TEST_PAYOS.checksumKey);
    const wh1 = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.21' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: data1, signature: sig1 }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(wh1.status, 200);
    assert.equal(((await wh1.json()) as { alreadyPaid: boolean }).alreadyPaid, false);

    const expAfterWh1 = (
      sqlite.prepare("SELECT plan_expires_at FROM users WHERE id = 'u_int_1'").get() as { plan_expires_at: string }
    ).plan_expires_at;

    const pollAfterWh1 = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/1700022001', {
        headers: { Authorization: `Bearer ${token1}` },
      }),
      env,
      ctx
    );
    assert.equal(pollAfterWh1.status, 200);
    assert.equal(((await pollAfterWh1.json()) as { paid: boolean }).paid, true);
    assert.equal(payosFetches, 0, 'Live Poll on already-paid order MUST NOT hit PayOS API');
    assert.equal(
      (sqlite.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE source_order_id = 'ord_wh_first'").get() as { cnt: number }).cnt,
      1
    );
    assert.equal(
      (sqlite.prepare("SELECT plan_expires_at FROM users WHERE id = 'u_int_1'").get() as { plan_expires_at: string }).plan_expires_at,
      expAfterWh1
    );

    // Direction B: Live Poll first -> Delayed Webhook second
    const poll2 = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/1700022002', {
        headers: { Authorization: `Bearer ${token2}` },
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(poll2.status, 200);
    assert.equal(((await poll2.json()) as { paid: boolean }).paid, true);
    assert.equal(payosFetches, 1);

    const expAfterPoll2 = (
      sqlite.prepare("SELECT plan_expires_at FROM users WHERE id = 'u_int_2'").get() as { plan_expires_at: string }
    ).plan_expires_at;

    const data2 = buildOfficialWebhookDataHelper(1700022002, 59_000);
    const sig2 = await computePayosDataSignatureWeb(data2, TEST_PAYOS.checksumKey);
    const whAfterPoll2 = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.22' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: data2, signature: sig2 }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(whAfterPoll2.status, 200);
    assert.equal(((await whAfterPoll2.json()) as { alreadyPaid: boolean }).alreadyPaid, true);
    assert.equal(
      (sqlite.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE source_order_id = 'ord_poll_first'").get() as { cnt: number }).cnt,
      1
    );
    assert.equal(
      (sqlite.prepare("SELECT plan_expires_at FROM users WHERE id = 'u_int_2'").get() as { plan_expires_at: string }).plan_expires_at,
      expAfterPoll2
    );
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.11 (MEDIUM-5): Webhook does NOT revive cancelled/expired orders & ignores valid-HMAC non-paid events', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  await seedUser({ id: 'u_term', username: 'term_user' });
  const { ctx, flush } = createTestCtx();

  try {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_canc', '1700023001', 'u_term', 'pro', 30, 59000, 0, 59000, 'cancelled', 'payos', ?, ?),
                ('ord_expd', '1700023002', 'u_term', 'pro', 30, 59000, 0, 59000, 'expired', 'payos', ?, ?),
                ('ord_nonpaid', '1700023003', 'u_term', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now, now, now, now, now);

    // 1. Valid-HMAC webhook on cancelled order -> 422, MUST stay cancelled
    const dataCanc = buildOfficialWebhookDataHelper(1700023001, 59_000);
    const sigCanc = await computePayosDataSignatureWeb(dataCanc, TEST_PAYOS.checksumKey);
    const resCanc = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.31' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: dataCanc, signature: sigCanc }),
      }),
      env,
      ctx
    );
    assert.equal(resCanc.status, 422);

    // 2. Valid-HMAC webhook on expired order -> 422, MUST stay expired
    const dataExp = buildOfficialWebhookDataHelper(1700023002, 59_000);
    const sigExp = await computePayosDataSignatureWeb(dataExp, TEST_PAYOS.checksumKey);
    const resExp = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.32' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: dataExp, signature: sigExp }),
      }),
      env,
      ctx
    );
    assert.equal(resExp.status, 422);

    // 3. Valid-HMAC webhook with code !== '00' -> 200 ignored, order stays pending
    const dataCode01 = buildOfficialWebhookDataHelper(1700023003, 59_000, { code: '01', desc: 'Failed' });
    const sigCode01 = await computePayosDataSignatureWeb(dataCode01, TEST_PAYOS.checksumKey);
    const resCode01 = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.33' },
        body: JSON.stringify({ code: '01', desc: 'failed', success: true, data: dataCode01, signature: sigCode01 }),
      }),
      env,
      ctx
    );
    assert.equal(resCode01.status, 200);
    const j01 = (await resCode01.json()) as { ok: boolean; ignored: boolean; reason: string };
    assert.equal(j01.ok, true);
    assert.equal(j01.ignored, true);
    assert.equal(j01.reason, 'not_paid_event');

    // 4. Valid-HMAC webhook with success: false -> 200 ignored, order stays pending
    const dataSuccFalse = buildOfficialWebhookDataHelper(1700023003, 59_000);
    const sigSuccFalse = await computePayosDataSignatureWeb(dataSuccFalse, TEST_PAYOS.checksumKey);
    const resSuccFalse = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.34' },
        body: JSON.stringify({ code: '00', desc: 'failed', success: false, data: dataSuccFalse, signature: sigSuccFalse }),
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(resSuccFalse.status, 200);
    const jFalse = (await resSuccFalse.json()) as { ok: boolean; ignored: boolean; reason: string };
    assert.equal(jFalse.ignored, true);
    assert.equal(jFalse.reason, 'not_paid_event');

    // Verify DB state untouched
    const statusOf = (id: string) =>
      (sqlite.prepare('SELECT status FROM orders WHERE id = ?').get(id) as { status: string }).status;
    assert.equal(statusOf('ord_canc'), 'cancelled');
    assert.equal(statusOf('ord_expd'), 'expired');
    assert.equal(statusOf('ord_nonpaid'), 'pending');
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS cnt FROM subscriptions').get() as { cnt: number }).cnt, 0);
    assert.equal(
      (sqlite.prepare("SELECT plan_tier FROM users WHERE id = 'u_term'").get() as { plan_tier: string }).plan_tier,
      'free'
    );
  } finally {
    sqlite.close();
  }
});

test('Phase 2.12 (MEDIUM-3 & MEDIUM-5): Malformed URL encoding -> 400, webhook 503/500 safe JSON, and checkout/webhook 429 rate limits', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_rl', username: 'rl_user' });
  const { ctx } = createTestCtx();

  try {
    // 1. Malformed percent-encoding in GET /public/billing/orders/:orderCode -> 400 (no uncaught URIError)
    const badUriRes = await worker.fetch(
      new Request('https://worker.test/public/billing/orders/%E0%A4%A', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      ctx
    );
    assert.equal(badUriRes.status, 400);
    const badUriJson = (await badUriRes.json()) as { ok: boolean; error: string };
    assert.equal(badUriJson.ok, false);

    // 2. Webhook without PAYOS_CHECKSUM_KEY -> 503
    const envNoSecrets: Env = { ...env, PAYOS_CHECKSUM_KEY: undefined };
    const noSecRes = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.41' },
        body: JSON.stringify({ code: '00', data: {}, signature: 'abc' }),
      }),
      envNoSecrets,
      ctx
    );
    assert.equal(noSecRes.status, 503);

    // 3. Unexpected D1 throw inside /webhooks/payos (after valid HMAC passes) -> clean JSON 500, no crash & no secret leakage
    const brokenDb: D1Database = {
      prepare() {
        throw new Error(`D1 internal error (should not leak ${TEST_PAYOS.checksumKey})`);
      },
      async batch() {
        throw new Error('D1 batch error');
      },
    };
    const brokenEnv: Env = { ...env, DB: brokenDb };
    const validBrokenData = buildOfficialWebhookDataHelper(1700029999, 59_000);
    const validBrokenSig = await computePayosDataSignatureWeb(validBrokenData, TEST_PAYOS.checksumKey);
    const errRes = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.42' },
        body: JSON.stringify({
          code: '00',
          desc: 'success',
          success: true,
          data: validBrokenData,
          signature: validBrokenSig,
        }),
      }),
      brokenEnv,
      ctx
    );
    assert.equal(errRes.status, 500);
    const errText = await errRes.text();
    const errJson = JSON.parse(errText) as { ok: boolean; error: string };
    assert.equal(errJson.ok, false);
    assert.ok(!errText.includes(TEST_PAYOS.checksumKey), 'Error response MUST NOT leak secrets');

    // 4. Checkout rate limit -> 10 valid-SKU attempts (e.g. coupon probing) consume window, 11th returns 429
    for (let i = 0; i < 10; i++) {
      const r = await worker.fetch(
        new Request('https://worker.test/public/billing/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ skuId: 'pro_month', couponCode: `PROBE_${i}` }),
        }),
        env,
        ctx
      );
      assert.equal(r.status, 400);
    }
    const rlCheckout = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    assert.equal(rlCheckout.status, 429);

    // 5. Webhook rate limit -> 120 requests from same IP exhaust window, 121st returns 429
    for (let i = 0; i < 120; i++) {
      const r = await worker.fetch(
        new Request('https://worker.test/webhooks/payos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.99' },
          body: JSON.stringify({ code: '00', data: {} }),
        }),
        env,
        ctx
      );
      assert.equal(r.status, 400);
    }
    const rlWebhook = await worker.fetch(
      new Request('https://worker.test/webhooks/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.99' },
        body: JSON.stringify({ code: '00', data: {} }),
      }),
      env,
      ctx
    );
    assert.equal(rlWebhook.status, 429);
  } finally {
    sqlite.close();
  }
});

test('Phase 2.13 (MEDIUM-1 & MEDIUM-5): Live Poll handles CANCELLED, EXPIRED, UNDERPAID, PROCESSING, NETWORK_ERROR, and PayOS code 231 safely', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_lp', username: 'lp_user' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    const now = new Date().toISOString();
    const cases: Array<{ id: string; code: string; expectedDbStatus: string }> = [
      { id: 'lp_canc', code: '1700024001', expectedDbStatus: 'cancelled' },
      { id: 'lp_exp', code: '1700024002', expectedDbStatus: 'expired' },
      { id: 'lp_under', code: '1700024003', expectedDbStatus: 'pending' },
      { id: 'lp_proc', code: '1700024004', expectedDbStatus: 'pending' },
      { id: 'lp_net', code: '1700024005', expectedDbStatus: 'pending' },
      { id: 'lp_231', code: '1700024006', expectedDbStatus: 'pending' },
    ];
    for (const c of cases) {
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_lp', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(c.id, c.code, now, now);
    }

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.endsWith('/1700024001')) {
        return new Response(JSON.stringify({ code: '00', data: { id: 'p1', status: 'CANCELLED', amountPaid: 0 } }), {
          status: 200,
        });
      }
      if (urlStr.endsWith('/1700024002')) {
        return new Response(JSON.stringify({ code: '00', data: { id: 'p2', status: 'EXPIRED', amountPaid: 0 } }), {
          status: 200,
        });
      }
      if (urlStr.endsWith('/1700024003')) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p3', status: 'UNDERPAID', amount: 59000, amountPaid: 20000 } }),
          { status: 200 }
        );
      }
      if (urlStr.endsWith('/1700024004')) {
        return new Response(JSON.stringify({ code: '00', data: { id: 'p4', status: 'PROCESSING', amountPaid: 0 } }), {
          status: 200,
        });
      }
      if (urlStr.endsWith('/1700024005')) {
        throw new Error('simulated ECONNRESET');
      }
      if (urlStr.endsWith('/1700024006')) {
        // MEDIUM-1: code '231' MUST be treated as API_ERROR -> stay pending!
        return new Response(JSON.stringify({ code: '231', desc: 'Payment request already exists' }), { status: 200 });
      }
      return new Response(JSON.stringify({ code: '500' }), { status: 500 });
    }) as typeof fetch;

    for (const c of cases) {
      const res = await worker.fetch(
        new Request(`https://worker.test/public/billing/orders/${c.code}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        env,
        ctx
      );
      await flush();
      assert.equal(res.status, 200, `Live poll for ${c.id} must return HTTP 200`);
      const json = (await res.json()) as { ok: boolean; paid: boolean; order: { status: string } };
      assert.equal(json.ok, true);
      assert.equal(json.paid, false);
      assert.equal(json.order.status, c.expectedDbStatus, `HTTP response status for ${c.id}`);

      const dbRow = sqlite
        .prepare('SELECT status FROM orders WHERE id = ?')
        .get(c.id) as { status: string };
      assert.equal(dbRow.status, c.expectedDbStatus, `DB status for ${c.id}`);
    }

    assert.equal((sqlite.prepare('SELECT COUNT(*) AS cnt FROM subscriptions').get() as { cnt: number }).cnt, 0);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.14 (MEDIUM-2): Cron caps PayOS calls (default 20, hard max 40), rescues new orders without starvation, and rotates aging orders fairly', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  await seedUser({ id: 'u_cron_fair', username: 'cron_fair' });
  const originalFetch = globalThis.fetch;

  try {
    const baseMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    // Seed 25 old pending orders (2 hours old) that stay PENDING on PayOS (plus one returning code '231')
    for (let i = 1; i <= 25; i++) {
      const createdIso = new Date(baseMs - (120 + i) * 60 * 1000).toISOString();
      const code = String(1700030000 + i);
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_cron_fair', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(`ord_old_${i}`, code, createdIso, createdIso);
    }

    // Seed 3 brand-new pending orders (1-3 minutes old) that are PAID on PayOS
    const newCodes = ['1700039001', '1700039002', '1700039003'];
    for (let i = 0; i < newCodes.length; i++) {
      const createdIso = new Date(baseMs - (i + 1) * 60 * 1000).toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_cron_fair', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(`ord_new_${i + 1}`, newCodes[i], createdIso, createdIso);
    }

    const queriedCodesRun1: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      const code = urlStr.split('/').pop() || '';
      queriedCodesRun1.push(code);
      if (newCodes.includes(code)) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: `p_${code}`, status: 'PAID', amount: 59000, amountPaid: 59000 } }),
          { status: 200 }
        );
      }
      if (code === '1700030025') {
        // MEDIUM-1: even for a >2h old order, code '231' MUST NOT expire the order!
        return new Response(JSON.stringify({ code: '231', desc: 'Unknown 231' }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ code: '00', data: { id: `p_${code}`, status: 'PENDING', amount: 59000, amountPaid: 0 } }),
        { status: 200 }
      );
    }) as typeof fetch;

    // Tick 1: Default cap = 20 PayOS calls. ALL 3 new paid orders MUST be rescued immediately (zero starvation!)
    const run1 = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs });
    assert.equal(run1.checked, 20, 'Default Cron cap MUST be strictly 20 PayOS calls');
    assert.equal(queriedCodesRun1.length, 20);
    assert.equal(run1.rescued, 3, 'All 3 newly paid orders MUST be rescued on Tick 1 despite 25 old pending orders');
    assert.equal(run1.expired, 0, 'Old PENDING or code 231 orders MUST NEVER be auto-expired');

    for (const c of newCodes) {
      const st = (sqlite.prepare('SELECT status FROM orders WHERE order_code = ?').get(c) as { status: string }).status;
      assert.equal(st, 'paid');
    }

    // Track which old orders were NOT yet checked in Tick 1
    const oldCheckedInRun1 = new Set(queriedCodesRun1.filter((c) => !newCodes.includes(c)));
    assert.equal(oldCheckedInRun1.size, 17);
    const oldUncheckedInRun1: string[] = [];
    for (let i = 1; i <= 25; i++) {
      const code = String(1700030000 + i);
      if (!oldCheckedInRun1.has(code)) oldUncheckedInRun1.push(code);
    }
    assert.equal(oldUncheckedInRun1.length, 8);

    // Tick 2 (+5 minutes): Round-robin aging bucket MUST pick up ALL 8 previously unchecked old orders!
    const queriedCodesRun2: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      const code = urlStr.split('/').pop() || '';
      queriedCodesRun2.push(code);
      return new Response(
        JSON.stringify({ code: '00', data: { id: `p_${code}`, status: 'PENDING', amount: 59000, amountPaid: 0 } }),
        { status: 200 }
      );
    }) as typeof fetch;

    const run2 = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 5 * 60 * 1000 });
    assert.equal(run2.checked, 20);
    for (const missedCode of oldUncheckedInRun1) {
      assert.ok(
        queriedCodesRun2.includes(missedCode),
        `Round-robin Tick 2 MUST check previously unchecked order ${missedCode}`
      );
    }

    // Verify order 1700030025 (2h old, PayOS code '231') stayed pending and was NOT expired
    const row231 = sqlite
      .prepare("SELECT status FROM orders WHERE order_code = '1700030025'")
      .get() as { status: string };
    assert.equal(row231.status, 'pending');

    // Hard cap test: seed 25 more old pending orders (total 50 pending) and request maxOrdersPerRun = 999 -> MUST clamp to 40!
    for (let i = 26; i <= 50; i++) {
      const createdIso = new Date(baseMs - (200 + i) * 60 * 1000).toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_cron_fair', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(`ord_old_${i}`, String(1700030000 + i), createdIso, createdIso);
    }
    let run3Fetches = 0;
    globalThis.fetch = (async () => {
      run3Fetches += 1;
      return new Response(
        JSON.stringify({ code: '00', data: { id: 'p_cap', status: 'PENDING', amount: 59000, amountPaid: 0 } }),
        { status: 200 }
      );
    }) as typeof fetch;

    const run3 = await reconcilePendingPayosOrdersWorker(env, {
      nowMs: baseMs + 10 * 60 * 1000,
      maxOrdersPerRun: 999,
    });
    assert.equal(run3.checked, 40, 'maxOrdersPerRun MUST hard-clamp at 40 (under Workers Free 50-subrequest limit)');
    assert.equal(run3Fetches, 40);
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('Phase 2.15 (NEW-LOW-1, NEW-LOW-2, NEW-LOW-3): PayOS redirect refused (redirect:error), maxOrdersPerRun NaN/Infinity/negative guards, and Worker /public 500 never leaks raw exception', async () => {
  const { sqlite, env, seedUser } = await setupWorkerHarness();
  const { token } = await seedUser({ id: 'u_harden', username: 'harden_user' });
  const { ctx, flush } = createTestCtx();
  const originalFetch = globalThis.fetch;

  try {
    // --- 1. NEW-LOW-1: PayOS checkout POST & live status GET enforce `redirect: 'error'` and refuse 3xx ---
    const seenRedirectModes: Array<{ method: string; redirect?: RequestRedirect }> = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenRedirectModes.push({
        method: String(init?.method || 'GET'),
        redirect: init?.redirect,
      });
      // Simulate fetch rejecting on 302 redirect when redirect === 'error'
      if (init?.redirect === 'error') {
        throw new TypeError('unexpected redirect');
      }
      return new Response(null, { status: 302, headers: { Location: 'https://evil.example/steal' } });
    }) as typeof fetch;

    const coRedirectRes = await worker.fetch(
      new Request('https://worker.test/public/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ skuId: 'pro_month' }),
      }),
      env,
      ctx
    );
    await flush();
    // Refused redirect must be treated as TRANSPORT_OR_TIMEOUT (504 retryable) without following redirect!
    assert.equal(coRedirectRes.status, 504);
    assert.equal(seenRedirectModes.length, 1, 'MUST NOT follow redirect (strictly 1 fetch call)');
    assert.equal(seenRedirectModes[0].method, 'POST');
    assert.equal(seenRedirectModes[0].redirect, 'error');

    const coRedirectJson = (await coRedirectRes.json()) as { pendingOrderCode?: string };
    assert.ok(coRedirectJson.pendingOrderCode);

    // Also test GET live status refusing redirect (and keeping order `pending`, never expiring!)
    const pollRedirectRes = await worker.fetch(
      new Request(`https://worker.test/public/billing/orders/${coRedirectJson.pendingOrderCode}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      ctx
    );
    await flush();
    assert.equal(pollRedirectRes.status, 200);
    const pollRedirectJson = (await pollRedirectRes.json()) as { paid: boolean; order: { status: string } };
    assert.equal(pollRedirectJson.paid, false);
    assert.equal(pollRedirectJson.order.status, 'pending');
    assert.equal(seenRedirectModes.length, 2);
    assert.equal(seenRedirectModes[1].method, 'GET');
    assert.equal(seenRedirectModes[1].redirect, 'error');

    // --- 2. NEW-LOW-2: maxOrdersPerRun guards NaN, Infinity, -Infinity, negative, 0, and >40 ---
    const baseMs = Date.UTC(2026, 11, 27, 14, 0, 0);
    for (let i = 1; i <= 45; i++) {
      const createdIso = new Date(baseMs - (60 + i) * 60_000).toISOString();
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, 'u_harden', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
        )
        .run(`ord_h_${i}`, String(1700050000 + i), createdIso, createdIso);
    }

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ code: '00', data: { id: 'p_ok', status: 'PENDING', amountPaid: 0 } }),
        { status: 200 }
      )) as typeof fetch;

    const rNan = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs, maxOrdersPerRun: Number.NaN });
    assert.equal(rNan.checked, 20, 'NaN maxOrdersPerRun must fall back to safe default 20');

    const rInf = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 60_000, maxOrdersPerRun: Number.POSITIVE_INFINITY });
    assert.equal(rInf.checked, 20, '+Infinity maxOrdersPerRun must fall back to safe default 20');

    const rNegInf = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 120_000, maxOrdersPerRun: Number.NEGATIVE_INFINITY });
    assert.equal(rNegInf.checked, 20, '-Infinity maxOrdersPerRun must fall back to safe default 20');

    const rNeg = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 180_000, maxOrdersPerRun: -5 });
    assert.equal(rNeg.checked, 1, 'Negative maxOrdersPerRun must clamp to minimum 1');

    const rZero = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 240_000, maxOrdersPerRun: 0 });
    assert.equal(rZero.checked, 1, 'Zero maxOrdersPerRun must clamp to minimum 1');

    const rOver = await reconcilePendingPayosOrdersWorker(env, { nowMs: baseMs + 300_000, maxOrdersPerRun: 500 });
    assert.equal(rOver.checked, 40, 'Excessive maxOrdersPerRun must clamp to maximum 40');

    // --- 3. NEW-LOW-3: Worker /public/* unexpected exception returns generic HTTP 500 without leaking raw err.message ---
    const secretMarker = 'SENSITIVE_RAW_D1_EXCEPTION_MARKER_9911';
    const brokenDb: D1Database = {
      prepare() {
        throw new Error(`SQLITE_INTERNAL: ${secretMarker} ${TEST_PAYOS.apiKey}`);
      },
      async batch() {
        throw new Error(`SQLITE_BATCH: ${secretMarker}`);
      },
    };
    const brokenEnv: Env = { ...env, DB: brokenDb };
    const errRes = await worker.fetch(
      new Request('https://worker.test/public/billing/orders', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      brokenEnv,
      ctx
    );
    assert.equal(errRes.status, 500);
    const errText = await errRes.text();
    const errJson = JSON.parse(errText) as { ok?: boolean; error?: string };
    assert.equal(errJson.ok, false);
    assert.equal(errJson.error, 'Internal Cloud Gateway error');
    assert.ok(!errText.includes(secretMarker), 'Worker /public 500 MUST NEVER leak raw exception message');
    assert.ok(!errText.includes(TEST_PAYOS.apiKey), 'Worker /public 500 MUST NEVER leak secrets');
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});
