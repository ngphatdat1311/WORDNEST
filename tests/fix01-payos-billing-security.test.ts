import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';
import {
  createSessionToken,
  dbCreateUser,
  dbFindUserById,
  dbFindUserByUsername,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  SESSION_COOKIE_NAME,
  toPublicUser,
} from '../src/lib/auth-db.server.ts';
import {
  commercialCreateCoupon,
  commercialCreateOrder,
  commercialFindCoupon,
  commercialGetOrderByCode,
  commercialGrantSubscription,
  commercialListUserSubscriptions,
  commercialUpdateOrderStatus,
} from '../src/lib/commercial-db.server.ts';
import {
  computePayosDataSignature,
  createVietQrCheckout,
  fulfillPaidOrderOnce,
  redeemClubActivationCode,
} from '../src/lib/payos.server.ts';

// Enable importing Next.js route handlers directly under Node's `--experimental-strip-types`
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/billing/') || url.endsWith('/src/lib/auth-session.server.ts'))
    ) {
      const filePath = fileURLToPath(url);
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return {
        format: 'module',
        shortCircuit: true,
        source: transpiled.outputText,
      };
    }
    return nextLoad(url, context);
  },
});

function withTempLocalEnv() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix01-'));
  const snapshot: Record<string, string | undefined> = {
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_ENABLE_BILLING_SANDBOX: process.env.WORDNEST_ENABLE_BILLING_SANDBOX,
    PAYOS_CLIENT_ID: process.env.PAYOS_CLIENT_ID,
    PAYOS_API_KEY: process.env.PAYOS_API_KEY,
    PAYOS_CHECKSUM_KEY: process.env.PAYOS_CHECKSUM_KEY,
  };

  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_ENABLE_BILLING_SANDBOX;
  delete process.env.PAYOS_CLIENT_ID;
  delete process.env.PAYOS_API_KEY;
  delete process.env.PAYOS_CHECKSUM_KEY;

  return {
    tmpDir,
    restore() {
      for (const [key, val] of Object.entries(snapshot)) {
        if (val === undefined) delete process.env[key];
        else process.env[key] = val;
      }
      invalidateD1UsersCache();
      invalidateCloudMeCache();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('Fix 01 (T7-02): Promise.all 5 concurrent fulfillPaidOrderOnce calls grant subscription strictly ONCE', async () => {
  const env = withTempLocalEnv();
  try {
    const user = await dbCreateUser({
      username: 'fix01_race_buyer',
      displayName: 'Race Buyer',
      password: 'Password@123',
      role: 'learner',
      email: 'race-buyer@example.com',
      actor: 'test',
    });

    const order = await commercialCreateOrder({
      orderCode: '9100000001',
      userId: user.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 59_000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });

    const beforeMs = Date.now();
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        fulfillPaidOrderOnce({
          orderCode: order.orderCode,
          providerTxId: `FT_CONCURRENT_${idx}`,
          paidAmountVnd: 59_000,
          actor: `concurrent_${idx}`,
        })
      )
    );

    const winners = results.filter((r) => r.ok && r.alreadyPaid === false);
    const idempotentLosers = results.filter((r) => r.ok && r.alreadyPaid === true);
    assert.equal(winners.length, 1, 'Exactly one concurrent caller may transition pending -> paid');
    assert.equal(idempotentLosers.length, 4, 'Other 4 callers must observe alreadyPaid: true');

    const subs = await commercialListUserSubscriptions(user.id);
    assert.equal(subs.length, 1, 'Subscription table must contain exactly 1 row');

    const updatedUser = await dbFindUserById(user.id);
    assert.equal(updatedUser?.planTier, 'pro');
    assert.ok(updatedUser?.planExpiresAt);
    const grantedDays = (Date.parse(updatedUser.planExpiresAt) - beforeMs) / (24 * 60 * 60 * 1000);
    assert.ok(
      grantedDays >= 29.9 && grantedDays <= 30.2,
      `Expected ~30 days (not 150 days stacked), got ${grantedDays.toFixed(2)} days`
    );
  } finally {
    env.restore();
  }
});

