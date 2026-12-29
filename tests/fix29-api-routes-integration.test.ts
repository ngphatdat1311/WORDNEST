import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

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
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/')) {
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
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const commercialDb = (await import(
  '../src/lib/commercial-db.server.ts'
)) as typeof import('../src/lib/commercial-db.server.ts');
const payosLib = (await import(
  '../src/lib/payos.server.ts'
)) as typeof import('../src/lib/payos.server.ts');
const quotaGuard = (await import(
  '../src/lib/ai-quota-guard.server.ts'
)) as typeof import('../src/lib/ai-quota-guard.server.ts');

const payosWebhookRoute = (await import(
  '../src/app/api/billing/payos/webhook/route.ts'
)) as typeof import('../src/app/api/billing/payos/webhook/route.ts');
const billingCheckoutRoute = (await import(
  '../src/app/api/billing/checkout/route.ts'
)) as typeof import('../src/app/api/billing/checkout/route.ts');
const registerRequestOtpRoute = (await import(
  '../src/app/api/auth/register/request-otp/route.ts'
)) as typeof import('../src/app/api/auth/register/request-otp/route.ts');
const registerVerifyRoute = (await import(
  '../src/app/api/auth/register/verify/route.ts'
)) as typeof import('../src/app/api/auth/register/verify/route.ts');
const googleStartRoute = (await import(
  '../src/app/api/auth/google/start/route.ts'
)) as typeof import('../src/app/api/auth/google/start/route.ts');
const adminUsersRoute = (await import(
  '../src/app/api/admin/users/route.ts'
)) as typeof import('../src/app/api/admin/users/route.ts');
const examTutorRoute = (await import(
  '../src/app/api/exam-tutor/route.ts'
)) as typeof import('../src/app/api/exam-tutor/route.ts');

function makeJsonReq(
  urlPath: string,
  body: unknown,
  opts?: { cookie?: string; ip?: string; extraHeaders?: Record<string, string> }
) {
  const headers = new Headers({
    'content-type': 'application/json',
    origin: 'http://localhost:3000',
    host: 'localhost:3000',
    'x-forwarded-for': opts?.ip || '203.0.113.10',
    ...(opts?.cookie ? { cookie: opts.cookie } : {}),
    ...(opts?.extraHeaders || {}),
  });
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

function makeGetReq(urlPath: string, opts?: { cookie?: string; ip?: string }) {
  const headers = new Headers({
    host: 'localhost:3000',
    'x-forwarded-for': opts?.ip || '203.0.113.10',
    ...(opts?.cookie ? { cookie: opts.cookie } : {}),
  });
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: 'GET',
    headers,
  });
}

