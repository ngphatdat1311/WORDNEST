/**
 * WordNest Cloudflare D1 Worker — PayOS Public Checkout & Live Order Status Polling
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 */

import {
  buildPayosTransferContent,
  calculateCouponDiscountCore,
  detectPlanTierSwitch,
  getSharedBillingSku,
  type SharedCouponLike,
} from '../../../../src/lib/shared-payos-core.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  jsonResponse,
  mapUserRow,
  recordRateFailurePersistent,
  toPublicUser,
  writeAuditLogSafe,
} from '../helpers.ts';
import { ensureCommercialTables } from '../schema.ts';
import {
  MAX_ORDER_POLL_PER_WINDOW,
  MAX_PUBLIC_CHECKOUT_PER_WINDOW,
  ORDER_POLL_WINDOW_MS,
  type D1Database,
  type Env,
  type ExecutionContext,
} from '../types.ts';
import {
  createPayosPaymentLinkWorker,
  dispatchWorkerReceiptForOrder,
  getWorkerPayosConfig,
  mapD1CouponRow,
  mapD1OrderRowToPublic,
  PendingCouponOrderConflictError,
  queryPayosOrderLiveStatusWorker,
  readRequestTextWithLimit,
  resolvePayosReturnOrigin,
  type D1OrderRow,
} from './payos-shared.ts';
import {
  fulfillPaidOrderAtomicD1,
  insertPendingOrderWriteAheadD1,
} from './payos-fulfill.ts';


let cachedWorkerCheckoutEnabled: { value: boolean; expiresAt: number } | null = null;

async function isWorkerPayosCheckoutEnabled(db: D1Database): Promise<boolean> {
  const now = Date.now();
  if (cachedWorkerCheckoutEnabled && cachedWorkerCheckoutEnabled.expiresAt > now) {
    return cachedWorkerCheckoutEnabled.value;
  }
  try {
    const row = await db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .bind('system_config_v1')
      .first<{ value_json?: string }>();
    let enabled = true;
    if (row?.value_json) {
      const parsed = JSON.parse(row.value_json) as { featureFlags?: { enablePayosCheckout?: boolean } };
      if (parsed?.featureFlags?.enablePayosCheckout === false) {
        enabled = false;
      }
    }
    cachedWorkerCheckoutEnabled = { value: enabled, expiresAt: now + 15_000 };
    return enabled;
  } catch {
    return true;
  }
}

/**
 * `POST /public/billing/checkout` (Bearer authenticated learner/admin)
 */
