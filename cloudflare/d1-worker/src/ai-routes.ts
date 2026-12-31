import crypto from 'node:crypto';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '../../../src/lib/ai-generated-exams-meta.ts';
import {
  isValidAiQuotaScope,
  MAX_AOEDE_CLAUSES_PER_TURN,
  resolveQuotaSpecForScope,
  SHARED_TIER_LIMITS,
  type AiQuotaScope,
  type ResolvedScopeQuotaSpec,
} from '../../../src/lib/shared-entitlements-core.ts';
import {
  aiKeyCooldownUntil,
  authenticateBearerUser,
  authErrorResponse,
  authorizeAdminRequest,
  checkAiProxyUserRateLimit,
  checkRateLimitPersistent,
  consumeQuotaAtomicD1,
  consumeQuotaWithTurnDedupD1,
  getEnabledAiKeysPool,
  getNextAiKeyStartIdx,
  hasActiveTurnDedupD1,
  invalidateAiKeysCache,
  jsonResponse,
  mapAiKeyRow,
  maskAiKeyRowForBearer,
  recordRateFailurePersistent,
  requireWorkerAdminScope,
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
  ALLOWED_UTIL_GEMINI_MODELS,
  GEMINI_TTS_MODEL_NAME,
  MAX_GEMINI_PROXY_BYTES,
  UTIL_SCOPE_MAX_OUTPUT_TOKENS,
  type AdminAuthResult,
  type Env,
  type ExecutionContext,
} from './types.ts';

let cachedWorkerAiEnabled: { value: boolean; expiresAt: number } | null = null;

