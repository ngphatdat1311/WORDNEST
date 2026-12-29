import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-s01-sec-'));
const origEnv = {
  WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
  WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
  WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
  WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
  WORDNEST_ADMIN_PASSWORD: process.env.WORDNEST_ADMIN_PASSWORD,
};

process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_DATA_DIR = TMP_DIR;
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_CLOUD_URL = '';
process.env.WORDNEST_ADMIN_PASSWORD = 'S01AdminPassword#2026';

const authDb = await import('../src/lib/auth-db.server.ts');
const authSession = await import('../src/lib/auth-session.server.ts');
const authSelfSignup = await import('../src/lib/auth-self-signup.server.ts');
const authStorage = await import('../src/lib/auth/auth-storage.server.ts');
const loginRoute = await import('../src/app/api/auth/login/route.ts');
const logoutRoute = await import('../src/app/api/auth/logout/route.ts');
const exportAllRoute = await import('../src/app/api/admin/export-all/route.ts');
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const worker = workerMod.default;

function createSqliteD1(sqlite: DatabaseSync) {
  function makeStatement(sql: string, params: unknown[] = []) {
    const stmt = {
      bind(...nextParams: unknown[]) {
        return makeStatement(sql, nextParams);
      },
      async first<T = Record<string, unknown>>() {
        const prepared = sqlite.prepare(sql);
        const row = prepared.get(...(params as [])) as T | undefined;
        return row ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const prepared = sqlite.prepare(sql);
        const rows = prepared.all(...(params as [])) as T[];
        return { results: rows, success: true, meta: {} };
      },
      async run() {
        const prepared = sqlite.prepare(sql);
        const info = prepared.run(...(params as []));
        return {
          success: true,
          meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
        };
      },
    };
    return stmt;
  }
  return {
    prepare(sql: string) {
      return makeStatement(sql);
    },
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      const results = [];
      for (const s of statements) {
        results.push(await s.run());
      }
      return results;
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

function makeWorkerEnv(sqlite: DatabaseSync, extra: Record<string, unknown> = {}) {
  const r2Store = new Map<string, { body: Uint8Array; httpMetadata?: { contentType?: string } }>();
  r2Store.set('exams-latex/toeic-ai-600-t1-rc.tex', {
    body: new TextEncoder().encode('\\title{Paid RC Sample}'),
    httpMetadata: { contentType: 'text/plain; charset=utf-8' },
  });
  return {
    DB: createSqliteD1(sqlite),
    WORKER_SECRET: 'worker-secret-s01-test-1234567890abcdef',
    SESSION_SECRET: 'session-secret-s01-test-abcdef1234567890',
    EXAM_ASSETS: {
      async get(key: string) {
        const item = r2Store.get(key);
        if (!item) return null;
        return {
          key,
          size: item.body.byteLength,
          httpMetadata: item.httpMetadata,
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(item.body);
              controller.close();
            },
          }),
          async arrayBuffer() {
            return item.body.buffer.slice(item.body.byteOffset, item.body.byteOffset + item.body.byteLength);
          },
        };
      },
      async head(key: string) {
        const item = r2Store.get(key);
        if (!item) return null;
        return { key, size: item.body.byteLength, httpMetadata: item.httpMetadata };
      },
    },
    ...extra,
  };
}

