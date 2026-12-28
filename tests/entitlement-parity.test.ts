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
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/helpers.ts';
import {
  GEMINI_PROXY_MAX_PER_MIN_ADMIN,
  GEMINI_PROXY_MAX_PER_MIN_LEARNER,
  GEMINI_PROXY_RATE_WINDOW_MS,
  GEMINI_TTS_MODEL_NAME,
  WORKER_GEMINI_PROXY_LIMITS,
  type D1Database,
  type D1PreparedStatement,
  type Env,
  type ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import {
  canAccessExam,
  FREE_SAMPLE_EXAM_IDS,
  PLAN_ENTITLEMENTS,
} from '../src/lib/plan-entitlements.ts';
import { hashPasswordPbkdf2, MAX_ACTIVE_DEVICES_PER_USER } from '../src/lib/shared-auth-core.ts';
import {
  GEMINI_PROXY_MAX_PER_MIN_ADMIN as CORE_MAX_PER_MIN_ADMIN,
  GEMINI_PROXY_MAX_PER_MIN_LEARNER as CORE_MAX_PER_MIN_LEARNER,
  GEMINI_PROXY_RATE_WINDOW_MS as CORE_RATE_WINDOW_MS,
  getMaxActiveDevicesForTier,
  resolveQuotaPeriodKeyForTier,
  SHARED_TIER_LIMITS,
} from '../src/lib/shared-entitlements-core.ts';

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
const devicesRoute = (await import(
  '../src/app/api/auth/devices/route.ts'
)) as typeof import('../src/app/api/auth/devices/route.ts');
const profileRoute = (await import(
  '../src/app/api/auth/profile/route.ts'
)) as typeof import('../src/app/api/auth/profile/route.ts');
const authDb = (await import(
  '../src/lib/auth-db.server.ts'
)) as typeof import('../src/lib/auth-db.server.ts');
const aiQuotaGuard = (await import(
  '../src/lib/ai-quota-guard.server.ts'
)) as typeof import('../src/lib/ai-quota-guard.server.ts');
const geminiKeyPool = (await import(
  '../src/lib/gemini-key-pool.server.ts'
)) as typeof import('../src/lib/gemini-key-pool.server.ts');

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

test('MR-25 (D4) & MR-26: Shared entitlements SSOT is pure TS (zero node:*), preserves exact commercial quotas, rate limits & MAX_ACTIVE_DEVICES_PER_USER=2', () => {
  const coreSrc = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'shared-entitlements-core.ts'), 'utf8');
  assert.equal(/from\s+['"]node:/.test(coreSrc), false, 'shared-entitlements-core.ts MUST NOT import node:*');

  // Backward compatibility constant preserved in shared-auth-core.ts
  assert.equal(MAX_ACTIVE_DEVICES_PER_USER, 2);

  // Exact commercial quotas preserved across SSOT, Next.js PLAN_ENTITLEMENTS & Worker WORKER_GEMINI_PROXY_LIMITS
  const expected = {
    free: { textLimit: 3, ttsLimit: 3, period: 'day', periodVi: 'ngày', devices: 2 },
    self_study: { textLimit: 3, ttsLimit: 3, period: 'day', periodVi: 'ngày', devices: 3 },
    pro: { textLimit: 600, ttsLimit: 200, period: 'month', periodVi: 'tháng', devices: 3 },
    club: { textLimit: 600, ttsLimit: 200, period: 'month', periodVi: 'tháng', devices: 3 },
    admin: { textLimit: 99999, ttsLimit: 99999, period: 'month', periodVi: 'tháng', devices: 5 },
  } as const;

  for (const tier of ['free', 'self_study', 'pro', 'club', 'admin'] as const) {
    const exp = expected[tier];
    assert.equal(SHARED_TIER_LIMITS[tier].textLimit, exp.textLimit);
    assert.equal(SHARED_TIER_LIMITS[tier].ttsLimit, exp.ttsLimit);
    assert.equal(SHARED_TIER_LIMITS[tier].period, exp.period);
    assert.equal(SHARED_TIER_LIMITS[tier].maxActiveDevices, exp.devices);
    assert.equal(getMaxActiveDevicesForTier(tier), exp.devices);

    assert.equal(PLAN_ENTITLEMENTS[tier].tutorQuotaLimit, exp.textLimit);
    assert.equal(PLAN_ENTITLEMENTS[tier].aoedeQuotaLimit, exp.ttsLimit);
    assert.equal(PLAN_ENTITLEMENTS[tier].tutorQuotaPeriod, exp.periodVi);
    assert.equal(PLAN_ENTITLEMENTS[tier].maxActiveDevices, exp.devices);

    if (tier !== 'admin') {
      assert.equal(WORKER_GEMINI_PROXY_LIMITS[tier].textLimit, exp.textLimit);
      assert.equal(WORKER_GEMINI_PROXY_LIMITS[tier].ttsLimit, exp.ttsLimit);
      assert.equal(WORKER_GEMINI_PROXY_LIMITS[tier].period, exp.period);
    }
  }

  // Per-minute rate limits preserved identically
  assert.equal(CORE_MAX_PER_MIN_LEARNER, 30);
  assert.equal(CORE_MAX_PER_MIN_ADMIN, 120);
  assert.equal(CORE_RATE_WINDOW_MS, 60_000);
  assert.equal(GEMINI_PROXY_MAX_PER_MIN_LEARNER, 30);
  assert.equal(GEMINI_PROXY_MAX_PER_MIN_ADMIN, 120);
  assert.equal(GEMINI_PROXY_RATE_WINDOW_MS, 60_000);

  // D3/C-3: Free operational sample set is strictly the two TOEIC 450 T1 papers (no ielts-ai-b1)
  assert.deepEqual(
    Array.from(FREE_SAMPLE_EXAM_IDS).sort(),
    ['toeic-ai-450-t1-lc', 'toeic-ai-450-t1-rc']
  );
  assert.equal(FREE_SAMPLE_EXAM_IDS.has('ielts-ai-b1'), false);
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-lc').allowed, true);
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-rc').allowed, true);
  const ieltsFreeAccess = canAccessExam('free', 'ielts-ai-b1');
  assert.equal(ieltsFreeAccess.allowed, false);
  assert.equal(ieltsFreeAccess.requiredTier, 'self_study');
});

test('MR-25: Worker /public/ai/gemini uses unified quota_counters (no proxy: prefix) & deducts ONLY on successful upstream (retries/failures deduct 0)', async () => {
  resetInMemorySecurityCaches();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);

  const env: Env = {
    DB: db,
    WORKER_SECRET: 'test_worker_secret_ai_parity_12345',
  };
  const ctx: ExecutionContext = { waitUntil() {} };
  const now = new Date().toISOString();
  const passwordHash = await hashPasswordPbkdf2('Pass1234!', 10_000);

  sqlite
    .prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
       VALUES ('u_free_ai', 'free_ai', 'Free AI', 'learner', ?, 'free_ai@wordnest.vn', 'free', ?, ?)`
    )
    .run(passwordHash, now, now);

  // Seed 2 API keys in D1 ai_keys pool so key rotation retry can be verified
  sqlite
    .prepare(
      `INSERT INTO ai_keys (id, label, api_key, enabled, created_at, updated_at)
       VALUES ('key_1', 'Key 1', 'AIzaSyKeyOneMockValue1234567890', 1, ?, ?),
              ('key_2', 'Key 2', 'AIzaSyKeyTwoMockValue1234567890', 1, ?, ?)`
    )
    .run(now, now, now, now);

  const userRow = sqlite.prepare("SELECT * FROM users WHERE id = 'u_free_ai'").get() as Record<
    string,
    unknown
  >;
  const token = await createSessionToken(mapUserRow(userRow), 3600, env);
  const originalFetch = globalThis.fetch;

  const makeAiReq = (model: string) =>
    new Request('https://worker.test/public/ai/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ model, payload: { contents: [{ parts: [{ text: 'hello' }] }] } }),
    });

  try {
    // 1. All upstream keys fail with 503 -> MUST deduct 0 quota!
    let upstreamAttempts = 0;
    globalThis.fetch = (async () => {
      upstreamAttempts += 1;
      return new Response(JSON.stringify({ error: 'overloaded' }), { status: 503 });
    }) as typeof fetch;

    const failRes = await worker.fetch(makeAiReq('gemini-3.5-flash-lite'), env, ctx);
    assert.equal(failRes.status, 503);
    assert.equal(upstreamAttempts, 2, 'Should rotate across both pool keys on 503');

    const rowsAfterFail = sqlite.prepare('SELECT * FROM quota_counters').all();
    assert.equal(rowsAfterFail.length, 0, 'Failed upstream calls MUST NOT deduct user quota');

    // 2. Key 1 returns 429, rotates to Key 2 which returns 200 -> MUST deduct strictly 1 (NOT 2!)
    resetInMemorySecurityCaches();
    let rotationAttempt = 0;
    globalThis.fetch = (async () => {
      rotationAttempt += 1;
      if (rotationAttempt === 1) {
        return new Response(JSON.stringify({ error: 'rate_limit' }), { status: 429 });
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const rotateOk = await worker.fetch(makeAiReq('gemini-3.5-flash-lite'), env, ctx);
    assert.equal(rotateOk.status, 200);
    assert.equal(rotationAttempt, 2);

    const unifiedPeriodKey = resolveQuotaPeriodKeyForTier('free');
    const textRow1 = sqlite
      .prepare(
        "SELECT period_key, metric, used_count FROM quota_counters WHERE user_id = 'u_free_ai' AND metric = 'tutor_turns'"
      )
      .get() as { period_key: string; metric: string; used_count: number } | undefined;
    assert.equal(textRow1?.period_key, unifiedPeriodKey, 'period_key must be unified dayKey (no proxy: prefix)');
    assert.equal(textRow1?.period_key.startsWith('proxy:'), false);
    assert.equal(textRow1?.used_count, 1, 'Key-rotation retry + 1 success must deduct strictly 1');

    // 3. Complete remaining 2 text turns (total 3/day) -> 4th text turn blocked with 429 BEFORE upstream fetch!
    let postSuccessCalls = 0;
    globalThis.fetch = (async () => {
      postSuccessCalls += 1;
      return new Response(JSON.stringify({ candidates: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    assert.equal((await worker.fetch(makeAiReq('gemini-3.5-flash-lite'), env, ctx)).status, 200);
    assert.equal((await worker.fetch(makeAiReq('gemini-3.5-flash-lite'), env, ctx)).status, 200);
    assert.equal(postSuccessCalls, 2);

    const blocked4thText = await worker.fetch(makeAiReq('gemini-3.5-flash-lite'), env, ctx);
    assert.equal(blocked4thText.status, 429, '4th free text turn must be blocked (3/day SSOT limit)');
    assert.equal(postSuccessCalls, 2, 'Blocked 4th text turn must NOT call upstream Gemini');

    // 4. Aoede TTS tracked separately (`aoede_turns`) on unified `dayKey` -> still allowed (3/day)!
    const tts1 = await worker.fetch(makeAiReq(GEMINI_TTS_MODEL_NAME), env, ctx);
    assert.equal(tts1.status, 200);
    const ttsRow = sqlite
      .prepare(
        "SELECT period_key, used_count FROM quota_counters WHERE user_id = 'u_free_ai' AND metric = 'aoede_turns'"
      )
      .get() as { period_key: string; used_count: number } | undefined;
    assert.equal(ttsRow?.period_key, unifiedPeriodKey);
    assert.equal(ttsRow?.used_count, 1);

    // Confirm ZERO `proxy:` rows exist in quota_counters
    const proxyRows = sqlite
      .prepare("SELECT * FROM quota_counters WHERE period_key LIKE 'proxy:%'")
      .all();
    assert.equal(proxyRows.length, 0, 'ZERO legacy proxy: period_key rows allowed');
  } finally {
    globalThis.fetch = originalFetch;
    sqlite.close();
  }
});

test('MR-26 + C2: Tier-aware device limits enforced in Worker (/public/auth/login, /public/devices) AND Next.js (/api/auth/devices, /api/auth/profile)', async () => {
  // --- Part A: Cloudflare Worker tier-aware device limits ---
  resetInMemorySecurityCaches();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);

  const workerEnv: Env = { DB: db, WORKER_SECRET: 'test_worker_secret_devices_999' };
  const ctx: ExecutionContext = { waitUntil() {} };

  try {
    const now = new Date().toISOString();
    const futureExp = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const passHash = await hashPasswordPbkdf2('DevicePass123!', 10_000);

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, plan_expires_at, created_at, updated_at)
         VALUES ('u_dev_free', 'devfree', 'Dev Free', 'learner', ?, 'devfree@wordnest.vn', 'free', NULL, ?, ?),
                ('u_dev_pro',  'devpro',  'Dev Pro',  'learner', ?, 'devpro@wordnest.vn',  'pro',  ?,    ?, ?)`
      )
      .run(passHash, now, now, passHash, futureExp, now, now);

    const loginWorker = async (username: string, deviceId: string) => {
      const res = await worker.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password: 'DevicePass123!', deviceId }),
        }),
        workerEnv,
        ctx
      );
      assert.equal(res.status, 200);
      return (await res.json()) as { sessionToken: string };
    };

    // Free user: max 2 devices -> 3rd login evicts device 1
    const free1 = await loginWorker('devfree', 'f_dev_1');
    await loginWorker('devfree', 'f_dev_2');
    const free3 = await loginWorker('devfree', 'f_dev_3');

    const freeDevListRes = await worker.fetch(
      new Request('https://worker.test/public/devices', {
        headers: { Authorization: `Bearer ${free3.sessionToken}` },
      }),
      workerEnv,
      ctx
    );
    const freeDevList = (await freeDevListRes.json()) as {
      maxDevices: number;
      devices: Array<{ id: string }>;
    };
    assert.equal(freeDevList.maxDevices, 2);
    assert.equal(freeDevList.devices.length, 2);

    const free1Me = await worker.fetch(
      new Request('https://worker.test/public/auth/me', {
        headers: { Authorization: `Bearer ${free1.sessionToken}` },
      }),
      workerEnv,
      ctx
    );
    assert.equal(free1Me.status, 401, 'Free user 1st device must be evicted on 3rd login');

    // Pro user: max 3 devices -> 3 logins ALL stay active; 4th login evicts device 1
    const pro1 = await loginWorker('devpro', 'p_dev_1');
    await loginWorker('devpro', 'p_dev_2');
    const pro3 = await loginWorker('devpro', 'p_dev_3');

    const pro1MeAfter3 = await worker.fetch(
      new Request('https://worker.test/public/auth/me', {
        headers: { Authorization: `Bearer ${pro1.sessionToken}` },
      }),
      workerEnv,
      ctx
    );
    assert.equal(pro1MeAfter3.status, 200, 'Pro user MUST allow 3 concurrent active devices');

    const proDevListRes = await worker.fetch(
      new Request('https://worker.test/public/devices', {
        headers: { Authorization: `Bearer ${pro3.sessionToken}` },
      }),
      workerEnv,
      ctx
    );
    const proDevList = (await proDevListRes.json()) as {
      maxDevices: number;
      devices: Array<{ id: string }>;
    };
    assert.equal(proDevList.maxDevices, 3);
    assert.equal(proDevList.devices.length, 3);

    await loginWorker('devpro', 'p_dev_4');
    const pro1MeAfter4 = await worker.fetch(
      new Request('https://worker.test/public/auth/me', {
        headers: { Authorization: `Bearer ${pro1.sessionToken}` },
      }),
      workerEnv,
      ctx
    );
    assert.equal(pro1MeAfter4.status, 401, 'Pro user 1st device must be evicted on 4th login');
  } finally {
    sqlite.close();
  }

  // --- Part B: Next.js GET /api/auth/devices & GET /api/auth/profile (C2) ---
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-ent-parity-'));
  const dbPath = path.join(tmpDir, 'auth.json');
  const envKeys = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_AUTH_DB_PATH',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
  ] as const;
  const savedEnv: Record<string, string | undefined> = {};
  for (const k of envKeys) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = dbPath;

  try {
    const futureExp = new Date(Date.now() + 60 * 86_400_000).toISOString();
    const cases: Array<{
      username: string;
      role: 'admin' | 'learner';
      planTier: 'free' | 'self_study' | 'pro' | 'club';
      expectedMaxDevices: number;
    }> = [
      { username: 'nx_free', role: 'learner', planTier: 'free', expectedMaxDevices: 2 },
      { username: 'nx_self', role: 'learner', planTier: 'self_study', expectedMaxDevices: 3 },
      { username: 'nx_pro', role: 'learner', planTier: 'pro', expectedMaxDevices: 3 },
      { username: 'nx_club', role: 'learner', planTier: 'club', expectedMaxDevices: 3 },
      { username: 'nx_admin', role: 'admin', planTier: 'free', expectedMaxDevices: 5 },
    ];

    for (const tc of cases) {
      const created = await authDb.dbCreateUser({
        username: tc.username,
        displayName: tc.username,
        password: 'TestPassword123!',
        role: tc.role,
        actor: 'test_seed',
      });
      if (tc.planTier !== 'free') {
        await authDb.dbUpdateUser({
          userId: created.id,
          actor: 'test_seed',
          actorId: 'test_seed',
          planTier: tc.planTier,
          planExpiresAt: futureExp,
        });
      }
      const freshUser = await authDb.dbFindUserById(created.id);
      assert.ok(freshUser);
      const token = authDb.createSessionToken(freshUser);
      const cookie = `${authDb.SESSION_COOKIE_NAME}=${token}`;

      const devRes = await devicesRoute.GET(
        new NextRequest('http://127.0.0.1:3000/api/auth/devices', {
          method: 'GET',
          headers: { cookie },
        })
      );
      assert.equal(devRes.status, 200);
      const devJson = (await devRes.json()) as { maxDevices: number };
      assert.equal(
        devJson.maxDevices,
        tc.expectedMaxDevices,
        `GET /api/auth/devices maxDevices mismatch for ${tc.role}/${tc.planTier}`
      );

      const profRes = await profileRoute.GET(
        new NextRequest('http://127.0.0.1:3000/api/auth/profile', {
          method: 'GET',
          headers: { cookie },
        })
      );
      assert.equal(profRes.status, 200);
      const profJson = (await profRes.json()) as { maxDevices: number };
      assert.equal(
        profJson.maxDevices,
        tc.expectedMaxDevices,
        `GET /api/auth/profile (C2) maxDevices mismatch for ${tc.role}/${tc.planTier}`
      );
    }
  } finally {
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('R2-CRIT-1 / CB-CRIT-1 E2E: Single authoritative Cloud Gateway quota (3 Free turns, multi-clause Aoede dedupe, concurrent turnId, util/youtube/sw_grades isolation, upstream failures & key rotation)', async () => {
  resetInMemorySecurityCaches();
  aiQuotaGuard.resetAoedeTurnDedupeForTests();

  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const db = createSqliteD1(sqlite);
  const env: Env = {
    DB: db,
    WORKER_SECRET: 'test_worker_secret_e2e_r2_crit_1_999',
  };
  const ctx: ExecutionContext = { waitUntil() {} };

  const CLOUD_URL = 'https://cloud.wordnest.test';
  const now = new Date().toISOString();
  const futureExp = new Date(Date.now() + 30 * 86400_000).toISOString();
  const passwordHash = await hashPasswordPbkdf2('Pass1234!', 10_000);

  sqlite
    .prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, plan_expires_at, created_at, updated_at)
       VALUES ('u_e2e_free', 'e2e_free', 'E2E Free', 'learner', ?, 'e2e_free@wordnest.vn', 'free', NULL, ?, ?),
              ('u_e2e_pro', 'e2e_pro', 'E2E Pro', 'learner', ?, 'e2e_pro@wordnest.vn', 'pro', ?, ?, ?),
              ('u_e2e_admin', 'e2e_admin', 'E2E Admin', 'admin', ?, 'e2e_admin@wordnest.vn', 'free', NULL, ?, ?)`
    )
    .run(passwordHash, now, now, passwordHash, futureExp, now, now, passwordHash, now, now);

  sqlite
    .prepare(
      `INSERT INTO ai_keys (id, label, api_key, enabled, created_at, updated_at)
       VALUES ('k_e2e_1', 'K1', 'AIzaSyE2EKeyOneMockValue1234567890', 1, ?, ?),
              ('k_e2e_2', 'K2', 'AIzaSyE2EKeyTwoMockValue1234567890', 1, ?, ?)`
    )
    .run(now, now, now, now);

  const getUserAndToken = async (id: string) => {
    const row = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
    const mapped = mapUserRow(row);
    const token = await createSessionToken(mapped, 3600, env);
    const publicUser = {
      id: mapped.id,
      username: mapped.username,
      displayName: mapped.displayName,
      role: mapped.role,
      disabled: false,
      mustChangePassword: false,
      totpEnabled: false,
      totpRecoveryCount: 0,
      email: mapped.email,
      emailVerified: true,
      googleSub: null,
      planTier: mapped.planTier,
      planExpiresAt: mapped.planExpiresAt,
      clubName: mapped.clubName,
      createdAt: mapped.createdAt,
      updatedAt: mapped.updatedAt,
      lastLoginAt: mapped.lastLoginAt,
    };
    return { user: publicUser, token };
  };

  const freeAcc = await getUserAndToken('u_e2e_free');
  const proAcc = await getUserAndToken('u_e2e_pro');
  const adminAcc = await getUserAndToken('u_e2e_admin');

  const envKeys = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_AUTH_DB_PATH',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
  ] as const;
  const savedEnv: Record<string, string | undefined> = {};
  for (const k of envKeys) savedEnv[k] = process.env[k];

  const originalFetch = globalThis.fetch;
  let postCommercialQuotaCalls = 0;
  let upstreamMode: 'ok' | 'fail_503' | 'fail_429' | 'network_throw' | 'rotate_once_429' = 'ok';
  let upstreamCallSeq = 0;

  try {
    delete process.env.WORDNEST_AUTH_MODE;
    delete process.env.WORDNEST_AUTH_DB_PATH;
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    process.env.WORDNEST_CLOUD_URL = CLOUD_URL;
    assert.equal(authDb.isCloudGatewayMode(), true, 'Harness must run in Cloud Gateway mode');

    // Intercept fetch: route Worker URLs directly to worker.fetch(), and Gemini API URLs to mock upstream
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (urlStr.startsWith(CLOUD_URL)) {
        const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
        if (method === 'POST' && new URL(urlStr).pathname === '/public/commercial/quota') {
          postCommercialQuotaCalls += 1;
        }
        const req = input instanceof Request ? input : new Request(urlStr, init);
        return worker.fetch(req, env, ctx);
      }
      if (urlStr.startsWith('https://generativelanguage.googleapis.com/')) {
        upstreamCallSeq += 1;
        if (upstreamMode === 'network_throw') {
          throw new Error('ECONNRESET simulated');
        }
        if (upstreamMode === 'fail_503') {
          return new Response(JSON.stringify({ error: 'service unavailable' }), { status: 503 });
        }
        if (upstreamMode === 'fail_429') {
          return new Response(JSON.stringify({ error: 'rate limit' }), { status: 429 });
        }
        if (upstreamMode === 'rotate_once_429' && upstreamCallSeq === 1) {
          return new Response(JSON.stringify({ error: 'key 1 rate limited' }), { status: 429 });
        }
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected external fetch URL in test: ${urlStr}`);
    }) as typeof fetch;

    const { dayKey, monthKey } = aiQuotaGuard.getQuotaPeriodKeys();
    const readQuota = (userId: string, periodKey: string, metric: string): number => {
      const row = sqlite
        .prepare('SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?')
        .get(userId, periodKey, metric) as { used_count?: number } | undefined;
      return Number(row?.used_count || 0);
    };

    // 1. Utility (`lookup`/`translate`) calls MUST NOT consume `tutor_turns`
    authDb.setRequestBearerToken(freeAcc.token);
    for (let i = 0; i < 4; i++) {
      const pre = await aiQuotaGuard.checkAndConsumeGeneralAiQuota(freeAcc.user);
      assert.equal(pre.allowed, true);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: 'gemini-3.5-flash-lite',
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'util',
        body: { contents: [{ parts: [{ text: `lookup-${i}` }] }] },
      });
      assert.equal(res.status, 200);
    }
    assert.equal(readQuota('u_e2e_free', `util:${dayKey}`, 'tutor_turns'), 4, 'util scope should count 4');
    assert.equal(readQuota('u_e2e_free', dayKey, 'tutor_turns'), 0, 'util calls MUST NOT consume tutor_turns');

    // 2. YouTube calls use `youtube` quota (`ytai:<dayKey>`, Free = 2/day) and MUST NOT consume `tutor_turns`
    for (let i = 0; i < 2; i++) {
      const pre = await aiQuotaGuard.checkAndConsumeYoutubeAiQuota(freeAcc.user);
      assert.equal(pre.allowed, true);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: 'gemini-3.5-flash-lite',
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'youtube',
        body: { contents: [{ parts: [{ text: `yt-${i}` }] }] },
      });
      assert.equal(res.status, 200);
    }
    assert.equal(readQuota('u_e2e_free', `ytai:${dayKey}`, 'tutor_turns'), 2);
    assert.equal(readQuota('u_e2e_free', dayKey, 'tutor_turns'), 0, 'youtube calls MUST NOT consume tutor_turns');
    const ytPre3 = await aiQuotaGuard.checkAndConsumeYoutubeAiQuota(freeAcc.user);
    assert.equal(ytPre3.allowed, false, '3rd Free YouTube call must fail precheck');
    const ytWorker3 = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: freeAcc.token,
      quotaScope: 'youtube',
      body: { contents: [{ parts: [{ text: 'yt-blocked' }] }] },
    });
    assert.equal(ytWorker3.status, 429, '3rd Free YouTube call must fail at Worker too');

    // 3. Failed upstream requests (503, 429, network throw) MUST deduct 0 tutor_turns!
    for (const failMode of ['fail_503', 'fail_429', 'network_throw'] as const) {
      resetInMemorySecurityCaches();
      upstreamMode = failMode;
      const pre = await aiQuotaGuard.checkAndConsumeTutorQuota(freeAcc.user);
      assert.equal(pre.allowed, true);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: 'gemini-3.5-flash-lite',
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'tutor_turns',
        body: { contents: [{ parts: [{ text: failMode }] }] },
      });
      assert.equal(res.ok, false);
    }
    assert.equal(readQuota('u_e2e_free', dayKey, 'tutor_turns'), 0, 'Failed upstream calls must deduct 0');

    // 4. Key-rotation retry (429 on key 1, 200 on key 2) deducts strictly 1; Free user gets ALL 3 tutor turns!
    resetInMemorySecurityCaches();
    upstreamMode = 'rotate_once_429';
    upstreamCallSeq = 0;
    const preT1 = await aiQuotaGuard.checkAndConsumeTutorQuota(freeAcc.user);
    assert.equal(preT1.allowed, true);
    const resT1 = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: freeAcc.token,
      quotaScope: 'tutor_turns',
      body: { contents: [{ parts: [{ text: 'tutor-1' }] }] },
    });
    assert.equal(resT1.status, 200);
    assert.equal(upstreamCallSeq, 2, 'Should rotate from key 1 (429) to key 2 (200)');
    assert.equal(readQuota('u_e2e_free', dayKey, 'tutor_turns'), 1, 'Turn 1 must deduct strictly 1 (no double deduction)');

    upstreamMode = 'ok';
    for (let turn = 2; turn <= 3; turn++) {
      const pre = await aiQuotaGuard.checkAndConsumeTutorQuota(freeAcc.user);
      assert.equal(pre.allowed, true, `Free user must be allowed turn ${turn}/3`);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: 'gemini-3.5-flash-lite',
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'tutor_turns',
        body: { contents: [{ parts: [{ text: `tutor-${turn}` }] }] },
      });
      assert.equal(res.status, 200);
      assert.equal(readQuota('u_e2e_free', dayKey, 'tutor_turns'), turn);
    }
    // 4th Free turn blocked at both Next.js precheck and Worker
    assert.equal((await aiQuotaGuard.checkAndConsumeTutorQuota(freeAcc.user)).allowed, false);
    const resT4 = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: freeAcc.token,
      quotaScope: 'tutor_turns',
      body: { contents: [{ parts: [{ text: 'tutor-4' }] }] },
    });
    assert.equal(resT4.status, 429);

    // 5. Multi-clause Aoede TTS (sequential + 5 concurrent requests sharing 1 turnId) deducts strictly 1 per turn!
    // Turn 1: 4 sequential clauses sharing turnId = 'aoede_turn_1' -> 1 aoede_turns
    for (let c = 1; c <= 4; c++) {
      const vp = await aiQuotaGuard.evaluateAndConsumeAoedePolicy(freeAcc.user, {
        turnId: 'aoede_turn_1',
      });
      assert.equal(vp.allowAoede, true);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: GEMINI_TTS_MODEL_NAME,
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'aoede_turns',
        turnId: 'aoede_turn_1',
        body: { contents: [{ parts: [{ text: `clause-${c}` }] }] },
      });
      assert.equal(res.status, 200);
    }
    assert.equal(readQuota('u_e2e_free', dayKey, 'aoede_turns'), 1, '4 clauses of turn 1 must deduct strictly 1');

    // Turn 2: 5 CONCURRENT duplicate turnId requests -> all 200, deducts strictly 1 (total becomes 2!)
    const concurrentAoede = await Promise.all(
      Array.from({ length: 5 }, async (_, idx) => {
        const vp = await aiQuotaGuard.evaluateAndConsumeAoedePolicy(freeAcc.user, {
          turnId: 'aoede_turn_2_conc',
        });
        assert.equal(vp.allowAoede, true);
        return geminiKeyPool.fetchGeminiApi({
          model: GEMINI_TTS_MODEL_NAME,
          apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
          bearerToken: freeAcc.token,
          quotaScope: 'aoede_turns',
          turnId: 'aoede_turn_2_conc',
          body: { contents: [{ parts: [{ text: `conc-${idx}` }] }] },
        });
      })
    );
    assert.ok(concurrentAoede.every((r) => r.status === 200));
    assert.equal(readQuota('u_e2e_free', dayKey, 'aoede_turns'), 2, '5 concurrent duplicate turnId calls must deduct strictly 1');

    // Turn 3 (final Free Aoede turn of day): 3 clauses must ALL succeed even though clause 1 brings used -> 3/3!
    for (let c = 1; c <= 3; c++) {
      const vp = await aiQuotaGuard.evaluateAndConsumeAoedePolicy(freeAcc.user, {
        turnId: 'aoede_turn_3_final',
      });
      assert.equal(vp.allowAoede, true, `Clause ${c} of final turn 3/3 must not cut off mid-sentence`);
      const res = await geminiKeyPool.fetchGeminiApi({
        model: GEMINI_TTS_MODEL_NAME,
        apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
        bearerToken: freeAcc.token,
        quotaScope: 'aoede_turns',
        turnId: 'aoede_turn_3_final',
        body: { contents: [{ parts: [{ text: `final-clause-${c}` }] }] },
      });
      assert.equal(res.status, 200);
    }
    assert.equal(readQuota('u_e2e_free', dayKey, 'aoede_turns'), 3);

    // Turn 4 (brand-new turnId) blocked at Next.js precheck AND Worker!
    const vp4 = await aiQuotaGuard.evaluateAndConsumeAoedePolicy(freeAcc.user, {
      turnId: 'aoede_turn_4_over',
    });
    assert.equal(vp4.allowAoede, false);
    const resAoede4 = await geminiKeyPool.fetchGeminiApi({
      model: GEMINI_TTS_MODEL_NAME,
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: freeAcc.token,
      quotaScope: 'aoede_turns',
      turnId: 'aoede_turn_4_over',
      body: { contents: [{ parts: [{ text: 'over-limit' }] }] },
    });
    assert.equal(resAoede4.status, 429);

    // 6. SW grading (`sw_grades`): Free blocked (403); Pro uses monthly `sw_grades` without touching monthly `tutor_turns`
    const freeSwRes = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: freeAcc.token,
      quotaScope: 'sw_grades',
      body: { contents: [{ parts: [{ text: 'free-sw' }] }] },
    });
    assert.equal(freeSwRes.status, 403, 'Free user calling sw_grades must receive 403');

    authDb.setRequestBearerToken(proAcc.token);
    const proSwPre = await aiQuotaGuard.checkAndConsumeSwGradeQuota(proAcc.user);
    assert.equal(proSwPre.allowed, true);
    const proSwRes = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: proAcc.token,
      quotaScope: 'sw_grades',
      body: { contents: [{ parts: [{ text: 'pro-sw' }] }] },
    });
    assert.equal(proSwRes.status, 200);
    assert.equal(readQuota('u_e2e_pro', monthKey, 'sw_grades'), 1);
    assert.equal(readQuota('u_e2e_pro', monthKey, 'tutor_turns'), 0, 'sw_grades must not consume monthly tutor_turns');

    // Pro monthly tutor turn deducts once under monthKey
    const proTutorPre = await aiQuotaGuard.checkAndConsumeTutorQuota(proAcc.user);
    assert.equal(proTutorPre.allowed, true);
    assert.equal(proTutorPre.limit, 600);
    const proTutorRes = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: proAcc.token,
      quotaScope: 'tutor_turns',
      body: { contents: [{ parts: [{ text: 'pro-tutor-1' }] }] },
    });
    assert.equal(proTutorRes.status, 200);
    assert.equal(readQuota('u_e2e_pro', monthKey, 'tutor_turns'), 1);

    // 7. Server-side validation (Req 6): reject invalid scope, TTS->util spoof, text->aoede_turns spoof, and ignore turnId on text
    const badScope = await worker.fetch(
      new Request(`${CLOUD_URL}/public/ai/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proAcc.token}` },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          quotaScope: 'unlimited_hack',
          payload: { contents: [] },
        }),
      }),
      env,
      ctx
    );
    assert.equal(badScope.status, 400);

    const ttsSpoof = await worker.fetch(
      new Request(`${CLOUD_URL}/public/ai/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proAcc.token}` },
        body: JSON.stringify({
          model: GEMINI_TTS_MODEL_NAME,
          quotaScope: 'util',
          payload: { contents: [] },
        }),
      }),
      env,
      ctx
    );
    assert.equal(ttsSpoof.status, 400, 'TTS model MUST NOT be allowed to use util scope');

    const textSpoof = await worker.fetch(
      new Request(`${CLOUD_URL}/public/ai/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proAcc.token}` },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          quotaScope: 'aoede_turns',
          payload: { contents: [] },
        }),
      }),
      env,
      ctx
    );
    assert.equal(textSpoof.status, 400, 'Text model MUST NOT be allowed to use aoede_turns scope');

    // Text scope MUST NOT deduplicate by turnId (cannot replay turnId to bypass tutor_turns!)
    const proTextWithSameTurn1 = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: proAcc.token,
      quotaScope: 'tutor_turns',
      turnId: 'replay_attempt',
      body: { contents: [{ parts: [{ text: 't1' }] }] },
    });
    const proTextWithSameTurn2 = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: proAcc.token,
      quotaScope: 'tutor_turns',
      turnId: 'replay_attempt',
      body: { contents: [{ parts: [{ text: 't2' }] }] },
    });
    assert.equal(proTextWithSameTurn1.status, 200);
    assert.equal(proTextWithSameTurn2.status, 200);
    assert.equal(readQuota('u_e2e_pro', monthKey, 'tutor_turns'), 3, 'Text scope must NEVER dedupe on turnId');

    // 8. Admin policy preserved (zero quota_counters written, allowed)
    authDb.setRequestBearerToken(adminAcc.token);
    const adminRes = await geminiKeyPool.fetchGeminiApi({
      model: 'gemini-3.5-flash-lite',
      apiKey: geminiKeyPool.CLOUD_PROXY_KEY_SENTINEL,
      bearerToken: adminAcc.token,
      quotaScope: 'tutor_turns',
      body: { contents: [{ parts: [{ text: 'admin-call' }] }] },
    });
    assert.equal(adminRes.status, 200);
    assert.equal(readQuota('u_e2e_admin', monthKey, 'tutor_turns'), 0);

    // 9. CRITICAL INVARIANT: ZERO `POST /public/commercial/quota` deductions from Next.js in Cloud Gateway mode!
    assert.equal(
      postCommercialQuotaCalls,
      0,
      'Next.js MUST perform read-only prechecks only in Cloud Gateway mode (ZERO POST /public/commercial/quota)'
    );
  } finally {
    authDb.setRequestBearerToken(undefined);
    globalThis.fetch = originalFetch;
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    sqlite.close();
  }
});
