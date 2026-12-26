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
import { resetApiRateLimitStoreForTests } from '../src/lib/api-rate-limit.server.ts';
import {
  buildSeedUsers,
  createSessionToken,
  dbCreateUser,
  dbFindUserByEmail,
  dbFindUserByUsername,
  dbIsDeviceActive,
  dbListUserDevices,
  dbRevokeUserDevice,
  dbSelfUpdateAccount,
  dbTouchUserDevice,
  dbUpdateUser,
  DEVICE_COOKIE_NAME,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  resolveSessionSigningSecret,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../src/lib/auth-db.server.ts';
import {
  ADMIN_GOOGLE_OAUTH_BLOCKED_MSG,
  findOrCreateGoogleUser,
  GOOGLE_OAUTH_STATE_COOKIE,
} from '../src/lib/auth-self-signup.server.ts';
import {
  commercialCreateOtp,
  commercialVerifyOtp,
  hashOtpCode,
} from '../src/lib/commercial-db.server.ts';
import {
  buildWordNestOtpEmailHtml,
  buildWordNestReceiptEmailHtml,
  escapeHtml,
  resetOtpRateBucketsForTests,
} from '../src/lib/email-resend.server.ts';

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
      (url.includes('/src/app/api/auth/') ||
        url.includes('/src/app/api/admin/users/') ||
        url.endsWith('/src/lib/auth-session.server.ts') ||
        url.endsWith('/src/lib/ai-quota-guard.server.ts'))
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
const authSession = (await import('../src/lib/auth-session.server.ts')) as typeof import('../src/lib/auth-session.server');
const googleCallbackRoute = (await import('../src/app/api/auth/google/callback/route.ts')) as typeof import('../src/app/api/auth/google/callback/route');
const registerVerifyRoute = (await import('../src/app/api/auth/register/verify/route.ts')) as typeof import('../src/app/api/auth/register/verify/route');
const forgotRequestOtpRoute = (await import('../src/app/api/auth/forgot-password/request-otp/route.ts')) as typeof import('../src/app/api/auth/forgot-password/request-otp/route');
const forgotResetRoute = (await import('../src/app/api/auth/forgot-password/reset/route.ts')) as typeof import('../src/app/api/auth/forgot-password/reset/route');
const loginRoute = (await import('../src/app/api/auth/login/route.ts')) as typeof import('../src/app/api/auth/login/route');
const profileRoute = (await import('../src/app/api/auth/profile/route.ts')) as typeof import('../src/app/api/auth/profile/route');

const MOCK_WORKER_CTX = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as Parameters<typeof worker.fetch>[2];

function setNodeEnv(val: string | undefined): void {
  const envMap = process.env as Record<string, string | undefined>;
  if (val === undefined) delete envMap.NODE_ENV;
  else envMap.NODE_ENV = val;
}

function withTempEnv() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix02-'));
  const snapshot: Record<string, string | undefined> = {
    NODE_ENV: process.env.NODE_ENV,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_ADMIN_PASSWORD: process.env.WORDNEST_ADMIN_PASSWORD,
    WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    TRUSTED_PROXY_HEADER: process.env.TRUSTED_PROXY_HEADER,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
  };

  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_ADMIN_PASSWORD;
  delete process.env.WORDNEST_SESSION_SECRET;
  delete process.env.TRUSTED_PROXY_HEADER;
  delete process.env.RESEND_API_KEY;
  resetApiRateLimitStoreForTests();
  resetOtpRateBucketsForTests();

  return {
    tmpDir,
    restore() {
      for (const [key, val] of Object.entries(snapshot)) {
        if (val === undefined) delete process.env[key];
        else process.env[key] = val;
      }
      invalidateD1UsersCache();
      invalidateCloudMeCache();
      resetApiRateLimitStoreForTests();
      resetOtpRateBucketsForTests();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

/**
 * Real SQLite-backed Cloudflare D1 mock using Node's built-in `node:sqlite`.
 */
function createSqliteD1Mock(seedSql?: string) {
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
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );
  `);
  if (seedSql) {
    sqlite.exec(seedSql);
  }

  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const execRun = () => {
      const res = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes || 0) } };
    };
    const execAll = <T = Record<string, unknown>>() => {
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows, success: true };
    };
    const execFirst = <T = Record<string, unknown>>() => {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    };
    return {
      _execRun: execRun,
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

  const db = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch(stmts: Array<{ _execRun?: () => unknown; run: () => Promise<unknown> }>) {
      const out = [];
      for (const s of stmts) {
        out.push(s._execRun ? s._execRun() : await s.run());
      }
      return out;
    },
    close() {
      sqlite.close();
    },
    sqlite,
  };

  return db;
}

test('Fix 02 (T7-04): Blocks Admin 2FA bypass via Google OAuth (findOrCreateGoogleUser & HTTP callback)', async () => {
  const env = withTempEnv();
  const originalFetch = globalThis.fetch;
  try {
    const admin = await dbFindUserByUsername('admin');
    assert.ok(admin);
    await dbUpdateUser({
      userId: admin.id,
      actor: 'admin',
      actorId: admin.id,
      email: 'boss@wordnest.vn',
    });

    // 1. Direct helper blocks linking by email for admin
    await assert.rejects(
      () =>
        findOrCreateGoogleUser({
          googleSub: 'google_sub_admin_attempt',
          email: 'boss@wordnest.vn',
          displayName: 'Admin Boss',
        }),
      (err: unknown) => err instanceof Error && err.message === ADMIN_GOOGLE_OAUTH_BLOCKED_MSG
    );

    // Ensure admin account was NOT linked with googleSub
    const adminAfter = await dbFindUserByEmail('boss@wordnest.vn');
    assert.equal(adminAfter?.googleSub ?? null, null);

    // 2. Even if an admin row somehow already had googleSub in DB, login via Google MUST still be rejected
    await dbUpdateUser({
      userId: admin.id,
      actor: 'admin',
      actorId: admin.id,
      googleSub: 'google_sub_prelinked_admin',
    });
    await assert.rejects(
      () =>
        findOrCreateGoogleUser({
          googleSub: 'google_sub_prelinked_admin',
          email: 'boss@wordnest.vn',
        }),
      (err: unknown) => err instanceof Error && err.message === ADMIN_GOOGLE_OAUTH_BLOCKED_MSG
    );

    // 3. HTTP GET /api/auth/google/callback redirects to admin_google_blocked and sets NO wn_session cookie
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.wordnest.vn';

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'mock_google_token' }), { status: 200 });
      }
      if (url.includes('openidconnect.googleapis.com/v1/userinfo')) {
        return new Response(
          JSON.stringify({
            sub: 'google_sub_prelinked_admin',
            email: 'boss@wordnest.vn',
            email_verified: true,
            name: 'Admin Boss',
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    const req = new NextRequest(
      'https://app.wordnest.vn/api/auth/google/callback?code=auth_code_1&state=state_xyz',
      {
        headers: {
          Cookie: `${GOOGLE_OAUTH_STATE_COOKIE}=state_xyz`,
        },
      }
    );
    const res = await googleCallbackRoute.GET(req);
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('location'), 'https://app.wordnest.vn/?auth_error=admin_google_blocked');
    const setCookies = res.headers.getSetCookie().join('; ');
    assert.equal(
      setCookies.includes(`${SESSION_COOKIE_NAME}=`),
      false,
      'Admin Google OAuth must NEVER issue wn_session cookie'
    );
  } finally {
    globalThis.fetch = originalFetch;
    env.restore();
  }
});

test('Fix 02 (T7-13 & T8-05): Concurrent Promise.all OTP verify succeeds strictly ONCE (local_file & D1 Worker SQLite)', async () => {
  const env = withTempEnv();
  const d1Mock = createSqliteD1Mock();
  try {
    // 1. local_file atomic single-use OTP under 5 parallel verifications
    await commercialCreateOtp({
      email: 'race-otp@example.com',
      purpose: 'register',
      code: '654321',
    });
    const localResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        commercialVerifyOtp({
          email: 'race-otp@example.com',
          purpose: 'register',
          code: '654321',
          maxAttempts: 5,
        })
      )
    );
    assert.equal(
      localResults.filter((r) => r.ok).length,
      1,
      'Exactly ONE of 5 concurrent local_file OTP verifications may succeed'
    );
    assert.equal(localResults.filter((r) => !r.ok).length, 4);

    // 2. D1 Worker atomic single-use OTP & atomic attempts guard under real SQLite
    const workerEnv = {
      DB: d1Mock as unknown as Parameters<typeof worker.fetch>[1]['DB'],
      WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
    };
    const callWorker = async (pathname: string, body: unknown) => {
      const res = await worker.fetch(
        new Request(`https://worker.test${pathname}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-WordNest-Worker-Secret': workerEnv.WORKER_SECRET,
          },
          body: JSON.stringify(body),
        }),
        workerEnv as Parameters<typeof worker.fetch>[1],
        MOCK_WORKER_CTX
      );
      assert.ok(res.ok, `Worker HTTP ${res.status} on ${pathname}`);
      return (await res.json()) as Record<string, unknown>;
    };

    const email = 'd1-race-otp@example.com';
    const validCodeHash = hashOtpCode(email, 'register', '112233');
    const wrongCodeHash = hashOtpCode(email, 'register', '999999');
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

    await callWorker('/api/commercial/otps', {
      id: 'otp_d1_race_1',
      email,
      purpose: 'register',
      codeHash: validCodeHash,
      expiresAt,
      createdAt: new Date().toISOString(),
    });

    const d1ParallelResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        callWorker('/api/commercial/otps/verify', {
          email,
          purpose: 'register',
          codeHash: validCodeHash,
          maxAttempts: 5,
        })
      )
    );
    assert.equal(
      d1ParallelResults.filter((r) => r.ok === true).length,
      1,
      'Exactly ONE of 5 concurrent D1 Worker OTP verifications may succeed'
    );

    // Atomic attempt increment caps brute-force strictly at maxAttempts=3
    const bruteEmail = 'd1-brute-otp@example.com';
    const bruteValidHash = hashOtpCode(bruteEmail, 'reset_password', '778899');
    const bruteWrongHash = hashOtpCode(bruteEmail, 'reset_password', '000000');
    await callWorker('/api/commercial/otps', {
      id: 'otp_d1_brute_1',
      email: bruteEmail,
      purpose: 'reset_password',
      codeHash: bruteValidHash,
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    const wrongBurst = await Promise.all(
      Array.from({ length: 5 }, () =>
        callWorker('/api/commercial/otps/verify', {
          email: bruteEmail,
          purpose: 'reset_password',
          codeHash: bruteWrongHash,
          maxAttempts: 3,
        })
      )
    );
    assert.equal(wrongBurst.filter((r) => r.reason === 'invalid_code').length, 3);
    assert.equal(wrongBurst.filter((r) => r.reason === 'too_many_attempts').length, 2);
    // Even the correct code must be rejected once maxAttempts is exhausted
    const afterExhaust = await callWorker('/api/commercial/otps/verify', {
      email: bruteEmail,
      purpose: 'reset_password',
      codeHash: bruteValidHash,
      maxAttempts: 3,
    });
    assert.equal(afterExhaust.ok, false);
    assert.equal(afterExhaust.reason, 'too_many_attempts');
    assert.notEqual(wrongCodeHash, validCodeHash);
  } finally {
    d1Mock.close();
    env.restore();
  }
});

