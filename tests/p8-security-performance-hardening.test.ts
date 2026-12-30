import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { resolveSafeApiError } from '../src/lib/safe-api-error.server.ts';
import { API_RATE_LIMITS, checkApiRateLimit, resetApiRateLimitStoreForTests } from '../src/lib/api-rate-limit.server.ts';
import { handleAdminRoutes } from '../cloudflare/d1-worker/src/admin-routes.ts';
import { handlePublicRoutes } from '../cloudflare/d1-worker/src/public-routes.ts';
import { handlePublicChatRoutes } from '../cloudflare/d1-worker/src/chat-routes.ts';
import { createSessionToken } from '../cloudflare/d1-worker/src/helpers.ts';
import type { D1Database, Env, ExecutionContext, UserRow } from '../cloudflare/d1-worker/src/types.ts';

const ROOT = process.cwd();

function createSqliteD1Adapter(sqlite: DatabaseSync): D1Database {
  return {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          bound = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>() {
          const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
          return row ?? null;
        },
        async all<T = Record<string, unknown>>() {
          const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
          return { results: rows, success: true };
        },
        async run() {
          const info = sqlite.prepare(sql).run(...(bound as never[]));
          return { success: true, meta: { changes: Number(info.changes || 0) } };
        },
      };
      return stmt;
    },
    async batch<T = unknown>(statements: Array<{ run?: () => Promise<T> }>) {
      const out: T[] = [];
      for (const s of statements) {
        out.push(s.run ? await s.run() : ({ success: true } as unknown as T));
      }
      return out;
    },
  } as unknown as D1Database;
}

test('SEC-006 (TD-004): resolveSafeApiError blocks SQL, stack traces, paths, and secrets while preserving safe domain errors', () => {
  const leaks = [
    new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed: users.email'),
    new Error('D1_ERROR: no such column: foo at /home/app/worker.js:42'),
    new Error('Unexpected token } in JSON at position 12'),
    new Error('fetch failed ECONNREFUSED 127.0.0.1:8787 Bearer secret_tok_12345'),
    new Error('Invalid key AIzaSyD1234567890abcdef'),
    new TypeError("Cannot read properties of undefined (reading 'id')"),
  ];

  for (const err of leaks) {
    const res = resolveSafeApiError(err, 'Lỗi hệ thống an toàn.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    assert.equal(res.message, 'Lỗi hệ thống an toàn.', `Leaked raw error: ${err.message}`);
    assert.equal(res.status, 500);
  }

  // Safe Vietnamese domain validation message passes through with 400
  const safeDomain = resolveSafeApiError(
    new Error('Tên đăng nhập đã tồn tại trong hệ thống.'),
    'Lỗi hệ thống.',
    { allowDomainMessage: true, domainStatus: 400 }
  );
  assert.equal(safeDomain.message, 'Tên đăng nhập đã tồn tại trong hệ thống.');
  assert.equal(safeDomain.status, 400);

  // 4xx CloudGatewayHttpError passes safe message, 5xx falls back
  const gw409Err = Object.assign(new Error('Không thể xóa cứng tài khoản này.'), {
    name: 'CloudGatewayHttpError',
    status: 409,
  });
  const gw409 = resolveSafeApiError(gw409Err, 'Fallback');
  assert.equal(gw409.status, 409);
  assert.equal(gw409.message, 'Không thể xóa cứng tài khoản này.');

  const gw500Err = Object.assign(new Error('SQLITE_BUSY database is locked'), {
    name: 'CloudGatewayHttpError',
    status: 500,
  });
  const gw500 = resolveSafeApiError(gw500Err, 'Fallback');
  assert.equal(gw500.status, 500);
  assert.equal(gw500.message, 'Fallback');
});

test('SEC-002 / SEC-003 / SEC-005: Worker system-status projection, /public/chat kill-switch, malformed JSON 400 & DELETE user audit log', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  sqlite.exec(schemaSql);
  const db = createSqliteD1Adapter(sqlite);
  const sessionSecret = 'test-auth-secret-0123456789abcdef';
  const env = {
    DB: db,
    API_SECRET: 'test-secret-0123456789abcdef',
    SESSION_SECRET: sessionSecret,
  } as unknown as Env;
  const ctx: ExecutionContext = { waitUntil: () => {} };

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO users (id, username, display_name, password_hash, role, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run('u_learner', 'learner1', 'Learner One', 'hash1', 'learner', now, now);
  sqlite
    .prepare(
      `INSERT INTO users (id, username, display_name, password_hash, role, admin_scopes, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', '["owner"]', 0, ?, ?)`
    )
    .run('u_admin', 'owner1', 'Owner One', 'hash2', now, now);

  // Store full system_config_v1 with internal fields + enableCommunityChat=false
  sqlite
    .prepare(`INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)`)
    .run(
      'system_config_v1',
      JSON.stringify({
        maintenanceMode: { enabled: false, message: '', allowAdminBypass: true },
        systemBanner: { enabled: true, level: 'info', title: 'Hi', message: 'Notice', ctaLabel: '', ctaUrl: '' },
        featureFlags: { enableCommunityChat: false, enableAiTutor: true },
        limits: { maxUploadMb: 25, freeDailyTutorTurns: 3 },
        updatedBy: 'secret_owner_handle',
      }),
      now
    );

  // 1. SEC-003: GET /public/system-status must NOT leak updatedBy, limits, or allowAdminBypass
  const statusUrl = new URL('https://worker.test/public/system-status');
  const statusRes = await handlePublicRoutes(new Request(statusUrl.toString()), statusUrl, env, ctx);
  assert.ok(statusRes);
  assert.equal(statusRes.status, 200);
  const statusJson = (await statusRes.json()) as { value: Record<string, unknown> };
  assert.equal(statusJson.value.updatedBy, undefined, 'updatedBy must not be exposed publicly');
  assert.equal(statusJson.value.limits, undefined, 'limits must not be exposed publicly');
  assert.equal(
    (statusJson.value.maintenanceMode as Record<string, unknown>).allowAdminBypass,
    undefined,
    'allowAdminBypass must not be exposed publicly'
  );
  assert.equal(
    (statusJson.value.featureFlags as Record<string, unknown>).enableCommunityChat,
    false
  );

  // 2. SEC-002: /public/chat/* must return 503 CHAT_DISABLED for learner when enableCommunityChat=false
  const learnerToken = await createSessionToken(
    {
      id: 'u_learner',
      username: 'learner1',
      displayName: 'Learner One',
      passwordHash: 'hash1',
      role: 'learner',
      disabled: false,
      createdAt: now,
      updatedAt: now,
    } as UserRow,
    3600,
    env
  );
  const chatUrl = new URL('https://worker.test/public/chat/conversations');
  const chatRes = await handlePublicChatRoutes(
    new Request(chatUrl.toString(), { headers: { Authorization: `Bearer ${learnerToken}` } }),
    chatUrl,
    env
  );
  assert.ok(chatRes);
  assert.equal(chatRes.status, 503);
  const chatBody = (await chatRes.json()) as { code?: string };
  assert.equal(chatBody.code, 'CHAT_DISABLED');

  // 3. SEC-005: POST /api/users with malformed JSON returns 400 (not 500)
  const adminAuth = { ok: true as const, mode: 'secret' as const };
  const badUrl = new URL('https://worker.test/api/users');
  const badRes = await handleAdminRoutes(
    new Request(badUrl.toString(), { method: 'POST', body: '{bad-json' }),
    badUrl,
    env,
    adminAuth
  );
  assert.ok(badRes);
  assert.equal(badRes.status, 400);

  // 4. SEC-005: DELETE /api/users/:id writes audit_logs row on success
  const delUrl = new URL('https://worker.test/api/users/u_learner');
  const delRes = await handleAdminRoutes(
    new Request(delUrl.toString(), { method: 'DELETE' }),
    delUrl,
    env,
    adminAuth
  );
  assert.ok(delRes);
  assert.equal(delRes.status, 200);
  const auditRow = sqlite
    .prepare(`SELECT action, target FROM audit_logs WHERE action = 'admin_delete_user' AND target = 'learner1'`)
    .get() as { action: string; target: string } | undefined;
  assert.ok(auditRow, 'Successful DELETE /api/users/:id must record an admin_delete_user audit log');

  sqlite.close();
});

test('PERF-001 / PERF-002: Migration 0015 indexes are idempotent and used by SQLite EXPLAIN QUERY PLAN', () => {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  const mig0015 = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/migrations/0015_query_indexes.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);
  sqlite.exec(mig0015);
  // Idempotent second run must succeed
  sqlite.exec(mig0015);

  const idemPlan = sqlite
    .prepare(`EXPLAIN QUERY PLAN DELETE FROM admin_idempotency_keys WHERE expires_at <= ?`)
    .all('2026-12-30T00:00:00.000Z')
    .map((r) => String((r as { detail?: string }).detail || ''))
    .join(' | ');
  assert.match(idemPlan, /idx_admin_idempotency_expires/, `Expected index scan, got: ${idemPlan}`);

  const classPlan = sqlite
    .prepare(`EXPLAIN QUERY PLAN SELECT * FROM teacher_classes ORDER BY created_at DESC LIMIT 20`)
    .all()
    .map((r) => String((r as { detail?: string }).detail || ''))
    .join(' | ');
  assert.match(classPlan, /idx_teacher_classes_created/, `Expected index scan, got: ${classPlan}`);

  sqlite.close();
});

