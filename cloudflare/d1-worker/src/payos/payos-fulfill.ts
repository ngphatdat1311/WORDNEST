/**
 * WordNest Cloudflare D1 Worker — PayOS Write-Ahead Order Insertion & 1-Batch Atomic D1 Fulfillment
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 */

import { normalizePlanTier, randomHexWeb } from '../../../../src/lib/shared-auth-core.ts';
import {
  computeNextExpirationIsoCore,
  generatePayosOrderCodeWeb,
  PAYOS_ORDER_CODE_MAX_RETRIES,
  PAYOS_PLAN_LABELS_VI,
  type PaidPlanTier,
} from '../../../../src/lib/shared-payos-core.ts';
import {
  mapUserRow,
  writeAuditLogSafe,
} from '../helpers.ts';
import { ensureCommercialTables } from '../schema.ts';
import type { D1Database, D1PreparedStatement } from '../types.ts';
import {
  isOrderCodeUniqueError,
  isPendingUserCouponUniqueError,
  PendingCouponOrderConflictError,
  type D1OrderRow,
} from './payos-shared.ts';

export async function insertPendingOrderWriteAheadD1(
  db: D1Database,
  params: {
    userId: string;
    planTier: PaidPlanTier;
    durationDays: number;
    amountVnd: number;
    discountVnd: number;
    finalAmountVnd: number;
    couponCode: string | null;
    paymentProvider: 'payos' | 'coupon_100';
    orderCodeGenerator?: () => string;
  }
): Promise<D1OrderRow> {
  const gen = params.orderCodeGenerator ?? (() => generatePayosOrderCodeWeb());
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < PAYOS_ORDER_CODE_MAX_RETRIES; attempt++) {
    const orderId = `ord_${randomHexWeb(6)}`;
    const orderCode = gen();
    const nowIso = new Date().toISOString();

    try {
      await db
        .prepare(
          `INSERT INTO orders (
             id, order_code, user_id, plan_tier, duration_days,
             amount_vnd, discount_vnd, final_amount_vnd, coupon_code,
             status, payment_provider, provider_tx_id, checkout_url, qr_code,
             paid_at, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL, NULL, NULL, NULL, ?, ?)`
        )
        .bind(
          orderId,
          orderCode,
          params.userId,
          params.planTier,
          params.durationDays,
          params.amountVnd,
          params.discountVnd,
          params.finalAmountVnd,
          params.couponCode,
          params.paymentProvider,
          nowIso,
          nowIso
        )
        .run();

      return {
        id: orderId,
        order_code: orderCode,
        user_id: params.userId,
        plan_tier: params.planTier,
        duration_days: params.durationDays,
        amount_vnd: params.amountVnd,
        discount_vnd: params.discountVnd,
        final_amount_vnd: params.finalAmountVnd,
        coupon_code: params.couponCode,
        status: 'pending',
        payment_provider: params.paymentProvider,
        provider_tx_id: null,
        checkout_url: null,
        qr_code: null,
        paid_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
    } catch (err) {
      lastErr = err;
      if (params.couponCode && isPendingUserCouponUniqueError(err)) {
        throw new PendingCouponOrderConflictError(params.couponCode);
      }
      if (isOrderCodeUniqueError(err) && attempt < PAYOS_ORDER_CODE_MAX_RETRIES - 1) {
        continue;
      }
      throw err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Không thể sinh mã đơn hàng duy nhất sau nhiều lần thử.');
}

// ═══ 1-BATCH ATOMIC FULFILLMENT WITH INVARIANT GUARD & EXPLICIT `meta.changes` CHECK ═══

export interface FulfillOrderAtomicResult {
  ok: boolean;
  alreadyPaid?: boolean;
  couponExhaustedWarning?: boolean;
  overpaymentVnd?: number;
  reason?:
    | 'not_found'
    | 'invalid_status'
    | 'insufficient_amount'
    | 'user_not_found'
    | 'coupon_exhausted'
    | 'coupon_already_redeemed'
    | 'subscription_constraint'
    | 'atomic_rollback'
    | 'partial_batch_mismatch';
  order?: D1OrderRow | null;
  expiresAt?: string;
  error?: string;
}

export async function fulfillPaidOrderAtomicD1(
  db: D1Database,
  params: {
    orderCode: string;
    providerTxId?: string | null;
    paidAmountVnd?: number;
    skipAmountCheck?: boolean;
    skipCouponRedeem?: boolean;
    requireCouponAvailable?: boolean;
    actor?: string;
    nowMs?: number;
    /** Allow rescuing late-settled orders marked expired/cancelled (ONLY for Admin manual-fulfill; automated webhooks return 422 per MEDIUM-5) */
    allowRescueFromExpired?: boolean;
    /** Internal test hook ONLY: invoked immediately before `db.batch()` to test race conditions */
    _beforeBatchHook?: () => Promise<void>;
  }
): Promise<FulfillOrderAtomicResult> {
  await ensureCommercialTables(db);

  const cleanCode = String(params.orderCode || '').trim();
  const existing = (await db
    .prepare('SELECT * FROM orders WHERE order_code = ?')
    .bind(cleanCode)
    .first()) as D1OrderRow | null;

  if (!existing) {
    return { ok: false, reason: 'not_found', error: `Không tìm thấy đơn hàng #${cleanCode}.` };
  }
  if (existing.status === 'paid') {
    return { ok: true, alreadyPaid: true, order: existing };
  }
  const canRescueStatus =
    existing.status === 'pending' ||
    (params.allowRescueFromExpired === true &&
      (existing.status === 'expired' || existing.status === 'cancelled'));
  if (!canRescueStatus) {
    return {
      ok: false,
      reason: 'invalid_status',
      order: existing,
      error: `Đơn hàng #${existing.order_code} đang ở trạng thái "${existing.status}" nên không thể kích hoạt.`,
    };
  }

  const finalAmountVnd = Number(existing.final_amount_vnd ?? 0);
  const skipAmountCheck = Boolean(params.skipAmountCheck);
  const paidAmountVnd = params.paidAmountVnd;

  if (!skipAmountCheck) {
    const validPaidNumber =
      typeof paidAmountVnd === 'number' && Number.isFinite(paidAmountVnd) && paidAmountVnd >= 0;
    const sufficient =
      validPaidNumber &&
      (finalAmountVnd > 0 ? paidAmountVnd >= finalAmountVnd && paidAmountVnd > 0 : paidAmountVnd >= 0);
    if (!sufficient) {
      return {
        ok: false,
        reason: 'insufficient_amount',
        order: existing,
        error: `Số tiền thanh toán không đủ hoặc không hợp lệ (nhận ${
          validPaidNumber ? paidAmountVnd : 'N/A'
        }đ, cần ${finalAmountVnd}đ).`,
      };
    }
  }

  const effectiveNowMs =
    typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  const nextTier = normalizePlanTier(existing.plan_tier);
  const safePlanTier: PaidPlanTier = nextTier === 'free' ? 'self_study' : nextTier;
  const providerTxId =
    params.providerTxId && String(params.providerTxId).trim()
      ? String(params.providerTxId).trim()
      : existing.provider_tx_id || `tx_${existing.order_code}`;
  const hasCoupon = Boolean(existing.coupon_code && !params.skipCouponRedeem);
  const requireCouponAvailable = Boolean(params.requireCouponAvailable && hasCoupon);
  const amountBound = typeof paidAmountVnd === 'number' && Number.isFinite(paidAmountVnd) ? paidAmountVnd : 0;

  // BE-04: Optimistic concurrency loop (initial attempt + 1 clean retry if a concurrent paid order
  // updated `users.plan_tier` / `users.plan_expires_at` between read and `db.batch()`).
  // Guarantees concurrent paid orders stack remaining days cleanly instead of overwriting/losing days.
  const MAX_USER_CAS_ATTEMPTS = 2;
  let expiresAt = '';
  let batchResults: Array<{ success?: boolean; meta?: { changes?: number } }> = [];
  let orderIdx = -1;
  let subIdx = -1;
  let userIdx = -1;
  let couponIdx = -1;
  let redemptionIdx = -1;

  for (let attempt = 0; attempt < MAX_USER_CAS_ATTEMPTS; attempt++) {
    const userRow = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(existing.user_id)
      .first();
    if (!userRow) {
      return {
        ok: false,
        reason: 'user_not_found',
        order: existing,
        error: 'Không tìm thấy tài khoản học viên gắn với đơn hàng.',
      };
    }

    const user = mapUserRow(userRow);
    const expectedUserPlanTier = user.planTier;
    const expectedUserPlanExpiresAt = user.planExpiresAt || '';
    const attemptNowMs = attempt === 0 ? effectiveNowMs : Math.max(effectiveNowMs + 1, Date.now());
    const nowIso = new Date(attemptNowMs).toISOString();
    expiresAt = computeNextExpirationIsoCore(
      user.planTier,
      user.planExpiresAt,
      safePlanTier,
      Number(existing.duration_days || 30),
      attemptNowMs
    );

    const subId = `sub_${randomHexWeb(6)}`;

    if (attempt === 0 && params._beforeBatchHook) {
      await params._beforeBatchHook();
    }

    const statements: D1PreparedStatement[] = [];
    couponIdx = -1;
    redemptionIdx = -1;

    // 1. `orders`: transition `pending -> paid` atomically (ZERO reliance on SQLite `changes()`).
    // When `requireCouponAvailable` is true (e.g. `coupon_100`), `EXISTS` verifies an active,
    // unexpired coupon with remaining quota AND no prior redemption by this user inside the SAME
    // serialized D1 batch transaction (MR-22 / MR-23).
    const statusPredicate = params.allowRescueFromExpired === true
      ? "status IN ('pending', 'expired', 'cancelled')"
      : "status = 'pending'";
    orderIdx = statements.length;
    statements.push(
      db
        .prepare(
          `UPDATE orders
              SET status = 'paid',
                  provider_tx_id = ?,
                  paid_at = ?,
                  updated_at = ?
            WHERE id = ?
              AND order_code = ?
              AND ${statusPredicate}
              AND (? = 1 OR final_amount_vnd <= ?)
              AND (
                ? = 0
                OR (
                  EXISTS (
                    SELECT 1 FROM coupons
                     WHERE code = ?
                       AND active = 1
                       AND used_count < max_uses
                       AND (expires_at IS NULL OR datetime(expires_at) >= datetime(?))
                  )
                  AND NOT EXISTS (
                    SELECT 1 FROM coupon_redemptions
                     WHERE code = ? AND user_id = ?
                  )
                )
              )`
        )
        .bind(
          providerTxId,
          nowIso,
          nowIso,
          existing.id,
          existing.order_code,
          skipAmountCheck ? 1 : 0,
          amountBound,
          requireCouponAvailable ? 1 : 0,
          existing.coupon_code || '',
          nowIso,
          existing.coupon_code || '',
          existing.user_id
        )
    );

    // 2. `subscriptions`: insert ONLY if THIS batch transitioned `orders` to `paid` (`paid_at = nowIso`)
    // AND no subscription already exists for `source_order_id = existing.id` (also guarded by Partial Unique Index).
    subIdx = statements.length;
    statements.push(
      db
        .prepare(
          `INSERT INTO subscriptions (
             id, user_id, plan_tier, status, started_at, expires_at,
             source_order_id, club_name, created_at, updated_at
           )
           SELECT ?, ?, ?, 'active', ?, ?, ?, NULL, ?, ?
            WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'paid' AND paid_at = ?)
              AND NOT EXISTS (SELECT 1 FROM subscriptions WHERE source_order_id = ?)`
        )
        .bind(
          subId,
          existing.user_id,
          safePlanTier,
          nowIso,
          expiresAt,
          existing.id,
          nowIso,
          nowIso,
          existing.id,
          nowIso,
          existing.id
        )
    );

    // 3. `users`: update entitlement ONLY if THIS exact batch inserted `subId` for `existing.id`
    // AND `plan_tier` / `plan_expires_at` have NOT been concurrently mutated since we read them (BE-04).
    userIdx = statements.length;
    statements.push(
      db
        .prepare(
          `UPDATE users
              SET plan_tier = ?,
                  plan_expires_at = ?,
                  club_name = CASE WHEN ? = 'club' THEN club_name ELSE NULL END,
                  updated_at = ?
            WHERE id = ?
              AND plan_tier = ?
              AND COALESCE(plan_expires_at, '') = ?
              AND EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND source_order_id = ?)`
        )
        .bind(
          safePlanTier,
          expiresAt,
          safePlanTier,
          nowIso,
          existing.user_id,
          expectedUserPlanTier,
          expectedUserPlanExpiresAt,
          subId,
          existing.id
        )
    );

    // 4a. `coupons`: increment `used_count` ONLY if THIS exact batch inserted `subId` for `existing.id`
    // AND this user has not already redeemed `coupon_code` in `coupon_redemptions`.
    // 4b. `coupon_redemptions`: record per-user redemption atomically inside the SAME `db.batch()`.
    // For `requireCouponAvailable` (e.g. `coupon_100`), plain `INSERT` enforces `PRIMARY KEY (code, user_id)`
    // rollback on conflict; for real-money PayOS orders (`requireCouponAvailable = false`), `INSERT OR IGNORE`
    // records the redemption without ever blocking fulfillment of already-paid funds.
    if (hasCoupon && existing.coupon_code) {
      couponIdx = statements.length;
      statements.push(
        db
          .prepare(
            `UPDATE coupons
                SET used_count = used_count + 1
              WHERE code = ?
                AND active = 1
                AND used_count < max_uses
                AND (expires_at IS NULL OR datetime(expires_at) >= datetime(?))
                AND EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND source_order_id = ?)
                AND NOT EXISTS (SELECT 1 FROM coupon_redemptions WHERE code = ? AND user_id = ?)`
          )
          .bind(existing.coupon_code, nowIso, subId, existing.id, existing.coupon_code, existing.user_id)
      );

      redemptionIdx = statements.length;
      const insertRedemptionSql = requireCouponAvailable
        ? `INSERT INTO coupon_redemptions (code, user_id, order_id, redeemed_at)
           SELECT ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND source_order_id = ?)`
        : `INSERT OR IGNORE INTO coupon_redemptions (code, user_id, order_id, redeemed_at)
           SELECT ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND source_order_id = ?)`;
      statements.push(
        db
          .prepare(insertRedemptionSql)
          .bind(existing.coupon_code, existing.user_id, existing.id, nowIso, subId, existing.id)
      );
    }

    // ATOMIC ROLLBACK INVARIANT GUARD (Rev 3.1 + BE-04):
    // If THIS batch transitioned `orders.status` to `paid` (`paid_at = nowIso`), then:
    //   1. THIS batch's subscription (`id = subId, source_order_id = existing.id`) MUST exist, AND
    //   2. `users` row MUST be updated to the exact new tier/expiry/timestamp, AND
    //   3. When `requireCouponAvailable` is true, `coupon_redemptions` row MUST exist for this order.
    // Otherwise force a `CHECK` constraint violation on `orders.status` so SQLite/D1 rolls back
    // the ENTIRE batch atomically (even if `PRAGMA foreign_keys` were disabled, an orphan
    // subscription row conflicted on `source_order_id`, or a concurrent order changed `plan_expires_at`).
    statements.push(
      db
        .prepare(
          `UPDATE orders
              SET status = CASE
                WHEN status = 'paid'
                 AND paid_at = ?
                 AND (
                   NOT EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND source_order_id = ?)
                   OR NOT EXISTS (
                     SELECT 1 FROM users
                      WHERE id = ?
                        AND plan_tier = ?
                        AND plan_expires_at = ?
                        AND updated_at = ?
                   )
                   OR (
                     ? = 1
                     AND NOT EXISTS (
                       SELECT 1 FROM coupon_redemptions
                        WHERE code = ? AND user_id = ? AND order_id = ?
                     )
                   )
                 )
                THEN '__ABORT_PARTIAL_FULFILLMENT__'
                ELSE status
              END
            WHERE id = ?`
        )
        .bind(
          nowIso,
          subId,
          existing.id,
          existing.user_id,
          safePlanTier,
          expiresAt,
          nowIso,
          requireCouponAvailable ? 1 : 0,
          existing.coupon_code || '',
          existing.user_id,
          existing.id,
          existing.id
        )
    );

    try {
      batchResults = await db.batch<{ success?: boolean; meta?: { changes?: number } }>(statements);
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const freshOrder = (await db
        .prepare('SELECT * FROM orders WHERE order_code = ?')
        .bind(existing.order_code)
        .first()) as D1OrderRow | null;

      if (freshOrder?.status === 'paid') {
        return { ok: true, alreadyPaid: true, order: freshOrder };
      }

      // BE-04: If the batch rolled back solely because another concurrent order mutated `users.plan_tier`
      // or `users.plan_expires_at`, retry ONCE with fresh user state so days stack cleanly.
      const retryableOrderStatus =
        freshOrder?.status === 'pending' ||
        (params.allowRescueFromExpired === true &&
          (freshOrder?.status === 'expired' || freshOrder?.status === 'cancelled'));
      if (
        attempt < MAX_USER_CAS_ATTEMPTS - 1 &&
        retryableOrderStatus &&
        /CHECK constraint failed/i.test(msg)
      ) {
        const freshUserRow = await db
          .prepare('SELECT plan_tier, plan_expires_at FROM users WHERE id = ?')
          .bind(existing.user_id)
          .first<{ plan_tier?: string; plan_expires_at?: string | null }>();
        const freshPlanTier = freshUserRow ? normalizePlanTier(freshUserRow.plan_tier) : null;
        const freshExpires = freshUserRow?.plan_expires_at ? String(freshUserRow.plan_expires_at) : '';
        if (
          freshUserRow &&
          (freshPlanTier !== expectedUserPlanTier || freshExpires !== expectedUserPlanExpiresAt)
        ) {
          continue;
        }
      }

      if (/UNIQUE constraint failed/i.test(msg) && /coupon_redemptions/i.test(msg)) {
        return {
          ok: false,
          reason: 'coupon_already_redeemed',
          order: freshOrder || existing,
          error: `Bạn đã sử dụng mã ưu đãi "${existing.coupon_code || ''}" trước đó rồi.`,
        };
      }

      if (requireCouponAvailable && /CHECK constraint failed/i.test(msg)) {
        const redeemedRow = existing.coupon_code
          ? await db
              .prepare('SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1')
              .bind(existing.coupon_code, existing.user_id)
              .first()
          : null;
        if (redeemedRow) {
          return {
            ok: false,
            reason: 'coupon_already_redeemed',
            order: freshOrder || existing,
            error: `Bạn đã sử dụng mã ưu đãi "${existing.coupon_code || ''}" trước đó rồi.`,
          };
        }
        const couponNow = existing.coupon_code
          ? await db.prepare('SELECT * FROM coupons WHERE code = ?').bind(existing.coupon_code).first()
          : null;
        const couponInvalid =
          !couponNow ||
          !Number(couponNow.active) ||
          Number(couponNow.used_count) >= Number(couponNow.max_uses) ||
          (couponNow.expires_at ? Date.parse(String(couponNow.expires_at)) < effectiveNowMs : false);
        if (couponInvalid) {
          return {
            ok: false,
            reason: 'coupon_exhausted',
            order: freshOrder || existing,
            error: 'Mã giảm giá đã hết lượt hoặc không còn hiệu lực.',
          };
        }
      }

      if (/UNIQUE constraint failed/i.test(msg) && /subscriptions/i.test(msg)) {
        return {
          ok: false,
          reason: 'subscription_constraint',
          order: freshOrder || existing,
          error: 'Gói học của đơn hàng này đã tồn tại hoặc vi phạm ràng buộc duy nhất.',
        };
      }

      if (/CHECK constraint failed/i.test(msg)) {
        const existingSub = await db
          .prepare('SELECT id FROM subscriptions WHERE source_order_id = ?')
          .bind(existing.id)
          .first();
        if (existingSub) {
          return {
            ok: false,
            reason: 'subscription_constraint',
            order: freshOrder || existing,
            error: 'Gói học của đơn hàng này đã tồn tại hoặc vi phạm ràng buộc duy nhất.',
          };
        }
      }

      return {
        ok: false,
        reason: 'atomic_rollback',
        order: freshOrder || existing,
        error: 'Không thể kích hoạt đơn hàng một cách nguyên tử (giao dịch đã hoàn tác an toàn).',
      };
    }
  }

  // EXPLICIT `meta.changes` VERIFICATION (Rev 3.1 — never rely solely on absence of SQL exception!)
  const orderChanges = Number(batchResults[orderIdx]?.meta?.changes ?? 0);
  const subChanges = Number(batchResults[subIdx]?.meta?.changes ?? 0);
  const userChanges = Number(batchResults[userIdx]?.meta?.changes ?? 0);
  const couponChanges = couponIdx >= 0 ? Number(batchResults[couponIdx]?.meta?.changes ?? 0) : null;
  const redemptionChanges =
    redemptionIdx >= 0 ? Number(batchResults[redemptionIdx]?.meta?.changes ?? 0) : null;

  const updatedOrder = (await db
    .prepare('SELECT * FROM orders WHERE order_code = ?')
    .bind(existing.order_code)
    .first()) as D1OrderRow | null;

  if (orderChanges === 0) {
    if (updatedOrder?.status === 'paid') {
      return { ok: true, alreadyPaid: true, order: updatedOrder };
    }
    if (updatedOrder?.status === 'pending') {
      if (requireCouponAvailable && existing.coupon_code) {
        const redeemedRow = await db
          .prepare('SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1')
          .bind(existing.coupon_code, existing.user_id)
          .first();
        if (redeemedRow) {
          return {
            ok: false,
            reason: 'coupon_already_redeemed',
            order: updatedOrder,
            error: `Bạn đã sử dụng mã ưu đãi "${existing.coupon_code}" trước đó rồi.`,
          };
        }
        const couponNow = await db
          .prepare('SELECT * FROM coupons WHERE code = ?')
          .bind(existing.coupon_code)
          .first();
        const couponInvalid =
          !couponNow ||
          !Number(couponNow.active) ||
          Number(couponNow.used_count) >= Number(couponNow.max_uses) ||
          (couponNow.expires_at ? Date.parse(String(couponNow.expires_at)) < effectiveNowMs : false);
        if (couponInvalid) {
          return {
            ok: false,
            reason: 'coupon_exhausted',
            order: updatedOrder,
            error: 'Mã giảm giá đã hết lượt hoặc không còn hiệu lực.',
          };
        }
      }
      return {
        ok: false,
        reason: 'insufficient_amount',
        order: updatedOrder,
        error: `Số tiền thanh toán không đủ cho đơn hàng #${existing.order_code}.`,
      };
    }
    return {
      ok: false,
      reason: 'invalid_status',
      order: updatedOrder || existing,
      error: `Đơn hàng #${existing.order_code} không còn ở trạng thái chờ thanh toán.`,
    };
  }

  if (
    orderChanges !== 1 ||
    subChanges !== 1 ||
    userChanges !== 1 ||
    (requireCouponAvailable && (couponChanges !== 1 || redemptionChanges !== 1))
  ) {
    return {
      ok: false,
      reason: 'partial_batch_mismatch',
      order: updatedOrder || existing,
      error: 'Phát hiện số dòng cập nhật không đồng nhất trong giao dịch kích hoạt đơn hàng.',
    };
  }

  const couponExhaustedWarning = Boolean(
    hasCoupon && !requireCouponAvailable && couponChanges === 0
  );

  if (couponExhaustedWarning) {
    await writeAuditLogSafe(
      db,
      params.actor || 'worker_payos',
      'coupon_exhausted_after_payment',
      existing.order_code,
      `Đơn PayOS #${existing.order_code} đã thanh toán thật ${existing.final_amount_vnd}đ nhưng mã ${existing.coupon_code} đã hết lượt khi đối soát; đã cấp gói và giữ nguyên trần used_count.`
    );
  }

  const overpaymentVnd =
    !skipAmountCheck &&
    typeof paidAmountVnd === 'number' &&
    Number.isFinite(paidAmountVnd) &&
    paidAmountVnd > finalAmountVnd
      ? paidAmountVnd - finalAmountVnd
      : 0;

  if (overpaymentVnd > 0) {
    await writeAuditLogSafe(
      db,
      params.actor || 'worker_payos',
      'payos_overpayment_detected',
      existing.order_code,
      `Đơn #${existing.order_code} thanh toán dư: cần ${finalAmountVnd}đ, thực nhận ${paidAmountVnd}đ, chênh lệch +${overpaymentVnd}đ.`
    );
  }

  await writeAuditLogSafe(
    db,
    params.actor || 'worker_payos',
    'payos_order_fulfilled',
    existing.order_code,
    `Kích hoạt đơn #${existing.order_code} (${PAYOS_PLAN_LABELS_VI[safePlanTier]}, ${existing.duration_days} ngày, ${existing.final_amount_vnd}đ, hết hạn ${expiresAt}).`
  );

  return {
    ok: true,
    alreadyPaid: false,
    couponExhaustedWarning,
    ...(overpaymentVnd > 0 ? { overpaymentVnd } : {}),
    order: updatedOrder || existing,
    expiresAt,
  };
}

// ═══ ROUTE HANDLERS ═══