test('Fix 02 (T7-13): Rate limits POST /api/auth/register/verify and POST /api/auth/forgot-password/reset by email & IP', async () => {
  const env = withTempEnv();
  try {
    process.env.TRUSTED_PROXY_HEADER = 'x-real-ip';

    // 1. Register verify email-scoped rate limit (max 8 per 10m -> 9th gets 429)
    let regEmailBlocked = false;
    for (let i = 0; i < 10; i++) {
      const res = await registerVerifyRoute.POST(
        new NextRequest('http://localhost:3000/api/auth/register/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': `198.51.100.${i + 1}` },
          body: JSON.stringify({
            email: 'target-reg@example.com',
            code: '000000',
            displayName: 'Test User',
            password: 'Password123!',
          }),
        })
      );
      if (res.status === 429) {
        regEmailBlocked = true;
        assert.ok(Number(res.headers.get('Retry-After')) > 0);
        break;
      }
    }
    assert.equal(regEmailBlocked, true, 'register/verify must rate-limit by email across rotating IPs');

    // 2. Register verify IP-scoped rate limit (max 15 per 10m across rotating emails -> 16th gets 429)
    let regIpBlocked = false;
    for (let i = 0; i < 18; i++) {
      const res = await registerVerifyRoute.POST(
        new NextRequest('http://localhost:3000/api/auth/register/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '203.0.113.77' },
          body: JSON.stringify({
            email: `spray-${i}@example.com`,
            code: '000000',
            displayName: 'Test User',
            password: 'Password123!',
          }),
        })
      );
      if (res.status === 429) {
        regIpBlocked = true;
        assert.ok(Number(res.headers.get('Retry-After')) > 0);
        break;
      }
    }
    assert.equal(regIpBlocked, true, 'register/verify must rate-limit by IP across rotating emails');

    // 3. Forgot-password reset rate limit by email -> 429
    let resetBlocked = false;
    for (let i = 0; i < 10; i++) {
      const res = await forgotResetRoute.POST(
        new NextRequest('http://localhost:3000/api/auth/forgot-password/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': `198.51.101.${i + 1}` },
          body: JSON.stringify({
            email: 'target-reset@example.com',
            code: '000000',
            newPassword: 'NewPassword123!',
          }),
        })
      );
      if (res.status === 429) {
        resetBlocked = true;
        assert.ok(Number(res.headers.get('Retry-After')) > 0);
        break;
      }
    }
    assert.equal(resetBlocked, true, 'forgot-password/reset must enforce HTTP 429 rate limit');
  } finally {
    env.restore();
  }
});