test('SEC-001 / SEC-004 / SEC-007: Expired club_leader guard, Object.hasOwn checks, and new rate-limit buckets', () => {
  resetApiRateLimitStoreForTests();
  for (let i = 0; i < API_RATE_LIMITS.adminExport.maxRequests; i++) {
    assert.equal(checkApiRateLimit(API_RATE_LIMITS.adminExport, 'admin-1').allowed, true);
  }
  assert.equal(checkApiRateLimit(API_RATE_LIMITS.adminExport, 'admin-1').allowed, false);
  resetApiRateLimitStoreForTests();

  const authSessionSrc = fs.readFileSync(path.join(ROOT, 'src/lib/auth-session.server.ts'), 'utf8');
  assert.match(
    authSessionSrc,
    /auth\.user\.role === 'club_leader' && resolveEffectivePlanTier\(auth\.user\) !== 'club'/,
    'requireTeacherOrAdminUser must block expired club_leader accounts'
  );

  const exportCsvSrc = fs.readFileSync(path.join(ROOT, 'src/app/api/admin/export-csv/route.ts'), 'utf8');
  assert.match(exportCsvSrc, /Object\.hasOwn\(RESOURCE_SCOPES,\s*rawResource\)/);

  const assembleSrc = fs.readFileSync(path.join(ROOT, 'src/app/api/custom-exam/assemble/route.ts'), 'utf8');
  assert.match(assembleSrc, /Object\.hasOwn\(VOCAB_TOPIC_MAP,\s*t\)/);
  assert.match(assembleSrc, /Object\.hasOwn\(GRAMMAR_PATTERN_MAP,\s*g\)/);
  assert.match(assembleSrc, /readRequestTextWithByteLimit/);
});
