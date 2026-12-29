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
import { buildWaitlistCsv, escapeCsvCell } from '../src/lib/admin-commercial.server.ts';
import { generateTotpCode, generateTotpSecret } from '../src/lib/admin-totp.server.ts';
import {
  createSessionToken,
  dbDisableAdminTotp,
  dbEnableAdminTotp,
  dbFindUserById,
  dbFindUserByUsername,
  decryptSecretAtRest,
  encryptSecretAtRest,
  hashPassword,
  invalidateD1UsersCache,
  isEncryptedSecret,
  SESSION_COOKIE_NAME,
} from '../src/lib/auth-db.server.ts';
import {
  addAiKey,
  invalidateAiKeyCache,
  listRawAiKeys,
  pickSharedGeminiKey,
} from '../src/lib/gemini-key-pool.server.ts';
import { getClientIp as getServerCacheClientIp } from '../src/lib/server-cache.ts';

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
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') ||
        url.endsWith('/src/lib/auth-session.server.ts') ||
        url.endsWith('/src/lib/exam-ota-store.server.ts'))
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
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

type NextRequestCtor = typeof import('next/server').NextRequest;
const { NextRequest } = (await import('next/server')) as { NextRequest: NextRequestCtor };
const admin2faRoute = await import('../src/app/api/admin/2fa/route.ts');
const adminD1ConfigRoute = await import('../src/app/api/admin/d1-config/route.ts');
const examUpdatesRoute = await import('../src/app/api/exam-updates/route.ts');
const questionReportsRoute = await import('../src/app/api/question-reports/route.ts');
const authSessionMod = await import('../src/lib/auth-session.server.ts');