test('Fix 02 (T7-16): Escapes HTML/XSS payloads in OTP & receipt emails (displayName, planLabel, clubName, orderCode)', () => {
  assert.equal(
    escapeHtml(`<script>alert("xss")</script> & 'quote'`),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;'
  );

  const otpMail = buildWordNestOtpEmailHtml({
    code: '123456',
    purpose: 'register',
    displayName: `<script>alert(1)</script><a href="https://evil.test">Click here</a>`,
  });
  assert.equal(otpMail.html.includes('<script>'), false);
  assert.equal(otpMail.html.includes('<a href="https://evil.test">'), false);
  assert.ok(otpMail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(otpMail.html.includes('&lt;a href=&quot;https://evil.test&quot;&gt;Click here&lt;/a&gt;'));

  const receiptMail = buildWordNestReceiptEmailHtml({
    displayName: `<img src=x onerror=alert(1)>`,
    orderCode: `999"><script>pwn()</script>`,
    planLabel: `CLB · <a href="https://phish.test">Bấm nhận quà</a>`,
    clubName: `<script>steal()</script>CLB TOEIC`,
    finalAmountVnd: 149_000,
    expiresAtIso: '2027-06-01T00:00:00.000Z',
  });
  assert.equal(receiptMail.html.includes('<img '), false);
  assert.equal(receiptMail.html.includes('<script>'), false);
  assert.equal(receiptMail.html.includes('<a href="https://phish.test">'), false);
  assert.ok(receiptMail.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(receiptMail.html.includes('&lt;script&gt;steal()&lt;/script&gt;CLB TOEIC'));
});

test('Fix 02 (T7-19): shouldUseSecureCookie handles HTTPS reverse proxy vs local Electron loopback accurately', async () => {
  const env = withTempEnv();
  try {
    setNodeEnv('production');

    // Behind reverse proxy: internal URL is http://wordnest.vn -> MUST be Secure=true
    const prodInternalHttp = new NextRequest('http://wordnest.vn/api/auth/login');
    assert.equal(authSession.shouldUseSecureCookie(prodInternalHttp), true);

    // Behind reverse proxy to loopback with x-forwarded-proto: https -> MUST be Secure=true
    const prodLoopbackForwardedHttps = new NextRequest('http://127.0.0.1:3000/api/auth/login', {
      headers: { 'x-forwarded-proto': 'https' },
    });
    assert.equal(authSession.shouldUseSecureCookie(prodLoopbackForwardedHttps), true);

    // Local Electron Desktop over plain http://127.0.0.1:3210 (no proxy proto) -> MUST be Secure=false
    const electronLoopback = new NextRequest('http://127.0.0.1:3210/api/auth/login');
    assert.equal(authSession.shouldUseSecureCookie(electronLoopback), false);

    // Localhost plain HTTP without proxy -> Secure=false
    const localhostHttp = new NextRequest('http://localhost:3000/api/auth/login');
    assert.equal(authSession.shouldUseSecureCookie(localhostHttp), false);

    // Verify login route actually sets Secure on http://wordnest.vn in production
    process.env.WORDNEST_ADMIN_PASSWORD = 'SuperStrongProdPassword#2026';
    process.env.WORDNEST_SESSION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
    const loginProdRes = await loginRoute.POST(
      new NextRequest('http://wordnest.vn/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Host: 'wordnest.vn' },
        body: JSON.stringify({ username: 'admin', password: 'SuperStrongProdPassword#2026' }),
      })
    );
    assert.equal(loginProdRes.status, 200);
    const prodSessionCookie = loginProdRes.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(prodSessionCookie && /;\s*Secure\b/i.test(prodSessionCookie));

    // And login on Electron loopback http://127.0.0.1:3210 omits Secure
    const loginElectronRes = await loginRoute.POST(
      new NextRequest('http://127.0.0.1:3210/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Host: '127.0.0.1:3210' },
        body: JSON.stringify({ username: 'admin', password: 'SuperStrongProdPassword#2026' }),
      })
    );
    assert.equal(loginElectronRes.status, 200);
    const electronSessionCookie = loginElectronRes.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(electronSessionCookie && !/;\s*Secure\b/i.test(electronSessionCookie));

    // Development mode always returns false
    setNodeEnv('development');
    assert.equal(authSession.shouldUseSecureCookie(new NextRequest('https://wordnest.vn/api/auth/login')), false);
  } finally {
    env.restore();
  }
});

