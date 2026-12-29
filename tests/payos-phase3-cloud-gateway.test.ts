import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';
import {
  createSessionToken as workerCreateSessionToken,
  mapUserRow as workerMapUserRow,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/helpers.ts';
import type {
  D1Database,
  D1PreparedStatement,
  Env,
  ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import { hashPasswordPbkdf2 } from '../src/lib/shared-auth-core.ts';
import { computePayosDataSignatureWeb } from '../src/lib/shared-payos-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const SCHEMA_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
  'utf8'
);

// Enable clean Next.js route handler imports (`next/server`, `@/*`, extensionless relative imports)
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules', 'next', 'server.js');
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
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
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
      (url.includes('/src/app/api/') || url.endsWith('/src/lib/auth-session.server.ts'))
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

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const checkoutRoute = (await import(
  '../src/app/api/billing/checkout/route.ts'
)) as typeof import('../src/app/api/billing/checkout/route.ts');
const orderPollRoute = (await import(
  '../src/app/api/billing/orders/[orderCode]/route.ts'
)) as typeof import('../src/app/api/billing/orders/[orderCode]/route.ts');
const redeemRoute = (await import(
  '../src/app/api/billing/redeem/route.ts'
)) as typeof import('../src/app/api/billing/redeem/route.ts');
const authMeRoute = (await import(
  '../src/app/api/auth/me/route.ts'
)) as typeof import('../src/app/api/auth/me/route.ts');
const authDb = (await import(
  '../src/lib/auth-db.server.ts'
)) as typeof import('../src/lib/auth-db.server.ts');

const CLOUD_ORIGIN = 'https://wordnest-cloud-gateway.test';
const TEST_WORKER_SECRET = 'phase3_worker_secret_never_in_desktop_9988';
const TEST_PAYOS = {
  clientId: 'phase3_payos_client_id',
  apiKey: 'phase3_payos_api_key_secret',
  checksumKey: 'phase3_payos_checksum_key_secret_2026',
};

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
    prepare: (sql) => makePrepared(sql),
    async batch<T = unknown>(stmts: D1PreparedStatement[]) {
      const out: T[] = [];
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        for (const s of stmts) out.push((s as InternalStmt)._execSync() as unknown as T);
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

/**
 * End-to-End Phase 3 Cloud Gateway Harness:
 * Desktop Electron cookie -> Next.js local API routes -> Authorization: Bearer <token>
 * -> REAL Cloudflare Worker (`worker.fetch`) -> REAL in-memory SQLite D1 -> Mocked PayOS API.
 * Strictly guarantees ZERO PayOS secrets & ZERO WORKER_SECRET in Next.js `process.env`!
 */
async function setupPhase3CloudGatewayHarness(opts?: {
  payosHandler?: (url: string, init?: RequestInit) => Promise<Response>;
  workerInterceptor?: (url: string, init?: RequestInit) => Promise<Response | null>;
}) {
  resetInMemorySecurityCaches();
  authDb.invalidateCloudMeCache();

  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);

  const workerEnv: Env = {
    DB: db,
    WORKER_SECRET: TEST_WORKER_SECRET,
    APP_ORIGIN: 'https://wordnest.vn',
    PAYOS_CLIENT_ID: TEST_PAYOS.clientId,
    PAYOS_API_KEY: TEST_PAYOS.apiKey,
    PAYOS_CHECKSUM_KEY: TEST_PAYOS.checksumKey,
  };

  const pendingWaitUntil: Promise<unknown>[] = [];
  const workerCtx: ExecutionContext = {
    waitUntil(p: Promise<unknown>) {
      pendingWaitUntil.push(p);
    },
  };

  const envKeys = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_AUTH_DB_PATH',
    'PAYOS_CLIENT_ID',
    'PAYOS_API_KEY',
    'PAYOS_CHECKSUM_KEY',
  ] as const;
  const savedEnv: Record<string, string | undefined> = {};
  for (const k of envKeys) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
  // Configure Desktop Zero-Secret Cloud Gateway mode (ONLY public Cloud URL, ZERO secrets!)
  process.env.WORDNEST_CLOUD_URL = CLOUD_ORIGIN;

  let payosCallCount = 0;
  let workerCallCount = 0;
  let capturedAuthHeaders: string[] = [];
  let payosHandler =
    opts?.payosHandler ??
    (async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v2/payment-requests') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}')) as { orderCode?: number };
        return new Response(
          JSON.stringify({
            code: '00',
            desc: 'success',
            data: {
              id: `plink_${body.orderCode}`,
              paymentLinkId: `plink_${body.orderCode}`,
              qrCode: `00020101021238570010A000000727012700069704220113WORDNEST${body.orderCode}53037045802VN6304ABCD`,
              checkoutUrl: `https://pay.payos.vn/web/plink_${body.orderCode}`,
              bin: '970422',
              accountNumber: '0987654321',
              accountName: 'WORDNEST JSC',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          code: '00',
          data: { id: 'plink_pending', status: 'PENDING', amount: 59000, amountPaid: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
  let workerInterceptor = opts?.workerInterceptor;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    if (urlStr.startsWith(CLOUD_ORIGIN)) {
      workerCallCount += 1;
      const headers = new Headers(init?.headers);
      const authHeader = headers.get('Authorization');
      if (authHeader) capturedAuthHeaders.push(authHeader);

      if (workerInterceptor) {
        const intercepted = await workerInterceptor(urlStr, init);
        if (intercepted) return intercepted;
      }
      const req = new Request(urlStr, init);
      const res = await worker.fetch(req, workerEnv, workerCtx);
      await Promise.allSettled(pendingWaitUntil.splice(0));
      return res;
    }

    if (urlStr.startsWith('https://api-merchant.payos.vn')) {
      payosCallCount += 1;
      return payosHandler(urlStr, init);
    }

    throw new Error(`Unexpected external fetch in Phase 3 test: ${urlStr}`);
  }) as typeof fetch;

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
    const row = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(params.id) as Record<
      string,
      unknown
    >;
    const token = await workerCreateSessionToken(workerMapUserRow(row), 3600, workerEnv);
    return {
      token,
      cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
    };
  }

  function makeNextReq(
    urlPath: string,
    opts?: { method?: string; cookie?: string; body?: unknown }
  ) {
    const headers: Record<string, string> = {};
    if (opts?.cookie) headers.cookie = opts.cookie;
    if (opts?.body !== undefined) headers['content-type'] = 'application/json';
    return new NextRequest(`http://127.0.0.1:3210${urlPath}`, {
      method: opts?.method || (opts?.body !== undefined ? 'POST' : 'GET'),
      headers,
      ...(opts?.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });
  }

  return {
    sqlite,
    workerEnv,
    workerCtx,
    seedUser,
    makeNextReq,
    getStats: () => ({ payosCallCount, workerCallCount, capturedAuthHeaders: [...capturedAuthHeaders] }),
    resetCounters: () => {
      payosCallCount = 0;
      workerCallCount = 0;
      capturedAuthHeaders = [];
    },
    setPayosHandler: (fn: (url: string, init?: RequestInit) => Promise<Response>) => {
      payosHandler = fn;
    },
    setWorkerInterceptor: (fn?: (url: string, init?: RequestInit) => Promise<Response | null>) => {
      workerInterceptor = fn;
    },
    cleanup: () => {
      globalThis.fetch = originalFetch;
      authDb.invalidateCloudMeCache();
      resetInMemorySecurityCaches();
      for (const k of envKeys) {
        if (savedEnv[k] === undefined) delete process.env[k];
        else process.env[k] = savedEnv[k];
      }
      sqlite.close();
    },
  };
}

test('Phase 3.1: Desktop Cloud Gateway Checkout -> Worker -> PayOS VietQR, strict zero-entitlement on QR, Polling pending->paid & immediate cloudMe cache invalidation', async () => {
  const h = await setupPhase3CloudGatewayHarness();
  try {
    assert.equal(authDb.isCloudGatewayMode(), true, 'Must run in Desktop Zero-Secret Cloud Gateway mode');
    assert.equal(process.env.PAYOS_API_KEY, undefined, 'Desktop runtime MUST NOT hold PAYOS_API_KEY');
    assert.equal(process.env.PAYOS_CHECKSUM_KEY, undefined, 'Desktop runtime MUST NOT hold PAYOS_CHECKSUM_KEY');

    const userA = await h.seedUser({ id: 'p3_u_a', username: 'p3_buyer_a' });
    const userB = await h.seedUser({ id: 'p3_u_b', username: 'p3_other_b' });

    // 1. Unauthenticated checkout -> 401
    const unauthRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', { body: { skuId: 'pro_month' } })
    );
    assert.equal(unauthRes.status, 401);

    // 2. Warm `cloudMeCache` via GET /api/auth/me (user A is `free`)
    const meBeforeRes = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userA.cookie })
    );
    assert.equal(meBeforeRes.status, 200);
    const meBefore = (await meBeforeRes.json()) as {
      authenticated: boolean;
      effectivePlanTier: string;
      user: { planTier: string };
    };
    assert.equal(meBefore.authenticated, true);
    assert.equal(meBefore.effectivePlanTier, 'free');

    // 3. Invalid SKU -> 400 from Worker propagated cleanly
    const badSkuRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', {
        cookie: userA.cookie,
        body: { skuId: 'invalid_sku_xyz' },
      })
    );
    assert.equal(badSkuRes.status, 400);

    // 4. Valid VietQR checkout via Cloud Gateway -> returns QR DataURL, checkoutUrl, bankInfo, order pending
    const coRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', {
        cookie: userA.cookie,
        body: { skuId: 'pro_month' },
      })
    );
    assert.equal(coRes.status, 200);
    const coText = await coRes.text();
    assert.ok(!coText.includes(TEST_PAYOS.apiKey), 'Checkout response MUST NEVER leak PAYOS_API_KEY');
    assert.ok(!coText.includes(TEST_PAYOS.checksumKey), 'Checkout response MUST NEVER leak PAYOS_CHECKSUM_KEY');
    assert.ok(!coText.includes(userA.token), 'Checkout response MUST NEVER echo Bearer token');

    const coJson = JSON.parse(coText) as {
      ok: boolean;
      sandboxMode: boolean;
      instantActivated?: boolean;
      order: { orderCode: string; status: string; finalAmountVnd: number; planTier: string };
      qrCode: string;
      qrDataUrl: string;
      checkoutUrl: string;
      transferContent: string;
      bankInfo: { bankName: string; accountNumber: string; accountName: string };
    };
    assert.equal(coJson.ok, true);
    assert.equal(coJson.sandboxMode, false);
    assert.equal(Boolean(coJson.instantActivated), false);
    assert.equal(coJson.order.status, 'pending');
    assert.equal(coJson.order.finalAmountVnd, 69_000);
    assert.ok(coJson.qrCode.includes(coJson.order.orderCode));
    assert.ok(coJson.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(coJson.checkoutUrl.startsWith('https://pay.payos.vn/'));
    assert.equal(coJson.bankInfo.accountNumber, '0987654321');
    assert.ok(
      h.getStats().capturedAuthHeaders.some((hdr) => hdr === `Bearer ${userA.token}`),
      'Next.js MUST forward exact session Bearer token to Worker'
    );

    // 5. CRITICAL: Receiving QR / checkoutUrl MUST NEVER grant entitlement!
    const meStillFreeRes = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userA.cookie })
    );
    const meStillFree = (await meStillFreeRes.json()) as { effectivePlanTier: string };
    assert.equal(meStillFree.effectivePlanTier, 'free', 'QR/checkoutUrl MUST NOT upgrade user');

    // 6. Ownership isolation: User B polling User A's order -> strictly HTTP 404 & 0 PayOS fetches
    h.resetCounters();
    const crossPollRes = await orderPollRoute.GET(
      h.makeNextReq(`/api/billing/orders/${coJson.order.orderCode}`, {
        method: 'GET',
        cookie: userB.cookie,
      }),
      { params: Promise.resolve({ orderCode: coJson.order.orderCode }) }
    );
    assert.equal(crossPollRes.status, 404);
    assert.equal(h.getStats().payosCallCount, 0, 'Cross-user poll MUST NOT invoke PayOS API');

    // 7. Poll while still PENDING on PayOS -> 200 paid: false, status: pending
    const pendingPollRes = await orderPollRoute.GET(
      h.makeNextReq(`/api/billing/orders/${coJson.order.orderCode}`, {
        method: 'GET',
        cookie: userA.cookie,
      }),
      { params: Promise.resolve({ orderCode: coJson.order.orderCode }) }
    );
    assert.equal(pendingPollRes.status, 200);
    const pendingPollJson = (await pendingPollRes.json()) as {
      ok: boolean;
      paid: boolean;
      order: { status: string };
    };
    assert.equal(pendingPollJson.ok, true);
    assert.equal(pendingPollJson.paid, false);
    assert.equal(pendingPollJson.order.status, 'pending');

    // 8. PayOS confirms PAID -> Live Poll via Next.js -> Worker fulfills -> cloudMeCache invalidated!
    h.setPayosHandler(async () =>
      new Response(
        JSON.stringify({
          code: '00',
          data: {
            id: `plink_${coJson.order.orderCode}`,
            status: 'PAID',
            amount: 69_000,
            amountPaid: 69_000,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const paidPollRes = await orderPollRoute.GET(
      h.makeNextReq(`/api/billing/orders/${coJson.order.orderCode}`, {
        method: 'GET',
        cookie: userA.cookie,
      }),
      { params: Promise.resolve({ orderCode: coJson.order.orderCode }) }
    );
    assert.equal(paidPollRes.status, 200);
    const paidPollJson = (await paidPollRes.json()) as {
      ok: boolean;
      paid: boolean;
      order: { status: string };
      user?: { planTier: string };
    };
    assert.equal(paidPollJson.ok, true);
    assert.equal(paidPollJson.paid, true);
    assert.equal(paidPollJson.order.status, 'paid');
    assert.equal(paidPollJson.user?.planTier, 'pro');

    // 9. IMMEDIATELY call GET /api/auth/me (within 15s cloudMeCache TTL!) -> MUST return upgraded `pro`!
    const meAfterRes = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userA.cookie })
    );
    assert.equal(meAfterRes.status, 200);
    const meAfter = (await meAfterRes.json()) as {
      effectivePlanTier: string;
      user: { planTier: string; planExpiresAt: string | null };
    };
    assert.equal(
      meAfter.effectivePlanTier,
      'pro',
      'cloudMeCache MUST be invalidated immediately after Worker confirms paid!'
    );
    assert.equal(meAfter.user.planTier, 'pro');
    assert.ok(meAfter.user.planExpiresAt);
  } finally {
    h.cleanup();
  }
});

