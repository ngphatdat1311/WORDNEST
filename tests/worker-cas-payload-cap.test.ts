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
  createSessionToken,
  mapUserRow,
  ProgressPayloadError,
  resetInMemorySecurityCaches,
  summarizeProgressPayload,
} from '../cloudflare/d1-worker/src/helpers.ts';
import {
  MAX_PROGRESS_BYTES,
  PROVISIONAL_MAX_PROGRESS_BYTES,
  type D1Database,
  type D1PreparedStatement,
  type Env,
  type ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import { hashPasswordPbkdf2 } from '../src/lib/shared-auth-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const SCHEMA_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
  'utf8'
);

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
      return { format: 'module', shortCircuit: true, source: transpiled.outputText };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const progressRoute = (await import(
  '../src/app/api/auth/progress/route.ts'
)) as typeof import('../src/app/api/auth/progress/route.ts');
const authDb = (await import(
  '../src/lib/auth-db.server.ts'
)) as typeof import('../src/lib/auth-db.server.ts');

const TEST_WORKER_SECRET = 'test_worker_secret_cas_cap_987654';

function createTrackedSqliteD1(sqlite: DatabaseSync) {
  let progressRunCalls = 0;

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
      if (/\buser_progress\b/i.test(sql)) {
        progressRunCalls += 1;
      }
      const info = sqlite.prepare(sql).run(...(bindings as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
    async run() {
      return this._execSync();
    },
  });

  const db: D1Database = {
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

  return {
    db,
    getProgressRunCalls: () => progressRunCalls,
    resetProgressRunCalls: () => {
      progressRunCalls = 0;
    },
  };
}

async function setupHarness(extraEnv?: Partial<Env>) {
  resetInMemorySecurityCaches();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const tracked = createTrackedSqliteD1(sqlite);

  const env: Env = {
    DB: tracked.db,
    WORKER_SECRET: TEST_WORKER_SECRET,
    ...extraEnv,
  };
  const ctx: ExecutionContext = { waitUntil() {} };

  const now = new Date().toISOString();
  const passwordHash = await hashPasswordPbkdf2('Pass1234!', 10_000);
  sqlite
    .prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
       VALUES ('u_cas', 'cas_user', 'CAS User', 'learner', ?, 'cas@wordnest.vn', 'free', ?, ?)`
    )
    .run(passwordHash, now, now);
  const row = sqlite.prepare("SELECT * FROM users WHERE id = 'u_cas'").get() as Record<
    string,
    unknown
  >;
  const token = await createSessionToken(mapUserRow(row), 3600, env);

  return { sqlite, tracked, env, ctx, token };
}

test('MR-07 (D6): PUT /public/progress preserves backward compatibility by default (with structured soft warning) & rejects omitted expectedUpdatedAt under STRICT_PROGRESS_CAS', async () => {
  const { sqlite, env, ctx, token } = await setupHarness();
  const warnings: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map((a) => String(a)).join(' '));
  };

  try {
    // 1. Default mode (backward compatibility): omitting expectedUpdatedAt succeeds + logs structured soft warning
    const legacyRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payload: { words: [{ word: 'hello' }], streak: { count: 2 } } }),
      }),
      env,
      ctx
    );
    assert.equal(legacyRes.status, 200);
    assert.equal(legacyRes.headers.get('X-WordNest-CAS-Warning'), 'missing-expected-updated-at');
    const legacyJson = (await legacyRes.json()) as { ok: boolean; progress: { updatedAt: string } };
    assert.equal(legacyJson.ok, true);
    assert.ok(legacyJson.progress.updatedAt);

    const parsedWarn = warnings
      .map((w) => {
        try {
          return JSON.parse(w) as Record<string, unknown>;
        } catch {
          return null;
        }
      })
      .find((entry) => entry?.event === 'progress_cas_omitted');
    assert.ok(parsedWarn, 'Must emit structured JSON soft warning when expectedUpdatedAt is omitted');
    assert.equal(parsedWarn?.route, 'PUT /public/progress');
    assert.equal(parsedWarn?.strictMode, false);

    // 2. Strict mode (STRICT_PROGRESS_CAS = '1' and 'true'): omitting expectedUpdatedAt MUST return 400
    for (const flag of ['1', 'true']) {
      const strictEnv: Env = { ...env, STRICT_PROGRESS_CAS: flag };
      const strictRejectRes = await worker.fetch(
        new Request('https://worker.test/public/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ payload: { words: [{ word: 'blocked' }] } }),
        }),
        strictEnv,
        ctx
      );
      assert.equal(
        strictRejectRes.status,
        400,
        `STRICT_PROGRESS_CAS=${flag} must reject missing expectedUpdatedAt with HTTP 400`
      );
      const rejectJson = (await strictRejectRes.json()) as { code?: string };
      assert.equal(rejectJson.code, 'MISSING_EXPECTED_UPDATED_AT');
    }

    // 3. Strict mode WITH valid expectedUpdatedAt succeeds (200) and stale expectedUpdatedAt returns 409
    const strictEnv: Env = { ...env, STRICT_PROGRESS_CAS: '1' };
    const strictOkRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          payload: { words: [{ word: 'strict-ok' }] },
          expectedUpdatedAt: legacyJson.progress.updatedAt,
        }),
      }),
      strictEnv,
      ctx
    );
    assert.equal(strictOkRes.status, 200);
    assert.equal(strictOkRes.headers.get('X-WordNest-CAS-Warning'), null);

    const strictStaleRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          payload: { words: [{ word: 'stale' }] },
          expectedUpdatedAt: legacyJson.progress.updatedAt,
        }),
      }),
      strictEnv,
      ctx
    );
    assert.equal(strictStaleRes.status, 409);
  } finally {
    console.warn = origWarn;
    sqlite.close();
  }
});

test('MR-15: Provisional 900KB cap & typed ProgressPayloadError return HTTP 413 PAYLOAD_TOO_LARGE BEFORE touching DB', async () => {
  assert.equal(PROVISIONAL_MAX_PROGRESS_BYTES, 900 * 1024);
  assert.equal(MAX_PROGRESS_BYTES, 900 * 1024);

  // Direct unit check on ProgressPayloadError (typed code & status, zero string matching on '5MB')
  assert.throws(
    () => summarizeProgressPayload(['not-an-object']),
    (err: unknown) =>
      err instanceof ProgressPayloadError && err.code === 'INVALID_PAYLOAD' && err.status === 400
  );
  const bigStr = 'a'.repeat(901 * 1024);
  assert.throws(
    () => summarizeProgressPayload({ blob: bigStr }),
    (err: unknown) =>
      err instanceof ProgressPayloadError &&
      err.code === 'PAYLOAD_TOO_LARGE' &&
      err.status === 413 &&
      err.maxBytes === 900 * 1024 &&
      (err.payloadBytes ?? 0) > 900 * 1024
  );

  const { sqlite, tracked, env, ctx, token } = await setupHarness();
  try {
    // 1. Payload just under 900 KB succeeds (200)
    const okPayload = { blob: 'x'.repeat(850 * 1024) };
    const okRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payload: okPayload, expectedUpdatedAt: null }),
      }),
      env,
      ctx
    );
    assert.equal(okRes.status, 200);
    assert.equal(tracked.getProgressRunCalls(), 1);

    // 2. Payload > 900 KB (905 KB) -> HTTP 413 PAYLOAD_TOO_LARGE with ZERO DB user_progress writes!
    tracked.resetProgressRunCalls();
    const overPayload = { blob: 'y'.repeat(905 * 1024) };
    const overRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payload: overPayload, expectedUpdatedAt: null }),
      }),
      env,
      ctx
    );
    assert.equal(overRes.status, 413);
    const overJson = (await overRes.json()) as {
      code?: string;
      maxBytes?: number;
      payloadBytes?: number;
    };
    assert.equal(overJson.code, 'PAYLOAD_TOO_LARGE');
    assert.equal(overJson.maxBytes, 900 * 1024);
    assert.equal(
      tracked.getProgressRunCalls(),
      0,
      'Oversized payload MUST return 413 BEFORE calling env.DB.prepare().run() on user_progress'
    );

    // 3. Invalid non-object payload -> typed 400 INVALID_PAYLOAD
    const invalidRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payload: [1, 2, 3], expectedUpdatedAt: null }),
      }),
      env,
      ctx
    );
    assert.equal(invalidRes.status, 400);
    assert.equal(((await invalidRes.json()) as { code?: string }).code, 'INVALID_PAYLOAD');
    assert.equal(tracked.getProgressRunCalls(), 0);

    // 4. Configurable env.MAX_PROGRESS_BYTES override (e.g. 64 KB)
    const smallCapEnv: Env = { ...env, MAX_PROGRESS_BYTES: String(64 * 1024) };
    const smallOverRes = await worker.fetch(
      new Request('https://worker.test/public/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payload: { blob: 'z'.repeat(70 * 1024) }, expectedUpdatedAt: null }),
      }),
      smallCapEnv,
      ctx
    );
    assert.equal(smallOverRes.status, 413);
    assert.equal(((await smallOverRes.json()) as { maxBytes?: number }).maxBytes, 64 * 1024);
    assert.equal(tracked.getProgressRunCalls(), 0);
  } finally {
    sqlite.close();
  }
});

test('MR-06: /api/* 500 handler logs only error class name and NEVER leaks raw err.message or secrets', async () => {
  const secretLeak = 'SENSITIVE_D1_TOKEN_DO_NOT_LEAK_XYZ999';
  const brokenDb: D1Database = {
    prepare() {
      throw new TypeError(`SQLITE_IOERR with leaked token ${secretLeak}`);
    },
    async batch() {
      throw new TypeError(`SQLITE_IOERR batch ${secretLeak}`);
    },
  };
  const env: Env = { DB: brokenDb, WORKER_SECRET: TEST_WORKER_SECRET };
  const ctx: ExecutionContext = { waitUntil() {} };

  const loggedErrors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    loggedErrors.push(args.map((a) => String(a)).join(' '));
  };

  try {
    const res = await worker.fetch(
      new Request('https://worker.test/api/users', {
        method: 'GET',
        headers: { 'X-WordNest-Worker-Secret': TEST_WORKER_SECRET },
      }),
      env,
      ctx
    );
    assert.equal(res.status, 500);
    const bodyText = await res.text();
    assert.equal(bodyText.includes(secretLeak), false, 'HTTP 500 response MUST NOT leak raw err.message');
    assert.equal(bodyText.includes('SQLITE_IOERR'), false);
    assert.deepEqual(JSON.parse(bodyText), { error: 'Internal D1 Worker error' });

    // Console log must record error name (`TypeError`), NOT the secret message
    assert.ok(loggedErrors.some((line) => line.includes('TypeError')));
    assert.equal(
      loggedErrors.some((line) => line.includes(secretLeak)),
      false,
      'Internal log must log err.name, not raw secret message'
    );
  } finally {
    console.error = origError;
  }
});

test('MR-15 / PR-MED-3: PUT /api/auth/progress enforces resolveMaxProgressBytes() + 64KB envelope and returns typed 413 PAYLOAD_TOO_LARGE without substring matching', async () => {
  const routeSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'app', 'api', 'auth', 'progress', 'route.ts'),
    'utf8'
  );
  assert.equal(
    routeSrc.includes("msg.includes('vượt quá giới hạn')"),
    false,
    'Route MUST NOT map 413 errors via Vietnamese substring matching'
  );
  assert.equal(
    routeSrc.includes("msg.includes('không hợp lệ')"),
    false,
    'Route MUST NOT map validation errors via Vietnamese substring matching'
  );
  assert.match(routeSrc, /instanceof ProgressPayloadTooLargeError/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-progress-413-'));
  const dbPath = path.join(tmpDir, 'auth-db.json');
  const envKeys = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_AUTH_DB_PATH',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_MAX_PROGRESS_BYTES',
  ] as const;
  const saved: Record<string, string | undefined> = {};
  for (const k of envKeys) saved[k] = process.env[k];

  try {
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_AUTH_DB_PATH = dbPath;
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
    delete process.env.WORDNEST_MAX_PROGRESS_BYTES;
    authDb.invalidateLocalAuthDbCache();

    const created = await authDb.dbCreateUser({
      username: 'progress_cap_user',
      displayName: 'Cap User',
      password: 'TestPassword123!',
      role: 'learner',
      actor: 'test_seed',
    });
    const user = await authDb.dbFindUserById(created.id);
    assert.ok(user);
    const token = authDb.createSessionToken(user);
    const cookie = `${authDb.SESSION_COOKIE_NAME}=${token}`;

    // 1. Default provisional 900KB cap: 910KB payload (fits inside 900KB + 64KB envelope) -> typed 413 from ProgressPayloadTooLargeError
    const overPayloadRes = await progressRoute.PUT(
      new NextRequest('http://127.0.0.1:3000/api/auth/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({
          payload: { words: [], note: 'a'.repeat(910 * 1024) },
          expectedUpdatedAt: null,
        }),
      })
    );
    assert.equal(overPayloadRes.status, 413);
    const overPayloadJson = (await overPayloadRes.json()) as {
      code?: string;
      maxBytes?: number;
      payloadBytes?: number;
      error?: string;
    };
    assert.equal(overPayloadJson.code, 'PAYLOAD_TOO_LARGE');
    assert.equal(overPayloadJson.maxBytes, 900 * 1024);
    assert.ok(
      typeof overPayloadJson.payloadBytes === 'number' && overPayloadJson.payloadBytes > 900 * 1024
    );

    // 2. Raw request body exceeding 900KB + 64KB envelope (1000KB) -> typed 413 before JSON parse
    const overEnvelopeRes = await progressRoute.PUT(
      new NextRequest('http://127.0.0.1:3000/api/auth/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({
          payload: { words: [], note: 'b'.repeat(1000 * 1024) },
          expectedUpdatedAt: null,
        }),
      })
    );
    assert.equal(overEnvelopeRes.status, 413);
    const overEnvelopeJson = (await overEnvelopeRes.json()) as {
      code?: string;
      maxBytes?: number;
      payloadBytes?: number;
    };
    assert.equal(overEnvelopeJson.code, 'PAYLOAD_TOO_LARGE');
    assert.equal(overEnvelopeJson.maxBytes, 900 * 1024);
    assert.ok(
      typeof overEnvelopeJson.payloadBytes === 'number' &&
        overEnvelopeJson.payloadBytes > 900 * 1024 + 64 * 1024
    );

    // 3. Configurable WORDNEST_MAX_PROGRESS_BYTES override (16KB) -> dynamically updates both cap and forwarded maxBytes
    process.env.WORDNEST_MAX_PROGRESS_BYTES = String(16 * 1024);
    const smallCapOverRes = await progressRoute.PUT(
      new NextRequest('http://127.0.0.1:3000/api/auth/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({
          payload: { words: [], note: 'c'.repeat(20 * 1024) },
          expectedUpdatedAt: null,
        }),
      })
    );
    assert.equal(smallCapOverRes.status, 413);
    const smallCapJson = (await smallCapOverRes.json()) as {
      code?: string;
      maxBytes?: number;
      payloadBytes?: number;
    };
    assert.equal(smallCapJson.code, 'PAYLOAD_TOO_LARGE');
    assert.equal(smallCapJson.maxBytes, 16 * 1024);
    assert.ok(
      typeof smallCapJson.payloadBytes === 'number' && smallCapJson.payloadBytes > 16 * 1024
    );

    // 4. Valid small payload under 16KB succeeds cleanly
    const okRes = await progressRoute.PUT(
      new NextRequest('http://127.0.0.1:3000/api/auth/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({
          payload: { words: [], note: 'ok' },
          expectedUpdatedAt: null,
        }),
      })
    );
    assert.equal(okRes.status, 200);
  } finally {
    for (const k of envKeys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    authDb.invalidateLocalAuthDbCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
