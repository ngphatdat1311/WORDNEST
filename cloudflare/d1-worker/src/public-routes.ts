import crypto from 'node:crypto';
import {
  normalizePlanTier,
  parseUserAgentDeviceInfo,
} from '../../../src/lib/shared-auth-core.ts';
import {
  FREE_PLAN_MAX_CUSTOM_LESSONS,
  FREE_PLAN_MAX_FSRS_WORDS,
  getMaxActiveDevicesForTier,
} from '../../../src/lib/shared-entitlements-core.ts';
import { detectPlanTierSwitch } from '../../../src/lib/shared-payos-core.ts';
import {
  applyMaintenanceEnvOverride,
  DEFAULT_MAINTENANCE_CONFIG,
  normalizeMaintenanceConfig,
  toPublicMaintenanceStatus,
} from '../../../src/lib/maintenance-mode.ts';
import { handlePublicAiRoutes } from './ai-routes.ts';
import { handlePublicAuthRoutes } from './auth-routes.ts';
import {
  ADMIN_MAX_ACTIVE_DEVICES,
  authenticateBearerUser,
  authErrorResponse,
  checkAiProxyUserRateLimit,
  checkRateLimitPersistent,
  computeNextExpirationIsoWorker,
  consumeQuotaAtomicD1,
  getClientIp,
  jsonResponse,
  mapDeviceRow,
  mapProgressRow,
  mapUserRow,
  ProgressPayloadError,
  recordRateFailurePersistent,
  renderPayosReturnHtmlResponse,
  resolveEffectivePlanTierWorker,
  summarizeProgressPayload,
  toPublicUser,
  upsertUserDeviceD1,
  writeAuditLogSafe,
} from './helpers.ts';
import {
  handlePublicBillingCheckout,
  handlePublicBillingOrderStatus,
} from './payos-routes.ts';
import { ensureAppSettingsTable, ensureCommercialTables } from './schema.ts';
import {
  ALLOWED_FEEDBACK_REASONS,
  ALLOWED_QUOTA_METRICS,
  MAX_PUBLIC_FEEDBACK_PER_WINDOW,
  MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW,
  MAX_PUBLIC_WAITLIST_PER_WINDOW,
  resolveMaxProgressBytes,
  type Env,
  type ExecutionContext,
  type PlanTier,
} from './types.ts';