test('Phase 3.2: Policy PA3 blocks active self_study -> pro with 409 + remainingDays, succeeds only after explicit acknowledgePlanSwitch: true', async () => {
  const h = await setupPhase3CloudGatewayHarness();
  try {
    const remaining200DaysIso = new Date(Date.now() + 200 * 86_400_000).toISOString();
    const selfStudyUser = await h.seedUser({
      id: 'p3_u_pa3',
      username: 'p3_pa3_buyer',
      planTier: 'self_study',
      planExpiresAt: remaining200DaysIso,
    });

    // 1. Attempt Pro checkout WITHOUT acknowledgePlanSwitch -> HTTP 409 PLAN_SWITCH_ACK_REQUIRED
    const blockedRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', {
        cookie: selfStudyUser.cookie,
        body: { skuId: 'pro_month' },
      })
    );
    assert.equal(blockedRes.status, 409);
    const blockedJson = (await blockedRes.json()) as {
      ok: boolean;
      code: string;
      requiresAcknowledgement: boolean;
      currentPlanTier: string;
      targetPlanTier: string;
      remainingDays: number;
      error: string;
    };
    assert.equal(blockedJson.ok, false);
    assert.equal(blockedJson.code, 'PLAN_SWITCH_ACK_REQUIRED');
    assert.equal(blockedJson.requiresAcknowledgement, true);
    assert.equal(blockedJson.currentPlanTier, 'self_study');
    assert.equal(blockedJson.targetPlanTier, 'pro');
    assert.ok(blockedJson.remainingDays >= 199 && blockedJson.remainingDays <= 201);
    assert.equal(
      (h.sqlite.prepare('SELECT COUNT(*) AS cnt FROM orders').get() as { cnt: number }).cnt,
      0,
      'PA3 block MUST NOT create any order before confirmation'
    );

    // 2. Re-submit WITH acknowledgePlanSwitch: true -> HTTP 200, QR generated
    const ackRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', {
        cookie: selfStudyUser.cookie,
        body: { skuId: 'pro_month', acknowledgePlanSwitch: true },
      })
    );
    assert.equal(ackRes.status, 200);
    const ackJson = (await ackRes.json()) as {
      ok: boolean;
      order: { orderCode: string; status: string };
      qrDataUrl: string;
    };
    assert.equal(ackJson.ok, true);
    assert.equal(ackJson.order.status, 'pending');
    assert.ok(ackJson.qrDataUrl.startsWith('data:image/png;base64,'));

    // 3. Complete via official PayOS Webhook -> verify PA3 expiry policy preserved (fresh ~30d Pro, NOT 230d!)
    const whData: Record<string, unknown> = {
      orderCode: Number(ackJson.order.orderCode),
      amount: 69_000,
      description: `WORDNEST ${ackJson.order.orderCode}`,
      accountNumber: '0987654321',
      reference: 'TF_PA3_01',
      transactionDateTime: '2026-12-27 17:00:00',
      currency: 'VND',
      paymentLinkId: `plink_${ackJson.order.orderCode}`,
      code: '00',
      desc: 'Thành công',
      counterAccountBankId: '',
      counterAccountBankName: '',
      counterAccountName: 'PA3 TEST',
      counterAccountNumber: '111222333',
      virtualAccountName: '',
      virtualAccountNumber: '',
    };
    const whSig = await computePayosDataSignatureWeb(whData, TEST_PAYOS.checksumKey);
    const whRes = await worker.fetch(
      new Request(`${CLOUD_ORIGIN}/webhooks/payos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.55' },
        body: JSON.stringify({ code: '00', desc: 'success', success: true, data: whData, signature: whSig }),
      }),
      h.workerEnv,
      h.workerCtx
    );
    assert.equal(whRes.status, 200);

    // Poll via Next.js -> invalidates cloudMeCache and returns paid: true
    const pollRes = await orderPollRoute.GET(
      h.makeNextReq(`/api/billing/orders/${ackJson.order.orderCode}`, {
        method: 'GET',
        cookie: selfStudyUser.cookie,
      }),
      { params: Promise.resolve({ orderCode: ackJson.order.orderCode }) }
    );
    assert.equal(pollRes.status, 200);
    assert.equal(((await pollRes.json()) as { paid: boolean }).paid, true);

    const meRes = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: selfStudyUser.cookie })
    );
    const meJson = (await meRes.json()) as {
      effectivePlanTier: string;
      user: { planTier: string; planExpiresAt: string };
    };
    assert.equal(meJson.effectivePlanTier, 'pro');
    const daysUntilExpiry = (Date.parse(meJson.user.planExpiresAt) - Date.now()) / 86_400_000;
    assert.ok(
      daysUntilExpiry >= 29 && daysUntilExpiry <= 31,
      `PA3 MUST NOT alter subscription expiry policy (expected ~30d Pro, got ${daysUntilExpiry.toFixed(1)}d)`
    );
  } finally {
    h.cleanup();
  }
});

test('Phase 3.3: Club redemption via /api/billing/redeem -> Worker /public/billing/redeem-club (success, invalid, wrong kind, exhausted 409 & entitlement refresh)', async () => {
  const h = await setupPhase3CloudGatewayHarness();
  try {
    const userA = await h.seedUser({ id: 'p3_club_a', username: 'p3_club_a' });
    const userB = await h.seedUser({ id: 'p3_club_b', username: 'p3_club_b' });
    const now = new Date().toISOString();

    // Seed 1 club_activation code (max_uses=1) + 1 regular percent coupon
    h.sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, created_by, created_at)
         VALUES ('CLB-BK-P3', 'club_activation', 0, 'club', 90, 'CLB TOEIC BK', 1, 0, 1, 'admin', ?),
                ('SALE20-P3', 'percent', 20, NULL, NULL, NULL, 5, 0, 1, 'admin', ?)`
      )
      .run(now, now);

    // Warm cloudMeCache for User A (`free`)
    const meBefore = (await (
      await authMeRoute.GET(h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userA.cookie }))
    ).json()) as { effectivePlanTier: string };
    assert.equal(meBefore.effectivePlanTier, 'free');

    // 1. Nonexistent code -> 404
    const notFoundRes = await redeemRoute.POST(
      h.makeNextReq('/api/billing/redeem', { cookie: userA.cookie, body: { code: 'NO-SUCH-CLB' } })
    );
    assert.equal(notFoundRes.status, 404);

    // 2. Order discount coupon submitted to Club tab -> 400
    const wrongKindRes = await redeemRoute.POST(
      h.makeNextReq('/api/billing/redeem', { cookie: userA.cookie, body: { code: 'SALE20-P3' } })
    );
    assert.equal(wrongKindRes.status, 400);

    // 3. Valid Club activation code -> 200, cloudMeCache invalidated immediately
    const okRes = await redeemRoute.POST(
      h.makeNextReq('/api/billing/redeem', { cookie: userA.cookie, body: { code: 'clb-bk-p3' } })
    );
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as {
      ok: boolean;
      planTier: string;
      clubName: string;
      expiresAt: string;
    };
    assert.equal(okJson.ok, true);
    assert.equal(okJson.planTier, 'club');
    assert.equal(okJson.clubName, 'CLB TOEIC BK');
    assert.ok(okJson.expiresAt);

    // Immediately verify /api/auth/me returns upgraded club entitlement (with Pro-level entitlements)
    const meAfterA = (await (
      await authMeRoute.GET(h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userA.cookie }))
    ).json()) as {
      effectivePlanTier: string;
      user: { planTier: string; clubName: string };
      entitlements: { tier: string; unlimitedVocab: boolean } | null;
    };
    assert.equal(meAfterA.effectivePlanTier, 'club');
    assert.equal(meAfterA.user.planTier, 'club');
    assert.equal(meAfterA.user.clubName, 'CLB TOEIC BK');
    assert.equal(meAfterA.entitlements?.tier, 'club');

    // 4. Exhausted code on User B -> HTTP 409, User B stays free
    const exhaustedRes = await redeemRoute.POST(
      h.makeNextReq('/api/billing/redeem', { cookie: userB.cookie, body: { code: 'CLB-BK-P3' } })
    );
    assert.equal(exhaustedRes.status, 409);
    const meAfterB = (await (
      await authMeRoute.GET(h.makeNextReq('/api/auth/me', { method: 'GET', cookie: userB.cookie }))
    ).json()) as { effectivePlanTier: string };
    assert.equal(meAfterB.effectivePlanTier, 'free');
  } finally {
    h.cleanup();
  }
});