async function isWorkerAiTutorEnabled(db: Env['DB']): Promise<boolean> {
  const now = Date.now();
  if (cachedWorkerAiEnabled && cachedWorkerAiEnabled.expiresAt > now) {
    return cachedWorkerAiEnabled.value;
  }
  try {
    const row = await db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .bind('system_config_v1')
      .first<{ value_json?: string }>();
    let enabled = true;
    if (row?.value_json) {
      const parsed = JSON.parse(row.value_json) as { featureFlags?: { enableAiTutor?: boolean } };
      if (parsed?.featureFlags?.enableAiTutor === false) {
        enabled = false;
      }
    }
    cachedWorkerAiEnabled = { value: enabled, expiresAt: now + 15_000 };
    return enabled;
  } catch {
    return true;
  }
}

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

    // Security (AI-002): Enforce Admin featureFlags.enableAiTutor on Worker AI proxy (Admin bypasses)
    if (auth.user.role !== 'admin') {
      const aiEnabled = await isWorkerAiTutorEnabled(env.DB);
      if (!aiEnabled) {
        return jsonResponse(
          {
            error: 'Tính năng Gia sư AI Cô My đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
            code: 'AI_TUTOR_DISABLED',
          },
          503
        );
      }
    }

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
      quotaScope?: unknown;
      turnId?: unknown;
    } | null = null;
    try {
      body = JSON.parse(rawText) as {
        model?: string;
        stream?: boolean;
        payload?: Record<string, unknown>;
        quotaScope?: unknown;
        turnId?: unknown;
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

    // Server-side validation of `quotaScope` & `turnId` (R2-CRIT-1 / CB-CRIT-1):
    // - Clients NEVER control `maxLimit`, `periodKey`, or `tier`.
    // - TTS model (`GEMINI_TTS_MODEL_NAME`) is strictly bound to `aoede_turns`.
    // - Text models may NEVER use `aoede_turns`; omitted scope defaults safely to strictest `tutor_turns`.
    const isTtsModel = model === GEMINI_TTS_MODEL_NAME;
    let resolvedScope: AiQuotaScope;
    if (body?.quotaScope !== undefined && body?.quotaScope !== null && body?.quotaScope !== '') {
      if (!isValidAiQuotaScope(body.quotaScope)) {
        return jsonResponse({ error: 'Tham số quotaScope không hợp lệ.' }, 400);
      }
      if (isTtsModel && body.quotaScope !== 'aoede_turns') {
        return jsonResponse(
          { error: 'Model giọng đọc Aoede chỉ được phép sử dụng quotaScope=aoede_turns.' },
          400
        );
      }
      if (!isTtsModel && body.quotaScope === 'aoede_turns') {
        return jsonResponse(
          { error: 'Model văn bản không được phép sử dụng quotaScope=aoede_turns.' },
          400
        );
      }
      resolvedScope = body.quotaScope;
    } else {
      resolvedScope = isTtsModel ? 'aoede_turns' : 'tutor_turns';
    }

    // Security P0 guard: prevent non-admin callers from abusing `quotaScope: "util"` (15-80/day)
    // to invoke expensive deep/thinking models or unbounded output tokens instead of `tutor_turns`/`sw_grades`.
    if (resolvedScope === 'util' && auth.user.role !== 'admin') {
      if (!ALLOWED_UTIL_GEMINI_MODELS.has(model)) {
        return jsonResponse(
          {
            error:
              'Phạm vi tiện ích (util) chỉ cho phép gọi các model tốc độ nhẹ (Flash Lite).',
            code: 'MODEL_NOT_ALLOWED_FOR_SCOPE',
            scope: resolvedScope,
            model,
          },
          403
        );
      }
      const payloadObj = payload as Record<string, unknown>;
      const genCfg =
        payloadObj.generationConfig &&
        typeof payloadObj.generationConfig === 'object' &&
        !Array.isArray(payloadObj.generationConfig)
          ? (payloadObj.generationConfig as Record<string, unknown>)
          : {};
      const requestedMax = Number(genCfg.maxOutputTokens);
      if (!Number.isFinite(requestedMax) || requestedMax <= 0 || requestedMax > UTIL_SCOPE_MAX_OUTPUT_TOKENS) {
        payloadObj.generationConfig = {
          ...genCfg,
          maxOutputTokens: UTIL_SCOPE_MAX_OUTPUT_TOKENS,
        };
      }
    }

    // Security P0/P1 guard: prevent non-admin callers from abusing `quotaScope: "youtube"` to run
    // arbitrary text/S&W prompts with unbounded tokens instead of YouTube video transcription.
    if (resolvedScope === 'youtube' && auth.user.role !== 'admin') {
      const payloadObj = payload as Record<string, unknown>;
      const contents = Array.isArray(payloadObj.contents) ? payloadObj.contents : [];
      const hasValidYoutubeUri = contents.some((item) => {
        const parts =
          item && typeof item === 'object' && Array.isArray((item as { parts?: unknown[] }).parts)
            ? (item as { parts: unknown[] }).parts
            : [];
        return parts.some((p) => {
          if (!p || typeof p !== 'object') return false;
          const fileData =
            (p as { file_data?: { file_uri?: unknown }; fileData?: { fileUri?: unknown } }).file_data ||
            (p as { fileData?: { fileUri?: unknown } }).fileData;
          const uri =
            fileData && typeof fileData === 'object'
              ? String(
                  (fileData as { file_uri?: unknown; fileUri?: unknown }).file_uri ??
                    (fileData as { fileUri?: unknown }).fileUri ??
                    ''
                ).trim()
              : '';
          return /^https:\/\/(?:www\.)?youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(uri);
        });
      });
      if (!hasValidYoutubeUri) {
        return jsonResponse(
          {
            error: 'Phạm vi youtube chỉ chấp nhận yêu cầu bóc phụ đề có đường dẫn YouTube hợp lệ.',
            code: 'INVALID_YOUTUBE_SCOPE_PAYLOAD',
          },
          400
        );
      }
      const genCfg =
        payloadObj.generationConfig &&
        typeof payloadObj.generationConfig === 'object' &&
        !Array.isArray(payloadObj.generationConfig)
          ? (payloadObj.generationConfig as Record<string, unknown>)
          : {};
      const requestedMax = Number(genCfg.maxOutputTokens);
      if (!Number.isFinite(requestedMax) || requestedMax <= 0 || requestedMax > 16384) {
        payloadObj.generationConfig = {
          ...genCfg,
          maxOutputTokens: 16384,
        };
      }
    }

    // Cost-protection P1 guard (AI-05): cap maxOutputTokens & thinkingConfig for tutor_turns & sw_grades,
    // and enforce AUDIO-only modality + 1500-char text cap on aoede_turns for non-admin callers.
    if (
      (resolvedScope === 'tutor_turns' || resolvedScope === 'sw_grades') &&
      auth.user.role !== 'admin'
    ) {
      const payloadObj = payload as Record<string, unknown>;
      const maxTokensCap = resolvedScope === 'sw_grades' ? 2048 : 4096;
      const genCfg =
        payloadObj.generationConfig &&
        typeof payloadObj.generationConfig === 'object' &&
        !Array.isArray(payloadObj.generationConfig)
          ? { ...(payloadObj.generationConfig as Record<string, unknown>) }
          : {};
      const requestedMax = Number(genCfg.maxOutputTokens);
      if (!Number.isFinite(requestedMax) || requestedMax <= 0 || requestedMax > maxTokensCap) {
        genCfg.maxOutputTokens = maxTokensCap;
      }
      if (
        genCfg.thinkingConfig &&
        typeof genCfg.thinkingConfig === 'object' &&
        !Array.isArray(genCfg.thinkingConfig)
      ) {
        const tc = { ...(genCfg.thinkingConfig as Record<string, unknown>) };
        const reqBudget = Number(tc.thinkingBudget);
        if (Number.isFinite(reqBudget) && reqBudget > 1024) {
          tc.thinkingBudget = 1024;
        }
        if (typeof tc.thinkingLevel === 'string') {
          const lvl = tc.thinkingLevel.trim().toLowerCase();
          if (lvl !== 'minimal' && lvl !== 'low' && lvl !== 'none') {
            tc.thinkingLevel = 'low';
          }
        }
        genCfg.thinkingConfig = tc;
      }
      payloadObj.generationConfig = genCfg;
    }

    if (resolvedScope === 'aoede_turns' && auth.user.role !== 'admin') {
      const payloadObj = payload as Record<string, unknown>;
      const contents = Array.isArray(payloadObj.contents) ? payloadObj.contents : [];
      let totalChars = 0;
      for (const item of contents) {
        const parts =
          item && typeof item === 'object' && Array.isArray((item as { parts?: unknown[] }).parts)
            ? (item as { parts: unknown[] }).parts
            : [];
        for (const p of parts) {
          if (p && typeof p === 'object' && typeof (p as { text?: unknown }).text === 'string') {
            totalChars += ((p as { text: string }).text).length;
          }
        }
      }
      if (totalChars === 0 || totalChars > 1500) {
        return jsonResponse(
          {
            error: 'Nội dung đọc giọng Aoede phải từ 1 đến 1.500 ký tự.',
            code: 'AOEDE_TEXT_LENGTH_INVALID',
          },
          400
        );
      }
      const genCfg =
        payloadObj.generationConfig &&
        typeof payloadObj.generationConfig === 'object' &&
        !Array.isArray(payloadObj.generationConfig)
          ? { ...(payloadObj.generationConfig as Record<string, unknown>) }
          : {};
      genCfg.responseModalities = ['AUDIO'];
      payloadObj.generationConfig = genCfg;
    }

    const rawTurnId =
      typeof body?.turnId === 'string' && body.turnId.trim()
        ? body.turnId.trim().slice(0, 80)
        : null;
    // Turn deduplication applies STRICTLY to multi-clause Aoede TTS turns (never text scopes)
    const dedupTurnId = resolvedScope === 'aoede_turns' ? rawTurnId : null;

    // Authoritative Cloud Gateway quota pre-check in D1 BEFORE touching `ai_keys` or upstream Gemini.
    // Quota (`delta = 1`) is ONLY committed AFTER an upstream `res.ok` response; failed upstream
    // attempts (429/503/network failure) and internal key-pool rotation retries NEVER deduct user quota.
    const effectiveTier = resolveEffectivePlanTierWorker(auth.user);
    let quotaSpec: ResolvedScopeQuotaSpec | null = null;

    const buildQuotaDeniedResponse = (spec: ResolvedScopeQuotaSpec, usedCount: number) => {
      if (spec.maxLimit <= 0) {
        return jsonResponse(
          {
            error:
              spec.scope === 'sw_grades'
                ? `Tính năng chấm Speaking & Writing 1-1 dành cho gói Gia Sư Pro (${SHARED_TIER_LIMITS.pro.swGradeLimit} lượt/tháng).`
                : 'Gói hiện tại không bao gồm hạn mức cho tính năng AI này.',
            quotaExceeded: true,
            requiredPlanUpgrade: true,
            scope: spec.scope,
            tier: effectiveTier,
            used: usedCount,
            limit: spec.maxLimit,
          },
          403
        );
      }
      const scopeLabel =
        spec.scope === 'aoede_turns'
          ? 'giọng Aoede '
          : spec.scope === 'youtube'
            ? 'bóc phụ đề YouTube '
            : spec.scope === 'sw_grades'
              ? 'chấm Speaking & Writing '
              : spec.scope === 'util'
                ? 'trợ lý AI bổ trợ '
                : '';
      return jsonResponse(
        {
          error:
            effectiveTier === 'free'
              ? `Tài khoản Trải Nghiệm đã dùng hết ${spec.maxLimit} lượt AI ${scopeLabel}hôm nay. Nâng cấp gói Tự Học hoặc Gia Sư Pro để tiếp tục nhé!`
              : `Bạn đã đạt giới hạn ${spec.maxLimit} lượt AI ${scopeLabel}trong chu kỳ này.`,
          quotaExceeded: true,
          scope: spec.scope,
          tier: effectiveTier,
          used: usedCount,
          limit: spec.maxLimit,
        },
        429
      );
    };

    if (effectiveTier !== 'admin') {
      await ensureCommercialTables(env.DB);
      quotaSpec = resolveQuotaSpecForScope(effectiveTier, resolvedScope);

      if (quotaSpec.maxLimit <= 0) {
        return buildQuotaDeniedResponse(quotaSpec, 0);
      }

      const existingQuota = await env.DB.prepare(
        'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
      )
        .bind(auth.user.id, quotaSpec.periodKey, quotaSpec.metric)
        .first<{ used_count?: number }>();
      const currentUsed = Number(existingQuota?.used_count || 0);
      if (currentUsed >= quotaSpec.maxLimit) {
        const allowDedupContinuation =
          dedupTurnId !== null &&
          (await hasActiveTurnDedupD1(env.DB, {
            userId: auth.user.id,
            periodKey: quotaSpec.periodKey,
            metric: quotaSpec.metric,
            turnId: dedupTurnId,
            maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
          }));
        if (!allowDedupContinuation) {
          return buildQuotaDeniedResponse(quotaSpec, currentUsed);
        }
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

    // Round-robin rotation across healthy pool, retrying up to 3 keys on 429/503/401/403 or network error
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

    for (let i = 0; i < ordered.length; i++) {
      const chosen = ordered[i];
      let upstream: Response;
      try {
        upstream = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': chosen.apiKey,
          },
          body: serializedPayload,
          signal: AbortSignal.timeout(45_000),
        });
      } catch {
        // Network failure / timeout: NEVER deduct quota; retry next pool key or return 502
        if (i === ordered.length - 1) {
          return jsonResponse(
            { error: 'Kết nối tới máy chủ Gemini tạm thời gián đoạn. Vui lòng thử lại.' },
            502
          );
        }
        continue;
      }

      if (upstream.ok) {
        // Commit quota ONLY upon successful upstream response (`res.ok`).
        // Aoede multi-clause turns deduplicate atomically via `quota_turn_dedup` inside ONE `db.batch()`.
        let committedUsed: number | null = null;
        let wasDeduplicated = false;
        if (quotaSpec) {
          if (dedupTurnId) {
            const dedupRes = await consumeQuotaWithTurnDedupD1(env.DB, {
              userId: auth.user.id,
              periodKey: quotaSpec.periodKey,
              metric: quotaSpec.metric,
              turnId: dedupTurnId,
              maxLimit: quotaSpec.maxLimit,
              maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
            });
            if (!dedupRes.consumed) {
              await upstream.body?.cancel().catch(() => {});
              return buildQuotaDeniedResponse(quotaSpec, dedupRes.usedCount);
            }
            committedUsed = dedupRes.usedCount;
            wasDeduplicated = dedupRes.deduplicated;
          } else {
            const commitRes = await consumeQuotaAtomicD1(env.DB, {
              userId: auth.user.id,
              periodKey: quotaSpec.periodKey,
              metric: quotaSpec.metric,
              delta: 1,
              maxLimit: quotaSpec.maxLimit,
            });
            if (!commitRes.consumed) {
              await upstream.body?.cancel().catch(() => {});
              return buildQuotaDeniedResponse(quotaSpec, commitRes.usedCount);
            }
            committedUsed = commitRes.usedCount;
          }
        }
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
            'X-WordNest-Quota-Scope': resolvedScope,
            ...(quotaSpec && committedUsed !== null
              ? {
                  'X-WordNest-Quota-Used': String(committedUsed),
                  'X-WordNest-Quota-Limit': String(quotaSpec.maxLimit),
                  'X-WordNest-Quota-Dedup': wasDeduplicated ? '1' : '0',
                }
              : {}),
          },
        });
      }

      if (upstream.status === 429) {
        aiKeyCooldownUntil.set(chosen.id, Date.now() + 60_000);
      } else if (upstream.status === 401 || upstream.status === 403) {
        aiKeyCooldownUntil.set(chosen.id, Date.now() + 600_000);
      }

      const retryable =
        upstream.status === 429 ||
        upstream.status === 503 ||
        upstream.status === 401 ||
        upstream.status === 403;
      if (!retryable || i === ordered.length - 1) {
        await upstream.body?.cancel().catch(() => {});
        const safeStatus = upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502;
        const safeMessage =
          safeStatus === 429
            ? 'Hệ thống AI đang bận, vui lòng thử lại sau ít giây.'
            : safeStatus === 400
              ? 'Yêu cầu gửi tới AI không hợp lệ.'
              : 'Dịch vụ AI tạm thời gián đoạn, vui lòng thử lại sau.';
        return jsonResponse(
          {
            error: safeMessage,
            code: `UPSTREAM_GEMINI_${safeStatus}`,
          },
          safeStatus
        );
      }
      await upstream.body?.cancel().catch(() => {});
    }

    return jsonResponse({ error: 'Dịch vụ AI tạm thời gián đoạn, vui lòng thử lại sau.', code: 'UPSTREAM_GEMINI_502' }, 502);
  }

  // GET /public/ai/aoede-turn-active — Read-only check for active multi-clause Aoede turn deduplication
  // Allows Next.js Cloud Gateway instances to verify an already-charged `turnId` when quota is at maxLimit.
  if (request.method === 'GET' && url.pathname === '/public/ai/aoede-turn-active') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const periodKey = String(url.searchParams.get('periodKey') || '').trim().slice(0, 40);
    const turnId = String(url.searchParams.get('turnId') || '').trim().slice(0, 80);
    if (!periodKey || !turnId) {
      return jsonResponse({ ok: false, active: false, error: 'Missing periodKey or turnId' }, 400);
    }

    await ensureCommercialTables(env.DB);
    const active = await hasActiveTurnDedupD1(env.DB, {
      userId: auth.user.id,
      periodKey,
      metric: 'aoede_turns',
      turnId,
      maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
    });
    return jsonResponse({ ok: true, active });
  }

  // POST /public/ai/usage — Authenticated token telemetry bound to caller's userId
  // Security (T8-16): ALWAYS generate server-side UUID and use plain INSERT (never accept client id / INSERT OR REPLACE)
  if (request.method === 'POST' && url.pathname === '/public/ai/usage') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const usageRateKey = `ai_usage_log::${auth.user.id}`;
    const usageRl = await checkRateLimitPersistent(env.DB, usageRateKey, 60);
    if (!usageRl.allowed) {
      return jsonResponse(
        { error: 'Ghi nhận telemetry quá nhanh.' },
        429,
        { 'Retry-After': String(usageRl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(env.DB, usageRateKey, 60_000);

    await ensureAiUsageTable(env.DB);
    const ev = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!ev) return jsonResponse({ error: 'Invalid telemetry payload' }, 400);

    const id = `tok_${crypto.randomUUID()}`;
    const endpoint = String(ev.endpoint || 'exam-tutor').slice(0, 48);
    const model = String(ev.model || 'gemini').slice(0, 64);
    const clampTokens = (v: unknown) => Math.max(0, Math.min(250_000, Math.floor(Number(v) || 0)));
    const clampLatency = (v: unknown) => Math.max(0, Math.min(600_000, Math.floor(Number(v) || 0)));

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
        clampTokens(ev.promptTokens),
        clampTokens(ev.completionTokens),
        clampTokens(ev.totalTokens),
        clampLatency(ev.latencyMs),
        new Date().toISOString()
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
      // Enforce exam entitlement on cached exam transcripts so Free accounts cannot read paid exams
      const examKeyMatch = key.match(/^(?:transcript|knowledge|exam):([a-z0-9_-]+)(?::|$)/i);
      const effectiveTier = resolveEffectivePlanTierWorker(auth.user);
      if (
        effectiveTier === 'free' &&
        examKeyMatch &&
        !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examKeyMatch[1])
      ) {
        return jsonResponse(
          { error: 'Nội dung này yêu cầu gói Tự Học trở lên.', requiredTier: 'self_study' },
          403
        );
      }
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
      const scopeErr = requireWorkerAdminScope(adminWriteAuth, ['sys_ops', 'content_ops']);
      if (scopeErr) return scopeErr;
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
  // GET / POST / PATCH / DELETE /api/ai-keys (Shared Gemini API Key Pool — Admin sys_ops/owner only)
  if (url.pathname === '/api/ai-keys' || /^\/api\/ai-keys\/([^/]+)$/.test(url.pathname)) {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'sys_ops');
    if (scopeErr) return scopeErr;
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
    const scopeErr = requireWorkerAdminScope(
      adminAuth,
      request.method === 'GET' ? ['sys_ops', 'billing_ops'] : 'sys_ops'
    );
    if (scopeErr) return scopeErr;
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

  // GET /api/ai-usage/summary — Uncapped SQL GROUP BY rollup for today / last7Days / last30Days / allTime
  if (request.method === 'GET' && url.pathname === '/api/ai-usage/summary') {
    const scopeErr = requireWorkerAdminScope(adminAuth, ['sys_ops', 'billing_ops']);
    if (scopeErr) return scopeErr;
    await ensureAiUsageTable(env.DB);

    const now = new Date();
    const vnOffsetMs = 7 * 60 * 60 * 1000;
    const vnNow = new Date(now.getTime() + vnOffsetMs);
    const todayStartIso = new Date(
      Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()) - vnOffsetMs
    ).toISOString();
    const last7DaysStartIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const last30DaysStartIso = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const queryWindowRollup = async (sinceIso: string | null) => {
      const groupedSql = sinceIso
        ? `SELECT
             endpoint,
             model,
             COUNT(*) AS requests,
             COUNT(DISTINCT user_id) AS unique_users,
             COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
             COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
             COALESCE(SUM(total_tokens), 0) AS total_tokens,
             COALESCE(SUM(latency_ms), 0) AS total_latency_ms
           FROM ai_usage_logs
           WHERE created_at >= ?
           GROUP BY endpoint, model
           ORDER BY total_tokens DESC`
        : `SELECT
             endpoint,
             model,
             COUNT(*) AS requests,
             COUNT(DISTINCT user_id) AS unique_users,
             COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
             COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
             COALESCE(SUM(total_tokens), 0) AS total_tokens,
             COALESCE(SUM(latency_ms), 0) AS total_latency_ms
           FROM ai_usage_logs
           GROUP BY endpoint, model
           ORDER BY total_tokens DESC`;

      const usersSql = sinceIso
        ? 'SELECT COUNT(DISTINCT user_id) AS unique_users FROM ai_usage_logs WHERE created_at >= ?'
        : 'SELECT COUNT(DISTINCT user_id) AS unique_users FROM ai_usage_logs';

      const [groupedRes, usersRow] = await Promise.all([
        (sinceIso ? env.DB.prepare(groupedSql).bind(sinceIso) : env.DB.prepare(groupedSql)).all(),
        (sinceIso ? env.DB.prepare(usersSql).bind(sinceIso) : env.DB.prepare(usersSql)).first<{
          unique_users?: number;
        }>(),
      ]);

      let totalRequests = 0;
      let totalPromptTokens = 0;
      let totalCompletionTokens = 0;
      let totalTokens = 0;
      let totalLatencyMs = 0;

      const byEndpointModel = groupedRes.results.map((r) => {
        const requests = Number(r.requests) || 0;
        const promptTokens = Number(r.prompt_tokens) || 0;
        const completionTokens = Number(r.completion_tokens) || 0;
        const tokens = Number(r.total_tokens) || 0;
        const sumLatencyMs = Number(r.total_latency_ms) || 0;
        totalRequests += requests;
        totalPromptTokens += promptTokens;
        totalCompletionTokens += completionTokens;
        totalTokens += tokens;
        totalLatencyMs += sumLatencyMs;
        return {
          endpoint: String(r.endpoint || 'unknown'),
          model: String(r.model || 'unknown'),
          requests,
          uniqueUsers: Number(r.unique_users) || 0,
          promptTokens,
          completionTokens,
          totalTokens: tokens,
          avgLatencyMs: requests > 0 ? Math.round(sumLatencyMs / requests) : 0,
        };
      });

      return {
        sinceIso,
        totals: {
          requests: totalRequests,
          uniqueUsers: Number(usersRow?.unique_users) || 0,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          totalTokens,
          avgLatencyMs: totalRequests > 0 ? Math.round(totalLatencyMs / totalRequests) : 0,
        },
        byEndpointModel,
      };
    };

    const [today, last7Days, last30Days, allTime] = await Promise.all([
      queryWindowRollup(todayStartIso),
      queryWindowRollup(last7DaysStartIso),
      queryWindowRollup(last30DaysStartIso),
      queryWindowRollup(null),
    ]);

    return jsonResponse({
      ok: true,
      generatedAt: now.toISOString(),
      source: 'd1_sql_group_by',
      windows: {
        today,
        last7Days,
        last30Days,
        allTime,
      },
    });
  }

  // GET / PUT /api/cache/exam-knowledge — Server-to-server D1 cache for extracted transcripts
  if (url.pathname === '/api/cache/exam-knowledge') {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'sys_ops');
    if (scopeErr) return scopeErr;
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