test('Fix 01 (T7-01): Promise.all 5 concurrent redeemClubActivationCode & 100% coupon checkouts allow strictly 1 winner for maxUses=1', async () => {
  const env = withTempLocalEnv();
  try {
    const learners = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        dbCreateUser({
          username: `fix01_club_u${i}`,
          displayName: `Club User ${i}`,
          password: 'Password@123',
          role: 'learner',
          email: `club-u${i}@example.com`,
          actor: 'test',
        })
      )
    );

    // 1. Club activation code race (maxUses: 1)
    await commercialCreateCoupon({
      code: 'CLB-SINGLE-2027',
      kind: 'club_activation',
      discountValue: 100,
      grantPlanTier: 'club',
      grantDurationDays: 30,
      clubName: 'CLB ĐH KHTN',
      maxUses: 1,
      createdBy: 'admin',
    });

    const clubResults = await Promise.all(
      learners.map((u) =>
        redeemClubActivationCode({
          user: toPublicUser(u),
          code: 'CLB-SINGLE-2027',
        })
      )
    );

    const clubSuccesses = clubResults.filter((r) => r.ok);
    const clubFailures = clubResults.filter((r) => !r.ok);
    assert.equal(clubSuccesses.length, 1, 'Exactly 1 concurrent club redeem should succeed');
    assert.equal(clubFailures.length, 4, 'Other 4 concurrent club redeems must fail');

    const clubCouponAfter = await commercialFindCoupon('CLB-SINGLE-2027');
    assert.equal(clubCouponAfter?.usedCount, 1);

    const upgradedClubUsers = (
      await Promise.all(learners.map((u) => dbFindUserById(u.id)))
    ).filter((u) => u?.planTier === 'club');
    assert.equal(upgradedClubUsers.length, 1, 'Only 1 learner may receive club tier');

    // 2. 100% discount coupon checkout race (maxUses: 1)
    const freeLearners = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        dbCreateUser({
          username: `fix01_free_u${i}`,
          displayName: `Free User ${i}`,
          password: 'Password@123',
          role: 'learner',
          email: `free-u${i}@example.com`,
          actor: 'test',
        })
      )
    );

    await commercialCreateCoupon({
      code: 'FREE100-ONCE',
      kind: 'percent',
      discountValue: 100,
      maxUses: 1,
      createdBy: 'admin',
    });

    const freeCheckoutResults = await Promise.all(
      freeLearners.map((u) =>
        createVietQrCheckout({
          user: toPublicUser(u),
          skuId: 'pro_month',
          couponCode: 'FREE100-ONCE',
          appOrigin: 'http://localhost:3000',
        })
      )
    );

    const freeSuccesses = freeCheckoutResults.filter((r) => r.ok && r.instantActivated);
    const freeFailures = freeCheckoutResults.filter((r) => !r.ok);
    assert.equal(freeSuccesses.length, 1, 'Exactly 1 concurrent 100%-coupon checkout should succeed');
    assert.equal(freeFailures.length, 4, 'Other 4 concurrent 100%-coupon checkouts must be blocked');

    const freeCouponAfter = await commercialFindCoupon('FREE100-ONCE');
    assert.equal(freeCouponAfter?.usedCount, 1, '100% coupon must not be double-decremented');

    const upgradedFreeUsers = (
      await Promise.all(freeLearners.map((u) => dbFindUserById(u.id)))
    ).filter((u) => u?.planTier === 'pro');
    assert.equal(upgradedFreeUsers.length, 1, 'Only 1 learner may receive free 100% Pro tier');
  } finally {
    env.restore();
  }
});