test('Phase 3.4: Worker timeout/network error, PayOS timeout recovery (504 pendingOrderCode), polling terminal states (cancelled/expired) & Desktop offline safety', async () => {
  const h = await setupPhase3CloudGatewayHarness();
  try {
    const user = await h.seedUser({ id: 'p3_u_net', username: 'p3_net_user' });
    // Warm cloudMeCache so auth passes even when Worker temporarily drops on subsequent billing calls
    const meWarm = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: user.cookie })
    );
    assert.equal(meWarm.status, 200);

    // 1. Worker unreachable (Desktop offline / network error) -> checkout/poll/redeem return 503 retryable, zero token leak
    h.setWorkerInterceptor(async (url) => {
      if (url.includes('/public/billing/')) {
        throw new Error(`ECONNREFUSED simulated offline (${user.token})`);
      }
      return null;
    });

    const offCheckout = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', { cookie: user.cookie, body: { skuId: 'pro_month' } })
    );
    assert.equal(offCheckout.status, 503);
    const offCoText = await offCheckout.text();
    assert.ok(!offCoText.includes(user.token), 'Offline error MUST NOT leak Bearer token');
    assert.equal((JSON.parse(offCoText) as { retryable?: boolean }).retryable, true);

    const offPoll = await orderPollRoute.GET(
      h.makeNextReq('/api/billing/orders/1700099999', { method: 'GET', cookie: user.cookie }),
      { params: Promise.resolve({ orderCode: '1700099999' }) }
    );
    assert.equal(offPoll.status, 503);
    assert.equal(((await offPoll.json()) as { retryable?: boolean }).retryable, true);

    const offRedeem = await redeemRoute.POST(
      h.makeNextReq('/api/billing/redeem', { cookie: user.cookie, body: { code: 'CLB-OFF' } })
    );
    assert.equal(offRedeem.status, 503);
    assert.equal(((await offRedeem.json()) as { retryable?: boolean }).retryable, true);

    // 2. Worker timeout (AbortError) -> HTTP 504 retryable
    h.setWorkerInterceptor(async (url) => {
      if (url.includes('/public/billing/checkout')) {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'TimeoutError';
        throw abortErr;
      }
      return null;
    });
    const timeoutCo = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', { cookie: user.cookie, body: { skuId: 'pro_month' } })
    );
    assert.equal(timeoutCo.status, 504);
    assert.equal(((await timeoutCo.json()) as { retryable?: boolean }).retryable, true);

    // 3. PayOS timeout inside Worker -> Worker returns 504 + pendingOrderCode -> Next.js forwards 504 + pendingOrderCode
    h.setWorkerInterceptor(undefined);
    h.setPayosHandler(async () => {
      throw new Error('simulated PayOS timeout');
    });
    const payosTimeoutCo = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', { cookie: user.cookie, body: { skuId: 'pro_month' } })
    );
    assert.equal(payosTimeoutCo.status, 504);
    const payosTimeoutJson = (await payosTimeoutCo.json()) as {
      ok: boolean;
      retryable: boolean;
      pendingOrderCode: string;
    };
    assert.equal(payosTimeoutJson.ok, false);
    assert.equal(payosTimeoutJson.retryable, true);
    assert.ok(payosTimeoutJson.pendingOrderCode);

    // 4. Terminal states during polling: CANCELLED and EXPIRED -> paid: false, status updated cleanly
    const now = new Date().toISOString();
    h.sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_p3_canc', '1700088001', 'p3_u_net', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?),
                ('ord_p3_exp',  '1700088002', 'p3_u_net', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now, now, now);

    h.setPayosHandler(async (url) => {
      if (url.endsWith('/1700088001')) {
        return new Response(
          JSON.stringify({ code: '00', data: { id: 'p_c', status: 'CANCELLED', amountPaid: 0 } }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ code: '00', data: { id: 'p_e', status: 'EXPIRED', amountPaid: 0 } }),
        { status: 200 }
      );
    });

    const cancRes = await orderPollRoute.GET(
      h.makeNextReq('/api/billing/orders/1700088001', { method: 'GET', cookie: user.cookie }),
      { params: Promise.resolve({ orderCode: '1700088001' }) }
    );
    const cancJson = (await cancRes.json()) as { ok: boolean; paid: boolean; order: { status: string } };
    assert.equal(cancRes.status, 200);
    assert.equal(cancJson.paid, false);
    assert.equal(cancJson.order.status, 'cancelled');

    const expRes = await orderPollRoute.GET(
      h.makeNextReq('/api/billing/orders/1700088002', { method: 'GET', cookie: user.cookie }),
      { params: Promise.resolve({ orderCode: '1700088002' }) }
    );
    const expJson = (await expRes.json()) as { ok: boolean; paid: boolean; order: { status: string } };
    assert.equal(expRes.status, 200);
    assert.equal(expJson.paid, false);
    assert.equal(expJson.order.status, 'expired');

    // 5. 100% discount coupon instant activation via Cloud Gateway -> immediate entitlement update
    h.sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('FREE100P3', 'percent', 100, 1, 0, 1, 'admin', ?)`
      )
      .run(now);
    const freeRes = await checkoutRoute.POST(
      h.makeNextReq('/api/billing/checkout', {
        cookie: user.cookie,
        body: { skuId: 'pro_month', couponCode: 'FREE100P3' },
      })
    );
    assert.equal(freeRes.status, 200);
    const freeJson = (await freeRes.json()) as { ok: boolean; instantActivated: boolean; order: { status: string } };
    assert.equal(freeJson.ok, true);
    assert.equal(freeJson.instantActivated, true);
    assert.equal(freeJson.order.status, 'paid');

    const meNow = (await (
      await authMeRoute.GET(h.makeNextReq('/api/auth/me', { method: 'GET', cookie: user.cookie }))
    ).json()) as { effectivePlanTier: string };
    assert.equal(meNow.effectivePlanTier, 'pro');
  } finally {
    h.cleanup();
  }
});

test('Phase 3.5: Local/Offline mode remains intact (zero regression) & BillingCheckoutModal enforces PA3 UI + zero PayOS secrets in client', async () => {
  // 1. Verify local_file mode still works without Cloud Gateway configured
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p3-local-'));
  const saved = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  };
  try {
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
    delete process.env.WORDNEST_CLOUD_URL;
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    assert.equal(authDb.isCloudGatewayMode(), false);
    assert.equal(authDb.getStorageMode(), 'local_file');
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 2. Verify BillingCheckoutModal + entitlement-sync client code has PA3 warning + confirm flow, terminal polling, entitlement sync & zero PayOS secrets
  const modalSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'components', 'BillingCheckoutModal.tsx'),
    'utf8'
  );
  const syncSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'lib', 'entitlement-sync.ts'),
    'utf8'
  );
  assert.ok(modalSrc.includes('PLAN_SWITCH_ACK_REQUIRED'));
  assert.ok(modalSrc.includes('acknowledgePlanSwitch: true'));
  assert.ok(modalSrc.includes('billing-pa3-warning'));
  assert.ok(modalSrc.includes('billing-pa3-confirm-btn'));
  assert.ok(modalSrc.includes('billing-check-pending-btn'));
  assert.ok(modalSrc.includes('startOrderPollingLoop'));
  assert.ok(modalSrc.includes('syncVerifiedEntitlement'));
  assert.ok(syncSrc.includes("orderStatus === 'cancelled'"));
  assert.ok(syncSrc.includes("orderStatus === 'expired'"));
  assert.ok(syncSrc.includes('wordnest:entitlement-updated'));
  assert.ok(syncSrc.includes('wordnest-entitlement-v1'));
  assert.ok(!modalSrc.includes('PAYOS_API_KEY'));
  assert.ok(!modalSrc.includes('PAYOS_CHECKSUM_KEY'));
  assert.ok(!modalSrc.includes('PAYOS_CLIENT_ID'));
});

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3 REMEDIATION TESTS (P3-MED-1, P3-MED-2, P3-MED-3, P3-LOW-1, P3-LOW-2)
// ═══════════════════════════════════════════════════════════════════════════

const entitlementSync = (await import(
  '../src/lib/entitlement-sync.ts'
)) as typeof import('../src/lib/entitlement-sync.ts');

test('Phase 3.6 (P3-MED-1): Entitlement recovery retries /api/auth/me on transient failure AND falls back cleanly to Worker-verified user entitlement', async () => {
  const verifiedWorkerUser = {
    id: 'u_rec_1',
    username: 'rec_buyer',
    displayName: 'Recovery Buyer',
    role: 'learner' as const,
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'rec_buyer@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'pro' as const,
    planExpiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    clubName: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };

  // 1. Worker-verified user produces immediate valid entitlement snapshot (strictly requires valid user shape)
  assert.equal(entitlementSync.isValidVerifiedUserEntitlement(verifiedWorkerUser), true);
  assert.equal(entitlementSync.isValidVerifiedUserEntitlement(null), false);
  assert.equal(entitlementSync.isValidVerifiedUserEntitlement({ qrCode: '000201...' }), false);
  const fallbackSnap = entitlementSync.buildVerifiedEntitlementSnapshot(verifiedWorkerUser);
  assert.equal(fallbackSnap.authenticated, true);
  assert.equal(fallbackSnap.effectivePlanTier, 'pro');

  // 2. /api/auth/me fails attempt #1 (network error), succeeds attempt #2 -> bounded retry recovers cleanly!
  let attemptCount = 0;
  const retryOk = await entitlementSync.fetchAuthMeWithRetry({
    maxAttempts: 3,
    baseDelayMs: 10,
    fetchImpl: (async () => {
      attemptCount += 1;
      if (attemptCount === 1) {
        throw new Error('ECONNRESET transient network drop right after payment');
      }
      return new Response(
        JSON.stringify({
          authenticated: true,
          user: verifiedWorkerUser,
          effectivePlanTier: 'pro',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch,
  });
  assert.equal(retryOk.ok, true);
  assert.equal(retryOk.attempts, 2);
  assert.equal(retryOk.data?.effectivePlanTier, 'pro');
  assert.equal(retryOk.data?.user?.id, 'u_rec_1');

  // 3. /api/auth/me fails ALL retries -> bounded at maxAttempts (3), does NOT spin forever; caller retains Worker fallback
  let failCalls = 0;
  const retryExhausted = await entitlementSync.fetchAuthMeWithRetry({
    maxAttempts: 3,
    baseDelayMs: 5,
    fetchImpl: (async () => {
      failCalls += 1;
      return new Response(JSON.stringify({ error: '503 offline' }), { status: 503 });
    }) as typeof fetch,
  });
  assert.equal(retryExhausted.ok, false);
  assert.equal(failCalls, 3);
  assert.equal(retryExhausted.status, 503);

  // 4. HTTP 401 stops immediately on attempt #1 (never retries auth failure)
  let unauthCalls = 0;
  const unauthRes = await entitlementSync.fetchAuthMeWithRetry({
    maxAttempts: 3,
    baseDelayMs: 5,
    fetchImpl: (async () => {
      unauthCalls += 1;
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }) as typeof fetch,
  });
  assert.equal(unauthRes.ok, false);
  assert.equal(unauthCalls, 1);
  assert.equal(unauthRes.status, 401);
});

test('Phase 3.7 (P3-MED-2 & P3-LOW-1): Recursive setTimeout polling prevents overlapping slow requests, deduplicates dual paid, honors Retry-After 429, and aborts cleanly on unmount', async () => {
  // --- A. Slow poll (> poll interval) NEVER overlaps (`maxConcurrent === 1`) & dual trigger deduplicates `onPaid` to strictly 1 ---
  let inFlightCount = 0;
  let maxConcurrent = 0;
  let pollNumber = 0;
  let paidCallbacks = 0;

  const slowLoop = entitlementSync.startOrderPollingLoop({
    orderCode: '1700077001',
    baseDelayMs: 25,
    maxDelayMs: 200,
    fetchImpl: (async () => {
      pollNumber += 1;
      inFlightCount += 1;
      maxConcurrent = Math.max(maxConcurrent, inFlightCount);
      try {
        // Deliberately slower (80ms) than baseDelayMs (25ms) to prove ZERO overlapping requests
        await new Promise((r) => setTimeout(r, 80));
        const isPaid = pollNumber >= 2;
        return new Response(
          JSON.stringify({
            ok: true,
            paid: isPaid,
            order: { orderCode: '1700077001', status: isPaid ? 'paid' : 'pending' },
          }),
          { status: 200 }
        );
      } finally {
        inFlightCount -= 1;
      }
    }) as typeof fetch,
    onPaid: () => {
      paidCallbacks += 1;
    },
    onTerminalError: () => {
      assert.fail('Should not fire terminal error');
    },
    onAuthExpired: () => {
      assert.fail('Should not fire auth expired');
    },
    onNotice: () => {},
  });

  // Fire overlapping manual triggers while request #1 is in-flight -> inFlight guard MUST drop duplicates!
  await Promise.all([slowLoop.triggerPollNow(), slowLoop.triggerPollNow(), slowLoop.triggerPollNow()]);
  // Wait for poll #2 to settle paid, plus attempt another concurrent trigger after paid
  await new Promise((r) => setTimeout(r, 170));
  await slowLoop.triggerPollNow();
  slowLoop.stop();

  assert.equal(maxConcurrent, 1, 'Slow polls MUST NEVER overlap (maxConcurrent must stay strictly 1)');
  assert.equal(paidCallbacks, 1, 'onPaid MUST fire strictly ONCE even with concurrent triggers');
  assert.equal(slowLoop.isStopped(), true);

  // --- B. Unmount / modal close while request is in-flight aborts AbortSignal & fires ZERO late callbacks ---
  let capturedSignal: AbortSignal | undefined;
  let lateCallbacks = 0;
  const unmountLoop = entitlementSync.startOrderPollingLoop({
    orderCode: '1700077002',
    baseDelayMs: 500,
    fetchImpl: (async (_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      await new Promise((r) => setTimeout(r, 80));
      return new Response(
        JSON.stringify({ ok: true, paid: true, order: { orderCode: '1700077002', status: 'paid' } }),
        { status: 200 }
      );
    }) as typeof fetch,
    onPaid: () => {
      lateCallbacks += 1;
    },
    onTerminalError: () => {
      lateCallbacks += 1;
    },
    onAuthExpired: () => {
      lateCallbacks += 1;
    },
    onNotice: () => {
      lateCallbacks += 1;
    },
  });

  const inFlightPromise = unmountLoop.triggerPollNow();
  await new Promise((r) => setTimeout(r, 15));
  unmountLoop.stop(); // Simulate modal close / component unmount mid-request!
  await inFlightPromise;
  assert.equal(capturedSignal?.aborted, true, 'Closing modal / unmount MUST abort in-flight poll request');
  assert.equal(lateCallbacks, 0, 'Aborted poll MUST NOT trigger any UI callback after unmount');

  // --- C. HTTP 429 & Retry-After delay math + bounded error backoff ---
  assert.equal(
    entitlementSync.computeNextOrderPollDelayMs({
      status: 429,
      retryAfterHeader: '25',
      consecutiveErrors: 1,
      baseDelayMs: 3_000,
      maxDelayMs: 60_000,
    }),
    25_000,
    'HTTP 429 MUST honor numeric Retry-After header'
  );
  assert.equal(
    entitlementSync.computeNextOrderPollDelayMs({
      status: 429,
      retryAfterHeader: '999',
      consecutiveErrors: 1,
      baseDelayMs: 3_000,
      maxDelayMs: 60_000,
    }),
    60_000,
    'HTTP 429 Retry-After MUST clamp at maxDelayMs'
  );
  assert.equal(
    entitlementSync.computeNextOrderPollDelayMs({
      status: 429,
      retryAfterHeader: null,
      retryAfterSec: 12,
      consecutiveErrors: 1,
      baseDelayMs: 3_000,
      maxDelayMs: 60_000,
    }),
    12_000,
    'HTTP 429 MUST honor retryAfterSec body fallback'
  );
  assert.equal(
    entitlementSync.computeNextOrderPollDelayMs({
      status: 503,
      consecutiveErrors: 10,
      baseDelayMs: 3_000,
      maxDelayMs: 60_000,
    }),
    15_000,
    'Transient errors MUST use bounded backoff without increasing request frequency'
  );

  // Verify live polling loop respects 429 Retry-After spacing (does NOT hammer server)
  const pollTimestamps: number[] = [];
  const notices: Array<string | null> = [];
  const rlLoop = entitlementSync.startOrderPollingLoop({
    orderCode: '1700077003',
    baseDelayMs: 20,
    maxDelayMs: 60_000,
    fetchImpl: (async () => {
      pollTimestamps.push(Date.now());
      if (pollTimestamps.length === 1) {
        return new Response(
          JSON.stringify({ ok: false, retryable: true, retryAfterSec: 0.12, error: 'Quá nhanh' }),
          { status: 429, headers: { 'Retry-After': '0.12' } }
        );
      }
      return new Response(
        JSON.stringify({ ok: true, paid: true, order: { orderCode: '1700077003', status: 'paid' } }),
        { status: 200 }
      );
    }) as typeof fetch,
    onPaid: () => {},
    onTerminalError: () => {},
    onAuthExpired: () => {},
    onNotice: (n) => notices.push(n),
  });
  await rlLoop.triggerPollNow();
  // Wait long enough for 429 Retry-After (120ms, floored to baseDelayMs=500ms min in computeNextOrderPollDelayMs)
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(
    pollTimestamps.length,
    1,
    'MUST NOT fire a second poll before Retry-After / minimum cooldown elapses'
  );
  assert.ok(notices.some((n) => typeof n === 'string' && n.includes('Quá nhanh')));
  rlLoop.stop();
});

test('Phase 3.8 (P3-MED-3): BroadcastChannel(wordnest-entitlement-v1) syncs sibling tabs without tokens/PII, blocks self-loop, and falls back safely', async () => {
  // 1. In-memory BroadcastChannel bus simulating Tab A & Tab B
  const channelsByName = new Map<string, Set<MockChannel>>();
  const transmittedPayloads: unknown[] = [];

  class MockChannel {
    name: string;
    onmessage: ((ev: MessageEvent) => void) | null = null;
    closed = false;
    constructor(name: string) {
      this.name = name;
      if (!channelsByName.has(name)) channelsByName.set(name, new Set());
      channelsByName.get(name)!.add(this);
    }
    postMessage(data: unknown) {
      transmittedPayloads.push(data);
      const peers = channelsByName.get(this.name);
      if (!peers) return;
      for (const peer of peers) {
        if (!peer.closed && peer !== this && peer.onmessage) {
          peer.onmessage({ data } as MessageEvent);
        }
      }
    }
    close() {
      this.closed = true;
      channelsByName.get(this.name)?.delete(this);
    }
  }

  let tabARefetches = 0;
  let tabBRefetches = 0;
  const unsubA = entitlementSync.subscribeEntitlementBroadcast(
    () => {
      tabARefetches += 1;
    },
    { localSenderId: 'tab_A', BroadcastChannelCtor: MockChannel as unknown as typeof BroadcastChannel }
  );
  const unsubB = entitlementSync.subscribeEntitlementBroadcast(
    () => {
      tabBRefetches += 1;
    },
    { localSenderId: 'tab_B', BroadcastChannelCtor: MockChannel as unknown as typeof BroadcastChannel }
  );

  // Tab A finishes payment and broadcasts refetch signal
  const sent = entitlementSync.broadcastEntitlementRefetch('paid', {
    senderId: 'tab_A',
    BroadcastChannelCtor: MockChannel as unknown as typeof BroadcastChannel,
  });
  assert.equal(sent, true);
  assert.equal(tabARefetches, 0, 'Originating tab A MUST ignore its own senderId (zero broadcast loop!)');
  assert.equal(tabBRefetches, 1, 'Sibling tab B MUST receive refetch signal exactly once');

  // Verify channel name and strictly non-sensitive payload (NO JWT, NO session token, NO user/email/secrets!)
  assert.ok(channelsByName.has('wordnest-entitlement-v1'));
  assert.equal(transmittedPayloads.length, 1);
  const msg = transmittedPayloads[0] as Record<string, unknown>;
  assert.deepEqual(Object.keys(msg).sort(), ['reason', 'senderId', 'ts', 'type']);
  assert.equal(msg.type, 'refetch_entitlement');
  assert.equal(msg.reason, 'paid');
  assert.equal(msg.senderId, 'tab_A');
  const serialized = JSON.stringify(msg);
  assert.ok(!/token|jwt|bearer|secret|email|password|cookie/i.test(serialized));

  unsubA();
  unsubB();

  // 2. Safe fallback when BroadcastChannel is unavailable (null/undefined)
  assert.equal(
    entitlementSync.broadcastEntitlementRefetch('club_redeem', { BroadcastChannelCtor: null }),
    false
  );
  const noopUnsub = entitlementSync.subscribeEntitlementBroadcast(() => {}, {
    BroadcastChannelCtor: null,
  });
  noopUnsub();
});

// ═══════════════════════════════════════════════════════════════════════════
// FINAL PHASE 3 MICRO-FIX TESTS (FR-MED-1, FR-MED-2, FR-LOW-1, FR-LOW-2)
// ═══════════════════════════════════════════════════════════════════════════

test('Phase 3.9 (FR-MED-1): Strict entitlement validation enforces tier/role allowlists, blocks disabled/invalid-date/expired paid plans without silent coercion', async () => {
  const nowMs = Date.UTC(2026, 11, 27, 12, 0, 0);
  const futureIso = new Date(nowMs + 30 * 86_400_000).toISOString();
  const pastIso = new Date(nowMs - 60_000).toISOString();

  const baseUser = {
    id: 'u_val_1',
    username: 'val_user',
    displayName: 'Val User',
    role: 'learner' as const,
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'val@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'pro' as const,
    planExpiresAt: futureIso,
    clubName: null,
    createdAt: new Date(nowMs - 86_400_000).toISOString(),
    updatedAt: new Date(nowMs).toISOString(),
    lastLoginAt: new Date(nowMs).toISOString(),
  };

  // 1. Valid free and paid plans pass strictly
  assert.equal(
    entitlementSync.isValidVerifiedUserEntitlement(
      { ...baseUser, planTier: 'free', planExpiresAt: null },
      { requireUnexpiredPaid: true, nowMs }
    ),
    true
  );
  for (const tier of ['self_study', 'pro', 'club'] as const) {
    assert.equal(
      entitlementSync.isValidVerifiedUserEntitlement(
        { ...baseUser, planTier: tier, planExpiresAt: futureIso },
        { requireUnexpiredPaid: true, nowMs }
      ),
      true,
      `Valid active ${tier} plan must pass`
    );
  }
  for (const role of ['admin', 'learner', 'teacher', 'club_leader'] as const) {
    assert.equal(
      entitlementSync.isValidVerifiedUserEntitlement({ ...baseUser, role }, { nowMs }),
      true,
      `Valid role ${role} must pass`
    );
  }

  // 2. Invalid or empty planTier MUST be rejected (never coerced to 'free')
  for (const badTier of ['', '   ', 'vip', 'super_pro', 'admin', 123, null, undefined]) {
    assert.equal(
      entitlementSync.isValidVerifiedUserEntitlement({ ...baseUser, planTier: badTier }, { nowMs }),
      false,
      `Invalid planTier=${String(badTier)} MUST be rejected`
    );
  }

  // 3. Invalid role MUST be rejected
  for (const badRole of ['', 'superuser', 'guest', 42, null]) {
    assert.equal(
      entitlementSync.isValidVerifiedUserEntitlement({ ...baseUser, role: badRole }, { nowMs }),
      false,
      `Invalid role=${String(badRole)} MUST be rejected`
    );
  }

  // 4. Disabled user or non-boolean disabled MUST be rejected
  assert.equal(
    entitlementSync.isValidVerifiedUserEntitlement({ ...baseUser, disabled: true }, { nowMs }),
    false
  );
  assert.equal(
    entitlementSync.isValidVerifiedUserEntitlement(
      { ...baseUser, disabled: 'false' as unknown as boolean },
      { nowMs }
    ),
    false
  );

  // 5. Invalid planExpiresAt date strings or non-strings MUST be rejected
  for (const badDate of ['', 'not-a-date', '12345', '2026/12/27', 1798372800000, {}]) {
    assert.equal(
      entitlementSync.isValidVerifiedUserEntitlement(
        { ...baseUser, planExpiresAt: badDate },
        { requireUnexpiredPaid: true, nowMs }
      ),
      false,
      `Invalid planExpiresAt=${String(badDate)} MUST be rejected`
    );
  }

  // 6. Expired paid plan MUST be rejected when applying verified paid fallback
  assert.equal(
    entitlementSync.isValidVerifiedUserEntitlement(
      { ...baseUser, planTier: 'pro', planExpiresAt: pastIso },
      { requireUnexpiredPaid: true, nowMs }
    ),
    false,
    'Expired paid plan MUST be rejected as paid fallback'
  );

  // 7. fetchAuthMeWithRetry rejects invalid tier payload from /api/auth/me without coercing to free
  const badMeRes = await entitlementSync.fetchAuthMeWithRetry({
    maxAttempts: 2,
    baseDelayMs: 5,
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({
          authenticated: true,
          user: { ...baseUser, planTier: 'hacked_tier' },
          effectivePlanTier: 'pro',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch,
  });
  assert.equal(badMeRes.ok, false, 'Malformed user tier from /api/auth/me must fail validation explicitly');
  assert.equal(badMeRes.data, undefined);
});

test('Phase 3.10 (FR-MED-2): Deterministic stale cloudMeCache race protection (epoch) AND client updatedAt fail-safe freshness guard', async () => {
  // --- A. Server race: Request A starts fetching `free` -> Worker confirms `pro` & invalidates cache -> Request A finishes late -> cache MUST NOT revert to `free`! ---
  const h = await setupPhase3CloudGatewayHarness();
  try {
    const buyer = await h.seedUser({ id: 'p3_race_u', username: 'p3_race_u', planTier: 'free' });
    const now = new Date().toISOString();
    h.sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_race_me', '1700079001', 'p3_race_u', 'pro', 30, 59000, 0, 59000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now);

    // Pause Request A's `/public/auth/me` response using an explicit deferred promise so we control exact completion order!
    let requestAStartedResolve!: () => void;
    const requestAStarted = new Promise<void>((r) => {
      requestAStartedResolve = r;
    });
    let releaseRequestA!: () => void;
    const gateRequestA = new Promise<void>((r) => {
      releaseRequestA = r;
    });

    let interceptedMeCount = 0;
    h.setWorkerInterceptor(async (url, init) => {
      if (url.endsWith('/public/auth/me')) {
        interceptedMeCount += 1;
        if (interceptedMeCount === 1) {
          // Execute Worker `/public/auth/me` right now while user is STILL `free`, then hold the response!
          const staleFreeRes = await worker.fetch(new Request(url, init), h.workerEnv, h.workerCtx);
          requestAStartedResolve();
          await gateRequestA;
          return staleFreeRes;
        }
      }
      return null;
    });

    // Step 1: Launch Request A (`cloudGatewayGetMeDetailed` -> starts fetching `free`, paused mid-flight)
    const requestAPromise = authDb.cloudGatewayGetMeDetailed(buyer.token);
    await requestAStarted;

    // Step 2: While Request A is STILL IN FLIGHT, PayOS confirms PAID and Next.js poll route invalidates cloudMeCache!
    h.setPayosHandler(async () =>
      new Response(
        JSON.stringify({
          code: '00',
          data: { id: 'plink_race', status: 'PAID', amount: 59000, amountPaid: 59000 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const pollRes = await orderPollRoute.GET(
      h.makeNextReq('/api/billing/orders/1700079001', { method: 'GET', cookie: buyer.cookie }),
      { params: Promise.resolve({ orderCode: '1700079001' }) }
    );
    assert.equal(pollRes.status, 200);
    const pollJson = (await pollRes.json()) as { paid: boolean; user?: { planTier: string } };
    assert.equal(pollJson.paid, true);
    assert.equal(pollJson.user?.planTier, 'pro');

    // Step 3: NOW release slow Request A (returns stale `free` AFTER invalidateCloudMeCache ran!)
    releaseRequestA();
    const resA = await requestAPromise;
    assert.equal(resA.user?.planTier, 'free', 'Request A itself carried the pre-payment response');

    // Step 4: Subsequent `/api/auth/me` MUST NOT read poisoned `free` from cloudMeCache -> MUST return `pro`!
    const meAfterRaceRes = await authMeRoute.GET(
      h.makeNextReq('/api/auth/me', { method: 'GET', cookie: buyer.cookie })
    );
    assert.equal(meAfterRaceRes.status, 200);
    const meAfterRace = (await meAfterRaceRes.json()) as {
      effectivePlanTier: string;
      user: { planTier: string };
    };
    assert.equal(
      meAfterRace.effectivePlanTier,
      'pro',
      'Late Request A MUST NOT poison cloudMeCache with stale `free` after epoch increment!'
    );
    assert.equal(meAfterRace.user.planTier, 'pro');
  } finally {
    h.cleanup();
  }

  // --- B. Client freshness guard: older or timestamp-invalid `/api/auth/me` MUST NEVER overwrite newer verified Worker entitlement ---
  const t1 = '2026-12-27T10:00:00.000Z';
  const t2 = '2026-12-27T10:00:05.000Z';
  const t3 = '2026-12-27T10:00:10.000Z';
  const makeUser = (planTier: 'free' | 'pro', updatedAt: string) => ({
    id: 'u_fresh',
    username: 'fresh',
    displayName: 'Fresh',
    role: 'learner' as const,
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'fresh@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier,
    planExpiresAt: planTier === 'pro' ? '2027-01-27T10:00:05.000Z' : null,
    clubName: null,
    createdAt: t1,
    updatedAt,
    lastLoginAt: t1,
  });

  const verifiedProT2 = makeUser('pro', t2);
  assert.equal(
    entitlementSync.shouldApplyIncomingEntitlement(verifiedProT2, makeUser('free', t1)),
    false,
    'Older updatedAt (T1 < T2) MUST NOT overwrite newer verified Worker pro entitlement'
  );
  assert.equal(
    entitlementSync.shouldApplyIncomingEntitlement(verifiedProT2, makeUser('free', '')),
    false,
    'Empty updatedAt MUST fail-safe and NOT overwrite valid verified entitlement'
  );
  assert.equal(
    entitlementSync.shouldApplyIncomingEntitlement(verifiedProT2, makeUser('free', 'invalid-ts')),
    false,
    'Invalid updatedAt MUST fail-safe and NOT be assumed newer'
  );
  assert.equal(
    entitlementSync.shouldApplyIncomingEntitlement(verifiedProT2, makeUser('pro', t2)),
    true,
    'Equal updatedAt (T2 == T2) is allowed'
  );
  assert.equal(
    entitlementSync.shouldApplyIncomingEntitlement(verifiedProT2, makeUser('pro', t3)),
    true,
    'Newer updatedAt (T3 > T2) is allowed'
  );
});

test('Phase 3.11 (FR-LOW-1 & FR-LOW-2): Retry aborts immediately on modal unmount & settledOrderCodesRef excludes not_found and caps at 50', async () => {
  // 1. Aborting fetchAuthMeWithRetry mid-backoff exits immediately with aborted: true (zero runaway retries)
  const abortCtrl = new AbortController();
  let calls = 0;
  const retryPromise = entitlementSync.fetchAuthMeWithRetry({
    maxAttempts: 5,
    baseDelayMs: 5_000, // Long backoff to prove abort wakes immediately
    signal: abortCtrl.signal,
    fetchImpl: (async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: '503' }), { status: 503 });
    }) as typeof fetch,
  });

  await new Promise((r) => setTimeout(r, 20));
  const abortStartedAt = Date.now();
  abortCtrl.abort();
  const res = await retryPromise;
  const abortElapsedMs = Date.now() - abortStartedAt;

  assert.equal(res.ok, false);
  assert.equal(res.aborted, true);
  assert.equal(calls, 1, 'Aborted retry MUST NOT issue further attempts');
  assert.ok(abortElapsedMs < 500, `Abort MUST resolve immediately without waiting 5s backoff (took ${abortElapsedMs}ms)`);

  // 2. Verify BillingCheckoutModal enforces mountedRef, syncAbortRef, MAX_SETTLED_ORDER_CODES=50, and excludes `not_found` from settled set
  const modalSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'components', 'BillingCheckoutModal.tsx'),
    'utf8'
  );
  assert.ok(modalSrc.includes('const MAX_SETTLED_ORDER_CODES = 50;'));
  assert.ok(modalSrc.includes('while (set.size > MAX_SETTLED_ORDER_CODES)'));
  assert.ok(modalSrc.includes("if (reason === 'cancelled' || reason === 'expired')"));
  assert.ok(modalSrc.includes('syncAbortRef.current?.abort()'));
  assert.ok(modalSrc.includes('if (mountedRef.current)'));
  assert.ok(modalSrc.includes('shouldApplyIncomingEntitlement(appliedWorkerUser, meResult.data.user)'));
  assert.ok(modalSrc.includes('requireUnexpiredPaid: true'));
});
