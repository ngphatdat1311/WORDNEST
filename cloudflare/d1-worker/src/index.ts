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
}

interface Env {
  DB: D1Database;
  WORKER_SECRET: string;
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

function mapUserRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    role: r.role === 'admin' ? 'admin' : 'learner',
    passwordHash: String(r.password_hash),
    disabled: Boolean(Number(r.disabled)),
    mustChangePassword: Boolean(Number(r.must_change_password)),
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
        const { results } = await env.DB.prepare(
          'SELECT * FROM users ORDER BY created_at ASC'
        ).all();
        return jsonResponse({ users: results.map(mapUserRow) });
      }

      // POST /api/users
      if (request.method === 'POST' && url.pathname === '/api/users') {
        const u = (await request.json()) as Record<string, unknown>;
        await env.DB.prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, created_at, updated_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            u.id,
            u.username,
            u.displayName,
            u.role,
            u.passwordHash,
            u.disabled ? 1 : 0,
            u.mustChangePassword ? 1 : 0,
            u.createdAt,
            u.updatedAt,
            u.lastLoginAt || null
          )
          .run();
        return jsonResponse({ ok: true }, 201);
      }

      // PATCH /api/users/:id
      const userMatch = url.pathname.match(/^\/api\/users\/([^/]+)$/);
      if (userMatch && request.method === 'PATCH') {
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
          updatedAt: patch.updatedAt ?? new Date().toISOString(),
          lastLoginAt: patch.lastLoginAt !== undefined ? patch.lastLoginAt : existing.last_login_at,
        };

        await env.DB.prepare(
          `UPDATE users
             SET display_name = ?, role = ?, password_hash = ?, disabled = ?, must_change_password = ?, updated_at = ?, last_login_at = ?
           WHERE id = ?`
        )
          .bind(
            next.displayName,
            next.role,
            next.passwordHash,
            next.disabled,
            next.mustChangePassword,
            next.updatedAt,
            next.lastLoginAt,
            id
          )
          .run();

        const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        return jsonResponse({ ok: true, user: updated ? mapUserRow(updated) : null });
      }

      // DELETE /api/users/:id
      if (userMatch && request.method === 'DELETE') {
        const id = decodeURIComponent(userMatch[1]);
        await env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(id).run();
        await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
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

      // POST / GET /api/ai-usage (Token usage telemetry)
      if (url.pathname === '/api/ai-usage') {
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