test('Fix 01 (T7-03): Rejects underpaid amounts and cancelled/expired/refunded orders', async () => {
  const env = withTempLocalEnv();
  try {
    const user = await dbCreateUser({
      username: 'fix01_amount_user',
      displayName: 'Amount User',
      password: 'Password@123',
      role: 'learner',
      email: 'amount-user@example.com',
      actor: 'test',
    });

    // 1. Underpaid amount rejected
    const underpaidOrder = await commercialCreateOrder({
      orderCode: '9100000101',
      userId: user.id,
      planTier: 'pro',
      durationDays: 90,
      amountVnd: 149_000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });

    const underpaidRes = await fulfillPaidOrderOnce({
      orderCode: underpaidOrder.orderCode,
      providerTxId: 'FT_UNDERPAID',
      paidAmountVnd: 2_000,
      actor: 'payos_webhook',
    });
    assert.equal(underpaidRes.ok, false);
    assert.match(underpaidRes.error || '', /không đủ/);

    const nanRes = await fulfillPaidOrderOnce({
      orderCode: underpaidOrder.orderCode,
      providerTxId: 'FT_NAN',
      paidAmountVnd: Number.NaN,
      actor: 'payos_webhook',
    });
    assert.equal(nanRes.ok, false);

    assert.equal((await commercialGetOrderByCode(underpaidOrder.orderCode))?.status, 'pending');
    assert.equal((await dbFindUserById(user.id))?.planTier, 'free');

    // 2. Cancelled / expired / refunded orders cannot be fulfilled
    for (const badStatus of ['cancelled', 'expired', 'refunded'] as const) {
      const ord = await commercialCreateOrder({
        orderCode: `91000002_${badStatus}`,
        userId: user.id,
        planTier: 'pro',
        durationDays: 30,
        amountVnd: 59_000,
        discountVnd: 0,
        paymentProvider: 'payos',
      });
      await commercialUpdateOrderStatus({ orderCode: ord.orderCode, status: badStatus });

      const res = await fulfillPaidOrderOnce({
        orderCode: ord.orderCode,
        providerTxId: `FT_${badStatus}`,
        paidAmountVnd: 59_000,
        actor: 'payos_webhook',
      });
      assert.equal(res.ok, false, `Status ${badStatus} must not be fulfilled`);
      assert.equal((await commercialGetOrderByCode(ord.orderCode))?.status, badStatus);
    }

    assert.equal((await dbFindUserById(user.id))?.planTier, 'free');
    assert.equal((await commercialListUserSubscriptions(user.id)).length, 0);
  } finally {
    env.restore();
  }
});

