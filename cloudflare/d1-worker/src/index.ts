/**
 * WordNest Cloudflare Worker + D1 Database Bridge
 * - Free tier: 5GB SQLite storage, 5M reads/day, 100k writes/day, never pauses.
 * - Protected by shared secret header `X-WordNest-Worker-Secret` (configured via `wrangler secret put WORKER_SECRET`).
 */

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

interface Env {
  DB: D1Database;
  WORKER_SECRET: string;
}

let aiKeysTableReady = false;
let aiUsageTableReady = false;
let users2faColumnsReady = false;

async function ensureUsers2faColumns(db: D1Database): Promise<void> {
  if (users2faColumnsReady) return;
  const { results } = await db.prepare('PRAGMA table_info(users)').all<{ name?: string }>();
  const existing = new Set(results.map((r) => String(r.name || '')));
  if (!existing.has('totp_enabled')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0').run();
  }
  if (!existing.has('totp_secret')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_secret TEXT').run();
  }
  if (!existing.has('totp_recovery_hashes')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_recovery_hashes TEXT').run();
  }
  users2faColumnsReady = true;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function parseRecoveryHashes(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [];
    }
  }
  return [];
}

function mapUserRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    role: r.role === 'admin' ? 'admin' : 'learner',
    passwordHash: String(r.password_hash),
    disabled: Boolean(Number(r.disabled)),
    mustChangePassword: Boolean(Number(r.must_change_password)),
    totpEnabled: Boolean(Number(r.totp_enabled || 0)),
    totpSecret: r.totp_secret ? String(r.totp_secret) : null,
    totpRecoveryHashes: parseRecoveryHashes(r.totp_recovery_hashes),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
  };
}

function mapProgressRow(r: Record<string, unknown>) {
  return {
    userId: String(r.user_id),
    payloadJson: String(r.payload_json),
    wordsCount: Number(r.words_count) || 0,
    examsCount: Number(r.exams_count) || 0,
    lessonsCount: Number(r.lessons_count) || 0,
    streakCount: Number(r.streak_count) || 0,
    payloadBytes: Number(r.payload_bytes) || 0,
    updatedAt: String(r.updated_at),
  };
}

function mapAiKeyRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    label: String(r.label),
    apiKey: String(r.api_key),
    enabled: Boolean(Number(r.enabled)),
    lastStatus: String(r.last_status || 'unknown'),
    lastLatencyMs: r.last_latency_ms !== null && r.last_latency_ms !== undefined ? Number(r.last_latency_ms) : null,
    lastError: r.last_error ? String(r.last_error) : null,
    lastCheckedAt: r.last_checked_at ? String(r.last_checked_at) : null,
    usageCount: Number(r.usage_count) || 0,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return jsonResponse({ ok: true, engine: 'cloudflare-d1' });
    }

    const secret = request.headers.get('X-WordNest-Worker-Secret') || '';
    if (!env.WORKER_SECRET || !timingSafeEqualStr(secret, env.WORKER_SECRET)) {
      return jsonResponse({ error: 'Unauthorized worker secret' }, 401);
    }

    try {
      // GET /api/users
      if (request.method === 'GET' && url.pathname === '/api/users') {
        await ensureUsers2faColumns(env.DB);
        const { results } = await env.DB.prepare(
          'SELECT * FROM users ORDER BY created_at ASC'
        ).all();
        return jsonResponse({ users: results.map(mapUserRow) });
      }

      // POST /api/users
      if (request.method === 'POST' && url.pathname === '/api/users') {
        await ensureUsers2faColumns(env.DB);
        const u = (await request.json()) as Record<string, unknown>;
        const recoveryHashesJson = Array.isArray(u.totpRecoveryHashes)
          ? JSON.stringify(u.totpRecoveryHashes)
          : null;
        await env.DB.prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, totp_secret, totp_recovery_hashes, created_at, updated_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            u.id,
            u.username,
            u.displayName,
            u.role,
            u.passwordHash,
            u.disabled ? 1 : 0,
            u.mustChangePassword ? 1 : 0,
            u.totpEnabled ? 1 : 0,
            u.totpSecret || null,
            recoveryHashesJson,
            u.createdAt,
            u.updatedAt,
            u.lastLoginAt || null
          )
          .run();
        return jsonResponse({ ok: true }, 201);
      }

      // GET / PATCH / DELETE /api/users/:id
      const userMatch = url.pathname.match(/^\/api\/users\/([^/]+)$/);
      if (userMatch && request.method === 'GET') {
        await ensureUsers2faColumns(env.DB);
        const id = decodeURIComponent(userMatch[1]);
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        return jsonResponse({ user: row ? mapUserRow(row) : null });
      }
      if (userMatch && request.method === 'PATCH') {
        await ensureUsers2faColumns(env.DB);
        const id = decodeURIComponent(userMatch[1]);
        const patch = (await request.json()) as Record<string, unknown>;
        const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        if (!existing) return jsonResponse({ error: 'User not found' }, 404);

        const next = {
          displayName: patch.displayName ?? existing.display_name,
          role: patch.role ?? existing.role,
          passwordHash: patch.passwordHash ?? existing.password_hash,
          disabled: typeof patch.disabled === 'boolean' ? (patch.disabled ? 1 : 0) : existing.disabled,
          mustChangePassword:
            typeof patch.mustChangePassword === 'boolean'
              ? patch.mustChangePassword
                ? 1
                : 0
              : existing.must_change_password,
          totpEnabled:
            typeof patch.totpEnabled === 'boolean'
              ? patch.totpEnabled
                ? 1
                : 0
              : Number(existing.totp_enabled || 0),
          totpSecret: patch.totpSecret !== undefined ? patch.totpSecret : existing.totp_secret ?? null,
          totpRecoveryHashes:
            patch.totpRecoveryHashes !== undefined
              ? Array.isArray(patch.totpRecoveryHashes)
                ? JSON.stringify(patch.totpRecoveryHashes)
                : null
              : existing.totp_recovery_hashes ?? null,
          updatedAt: patch.updatedAt ?? new Date().toISOString(),
          lastLoginAt: patch.lastLoginAt !== undefined ? patch.lastLoginAt : existing.last_login_at,
        };

        await env.DB.prepare(
          `UPDATE users
             SET display_name = ?, role = ?, password_hash = ?, disabled = ?, must_change_password = ?, totp_enabled = ?, totp_secret = ?, totp_recovery_hashes = ?, updated_at = ?, last_login_at = ?
           WHERE id = ?`
        )
          .bind(
            next.displayName,
            next.role,
            next.passwordHash,
            next.disabled,
            next.mustChangePassword,
            next.totpEnabled,
            next.totpSecret,
            next.totpRecoveryHashes,
            next.updatedAt,
            next.lastLoginAt,
            id
          )
          .run();

        const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        return jsonResponse({ ok: true, user: updated ? mapUserRow(updated) : null });
      }

      // DELETE /api/users/:id (atomic batch)
      if (userMatch && request.method === 'DELETE') {
        const id = decodeURIComponent(userMatch[1]);
        await env.DB.batch([
          env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(id),
          env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
        ]);
        return jsonResponse({ ok: true });
      }

      // GET / PUT / DELETE /api/progress/:userId
      const progMatch = url.pathname.match(/^\/api\/progress\/([^/]+)$/);
      if (progMatch) {
        const userId = decodeURIComponent(progMatch[1]);
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
            .bind(userId)
            .first();
          return jsonResponse({ progress: row ? mapProgressRow(row) : null });
        }
        if (request.method === 'PUT') {
          const p = (await request.json()) as Record<string, unknown>;
          await env.DB.prepare(
            `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET
               payload_json = excluded.payload_json,
               words_count = excluded.words_count,
               exams_count = excluded.exams_count,
               lessons_count = excluded.lessons_count,
               streak_count = excluded.streak_count,
               payload_bytes = excluded.payload_bytes,
               updated_at = excluded.updated_at`
          )
            .bind(
              userId,
              p.payloadJson,
              p.wordsCount || 0,
              p.examsCount || 0,
              p.lessonsCount || 0,
              p.streakCount || 0,
              p.payloadBytes || 0,
              p.updatedAt || new Date().toISOString()
            )
            .run();
          return jsonResponse({ ok: true });
        }
        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(userId).run();
          return jsonResponse({ ok: true });
        }
      }

      // POST /api/audit
      if (request.method === 'POST' && url.pathname === '/api/audit') {
        const a = (await request.json()) as Record<string, unknown>;
        await env.DB.prepare(
          `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(a.id, a.actor, a.action, a.target, a.detail, a.createdAt || new Date().toISOString())
          .run();
        return jsonResponse({ ok: true }, 201);
      }

      // GET /api/admin/overview
      if (request.method === 'GET' && url.pathname === '/api/admin/overview') {
        await ensureUsers2faColumns(env.DB);
        const [usersRes, progRes, auditRes] = await Promise.all([
          env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all(),
          env.DB.prepare(
            'SELECT user_id, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at FROM user_progress'
          ).all(),
          env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
        ]);
        return jsonResponse({
          users: usersRes.results.map(mapUserRow),
          progress: progRes.results.map((r) => ({
            userId: String(r.user_id),
            payloadJson: '',
            wordsCount: Number(r.words_count) || 0,
            examsCount: Number(r.exams_count) || 0,
            lessonsCount: Number(r.lessons_count) || 0,
            streakCount: Number(r.streak_count) || 0,
            payloadBytes: Number(r.payload_bytes) || 0,
            updatedAt: String(r.updated_at),
          })),
          auditLogs: auditRes.results.map((r) => ({
            id: String(r.id),
            actor: String(r.actor),
            action: String(r.action),
            target: String(r.target),
            detail: String(r.detail),
            createdAt: String(r.created_at),
          })),
        });
      }

      // GET / POST / PATCH / DELETE /api/ai-keys (Shared Gemini API Key Pool)
      if (url.pathname === '/api/ai-keys' || /^\/api\/ai-keys\/([^/]+)$/.test(url.pathname)) {
        if (!aiKeysTableReady) {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS ai_keys (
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
             )`
          ).run();
          aiKeysTableReady = true;
        }

        if (request.method === 'GET' && url.pathname === '/api/ai-keys') {
          const { results } = await env.DB.prepare(
            'SELECT * FROM ai_keys ORDER BY created_at ASC'
          ).all();
          return jsonResponse({ keys: results.map(mapAiKeyRow) });
        }

        if (request.method === 'POST' && url.pathname === '/api/ai-keys') {
          const k = (await request.json()) as Record<string, unknown>;
          const now = new Date().toISOString();
          await env.DB.prepare(
            `INSERT INTO ai_keys (id, label, api_key, enabled, last_status, last_latency_ms, last_error, last_checked_at, usage_count, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              k.id,
              k.label,
              k.apiKey,
              k.enabled === false ? 0 : 1,
              k.lastStatus || 'unknown',
              k.lastLatencyMs ?? null,
              k.lastError ?? null,
              k.lastCheckedAt ?? null,
              Number(k.usageCount) || 0,
              k.createdAt || now,
              k.updatedAt || now
            )
            .run();
          return jsonResponse({ ok: true }, 201);
        }

        const keyMatch = url.pathname.match(/^\/api\/ai-keys\/([^/]+)$/);
        if (keyMatch && request.method === 'PATCH') {
          const id = decodeURIComponent(keyMatch[1]);
          const existing = await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(id).first();
          if (!existing) return jsonResponse({ error: 'AI key not found' }, 404);
          const patch = (await request.json()) as Record<string, unknown>;
          const next = {
            label: patch.label !== undefined ? patch.label : existing.label,
            enabled: typeof patch.enabled === 'boolean' ? (patch.enabled ? 1 : 0) : existing.enabled,
            lastStatus: patch.lastStatus !== undefined ? patch.lastStatus : existing.last_status,
            lastLatencyMs: patch.lastLatencyMs !== undefined ? patch.lastLatencyMs : existing.last_latency_ms,
            lastError: patch.lastError !== undefined ? patch.lastError : existing.last_error,
            lastCheckedAt: patch.lastCheckedAt !== undefined ? patch.lastCheckedAt : existing.last_checked_at,
            usageCount: patch.incrementUsage ? (Number(existing.usage_count) || 0) + 1 : Number(existing.usage_count) || 0,
            updatedAt: patch.updatedAt ?? new Date().toISOString(),
          };
          await env.DB.prepare(
            `UPDATE ai_keys
               SET label = ?, enabled = ?, last_status = ?, last_latency_ms = ?, last_error = ?, last_checked_at = ?, usage_count = ?, updated_at = ?
             WHERE id = ?`
          )
            .bind(
              next.label,
              next.enabled,
              next.lastStatus,
              next.lastLatencyMs,
              next.lastError,
              next.lastCheckedAt,
              next.usageCount,
              next.updatedAt,
              id
            )
            .run();
          const updated = await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(id).first();
          return jsonResponse({ ok: true, key: updated ? mapAiKeyRow(updated) : null });
        }

        if (keyMatch && request.method === 'DELETE') {
          const id = decodeURIComponent(keyMatch[1]);
          await env.DB.prepare('DELETE FROM ai_keys WHERE id = ?').bind(id).run();
          return jsonResponse({ ok: true });
        }
      }

      // POST / GET /api/ai-usage (Token usage telemetry)
      if (url.pathname === '/api/ai-usage') {
        if (!aiUsageTableReady) {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS ai_usage_logs (
               id TEXT PRIMARY KEY,
               user_id TEXT NOT NULL,
               username TEXT NOT NULL,
               endpoint TEXT NOT NULL,
               model TEXT NOT NULL,
               prompt_tokens INTEGER NOT NULL DEFAULT 0,
               completion_tokens INTEGER NOT NULL DEFAULT 0,
               total_tokens INTEGER NOT NULL DEFAULT 0,
               latency_ms INTEGER NOT NULL DEFAULT 0,
               created_at TEXT NOT NULL
             )`
          ).run();
          aiUsageTableReady = true;
        }

        if (request.method === 'POST') {
          const ev = (await request.json()) as Record<string, unknown>;
          await env.DB.prepare(
            `INSERT OR REPLACE INTO ai_usage_logs
             (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              ev.id,
              ev.userId,
              ev.username,
              ev.endpoint,
              ev.model,
              Number(ev.promptTokens) || 0,
              Number(ev.completionTokens) || 0,
              Number(ev.totalTokens) || 0,
              Number(ev.latencyMs) || 0,
              ev.createdAt || new Date().toISOString()
            )
            .run();
          return jsonResponse({ ok: true }, 201);
        }

        if (request.method === 'GET') {
          const limit = Math.min(3000, Math.max(50, Number(url.searchParams.get('limit')) || 1500));
          const { results } = await env.DB.prepare(
            'SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT ?'
          )
            .bind(limit)
            .all();
          return jsonResponse({
            events: results.map((r) => ({
              id: String(r.id),
              userId: String(r.user_id),
              username: String(r.username),
              endpoint: String(r.endpoint),
              model: String(r.model),
              promptTokens: Number(r.prompt_tokens) || 0,
              completionTokens: Number(r.completion_tokens) || 0,
              totalTokens: Number(r.total_tokens) || 0,
              latencyMs: Number(r.latency_ms) || 0,
              createdAt: String(r.created_at),
            })),
          });
        }
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Internal D1 Worker error' },
        500
      );
    }
  },
};

export default worker;
