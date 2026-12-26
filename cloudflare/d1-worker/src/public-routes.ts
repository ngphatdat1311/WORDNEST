import crypto from 'node:crypto';
import {
  MAX_ACTIVE_DEVICES_PER_USER,
  normalizePlanTier,
  parseUserAgentDeviceInfo,
} from '../../../src/lib/shared-auth-core.ts';
import { handlePublicAiRoutes } from './ai-routes.ts';
import { handlePublicAuthRoutes } from './auth-routes.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  computeNextExpirationIsoWorker,
  consumeQuotaAtomicD1,
  getClientIp,
  jsonResponse,
  mapDeviceRow,
  mapProgressRow,
  mapUserRow,
  recordRateFailurePersistent,
  summarizeProgressPayload,
  toPublicUser,
  upsertUserDeviceD1,
  writeAuditLogSafe,
} from './helpers.ts';
import { ensureCommercialTables } from './schema.ts';
import {
  ALLOWED_FEEDBACK_REASONS,
  ALLOWED_QUOTA_METRICS,
  MAX_ORDER_POLL_PER_WINDOW,
  MAX_PUBLIC_FEEDBACK_PER_WINDOW,
  MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW,
  MAX_PUBLIC_WAITLIST_PER_WINDOW,
  ORDER_POLL_WINDOW_MS,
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
        let summary;
        try {
          summary = summarizeProgressPayload(body.payload);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Dữ liệu tiến độ không hợp lệ.';
          return jsonResponse({ error: msg }, msg.includes('5MB') ? 413 : 400);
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

        return jsonResponse({
          ok: true,
          progress: {
            userId: auth.user.id,
            ...summary,
            updatedAt: now,
          },
        });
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
        const q = (await request.json().catch(() => null)) as {
          periodKey?: string;
          metric?: string;
          delta?: number;
          maxLimit?: number;
        } | null;
        const periodKey = String(q?.periodKey || '').trim().slice(0, 64);
        const metric = String(q?.metric || 'tutor_turns').trim();
        const delta = Math.max(1, Math.min(20, Math.round(Number(q?.delta) || 1)));
        if (!periodKey) return jsonResponse({ error: 'Missing periodKey' }, 400);
        if (!ALLOWED_QUOTA_METRICS.has(metric)) {
          return jsonResponse({ error: 'Invalid quota metric' }, 400);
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

    // GET / PUT / DELETE /public/devices — Strictly bound to auth.user.id (max 2 active devices)
    if (url.pathname === '/public/devices') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);
      await ensureCommercialTables(env.DB);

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
          maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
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
          maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
          createdAt: typeof body?.createdAt === 'string' ? body.createdAt : undefined,
        });
        return jsonResponse({
          ok: true,
          devices: result.devices,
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

    // GET /public/billing/orders/:orderCode — Strictly caller's own order (with persistent polling rate limit)
    const publicOrderMatch = url.pathname.match(/^\/public\/billing\/orders\/([^/]+)$/);
    if (publicOrderMatch && request.method === 'GET') {
      const auth = await authenticateBearerUser(request, env);
      if (!auth.ok) return authErrorResponse(auth);

      const pollKey = `order-poll::${auth.user.id}`;
      const pollRate = await checkRateLimitPersistent(env.DB, pollKey, MAX_ORDER_POLL_PER_WINDOW);
      if (!pollRate.allowed) {
        return jsonResponse(
          { error: 'Bạn kiểm tra đơn hàng quá nhanh. Vui lòng thử lại sau giây lát.' },
          429,
          { 'Retry-After': String(pollRate.retryAfterSec || 15) }
        );
      }
      await recordRateFailurePersistent(env.DB, pollKey, ORDER_POLL_WINDOW_MS);

      await ensureCommercialTables(env.DB);
      const orderCode = decodeURIComponent(publicOrderMatch[1]).trim();
      const row = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ? AND user_id = ?')
        .bind(orderCode, auth.user.id)
        .first();
      return jsonResponse({ ok: true, order: row || null });
    }

    // POST /public/billing/redeem-club — Atomic club activation code redemption bound to auth.user.id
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

      const body = (await request.json().catch(() => null)) as { code?: string } | null;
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
      const nowIso = new Date().toISOString();
      if (row.expires_at && String(row.expires_at) < nowIso) {
        return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết hạn.' }, 400);
      }
      if (Number(row.used_count) >= Number(row.max_uses)) {
        return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' }, 409);
      }

      const updateResult = await env.DB.prepare(
        `UPDATE coupons
            SET used_count = used_count + 1
          WHERE code = ?
            AND kind = 'club_activation'
            AND active = 1
            AND used_count < max_uses
            AND (expires_at IS NULL OR expires_at >= ?)`
      )
        .bind(cleanCode, nowIso)
        .run();
      if (Number(updateResult.meta?.changes ?? 0) !== 1) {
        return jsonResponse({ ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' }, 409);
      }

      const rawTier = normalizePlanTier(row.grant_plan_tier);
      const targetTier: Exclude<PlanTier, 'free'> = rawTier === 'free' ? 'club' : rawTier;
      const durationDays = Math.max(1, Number(row.grant_duration_days) || 30);
      const clubName = row.club_name ? String(row.club_name) : null;
      const expiresAt = computeNextExpirationIsoWorker(
        auth.user.planTier,
        auth.user.planExpiresAt,
        targetTier,
        durationDays
      );
      const subId = `sub_${crypto.randomBytes(6).toString('hex')}`;

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, club_name, created_at, updated_at)
           VALUES (?, ?, ?, 'active', ?, ?, NULL, ?, ?, ?)`
        ).bind(subId, auth.user.id, targetTier, nowIso, expiresAt, clubName, nowIso, nowIso),
        env.DB.prepare(
          'UPDATE users SET plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ? WHERE id = ?'
        ).bind(targetTier, expiresAt, clubName, nowIso, auth.user.id),
      ]);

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
      const now = new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO waitlist (id, email, full_name, target_track, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(email) DO UPDATE SET
           full_name = CASE WHEN excluded.full_name != '' THEN excluded.full_name ELSE waitlist.full_name END,
           target_track = excluded.target_track`
      )
        .bind(
          id,
          email,
          String(w?.fullName || '').trim().slice(0, 80),
          String(w?.targetTrack || 'toeic_600').trim().slice(0, 40),
          String(w?.source || 'landing').trim().slice(0, 40),
          now
        )
        .run();

      return jsonResponse({ ok: true, id, alreadyRegistered }, alreadyRegistered ? 200 : 201);
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal Cloud Gateway error' },
      500
    );
  }
}