function withTempLocalEnv<T>(
  overrides: Record<string, string | undefined>,
  fn: (tmpDir: string) => Promise<T> | T
): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix03-'));
  const saved: Record<string, string | undefined> = {};
  const keys = new Set([
    'WORDNEST_AUTH_DB_PATH',
    'WORDNEST_DATA_DIR',
    'WORDNEST_COMMERCIAL_DB_PATH',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_SESSION_SECRET',
    'WORDNEST_SECRETS_ENC_KEY',
    'WORDNEST_ALLOWED_WORKER_HOSTS',
    'TRUSTED_PROXY_HEADER',
    'VERCEL',
    'CF_PAGES',
    'NODE_ENV',
    ...Object.keys(overrides),
  ]);
  for (const k of keys) {
    saved[k] = process.env[k];
  }
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  process.env.WORDNEST_DATA_DIR = tmpDir;
  process.env.WORDNEST_COMMERCIAL_DB_PATH = path.join(tmpDir, 'commercial-db.json');
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  invalidateD1UsersCache();
  invalidateAiKeyCache();

  return Promise.resolve()
    .then(() => fn(tmpDir))
    .finally(() => {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      invalidateD1UsersCache();
      invalidateAiKeyCache();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
}

function makeNextPost(
  url: string,
  body: unknown,
  opts?: { cookie?: string; headers?: Record<string, string> }
) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    host: 'app.wordnest.vn',
    origin: 'https://app.wordnest.vn',
    'sec-fetch-site': 'same-origin',
    ...(opts?.headers || {}),
  });
  if (opts?.cookie) headers.set('cookie', opts.cookie);
  return new NextRequest(url, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function createMemoryD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE users (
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
    CREATE TABLE audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE ai_keys (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      api_key TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_status TEXT NOT NULL DEFAULT 'unknown',
      last_latency_ms INTEGER,
      last_error TEXT,
      last_checked_at TEXT,
      usage_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const wrap = (sql: string, bindings: unknown[] = []) => ({
    bind(...values: unknown[]) {
      return wrap(sql, values);
    },
    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bindings as never[])) as T[];
      return { results: rows };
    },
    async first<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bindings as never[])) as T | undefined;
      return row ?? null;
    },
    async run() {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bindings as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
  });

  return {
    sqlite,
    db: {
      prepare(query: string) {
        return wrap(query, []);
      },
      async batch<T = unknown>(stmts: Array<{ run: () => Promise<unknown> }>): Promise<T[]> {
        const out: T[] = [];
        for (const s of stmts) out.push((await s.run()) as T);
        return out;
      },
    },
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. T7-10: Admin 2FA overwrite prevention, replay guard & rate-limiting
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-10): POST /api/admin/2fa blocks setup/enable overwrite (409), enforces replay guard & rate-limit on disable/regenerate', async () => {
  await withTempLocalEnv({ TRUSTED_PROXY_HEADER: 'x-test-ip' }, async () => {
    const admin = await dbFindUserByUsername('admin');
    assert.ok(admin);
    const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(admin, 3600)}`;

    // 1. Setup & Enable 2FA cleanly when currently disabled
    const setupRes = await admin2faRoute.POST(
      makeNextPost('https://app.wordnest.vn/api/admin/2fa', { action: 'setup' }, {
        cookie: adminCookie,
        headers: { 'x-test-ip': '198.51.100.10' },
      })
    );
    assert.equal(setupRes.status, 200);
    const setupData = (await setupRes.json()) as { setupToken: string; manualSecret: string };
    const cleanSecret = setupData.manualSecret.replace(/\s+/g, '');

    const enableCode = generateTotpCode(cleanSecret);
    const enableRes = await admin2faRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/admin/2fa',
        { action: 'enable', setupToken: setupData.setupToken, code: enableCode },
        { cookie: adminCookie, headers: { 'x-test-ip': '198.51.100.10' } }
      )
    );
    assert.equal(enableRes.status, 200);

    // 2. Attempting setup again while 2FA is already enabled MUST return HTTP 409
    const overwriteSetupRes = await admin2faRoute.POST(
      makeNextPost('https://app.wordnest.vn/api/admin/2fa', { action: 'setup' }, {
        cookie: adminCookie,
        headers: { 'x-test-ip': '198.51.100.10' },
      })
    );
    assert.equal(overwriteSetupRes.status, 409);

    // 3. Attempting enable again while 2FA is already enabled MUST return HTTP 409
    const overwriteEnableRes = await admin2faRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/admin/2fa',
        { action: 'enable', setupToken: setupData.setupToken, code: enableCode },
        { cookie: adminCookie, headers: { 'x-test-ip': '198.51.100.10' } }
      )
    );
    assert.equal(overwriteEnableRes.status, 409);

    // 4. Reusing the exact same TOTP code on regenerate_codes MUST be rejected by replay guard (401)
    const replayRegenRes = await admin2faRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/admin/2fa',
        { action: 'regenerate_codes', password: 'WordNest@2026', code: enableCode },
        { cookie: adminCookie, headers: { 'x-test-ip': '198.51.100.10' } }
      )
    );
    assert.equal(replayRegenRes.status, 401);
    const replayBody = (await replayRegenRes.json()) as { error?: string };
    assert.match(replayBody.error || '', /vừa được sử dụng/);

    // 5. Brute-forcing disable/regenerate_codes triggers HTTP 429 after 8 attempts
    let hit429 = false;
    for (let i = 0; i < 10; i++) {
      const res = await admin2faRoute.POST(
        makeNextPost(
          'https://app.wordnest.vn/api/admin/2fa',
          { action: 'disable', password: 'WrongPassword!', code: '000000' },
          { cookie: adminCookie, headers: { 'x-test-ip': '198.51.100.10' } }
        )
      );
      if (res.status === 429) {
        hit429 = true;
        assert.ok(Number(res.headers.get('Retry-After')) >= 1);
        break;
      }
    }
    assert.equal(hit429, true, 'Expected 429 rate limit on repeated admin 2FA disable attempts');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. T7-11: AES-256-GCM at-rest encryption + legacy plaintext compatibility + D1 Worker masking
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-11): AES-256-GCM encrypts totpSecret & ai_keys at rest with legacy plaintext compatibility', async () => {
  await withTempLocalEnv(
    { WORDNEST_SECRETS_ENC_KEY: 'super-secret-master-enc-key-wordnest-2026-32bytes' },
    async (tmpDir) => {
      // Round-trip helper test
      const sampleKey = 'AIzaSyTestSecretKeyForWordNestAES256GCM12345';
      const enc1 = encryptSecretAtRest(sampleKey);
      const enc2 = encryptSecretAtRest(sampleKey);
      assert.ok(isEncryptedSecret(enc1));
      assert.ok(enc1.startsWith('enc:v1:'));
      assert.notEqual(enc1, enc2, 'Each encryption must use a fresh random IV');
      assert.ok(!enc1.includes(sampleKey));
      assert.equal(decryptSecretAtRest(enc1), sampleKey);
      assert.equal(decryptSecretAtRest(enc2), sampleKey);
      // Idempotent on already-encrypted value
      assert.equal(encryptSecretAtRest(enc1), enc1);
      // Tampered ciphertext fails closed
      const tampered = `${enc1.slice(0, -4)}AAAA`;
      assert.equal(decryptSecretAtRest(tampered), '');
      // Legacy plaintext passes through transparently
      assert.equal(decryptSecretAtRest('AIzaSyLegacyPlaintextKey1234567890'), 'AIzaSyLegacyPlaintextKey1234567890');

      // Verify totpSecret is encrypted on disk in auth-db.json
      const admin = await dbFindUserByUsername('admin');
      assert.ok(admin);
      const totpSecret = generateTotpSecret();
      await dbEnableAdminTotp({
        userId: admin.id,
        actor: 'admin',
        secret: totpSecret,
        recoveryHashes: [],
      });
      const rawAuthDbText = fs.readFileSync(path.join(tmpDir, 'auth-db.json'), 'utf8');
      assert.ok(!rawAuthDbText.includes(totpSecret), 'Plaintext totpSecret must NEVER be written to disk');
      assert.ok(rawAuthDbText.includes('enc:v1:'), 'Encrypted enc:v1: prefix must appear in auth-db.json');
      const reloadedAdmin = await dbFindUserById(admin.id);
      assert.equal(reloadedAdmin?.totpSecret, totpSecret);

      // Verify legacy plaintext totpSecret in auth-db.json still reads properly
      await dbDisableAdminTotp({ userId: admin.id, actor: 'admin' });
      const parsedDb = JSON.parse(fs.readFileSync(path.join(tmpDir, 'auth-db.json'), 'utf8')) as {
        users: Array<{ id: string; totpEnabled?: boolean; totpSecret?: string | null }>;
      };
      const legacySecret = generateTotpSecret();
      const adminEntry = parsedDb.users.find((u) => u.id === admin.id);
      assert.ok(adminEntry);
      adminEntry.totpEnabled = true;
      adminEntry.totpSecret = legacySecret;
      fs.writeFileSync(path.join(tmpDir, 'auth-db.json'), JSON.stringify(parsedDb), 'utf8');
      const legacyReloaded = await dbFindUserById(admin.id);
      assert.equal(legacyReloaded?.totpSecret, legacySecret);

      // Verify ai_keys.apiKey is encrypted on disk in wordnest-ai-keys.json
      const added = await addAiKey({ label: 'Primary Pro', apiKey: sampleKey, actor: 'admin' });
      assert.equal(added.apiKey, sampleKey);
      const rawAiKeysText = fs.readFileSync(path.join(tmpDir, 'wordnest-ai-keys.json'), 'utf8');
      assert.ok(!rawAiKeysText.includes(sampleKey), 'Plaintext Gemini API key must NEVER be written to disk');
      assert.ok(rawAiKeysText.includes('enc:v1:'));
      invalidateAiKeyCache();
      const listed = await listRawAiKeys(true);
      assert.equal(listed.keys[0]?.apiKey, sampleKey);
      const picked = await pickSharedGeminiKey();
      assert.equal(picked?.apiKey, sampleKey);

      // Verify legacy plaintext wordnest-ai-keys.json still works
      const legacyKey = 'AIzaSyLegacyPlaintextGeminiPoolKey9876543210';
      fs.writeFileSync(
        path.join(tmpDir, 'wordnest-ai-keys.json'),
        JSON.stringify([{ ...added, apiKey: legacyKey }]),
        'utf8'
      );
      invalidateAiKeyCache();
      const listedLegacy = await listRawAiKeys(true);
      assert.equal(listedLegacy.keys[0]?.apiKey, legacyKey);
    }
  );
});

test('Fix03 (T7-11): Cloudflare D1 Worker strips passwordHash/totpSecret and masks ai_keys for admin_bearer, while decrypting enc:v1: internally', async () => {
  const { db } = createMemoryD1();
  const workerSecret = 'worker-secret-test-value-at-least-32-chars-long';
  const sessionSecret = 'session-secret-test-value-at-least-32-chars-long';
  const encKey = 'secrets-enc-key-test-value-at-least-32-chars-long';
  const env = {
    DB: db,
    WORKER_SECRET: workerSecret,
    SESSION_SECRET: sessionSecret,
    SECRETS_ENC_KEY: encKey,
  };
  const ctx = { waitUntil: () => {} };

  const adminPass = 'AdminStrong#2026';
  const rawTotpSecret = generateTotpSecret();
  const rawGeminiKey = 'AIzaSyD1WorkerEncryptedKeyForTesting99887766';

  let encryptedTotp = '';
  let encryptedGeminiKey = '';
  await withTempLocalEnv({ WORDNEST_SECRETS_ENC_KEY: encKey }, () => {
    encryptedTotp = encryptSecretAtRest(rawTotpSecret);
    encryptedGeminiKey = encryptSecretAtRest(rawGeminiKey);
  });

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, totp_secret, totp_recovery_hashes, plan_tier, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?, '[]', 'pro', ?, ?)`
    )
    .bind('usr_admin_d1', 'admin', 'Admin D1', 'admin', hashPassword(adminPass), encryptedTotp, now, now)
    .run();

  await db
    .prepare(
      `INSERT INTO ai_keys (id, label, api_key, enabled, last_status, usage_count, created_at, updated_at)
       VALUES (?, ?, ?, 1, 'ok', 5, ?, ?)`
    )
    .bind('key_d1_1', 'Pool 1', encryptedGeminiKey, now, now)
    .run();

  // 1. Login via /public/auth/login -> requires2fa -> verify with /public/auth/verify-2fa (proves Worker decrypts enc:v1: totp_secret!)
  const loginRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/public/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: adminPass }),
    }),
    env,
    ctx
  );
  assert.equal(loginRes.status, 200);
  const loginBody = (await loginRes.json()) as { requiresTwoFactor?: boolean; challengeToken?: string };
  assert.equal(loginBody.requiresTwoFactor, true);
  assert.ok(loginBody.challengeToken);

  const verify2faRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/public/auth/verify-2fa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeToken: loginBody.challengeToken,
        code: generateTotpCode(rawTotpSecret),
      }),
    }),
    env,
    ctx
  );
  assert.equal(verify2faRes.status, 200);
  const verify2faBody = (await verify2faRes.json()) as { sessionToken?: string };
  assert.ok(verify2faBody.sessionToken);
  const adminBearer = `Bearer ${verify2faBody.sessionToken}`;

  // 2. admin_bearer GET /api/ai-keys MUST mask apiKey (no raw key, no enc:v1: ciphertext)
  const bearerKeysRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/api/ai-keys', {
      method: 'GET',
      headers: { Authorization: adminBearer },
    }),
    env,
    ctx
  );
  assert.equal(bearerKeysRes.status, 200);
  const bearerKeysBody = (await bearerKeysRes.json()) as { keys: Array<Record<string, unknown>> };
  assert.equal(bearerKeysBody.keys.length, 1);
  assert.equal(bearerKeysBody.keys[0].apiKey, 'AIzaSyD••••7766');
  assert.ok(!String(bearerKeysBody.keys[0].apiKey).includes(rawGeminiKey));
  assert.ok(!String(bearerKeysBody.keys[0].apiKey).startsWith('enc:v1:'));

  // 3. admin_bearer GET /api/users & GET /api/users/:id MUST omit passwordHash and totpSecret
  const bearerUsersRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/api/users', {
      method: 'GET',
      headers: { Authorization: adminBearer },
    }),
    env,
    ctx
  );
  assert.equal(bearerUsersRes.status, 200);
  const bearerUsersBody = (await bearerUsersRes.json()) as { users: Array<Record<string, unknown>> };
  assert.equal('passwordHash' in bearerUsersBody.users[0], false);
  assert.equal('totpSecret' in bearerUsersBody.users[0], false);
  assert.equal('totpRecoveryHashes' in bearerUsersBody.users[0], false);
  assert.equal(bearerUsersBody.users[0].totpEnabled, true);

  const bearerUserOneRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/api/users/usr_admin_d1', {
      method: 'GET',
      headers: { Authorization: adminBearer },
    }),
    env,
    ctx
  );
  assert.equal(bearerUserOneRes.status, 200);
  const bearerUserOneBody = (await bearerUserOneRes.json()) as { user: Record<string, unknown> };
  assert.equal('passwordHash' in bearerUserOneBody.user, false);
  assert.equal('totpSecret' in bearerUserOneBody.user, false);

  // 4. Server-to-server X-WordNest-Worker-Secret still gets full rows for Next.js backend
  const s2sUsersRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/api/users/usr_admin_d1', {
      method: 'GET',
      headers: { 'X-WordNest-Worker-Secret': workerSecret },
    }),
    env,
    ctx
  );
  assert.equal(s2sUsersRes.status, 200);
  const s2sUsersBody = (await s2sUsersRes.json()) as { user: Record<string, unknown> };
  assert.equal(typeof s2sUsersBody.user.passwordHash, 'string');
  assert.equal(s2sUsersBody.user.totpSecret, encryptedTotp);

  const s2sKeysRes = await worker.fetch(
    new Request('https://worker.wordnest.workers.dev/api/ai-keys', {
      method: 'GET',
      headers: { 'X-WordNest-Worker-Secret': workerSecret },
    }),
    env,
    ctx
  );
  assert.equal(s2sKeysRes.status, 200);
  const s2sKeysBody = (await s2sKeysRes.json()) as { keys: Array<Record<string, unknown>> };
  assert.equal(s2sKeysBody.keys[0].apiKey, encryptedGeminiKey);
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. T7-12: d1-config Web Prod block, .env newline injection, SSRF & exam-tutor loopback SSRF
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-12): POST /api/admin/d1-config blocks Web Prod (403), newline injection (400), and private IP/non-worker SSRF (400)', async () => {
  await withTempLocalEnv(
    {
      NODE_ENV: 'production',
      WORDNEST_ADMIN_PASSWORD: 'ProdAdminPassword#2026',
      WORDNEST_SESSION_SECRET: 'prod-session-secret-key-for-testing-fix03-32bytes',
    },
    async () => {
      const admin = await dbFindUserByUsername('admin');
      assert.ok(admin);
      const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(admin, 3600)}`;

      // 1. Web Production (even if WORDNEST_DATA_DIR is set, without WORDNEST_ELECTRON_APP='1') MUST return 403
      const prevElectronApp = process.env.WORDNEST_ELECTRON_APP;
      delete process.env.WORDNEST_ELECTRON_APP;
      try {
        const webProdRes = await adminD1ConfigRoute.POST(
          makeNextPost(
            'https://app.wordnest.vn/api/admin/d1-config',
            { workerUrl: 'https://wordnest.workers.dev', workerSecret: 'secret1234567890' },
            { cookie: adminCookie }
          )
        );
        assert.equal(webProdRes.status, 403);
      } finally {
        if (prevElectronApp !== undefined) process.env.WORDNEST_ELECTRON_APP = prevElectronApp;
      }

      // 2. Desktop mode (explicit WORDNEST_ELECTRON_APP='1'): block \r / \n / \0 newline injection into wordnest.env
      process.env.WORDNEST_ELECTRON_APP = '1';
      try {
        for (const badPayload of [
          { workerUrl: 'https://wordnest.workers.dev\nWORDNEST_ADMIN_PASSWORD=hacked', workerSecret: 'secret123456' },
          { workerUrl: 'https://wordnest.workers.dev', workerSecret: 'abc\r\nWORDNEST_DEV_AUTO_LOGIN=1' },
          { workerUrl: 'https://wordnest.workers.dev', workerSecret: 'abc\0def' },
        ]) {
          const injRes = await adminD1ConfigRoute.POST(
            makeNextPost('https://app.wordnest.vn/api/admin/d1-config', badPayload, {
              cookie: adminCookie,
            })
          );
          assert.equal(injRes.status, 400);
        }

        // 3. Desktop mode: block SSRF against metadata, private IPs, localhost, HTTP, arbitrary external domains
        for (const badUrl of [
          'https://169.254.169.254/latest/meta-data',
          'https://10.0.0.1',
          'https://192.168.1.1',
          'http://127.0.0.1:8787',
          'https://localhost',
          'https://[::1]',
          'https://evil.example.com',
          'http://wordnest.workers.dev',
          'https://wordnest.workers.dev:8443',
        ]) {
          const ssrfRes = await adminD1ConfigRoute.POST(
            makeNextPost(
              'https://app.wordnest.vn/api/admin/d1-config',
              { workerUrl: badUrl, workerSecret: 'secret1234567890' },
              { cookie: adminCookie }
            )
          );
          assert.equal(ssrfRes.status, 400, `Expected 400 for SSRF URL: ${badUrl}`);
        }
      } finally {
        if (prevElectronApp === undefined) delete process.env.WORDNEST_ELECTRON_APP;
        else process.env.WORDNEST_ELECTRON_APP = prevElectronApp;
      }
    }
  );

  // Verify redirect: 'error' & production loopback SSRF guards in route sources
  const d1ConfigSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/app/api/admin/d1-config/route.ts'),
    'utf8'
  );
  assert.ok(d1ConfigSrc.includes("redirect: 'error'"));

  const examTutorSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/app/api/exam-tutor/route.ts'),
    'utf8'
  );
  assert.ok(examTutorSrc.includes('WORDNEST_ALLOW_LOCAL_LLM'));
  assert.ok(examTutorSrc.includes("allowLocalOpenAi &&"));
  const loopbackFetchIdx = examTutorSrc.indexOf('/chat/completions');
  assert.ok(loopbackFetchIdx > 0);
  const loopbackSnippet = examTutorSrc.slice(loopbackFetchIdx, loopbackFetchIdx + 300);
  assert.ok(loopbackSnippet.includes("redirect: 'error'"));
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. T7-08 & T7-18: POST /api/exam-updates (Admin only) & POST /api/question-reports (Auth + CSRF + Byte-limit + Rate-limit)
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-08): POST /api/exam-updates rejects unauthenticated (401) and non-admin learner (403)', async () => {
  await withTempLocalEnv({}, async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await examUpdatesRoute.POST(
      makeNextPost('https://app.wordnest.vn/api/exam-updates', {})
    );
    assert.equal(unauthRes.status, 401);

    // 2. Learner (non-admin) -> 403
    const learner = await dbFindUserByUsername('hocvien1');
    assert.ok(learner);
    const learnerCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(learner, 3600)}`;
    const learnerRes = await examUpdatesRoute.POST(
      makeNextPost('https://app.wordnest.vn/api/exam-updates', {}, { cookie: learnerCookie })
    );
    assert.equal(learnerRes.status, 403);

    // 3. Cross-origin CSRF -> 403
    const admin = await dbFindUserByUsername('admin');
    assert.ok(admin);
    const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(admin, 3600)}`;
    const csrfRes = await examUpdatesRoute.POST(
      makeNextPost('https://app.wordnest.vn/api/exam-updates', {}, {
        cookie: adminCookie,
        headers: { origin: 'https://evil.example.com', 'sec-fetch-site': 'cross-site' },
      })
    );
    assert.equal(csrfRes.status, 403);
  });
});

test('Fix03 (T7-18): POST /api/question-reports enforces CSRF (403), Auth (401), 4KB cap (413), and rate-limit (429)', async () => {
  await withTempLocalEnv({ TRUSTED_PROXY_HEADER: 'x-test-ip' }, async () => {
    const learner = await dbFindUserByUsername('hocvien1');
    assert.ok(learner);
    const learnerCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(learner, 3600)}`;

    // 1. Cross-origin CSRF -> 403
    const csrfRes = await questionReportsRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/question-reports',
        { examId: 'toeic-ai-450-t1-rc', questionNumber: 101, reason: 'typo_display' },
        {
          cookie: learnerCookie,
          headers: {
            'x-test-ip': '198.51.100.40',
            origin: 'https://evil.example.com',
            'sec-fetch-site': 'cross-site',
          },
        }
      )
    );
    assert.equal(csrfRes.status, 403);

    // 2. Unauthenticated -> 401
    const unauthRes = await questionReportsRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/question-reports',
        { examId: 'toeic-ai-450-t1-rc', questionNumber: 101, reason: 'typo_display' },
        { headers: { 'x-test-ip': '198.51.100.41' } }
      )
    );
    assert.equal(unauthRes.status, 401);

    // 3. Oversized payload (> 4 KB) -> 413
    const oversizedRes = await questionReportsRoute.POST(
      makeNextPost(
        'https://app.wordnest.vn/api/question-reports',
        {
          examId: 'toeic-ai-450-t1-rc',
          questionNumber: 101,
          reason: 'other',
          note: 'X'.repeat(5000),
        },
        { cookie: learnerCookie, headers: { 'x-test-ip': '198.51.100.42' } }
      )
    );
    assert.equal(oversizedRes.status, 413);

    // 4. Valid authenticated reports succeed until rate-limit (10 / 10min) -> 11th returns 429
    let okCount = 0;
    let got429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await questionReportsRoute.POST(
        makeNextPost(
          'https://app.wordnest.vn/api/question-reports',
          {
            examId: 'toeic-ai-450-t1-rc',
            questionNumber: 101 + i,
            reason: 'wrong_answer',
            note: `Report #${i}`,
          },
          { cookie: learnerCookie, headers: { 'x-test-ip': '198.51.100.43' } }
        )
      );
      if (res.status === 200) {
        okCount += 1;
      } else if (res.status === 429) {
        got429 = true;
        assert.ok(Number(res.headers.get('Retry-After')) >= 1);
        break;
      }
    }
    assert.ok(okCount >= 1 && okCount <= 10, `Expected 1..10 accepted reports before rate limit, got ${okCount}`);
    assert.equal(got429, true, 'Expected 429 rate-limit on excessive question reports');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. T7-15: CSV Formula Injection neutralization
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-15): buildWaitlistCsv & escapeCsvCell neutralize spreadsheet formula injection payloads', () => {
  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(escapeCsvCell('+1+1'), `"'+1+1"`);
  assert.equal(escapeCsvCell('-2+3'), `"'-2+3"`);
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('\t=1+1'), `"'\t=1+1"`);
  assert.equal(escapeCsvCell('\r+2'), `"'\r+2"`);
  assert.equal(escapeCsvCell('   =HYPERLINK("http://evil")'), `"'   =HYPERLINK(""http://evil"")"`);
  assert.equal(escapeCsvCell('hocvien@wordnest.vn'), '"hocvien@wordnest.vn"');

  const csv = buildWaitlistCsv([
    {
      id: 'wl_1',
      email: 'student@example.com',
      fullName: "=CMD|' /C calc'!A0",
      targetTrack: '+1+1',
      source: '-2',
      createdAt: '@SUM(1+1)',
    },
  ]);
  assert.ok(csv.includes(`"'=CMD|' /C calc'!A0"`));
  assert.ok(csv.includes(`"'+1+1"`));
  assert.ok(csv.includes(`"'-2"`));
  assert.ok(csv.includes(`"'@SUM(1+1)"`));

  // Verify client component AdminCommercialCockpit also neutralizes formula cells
  const cockpitSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/admin/AdminCommercialCockpit.tsx'),
    'utf8'
  );
  assert.ok(cockpitSrc.includes('escapeCsvCell'));
  assert.ok(cockpitSrc.includes('/^[=+\\-@]/'));
});