export async function handlePublicRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  try {
    const authRes = await handlePublicAuthRoutes(request, url, env, ctx);
    if (authRes) return authRes;

    const aiRes = await handlePublicAiRoutes(request, url, env, ctx);
    if (aiRes) return aiRes;

    // GET / PUT /public/progress (Strictly scoped to authenticated user!)
    if (url.pathname === '/public/progress') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);

      if (request.method === 'GET') {
        const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
          .bind(auth.user.id)
          .first();
        return jsonResponse({ ok: true, progress: row ? mapProgressRow(row) : null });
      }

      if (request.method === 'PUT') {
        const maxProgressBytes = resolveMaxProgressBytes(env);
        const rawEnvelopeLimit = maxProgressBytes + 64 * 1024;
        const declaredLen = Number(request.headers.get('content-length') || '0');
        if (Number.isFinite(declaredLen) && declaredLen > rawEnvelopeLimit) {
          return jsonResponse(
            {
              error: `Dữ liệu tiến độ vượt quá giới hạn ${Math.round(maxProgressBytes / 1024)}KB.`,
              code: 'PAYLOAD_TOO_LARGE',
              maxBytes: maxProgressBytes,
            },
            413
          );
        }

        const body = (await request.json().catch(() => null)) as {
          payload?: unknown;
          expectedUpdatedAt?: string | null;
        } | null;
        if (!body || !body.payload) {
          return jsonResponse({ error: 'Thiếu dữ liệu payload để đồng bộ.' }, 400);
        }
        const hasExpected =
          Object.prototype.hasOwnProperty.call(body, 'expectedUpdatedAt') &&
          body.expectedUpdatedAt !== undefined;
        if (
          hasExpected &&
          body.expectedUpdatedAt !== null &&
          typeof body.expectedUpdatedAt !== 'string'
        ) {
          return jsonResponse({ error: 'Tham số expectedUpdatedAt không hợp lệ.' }, 400);
        }

        const strictCasFlag = String(env.STRICT_PROGRESS_CAS || '').trim().toLowerCase();
        const strictCas = strictCasFlag === '1' || strictCasFlag === 'true';
        if (!hasExpected && strictCas) {
          return jsonResponse(
            {
              error: 'Thiếu tham số expectedUpdatedAt (chế độ STRICT_PROGRESS_CAS đang bật).',
              code: 'MISSING_EXPECTED_UPDATED_AT',
            },
            400
          );
        }

        let summary;
        try {
          summary = summarizeProgressPayload(body.payload, maxProgressBytes);
        } catch (err) {
          if (err instanceof ProgressPayloadError) {
            return jsonResponse(
              {
                error: err.message,
                code: err.code,
                ...(err.maxBytes !== undefined ? { maxBytes: err.maxBytes } : {}),
                ...(err.payloadBytes !== undefined ? { payloadBytes: err.payloadBytes } : {}),
              },
              err.status
            );
          }
          return jsonResponse(
            { error: 'Dữ liệu tiến độ không hợp lệ.', code: 'INVALID_PAYLOAD' },
            400
          );
        }

        // Security P1 guard: mirror Free-tier FSRS & Custom Lesson caps directly on Worker PUT /public/progress
        // (preserving grandfathered legacy counts already stored in D1).
        const effectivePlanTier = resolveEffectivePlanTierWorker(auth.user);
        if (effectivePlanTier === 'free') {
          const existingCounts = await env.DB.prepare(
            'SELECT words_count, lessons_count FROM user_progress WHERE user_id = ?'
          )
            .bind(auth.user.id)
            .first<{ words_count?: number; lessons_count?: number }>();
          const existingWords = Math.max(0, Number(existingCounts?.words_count || 0));
          const existingLessons = Math.max(0, Number(existingCounts?.lessons_count || 0));
          const allowedWords = Math.max(FREE_PLAN_MAX_FSRS_WORDS, existingWords);
          const allowedLessons = Math.max(FREE_PLAN_MAX_CUSTOM_LESSONS, existingLessons);
          if (summary.wordsCount > allowedWords) {
            return jsonResponse(
              {
                error: `Gói Trải Nghiệm giới hạn tối đa ${FREE_PLAN_MAX_FSRS_WORDS} từ vựng FSRS đồng bộ đám mây. Nâng cấp gói Tự Học để lưu không giới hạn.`,
                code: 'FREE_TIER_QUOTA_EXCEEDED',
                quotaType: 'fsrs_words',
                limit: FREE_PLAN_MAX_FSRS_WORDS,
                current: summary.wordsCount,
                upgradeUrl: '/bang-gia',
              },
              403
            );
          }
          if (summary.lessonsCount > allowedLessons) {
            return jsonResponse(
              {
                error: `Gói Trải Nghiệm giới hạn tối đa ${FREE_PLAN_MAX_CUSTOM_LESSONS} bài Nghe YouTube tự tạo. Nâng cấp gói Tự Học để lưu không giới hạn.`,
                code: 'FREE_TIER_QUOTA_EXCEEDED',
                quotaType: 'custom_lessons',
                limit: FREE_PLAN_MAX_CUSTOM_LESSONS,
                current: summary.lessonsCount,
                upgradeUrl: '/bang-gia',
              },
              403
            );
          }
        }

        const expectedUpdatedAt = hasExpected ? (body.expectedUpdatedAt ?? null) : undefined;
        const prevMs =
          typeof expectedUpdatedAt === 'string' && Number.isFinite(Date.parse(expectedUpdatedAt))
            ? Date.parse(expectedUpdatedAt)
            : 0;
        const now = new Date(Math.max(Date.now(), prevMs > 0 ? prevMs + 1 : 0)).toISOString();

        if (hasExpected) {
          const writeRes =
            expectedUpdatedAt === null
              ? await env.DB.prepare(
                  `INSERT OR IGNORE INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                )
                  .bind(
                    auth.user.id,
                    summary.payloadJson,
                    summary.wordsCount,
                    summary.examsCount,
                    summary.lessonsCount,
                    summary.streakCount,
                    summary.payloadBytes,
                    now
                  )
                  .run()
              : await env.DB.prepare(
                  `UPDATE user_progress
                   SET payload_json = ?,
                       words_count = ?,
                       exams_count = ?,
                       lessons_count = ?,
                       streak_count = ?,
                       payload_bytes = ?,
                       updated_at = ?
                   WHERE user_id = ? AND updated_at = ?`
                )
                  .bind(
                    summary.payloadJson,
                    summary.wordsCount,
                    summary.examsCount,
                    summary.lessonsCount,
                    summary.streakCount,
                    summary.payloadBytes,
                    now,
                    auth.user.id,
                    expectedUpdatedAt
                  )
                  .run();

          if (Number(writeRes.meta?.changes ?? 0) !== 1) {
            const currentRow = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
              .bind(auth.user.id)
              .first();
            const currentProgress = currentRow ? mapProgressRow(currentRow) : null;
            let currentPayload: unknown = null;
            if (currentProgress?.payloadJson) {
              try {
                currentPayload = JSON.parse(currentProgress.payloadJson);
              } catch {
                currentPayload = null;
              }
            }
            return jsonResponse(
              {
                error: 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.',
                conflict: true,
                updatedAt: currentProgress?.updatedAt ?? null,
                payloadJson: currentProgress?.payloadJson ?? null,
                payload: currentPayload,
              },
              409
            );
          }
        } else {
          // MR-07 (D6): Preserve backward compatibility for legacy clients omitting expectedUpdatedAt,
          // emitting a structured soft warning telemetry entry instead of rejecting.
          console.warn(
            JSON.stringify({
              level: 'warn',
              event: 'progress_cas_omitted',
              route: 'PUT /public/progress',
              userId: auth.user.id,
              payloadBytes: summary.payloadBytes,
              strictMode: false,
            })
          );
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
              auth.user.id,
              summary.payloadJson,
              summary.wordsCount,
              summary.examsCount,
              summary.lessonsCount,
              summary.streakCount,
              summary.payloadBytes,
              now
            )
            .run();
        }

        return jsonResponse(
          {
            ok: true,
            progress: {
              userId: auth.user.id,
              ...summary,
              updatedAt: now,
            },
          },
          200,
          hasExpected ? {} : { 'X-WordNest-CAS-Warning': 'missing-expected-updated-at' }
        );
      }
    }

    // GET / POST /public/commercial/quota — Strictly bound to auth.user.id (Desktop Zero-Secret Mode)
    if (url.pathname === '/public/commercial/quota') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);
      await ensureCommercialTables(env.DB);

      if (request.method === 'GET') {
        const periodKey = String(url.searchParams.get('periodKey') || '').trim().slice(0, 64);
        const metric = String(url.searchParams.get('metric') || 'tutor_turns').trim();
        if (!periodKey) return jsonResponse({ error: 'Missing periodKey' }, 400);
        if (!ALLOWED_QUOTA_METRICS.has(metric)) {
          return jsonResponse({ error: 'Invalid quota metric' }, 400);
        }
        const row = await env.DB.prepare(
          'SELECT used_count, updated_at FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
        )
          .bind(auth.user.id, periodKey, metric)
          .first<{ used_count?: number; updated_at?: string }>();
        return jsonResponse({
          ok: true,
          usedCount: Number(row?.used_count || 0),
          updatedAt: row?.updated_at || null,
        });
      }

      if (request.method === 'POST') {
        const rate = checkAiProxyUserRateLimit(auth.user.id, auth.user.role === 'admin');
        if (!rate.allowed) {
          return jsonResponse(
            { error: 'Bạn thao tác quá nhanh, vui lòng chờ vài giây rồi thử lại.' },
            429,
            { 'Retry-After': String(rate.retryAfterSec) }
          );
        }
        const q = (await request.json().catch(() => null)) as {
          periodKey?: string;
          metric?: string;
          delta?: number;
          maxLimit?: number;
          turnId?: string;
          maxClausesPerTurn?: number;
        } | null;
        const periodKey = String(q?.periodKey || '').trim().slice(0, 64);
        const metric = String(q?.metric || 'tutor_turns').trim();
        const delta = Math.max(1, Math.min(20, Math.round(Number(q?.delta) || 1)));
        const turnId = typeof q?.turnId === 'string' ? q.turnId.trim().slice(0, 128) : '';
        if (!periodKey) return jsonResponse({ error: 'Missing periodKey' }, 400);
        if (!ALLOWED_QUOTA_METRICS.has(metric)) {
          return jsonResponse({ error: 'Invalid quota metric' }, 400);
        }
        // Security (AI-001): Clients must NEVER seed `quota_turn_dedup` via /public/commercial/quota.
        // Only POST /public/ai/gemini may mint turn-dedup rows after server-side tier verification.
        if (turnId) {
          return jsonResponse(
            {
              error: 'turnId quota deduplication is managed exclusively by the AI proxy.',
              code: 'FORBIDDEN_TURN_SEED',
            },
            403
          );
        }
        if (typeof q?.maxLimit === 'number' && Number.isFinite(q.maxLimit)) {
          const atomic = await consumeQuotaAtomicD1(env.DB, {
            userId: auth.user.id,
            periodKey,
            metric,
            delta,
            maxLimit: Math.max(0, Math.floor(q.maxLimit)),
          });
          return jsonResponse({
            ok: true,
            consumed: atomic.consumed,
            usedCount: atomic.usedCount,
          });
        }
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, period_key, metric) DO UPDATE SET
             used_count = quota_counters.used_count + excluded.used_count,
             updated_at = excluded.updated_at`
        )
          .bind(auth.user.id, periodKey, metric, delta, now)
          .run();
        const row = await env.DB.prepare(
          'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
        )
          .bind(auth.user.id, periodKey, metric)
          .first<{ used_count?: number }>();
        return jsonResponse({
          ok: true,
          consumed: true,
          usedCount: Number(row?.used_count || delta),
        });
      }
    }

    // GET / PUT / DELETE /public/devices — Strictly bound to auth.user.id (tier-aware device limit — MR-26)
    if (url.pathname === '/public/devices') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);
      await ensureCommercialTables(env.DB);
      const maxDevices =
        auth.user.role === 'admin'
          ? ADMIN_MAX_ACTIVE_DEVICES
          : getMaxActiveDevicesForTier(resolveEffectivePlanTierWorker(auth.user));

      if (request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
        )
          .bind(auth.user.id)
          .all();
        return jsonResponse({
          ok: true,
          devices: results.map(mapDeviceRow),
          currentDeviceId: auth.payload.did || null,
          maxDevices,
        });
      }

      if (request.method === 'PUT') {
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        const deviceId = String(body?.id || body?.deviceId || auth.payload.did || '')
          .trim()
          .slice(0, 64);
        if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
        const parsedUa = parseUserAgentDeviceInfo(
          typeof body?.userAgent === 'string' && body.userAgent.trim()
            ? body.userAgent
            : request.headers.get('User-Agent') || ''
        );
        const result = await upsertUserDeviceD1(env.DB, {
          userId: auth.user.id,
          deviceId,
          deviceLabel: String(body?.deviceLabel || parsedUa.deviceLabel).trim().slice(0, 120),
          browser: String(body?.browser || parsedUa.browser).trim().slice(0, 60),
          os: String(body?.os || parsedUa.os).trim().slice(0, 60),
          sessionVersion:
            typeof body?.sessionVersion === 'string' ? body.sessionVersion.slice(0, 64) : null,
          maxDevices,
          createdAt: typeof body?.createdAt === 'string' ? body.createdAt : undefined,
        });
        return jsonResponse({
          ok: true,
          devices: result.devices,
          maxDevices,
          ...(result.evictedDevice ? { evictedDevice: result.evictedDevice } : {}),
        });
      }

      if (request.method === 'DELETE') {
        let deviceId = String(url.searchParams.get('deviceId') || '').trim();
        if (!deviceId) {
          const body = (await request.json().catch(() => null)) as { deviceId?: string } | null;
          deviceId = String(body?.deviceId || '').trim();
        }
        if (!deviceId) return jsonResponse({ error: 'Thiếu mã thiết bị cần đăng xuất.' }, 400);
        const now = new Date().toISOString();
        const updateRes = await env.DB.prepare(
          'UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL'
        )
          .bind(now, deviceId, auth.user.id)
          .run();
        const removed = Number(updateRes.meta?.changes ?? 0) > 0;
        if (removed) {
          ctx.waitUntil(
            writeAuditLogSafe(
              env.DB,
              auth.user.username,
              'revoke_device',
              auth.user.username,
              `Đăng xuất từ xa thiết bị (${deviceId}) qua Cloud Gateway.`
            )
          );
        }
        const { results } = await env.DB.prepare(
          'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
        )
          .bind(auth.user.id)
          .all();
        return jsonResponse({
          ok: true,
          removed,
          devices: results.map(mapDeviceRow),
        });
      }
    }

    // POST /public/feedback — Submit question feedback strictly bound to auth.user.id & auth.user.username
    if (request.method === 'POST' && url.pathname === '/public/feedback') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);

      const fbKey = `feedback::${auth.user.id}`;
      const fbRate = await checkRateLimitPersistent(env.DB, fbKey, MAX_PUBLIC_FEEDBACK_PER_WINDOW);
      if (!fbRate.allowed) {
        return jsonResponse(
          { error: `Bạn gửi báo lỗi quá nhanh. Vui lòng thử lại sau ${fbRate.retryAfterSec} giây.` },
          429,
          { 'Retry-After': String(fbRate.retryAfterSec || 60) }
        );
      }

      const rawText = await request.text();
      if (Buffer.byteLength(rawText, 'utf8') > 4 * 1024) {
        return jsonResponse({ error: 'Nội dung báo lỗi quá dài (tối đa 4 KB).' }, 413);
      }
      let fb: Record<string, unknown> | null = null;
      try {
        fb = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        fb = null;
      }
      const examId = String(fb?.examId || '').trim().slice(0, 120);
      if (!examId) {
        return jsonResponse({ error: 'Thiếu thông tin mã đề thi.' }, 400);
      }

      await recordRateFailurePersistent(env.DB, fbKey);
      await ensureCommercialTables(env.DB);

      const id =
        typeof fb?.id === 'string' && /^qfb_[a-zA-Z0-9_-]{6,40}$/.test(fb.id.trim())
          ? fb.id.trim()
          : `qfb_${crypto.randomBytes(6).toString('hex')}`;
      const rawReason = String(fb?.reason || 'other').trim();
      const reason = ALLOWED_FEEDBACK_REASONS.has(rawReason) ? rawReason : 'other';
      const questionNumber =
        typeof fb?.questionNumber === 'number' && Number.isFinite(fb.questionNumber)
          ? Math.max(0, Math.round(fb.questionNumber))
          : 0;
      const now = new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO question_feedback (id, user_id, username, exam_id, exam_title, question_id, question_number, reason, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
      )
        .bind(
          id,
          auth.user.id,
          auth.user.username,
          examId,
          fb?.examTitle ? String(fb.examTitle).trim().slice(0, 200) : null,
          fb?.questionId ? String(fb.questionId).trim().slice(0, 80) : null,
          questionNumber,
          reason,
          String(fb?.note || '').trim().slice(0, 600),
          now
        )
        .run();

      return jsonResponse(
        {
          ok: true,
          id,
          userId: auth.user.id,
          username: auth.user.username,
        },
        201
      );
    }

    // GET /public/billing/return & GET /public/billing/return/cancel (MR-34 / D5 & C3)
    // Unauthenticated, informational-only HTML landing pages (ZERO DB mutations, ZERO entitlement fulfillment).
    // NOTE: `workers.dev` PayOS returnUrl/cancelUrl compatibility is UNVERIFIED / NEEDS VALIDATION.
    if (
      request.method === 'GET' &&
      (url.pathname === '/public/billing/return' || url.pathname === '/public/billing/return/cancel')
    ) {
      const mode = url.pathname.endsWith('/cancel') ? 'cancel' : 'return';
      return renderPayosReturnHtmlResponse(mode, url.searchParams);
    }

    // POST /public/billing/checkout — Authenticated Write-Ahead PayOS VietQR & 100% coupon checkout
    if (request.method === 'POST' && url.pathname === '/public/billing/checkout') {
      return handlePublicBillingCheckout(request, env, ctx);
    }

    // GET /public/billing/orders — Strictly caller's own orders
    if (request.method === 'GET' && url.pathname === '/public/billing/orders') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);
      await ensureCommercialTables(env.DB);
      const { results } = await env.DB.prepare(
        'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
      )
        .bind(auth.user.id)
        .all();
      return jsonResponse({ ok: true, orders: results });
    }

    // GET /public/billing/orders/:orderCode — Strictly caller's own order + live PayOS rescue
    const publicOrderMatch = url.pathname.match(/^\/public\/billing\/orders\/([^/]+)$/);
    if (publicOrderMatch && request.method === 'GET') {
      return handlePublicBillingOrderStatus(request, publicOrderMatch[1], env, ctx);
    }

    // POST /public/billing/redeem-club — Single-batch atomic club activation redemption (MR-22 & MR-23)
    if (request.method === 'POST' && url.pathname === '/public/billing/redeem-club') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);

      const redeemKey = `redeem-club::${auth.user.id}`;
      const redeemRate = await checkRateLimitPersistent(
        env.DB,
        redeemKey,
        MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW
      );
      if (!redeemRate.allowed) {
        return jsonResponse(
          {
            ok: false,
            error: `Bạn thử nhập mã quá nhanh. Vui lòng chờ ${redeemRate.retryAfterSec} giây.`,
          },
          429,
          { 'Retry-After': String(redeemRate.retryAfterSec || 60) }
        );
      }

      const rawRedeemBody = await request.text();
      if (rawRedeemBody.length > 16 * 1024) {
        return jsonResponse({ ok: false, error: 'Dữ liệu yêu cầu quá lớn.' }, 413);
      }
      let body: {
        code?: string;
        confirmPlanSwitch?: boolean;
        acknowledgePlanSwitch?: boolean;
      } | null = null;
      try {
        body = JSON.parse(rawRedeemBody) as {
          code?: string;
          confirmPlanSwitch?: boolean;
          acknowledgePlanSwitch?: boolean;
        };
      } catch {
        body = null;
      }
      const cleanCode = String(body?.code || '').trim().toUpperCase();
      if (!cleanCode) {
        return jsonResponse({ ok: false, error: 'Vui lòng nhập mã kích hoạt Lớp / CLB.' }, 400);
      }

      await recordRateFailurePersistent(env.DB, redeemKey);
      await ensureCommercialTables(env.DB);

      const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(cleanCode).first();
      if (!row) {
        return jsonResponse(
          {
            ok: false,
            error: 'Mã kích hoạt không tồn tại. Vui lòng kiểm tra lại với Ban Chủ Nhiệm CLB.',
          },
          404
        );
      }
      if (String(row.kind) !== 'club_activation') {
        return jsonResponse(
          {
            ok: false,
            error: 'Đây là mã giảm giá đơn hàng — vui lòng áp dụng ở bước thanh toán VietQR.',
          },
          400
        );
      }
      if (!Number(row.active)) {
        return jsonResponse({ ok: false, error: 'Mã ưu đãi đã tạm ngưng.' }, 400);
      }
      const nowMs = Date.now();
      if (row.expires_at) {
        const expMs = Date.parse(String(row.expires_at));
        if (!Number.isFinite(expMs) || expMs < nowMs) {
          return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết hạn.' }, 400);
        }
      }

      // MR-22: Early per-user redemption check returning HTTP 409 COUPON_ALREADY_REDEEMED
      const priorRedemption = await env.DB.prepare(
        'SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1'
      )
        .bind(cleanCode, auth.user.id)
        .first<{ code?: string }>();
      if (priorRedemption) {
        return jsonResponse(
          {
            ok: false,
            code: 'COUPON_ALREADY_REDEEMED',
            error: `Bạn đã kích hoạt mã CLB "${cleanCode}" trước đó rồi.`,
          },
          409
        );
      }

      if (Number(row.used_count) >= Number(row.max_uses)) {
        return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' }, 409);
      }

      const rawTier = normalizePlanTier(row.grant_plan_tier);
      const targetTier: Exclude<PlanTier, 'free'> = rawTier === 'free' ? 'club' : rawTier;
      const durationDays = Math.max(1, Number(row.grant_duration_days) || 30);
      const clubName = row.club_name ? String(row.club_name) : null;

      // BE-04: Cross-tier switch / downgrade confirmation guard before mutating DB
      const switchCheck = detectPlanTierSwitch(
        auth.user.planTier,
        auth.user.planExpiresAt,
        targetTier,
        nowMs
      );
      if (switchCheck.requiresConfirmation) {
        const isPa3 = switchCheck.warningCode === 'PLAN_SWITCH_ACK_REQUIRED';
        const isConfirmed = isPa3
          ? body?.confirmPlanSwitch === true || body?.acknowledgePlanSwitch === true
          : body?.confirmPlanSwitch === true;
        if (!isConfirmed) {
          return jsonResponse(
            {
              ok: false,
              code: switchCheck.warningCode || 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
              requiresConfirmation: true,
              requiresAcknowledgement: true,
              isDowngrade: switchCheck.isDowngrade,
              currentPlanTier: switchCheck.currentPlanTier,
              targetPlanTier: switchCheck.targetPlanTier,
              remainingDays: switchCheck.remainingDays,
              error: switchCheck.warningMessage,
            },
            409
          );
        }
      }

      // MR-23 + BE-04: Unify subscription insert, per-user coupon_redemptions insert, coupon used_count increment,
      // optimistic-CAS user entitlement update, and rollback invariant guard inside ONE atomic `env.DB.batch()`,
      // with 1 clean retry if a concurrent paid order or redemption updated `users.plan_tier`/`plan_expires_at`.
      const MAX_CAS_ATTEMPTS = 2;
      let expiresAt = '';
      let batchResults: Array<{ success?: boolean; meta?: { changes?: number } }> = [];

      for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
        const liveUserRow = await env.DB.prepare(
          'SELECT plan_tier, plan_expires_at FROM users WHERE id = ?'
        )
          .bind(auth.user.id)
          .first<{ plan_tier?: string; plan_expires_at?: string | null }>();
        const expectedPlanTier = liveUserRow
          ? normalizePlanTier(liveUserRow.plan_tier)
          : auth.user.planTier;
        const expectedPlanExpiresAt = liveUserRow
          ? liveUserRow.plan_expires_at
            ? String(liveUserRow.plan_expires_at)
            : ''
          : auth.user.planExpiresAt || '';

        const attemptNowMs = attempt === 0 ? nowMs : Math.max(nowMs + 1, Date.now());
        const nowIso = new Date(attemptNowMs).toISOString();
        expiresAt = computeNextExpirationIsoWorker(
          expectedPlanTier,
          expectedPlanExpiresAt || null,
          targetTier,
          durationDays,
          attemptNowMs
        );
        const subId = `sub_${crypto.randomBytes(8).toString('hex')}`;

        try {
          batchResults = await env.DB.batch<{ success?: boolean; meta?: { changes?: number } }>([
            // 0. Insert subscription ONLY when coupon is valid, user exists, and user has not redeemed yet
            env.DB.prepare(
              `INSERT INTO subscriptions (
                 id, user_id, plan_tier, status, started_at, expires_at,
                 source_order_id, club_name, created_at, updated_at
               )
               SELECT ?, ?, ?, 'active', ?, ?, NULL, ?, ?, ?
                WHERE EXISTS (
                  SELECT 1 FROM coupons
                   WHERE code = ?
                     AND kind = 'club_activation'
                     AND active = 1
                     AND used_count < max_uses
                     AND (expires_at IS NULL OR datetime(expires_at) >= datetime(?))
                )
                  AND EXISTS (SELECT 1 FROM users WHERE id = ?)
                  AND NOT EXISTS (SELECT 1 FROM coupon_redemptions WHERE code = ? AND user_id = ?)`
            ).bind(
              subId,
              auth.user.id,
              targetTier,
              nowIso,
              expiresAt,
              clubName,
              nowIso,
              nowIso,
              cleanCode,
              nowIso,
              auth.user.id,
              cleanCode,
              auth.user.id
            ),
            // 1. Insert per-user redemption row (enforces PRIMARY KEY (code, user_id) atomically)
            env.DB.prepare(
              `INSERT INTO coupon_redemptions (code, user_id, order_id, redeemed_at)
               SELECT ?, ?, NULL, ?
                WHERE EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND user_id = ?)`
            ).bind(cleanCode, auth.user.id, nowIso, subId, auth.user.id),
            // 2. Increment coupons.used_count ONLY if THIS batch inserted subId and still under max_uses
            env.DB.prepare(
              `UPDATE coupons
                  SET used_count = used_count + 1
                WHERE code = ?
                  AND kind = 'club_activation'
                  AND active = 1
                  AND used_count < max_uses
                  AND (expires_at IS NULL OR datetime(expires_at) >= datetime(?))
                  AND EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND user_id = ?)`
            ).bind(cleanCode, nowIso, subId, auth.user.id),
            // 3. Update user entitlement ONLY if THIS batch inserted subId AND user tier/expiry unchanged (BE-04)
            env.DB.prepare(
              `UPDATE users
                  SET plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ?
                WHERE id = ?
                  AND plan_tier = ?
                  AND COALESCE(plan_expires_at, '') = ?
                  AND EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND user_id = ?)`
            ).bind(
              targetTier,
              expiresAt,
              clubName,
              nowIso,
              auth.user.id,
              expectedPlanTier,
              expectedPlanExpiresAt,
              subId,
              auth.user.id
            ),
            // 4. Atomic rollback invariant guard: abort entire batch via CHECK constraint if partial state occurs
            env.DB.prepare(
              `UPDATE subscriptions
                  SET status = CASE
                    WHEN id = ?
                     AND (
                       NOT EXISTS (SELECT 1 FROM coupon_redemptions WHERE code = ? AND user_id = ?)
                       OR NOT EXISTS (
                         SELECT 1 FROM users
                          WHERE id = ?
                            AND plan_tier = ?
                            AND plan_expires_at = ?
                            AND updated_at = ?
                       )
                     )
                    THEN '__ABORT_PARTIAL_CLUB_REDEEM__'
                    ELSE status
                  END
                WHERE id = ?`
            ).bind(
              subId,
              cleanCode,
              auth.user.id,
              auth.user.id,
              targetTier,
              expiresAt,
              nowIso,
              subId
            ),
          ]);
          break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (/UNIQUE constraint failed/i.test(msg) && /coupon_redemptions/i.test(msg)) {
            return jsonResponse(
              {
                ok: false,
                code: 'COUPON_ALREADY_REDEEMED',
                error: `Bạn đã kích hoạt mã CLB "${cleanCode}" trước đó rồi.`,
              },
              409
            );
          }
          if (attempt < MAX_CAS_ATTEMPTS - 1 && /CHECK constraint failed/i.test(msg)) {
            const freshRow = await env.DB.prepare(
              'SELECT plan_tier, plan_expires_at FROM users WHERE id = ?'
            )
              .bind(auth.user.id)
              .first<{ plan_tier?: string; plan_expires_at?: string | null }>();
            const freshTier = freshRow ? normalizePlanTier(freshRow.plan_tier) : null;
            const freshExp = freshRow?.plan_expires_at ? String(freshRow.plan_expires_at) : '';
            if (freshRow && (freshTier !== expectedPlanTier || freshExp !== expectedPlanExpiresAt)) {
              continue;
            }
          }
          return jsonResponse(
            {
              ok: false,
              code: 'REDEEM_ATOMIC_FAILED',
              error: 'Không thể kích hoạt mã CLB một cách nguyên tử. Vui lòng thử lại.',
            },
            409
          );
        }
      }

      const subChanges = Number(batchResults[0]?.meta?.changes ?? 0);
      const redemptionChanges = Number(batchResults[1]?.meta?.changes ?? 0);
      const couponChanges = Number(batchResults[2]?.meta?.changes ?? 0);
      const userChanges = Number(batchResults[3]?.meta?.changes ?? 0);

      if (subChanges === 0) {
        const redeemedNow = await env.DB.prepare(
          'SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1'
        )
          .bind(cleanCode, auth.user.id)
          .first();
        if (redeemedNow) {
          return jsonResponse(
            {
              ok: false,
              code: 'COUPON_ALREADY_REDEEMED',
              error: `Bạn đã kích hoạt mã CLB "${cleanCode}" trước đó rồi.`,
            },
            409
          );
        }
        return jsonResponse({ ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' }, 409);
      }

      if (subChanges !== 1 || redemptionChanges !== 1 || couponChanges !== 1 || userChanges !== 1) {
        return jsonResponse(
          {
            ok: false,
            code: 'REDEEM_PARTIAL_MISMATCH',
            error: 'Phát hiện số dòng cập nhật không đồng nhất khi kích hoạt mã CLB.',
          },
          409
        );
      }

      ctx.waitUntil(
        writeAuditLogSafe(
          env.DB,
          auth.user.username,
          'redeem_club_code',
          auth.user.username,
          `Kích hoạt mã CLB ${cleanCode} (${targetTier}, ${durationDays} ngày${clubName ? ` · ${clubName}` : ''}).`
        )
      );

      const freshUserRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(auth.user.id)
        .first();
      const freshUser = freshUserRow
        ? mapUserRow(freshUserRow)
        : { ...auth.user, planTier: targetTier, planExpiresAt: expiresAt, clubName };

      return jsonResponse({
        ok: true,
        planTier: targetTier,
        clubName,
        expiresAt,
        user: toPublicUser(freshUser),
      });
    }

    // GET /public/system-status — Non-sensitive public maintenance/banner/flags for Web & Desktop Cloud Gateway
    if (request.method === 'GET' && url.pathname === '/public/system-status') {
      await ensureAppSettingsTable(env.DB);
      const row = await env.DB.prepare('SELECT value_json, updated_at FROM app_settings WHERE key = ?')
        .bind('system_config_v1')
        .first<{ value_json?: string; updated_at?: string }>();
      let rawCfg: Record<string, unknown> | null = null;
      if (row?.value_json) {
        try {
          rawCfg = JSON.parse(String(row.value_json)) as Record<string, unknown>;
        } catch {
          rawCfg = null;
        }
      }
      const mmRaw =
        rawCfg?.maintenanceMode && typeof rawCfg.maintenanceMode === 'object'
          ? (rawCfg.maintenanceMode as Record<string, unknown>)
          : null;
      const effectiveMaintenance = applyMaintenanceEnvOverride(
        normalizeMaintenanceConfig(mmRaw, DEFAULT_MAINTENANCE_CONFIG),
        env
      );
      const publicMaintenance = toPublicMaintenanceStatus(effectiveMaintenance);

      let value: Record<string, unknown> | null = null;
      if (rawCfg || publicMaintenance.enabled) {
        const sb =
          rawCfg?.systemBanner && typeof rawCfg.systemBanner === 'object'
            ? (rawCfg.systemBanner as Record<string, unknown>)
            : {};
        const ff =
          rawCfg?.featureFlags && typeof rawCfg.featureFlags === 'object'
            ? (rawCfg.featureFlags as Record<string, unknown>)
            : {};
        // Security (SEC-003): Project only non-sensitive public fields (never expose updatedBy, limits, or allowAdminBypass)
        value = {
          maintenanceMode: publicMaintenance,
          systemBanner: {
            enabled: Boolean(sb.enabled),
            level:
              sb.level === 'warning' || sb.level === 'critical' ? sb.level : 'info',
            title: typeof sb.title === 'string' ? sb.title : '',
            message: typeof sb.message === 'string' ? sb.message : '',
            ctaLabel: typeof sb.ctaLabel === 'string' ? sb.ctaLabel : '',
            ctaUrl: typeof sb.ctaUrl === 'string' ? sb.ctaUrl : '',
          },
          featureFlags: {
            enableSelfSignup: ff.enableSelfSignup !== false,
            enableAiTutor: ff.enableAiTutor !== false,
            enablePayosCheckout: ff.enablePayosCheckout !== false,
            enableCommunityChat: ff.enableCommunityChat !== false,
            enableDesktopAutoUpdate: ff.enableDesktopAutoUpdate !== false,
          },
        };
      }
      const isMaintenanceFlow = publicMaintenance.active || publicMaintenance.upcoming;
      return jsonResponse(
        { ok: true, value, updatedAt: row?.updated_at || null },
        200,
        {
          'Cache-Control': isMaintenanceFlow
            ? 'private, no-store, max-age=0'
            : 'public, max-age=15',
        }
      );
    }

    // POST /public/waitlist — Public waitlist signup with persistent IP rate-limiting
    if (request.method === 'POST' && url.pathname === '/public/waitlist') {
      const ip = getClientIp(request);
      const wlKey = `waitlist::${ip}`;
      const wlRate = await checkRateLimitPersistent(env.DB, wlKey, MAX_PUBLIC_WAITLIST_PER_WINDOW);
      if (!wlRate.allowed) {
        return jsonResponse(
          { ok: false, error: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau giây lát.' },
          429,
          { 'Retry-After': String(wlRate.retryAfterSec || 60) }
        );
      }

      const rawText = await request.text();
      if (Buffer.byteLength(rawText, 'utf8') > 4 * 1024) {
        return jsonResponse({ ok: false, error: 'Dữ liệu đăng ký không hợp lệ.' }, 413);
      }
      let w: Record<string, unknown> | null = null;
      try {
        w = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        w = null;
      }
      const email = String(w?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ ok: false, error: 'Địa chỉ email chưa đúng định dạng.' }, 400);
      }

      await recordRateFailurePersistent(env.DB, wlKey);
      await ensureCommercialTables(env.DB);

      const existing = await env.DB.prepare('SELECT id FROM waitlist WHERE email = ?')
        .bind(email)
        .first<{ id?: string }>();
      const alreadyRegistered = Boolean(existing?.id);
      const id =
        existing?.id ||
        (typeof w?.id === 'string' && /^wl_[a-zA-Z0-9_-]{6,40}$/.test(w.id.trim())
          ? w.id.trim()
          : `wl_${crypto.randomBytes(6).toString('hex')}`);

      if (!alreadyRegistered) {
        const now = new Date().toISOString();
        const fullName = String(w?.fullName || '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 80);
        const targetTrack = String(w?.targetTrack || 'toeic_600').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 40) || 'toeic_600';
        const source = String(w?.source || 'landing').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 40) || 'landing';
        const rawNote = typeof w?.note === 'string'
          ? w.note.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]+/g, ' ').trim().slice(0, 600)
          : '';
        const note = rawNote || null;

        // INSERT OR IGNORE prevents unauthenticated conflict overwrites and never discloses stored PII.
        await env.DB.prepare(
          `INSERT OR IGNORE INTO waitlist (id, email, full_name, target_track, source, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(id, email, fullName, targetTrack, source, note, now)
          .run();
      }

      return jsonResponse(
        {
          ok: true,
          id,
          alreadyRegistered,
        },
        alreadyRegistered ? 200 : 201
      );
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  } catch (err) {
    // Log only safe diagnostic metadata (route path + error class name); NEVER return raw err.message or secrets
    console.error(
      `[Worker ${request.method} ${url.pathname}] Unexpected error:`,
      err instanceof Error ? err.name : 'UnknownError'
    );
    return jsonResponse({ ok: false, error: 'Internal Cloud Gateway error' }, 500);
  }
}