describe('Đợt Fix 29 — T10-08: HTTP API Route Handler Integration Tests', () => {
  let tmpDir = '';
  const savedEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_DATA_DIR',
    'WORDNEST_AUTH_MODE',
    'WORDNEST_SESSION_SECRET',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_DEV_AUTO_LOGIN',
    'PAYOS_CLIENT_ID',
    'PAYOS_API_KEY',
    'PAYOS_CHECKSUM_KEY',
    'RESEND_API_KEY',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
  ];

  let learnerUser: Awaited<ReturnType<typeof authDb.dbCreateUser>>;
  let adminUser: Awaited<ReturnType<typeof authDb.dbCreateUser>>;
  let learnerCookie = '';
  let adminCookie = '';

  before(async () => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix29-api-'));
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_SESSION_SECRET = 'fix29-integration-session-secret-0123456789abcdef';
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
    delete process.env.WORDNEST_DEV_AUTO_LOGIN;
    delete process.env.RESEND_API_KEY;
    delete process.env.PAYOS_CLIENT_ID;
    delete process.env.PAYOS_API_KEY;
    delete process.env.PAYOS_CHECKSUM_KEY;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;

    authDb.invalidateLocalAuthDbCache();
    commercialDb.invalidateLocalCommercialDbCache();

    learnerUser = await authDb.dbCreateUser({
      username: 'api_learner_1',
      displayName: 'API Learner',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    adminUser = await authDb.dbCreateUser({
      username: 'api_admin_1',
      displayName: 'API Admin',
      password: 'AdminPassword123!',
      role: 'admin',
      actor: 'test',
    });

    await authDb.dbTouchUserDevice({
      userId: learnerUser.id,
      deviceId: 'dev_learner_1',
      userAgent: 'WordNest-Integration-Test/1.0',
    });
    await authDb.dbTouchUserDevice({
      userId: adminUser.id,
      deviceId: 'dev_admin_1',
      userAgent: 'WordNest-Integration-Test/1.0',
    });
    const learnerToken = authDb.createSessionToken(learnerUser, 3600, 'dev_learner_1');
    const adminToken = authDb.createSessionToken(adminUser, 3600, 'dev_admin_1');
    learnerCookie = `${authDb.SESSION_COOKIE_NAME}=${learnerToken}`;
    adminCookie = `${authDb.SESSION_COOKIE_NAME}=${adminToken}`;
  });

  after(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    authDb.invalidateLocalAuthDbCache();
    commercialDb.invalidateLocalCommercialDbCache();
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('POST /api/billing/payos/webhook blocks invalid signatures (400/401) and idempotently fulfills valid HMAC-SHA256 webhooks', async () => {
    const checksumKey = 'test_payos_checksum_key_fix29_998877';
    process.env.PAYOS_CLIENT_ID = 'test-client-id';
    process.env.PAYOS_API_KEY = 'test-api-key';
    process.env.PAYOS_CHECKSUM_KEY = checksumKey;

    try {
      const order = await commercialDb.commercialCreateOrder({
        orderCode: '290001001',
        userId: learnerUser.id,
        planTier: 'pro',
        durationDays: 90,
        amountVnd: 149000,
        discountVnd: 0,
        paymentProvider: 'payos',
      });

      // 1. Missing signature -> 400
      const missingRes = await payosWebhookRoute.POST(
        makeJsonReq('/api/billing/payos/webhook', {
          code: '00',
          success: true,
          data: { orderCode: Number(order.orderCode), amount: 149000, code: '00' },
        })
      );
      assert.equal(missingRes.status, 400);

      // 2. Invalid signature -> 401
      const badSigRes = await payosWebhookRoute.POST(
        makeJsonReq('/api/billing/payos/webhook', {
          code: '00',
          success: true,
          data: { orderCode: Number(order.orderCode), amount: 149000, code: '00' },
          signature: '0'.repeat(64),
        })
      );
      assert.equal(badSigRes.status, 401);
      const stillPending = await commercialDb.commercialGetOrderByCode(order.orderCode);
      assert.equal(stillPending?.status, 'pending');

      // 3. Valid HMAC-SHA256 signature -> 200 & activates Pro plan
      const webhookData = {
        orderCode: Number(order.orderCode),
        amount: 149000,
        code: '00',
        desc: 'success',
        reference: 'FT2612269999',
      };
      const validSignature = payosLib.computePayosDataSignature(webhookData, checksumKey);
      const okRes = await payosWebhookRoute.POST(
        makeJsonReq('/api/billing/payos/webhook', {
          code: '00',
          success: true,
          data: webhookData,
          signature: validSignature,
        })
      );
      assert.equal(okRes.status, 200);
      const okJson = (await okRes.json()) as { ok: boolean; alreadyPaid: boolean; orderCode: string };
      assert.equal(okJson.ok, true);
      assert.equal(okJson.alreadyPaid, false);
      assert.equal(okJson.orderCode, order.orderCode);

      const paidOrder = await commercialDb.commercialGetOrderByCode(order.orderCode);
      assert.equal(paidOrder?.status, 'paid');
      const upgradedUser = await authDb.dbFindUserById(learnerUser.id);
      assert.equal(upgradedUser?.planTier, 'pro');
      const firstExpiresAt = upgradedUser?.planExpiresAt;
      assert.ok(firstExpiresAt);

      // 4. Duplicate webhook replay -> 200 alreadyPaid: true and expiration NOT double-extended
      const dupRes = await payosWebhookRoute.POST(
        makeJsonReq('/api/billing/payos/webhook', {
          code: '00',
          success: true,
          data: webhookData,
          signature: validSignature,
        })
      );
      assert.equal(dupRes.status, 200);
      const dupJson = (await dupRes.json()) as { ok: boolean; alreadyPaid: boolean };
      assert.equal(dupJson.ok, true);
      assert.equal(dupJson.alreadyPaid, true);

      const afterDupUser = await authDb.dbFindUserById(learnerUser.id);
      assert.equal(afterDupUser?.planExpiresAt, firstExpiresAt);
    } finally {
      delete process.env.PAYOS_CLIENT_ID;
      delete process.env.PAYOS_API_KEY;
      delete process.env.PAYOS_CHECKSUM_KEY;
    }
  });

  it('POST /api/billing/checkout enforces 401 auth, creates sandbox order, and activates 100% coupon instantly', async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await billingCheckoutRoute.POST(
      makeJsonReq('/api/billing/checkout', { skuId: 'pro_quarter' })
    );
    assert.equal(unauthRes.status, 401);

    // 2. Authenticated sandbox order (PayOS env unset) -> 200 pending order
    // (learnerUser already has active `pro` from earlier webhook test, so pass confirmPlanSwitch: true)
    const sandboxRes = await billingCheckoutRoute.POST(
      makeJsonReq(
        '/api/billing/checkout',
        { skuId: 'self_study_year', confirmPlanSwitch: true },
        { cookie: learnerCookie }
      )
    );
    assert.equal(sandboxRes.status, 200);
    const sandboxJson = (await sandboxRes.json()) as {
      ok: boolean;
      sandboxMode?: boolean;
      order?: { orderCode: string; status: string; finalAmountVnd: number };
      qrDataUrl?: string;
    };
    assert.equal(sandboxJson.ok, true);
    assert.equal(sandboxJson.sandboxMode, true);
    assert.ok(sandboxJson.order?.orderCode);
    assert.equal(sandboxJson.order?.status, 'pending');
    assert.ok(sandboxJson.qrDataUrl?.startsWith('data:image/png;base64,'));

    // 3. Authenticated with 100% coupon -> instantActivated: true, order status paid
    await commercialDb.commercialCreateCoupon({
      code: 'FREE100FIX29',
      kind: 'percent',
      discountValue: 100,
      maxUses: 1,
      createdBy: adminUser.username,
    });
    const freeRes = await billingCheckoutRoute.POST(
      makeJsonReq(
        '/api/billing/checkout',
        { skuId: 'pro_quarter', couponCode: 'FREE100FIX29' },
        { cookie: learnerCookie }
      )
    );
    assert.equal(freeRes.status, 200);
    const freeJson = (await freeRes.json()) as {
      ok: boolean;
      instantActivated?: boolean;
      order?: { orderCode: string; status: string; finalAmountVnd: number };
    };
    assert.equal(freeJson.ok, true);
    assert.equal(freeJson.instantActivated, true);
    assert.equal(freeJson.order?.status, 'paid');
    assert.equal(freeJson.order?.finalAmountVnd, 0);
  });

  it('POST /api/auth/register/request-otp + /verify completes end-to-end OTP signup and sets valid HttpOnly session cookie', async () => {
    const email = 'newbie.fix29@example.com';

    // 1. Request OTP
    const reqOtpRes = await registerRequestOtpRoute.POST(
      makeJsonReq(
        '/api/auth/register/request-otp',
        { email, displayName: 'Newbie Learner' },
        { ip: '203.0.113.55' }
      )
    );
    assert.equal(reqOtpRes.status, 200);
    const reqOtpJson = (await reqOtpRes.json()) as {
      ok: boolean;
      devOtpPreview?: string;
    };
    assert.equal(reqOtpJson.ok, true);
    assert.match(String(reqOtpJson.devOtpPreview || ''), /^\d{6}$/);
    const validCode = String(reqOtpJson.devOtpPreview);
    const wrongCode = validCode === '000000' ? '111111' : '000000';

    // 2. Wrong OTP rejected with 400
    const badVerifyRes = await registerVerifyRoute.POST(
      makeJsonReq(
        '/api/auth/register/verify',
        {
          email,
          code: wrongCode,
          displayName: 'Newbie Learner',
          password: 'StrongPassword99!',
        },
        { ip: '203.0.113.55' }
      )
    );
    assert.equal(badVerifyRes.status, 400);
    const badVerifyJson = (await badVerifyRes.json()) as { reason?: string };
    assert.equal(badVerifyJson.reason, 'invalid_code');

    // 3. Correct OTP succeeds with 201 and valid HttpOnly session cookie
    const okVerifyRes = await registerVerifyRoute.POST(
      makeJsonReq(
        '/api/auth/register/verify',
        {
          email,
          code: validCode,
          displayName: 'Newbie Learner',
          password: 'StrongPassword99!',
        },
        { ip: '203.0.113.55' }
      )
    );
    assert.equal(okVerifyRes.status, 201);
    const okVerifyJson = (await okVerifyRes.json()) as {
      ok: boolean;
      user?: { id: string; email?: string | null; role: string };
    };
    assert.equal(okVerifyJson.ok, true);
    assert.equal(okVerifyJson.user?.email, email);
    assert.equal(okVerifyJson.user?.role, 'learner');

    const sessionCookie = okVerifyRes.cookies.get(authDb.SESSION_COOKIE_NAME);
    assert.ok(sessionCookie?.value, 'Must set session cookie on successful OTP verify');
    const verifiedToken = authDb.verifySessionToken(sessionCookie.value);
    assert.ok(verifiedToken);
    assert.equal(verifiedToken.uid, okVerifyJson.user?.id);
  });

  it('GET /api/auth/google/start redirects safely when unconfigured and sets state cookie when configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;

    const uncfgRes = await googleStartRoute.GET(makeGetReq('/api/auth/google/start'));
    assert.equal(uncfgRes.status, 307);
    assert.ok(
      (uncfgRes.headers.get('location') || '').includes('auth_error=google_not_configured')
    );

    process.env.GOOGLE_CLIENT_ID = 'google-client-id-fix29.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret-fix29';
    try {
      const cfgRes = await googleStartRoute.GET(makeGetReq('/api/auth/google/start'));
      assert.equal(cfgRes.status, 307);
      const loc = cfgRes.headers.get('location') || '';
      assert.ok(loc.startsWith('https://accounts.google.com/o/oauth2/v2/auth?'));
      const redirectUrl = new URL(loc);
      const stateParam = redirectUrl.searchParams.get('state');
      assert.ok(stateParam && stateParam.length >= 20);
      const stateCookie = cfgRes.cookies.get('wn_google_oauth_state');
      assert.equal(stateCookie?.value, stateParam);
    } finally {
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GOOGLE_CLIENT_SECRET;
    }
  });

  it('GET /api/admin/users enforces 401 unauthenticated, 403 learner, and 200 admin without passwordHash leaks', async () => {
    const unauth = await adminUsersRoute.GET(makeGetReq('/api/admin/users'));
    assert.equal(unauth.status, 401);

    const asLearner = await adminUsersRoute.GET(
      makeGetReq('/api/admin/users', { cookie: learnerCookie })
    );
    assert.equal(asLearner.status, 403);

    const asAdmin = await adminUsersRoute.GET(
      makeGetReq('/api/admin/users', { cookie: adminCookie })
    );
    assert.equal(asAdmin.status, 200);
    const bodyText = await asAdmin.text();
    assert.ok(!bodyText.includes('passwordHash'));
    const parsed = JSON.parse(bodyText) as { ok: boolean; users: Array<{ username: string }> };
    assert.equal(parsed.ok, true);
    assert.ok(parsed.users.some((u) => u.username === 'api_learner_1'));
    assert.ok(parsed.users.some((u) => u.username === 'api_admin_1'));
  });

  it('POST /api/exam-tutor enforces 401 auth, 403 locked exam tier, and 429 quota boundary without leaking stack traces', async () => {
    // Create a dedicated Free learner for clean plan/quota testing
    const freeLearner = await authDb.dbCreateUser({
      username: 'free_tutor_user',
      displayName: 'Free Tutor User',
      password: 'FreeUser123!',
      role: 'learner',
      actor: 'test',
    });
    await authDb.dbTouchUserDevice({
      userId: freeLearner.id,
      deviceId: 'dev_free_1',
      userAgent: 'WordNest-Integration-Test/1.0',
    });
    const freeCookie = `${authDb.SESSION_COOKIE_NAME}=${authDb.createSessionToken(freeLearner, 3600, 'dev_free_1')}`;

    // 1. Unauthenticated -> 401
    const unauth = await examTutorRoute.POST(
      makeJsonReq('/api/exam-tutor', { examId: 'toeic-ai-450-t1-rc', questionId: 'q101' })
    );
    assert.equal(unauth.status, 401);

    // 2. Free learner accessing Set 2 locked exam -> 403 with requiredTier, no stack leak
    const lockedRes = await examTutorRoute.POST(
      makeJsonReq(
        '/api/exam-tutor',
        { examId: 'toeic-ai-600-t1-rc', questionId: 'q101', studentMessage: 'Giải thích giúp mình' },
        { cookie: freeCookie, ip: '203.0.113.88' }
      )
    );
    assert.equal(lockedRes.status, 403);
    const lockedText = await lockedRes.text();
    assert.ok(!lockedText.includes('at ') && !lockedText.includes('Error:'));
    const lockedJson = JSON.parse(lockedText) as { requiredTier?: string; error?: string };
    assert.equal(lockedJson.requiredTier, 'self_study');
    assert.ok(lockedJson.error);

    // 3. Exhaust Free tier daily quota (3 turns/day) -> 429 quotaExceeded: true, no stack leak
    const { dayKey } = quotaGuard.getQuotaPeriodKeys();
    await commercialDb.commercialIncrementQuota({
      userId: freeLearner.id,
      periodKey: dayKey,
      metric: 'tutor_turns',
      delta: 3,
    });

    const quotaRes = await examTutorRoute.POST(
      makeJsonReq(
        '/api/exam-tutor',
        {
          examId: 'custom-practice-1',
          questionId: 'q1',
          studentMessage: 'Giải thích câu 1 giúp mình',
          customExamContext: {
            title: 'Đề tự lắp test',
            questionNumber: 1,
            prompt: 'The report _____ submitted yesterday.',
            options: ['(A) was', '(B) were', '(C) is', '(D) are'],
            correctAnswer: 'A',
          },
        },
        { cookie: freeCookie, ip: '203.0.113.88' }
      )
    );
    assert.equal(quotaRes.status, 429);
    const quotaText = await quotaRes.text();
    assert.ok(!quotaText.includes('at ') && !quotaText.includes('Error:'));
    const quotaJson = JSON.parse(quotaText) as {
      quotaExceeded?: boolean;
      used?: number;
      limit?: number;
    };
    assert.equal(quotaJson.quotaExceeded, true);
    assert.equal(quotaJson.used, 3);
    assert.equal(quotaJson.limit, 3);
  });
});
