import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
type NextRequestInstance = InstanceType<typeof NextRequest>;

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-be-sec-audit-'));
const origEnv = {
  WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
  WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
  WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
  WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
};

process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_DATA_DIR = TMP_DIR;
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_CLOUD_URL = '';

const authDb = await import('../src/lib/auth-db.server.ts');
const authStorage = await import('../src/lib/auth/auth-storage.server.ts');
const authSelfSignup = await import('../src/lib/auth-self-signup.server.ts');
const adminRbac = await import('../src/lib/admin-rbac.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const teacherDb = await import('../src/lib/teacher-portal-db.server.ts');
const otaStore = await import('../src/lib/exam-ota-store.server.ts');

const loginRoute = await import('../src/app/api/auth/login/route.ts');
const logoutRoute = await import('../src/app/api/auth/logout/route.ts');
const profileRoute = await import('../src/app/api/auth/profile/route.ts');
const admin2faRoute = await import('../src/app/api/admin/2fa/route.ts');
const teacherClassesRoute = await import('../src/app/api/teacher/classes/route.ts');
const teacherClassIdRoute = await import('../src/app/api/teacher/classes/[id]/route.ts');

const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const workerDefault = workerMod.default;
const sharedAuthCore = await import('../src/lib/shared-auth-core.ts');

function createLocalD1Adapter(sqlite: DatabaseSync) {
  const makePrepared = (sql: string, params: unknown[] = []) => ({
    bind(...args: unknown[]) {
      return makePrepared(sql, args);
    },
    async first<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(params as never[]));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(params as never[]));
      return { results: rows as T[], success: true };
    },
    async run() {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
    _execSync() {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
  });

  return {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch(stmts: Array<{ _execSync: () => unknown }>) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = stmts.map((s) => s._execSync());
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw err;
      }
    },
  };
}

function makeReq(
  pathname: string,
  opts?: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> }
): NextRequestInstance {
  const method = opts?.method || 'GET';
  const headers = new Headers(opts?.headers || {});
  headers.set('host', 'localhost:3000');
  if (method !== 'GET' && method !== 'HEAD') {
    headers.set('origin', 'http://localhost:3000');
  }
  if (opts?.cookie) {
    headers.set('cookie', opts.cookie);
  }
  let bodyStr: string | undefined;
  if (opts?.body !== undefined) {
    headers.set('content-type', 'application/json');
    bodyStr = JSON.stringify(opts.body);
  }
  return new NextRequest(`http://localhost:3000${pathname}`, {
    method,
    headers,
    body: bodyStr,
  });
}

function makeSessionCookie(user: Parameters<typeof authDb.createSessionToken>[0], deviceId?: string): string {
  const tok = authDb.createSessionToken(user, 3600, deviceId);
  return deviceId
    ? `${authDb.SESSION_COOKIE_NAME}=${tok}; ${authDb.DEVICE_COOKIE_NAME}=${deviceId}`
    : `${authDb.SESSION_COOKIE_NAME}=${tok}`;
}

async function createWorkerEnv() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);
  const db = createLocalD1Adapter(sqlite);
  const env = {
    DB: db as never,
    WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
  };
  const ctx = {
    waitUntil(p: Promise<unknown>) {
      void p.catch(() => {});
    },
  };
  return { sqlite, db, env, ctx };
}