test('Fix 01 (T7-01, T7-02, T8-05): Cloudflare D1 Worker atomic order transition, coupon redeem 409, and cache invalidation', async () => {
  const orders = new Map<string, Record<string, unknown>>([
    [
      '9100000999',
      {
        id: 'ord_d1_1',
        order_code: '9100000999',
        user_id: 'u_d1_1',
        plan_tier: 'pro',
        duration_days: 30,
        amount_vnd: 59000,
        discount_vnd: 0,
        final_amount_vnd: 59000,
        coupon_code: null,
        status: 'pending',
        payment_provider: 'payos',
        provider_tx_id: null,
        checkout_url: null,
        qr_code: null,
        paid_at: null,
        created_at: '2026-12-26T00:00:00.000Z',
        updated_at: '2026-12-26T00:00:00.000Z',
      },
    ],
  ]);
  const coupons = new Map<string, Record<string, unknown>>([
    [
      'D1-RACE-1',
      {
        code: 'D1-RACE-1',
        kind: 'club_activation',
        discount_value: 100,
        grant_plan_tier: 'club',
        grant_duration_days: 30,
        club_name: 'CLB D1',
        max_uses: 1,
        used_count: 0,
        active: 1,
        expires_at: null,
        created_by: 'admin',
        created_at: '2026-12-26T00:00:00.000Z',
      },
    ],
  ]);
  let forceZeroCouponChanges = false;
  const executedQueries: string[] = [];

  const mockDb = {
    prepare(query: string) {
      const q = query.replace(/\s+/g, ' ').trim();
      let bound: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          bound = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          if (q.startsWith('SELECT * FROM orders WHERE order_code = ?')) {
            const row = orders.get(String(bound[0]));
            return (row ? { ...row } : null) as T | null;
          }
          if (q.startsWith('SELECT * FROM coupons WHERE code = ?')) {
            const row = coupons.get(String(bound[0]));
            return (row ? { ...row } : null) as T | null;
          }
          return null;
        },
        async all() {
          return { results: [] };
        },
        async run() {
          executedQueries.push(q);
          if (q.startsWith('UPDATE orders') && q.includes('WHERE order_code = ? AND status = ?')) {
            const [status, providerTxId, checkoutUrl, qrCode, paidAt, updatedAt, orderCode, onlyIfStatus] = bound;
            const row = orders.get(String(orderCode));
            if (row && row.status === onlyIfStatus) {
              row.status = status;
              row.provider_tx_id = providerTxId;
              row.checkout_url = checkoutUrl;
              row.qr_code = qrCode;
              row.paid_at = paidAt;
              row.updated_at = updatedAt;
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (q.startsWith('UPDATE coupons SET used_count = used_count + 1')) {
            const [code, nowIso] = bound;
            const row = coupons.get(String(code));
            if (
              !forceZeroCouponChanges &&
              row &&
              Number(row.active) === 1 &&
              Number(row.used_count) < Number(row.max_uses) &&
              (!row.expires_at || String(row.expires_at) >= String(nowIso))
            ) {
              row.used_count = Number(row.used_count) + 1;
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
    async batch() {
      return [];
    },
  };

  const workerEnv = {
    DB: mockDb,
    WORKER_SECRET: 'test-secret-123',
  };
  const mockCtx = {
    waitUntil() {
      // no-op for unit test
    },
  };

  const headers = {
    'Content-Type': 'application/json',
    'X-WordNest-Worker-Secret': 'test-secret-123',
  };

  // 1. Atomic PATCH /api/commercial/orders/:orderCode with onlyIfStatus: 'pending'
  const patch1 = await worker.fetch(
    new Request('https://worker.test/api/commercial/orders/9100000999', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'paid', onlyIfStatus: 'pending', providerTxId: 'TX1' }),
    }),
    workerEnv as never,
    mockCtx
  );
  assert.equal(patch1.status, 200);
  const body1 = (await patch1.json()) as { ok: boolean; transitioned: boolean; order: { status: string } };
  assert.equal(body1.ok, true);
  assert.equal(body1.transitioned, true);
  assert.equal(body1.order.status, 'paid');

  const patch2 = await worker.fetch(
    new Request('https://worker.test/api/commercial/orders/9100000999', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'paid', onlyIfStatus: 'pending', providerTxId: 'TX2' }),
    }),
    workerEnv as never,
    mockCtx
  );
  assert.equal(patch2.status, 200);
  const body2 = (await patch2.json()) as { ok: boolean; transitioned: boolean; order: { status: string } };
  assert.equal(body2.ok, true);
  assert.equal(body2.transitioned, false, 'Second PATCH must report transitioned: false');
  assert.equal(body2.order.status, 'paid');

  // 2. Atomic POST /api/commercial/coupons/:code/redeem — race simulation where UPDATE yields meta.changes = 0 -> 409
  forceZeroCouponChanges = true;
  const raceRedeem = await worker.fetch(
    new Request('https://worker.test/api/commercial/coupons/D1-RACE-1/redeem', {
      method: 'POST',
      headers,
    }),
    workerEnv as never,
    mockCtx
  );
  assert.equal(raceRedeem.status, 409, 'Lost coupon race (meta.changes === 0) MUST return HTTP 409');
  const raceBody = (await raceRedeem.json()) as { ok: boolean; error: string };
  assert.equal(raceBody.ok, false);
  assert.match(raceBody.error, /hết lượt|không còn hiệu lực/);

  // Verify SQL checked active = 1, used_count < max_uses, and expires_at
  const couponSql = executedQueries.find((q) => q.startsWith('UPDATE coupons SET used_count'));
  assert.ok(couponSql?.includes('active = 1'));
  assert.ok(couponSql?.includes('used_count < max_uses'));
  assert.ok(couponSql?.includes('expires_at IS NULL OR expires_at >= ?'));

  // Now allow genuine redeem -> 200, followed by second redeem -> 409
  forceZeroCouponChanges = false;
  const goodRedeem = await worker.fetch(
    new Request('https://worker.test/api/commercial/coupons/D1-RACE-1/redeem', {
      method: 'POST',
      headers,
    }),
    workerEnv as never,
    mockCtx
  );
  assert.equal(goodRedeem.status, 200);
  const secondRedeem = await worker.fetch(
    new Request('https://worker.test/api/commercial/coupons/D1-RACE-1/redeem', {
      method: 'POST',
      headers,
    }),
    workerEnv as never,
    mockCtx
  );
  assert.equal(secondRedeem.status, 409);

  // 3. Cache invalidation in commercialGrantSubscription (cloudflare_d1 mode)
  const env = withTempLocalEnv();
  let currentPlanTier = 'free';
  let usersListCalls = 0;
  const server = http.createServer((req, res) => {
    const url = req.url || '';
    if (req.method === 'GET' && url === '/api/users') {
      usersListCalls += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          users: [
            {
              id: 'u_cache_1',
              username: 'cache_learner',
              displayName: 'Cache Learner',
              role: 'learner',
              passwordHash: 'scrypt$salt$hash',
              email: 'cache@example.com',
              planTier: currentPlanTier,
              planExpiresAt: currentPlanTier === 'pro' ? '2027-02-01T00:00:00.000Z' : null,
              disabled: false,
              mustChangePassword: false,
              createdAt: '2026-12-26T00:00:00.000Z',
              updatedAt: '2026-12-26T00:00:00.000Z',
            },
          ],
        })
      );
      return;
    }
    if (req.method === 'POST' && url === '/api/commercial/subscriptions') {
      currentPlanTier = 'pro';
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  try {
    process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
    process.env.WORDNEST_D1_WORKER_URL = `http://127.0.0.1:${addr.port}`;
    process.env.WORDNEST_D1_API_SECRET = 'mock-d1-secret';
    invalidateD1UsersCache();

    // Prime the 15s D1 users cache -> user is 'free'
    const before = await dbFindUserById('u_cache_1');
    assert.equal(before?.planTier, 'free');
    const callsAfterPrime = usersListCalls;
    // Second read within 15s hits cache (no extra network call)
    const cached = await dbFindUserById('u_cache_1');
    assert.equal(cached?.planTier, 'free');
    assert.equal(usersListCalls, callsAfterPrime);

    // Grant subscription in cloudflare_d1 mode -> MUST invalidate cache immediately
    await commercialGrantSubscription({
      userId: 'u_cache_1',
      planTier: 'pro',
      expiresAt: '2027-02-01T00:00:00.000Z',
      actor: 'payos_webhook',
      actorId: 'system',
    });

    const after = await dbFindUserById('u_cache_1');
    assert.equal(after?.planTier, 'pro', 'User must immediately see upgraded plan without waiting 15s cache TTL');
    assert.equal(usersListCalls, callsAfterPrime + 1, 'D1 users cache must have been invalidated');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    env.restore();
  }
});

