import crypto from 'node:crypto';
import { normalizePlanTier } from '../../../src/lib/shared-auth-core.ts';
import { getQuotaPeriodKeysCore } from '../../../src/lib/shared-entitlements-core.ts';
import {
  checkRateLimitPersistent,
  consumeQuotaAtomicD1,
  consumeQuotaWithTurnDedupD1,
  jsonResponse,
  mapDeviceRow,
  recordRateFailurePersistent,
  requireWorkerAdminScope,
  timingSafeEqualStr,
  upsertUserDeviceD1,
} from './helpers.ts';
import { ensureCommercialTables } from './schema.ts';
import {
  fulfillPaidOrderAtomicD1,
  reconcilePendingPayosOrdersWorker,
} from './payos-routes.ts';
import { MAX_OTP_VERIFY_PER_WINDOW, type AdminAuthResult, type Env } from './types.ts';

export async function handleCommercialRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth?: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/commercial/')) return null;

  await ensureCommercialTables(env.DB);

  // Enforce scoped Admin RBAC on direct `admin_bearer` calls
  if (adminAuth && adminAuth.mode === 'admin_bearer') {
    if (
      url.pathname.startsWith('/api/commercial/quota/user/') ||
      url.pathname === '/api/commercial/quota/reset'
    ) {
      const err = requireWorkerAdminScope(adminAuth, ['support', 'billing_ops']);
      if (err) return err;
    } else if (
      url.pathname.startsWith('/api/commercial/otps') ||
      url.pathname.startsWith('/api/commercial/quota')
    ) {
      return jsonResponse(
        {
          error: 'Endpoint nội bộ OTP/Quota chỉ chấp nhận xác thực máy chủ.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        403
      );
    } else if (url.pathname.startsWith('/api/commercial/devices/')) {
      const err = requireWorkerAdminScope(adminAuth, 'support');
      if (err) return err;
    } else if (
      url.pathname.startsWith('/api/commercial/question-feedback') ||
      url.pathname.startsWith('/api/commercial/feedback')
    ) {
      const err = requireWorkerAdminScope(adminAuth, 'content_ops');
      if (err) return err;
    } else if (
      url.pathname.startsWith('/api/commercial/orders') ||
      url.pathname.startsWith('/api/commercial/coupons') ||
      url.pathname.startsWith('/api/commercial/subscriptions') ||
      url.pathname.startsWith('/api/commercial/waitlist')
    ) {
      const err = requireWorkerAdminScope(adminAuth, 'billing_ops');
      if (err) return err;
    } else {
      const err = requireWorkerAdminScope(adminAuth, ['billing_ops', 'sys_ops']);
      if (err) return err;
    }
  }

  // GET /api/commercial/health
  if (request.method === 'GET' && url.pathname === '/api/commercial/health') {
    const tableNames = [
      'email_otps',
      'user_devices',
      'subscriptions',
      'orders',
      'coupons',
      'quota_counters',
      'question_feedback',
      'waitlist',
    ] as const;
    const rows = await Promise.all(
      tableNames.map((tbl) =>
        env.DB.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`)
          .first<{ cnt?: number }>()
          .then((row) => [tbl, Number(row?.cnt || 0)] as const)
      )
    );
    const counts: Record<string, number> = Object.fromEntries(rows);
    return jsonResponse({ ok: true, schemaVersion: 'v3.0-commercial', tables: counts });
  }

  // POST /api/commercial/otps
  if (request.method === 'POST' && url.pathname === '/api/commercial/otps') {
    const o = (await request.json()) as Record<string, unknown>;
    const normalizedEmail = String(o.email || '').trim().toLowerCase();
    const purpose = String(o.purpose || 'register');
    const createdAt = String(o.createdAt || new Date().toISOString());
    // Invalidate all prior unconsumed OTPs for (email, purpose) so older codes cannot be replayed
    await env.DB.batch([
      env.DB.prepare(
        'UPDATE email_otps SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL'
      ).bind(createdAt, normalizedEmail, purpose),
      env.DB.prepare(
        `INSERT INTO email_otps (id, email, purpose, code_hash, expires_at, attempts, consumed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        o.id,
        normalizedEmail,
        purpose,
        o.codeHash,
        o.expiresAt,
        0,
        null,
        createdAt
      ),
    ]);
    return jsonResponse({ ok: true }, 201);
  }

  // POST /api/commercial/otps/verify
  if (request.method === 'POST' && url.pathname === '/api/commercial/otps/verify') {
    const body = (await request.json()) as {
      email?: string;
      purpose?: string;
      codeHash?: string;
      maxAttempts?: number;
    };
    const email = String(body.email || '').trim().toLowerCase();
    const purpose = String(body.purpose || 'register');
    const codeHash = String(body.codeHash || '');
    const maxAttempts = Math.max(1, Math.min(10, Number(body.maxAttempts) || 5));

    const otpRateKey = `otp-verify::${email}::${purpose}`;
    const otpRate = await checkRateLimitPersistent(env.DB, otpRateKey, MAX_OTP_VERIFY_PER_WINDOW);
    if (!otpRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          reason: 'too_many_attempts',
          retryAfterSec: otpRate.retryAfterSec || 60,
        },
        429,
        { 'Retry-After': String(otpRate.retryAfterSec || 60) }
      );
    }

    const latest = await env.DB.prepare(
      `SELECT * FROM email_otps
       WHERE email = ? AND purpose = ? AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
      .bind(email, purpose)
      .first();
    if (!latest) return jsonResponse({ ok: false, reason: 'not_found' });
    const nowIso = new Date().toISOString();
    if (String(latest.expires_at) < nowIso) {
      return jsonResponse({ ok: false, reason: 'expired' });
    }
    const attemptsBefore = Number(latest.attempts || 0);
    if (attemptsBefore >= maxAttempts) {
      return jsonResponse({ ok: false, reason: 'too_many_attempts' });
    }
    // Atomic attempt increment BEFORE code comparison to block parallel brute-force race
    const attemptUpdate = await env.DB.prepare(
      `UPDATE email_otps
       SET attempts = attempts + 1
       WHERE id = ? AND consumed_at IS NULL AND attempts < ? AND expires_at >= ?`
    )
      .bind(latest.id, maxAttempts, nowIso)
      .run();
    if (Number(attemptUpdate.meta?.changes || 0) !== 1) {
      const fresh = await env.DB.prepare(
        'SELECT attempts, consumed_at, expires_at FROM email_otps WHERE id = ?'
      )
        .bind(latest.id)
        .first<{ attempts?: number; consumed_at?: string | null; expires_at?: string }>();
      if (!fresh || fresh.consumed_at) {
        return jsonResponse({ ok: false, reason: 'not_found' });
      }
      if (String(fresh.expires_at || '') < nowIso) {
        return jsonResponse({ ok: false, reason: 'expired' });
      }
      return jsonResponse({ ok: false, reason: 'too_many_attempts' });
    }
    if (!timingSafeEqualStr(String(latest.code_hash), codeHash)) {
      await recordRateFailurePersistent(env.DB, otpRateKey);
      return jsonResponse({
        ok: false,
        reason: 'invalid_code',
        attemptsRemaining: Math.max(0, maxAttempts - (attemptsBefore + 1)),
      });
    }
    // Atomic single-use consume + invalidate any other stale unconsumed OTPs for same (email, purpose)
    const consumeUpdate = await env.DB.prepare(
      'UPDATE email_otps SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL'
    )
      .bind(nowIso, latest.id)
      .run();
    if (Number(consumeUpdate.meta?.changes || 0) !== 1) {
      return jsonResponse({ ok: false, reason: 'not_found' });
    }
    await env.DB.prepare(
      'UPDATE email_otps SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL'
    )
      .bind(nowIso, email, purpose)
      .run();
    return jsonResponse({ ok: true, id: latest.id });
  }

  // GET / PUT / DELETE /api/commercial/devices/:userId
  const devMatch = url.pathname.match(/^\/api\/commercial\/devices\/([^/]+)$/);
  if (devMatch) {
    const userId = decodeURIComponent(devMatch[1]);
    if (adminAuth && adminAuth.mode === 'admin_bearer') {
      if (request.method === 'PUT') {
        return jsonResponse(
          { error: 'Endpoint ghi thiết bị nội bộ chỉ chấp nhận xác thực máy chủ.', code: 'ADMIN_SCOPE_DENIED' },
          403
        );
      }
      const targetUserRow = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?')
        .bind(userId)
        .first<{ id?: string; role?: string }>();
      if (targetUserRow?.role === 'admin' && targetUserRow.id !== adminAuth.user.id) {
        const ownerErr = requireWorkerAdminScope(adminAuth, 'owner');
        if (ownerErr) return ownerErr;
      }
    }
    if (request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
      )
        .bind(userId)
        .all();
      return jsonResponse({
        devices: results.map((r) => ({
          ...mapDeviceRow(r),
          sessionVersion: r.session_version ? String(r.session_version) : null,
        })),
      });
    }
    if (request.method === 'PUT') {
      const body = (await request.json()) as Record<string, unknown>;
      const deviceId = String(body.id || '').trim().slice(0, 64);
      if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
      const maxDevices = Math.max(1, Math.min(10, Number(body.maxDevices) || 2));
      const result = await upsertUserDeviceD1(env.DB, {
        userId,
        deviceId,
        deviceLabel: String(body.deviceLabel || 'Trình duyệt Web'),
        browser: String(body.browser || 'Trình duyệt Web'),
        os: String(body.os || 'Máy tính'),
        sessionVersion: typeof body.sessionVersion === 'string' ? body.sessionVersion : null,
        maxDevices,
        createdAt: typeof body.createdAt === 'string' ? body.createdAt : undefined,
      });
      return jsonResponse({
        ok: true,
        devices: result.devices,
        ...(result.evictedDevice ? { evictedDevice: result.evictedDevice } : {}),
      });
    }
    if (request.method === 'DELETE') {
      const revokeAll = url.searchParams.get('all') === '1';
      const now = new Date().toISOString();
      if (revokeAll) {
        const updateRes = await env.DB.prepare(
          'UPDATE user_devices SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL'
        )
          .bind(now, userId)
          .run();
        const revokedCount = Number(updateRes.meta?.changes ?? 0);
        return jsonResponse({
          ok: true,
          revokedCount,
          removed: revokedCount > 0,
          devices: [],
        });
      }
      const deviceId = String(url.searchParams.get('deviceId') || '').trim();
      if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
      const updateRes = await env.DB.prepare(
        'UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL'
      )
        .bind(now, deviceId, userId)
        .run();
      const removed = Number(updateRes.meta?.changes ?? 0) > 0;
      const { results } = await env.DB.prepare(
        'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
      )
        .bind(userId)
        .all();
      return jsonResponse({
        ok: true,
        removed,
        devices: results.map(mapDeviceRow),
      });
    }
  }

  // GET / POST /api/commercial/subscriptions
  if (url.pathname === '/api/commercial/subscriptions') {
    if (request.method === 'GET') {
      const userId = url.searchParams.get('userId');
      const stmt = userId
        ? env.DB.prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC').bind(
            userId
          )
        : env.DB.prepare('SELECT * FROM subscriptions ORDER BY created_at DESC LIMIT 200');
      const { results } = await stmt.all();
      return jsonResponse({ subscriptions: results });
    }
    if (request.method === 'POST') {
      const s = (await request.json()) as Record<string, unknown>;
      const now = new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, club_name, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          s.id,
          s.userId,
          normalizePlanTier(s.planTier),
          s.status || 'active',
          s.startedAt || now,
          s.expiresAt || null,
          s.sourceOrderId || null,
          s.clubName || null,
          s.createdAt || now,
          now
        ),
        env.DB.prepare(
          'UPDATE users SET plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ? WHERE id = ?'
        ).bind(
          normalizePlanTier(s.planTier),
          s.expiresAt || null,
          s.clubName || null,
          now,
          s.userId
        ),
      ]);
      return jsonResponse({ ok: true }, 201);
    }
  }

  // POST /api/commercial/subscriptions/cancel-club — Cancel active `club` subscription rows when revoking a club seat (BE-02)
  if (request.method === 'POST' && url.pathname === '/api/commercial/subscriptions/cancel-club') {
    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      clubName?: string | null;
    };
    const userId = String(body.userId || '').trim();
    if (!userId) return jsonResponse({ ok: false, error: 'Missing userId' }, 400);
    const cleanClub =
      typeof body.clubName === 'string' && body.clubName.trim()
        ? body.clubName.trim().toLowerCase()
        : null;
    const now = new Date().toISOString();
    const res = cleanClub
      ? await env.DB.prepare(
          `UPDATE subscriptions
              SET status = 'cancelled', updated_at = ?
            WHERE user_id = ?
              AND plan_tier = 'club'
              AND status = 'active'
              AND (club_name IS NULL OR LOWER(TRIM(club_name)) = ?)`
        )
          .bind(now, userId, cleanClub)
          .run()
      : await env.DB.prepare(
          `UPDATE subscriptions
              SET status = 'cancelled', updated_at = ?
            WHERE user_id = ?
              AND plan_tier = 'club'
              AND status = 'active'`
        )
          .bind(now, userId)
          .run();
    return jsonResponse({ ok: true, cancelledCount: Number(res.meta?.changes ?? 0) });
  }

  // POST /api/commercial/subscriptions/revoke-user — Revoke active subscriptions and reset user to Free
  if (request.method === 'POST' && url.pathname === '/api/commercial/subscriptions/revoke-user') {
    const body = (await request.json().catch(() => ({}))) as { userId?: string };
    const userId = String(body.userId || '').trim();
    if (!userId) return jsonResponse({ ok: false, error: 'Missing userId' }, 400);
    const now = new Date().toISOString();
    const batchRes = await env.DB.batch<{ meta?: { changes?: number } }>([
      env.DB.prepare(
        `UPDATE subscriptions
            SET status = 'cancelled', updated_at = ?
          WHERE user_id = ?
            AND status = 'active'`
      ).bind(now, userId),
      env.DB.prepare(
        `UPDATE users
            SET plan_tier = 'free', plan_expires_at = NULL, club_name = NULL, updated_at = ?
          WHERE id = ?`
      ).bind(now, userId),
    ]);
    return jsonResponse({
      ok: true,
      revokedCount: Number(batchRes[0]?.meta?.changes ?? 0),
    });
  }

  // POST /api/commercial/orders/reconcile — Run Worker PayOS reconciliation on demand (BE-03)
  if (request.method === 'POST' && url.pathname === '/api/commercial/orders/reconcile') {
    const body = (await request.json().catch(() => ({}))) as {
      maxOrdersPerRun?: number;
      orphanNotFoundGraceMs?: number;
    };
    const summary = await reconcilePendingPayosOrdersWorker(env, {
      ...(typeof body.maxOrdersPerRun === 'number' && Number.isFinite(body.maxOrdersPerRun)
        ? { maxOrdersPerRun: body.maxOrdersPerRun }
        : {}),
      ...(typeof body.orphanNotFoundGraceMs === 'number' &&
      Number.isFinite(body.orphanNotFoundGraceMs)
        ? { orphanNotFoundGraceMs: body.orphanNotFoundGraceMs }
        : {}),
    });
    return jsonResponse({
      ok: true,
      checked: summary.checked,
      fulfilled: summary.fulfilled,
      rescued: summary.rescued,
      cancelled: summary.cancelled,
      expired: summary.expired,
      pendingKept: summary.pendingKept,
      errors: summary.errors,
      results: summary.results,
    });
  }

  // GET /api/commercial/orders/stats — Unbounded SQL aggregates for Admin revenue KPIs (fixes T8-09 >300 orders truncation)
  if (request.method === 'GET' && url.pathname === '/api/commercial/orders/stats') {
    const rawNowMs = Number(url.searchParams.get('nowMs'));
    const nowMs = Number.isFinite(rawNowMs) && rawNowMs > 0 ? rawNowMs : Date.now();
    const vnNow = new Date(nowMs + 7 * 60 * 60 * 1000);
    const vnDayStartIso = new Date(
      Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()) -
        7 * 60 * 60 * 1000
    ).toISOString();
    const last7dIso = new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString();
    const last30dIso = new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [summaryRow, byStatusRes, byPlanRes, dailyRes] = await Promise.all([
      env.DB.prepare(
        `SELECT
           COUNT(*) AS total_orders_count,
           SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_orders_count,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders_count,
           SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders_count,
           SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_orders_count,
           SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS refunded_orders_count,
           COALESCE(SUM(CASE WHEN status = 'paid' THEN final_amount_vnd ELSE 0 END), 0) AS all_time_vnd,
           COALESCE(SUM(CASE WHEN status = 'paid' AND COALESCE(paid_at, updated_at, created_at) >= ? THEN final_amount_vnd ELSE 0 END), 0) AS today_vnd,
           COALESCE(SUM(CASE WHEN status = 'paid' AND COALESCE(paid_at, updated_at, created_at) >= ? THEN final_amount_vnd ELSE 0 END), 0) AS last_7d_vnd,
           COALESCE(SUM(CASE WHEN status = 'paid' AND COALESCE(paid_at, updated_at, created_at) >= ? THEN final_amount_vnd ELSE 0 END), 0) AS last_30d_vnd
         FROM orders`
      )
        .bind(vnDayStartIso, last7dIso, last30dIso)
        .first<Record<string, unknown>>(),
      env.DB.prepare(
        `SELECT status, COUNT(*) AS order_count, COALESCE(SUM(final_amount_vnd), 0) AS total_vnd
         FROM orders
         GROUP BY status`
      ).all<Record<string, unknown>>(),
      env.DB.prepare(
        `SELECT plan_tier, COUNT(*) AS paid_count, COALESCE(SUM(final_amount_vnd), 0) AS revenue_vnd
         FROM orders
         WHERE status = 'paid'
         GROUP BY plan_tier`
      ).all<Record<string, unknown>>(),
      env.DB.prepare(
        `SELECT substr(datetime(COALESCE(paid_at, updated_at, created_at), '+7 hours'), 1, 10) AS day,
                COUNT(*) AS paid_count,
                COALESCE(SUM(final_amount_vnd), 0) AS revenue_vnd
         FROM orders
         WHERE status = 'paid' AND COALESCE(paid_at, updated_at, created_at) >= ?
         GROUP BY day
         ORDER BY day ASC`
      )
        .bind(last30dIso)
        .all<Record<string, unknown>>(),
    ]);

    const byStatus: Record<string, { count: number; totalVnd: number }> = {};
    for (const r of byStatusRes.results) {
      byStatus[String(r.status || 'unknown')] = {
        count: Number(r.order_count || 0),
        totalVnd: Number(r.total_vnd || 0),
      };
    }

    const byPlanTier: Record<string, { paidCount: number; revenueVnd: number }> = {};
    for (const r of byPlanRes.results) {
      byPlanTier[String(r.plan_tier || 'unknown')] = {
        paidCount: Number(r.paid_count || 0),
        revenueVnd: Number(r.revenue_vnd || 0),
      };
    }

    return jsonResponse({
      ok: true,
      stats: {
        todayVnd: Number(summaryRow?.today_vnd || 0),
        last7dVnd: Number(summaryRow?.last_7d_vnd || 0),
        last30dVnd: Number(summaryRow?.last_30d_vnd || 0),
        allTimeVnd: Number(summaryRow?.all_time_vnd || 0),
        totalOrdersCount: Number(summaryRow?.total_orders_count || 0),
        paidOrdersCount: Number(summaryRow?.paid_orders_count || 0),
        pendingOrdersCount: Number(summaryRow?.pending_orders_count || 0),
        cancelledOrdersCount: Number(summaryRow?.cancelled_orders_count || 0),
        expiredOrdersCount: Number(summaryRow?.expired_orders_count || 0),
        refundedOrdersCount: Number(summaryRow?.refunded_orders_count || 0),
        byStatus,
        byPlanTier,
        dailyRevenue: dailyRes.results.map((r) => ({
          day: String(r.day || ''),
          paidCount: Number(r.paid_count || 0),
          revenueVnd: Number(r.revenue_vnd || 0),
        })),
      },
    });
  }

  // GET / POST /api/commercial/orders & GET / PATCH /api/commercial/orders/:orderCode
  if (url.pathname === '/api/commercial/orders') {
    if (request.method === 'GET') {
      const userId = url.searchParams.get('userId');
      const rawLimit = Number(url.searchParams.get('limit'));
      const rawOffset = Number(url.searchParams.get('offset'));
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(1000, Math.floor(rawLimit)) : 300;
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
      const stmt = userId
        ? env.DB.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?').bind(
            userId,
            limit,
            offset
          )
        : env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ? OFFSET ?').bind(
            limit,
            offset
          );
      const { results } = await stmt.all();
      return jsonResponse({ orders: results, limit, offset });
    }
    if (request.method === 'POST') {
      const o = (await request.json()) as Record<string, unknown>;
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, coupon_code, status, payment_provider, provider_tx_id, checkout_url, qr_code, paid_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          o.id,
          String(o.orderCode),
          o.userId,
          o.planTier,
          Number(o.durationDays) || 30,
          Number(o.amountVnd) || 0,
          Number(o.discountVnd) || 0,
          Number(o.finalAmountVnd) || 0,
          o.couponCode || null,
          o.status || 'pending',
          o.paymentProvider || 'payos',
          o.providerTxId || null,
          o.checkoutUrl || null,
          o.qrCode || null,
          o.paidAt || null,
          o.createdAt || now,
          now
        )
        .run();
      return jsonResponse({ ok: true }, 201);
    }
  }

  const manualFulfillMatch = url.pathname.match(
    /^\/api\/commercial\/orders\/([^/]+)\/manual-fulfill$/
  );
  if (manualFulfillMatch && request.method === 'POST') {
    const orderCode = decodeURIComponent(manualFulfillMatch[1]);
    const body = (await request.json().catch(() => ({}))) as {
      providerTxId?: string;
      actor?: string;
    };
    const result = await fulfillPaidOrderAtomicD1(env.DB, {
      orderCode,
      providerTxId:
        typeof body.providerTxId === 'string' && body.providerTxId.trim()
          ? body.providerTxId.trim().slice(0, 120)
          : `manual_admin_${Date.now()}`,
      skipAmountCheck: true,
      allowRescueFromExpired: true,
      actor:
        adminAuth && adminAuth.mode === 'admin_bearer'
          ? adminAuth.user.username
          : typeof body.actor === 'string' && body.actor.trim()
            ? body.actor.trim().slice(0, 80)
            : 'admin:manual',
    });
    if (!result.ok) {
      return jsonResponse(
        { ok: false, reason: result.reason, error: result.error || 'Không thể duyệt đơn hàng.' },
        result.reason === 'not_found' ? 404 : 400
      );
    }
    return jsonResponse({
      ok: true,
      alreadyPaid: Boolean(result.alreadyPaid),
      expiresAt: result.expiresAt,
      order: result.order || null,
    });
  }

  const orderMatch = url.pathname.match(/^\/api\/commercial\/orders\/([^/]+)$/);
  if (orderMatch) {
    const orderCode = decodeURIComponent(orderMatch[1]);
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?')
        .bind(orderCode)
        .first();
      return jsonResponse({ order: row || null });
    }
    if (request.method === 'PATCH') {
      const patch = (await request.json()) as Record<string, unknown>;
      const existing = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?')
        .bind(orderCode)
        .first();
      if (!existing) return jsonResponse({ error: 'Order not found' }, 404);
      const now = new Date().toISOString();
      const onlyIfStatus =
        typeof patch.onlyIfStatus === 'string' && patch.onlyIfStatus.trim()
          ? patch.onlyIfStatus.trim()
          : null;
      const nextStatus = patch.status ?? existing.status;
      // BILL-004: Prevent illegal downgrade/reversion of already-paid orders
      if (existing.status === 'paid' && nextStatus !== 'paid' && nextStatus !== 'refunded') {
        return jsonResponse(
          { error: 'Cannot revert a paid order back to a non-paid status.' },
          409
        );
      }
      const nextProviderTxId =
        patch.providerTxId !== undefined ? patch.providerTxId : existing.provider_tx_id;
      const nextCheckoutUrl =
        patch.checkoutUrl !== undefined ? patch.checkoutUrl : existing.checkout_url;
      const nextQrCode = patch.qrCode !== undefined ? patch.qrCode : existing.qr_code;
      const nextPaidAt = patch.paidAt !== undefined ? patch.paidAt : existing.paid_at;

      const updateResult = onlyIfStatus
        ? await env.DB.prepare(
            `UPDATE orders
               SET status = ?, provider_tx_id = ?, checkout_url = ?, qr_code = ?, paid_at = ?, updated_at = ?
             WHERE order_code = ? AND status = ?`
          )
            .bind(
              nextStatus,
              nextProviderTxId,
              nextCheckoutUrl,
              nextQrCode,
              nextPaidAt,
              now,
              orderCode,
              onlyIfStatus
            )
            .run()
        : await env.DB.prepare(
            `UPDATE orders
               SET status = ?, provider_tx_id = ?, checkout_url = ?, qr_code = ?, paid_at = ?, updated_at = ?
             WHERE order_code = ?`
          )
            .bind(
              nextStatus,
              nextProviderTxId,
              nextCheckoutUrl,
              nextQrCode,
              nextPaidAt,
              now,
              orderCode
            )
            .run();

      const transitioned = Number(updateResult.meta?.changes ?? 0) === 1;
      const updated = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?')
        .bind(orderCode)
        .first();
      return jsonResponse({ ok: true, transitioned, order: updated });
    }
  }

  // GET / POST /api/commercial/coupons & POST /api/commercial/coupons/:code/redeem
  if (url.pathname === '/api/commercial/coupons') {
    if (request.method === 'GET') {
      const code = url.searchParams.get('code');
      if (code) {
        const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?')
          .bind(code.trim().toUpperCase())
          .first();
        return jsonResponse({ coupon: row || null });
      }
      const { results } = await env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
      return jsonResponse({ coupons: results });
    }
    if (request.method === 'POST') {
      const c = (await request.json()) as Record<string, unknown>;
      const now = new Date().toISOString();
      const createdBy =
        adminAuth && adminAuth.mode === 'admin_bearer'
          ? adminAuth.user.username
          : String(c.createdBy || 'admin').slice(0, 80);
      // Preserve existing `used_count` on edit (NEVER reset usage counter with INSERT OR REPLACE)
      await env.DB.prepare(
        `INSERT INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, expires_at, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET
           kind = excluded.kind,
           discount_value = excluded.discount_value,
           grant_plan_tier = excluded.grant_plan_tier,
           grant_duration_days = excluded.grant_duration_days,
           club_name = excluded.club_name,
           max_uses = excluded.max_uses,
           active = excluded.active,
           expires_at = excluded.expires_at`
      )
        .bind(
          String(c.code || '').trim().toUpperCase(),
          c.kind,
          Number(c.discountValue) || 0,
          c.grantPlanTier || null,
          c.grantDurationDays ? Number(c.grantDurationDays) : null,
          c.clubName || null,
          Math.max(1, Number(c.maxUses) || 1),
          Number(c.usedCount) || 0,
          c.active === false ? 0 : 1,
          c.expiresAt || null,
          createdBy,
          c.createdAt || now
        )
        .run();
      return jsonResponse({ ok: true }, 201);
    }
  }

  const redeemMatch = url.pathname.match(/^\/api\/commercial\/coupons\/([^/]+)\/redeem$/);
  if (redeemMatch && request.method === 'POST') {
    const code = decodeURIComponent(redeemMatch[1]).trim().toUpperCase();
    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      orderId?: string | null;
    };
    const userId = typeof body?.userId === 'string' && body.userId.trim() ? body.userId.trim() : null;
    const orderId = typeof body?.orderId === 'string' && body.orderId.trim() ? body.orderId.trim() : null;
    const nowIso = new Date().toISOString();
    const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
    if (!row) return jsonResponse({ ok: false, error: 'Mã ưu đãi không tồn tại.' }, 404);
    if (!Number(row.active)) return jsonResponse({ ok: false, error: 'Mã ưu đãi đã tạm ngưng.' }, 400);
    if (row.expires_at && String(row.expires_at) < nowIso) {
      return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết hạn.' }, 400);
    }
    if (userId) {
      const prior = await env.DB.prepare(
        'SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1'
      )
        .bind(code, userId)
        .first();
      if (prior) {
        return jsonResponse(
          {
            ok: false,
            code: 'COUPON_ALREADY_REDEEMED',
            error: `Bạn đã sử dụng mã ưu đãi "${code}" trước đó rồi.`,
          },
          409
        );
      }
    }
    if (Number(row.used_count) >= Number(row.max_uses)) {
      return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' }, 409);
    }
    if (userId) {
      const batchRes = await env.DB.batch<{ meta?: { changes?: number } }>([
        env.DB.prepare(
          `INSERT OR IGNORE INTO coupon_redemptions (code, user_id, order_id, redeemed_at)
           SELECT ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM coupons
               WHERE code = ?
                 AND active = 1
                 AND used_count < max_uses
                 AND (expires_at IS NULL OR expires_at >= ?)
            )`
        ).bind(code, userId, orderId, nowIso, code, nowIso),
        env.DB.prepare(
          `UPDATE coupons
              SET used_count = used_count + 1
            WHERE code = ?
              AND active = 1
              AND used_count < max_uses
              AND (expires_at IS NULL OR expires_at >= ?)
              AND EXISTS (
                SELECT 1 FROM coupon_redemptions
                 WHERE code = ? AND user_id = ? AND redeemed_at = ?
              )`
        ).bind(code, nowIso, code, userId, nowIso),
      ]);
      const inserted = Number(batchRes[0]?.meta?.changes ?? 0);
      const updatedCount = Number(batchRes[1]?.meta?.changes ?? 0);
      if (inserted !== 1 || updatedCount !== 1) {
        const dup = await env.DB.prepare(
          'SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1'
        )
          .bind(code, userId)
          .first();
        if (dup && updatedCount === 0) {
          return jsonResponse(
            {
              ok: false,
              code: 'COUPON_ALREADY_REDEEMED',
              error: `Bạn đã sử dụng mã ưu đãi "${code}" trước đó rồi.`,
            },
            409
          );
        }
        return jsonResponse({ ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' }, 409);
      }
      const updated = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
      return jsonResponse({ ok: true, coupon: updated });
    }
    const updateResult = await env.DB.prepare(
      `UPDATE coupons
          SET used_count = used_count + 1
        WHERE code = ?
          AND active = 1
          AND used_count < max_uses
          AND (expires_at IS NULL OR expires_at >= ?)`
    )
      .bind(code, nowIso)
      .run();
    if (Number(updateResult.meta?.changes ?? 0) !== 1) {
      return jsonResponse({ ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' }, 409);
    }
    const updated = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
    return jsonResponse({ ok: true, coupon: updated });
  }

  // PATCH / DELETE /api/commercial/coupons/:code
  const couponItemMatch = url.pathname.match(/^\/api\/commercial\/coupons\/([^/]+)$/);
  if (couponItemMatch) {
    const code = decodeURIComponent(couponItemMatch[1]).trim().toUpperCase();
    if (!code) return jsonResponse({ ok: false, error: 'Thiếu mã ưu đãi.' }, 400);

    if (request.method === 'PATCH') {
      const existing = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Không tìm thấy mã ưu đãi.' }, 404);
      }
      const patch = (await request.json().catch(() => ({}))) as {
        active?: boolean;
        maxUses?: number;
        expiresAt?: string | null;
      };
      const nextActive =
        typeof patch.active === 'boolean' ? (patch.active ? 1 : 0) : Number(existing.active);
      const nextMaxUses =
        typeof patch.maxUses === 'number' && Number.isFinite(patch.maxUses)
          ? Math.max(Math.max(1, Number(existing.used_count || 0)), Math.round(patch.maxUses))
          : Number(existing.max_uses);
      const nextExpiresAt =
        patch.expiresAt !== undefined
          ? patch.expiresAt
            ? String(patch.expiresAt)
            : null
          : existing.expires_at ?? null;

      await env.DB.prepare(
        'UPDATE coupons SET active = ?, max_uses = ?, expires_at = ? WHERE code = ?'
      )
        .bind(nextActive, nextMaxUses, nextExpiresAt, code)
        .run();
      const updated = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
      return jsonResponse({ ok: true, coupon: updated });
    }

    if (request.method === 'DELETE') {
      const existing = await env.DB.prepare('SELECT code, used_count FROM coupons WHERE code = ?')
        .bind(code)
        .first<{ code?: string; used_count?: number }>();
      if (!existing) {
        return jsonResponse(
          { ok: false, reason: 'not_found', error: 'Không tìm thấy mã ưu đãi.' },
          404
        );
      }
      if (Number(existing.used_count || 0) > 0) {
        return jsonResponse(
          {
            ok: false,
            reason: 'in_use',
            error: 'Mã đã có người sử dụng không thể xóa — hãy dùng nút Tạm khóa.',
          },
          409
        );
      }
      const delRes = await env.DB.prepare(
        'DELETE FROM coupons WHERE code = ? AND used_count = 0'
      )
        .bind(code)
        .run();
      if (Number(delRes.meta?.changes ?? 0) !== 1) {
        return jsonResponse(
          {
            ok: false,
            reason: 'in_use',
            error: 'Mã đã có người sử dụng không thể xóa — hãy dùng nút Tạm khóa.',
          },
          409
        );
      }
      return jsonResponse({ ok: true, deleted: true, code });
    }
  }

  // GET / POST /api/commercial/quota
  if (url.pathname === '/api/commercial/quota') {
    if (request.method === 'GET') {
      const userId = String(url.searchParams.get('userId') || '').trim();
      const periodKey = String(url.searchParams.get('periodKey') || '').trim();
      const metric = String(url.searchParams.get('metric') || 'tutor_turns').trim();
      if (!userId || !periodKey) return jsonResponse({ error: 'Missing userId or periodKey' }, 400);
      const row = await env.DB.prepare(
        'SELECT used_count, updated_at FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
      )
        .bind(userId, periodKey, metric)
        .first<{ used_count?: number; updated_at?: string }>();
      return jsonResponse({
        ok: true,
        usedCount: Number(row?.used_count || 0),
        updatedAt: row?.updated_at || null,
      });
    }
    if (request.method === 'POST') {
      const q = (await request.json()) as {
        userId?: string;
        periodKey?: string;
        metric?: string;
        delta?: number;
        maxLimit?: number;
        turnId?: string;
        maxClausesPerTurn?: number;
      };
      const userId = String(q.userId || '').trim();
      const periodKey = String(q.periodKey || '').trim();
      const metric = String(q.metric || 'tutor_turns').trim();
      const delta = Math.max(1, Number(q.delta) || 1);
      const turnId = typeof q.turnId === 'string' ? q.turnId.trim().slice(0, 128) : '';
      if (!userId || !periodKey) {
        return jsonResponse({ error: 'Missing userId or periodKey' }, 400);
      }
      // BE-05: Per-turn atomic clause deduplication hook via `quota_turn_dedup`
      if (turnId) {
        const hasFiniteLimit = typeof q.maxLimit === 'number' && Number.isFinite(q.maxLimit);
        const maxLimit = hasFiniteLimit ? Math.max(0, Math.floor(q.maxLimit!)) : 1_000_000_000;
        const maxClausesPerTurn =
          typeof q.maxClausesPerTurn === 'number' && Number.isFinite(q.maxClausesPerTurn)
            ? Math.max(1, Math.min(32, Math.floor(q.maxClausesPerTurn)))
            : 8;
        const dedup = await consumeQuotaWithTurnDedupD1(env.DB, {
          userId,
          periodKey,
          metric,
          turnId,
          maxLimit,
          maxClausesPerTurn,
        });
        const remaining = hasFiniteLimit ? Math.max(0, maxLimit - dedup.usedCount) : Number.MAX_SAFE_INTEGER;
        return jsonResponse({
          ok: true,
          allowed: dedup.consumed,
          consumed: dedup.consumed,
          used: dedup.usedCount,
          usedCount: dedup.usedCount,
          limit: maxLimit,
          remaining,
          deduplicated: dedup.deduplicated,
        });
      }
      if (typeof q.maxLimit === 'number' && Number.isFinite(q.maxLimit)) {
        const atomic = await consumeQuotaAtomicD1(env.DB, {
          userId,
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
        .bind(userId, periodKey, metric, delta, now)
        .run();
      const row = await env.DB.prepare(
        'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
      )
        .bind(userId, periodKey, metric)
        .first<{ used_count?: number }>();
      return jsonResponse({
        ok: true,
        consumed: true,
        usedCount: Number(row?.used_count || delta),
      });
    }
  }

  // POST /api/commercial/quota/refund — Idempotent server-to-server quota refund for Direct-D1 mode
  // Prevents duplicate refunds under concurrent retries via `quota_turn_dedup` (`refund:<refundId>`).
  if (url.pathname === '/api/commercial/quota/refund' && request.method === 'POST') {
    const q = (await request.json().catch(() => ({}))) as {
      userId?: string;
      periodKey?: string;
      metric?: string;
      delta?: number;
      refundId?: string;
    };
    const userId = String(q.userId || '').trim();
    const periodKey = String(q.periodKey || '').trim();
    const metric = String(q.metric || 'tutor_turns').trim();
    const delta = Math.max(1, Math.min(10, Math.round(Number(q.delta) || 1)));
    const rawRefundId = String(q.refundId || '').trim().slice(0, 96);
    if (!userId || !periodKey || !rawRefundId) {
      return jsonResponse({ ok: false, error: 'Missing userId, periodKey, or refundId' }, 400);
    }
    if (!['tutor_turns', 'aoede_turns', 'sw_grades'].includes(metric)) {
      return jsonResponse({ ok: false, error: 'Invalid quota metric' }, 400);
    }

    const dedupTurnId = `refund:${rawRefundId}`;
    const reqId = `rf_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const batchRes = await env.DB.batch<{ meta?: { changes?: number } }>([
      env.DB.prepare(
        `INSERT OR IGNORE INTO quota_turn_dedup (user_id, period_key, metric, turn_id, clause_count, first_req_id, created_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`
      ).bind(userId, periodKey, metric, dedupTurnId, reqId, now),
      env.DB.prepare(
        `UPDATE quota_counters
            SET used_count = MAX(0, used_count - ?),
                updated_at = ?
          WHERE user_id = ?
            AND period_key = ?
            AND metric = ?
            AND used_count > 0
            AND EXISTS (
              SELECT 1 FROM quota_turn_dedup
               WHERE user_id = ?
                 AND period_key = ?
                 AND metric = ?
                 AND turn_id = ?
                 AND first_req_id = ?
            )`
      ).bind(delta, now, userId, periodKey, metric, userId, periodKey, metric, dedupTurnId, reqId),
    ]);

    const insertedDedup = Number(batchRes[0]?.meta?.changes ?? 0) === 1;
    const decremented = Number(batchRes[1]?.meta?.changes ?? 0) === 1;
    const row = await env.DB.prepare(
      'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
    )
      .bind(userId, periodKey, metric)
      .first<{ used_count?: number }>();

    return jsonResponse({
      ok: true,
      refunded: insertedDedup && decremented,
      duplicate: !insertedDedup,
      usedCount: Number(row?.used_count || 0),
    });
  }

  // GET /api/commercial/quota/user/:userId — Inspect all quota_counters rows for a user
  const quotaUserMatch = url.pathname.match(/^\/api\/commercial\/quota\/user\/([^/]+)$/);
  if (quotaUserMatch && request.method === 'GET') {
    const userId = decodeURIComponent(quotaUserMatch[1]).trim();
    if (!userId) return jsonResponse({ ok: false, error: 'Missing userId' }, 400);
    const { results } = await env.DB.prepare(
      `SELECT user_id, period_key, metric, used_count, updated_at
         FROM quota_counters
        WHERE user_id = ?
        ORDER BY period_key DESC, metric ASC`
    )
      .bind(userId)
      .all();
    return jsonResponse({ ok: true, quotas: results });
  }

  // POST /api/commercial/quota/reset — Reset matching quota_counters rows for a user
  if (url.pathname === '/api/commercial/quota/reset' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      scope?: string;
      dayKey?: string;
      monthKey?: string;
    };
    const userId = String(body.userId || '').trim();
    const scope = String(body.scope || '').trim();
    if (!userId) return jsonResponse({ ok: false, error: 'Missing userId' }, 400);
    if (!['today', 'month', 'all'].includes(scope)) {
      return jsonResponse({ ok: false, error: 'Invalid scope (must be today, month, or all)' }, 400);
    }
    const keys = getQuotaPeriodKeysCore(new Date());
    const dayKey =
      typeof body.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dayKey.trim())
        ? body.dayKey.trim()
        : keys.dayKey;
    const monthKey =
      typeof body.monthKey === 'string' && /^\d{4}-\d{2}$/.test(body.monthKey.trim())
        ? body.monthKey.trim()
        : keys.monthKey;

    let res: { meta?: { changes?: number } };
    if (scope === 'today') {
      res = await env.DB.prepare(
        `DELETE FROM quota_counters
          WHERE user_id = ?
            AND period_key IN (?, ?, ?)`
      )
        .bind(userId, dayKey, `util:${dayKey}`, `ytai:${dayKey}`)
        .run();
    } else if (scope === 'month') {
      res = await env.DB.prepare(
        `DELETE FROM quota_counters
          WHERE user_id = ?
            AND (period_key = ? OR period_key LIKE ? OR period_key LIKE ? OR period_key LIKE ?)`
      )
        .bind(userId, monthKey, `${monthKey}-%`, `util:${monthKey}-%`, `ytai:${monthKey}-%`)
        .run();
    } else {
      res = await env.DB.prepare('DELETE FROM quota_counters WHERE user_id = ?')
        .bind(userId)
        .run();
    }

    return jsonResponse({
      ok: true,
      deletedCount: Number(res.meta?.changes ?? 0),
    });
  }

  // GET / POST / PATCH /api/commercial/question-feedback
  if (url.pathname === '/api/commercial/question-feedback') {
    if (request.method === 'GET') {
      const status = url.searchParams.get('status');
      const stmt = status
        ? env.DB.prepare(
            'SELECT * FROM question_feedback WHERE status = ? ORDER BY created_at DESC LIMIT 200'
          ).bind(status)
        : env.DB.prepare('SELECT * FROM question_feedback ORDER BY created_at DESC LIMIT 200');
      const { results } = await stmt.all();
      return jsonResponse({ items: results });
    }
    if (request.method === 'POST') {
      const fb = (await request.json()) as Record<string, unknown>;
      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO question_feedback (id, user_id, username, exam_id, exam_title, question_id, question_number, reason, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
      )
        .bind(
          fb.id,
          fb.userId || null,
          fb.username || 'anonymous',
          fb.examId,
          fb.examTitle || null,
          fb.questionId || null,
          Number(fb.questionNumber) || 0,
          fb.reason || 'other',
          fb.note || '',
          fb.createdAt || now
        )
        .run();
      return jsonResponse({ ok: true }, 201);
    }
    if (request.method === 'PATCH') {
      const patch = (await request.json()) as { id?: string; status?: string; resolvedBy?: string };
      if (!patch.id) return jsonResponse({ error: 'Missing feedback id' }, 400);
      const now = new Date().toISOString();
      const resolvedBy =
        adminAuth && adminAuth.mode === 'admin_bearer'
          ? adminAuth.user.username
          : String(patch.resolvedBy || 'admin').slice(0, 80);
      const updateRes = await env.DB.prepare(
        'UPDATE question_feedback SET status = ?, resolved_by = ?, resolved_at = ? WHERE id = ?'
      )
        .bind(patch.status || 'resolved', resolvedBy, now, patch.id)
        .run();
      const updated = Number(updateRes.meta?.changes ?? 0) > 0;
      return jsonResponse({ ok: true, updated });
    }
  }

  // GET / POST /api/commercial/waitlist
  if (url.pathname === '/api/commercial/waitlist') {
    if (request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT * FROM waitlist ORDER BY created_at DESC LIMIT 500'
      ).all();
      return jsonResponse({ items: results });
    }
    if (request.method === 'POST') {
      const w = (await request.json()) as Record<string, unknown>;
      const email = String(w.email || '').trim().toLowerCase();
      if (!email) return jsonResponse({ error: 'Missing email' }, 400);
      const existing = await env.DB.prepare('SELECT id FROM waitlist WHERE email = ?')
        .bind(email)
        .first<{ id?: string }>();
      const alreadyRegistered = Boolean(existing?.id);
      const id = existing?.id || (typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `wl_${crypto.randomBytes(6).toString('hex')}`);
      const now = new Date().toISOString();
      const fullName = String(w.fullName || '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 80);
      const targetTrack = String(w.targetTrack || 'toeic_600').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 40) || 'toeic_600';
      const source = String(w.source || 'landing').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 40) || 'landing';
      const rawNote = typeof w.note === 'string' ? w.note.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]+/g, ' ').trim().slice(0, 600) : '';
      const note = rawNote || null;
      await env.DB.prepare(
        `INSERT INTO waitlist (id, email, full_name, target_track, source, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(email) DO UPDATE SET
           full_name = CASE WHEN excluded.full_name != '' THEN excluded.full_name ELSE waitlist.full_name END,
           target_track = CASE WHEN excluded.target_track != '' THEN excluded.target_track ELSE waitlist.target_track END,
           note = CASE WHEN excluded.note IS NOT NULL AND excluded.note != '' THEN excluded.note ELSE waitlist.note END`
      )
        .bind(
          id,
          email,
          fullName,
          targetTrack,
          source,
          note,
          w.createdAt || now
        )
        .run();
      const saved = await env.DB.prepare('SELECT full_name, target_track, note FROM waitlist WHERE email = ?')
        .bind(email)
        .first<{ full_name?: string; target_track?: string; note?: string | null }>();
      return jsonResponse(
        {
          ok: true,
          id,
          alreadyRegistered,
          fullName: String(saved?.full_name ?? fullName),
          targetTrack: String(saved?.target_track ?? targetTrack),
          note: typeof saved?.note === 'string' && saved.note.trim() ? saved.note : null,
        },
        alreadyRegistered ? 200 : 201
      );
    }
  }

  // DELETE /api/commercial/waitlist/:id
  const waitlistDeleteMatch = url.pathname.match(/^\/api\/commercial\/waitlist\/([^/]+)$/);
  if (waitlistDeleteMatch && request.method === 'DELETE') {
    if (adminAuth) {
      const scopeErr = requireWorkerAdminScope(adminAuth, 'billing_ops');
      if (scopeErr) return scopeErr;
    }
    const targetId = decodeURIComponent(waitlistDeleteMatch[1]);
    const res = await env.DB.prepare('DELETE FROM waitlist WHERE id = ?').bind(targetId).run();
    const changes = Number((res as { meta?: { changes?: number } }).meta?.changes ?? 0);
    return jsonResponse({ ok: true, deleted: changes > 0 });
  }

  return null;
}