test('Fix 02 (T7-09): dbIsDeviceActive fails closed, password change preserves did, and D1 user_devices isolates users by composite PK (user_id, id)', async () => {
  const env = withTempEnv();
  // Seed a legacy D1 table with single-column `id TEXT PRIMARY KEY` to verify migration compatibility!
  const d1Mock = createSqliteD1Mock(`
    INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
    VALUES ('u_a', 'user_a', 'User A', 'learner', 'scrypt$a$b', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
           ('u_b', 'user_b', 'User B', 'learner', 'scrypt$a$b', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
    CREATE TABLE user_devices (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_label TEXT NOT NULL,
      browser TEXT NOT NULL,
      os TEXT NOT NULL,
      session_version TEXT,
      last_active_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );
    INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
    VALUES ('dev_legacy_shared', 'u_a', 'Chrome · Windows', 'Chrome', 'Windows', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
  `);
  try {
    const learner = await dbFindUserByUsername('hocvien1');
    assert.ok(learner);

    // 1. Fail-closed when user has ZERO recorded devices
    assert.equal(await dbIsDeviceActive(learner.id, 'dev_unregistered'), false);
    assert.equal(await dbIsDeviceActive(learner.id, ''), false);

    // 2. Register device, verify active, then revoke (list becomes empty) -> MUST fail-closed (false)
    await dbTouchUserDevice({ userId: learner.id, deviceId: 'dev_only_1', userAgent: 'Chrome Windows' });
    assert.equal(await dbIsDeviceActive(learner.id, 'dev_only_1'), true);
    await dbRevokeUserDevice({ userId: learner.id, deviceId: 'dev_only_1', actor: learner.username });
    assert.equal((await dbListUserDevices(learner.id)).length, 0);
    assert.equal(
      await dbIsDeviceActive(learner.id, 'dev_only_1'),
      false,
      'Revoking last device MUST NOT fall back to fail-open true'
    );

    // 3. Password change via dbSelfUpdateAccount & PATCH /api/auth/profile preserves `did`
    await dbTouchUserDevice({ userId: learner.id, deviceId: 'dev_keep_me', userAgent: 'Safari macOS' });
    const selfUpdated = await dbSelfUpdateAccount({
      userId: learner.id,
      currentPassword: 'wordnest123',
      newPassword: 'UpdatedPassword#2026',
      deviceId: 'dev_keep_me',
    });
    assert.ok(selfUpdated.refreshedSessionToken);
    assert.equal(verifySessionToken(selfUpdated.refreshedSessionToken)?.did, 'dev_keep_me');

    const patchRes = await profileRoute.PATCH(
      new NextRequest('http://localhost:3000/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `${SESSION_COOKIE_NAME}=${selfUpdated.refreshedSessionToken}; ${DEVICE_COOKIE_NAME}=dev_keep_me`,
        },
        body: JSON.stringify({
          currentPassword: 'UpdatedPassword#2026',
          newPassword: 'SecondUpdatedPass#2026',
        }),
      })
    );
    assert.equal(patchRes.status, 200);
    const refreshedCookie = patchRes.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(refreshedCookie);
    const refreshedValue = refreshedCookie.split(';')[0].slice(`${SESSION_COOKIE_NAME}=`.length);
    assert.equal(
      verifySessionToken(refreshedValue)?.did,
      'dev_keep_me',
      'PATCH /api/auth/profile password change must retain did in refreshed wn_session'
    );

    // 4. D1 Worker legacy table migration + user isolation on shared browser deviceId
    const workerEnv = {
      DB: d1Mock as unknown as Parameters<typeof worker.fetch>[1]['DB'],
      WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
    };
    const devCall = async (method: string, pathname: string, body?: unknown) => {
      const res = await worker.fetch(
        new Request(`https://worker.test${pathname}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-WordNest-Worker-Secret': workerEnv.WORKER_SECRET,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
        workerEnv as Parameters<typeof worker.fetch>[1],
        MOCK_WORKER_CTX
      );
      assert.equal(res.status, 200);
      return (await res.json()) as { devices: Array<{ id: string; userId: string }> };
    };

    // User B logs in on the SAME browser cookie `dev_legacy_shared` -> triggers migration & succeeds without touching User A!
    const userBDevices = await devCall('PUT', '/api/commercial/devices/u_b', {
      id: 'dev_legacy_shared',
      deviceLabel: 'Chrome · Windows',
      browser: 'Chrome',
      os: 'Windows',
      maxDevices: 2,
    });
    assert.deepEqual(
      userBDevices.devices.map((d) => `${d.userId}:${d.id}`),
      ['u_b:dev_legacy_shared']
    );
    // User A's legacy device row is still intact!
    const userADevices = await devCall('GET', '/api/commercial/devices/u_a');
    assert.deepEqual(
      userADevices.devices.map((d) => `${d.userId}:${d.id}`),
      ['u_a:dev_legacy_shared']
    );

    // Revoking User A's device MUST NOT revoke User B's device
    const userAAfterRevoke = await devCall('DELETE', '/api/commercial/devices/u_a?deviceId=dev_legacy_shared');
    assert.equal(userAAfterRevoke.devices.length, 0);
    const userBAfterARevoke = await devCall('GET', '/api/commercial/devices/u_b');
    assert.equal(userBAfterARevoke.devices.length, 1);

    // User B touching the same deviceId again MUST NOT resurrect User A's revoked device
    await devCall('PUT', '/api/commercial/devices/u_b', {
      id: 'dev_legacy_shared',
      deviceLabel: 'Chrome · Windows',
      browser: 'Chrome',
      os: 'Windows',
      maxDevices: 2,
    });
    const userAStillRevoked = await devCall('GET', '/api/commercial/devices/u_a');
    assert.equal(userAStillRevoked.devices.length, 0);

    // 5. D1 failure MUST fail-closed on dbIsDeviceActive & propagate error on dbListUserDevices
    const origFetch = globalThis.fetch;
    try {
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = 'https://d1-failing.example.workers.dev';
      process.env.WORDNEST_D1_API_SECRET = 'd1-secret-0123456789abcdef';
      globalThis.fetch = (async () => new Response('D1 Outage', { status: 503 })) as typeof fetch;

      await assert.rejects(() => dbListUserDevices(learner.id));
      assert.equal(
        await dbIsDeviceActive(learner.id, 'dev_keep_me'),
        false,
        'dbIsDeviceActive must return false (fail-closed) when D1 is unavailable'
      );
    } finally {
      globalThis.fetch = origFetch;
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      delete process.env.WORDNEST_D1_WORKER_URL;
      delete process.env.WORDNEST_D1_API_SECRET;
    }
  } finally {
    d1Mock.close();
    env.restore();
  }
});

test('Fix 02 (T7-14 & T7-21): Production disables default seed passwords & enforces separated 32+ char WORDNEST_SESSION_SECRET', () => {
  const env = withTempEnv();
  try {
    setNodeEnv('production');

    // 1. Missing or short WORDNEST_ADMIN_PASSWORD throws in production
    delete process.env.WORDNEST_ADMIN_PASSWORD;
    assert.throws(() => buildSeedUsers(), /WORDNEST_ADMIN_PASSWORD/);
    process.env.WORDNEST_ADMIN_PASSWORD = 'short123';
    assert.throws(() => buildSeedUsers(), /WORDNEST_ADMIN_PASSWORD/);

    // 2. Valid >=12 char WORDNEST_ADMIN_PASSWORD seeds ONLY admin, ZERO hocvien1..3
    process.env.WORDNEST_ADMIN_PASSWORD = 'ProdAdminStrongPass#2026';
    const prodUsers = buildSeedUsers();
    assert.equal(prodUsers.length, 1);
    assert.equal(prodUsers[0].username, 'admin');
    assert.equal(prodUsers[0].role, 'admin');
    assert.equal(prodUsers.some((u) => u.username.startsWith('hocvien')), false);

    // 3. Session secret separation in production when Cloudflare D1 is configured
    process.env.WORDNEST_D1_WORKER_URL = 'https://d1.example.workers.dev';
    process.env.WORDNEST_D1_API_SECRET = 'd1-api-secret-0123456789abcdef0123456789';

    delete process.env.WORDNEST_SESSION_SECRET;
    assert.throws(() => resolveSessionSigningSecret(), /WORDNEST_SESSION_SECRET/);

    process.env.WORDNEST_SESSION_SECRET = 'too-short-secret-20chars';
    assert.throws(() => resolveSessionSigningSecret(), /32 ký tự/);

    process.env.WORDNEST_SESSION_SECRET = process.env.WORDNEST_D1_API_SECRET;
    assert.throws(() => resolveSessionSigningSecret(), /tách biệt/);

    process.env.WORDNEST_SESSION_SECRET = 'separate-prod-session-secret-0123456789abcdef';
    assert.equal(resolveSessionSigningSecret(), 'separate-prod-session-secret-0123456789abcdef');
  } finally {
    env.restore();
  }
});

test('Fix 02 (T7-23 & T7-24): Uniform forgot-password response in production (no enumeration) & read-only GET /api/auth/profile', async () => {
  const env = withTempEnv();
  const originalFetch = globalThis.fetch;
  try {
    const existingLearner = await dbCreateUser({
      username: 'enum_learner',
      displayName: 'Enum Learner',
      password: 'Password#12345',
      role: 'learner',
      email: 'exists@wordnest.vn',
      actor: 'test',
    });

    // 1. T7-23: In production, existing & non-existent email return identical JSON shape & message without `provider`
    setNodeEnv('production');
    process.env.RESEND_API_KEY = 're_test_mock_key';
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ id: 'email_msg_1' }), { status: 200 })) as typeof fetch;

    const existingRes = await forgotRequestOtpRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/auth/forgot-password/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'exists@wordnest.vn' }),
      })
    );
    const missingRes = await forgotRequestOtpRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/auth/forgot-password/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'does-not-exist@wordnest.vn' }),
      })
    );
    assert.equal(existingRes.status, 200);
    assert.equal(missingRes.status, 200);
    const existingBody = (await existingRes.json()) as Record<string, unknown>;
    const missingBody = (await missingRes.json()) as Record<string, unknown>;
    assert.equal('provider' in existingBody, false, 'Must NOT expose provider field in production');
    assert.equal('devOtpPreview' in existingBody, false);
    assert.deepEqual(Object.keys(existingBody).sort(), Object.keys(missingBody).sort());
    assert.equal(existingBody.message, missingBody.message);

    // 2. T7-24: GET /api/auth/profile is strictly read-only (does NOT touch/evict devices or set cookies)
    setNodeEnv('test');
    await dbTouchUserDevice({ userId: existingLearner.id, deviceId: 'dev_a', userAgent: 'Chrome Windows' });
    await new Promise((r) => setTimeout(r, 10));
    await dbTouchUserDevice({ userId: existingLearner.id, deviceId: 'dev_b', userAgent: 'Safari iPhone' });

    const sessionToken = createSessionToken(existingLearner, 3600, 'dev_b');
    const getProfileRes = await profileRoute.GET(
      new NextRequest('http://localhost:3000/api/auth/profile', {
        method: 'GET',
        headers: {
          // Deliberately omit wn_device_id cookie to confirm GET does NOT create/evict a 3rd device
          Cookie: `${SESSION_COOKIE_NAME}=${sessionToken}`,
        },
      })
    );
    assert.equal(getProfileRes.status, 200);
    const profileJson = (await getProfileRes.json()) as {
      ok: boolean;
      currentDeviceId: string | null;
      devices: Array<{ id: string; isCurrent: boolean }>;
    };
    assert.equal(profileJson.ok, true);
    assert.equal(profileJson.currentDeviceId, 'dev_b');
    assert.equal(getProfileRes.headers.getSetCookie().length, 0, 'GET /api/auth/profile must not set cookies');

    const storedDevices = await dbListUserDevices(existingLearner.id);
    assert.deepEqual(
      storedDevices.map((d) => d.id).sort(),
      ['dev_a', 'dev_b'],
      'GET /api/auth/profile must NOT create a 3rd device or evict dev_a'
    );
  } finally {
    globalThis.fetch = originalFetch;
    env.restore();
  }
});