test('Fix 01 (T7-03, T7-22, T7-23): HTTP routes sandbox-confirm, payos/webhook & orders/[orderCode]', async () => {
  const { NextRequest } = await import('next/server');
  const sandboxRoute = await import('../src/app/api/billing/sandbox-confirm/route.ts');
  const webhookRoute = await import('../src/app/api/billing/payos/webhook/route.ts');
  const orderRoute = await import('../src/app/api/billing/orders/[orderCode]/route.ts');

  const env = withTempLocalEnv();
  try {
    const admin = await dbFindUserByUsername('admin');
    const learnerA = await dbCreateUser({
      username: 'fix01_http_a',
      displayName: 'HTTP User A',
      password: 'Password@123',
      role: 'learner',
      email: 'http-a@example.com',
      actor: 'test',
    });
    const learnerB = await dbCreateUser({
      username: 'fix01_http_b',
      displayName: 'HTTP User B',
      password: 'Password@123',
      role: 'learner',
      email: 'http-b@example.com',
      actor: 'test',
    });
    assert.ok(admin);

    const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(admin)}`;
    const learnerACookie = `${SESSION_COOKIE_NAME}=${createSessionToken(learnerA)}`;
    const learnerBCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(learnerB)}`;

    const orderA = await commercialCreateOrder({
      orderCode: '9100000501',
      userId: learnerA.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 59_000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });

    // --- 1. POST /api/billing/sandbox-confirm (T7-22) ---
    // 1a. Missing WORDNEST_ENABLE_BILLING_SANDBOX=1 -> 403 even for Admin
    const sbNoFlag = await sandboxRoute.POST(
      new NextRequest('http://localhost:3000/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ orderCode: orderA.orderCode }),
      })
    );
    assert.equal(sbNoFlag.status, 403);

    // 1b. Flag enabled, but caller is non-admin learner -> 403
    process.env.WORDNEST_ENABLE_BILLING_SANDBOX = '1';
    const sbNonAdmin = await sandboxRoute.POST(
      new NextRequest('http://localhost:3000/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: learnerACookie },
        body: JSON.stringify({ orderCode: orderA.orderCode }),
      })
    );
    assert.equal(sbNonAdmin.status, 403);

    // 1c. Flag enabled + Admin, but PayOS credentials present -> 403
    process.env.PAYOS_CLIENT_ID = 'client_1';
    process.env.PAYOS_API_KEY = 'api_1';
    process.env.PAYOS_CHECKSUM_KEY = 'checksum_secret_fix01';
    const sbWithPayos = await sandboxRoute.POST(
      new NextRequest('http://localhost:3000/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ orderCode: orderA.orderCode }),
      })
    );
    assert.equal(sbWithPayos.status, 403);

    // --- 2. POST /api/billing/payos/webhook (T7-03) ---
    const checksumKey = 'checksum_secret_fix01';
    const sendWebhook = async (payloadData: Record<string, unknown>, topCode = '00', success = true) => {
      const signature = computePayosDataSignature(payloadData, checksumKey);
      return webhookRoute.POST(
        new NextRequest('http://localhost:3000/api/billing/payos/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: topCode,
            desc: 'success',
            success,
            data: payloadData,
            signature,
          }),
        })
      );
    };

    // 2a. Block data.code !== '00' even when top-level code === '00'
    const badDataCodeRes = await sendWebhook({
      orderCode: Number(orderA.orderCode),
      amount: 59_000,
      code: '01',
      desc: 'failed',
      reference: 'FT_BAD_CODE',
    });
    assert.equal(badDataCodeRes.status, 200);
    const badDataCodeBody = (await badDataCodeRes.json()) as { ignored?: boolean };
    assert.equal(badDataCodeBody.ignored, true);
    assert.equal((await commercialGetOrderByCode(orderA.orderCode))?.status, 'pending');

    // 2b. Block underpaid amount
    const underpaidWebhookRes = await sendWebhook({
      orderCode: Number(orderA.orderCode),
      amount: 1_000,
      code: '00',
      desc: 'success',
      reference: 'FT_SHORT_PAY',
    });
    assert.equal(underpaidWebhookRes.status, 422);
    const underpaidWebhookBody = (await underpaidWebhookRes.json()) as { ok: boolean };
    assert.equal(underpaidWebhookBody.ok, false);
    assert.equal((await commercialGetOrderByCode(orderA.orderCode))?.status, 'pending');
    assert.equal((await dbFindUserById(learnerA.id))?.planTier, 'free');

    // 2c. Valid webhook with code === '00' and full amount succeeds
    const validWebhookRes = await sendWebhook({
      orderCode: Number(orderA.orderCode),
      amount: 59_000,
      code: '00',
      desc: 'success',
      reference: 'FT_FULL_PAY',
    });
    assert.equal(validWebhookRes.status, 200);
    const validWebhookBody = (await validWebhookRes.json()) as { ok: boolean; alreadyPaid: boolean };
    assert.equal(validWebhookBody.ok, true);
    assert.equal(validWebhookBody.alreadyPaid, false);
    assert.equal((await commercialGetOrderByCode(orderA.orderCode))?.status, 'paid');
    assert.equal((await dbFindUserById(learnerA.id))?.planTier, 'pro');

    // 1d. Now clear PayOS keys & verify Admin + opt-in flag can confirm a sandbox order
    delete process.env.PAYOS_CLIENT_ID;
    delete process.env.PAYOS_API_KEY;
    delete process.env.PAYOS_CHECKSUM_KEY;
    const orderB = await commercialCreateOrder({
      orderCode: '9100000502',
      userId: learnerB.id,
      planTier: 'self_study',
      durationDays: 365,
      amountVnd: 149_000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });
    const sbAdminOk = await sandboxRoute.POST(
      new NextRequest('http://localhost:3000/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ orderCode: orderB.orderCode }),
      })
    );
    assert.equal(sbAdminOk.status, 200);
    assert.equal((await dbFindUserById(learnerB.id))?.planTier, 'self_study');

    // --- 3. GET /api/billing/orders/[orderCode] (T7-23) ---
    // 3a. Unified 404 for both non-existent order and another user's order (no 403 oracle)
    const notFoundRes = await orderRoute.GET(
      new NextRequest('http://localhost:3000/api/billing/orders/9999999999', {
        method: 'GET',
        headers: { Cookie: learnerBCookie },
      }),
      { params: Promise.resolve({ orderCode: '9999999999' }) }
    );
    const foreignOrderRes = await orderRoute.GET(
      new NextRequest(`http://localhost:3000/api/billing/orders/${orderA.orderCode}`, {
        method: 'GET',
        headers: { Cookie: learnerBCookie },
      }),
      { params: Promise.resolve({ orderCode: orderA.orderCode }) }
    );
    assert.equal(notFoundRes.status, 404);
    assert.equal(foreignOrderRes.status, 404, 'Other user order must also return 404 (not 403)');
    assert.deepEqual(await notFoundRes.json(), await foreignOrderRes.json());

    // 3b. Owner can read own order
    const ownOrderRes = await orderRoute.GET(
      new NextRequest(`http://localhost:3000/api/billing/orders/${orderA.orderCode}`, {
        method: 'GET',
        headers: { Cookie: learnerACookie },
      }),
      { params: Promise.resolve({ orderCode: orderA.orderCode }) }
    );
    assert.equal(ownOrderRes.status, 200);

    // 3c. Rate limit enforced (>30 reqs/min -> 429)
    let hitRateLimit = false;
    for (let i = 0; i < 32; i += 1) {
      const res = await orderRoute.GET(
        new NextRequest(`http://localhost:3000/api/billing/orders/${orderA.orderCode}`, {
          method: 'GET',
          headers: { Cookie: learnerACookie },
        }),
        { params: Promise.resolve({ orderCode: orderA.orderCode }) }
      );
      if (res.status === 429) {
        hitRateLimit = true;
        assert.ok(res.headers.get('Retry-After'));
        break;
      }
    }
    assert.equal(hitRateLimit, true, 'GET /api/billing/orders/[orderCode] must enforce rate limit (429)');
  } finally {
    env.restore();
  }
});
