import crypto from 'node:crypto';
import {
  aiKeyCooldownUntil,
  authenticateBearerUser,
  authErrorResponse,
  authorizeAdminRequest,
  checkAiProxyUserRateLimit,
  consumeQuotaAtomicD1,
  getEnabledAiKeysPool,
  getNextAiKeyStartIdx,
  getWorkerQuotaPeriodKeys,
  invalidateAiKeysCache,
  jsonResponse,
  mapAiKeyRow,
  maskAiKeyRowForBearer,
  resolveEffectivePlanTierWorker,
} from './helpers.ts';
import {
  ensureAiKeysTable,
  ensureAiUsageTable,
  ensureCommercialTables,
  ensureExamAiCacheTable,
} from './schema.ts';
import {
  ALLOWED_GEMINI_MODELS,
  GEMINI_TTS_MODEL_NAME,
  MAX_GEMINI_PROXY_BYTES,
  WORKER_GEMINI_PROXY_LIMITS,
  type AdminAuthResult,
  type Env,
  type ExecutionContext,
} from './types.ts';

export async function handlePublicAiRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext
): Promise<Response | null> {
  // POST /public/ai/gemini — Authenticated server-side Gemini proxy (keys NEVER leave Cloudflare)
  if (request.method === 'POST' && url.pathname === '/public/ai/gemini') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const rate = checkAiProxyUserRateLimit(auth.user.id, auth.user.role === 'admin');
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Bạn gọi AI quá nhanh, vui lòng chờ vài giây rồi thử lại.' },
        429,
        { 'Retry-After': String(rate.retryAfterSec) }
      );
    }

    const declaredLen = Number(request.headers.get('content-length') || '0');
    if (Number.isFinite(declaredLen) && declaredLen > MAX_GEMINI_PROXY_BYTES) {
      return jsonResponse({ error: 'Nội dung gửi tới AI vượt quá giới hạn 4MB.' }, 413);
    }

    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_GEMINI_PROXY_BYTES) {
      return jsonResponse({ error: 'Nội dung gửi tới AI vượt quá giới hạn 4MB.' }, 413);
    }

    let body: {
      model?: string;
      stream?: boolean;
      payload?: Record<string, unknown>;
    } | null = null;
    try {
      body = JSON.parse(rawText) as {
        model?: string;
        stream?: boolean;
        payload?: Record<string, unknown>;
      };
    } catch {
      body = null;
    }

    const model = String(body?.model || '').trim();
    const stream = Boolean(body?.stream);
    const payload = body?.payload;

    if (!ALLOWED_GEMINI_MODELS.has(model)) {
      return jsonResponse(
        { error: 'Model Gemini không nằm trong danh sách cho phép của WordNest.' },
        400
      );
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse({ error: 'Thiếu nội dung payload cho Gemini API.' }, 400);
    }

    // Enforce plan tier + atomic quota directly in D1 `quota_counters` BEFORE touching `ai_keys`
    const effectiveTier = resolveEffectivePlanTierWorker(auth.user);
    if (effectiveTier !== 'admin') {
      await ensureCommercialTables(env.DB);
      const isTts = model === GEMINI_TTS_MODEL_NAME;
      const tierSpec = WORKER_GEMINI_PROXY_LIMITS[effectiveTier];
      const { dayKey, monthKey } = getWorkerQuotaPeriodKeys();
      const periodKey = `proxy:${tierSpec.period === 'day' ? dayKey : monthKey}`;
      const metric = isTts ? 'aoede_turns' : 'tutor_turns';
      const maxLimit = isTts ? tierSpec.ttsLimit : tierSpec.textLimit;

      const quotaRes = await consumeQuotaAtomicD1(env.DB, {
        userId: auth.user.id,
        periodKey,
        metric,
        delta: 1,
        maxLimit,
      });
      if (!quotaRes.consumed) {
        return jsonResponse(
          {
            error:
              effectiveTier === 'free'
                ? `Tài khoản Trải Nghiệm đã dùng hết ${maxLimit} lượt AI ${isTts ? 'giọng Aoede ' : ''}hôm nay. Nâng cấp gói Tự Học hoặc Gia Sư Pro để tiếp tục nhé!`
                : `Bạn đã đạt giới hạn ${maxLimit} lượt AI ${isTts ? 'giọng Aoede ' : ''}trong chu kỳ này.`,
            quotaExceeded: true,
            tier: effectiveTier,
            used: quotaRes.usedCount,
            limit: maxLimit,
          },
          429
        );
      }
    }

    const dbPool = await getEnabledAiKeysPool(env);
    const now = Date.now();
    const readyKeys = dbPool.filter((k) => {
      const until = aiKeyCooldownUntil.get(k.id) || 0;
      return until <= now && k.lastStatus !== 'invalid';
    });
    let candidateKeys: Array<{ id: string; apiKey: string; fromDb: boolean }> = (
      readyKeys.length > 0 ? readyKeys : dbPool
    ).map((k) => ({ id: k.id, apiKey: k.apiKey, fromDb: true }));

    if (candidateKeys.length === 0 && env.GEMINI_API_KEY?.trim()) {
      candidateKeys = [{ id: 'env_worker_key', apiKey: env.GEMINI_API_KEY.trim(), fromDb: false }];
    }

    if (candidateKeys.length === 0) {
      return jsonResponse(
        { error: 'Hệ thống chưa cấu hình Gemini API Key dùng chung trên Cloudflare D1.' },
        503
      );
    }

    // Round-robin rotation across healthy pool, retrying up to 3 keys on 429/503
    const startIdx = getNextAiKeyStartIdx(candidateKeys.length);
    const ordered = [
      ...candidateKeys.slice(startIdx),
      ...candidateKeys.slice(0, startIdx),
    ].slice(0, Math.min(3, candidateKeys.length));

    const encodedModel = encodeURIComponent(model);
    const targetUrl = stream
      ? `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:streamGenerateContent?alt=sse`
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
    const serializedPayload = JSON.stringify(payload);

    let lastRes: Response | null = null;
    for (let i = 0; i < ordered.length; i++) {
      const chosen = ordered[i];
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': chosen.apiKey,
        },
        body: serializedPayload,
      });

      if (upstream.ok) {
        if (chosen.fromDb) {
          ctx.waitUntil(
            env.DB.prepare(
              'UPDATE ai_keys SET usage_count = COALESCE(usage_count, 0) + 1, updated_at = ? WHERE id = ?'
            )
              .bind(new Date().toISOString(), chosen.id)
              .run()
              .catch(() => {})
          );
        }
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            'Content-Type':
              upstream.headers.get('Content-Type') ||
              (stream ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8'),
            'Cache-Control': 'no-store',
          },
        });
      }

      if (upstream.status === 429) {
        aiKeyCooldownUntil.set(chosen.id, Date.now() + 60_000);
      } else if (upstream.status === 401 || upstream.status === 403) {
        aiKeyCooldownUntil.set(chosen.id, Date.now() + 600_000);
      }

      lastRes = upstream;
      const retryable =
        upstream.status === 429 ||
        upstream.status === 503 ||
        upstream.status === 401 ||
        upstream.status === 403;
      if (!retryable || i === ordered.length - 1) {
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }
      await upstream.body?.cancel().catch(() => {});
    }

    return lastRes || jsonResponse({ error: 'Gemini proxy upstream error' }, 502);
  }

  // POST /public/ai/usage — Authenticated token telemetry bound to caller's userId
  // Security (T8-16): ALWAYS generate server-side UUID and use plain INSERT (never accept client id / INSERT OR REPLACE)
  if (request.method === 'POST' && url.pathname === '/public/ai/usage') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    await ensureAiUsageTable(env.DB);
    const ev = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!ev) return jsonResponse({ error: 'Invalid telemetry payload' }, 400);

    const id = `tok_${crypto.randomUUID()}`;
    const endpoint = String(ev.endpoint || 'exam-tutor').slice(0, 48);
    const model = String(ev.model || 'gemini').slice(0, 64);

    await env.DB.prepare(
      `INSERT INTO ai_usage_logs
       (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        auth.user.id,
        auth.user.username,
        endpoint,
        model,
        Math.max(0, Number(ev.promptTokens) || 0),
        Math.max(0, Number(ev.completionTokens) || 0),
        Math.max(0, Number(ev.totalTokens) || 0),
        Math.max(0, Number(ev.latencyMs) || 0),
        typeof ev.createdAt === 'string' ? ev.createdAt : new Date().toISOString()
      )
      .run();
    return jsonResponse({ ok: true, id }, 201);
  }

  // GET / PUT /public/cache/exam-knowledge — Shared D1 cache for extracted transcripts
  if (url.pathname === '/public/cache/exam-knowledge') {
    if (request.method === 'GET') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);
      await ensureExamAiCacheTable(env.DB);
      const key = String(url.searchParams.get('key') || '').trim().slice(0, 140);
      if (!key) return jsonResponse({ error: 'Missing cache key' }, 400);
      const row = await env.DB.prepare(
        'SELECT payload_json, updated_at FROM exam_ai_cache WHERE cache_key = ?'
      )
        .bind(key)
        .first<{ payload_json?: string; updated_at?: string }>();
      let value: unknown = null;
      if (row?.payload_json) {
        try {
          value = JSON.parse(String(row.payload_json));
        } catch {
          value = null;
        }
      }
      return jsonResponse({ ok: true, key, value, updatedAt: row?.updated_at || null });
    }
    if (request.method === 'PUT') {
      const adminWriteAuth = await authorizeAdminRequest(request, env);
      if (!adminWriteAuth.ok) {
        return jsonResponse({ error: adminWriteAuth.error }, adminWriteAuth.status);
      }
      await ensureExamAiCacheTable(env.DB);
      const body = (await request.json().catch(() => null)) as {
        key?: string;
        kind?: string;
        value?: unknown;
      } | null;
      const key = String(body?.key || '').trim().slice(0, 140);
      const kind = String(body?.kind || 'transcript').trim().slice(0, 32);
      if (!key || !body || body.value === undefined) {
        return jsonResponse({ error: 'Invalid cache payload' }, 400);
      }
      const serialized = JSON.stringify(body.value);
      if (Buffer.byteLength(serialized, 'utf8') > 64 * 1024) {
        return jsonResponse({ error: 'Cache entry exceeds 64KB' }, 413);
      }
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO exam_ai_cache (cache_key, kind, payload_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET
           kind = excluded.kind,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      )
        .bind(key, kind, serialized, now)
        .run();
      return jsonResponse({ ok: true, key, updatedAt: now });
    }
  }

  return null;
}

export async function handleAdminAiRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  // GET / POST / PATCH / DELETE /api/ai-keys (Shared Gemini API Key Pool — Admin only)
  if (url.pathname === '/api/ai-keys' || /^\/api\/ai-keys\/([^/]+)$/.test(url.pathname)) {
    await ensureAiKeysTable(env.DB);

    if (request.method === 'GET' && url.pathname === '/api/ai-keys') {
      const { results } = await env.DB.prepare('SELECT * FROM ai_keys ORDER BY created_at ASC').all();
      const mapped = results.map(mapAiKeyRow);
      return jsonResponse({
        keys:
          adminAuth.mode === 'admin_bearer'
            ? await Promise.all(mapped.map((k) => maskAiKeyRowForBearer(k, env)))
            : mapped,
      });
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
      invalidateAiKeysCache();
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
        lastLatencyMs:
          patch.lastLatencyMs !== undefined ? patch.lastLatencyMs : existing.last_latency_ms,
        lastError: patch.lastError !== undefined ? patch.lastError : existing.last_error,
        lastCheckedAt:
          patch.lastCheckedAt !== undefined ? patch.lastCheckedAt : existing.last_checked_at,
        usageCount: patch.incrementUsage
          ? (Number(existing.usage_count) || 0) + 1
          : Number(existing.usage_count) || 0,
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
      invalidateAiKeysCache();
      const updated = await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(id).first();
      const mappedKey = updated ? mapAiKeyRow(updated) : null;
      return jsonResponse({
        ok: true,
        key: mappedKey
          ? adminAuth.mode === 'admin_bearer'
            ? await maskAiKeyRowForBearer(mappedKey, env)
            : mappedKey
          : null,
      });
    }

    if (keyMatch && request.method === 'DELETE') {
      const id = decodeURIComponent(keyMatch[1]);
      await env.DB.prepare('DELETE FROM ai_keys WHERE id = ?').bind(id).run();
      invalidateAiKeysCache();
      return jsonResponse({ ok: true });
    }
  }

  // POST / GET /api/ai-usage (Token usage telemetry)
  if (url.pathname === '/api/ai-usage') {
    await ensureAiUsageTable(env.DB);

    if (request.method === 'POST') {
      const ev = (await request.json()) as Record<string, unknown>;
      const id =
        typeof ev.id === 'string' && ev.id.trim() ? ev.id.trim().slice(0, 64) : `tok_${crypto.randomUUID()}`;
      await env.DB.prepare(
        `INSERT OR REPLACE INTO ai_usage_logs
         (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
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
      return jsonResponse({ ok: true, id }, 201);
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

  // GET / PUT /api/cache/exam-knowledge — Server-to-server D1 cache for extracted transcripts
  if (url.pathname === '/api/cache/exam-knowledge') {
    await ensureExamAiCacheTable(env.DB);
    if (request.method === 'GET') {
      const key = String(url.searchParams.get('key') || '').trim().slice(0, 140);
      if (!key) return jsonResponse({ error: 'Missing cache key' }, 400);
      const row = await env.DB.prepare(
        'SELECT payload_json, updated_at FROM exam_ai_cache WHERE cache_key = ?'
      )
        .bind(key)
        .first<{ payload_json?: string; updated_at?: string }>();
      let value: unknown = null;
      if (row?.payload_json) {
        try {
          value = JSON.parse(String(row.payload_json));
        } catch {
          value = null;
        }
      }
      return jsonResponse({ ok: true, key, value, updatedAt: row?.updated_at || null });
    }
    if (request.method === 'PUT') {
      const body = (await request.json().catch(() => null)) as {
        key?: string;
        kind?: string;
        value?: unknown;
      } | null;
      const key = String(body?.key || '').trim().slice(0, 140);
      const kind = String(body?.kind || 'transcript').trim().slice(0, 32);
      if (!key || !body || body.value === undefined) {
        return jsonResponse({ error: 'Invalid cache payload' }, 400);
      }
      const serialized = JSON.stringify(body.value);
      if (Buffer.byteLength(serialized, 'utf8') > 64 * 1024) {
        return jsonResponse({ error: 'Cache entry exceeds 64KB' }, 413);
      }
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO exam_ai_cache (cache_key, kind, payload_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET
           kind = excluded.kind,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      )
        .bind(key, kind, serialized, now)
        .run();
      return jsonResponse({ ok: true, key, updatedAt: now });
    }
  }

  return null;
}