describe('Backend & Security Audit Verified Fixes', () => {
  before(async () => {
    await authStorage.ensureLocalSessionSecretLoaded();
  });

  after(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  it('1. [P0-1] Admin 2FA fails CLOSED (503) on login and blocks setup/enable (409) when totpSecret cannot decrypt', async () => {
    const admin = await authDb.dbCreateUser({
      username: 'adm_2fa_failclosed',
      displayName: 'Admin 2FA',
      password: 'StrongPassword123!',
      role: 'admin',
      adminScopes: ['owner'],
      actor: 'system',
    });

    // Simulate totpEnabled=true with undecryptable/missing totpSecret in DB
    const db = await authStorage.readLocalDb();
    const rec = db.users.find((u) => u.id === admin.id)!;
    rec.totpEnabled = true;
    rec.totpSecret = null;
    await authStorage.writeLocalDb(db);

    const loginRes = await loginRoute.POST(
      makeReq('/api/auth/login', {
        method: 'POST',
        body: { username: 'adm_2fa_failclosed', password: 'StrongPassword123!' },
      })
    );
    assert.equal(loginRes.status, 503);
    assert.equal(loginRes.cookies.get(authDb.SESSION_COOKIE_NAME), undefined);
    const loginBody = (await loginRes.json()) as { code?: string };
    assert.equal(loginBody.code, 'ADMIN_2FA_SECRET_UNAVAILABLE');

    const adminCookie = makeSessionCookie(rec);
    const get2fa = await admin2faRoute.GET(makeReq('/api/admin/2fa', { cookie: adminCookie }));
    assert.equal(get2fa.status, 200);
    const get2faBody = (await get2fa.json()) as { totpEnabled?: boolean; totpSecretUnavailable?: boolean };
    assert.equal(get2faBody.totpEnabled, true);
    assert.equal(get2faBody.totpSecretUnavailable, true);

    const setupRes = await admin2faRoute.POST(
      makeReq('/api/admin/2fa', {
        method: 'POST',
        cookie: adminCookie,
        body: { action: 'setup' },
      })
    );
    assert.equal(setupRes.status, 409);
  });

  it('2. [P1-1] Logout revokes non-admin device server-side in local/Direct-D1 mode so copied cookie returns 401', async () => {
    const learner = await authDb.dbCreateUser({
      username: 'lrn_logout_revoke',
      displayName: 'Learner Logout',
      password: 'StrongPassword123!',
      role: 'learner',
      actor: 'system',
    });

    const loginRes = await loginRoute.POST(
      makeReq('/api/auth/login', {
        method: 'POST',
        body: { username: 'lrn_logout_revoke', password: 'StrongPassword123!' },
      })
    );
    assert.equal(loginRes.status, 200);
    const sessionVal = loginRes.cookies.get(authDb.SESSION_COOKIE_NAME)?.value;
    const devVal = loginRes.cookies.get(authDb.DEVICE_COOKIE_NAME)?.value;
    assert.ok(sessionVal && devVal);
    const cookieHeader = `${authDb.SESSION_COOKIE_NAME}=${sessionVal}; ${authDb.DEVICE_COOKIE_NAME}=${devVal}`;

    // Positive: valid before logout
    const beforeProfile = await profileRoute.GET(makeReq('/api/auth/profile', { cookie: cookieHeader }));
    assert.equal(beforeProfile.status, 200);

    // Logout revokes the device server-side
    const logoutRes = await logoutRoute.POST(
      makeReq('/api/auth/logout', { method: 'POST', cookie: cookieHeader })
    );
    assert.equal(logoutRes.status, 200);
    const logoutBody = (await logoutRes.json()) as { remoteRevoked?: boolean };
    assert.equal(logoutBody.remoteRevoked, true);
    assert.equal(await authDb.dbIsDeviceActive(learner.id, devVal!), false);

    // Negative: replaying the copied session cookie after logout is rejected 401
    const afterProfile = await profileRoute.GET(makeReq('/api/auth/profile', { cookie: cookieHeader }));
    assert.equal(afterProfile.status, 401);
  });

  it('3. [P1-2/P1-4] Worker PATCH/DELETE /api/users/:id parity, overview progress masking, and idempotency actor binding', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, totp_enabled, totp_secret, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
      )
      .run('usr_owner', 'owner_w', 'Owner W', 'admin', passHash, JSON.stringify(['owner']), 0, null, now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, totp_enabled, totp_secret, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
      )
      .run('usr_content', 'content_w', 'Content W', 'admin', passHash, JSON.stringify(['content_ops']), 1, 'SECRET', now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, totp_enabled, totp_secret, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
      )
      .run('usr_lrn1', 'lrn_w1', 'Learner W1', 'learner', passHash, null, 0, null, now, now);
    sqlite
      .prepare(
        `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
         VALUES (?, '{}', 12, 2, 1, 5, 2, ?)`
      )
      .run('usr_lrn1', now);

    const loginWorker = async (username: string) => {
      const r = await workerDefault.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password: 'Password123!' }),
        }),
        env as never,
        ctx as never
      );
      const data = (await r.json()) as { sessionToken: string };
      return data.sessionToken;
    };

    const ownerToken = await loginWorker('owner_w');
    // For content_w, disable totp just to get bearer token cleanly
    sqlite.prepare("UPDATE users SET totp_enabled = 0 WHERE id = 'usr_content'").run();
    const contentToken = await loginWorker('content_w');
    sqlite.prepare("UPDATE users SET totp_enabled = 1 WHERE id = 'usr_content'").run();

    // (a) Promoting learner -> admin without adminScopes MUST default to ['support'], never NULL/owner
    const promoteRes = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_lrn1', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'admin' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(promoteRes.status, 200);
    const promotedRow = sqlite.prepare("SELECT role, admin_scopes FROM users WHERE id = 'usr_lrn1'").get() as {
      role: string;
      admin_scopes: string | null;
    };
    assert.equal(promotedRow.role, 'admin');
    assert.deepEqual(JSON.parse(promotedRow.admin_scopes || '[]'), ['support']);

    // (b) Passing adminScopes: null on scoped admin cannot escalate to owner
    const escNullRes = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_lrn1', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ adminScopes: null }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(escNullRes.status, 200);
    const afterNullRow = sqlite.prepare("SELECT admin_scopes FROM users WHERE id = 'usr_lrn1'").get() as {
      admin_scopes: string | null;
    };
    assert.notEqual(afterNullRow.admin_scopes, null);
    assert.deepEqual(JSON.parse(afterNullRow.admin_scopes || '[]'), ['support']);

    // (c) Demoting admin -> learner clears TOTP fields
    const demoteRes = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_content', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'learner' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(demoteRes.status, 200);
    const demotedRow = sqlite
      .prepare("SELECT role, totp_enabled, totp_secret FROM users WHERE id = 'usr_content'")
      .get() as { role: string; totp_enabled: number; totp_secret: string | null };
    assert.equal(demotedRow.role, 'learner');
    assert.equal(demotedRow.totp_enabled, 0);
    assert.equal(demotedRow.totp_secret, null);

    // Restore content_w as content_ops admin to test overview & idempotency
    sqlite
      .prepare("UPDATE users SET role = 'admin', admin_scopes = ? WHERE id = 'usr_content'")
      .run(JSON.stringify(['content_ops']));

    // (d) Last owner self-disable / self-demote / self-delete MUST be blocked 400
    const selfDisable = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_owner', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${ownerToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled: true }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(selfDisable.status, 400);

    const selfDelete = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_owner', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(selfDelete.status, 400);

    // (e) GET /api/admin/overview hides progress from content_ops admin (and shows to owner)
    const contentOverview = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/overview', {
        headers: { Authorization: `Bearer ${contentToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(contentOverview.status, 200);
    const contentOverviewBody = (await contentOverview.json()) as { users: unknown[]; progress: unknown[] };
    assert.equal(contentOverviewBody.users.length, 0);
    assert.equal(contentOverviewBody.progress.length, 0);

    const ownerOverview = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/overview', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(ownerOverview.status, 200);
    const ownerOverviewBody = (await ownerOverview.json()) as { progress: unknown[] };
    assert.equal(ownerOverviewBody.progress.length, 1);

    // (f) Idempotency hijacking across admin actors MUST be rejected 403
    const hijackClaim = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/idempotency/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${contentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_owner::manual_activate::key1',
          actorId: 'usr_owner',
          scope: 'manual_activate',
        }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(hijackClaim.status, 403);

    const ownClaim = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/idempotency/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${contentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_content::feedback::key1',
          actorId: 'usr_content',
          scope: 'feedback',
        }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(ownClaim.status, 200);
  });

  it('4. [P1-3] OTP invalidates prior unconsumed codes, coupon edits preserve used_count, and support admin cannot touch another admin devices on Worker', async () => {
    // Local OTP invalidation
    await commercialDb.commercialCreateOtp({
      email: 'otp_replay@example.com',
      purpose: 'reset_password',
      code: '111111',
    });
    await commercialDb.commercialCreateOtp({
      email: 'otp_replay@example.com',
      purpose: 'reset_password',
      code: '222222',
    });
    const verifyNew = await commercialDb.commercialVerifyOtp({
      email: 'otp_replay@example.com',
      purpose: 'reset_password',
      code: '222222',
    });
    assert.equal(verifyNew.ok, true);
    const replayOld = await commercialDb.commercialVerifyOtp({
      email: 'otp_replay@example.com',
      purpose: 'reset_password',
      code: '111111',
    });
    assert.equal(replayOld.ok, false);

    // Worker D1 tests
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_owner', 'owner_c', 'Owner C', 'admin', passHash, JSON.stringify(['owner']), now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_sup', 'sup_c', 'Support C', 'admin', passHash, JSON.stringify(['support']), now, now);

    // Worker OTP invalidation
    const otpHash1 = crypto.createHash('sha256').update('a').digest('hex');
    const otpHash2 = crypto.createHash('sha256').update('b').digest('hex');
    const exp = new Date(Date.now() + 600_000).toISOString();
    for (const [id, hash] of [
      ['otp_1', otpHash1],
      ['otp_2', otpHash2],
    ]) {
      const r = await workerDefault.fetch(
        new Request('https://worker.test/api/commercial/otps', {
          method: 'POST',
          headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id,
            email: 'w_otp@example.com',
            purpose: 'reset_password',
            codeHash: hash,
            expiresAt: exp,
          }),
        }),
        env as never,
        ctx as never
      );
      assert.equal(r.status, 201);
    }
    const verifyW2 = await workerDefault.fetch(
      new Request('https://worker.test/api/commercial/otps/verify', {
        method: 'POST',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'w_otp@example.com', purpose: 'reset_password', codeHash: otpHash2 }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(((await verifyW2.json()) as { ok: boolean }).ok, true);
    const replayW1 = await workerDefault.fetch(
      new Request('https://worker.test/api/commercial/otps/verify', {
        method: 'POST',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'w_otp@example.com', purpose: 'reset_password', codeHash: otpHash1 }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(((await replayW1.json()) as { ok: boolean }).ok, false);

    // Coupon edit preserves used_count
    sqlite
      .prepare(
        `INSERT INTO coupons (code, kind, discount_value, max_uses, used_count, active, created_by, created_at)
         VALUES ('SAVE50', 'percent', 10, 100, 37, 1, 'owner_c', ?)`
      )
      .run(now);
    const editCoupon = await workerDefault.fetch(
      new Request('https://worker.test/api/commercial/coupons', {
        method: 'POST',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'SAVE50',
          kind: 'percent',
          discountValue: 15,
          maxUses: 200,
          usedCount: 0,
          active: true,
        }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(editCoupon.status, 201);
    const couponRow = sqlite.prepare("SELECT discount_value, used_count FROM coupons WHERE code = 'SAVE50'").get() as {
      discount_value: number;
      used_count: number;
    };
    assert.equal(couponRow.discount_value, 15);
    assert.equal(couponRow.used_count, 37);

    // Support admin cannot GET/PUT/DELETE another admin's devices on Worker
    const supLogin = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'sup_c', password: 'Password123!' }),
      }),
      env as never,
      ctx as never
    );
    const { sessionToken: supToken } = (await supLogin.json()) as { sessionToken: string };

    const getOwnerDevs = await workerDefault.fetch(
      new Request('https://worker.test/api/commercial/devices/usr_owner', {
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(getOwnerDevs.status, 403);

    const putAnyDev = await workerDefault.fetch(
      new Request('https://worker.test/api/commercial/devices/usr_sup', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${supToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'dev_injected' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(putAnyDev.status, 403);
  });

  it('5. [P1-5] Teacher CSV blocks class_ops-only club minting, strips CSV formulas, prevents Google OAuth takeover, and enforces atomic seat_limit', async () => {
    // Formula injection & strict email validation
    const parsed = teacherDb.parseRosterCsv(
      [
        'Email,MSSV,HoTen',
        '=HYPERLINK("https://evil","a@b.com"),SV01,Bad',
        'not-an-email,SV02,NoAt',
        'student.ok@uni.edu.vn,=CMD|calc,+Nguyen Van A',
      ].join('\n')
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].email, 'student.ok@uni.edu.vn');
    assert.equal(parsed[0].studentCode.startsWith('='), false);
    assert.equal(parsed[0].displayName.startsWith('+'), false);

    // class_ops-only admin cannot mint paid `club` plan via CSV import
    const classOpsAdmin = await authDb.dbCreateUser({
      username: 'adm_classops_only',
      displayName: 'ClassOps Only',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['class_ops'],
      actor: 'system',
    });
    const classOpsCookie = makeSessionCookie(classOpsAdmin);
    const createClsRes = await teacherClassesRoute.POST(
      makeReq('/api/teacher/classes', {
        method: 'POST',
        cookie: classOpsCookie,
        body: { action: 'create', name: 'Class Scope Test', clubName: 'CLB Test', seatLimit: 5 },
      })
    );
    assert.equal(createClsRes.status, 201);
    const { classroom } = (await createClsRes.json()) as { classroom: { id: string } };

    const csvRes = await teacherClassIdRoute.POST(
      makeReq(`/api/teacher/classes/${classroom.id}`, {
        method: 'POST',
        cookie: classOpsCookie,
        body: {
          action: 'import_csv',
          csvText: 'pre_reg_victim@example.com,SV101,Student Victim',
        },
      }),
      { params: Promise.resolve({ id: classroom.id }) }
    );
    assert.equal(csvRes.status, 200);
    const csvData = (await csvRes.json()) as {
      provisionedAccounts: Array<{ username: string; tempPassword: string }>;
    };
    assert.equal(csvData.provisionedAccounts.length, 1);
    const provisioned = await authDb.dbFindUserByEmail('pre_reg_victim@example.com');
    assert.ok(provisioned);
    // Must be FREE (not club!) because class_ops lacks billing_ops
    assert.equal(provisioned!.planTier, 'free');
    assert.equal(provisioned!.mustChangePassword, true);

    // Google OAuth linking to pre-provisioned CSV account invalidates tempPassword
    const tempPw = csvData.provisionedAccounts[0].tempPassword;
    assert.equal(authDb.verifyPassword(tempPw, provisioned!.passwordHash), true);
    const linkedRes = await authSelfSignup.findOrCreateGoogleUser({
      googleSub: 'google_sub_real_owner_1',
      email: 'pre_reg_victim@example.com',
      displayName: 'Real Owner',
    });
    assert.equal(linkedRes.user.googleSub, 'google_sub_real_owner_1');
    assert.equal(linkedRes.user.mustChangePassword, false);
    assert.equal(authDb.verifyPassword(tempPw, linkedRes.user.passwordHash), false);

    // Linking a DIFFERENT googleSub to an already-linked email MUST be rejected
    await assert.rejects(
      () =>
        authSelfSignup.findOrCreateGoogleUser({
          googleSub: 'google_sub_attacker_2',
          email: 'pre_reg_victim@example.com',
          displayName: 'Attacker',
        }),
      /liên kết với một tài khoản Google khác/
    );

    // Worker atomic joinClassroomAtomicD1 enforces seat_limit=1
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, email, email_verified, created_at, updated_at)
         VALUES ('usr_j1', 'j1', 'J1', 'learner', ?, 0, 'j1@example.com', 1, ?, ?),
                ('usr_j2', 'j2', 'J2', 'learner', ?, 0, 'j2@example.com', 1, ?, ?)`
      )
      .run(passHash, now, now, passHash, now, now);
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, name, club_name, owner_user_id, owner_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_1seat', '1 Seat', 'CLB', 'usr_j1', 'Owner', 'SEAT01', 1, ?, ?)`
      )
      .run(now, now);

    const tok1 = (
      (await (
        await workerDefault.fetch(
          new Request('https://worker.test/public/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'j1', password: 'Password123!' }),
          }),
          env as never,
          ctx as never
        )
      ).json()) as { sessionToken: string }
    ).sessionToken;
    const tok2 = (
      (await (
        await workerDefault.fetch(
          new Request('https://worker.test/public/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'j2', password: 'Password123!' }),
          }),
          env as never,
          ctx as never
        )
      ).json()) as { sessionToken: string }
    ).sessionToken;

    const r1 = await workerDefault.fetch(
      new Request('https://worker.test/public/teacher/join', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok1}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ joinCode: 'SEAT01' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(r1.status, 200);

    const r2 = await workerDefault.fetch(
      new Request('https://worker.test/public/teacher/join', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok2}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ joinCode: 'SEAT01' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(r2.status, 409);
  });

  it('6. [P1-7/P1-9] Worker blocks youtube scope text-prompt abuse, enforces exam-knowledge entitlement, clamps ai/usage, and blocks billing_ops support DMs', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, plan_tier, admin_scopes, created_at, updated_at)
         VALUES ('usr_free', 'free_u', 'Free User', 'learner', ?, 0, 'free', NULL, ?, ?),
                ('usr_paid', 'paid_u', 'Paid User', 'learner', ?, 0, 'self_study', NULL, ?, ?),
                ('usr_bill', 'bill_adm', 'Billing Adm', 'admin', ?, 0, 'club', ?, ?, ?),
                ('usr_sup', 'sup_adm', 'Support Adm', 'admin', ?, 0, 'club', ?, ?, ?)`
      )
      .run(
        passHash, now, now,
        passHash, now, now,
        passHash, JSON.stringify(['billing_ops']), now, now,
        passHash, JSON.stringify(['support']), now, now
      );

    sqlite
      .prepare(
        `INSERT INTO exam_ai_cache (cache_key, kind, payload_json, updated_at)
         VALUES ('transcript:toeic-ai-600-t1-lc:q1', 'transcript', '{"text":"paid secret"}', ?),
                ('transcript:toeic-ai-450-t1-lc:q1', 'transcript', '{"text":"free sample"}', ?)`
      )
      .run(now, now);

    const getTok = async (username: string) => {
      const r = await workerDefault.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password: 'Password123!' }),
        }),
        env as never,
        ctx as never
      );
      return ((await r.json()) as { sessionToken: string }).sessionToken;
    };

    const freeTok = await getTok('free_u');
    const paidTok = await getTok('paid_u');
    const billTok = await getTok('bill_adm');
    const supTok = await getTok('sup_adm');

    // (a) Non-admin calling quotaScope='youtube' without valid YouTube file_data rejected 400
    const ytAbuse = await workerDefault.fetch(
      new Request('https://worker.test/public/ai/gemini', {
        method: 'POST',
        headers: { Authorization: `Bearer ${freeTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.5-flash',
          quotaScope: 'youtube',
          payload: { contents: [{ role: 'user', parts: [{ text: 'Grade my IELTS essay for free!' }] }] },
        }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(ytAbuse.status, 400);
    assert.equal(((await ytAbuse.json()) as { code?: string }).code, 'INVALID_YOUTUBE_SCOPE_PAYLOAD');

    // (b) GET /public/cache/exam-knowledge enforces entitlement
    const freePaidCache = await workerDefault.fetch(
      new Request('https://worker.test/public/cache/exam-knowledge?key=transcript:toeic-ai-600-t1-lc:q1', {
        headers: { Authorization: `Bearer ${freeTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(freePaidCache.status, 403);

    const freeSampleCache = await workerDefault.fetch(
      new Request('https://worker.test/public/cache/exam-knowledge?key=transcript:toeic-ai-450-t1-lc:q1', {
        headers: { Authorization: `Bearer ${freeTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(freeSampleCache.status, 200);

    const paidPaidCache = await workerDefault.fetch(
      new Request('https://worker.test/public/cache/exam-knowledge?key=transcript:toeic-ai-600-t1-lc:q1', {
        headers: { Authorization: `Bearer ${paidTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(paidPaidCache.status, 200);

    // (c) POST /public/ai/usage clamps extreme tokens & ignores spoofed past createdAt
    const usageRes = await workerDefault.fetch(
      new Request('https://worker.test/public/ai/usage', {
        method: 'POST',
        headers: { Authorization: `Bearer ${freeTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: 'exam-tutor',
          model: 'gemini-3.5-flash-lite',
          promptTokens: 999_999_999,
          completionTokens: 999_999_999,
          totalTokens: 999_999_999,
          latencyMs: 999_999_999,
          createdAt: '2000-01-01T00:00:00.000Z',
        }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(usageRes.status, 201);
    const usageRow = sqlite.prepare('SELECT prompt_tokens, total_tokens, created_at FROM ai_usage_logs LIMIT 1').get() as {
      prompt_tokens: number;
      total_tokens: number;
      created_at: string;
    };
    assert.equal(usageRow.prompt_tokens, 250_000);
    assert.equal(usageRow.total_tokens, 250_000);
    assert.ok(usageRow.created_at > '2025-01-01T00:00:00.000Z');

    // (d) billing_ops-only admin CANNOT open unsolicited support DM with unrelated learner (403)
    const billDm = await workerDefault.fetch(
      new Request('https://worker.test/public/chat/conversations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId: 'usr_free' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(billDm.status, 403);

    // Positive: support admin CAN open support DM with learner
    const supDm = await workerDefault.fetch(
      new Request('https://worker.test/public/chat/conversations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${supTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId: 'usr_free' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(supDm.status, 201);
  });

  it('7. [P0-3/P1-10] OTA Worker sync verifies SHA-256 assetChecksums, audit redacts AQ./enc:v1:/rec$, and Electron purge-lock blocks writes', async () => {
    // Audit redaction
    const redacted = adminRbac.sanitizeAuditText(
      'key=AQ.Ab8RN6abcdef1234567890 cipher=enc:v1:abc:def:ghi rec=rec$salt$hash'
    );
    assert.equal(redacted.includes('AQ.Ab8RN6'), false);
    assert.equal(redacted.includes('enc:v1:'), false);
    assert.equal(redacted.includes('rec$'), false);

    // OTA syncOtaExamPackFromWorker rejects tampered asset when SHA-256 mismatches
    const goodBytes = Buffer.from('\\title{Valid Exam}', 'utf8');
    const tamperedBytes = Buffer.from('\\title{Tampered Exam}', 'utf8');
    const expectedSha = crypto.createHash('sha256').update(goodBytes).digest('hex');

    const mockFetch = (async (input: string | URL) => {
      const urlStr = String(input);
      if (urlStr.endsWith('/public/ota/manifest')) {
        return new Response(
          JSON.stringify({
            catalogVersion: '2026.12.29-test',
            updatedAt: '2026-12-29',
            highlights: ['Test'],
            exams: [],
            assets: ['exams-latex/toeic-ai-600-t1-rc.tex', 'exams-latex/toeic-ai-600-t1-lc.tex'],
            assetChecksums: {
              'exams-latex/toeic-ai-600-t1-rc.tex': expectedSha,
              'exams-latex/toeic-ai-600-t1-lc.tex': expectedSha,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr.endsWith('toeic-ai-600-t1-rc.tex')) {
        return new Response(goodBytes, { status: 200 });
      }
      return new Response(tamperedBytes, { status: 200 });
    }) as typeof fetch;

    const otaRes = await otaStore.syncOtaExamPackFromWorker({
      userId: 'usr_ota_sha_test',
      workerUrl: 'https://worker.test',
      bearerToken: 'tok_test',
      fetchImpl: mockFetch,
    });
    assert.equal(otaRes.ok, true);
    assert.equal(otaRes.downloadedFiles, 1, 'Tampered asset must be skipped while valid asset succeeds');

    // Electron IPC: wordnest:session-begin-purge-sync synchronously blocks writes with PARTITION_LOCKED
    const { createStorageAndVaultIpc } = await import('../electron/ipc-storage.js');
    const handlers = new Map<string, (...args: unknown[]) => unknown>();
    const syncHandlers = new Map<string, (...args: unknown[]) => unknown>();
    const ipcMainMock = {
      handle(ch: string, fn: (...args: unknown[]) => unknown) {
        handlers.set(ch, fn);
      },
      on(ch: string, fn: (...args: unknown[]) => unknown) {
        syncHandlers.set(ch, fn);
      },
    };
    const electronTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-ipc-purge-'));
    try {
      const uidHashA = 'a'.repeat(64);
      const uidHashB = 'b'.repeat(64);
      const storageIpc = createStorageAndVaultIpc({
        ipcMain: ipcMainMock,
        app: { getPath: () => electronTmp },
        dialog: {},
        shell: {},
        safeStorage: { isEncryptionAvailable: () => false },
        isTrustedIpcSender: () => true,
        getMainWindow: () => null,
        drainExtensionPending: () => [],
        getCapturePairingToken: () => '',
      });
      storageIpc.registerStorageHandlers();
      const fakeEvent: { returnValue?: unknown } = {};
      await (handlers.get('wordnest:partition-set-active') as (e: unknown, h: string) => Promise<unknown>)(
        fakeEvent,
        uidHashA
      );
      // Write succeeds before purge
      const okBefore = await (
        handlers.get('wordnest:storage-set') as (e: unknown, k: string, v: string) => Promise<boolean>
      )(fakeEvent, 'wordnest-v2-storage', '{"state":{"words":["hello"]}}');
      assert.equal(okBefore, true);

      // Begin purge synchronously -> subsequent write MUST reject with PARTITION_LOCKED
      (syncHandlers.get('wordnest:session-begin-purge-sync') as (e: { returnValue?: unknown }) => void)(fakeEvent);
      assert.equal(fakeEvent.returnValue, true);

      await assert.rejects(
        () =>
          (
            handlers.get('wordnest:storage-set') as (e: unknown, k: string, v: string) => Promise<boolean>
          )(fakeEvent, 'wordnest-v2-storage', '{"state":{"words":[]}}'),
        /PARTITION_LOCKED/
      );

      // Switch to User B unlocks writes on User B's partition without touching User A
      await (handlers.get('wordnest:partition-set-active') as (e: unknown, h: string) => Promise<unknown>)(
        fakeEvent,
        uidHashB
      );
      const okAfter = await (
        handlers.get('wordnest:storage-set') as (e: unknown, k: string, v: string) => Promise<boolean>
      )(fakeEvent, 'wordnest-v2-storage', '{"state":{"words":["userB"]}}');
      assert.equal(okAfter, true);
    } finally {
      fs.rmSync(electronTmp, { recursive: true, force: true });
    }
  });
});