after(() => {
  for (const [k, v] of Object.entries(origEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('S01 Security & Infrastructure Hardening', () => {
  it('SEC-01: Admin login caps TTL to 24h, tracks deviceId, and logout immediately revokes Admin session', async () => {
    const loginReq = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({
        username: 'admin',
        password: 'S01AdminPassword#2026',
        rememberMe: true,
      }),
    });
    const loginRes = await loginRoute.POST(loginReq);
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    const tokenMatch = setCookie.match(new RegExp(`${authDb.SESSION_COOKIE_NAME}=([^;]+)`));
    assert.ok(tokenMatch, 'Expected session cookie on admin login');
    const token = tokenMatch[1];

    const payload = authDb.verifySessionToken(token);
    assert.ok(payload);
    assert.ok(payload.did, 'Admin session token must include deviceId (did)');
    const nowSec = Math.floor(Date.now() / 1000);
    assert.ok(
      payload.exp - nowSec <= authStorage.ADMIN_SESSION_MAX_TTL_SEC + 5,
      `Admin TTL must be <= 24h (got ${payload.exp - nowSec}s)`
    );

    // Verify session is valid before logout
    const beforeCheck = await authSession.requireAuthenticatedUser(
      new NextRequest('http://localhost:3000/api/admin/users', {
        headers: { Cookie: `${authDb.SESSION_COOKIE_NAME}=${token}` },
      }),
      { bypassCache: true }
    );
    assert.equal(beforeCheck.errorResponse, undefined);

    // Logout must revoke Admin device server-side
    const logoutRes = await logoutRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
          Origin: 'http://localhost:3000',
        },
      })
    );
    assert.equal(logoutRes.status, 200);

    // Replaying the stolen/copied Admin cookie after logout MUST be rejected (401)
    const afterCheck = await authSession.requireAuthenticatedUser(
      new NextRequest('http://localhost:3000/api/admin/users', {
        headers: { Cookie: `${authDb.SESSION_COOKIE_NAME}=${token}` },
      }),
      { bypassCache: true }
    );
    assert.ok(afterCheck.errorResponse);
    assert.equal(afterCheck.errorResponse.status, 401);
  });

  it('SEC-02: Worker POST /api/security/rate-limit enforces D1-persisted check/record/clear across instances', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const env = makeWorkerEnv(sqlite);
    const headers = {
      'Content-Type': 'application/json',
      'X-WordNest-Worker-Secret': env.WORKER_SECRET,
    };

    for (let i = 0; i < 3; i += 1) {
      const recRes = await worker.fetch(
        new Request('https://worker.example/api/security/rate-limit', {
          method: 'POST',
          headers,
          body: JSON.stringify({ action: 'record', scope: 'login_test', key: 'ip:1.2.3.4', limit: 3, windowSec: 300 }),
        }),
        env as never,
        { waitUntil() {} } as never
      );
      assert.equal(recRes.status, 200);
    }

    const blockedRes = await worker.fetch(
      new Request('https://worker.example/api/security/rate-limit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'check', scope: 'login_test', key: 'ip:1.2.3.4', limit: 3, windowSec: 300 }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(blockedRes.status, 200);
    const blockedBody = (await blockedRes.json()) as { allowed: boolean; retryAfterSec?: number };
    assert.equal(blockedBody.allowed, false);
    assert.ok((blockedBody.retryAfterSec ?? 0) >= 1);

    const clearRes = await worker.fetch(
      new Request('https://worker.example/api/security/rate-limit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'clear', scope: 'login_test', key: 'ip:1.2.3.4' }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(clearRes.status, 200);

    const afterClearRes = await worker.fetch(
      new Request('https://worker.example/api/security/rate-limit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'check', scope: 'login_test', key: 'ip:1.2.3.4', limit: 3, windowSec: 300 }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    const afterClearBody = (await afterClearRes.json()) as { allowed: boolean };
    assert.equal(afterClearBody.allowed, true);
  });

  it('SEC-03 & QA-06: Migration 0012 is idempotent and cloudflare/d1-worker/tsconfig.json exists without DOM lib', () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const mig0012 = fs.readFileSync(
      path.join(REPO_ROOT, 'cloudflare/d1-worker/migrations/0012_hardening_parity.sql'),
      'utf8'
    );
    // Applying 0012 twice must succeed idempotently
    sqlite.exec(mig0012);
    sqlite.exec(mig0012);

    const workerTsconfig = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/tsconfig.json'), 'utf8')
    ) as { compilerOptions?: { lib?: string[] } };
    const libs = (workerTsconfig.compilerOptions?.lib ?? []).map((l) => l.toLowerCase());
    assert.equal(libs.includes('dom'), false, 'Worker tsconfig must not include DOM lib');
  });

  it('SEC-04 / BE-06: export-snapshot supports pagination & export-all labels non-DR learner snapshot', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    assert.ok(admin);
    const adminCookie = `${authDb.SESSION_COOKIE_NAME}=${authDb.createSessionToken(admin, 3600)}`;

    const res = await exportAllRoute.GET(
      new NextRequest('http://localhost:3000/api/admin/export-all?limit=1&offset=0', {
        headers: { Cookie: adminCookie },
      })
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('X-WordNest-Backup-Scope'), 'learner_snapshot_not_full_dr');
    const body = (await res.json()) as {
      backupScope?: string;
      warning?: string;
      pagination?: { limit: number; offset: number; totalUsers: number; hasMore: boolean };
    };
    assert.equal(body.backupScope, 'learner_snapshot_not_full_dr');
    assert.ok(body.warning && body.warning.includes('wrangler d1 export'));
    assert.equal(body.pagination?.limit, 1);
    assert.equal(body.pagination?.offset, 0);
  });

  it('SEC-05: Worker internal GET /api/assets/* authenticates via worker secret + X-WordNest-User-Plan and rejects free/missing plan', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const env = makeWorkerEnv(sqlite);

    // Free user rejected for paid asset
    const freeRes = await worker.fetch(
      new Request('https://worker.example/api/assets/exams-latex/toeic-ai-600-t1-rc.tex', {
        headers: {
          'X-WordNest-Worker-Secret': env.WORKER_SECRET,
          'X-WordNest-User-Plan': 'free',
        },
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(freeRes.status, 403);

    // Missing plan header rejected
    const missingPlanRes = await worker.fetch(
      new Request('https://worker.example/api/assets/exams-latex/toeic-ai-600-t1-rc.tex', {
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(missingPlanRes.status, 403);

    // Paid pro user succeeds
    const proRes = await worker.fetch(
      new Request('https://worker.example/api/assets/exams-latex/toeic-ai-600-t1-rc.tex', {
        headers: {
          'X-WordNest-Worker-Secret': env.WORKER_SECRET,
          'X-WordNest-User-Plan': 'pro',
        },
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(proRes.status, 200);
    assert.match(await proRes.text(), /Paid RC Sample/);
  });

  it('SEC-07: Admin password reset via Email OTP is blocked', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    assert.ok(admin);
    await authDb.dbUpdateUser({
      userId: admin.id,
      actor: 'admin',
      actorId: admin.id,
      email: 'owner-sec07@wordnest.io.vn',
    });

    await assert.rejects(
      () =>
        authSelfSignup.completePasswordResetByEmail({
          email: 'owner-sec07@wordnest.io.vn',
          newPassword: 'NewHackPassword#2026',
        }),
      /Admin|quản trị/i
    );
  });

  it('SEC-08: verifySameOriginRequest checks Referer fallback and ignores spoofed x-forwarded-host without trusted proxy', () => {
    const prevVercel = process.env.VERCEL;
    const prevProxy = process.env.TRUSTED_PROXY_HEADER;
    delete process.env.VERCEL;
    delete process.env.TRUSTED_PROXY_HEADER;
    try {
      // Cross-origin Referer with missing Origin MUST be blocked
      const badRefererReq = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Host: 'localhost:3000',
          Referer: 'https://evil.example.com/attack',
        },
      });
      const badRefRes = authSession.verifySameOriginRequest(badRefererReq);
      assert.ok(badRefRes, 'Cross-origin Referer must be rejected');
      assert.equal(badRefRes.status, 403);

      // Spoofed x-forwarded-host matching evil Origin MUST NOT bypass host check
      const spoofedHostReq = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Host: 'localhost:3000',
          'x-forwarded-host': 'evil.example.com',
          Origin: 'https://evil.example.com',
        },
      });
      const spoofRes = authSession.verifySameOriginRequest(spoofedHostReq);
      assert.ok(spoofRes, 'Spoofed x-forwarded-host must not bypass same-origin check');
      assert.equal(spoofRes.status, 403);
    } finally {
      if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
      if (prevProxy !== undefined) process.env.TRUSTED_PROXY_HEADER = prevProxy;
    }
  });
});