export async function handlePublicBillingCheckout(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const auth = await authenticateBearerUser(request, env);
  if (!auth.ok) return authErrorResponse(auth);

  // Security (BILL-001 / TD-001): Enforce Admin featureFlags.enablePayosCheckout symmetrically on Worker
  if (auth.user.role !== 'admin') {
    const checkoutEnabled = await isWorkerPayosCheckoutEnabled(env.DB);
    if (!checkoutEnabled) {
      return jsonResponse(
        {
          ok: false,
          code: 'CHECKOUT_DISABLED',
          error: 'Cổng thanh toán VietQR đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
        },
        503
      );
    }
  }

  const checkoutKey = `checkout::${auth.user.id}`;
  const rl = await checkRateLimitPersistent(env.DB, checkoutKey, MAX_PUBLIC_CHECKOUT_PER_WINDOW);
  if (!rl.allowed) {
    return jsonResponse(
      {
        ok: false,
        error: `Bạn tạo đơn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
      },
      429,
      { 'Retry-After': String(rl.retryAfterSec || 60) }
    );
  }

  const rawBody = await readRequestTextWithLimit(request, 8 * 1024);
  if (!rawBody.ok) {
    return jsonResponse({ ok: false, error: rawBody.error }, rawBody.status);
  }

  let body: {
    skuId?: unknown;
    couponCode?: unknown;
    acknowledgePlanSwitch?: unknown;
    confirmPlanSwitch?: unknown;
  };
  try {
    body = JSON.parse(rawBody.text) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }

  const skuId = typeof body?.skuId === 'string' ? body.skuId.trim() : '';
  const allowTestSku = String(env.WORDNEST_ENABLE_2K_TEST_SKU || '').trim() === '1';
  const sku = getSharedBillingSku(skuId, { allowTestSku });
  if (!sku) {
    return jsonResponse({ ok: false, error: 'Gói học không hợp lệ hoặc đã ngừng áp dụng.' }, 400);
  }

  // Policy PA3 + BE-04 Guard: require explicit user confirmation on tier switches/downgrades
  const switchCheck = detectPlanTierSwitch(
    auth.user.planTier,
    auth.user.planExpiresAt,
    sku.planTier
  );
  if (switchCheck.requiresConfirmation) {
    const isPa3SelfStudyToPro = switchCheck.warningCode === 'PLAN_SWITCH_ACK_REQUIRED';
    const isConfirmed = isPa3SelfStudyToPro
      ? body?.acknowledgePlanSwitch === true || body?.confirmPlanSwitch === true
      : body?.confirmPlanSwitch === true;
    if (!isConfirmed) {
      return jsonResponse(
        {
          ok: false,
          code: switchCheck.warningCode || 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
          requiresAcknowledgement: true,
          requiresConfirmation: true,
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

  await recordRateFailurePersistent(env.DB, checkoutKey);
  await ensureCommercialTables(env.DB);

  // Optional coupon lookup & validation via SSOT
  let coupon: SharedCouponLike | null = null;
  const cleanCouponCode =
    typeof body?.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
  if (cleanCouponCode) {
    const couponRow = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?')
      .bind(cleanCouponCode)
      .first();
    if (!couponRow) {
      return jsonResponse(
        { ok: false, error: `Mã giảm giá "${cleanCouponCode}" không tồn tại.` },
        400
      );
    }
    coupon = mapD1CouponRow(couponRow);
  }

  const calc = calculateCouponDiscountCore(sku.amountVnd, coupon);
  if (calc.error) {
    return jsonResponse({ ok: false, error: calc.error }, 400);
  }

  // MR-22 & R2-MED-1: Early per-user coupon redemption & active-pending check BEFORE creating PayOS link or 0đ order
  const buildPendingCouponConflictResponse = async (code: string): Promise<Response> => {
    const activePending = await env.DB.prepare(
      `SELECT order_code FROM orders WHERE user_id = ? AND coupon_code = ? AND status = 'pending' LIMIT 1`
    )
      .bind(auth.user.id, code)
      .first<{ order_code?: string }>();
    const pendingOrderCode = activePending?.order_code ? String(activePending.order_code) : null;
    return jsonResponse(
      {
        ok: false,
        code: 'COUPON_ORDER_PENDING',
        pendingOrderCode,
        error: pendingOrderCode
          ? `Bạn đang có đơn hàng #${pendingOrderCode} chờ thanh toán với mã ưu đãi "${code}". Vui lòng hoàn tất hoặc hủy đơn hiện tại trước khi tạo đơn mới.`
          : `Bạn đang có một đơn hàng chờ thanh toán với mã ưu đãi "${code}". Vui lòng hoàn tất hoặc hủy đơn hiện tại trước khi tạo đơn mới.`,
      },
      409
    );
  };

  if (coupon) {
    const priorRedemption = await env.DB.prepare(
      'SELECT code FROM coupon_redemptions WHERE code = ? AND user_id = ? LIMIT 1'
    )
      .bind(coupon.code, auth.user.id)
      .first<{ code?: string }>();
    if (priorRedemption) {
      return jsonResponse(
        {
          ok: false,
          code: 'COUPON_ALREADY_REDEEMED',
          error: `Bạn đã sử dụng mã ưu đãi "${coupon.code}" trước đó rồi.`,
        },
        409
      );
    }

    const pendingWithCoupon = await env.DB.prepare(
      `SELECT order_code FROM orders WHERE user_id = ? AND coupon_code = ? AND status = 'pending' LIMIT 1`
    )
      .bind(auth.user.id, coupon.code)
      .first<{ order_code?: string }>();
    if (pendingWithCoupon) {
      return buildPendingCouponConflictResponse(coupon.code);
    }

    // BE-09: For paid coupon checkout (`discount < 100%`), also count recent active pending orders
    // (15-min window) so burst campaigns cannot mint 100 discounted QRs for a `max_uses = 10` coupon.
    if (calc.finalAmountVnd > 0) {
      const pendingWindowIso = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const pendingCountRow = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt
           FROM orders
          WHERE status = 'pending'
            AND coupon_code = ?
            AND created_at >= ?`
      )
        .bind(coupon.code, pendingWindowIso)
        .first<{ cnt?: number }>();
      const activePendingCount = Number(pendingCountRow?.cnt || 0);
      if (coupon.usedCount + activePendingCount >= coupon.maxUses) {
        return jsonResponse(
          {
            ok: false,
            code: 'COUPON_EXHAUSTED',
            error:
              'Mã giảm giá đã hết lượt hoặc đang có đơn chờ thanh toán hết suất ưu đãi. Vui lòng thử lại sau ít phút.',
          },
          409
        );
      }
    }
  }

  // Case 1: 100% discount coupon (0 VND) -> atomic fulfillment without calling PayOS
  if (calc.finalAmountVnd === 0) {
    let pendingOrder: D1OrderRow;
    try {
      pendingOrder = await insertPendingOrderWriteAheadD1(env.DB, {
        userId: auth.user.id,
        planTier: sku.planTier,
        durationDays: sku.durationDays,
        amountVnd: sku.amountVnd,
        discountVnd: calc.discountVnd,
        finalAmountVnd: 0,
        couponCode: coupon?.code ?? null,
        paymentProvider: 'coupon_100',
      });
    } catch (err) {
      if (err instanceof PendingCouponOrderConflictError) {
        return buildPendingCouponConflictResponse(err.couponCode);
      }
      throw err;
    }

    const fulfilled = await fulfillPaidOrderAtomicD1(env.DB, {
      orderCode: pendingOrder.order_code,
      providerTxId: `coupon_${coupon?.code || 'FREE'}`,
      paidAmountVnd: 0,
      skipAmountCheck: false,
      skipCouponRedeem: !coupon,
      requireCouponAvailable: Boolean(coupon),
      actor: 'worker_coupon_100',
    });

    if (!fulfilled.ok) {
      // Cancel the unused 0đ pending order so no orphan pending 0đ record remains
      await env.DB.prepare(
        `UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'pending'`
      )
        .bind(new Date().toISOString(), pendingOrder.id)
        .run()
        .catch(() => {});
      const errorCode =
        fulfilled.reason === 'coupon_already_redeemed'
          ? 'COUPON_ALREADY_REDEEMED'
          : fulfilled.reason === 'coupon_exhausted'
            ? 'COUPON_EXHAUSTED'
            : 'FULFILL_FAILED';
      const status =
        fulfilled.reason === 'coupon_already_redeemed' || fulfilled.reason === 'coupon_exhausted'
          ? 409
          : 400;
      return jsonResponse(
        {
          ok: false,
          code: errorCode,
          error: fulfilled.error || 'Không thể kích hoạt gói ưu đãi lúc này.',
        },
        status
      );
    }

    const freshUserRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(auth.user.id)
      .first();
    const freshUser = freshUserRow ? toPublicUser(mapUserRow(freshUserRow)) : toPublicUser(auth.user);

    return jsonResponse({
      ok: true,
      instantActivated: true,
      order: mapD1OrderRowToPublic((fulfilled.order || pendingOrder) as unknown as Record<string, unknown>),
      expiresAt: fulfilled.expiresAt,
      user: freshUser,
    });
  }

  // Case 2: Paid PayOS VietQR Checkout (Write-Ahead Pending Order)
  const payosCfg = getWorkerPayosConfig(env);
  if (!payosCfg) {
    return jsonResponse(
      {
        ok: false,
        error: 'Cổng thanh toán PayOS đang được cấu hình. Vui lòng thử lại sau.',
      },
      503
    );
  }

  let pendingOrder: D1OrderRow;
  try {
    pendingOrder = await insertPendingOrderWriteAheadD1(env.DB, {
      userId: auth.user.id,
      planTier: sku.planTier,
      durationDays: sku.durationDays,
      amountVnd: sku.amountVnd,
      discountVnd: calc.discountVnd,
      finalAmountVnd: calc.finalAmountVnd,
      couponCode: coupon?.code ?? null,
      paymentProvider: 'payos',
    });
  } catch (err) {
    if (err instanceof PendingCouponOrderConflictError) {
      return buildPendingCouponConflictResponse(err.couponCode);
    }
    throw err;
  }

  // MR-34 (D5 & C3): Derive clean Worker return/cancel URLs with ZERO pre-existing `?` query strings.
  // NOTE: `workers.dev` PayOS compatibility is UNVERIFIED / NEEDS VALIDATION.
  const returnOrigin = resolvePayosReturnOrigin(request, env);
  const returnUrl = `${returnOrigin}/public/billing/return`;
  const cancelUrl = `${returnOrigin}/public/billing/return/cancel`;
  const description = buildPayosTransferContent(pendingOrder.order_code);

  const linkRes = await createPayosPaymentLinkWorker(payosCfg, {
    orderCode: pendingOrder.order_code,
    amountVnd: calc.finalAmountVnd,
    description,
    returnUrl,
    cancelUrl,
  });

  if (!linkRes.ok) {
    if (linkRes.outcome === 'REJECTED_BY_PAYOS') {
      // PayOS deterministically rejected creating the payment request -> cancel Write-Ahead order
      await env.DB.prepare(
        `UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'pending'`
      )
        .bind(new Date().toISOString(), pendingOrder.id)
        .run()
        .catch(() => {});
      return jsonResponse(
        { ok: false, error: linkRes.error, payosCode: linkRes.payosCode },
        400
      );
    }

    // TRANSPORT_OR_TIMEOUT: PayOS MAY have created the payment link!
    // MUST KEEP order `pending` in D1 (NEVER mark `expired` or `cancelled`) so polling/cron can reconcile!
    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        auth.user.username,
        'payos_checkout_timeout',
        pendingOrder.order_code,
        `Write-Ahead order #${pendingOrder.order_code} giữ trạng thái pending chờ đối soát do lỗi kết nối/timeout PayOS: ${linkRes.error}`
      )
    );
    return jsonResponse(
      {
        ok: false,
        retryable: true,
        pendingOrderCode: pendingOrder.order_code,
        error:
          'Kết nối tới PayOS tạm thời gián đoạn. Đơn hàng đã được ghi nhận chờ đối soát — vui lòng kiểm tra lại sau vài giây.',
      },
      504
    );
  }

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE orders
        SET checkout_url = ?,
            qr_code = ?,
            provider_tx_id = COALESCE(provider_tx_id, ?),
            updated_at = ?
      WHERE id = ? AND status = 'pending'`
  )
    .bind(linkRes.checkoutUrl, linkRes.qrCode, linkRes.providerTxId, nowIso, pendingOrder.id)
    .run();

  const updatedRow =
    (await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(pendingOrder.id).first()) ||
    ({
      ...pendingOrder,
      checkout_url: linkRes.checkoutUrl,
      qr_code: linkRes.qrCode,
      provider_tx_id: linkRes.providerTxId,
      updated_at: nowIso,
    } as Record<string, unknown>);

  return jsonResponse({
    ok: true,
    sandboxMode: false,
    order: mapD1OrderRowToPublic(updatedRow),
    qrCode: linkRes.qrCode,
    checkoutUrl: linkRes.checkoutUrl,
    transferContent: description,
    bankInfo: linkRes.bankInfo,
  });
}

/**
 * `GET /public/billing/orders/:orderCode` (Bearer authenticated, caller's own order + live PayOS rescue)
 * Preserves snake_case `order` D1 row for 100% backward compatibility with `commercialGetOrderByCode`.
 */
export async function handlePublicBillingOrderStatus(
  request: Request,
  orderCodeRaw: string,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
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
  let orderCode: string;
  try {
    orderCode = decodeURIComponent(orderCodeRaw).trim();
  } catch {
    return jsonResponse({ ok: false, error: 'Mã đơn hàng không hợp lệ.' }, 400);
  }
  if (!orderCode) {
    return jsonResponse({ ok: false, error: 'Mã đơn hàng không hợp lệ.' }, 400);
  }
  let row = (await env.DB.prepare('SELECT * FROM orders WHERE order_code = ? AND user_id = ?')
    .bind(orderCode, auth.user.id)
    .first()) as D1OrderRow | null;

  if (!row) {
    return jsonResponse({ ok: true, order: null, paid: false });
  }

  let freshPublicUser: ReturnType<typeof toPublicUser> | undefined;
  let warning: string | undefined;

  if (row.status === 'pending' && row.payment_provider === 'payos') {
    const payosCfg = getWorkerPayosConfig(env);
    if (payosCfg) {
      const live = await queryPayosOrderLiveStatusWorker(payosCfg, row.order_code);
      if (live.kind === 'PAID') {
        const fulfilled = await fulfillPaidOrderAtomicD1(env.DB, {
          orderCode: row.order_code,
          providerTxId: live.providerTxId,
          paidAmountVnd: live.amountPaid,
          actor: 'worker_order_poll',
        });
        if (fulfilled.ok) {
          row = (fulfilled.order as D1OrderRow) || row;
          const userRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
            .bind(auth.user.id)
            .first();
          if (userRow) freshPublicUser = toPublicUser(mapUserRow(userRow));
          if (!fulfilled.alreadyPaid) {
            ctx.waitUntil(
              dispatchWorkerReceiptForOrder(
                env,
                row.order_code,
                typeof live.amountPaid === 'number' ? live.amountPaid : Number(row.amount_vnd) || 0
              )
            );
          }
        } else {
          warning = fulfilled.error;
          ctx.waitUntil(
            writeAuditLogSafe(
              env.DB,
              'worker_order_poll',
              'payos_poll_fulfill_rejected',
              row.order_code,
              `Đối soát trực tiếp đơn #${row.order_code} bị từ chối (${fulfilled.reason}): ${fulfilled.error || ''}`
            )
          );
        }
      } else if (live.kind === 'CANCELLED' || live.kind === 'EXPIRED') {
        const nextStatus = live.kind === 'CANCELLED' ? 'cancelled' : 'expired';
        await env.DB.prepare(
          `UPDATE orders SET status = ?, updated_at = ? WHERE order_code = ? AND status = 'pending'`
        )
          .bind(nextStatus, new Date().toISOString(), row.order_code)
          .run();
        const refreshed = (await env.DB.prepare(
          'SELECT * FROM orders WHERE order_code = ? AND user_id = ?'
        )
          .bind(row.order_code, auth.user.id)
          .first()) as D1OrderRow | null;
        if (refreshed) row = refreshed;
      }
      // PENDING / PROCESSING / UNDERPAID / NOT_FOUND / NETWORK_ERROR / API_ERROR ->
      // strictly keep `pending` (NEVER mark `expired` on poll!)
    }
  }

  return jsonResponse({
    ok: true,
    order: row,
    paid: row.status === 'paid',
    ...(freshPublicUser ? { user: freshPublicUser } : {}),
    ...(warning ? { warning } : {}),
  });
}