// ═════════════════════════════════════════════════════════════════════════════
// 6. T7-17: Unified getClientIp anti-spoofing & anti-global-DoS
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-17): getClientIp blocks spoofed headers in production and isolates unproxied clients by fingerprint instead of global direct-client', async () => {
  await withTempLocalEnv({ NODE_ENV: 'production' }, () => {
    // 1. In production without trusted proxy env, spoofed x-forwarded-for / x-real-ip / cf-connecting-ip are IGNORED
    const reqA = new NextRequest('https://app.wordnest.vn/api/exam-tutor', {
      headers: {
        'x-forwarded-for': '1.2.3.4',
        'x-real-ip': '5.6.7.8',
        'cf-connecting-ip': '9.10.11.12',
        'user-agent': 'Mozilla/5.0 (Macintosh) Chrome/130.0',
        'accept-language': 'vi-VN,vi;q=0.9',
      },
    });
    const reqB = new NextRequest('https://app.wordnest.vn/api/exam-tutor', {
      headers: {
        'x-forwarded-for': '8.8.8.8',
        'x-real-ip': '8.8.4.4',
        'user-agent': 'Mozilla/5.0 (iPhone) Safari/18.0',
        'accept-language': 'en-US,en;q=0.8',
      },
    });

    const ipA1 = getServerCacheClientIp(reqA.headers);
    const ipA2 = authSessionMod.getClientIp(reqA);
    const ipB = authSessionMod.getClientIp(reqB);

    assert.equal(ipA1, ipA2, 'server-cache and auth-session getClientIp must be unified');
    assert.ok(ipA1.startsWith('direct:'), `Expected direct:<fingerprint>, got ${ipA1}`);
    assert.notEqual(ipA1, 'direct-client');
    assert.notEqual(ipA1, '1.2.3.4');
    assert.notEqual(ipA1, '5.6.7.8');
    assert.notEqual(ipA1, '9.10.11.12');
    assert.notEqual(ipA1, ipB, 'Distinct clients must NOT collide in a single global bucket');

    // 2. When VERCEL=1 -> honors x-vercel-forwarded-for rightmost IP
    process.env.VERCEL = '1';
    try {
      const vReq = new NextRequest('https://app.wordnest.vn/api/exam-tutor', {
        headers: { 'x-vercel-forwarded-for': '198.51.100.1, 203.0.113.55' },
      });
      assert.equal(getServerCacheClientIp(vReq.headers), '203.0.113.55');
      assert.equal(authSessionMod.getClientIp(vReq), '203.0.113.55');
    } finally {
      delete process.env.VERCEL;
    }

    // 3. When CF_PAGES=1 -> honors cf-connecting-ip
    process.env.CF_PAGES = '1';
    try {
      const cfReq = new NextRequest('https://app.wordnest.vn/api/exam-tutor', {
        headers: { 'cf-connecting-ip': '203.0.113.99' },
      });
      assert.equal(getServerCacheClientIp(cfReq.headers), '203.0.113.99');
      assert.equal(authSessionMod.getClientIp(cfReq), '203.0.113.99');
    } finally {
      delete process.env.CF_PAGES;
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 7. T7-20: CSP tightening in next.config.ts
// ═════════════════════════════════════════════════════════════════════════════
test('Fix03 (T7-20): next.config.ts removes bare https: from connect-src & media-src and omits localhost loopback in web production', async () => {
  const nextCfgRaw = fs.readFileSync(path.join(REPO_ROOT, 'next.config.ts'), 'utf8');
  const connectMatch = nextCfgRaw.match(/connect-src[^`"]+`/);
  const mediaMatch = nextCfgRaw.match(/media-src[^`"]+`/);
  assert.ok(connectMatch, 'connect-src directive must exist in next.config.ts');
  assert.ok(mediaMatch, 'media-src directive must exist in next.config.ts');

  const connectLine = connectMatch[0];
  const mediaLine = mediaMatch[0];

  // Must NOT contain bare `https:` wildcard scheme
  assert.equal(/\bhttps:(?!\/\/)/.test(connectLine), false, `connect-src must not contain bare https:: ${connectLine}`);
  assert.equal(/\bhttps:(?!\/\/)/.test(mediaLine), false, `media-src must not contain bare https:: ${mediaLine}`);

  // Required explicit origins must be present
  assert.ok(connectLine.includes('https://api-merchant.payos.vn'));
  assert.ok(connectLine.includes('https://*.ingest.sentry.io'));
  assert.ok(connectLine.includes('https://*.ingest.us.sentry.io'));
  assert.ok(connectLine.includes('https://*.ingest.de.sentry.io'));
  assert.ok(connectLine.includes('https://generativelanguage.googleapis.com'));
  assert.ok(connectLine.includes('https://*.supabase.co'));
  assert.ok(connectLine.includes('https://*.workers.dev'));
  assert.ok(mediaLine.includes('https://*.r2.dev'));
  assert.ok(mediaLine.includes('https://*.googlevideo.com'));

  // Evaluate next.config.ts headers() in non-dev, non-electron mode -> must NOT expose localhost loopback
  const nextCfgMod = (await import('../next.config.ts')) as {
    default: { headers?: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>> };
  };
  assert.ok(typeof nextCfgMod.default.headers === 'function');
  const headerRules = await nextCfgMod.default.headers();
  const rootRule = headerRules.find((r) => r.source === '/(.*)');
  const cspHeader = rootRule?.headers.find((h) => h.key === 'Content-Security-Policy')?.value || '';
  assert.ok(cspHeader.length > 0);
  const directives = new Map(
    cspHeader.split(';').map((d) => {
      const trimmed = d.trim();
      const sp = trimmed.indexOf(' ');
      return [trimmed.slice(0, sp), trimmed.slice(sp + 1)];
    })
  );
  const connectTokens = (directives.get('connect-src') || '').split(/\s+/);
  const mediaTokens = (directives.get('media-src') || '').split(/\s+/);
  assert.equal(connectTokens.includes('https:'), false);
  assert.equal(mediaTokens.includes('https:'), false);
  assert.equal(connectTokens.includes('http://127.0.0.1:*'), false);
  assert.equal(connectTokens.includes('http://localhost:*'), false);
});
