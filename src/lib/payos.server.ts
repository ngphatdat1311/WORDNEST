import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { SUPPORT_EMAIL } from './app-config.ts';
import {
  dbFindUserById,
  getD1EndpointUrl,
  getRequestBearerToken,
  isCloudGatewayMode,
  type PlanTier,
  type PublicAuthUser,
} from './auth-db.server.ts';
import {
  commercialCheckoutCloudGateway,
  commercialCreateOrder,
  commercialFindCoupon,
  commercialGetOrderByCode,
  commercialGrantSubscription,
  commercialListAllOrders,
  commercialRedeemClubCodeCloudGateway,
  commercialRedeemCoupon,
  commercialTransitionOrderToPaidAtomic,
  commercialUpdateOrderStatus,
  type CouponRecord,
  type OrderRecord,
} from './commercial-db.server.ts';
import { sendWordNestReceiptEmail } from './email-resend.server.ts';
import { BILLING_SKUS, type BillingSkuId, type BillingSkuSpec } from './billing-catalog.ts';
import {
  buildPayosDataCanonical,
  buildPayosPaymentRequestCanonical,
  calculateCouponDiscountCore,
  computeNextExpirationIsoCore,
  detectPlanTierSwitch,
  generatePayosOrderCodeWeb,
  getSharedBillingSku,
  parsePayosStatusAmountPaid,
  PAYOS_API_BASE_URL,
  PAYOS_PLAN_LABELS_VI,
} from './shared-payos-core.ts';

export { BILLING_SKUS, type BillingSkuId, type BillingSkuSpec };

export function getBillingSku(skuId: string): BillingSkuSpec | null {
  const allowTestSku =
    process.env.NODE_ENV !== 'production' || process.env.WORDNEST_ENABLE_2K_TEST_SKU === '1';
  const core = getSharedBillingSku(skuId, { allowTestSku });
  if (!core) return null;
  return BILLING_SKUS[core.id];
}

export function getPayosConfig(): {
  clientId: string;
  apiKey: string;
  checksumKey: string;
} | null {
  const clientId = (process.env.PAYOS_CLIENT_ID || '').trim();
  const apiKey = (process.env.PAYOS_API_KEY || '').trim();
  const checksumKey = (process.env.PAYOS_CHECKSUM_KEY || '').trim();
  if (!clientId || !apiKey || !checksumKey) return null;
  return { clientId, apiKey, checksumKey };
}

/**
 * MR-24 Production Fail-Closed Guard:
 * Blocks the legacy direct-D1 PayOS path in production unless explicitly opted-in via
 * `WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS=1`. Production deployments route PayOS through
 * the Cloudflare Worker `/public/billing/*` gateway (both Desktop Cloud Gateway mode
 * and Web `cloudflare_d1` mode when a user Bearer token is present).
 */
export function isLegacyDirectPayosBlockedInProduction(): boolean {
  return (
    process.env.NODE_ENV === 'production' &&
    !isCloudGatewayMode() &&
    String(process.env.WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS || '').trim() !== '1'
  );
}

/**
 * Returns true when interactive billing calls (checkout, order poll, club redeem)
 * should route through Cloudflare Worker `/public/billing/*` endpoints:
 * - Always true in Desktop Cloud Gateway mode (`isCloudGatewayMode() === true`).
 * - True in Web `cloudflare_d1` mode whenever `getD1EndpointUrl()` is configured AND
 *   a user session `bearerToken` is available (so Web production never hits the blocked
 *   legacy direct-D1 PayOS path or needs `PAYOS_*` secrets inside the Next.js server).
 * - Always false when explicitly in `local_file` dev/test mode.
 */
export function shouldUseWorkerBillingGateway(bearerToken?: string): boolean {
  if ((process.env.WORDNEST_AUTH_MODE || '').trim().toLowerCase() === 'local_file') {
    return false;
  }
  if (isCloudGatewayMode()) {
    return true;
  }
  const workerUrl = getD1EndpointUrl();
  const token = (bearerToken || getRequestBearerToken() || '').trim();
  return Boolean(workerUrl && token);
}

/**
 * Generates a unique numeric PayOS orderCode (10 digits, safely under JS MAX_SAFE_INTEGER).
 */
export function generatePayosOrderCode(): string {
  return generatePayosOrderCodeWeb();
}

/**
 * Official PayOS v2 payment request signature:
 * HMAC-SHA256 hex of `amount=...&cancelUrl=...&description=...&orderCode=...&returnUrl=...`
 */
export function signPayosPaymentRequest(
  params: {
    amount: number;
    cancelUrl: string;
    description: string;
    orderCode: number;
    returnUrl: string;
  },
  checksumKey: string
): string {
  const canonical = buildPayosPaymentRequestCanonical(params);
  return crypto.createHmac('sha256', checksumKey).update(canonical).digest('hex');
}

/**
 * Official PayOS v2 webhook signature verification:
 * Sort all top-level keys of `data` alphabetically, serialize `key=value`, HMAC-SHA256 hex,
 * and verify with constant-time comparison.
 */
export function computePayosDataSignature(
  data: Record<string, unknown>,
  checksumKey: string
): string {
  const canonical = buildPayosDataCanonical(data);
  return crypto.createHmac('sha256', checksumKey).update(canonical).digest('hex');
}

export function verifyPayosWebhookSignature(
  data: Record<string, unknown>,
  signature: string,
  checksumKey: string
): boolean {
  if (
    typeof signature !== 'string' ||
    typeof checksumKey !== 'string' ||
    !signature ||
    !checksumKey ||
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  ) {
    return false;
  }
  const cleanSig = signature.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanSig)) {
    return false;
  }
  const expected = computePayosDataSignature(data, checksumKey);
  const a = Buffer.from(cleanSig, 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function calculateCouponDiscount(
  baseAmountVnd: number,
  coupon: CouponRecord | null
): { discountVnd: number; finalAmountVnd: number; error?: string } {
  return calculateCouponDiscountCore(baseAmountVnd, coupon);
}

/**
 * Computes extended expiration date cleanly without losing remaining days on an active paid plan.
 */
export function computeNextExpirationIso(
  currentPlanTier: PlanTier | undefined,
  currentExpiresAt: string | null | undefined,
  nextPlanTier: Exclude<PlanTier, 'free'>,
  durationDays: number,
  nowMs: number = Date.now()
): string {
  return computeNextExpirationIsoCore(
    currentPlanTier,
    currentExpiresAt,
    nextPlanTier,
    durationDays,
    nowMs
  );
}

const PLAN_LABELS_VI = PAYOS_PLAN_LABELS_VI;

/**
 * Idempotent Order Fulfillment (Anti-Double-Stacking):
 * Guaranteed to extend the subscription & send receipt AT MOST ONCE per orderCode,
 * even if PayOS sends duplicate webhooks or reconciliation runs concurrently.
 */
export async function fulfillPaidOrderOnce(params: {
  orderCode: string;
  providerTxId?: string | null;
  paidAmountVnd?: number;
  skipAmountCheck?: boolean;
  skipCouponRedeem?: boolean;
  actor?: string;
}): Promise<{
  ok: boolean;
  alreadyPaid?: boolean;
  order?: OrderRecord;
  expiresAt?: string;
  error?: string;
}> {
  if (isLegacyDirectPayosBlockedInProduction()) {
    return {
      ok: false,
      error:
        'Luồng kích hoạt đơn PayOS trực tiếp cũ bị khóa trong Production (cần Cloud Gateway hoặc WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS=1).',
    };
  }
  const existing = await commercialGetOrderByCode(params.orderCode);
  if (!existing) {
    return { ok: false, error: `Không tìm thấy đơn hàng #${params.orderCode}.` };
  }
  if (existing.status === 'paid') {
    return { ok: true, alreadyPaid: true, order: existing };
  }
  if (existing.status !== 'pending') {
    return {
      ok: false,
      order: existing,
      error: `Đơn hàng #${existing.orderCode} đang ở trạng thái "${existing.status}" nên không thể kích hoạt.`,
    };
  }

  if (!params.skipAmountCheck && params.paidAmountVnd !== undefined) {
    if (
      typeof params.paidAmountVnd !== 'number' ||
      !Number.isFinite(params.paidAmountVnd) ||
      params.paidAmountVnd < existing.finalAmountVnd
    ) {
      return {
        ok: false,
        order: existing,
        error: `Số tiền thanh toán không đủ (nhận ${Number.isFinite(params.paidAmountVnd) ? params.paidAmountVnd : 0}đ, cần ${existing.finalAmountVnd}đ).`,
      };
    }
  }

  const user = await dbFindUserById(existing.userId);
  if (!user) {
    return { ok: false, error: 'Không tìm thấy tài khoản học viên gắn với đơn hàng.' };
  }

  // Atomically transition pending -> paid so concurrent webhook/poll/reconcile calls
  // can NEVER grant subscription or send receipt more than once.
  const nowIso = new Date().toISOString();
  const transition = await commercialTransitionOrderToPaidAtomic({
    orderCode: existing.orderCode,
    providerTxId: params.providerTxId ?? existing.providerTxId ?? `tx_${existing.orderCode}`,
    paidAt: nowIso,
    paidAmountVnd: params.paidAmountVnd,
    skipAmountCheck: params.skipAmountCheck,
  });

  if (!transition.transitioned) {
    if (transition.reason === 'already_paid' || transition.order?.status === 'paid') {
      return { ok: true, alreadyPaid: true, order: transition.order || existing };
    }
    if (transition.reason === 'insufficient_amount') {
      return {
        ok: false,
        order: transition.order || existing,
        error: `Số tiền thanh toán không đủ cho đơn hàng #${existing.orderCode}.`,
      };
    }
    return {
      ok: false,
      order: transition.order || existing,
      error: `Đơn hàng #${existing.orderCode} không còn ở trạng thái chờ thanh toán (${transition.order?.status ?? 'unknown'}).`,
    };
  }

  if (existing.couponCode && !params.skipCouponRedeem) {
    const couponRes = await commercialRedeemCoupon(existing.couponCode, existing.userId).catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : String(err),
    }));
    if (!couponRes.ok) {
      console.warn('[fulfillPaidOrderOnce] Coupon redeem failed on paid order:', {
        orderCode: existing.orderCode,
        couponCode: existing.couponCode,
        error: couponRes.error,
      });
    }
  }

  const freshUser = (await dbFindUserById(existing.userId)) || user;
  const expiresAt = computeNextExpirationIso(
    freshUser.planTier,
    freshUser.planExpiresAt,
    existing.planTier,
    existing.durationDays
  );

  await commercialGrantSubscription({
    userId: freshUser.id,
    planTier: existing.planTier,
    expiresAt,
    sourceOrderId: existing.id,
    actor: params.actor || 'payos_webhook',
    actorId: 'system',
  });

  await sendWordNestReceiptEmail({
    to: freshUser.email,
    displayName: freshUser.displayName,
    orderCode: existing.orderCode,
    planLabel: PLAN_LABELS_VI[existing.planTier],
    finalAmountVnd: existing.finalAmountVnd,
    expiresAtIso: expiresAt,
  }).catch(() => {});

  return {
    ok: true,
    alreadyPaid: false,
    order: transition.order || existing,
    expiresAt,
  };
}

export interface CreateCheckoutResult {
  ok: boolean;
  httpStatus?: number;
  instantActivated?: boolean;
  sandboxMode?: boolean;
  order?: OrderRecord;
  qrCode?: string;
  qrDataUrl?: string;
  checkoutUrl?: string | null;
  transferContent?: string;
  bankInfo?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  expiresAt?: string;
  user?: PublicAuthUser;
  code?: string;
  requiresAcknowledgement?: boolean;
  requiresConfirmation?: boolean;
  isDowngrade?: boolean;
  currentPlanTier?: string;
  targetPlanTier?: string;
  remainingDays?: number;
  retryable?: boolean;
  pendingOrderCode?: string;
  retryAfterSec?: number;
  error?: string;
}

export async function createVietQrCheckout(params: {
  user: PublicAuthUser;
  skuId: string;
  couponCode?: string;
  appOrigin: string;
  acknowledgePlanSwitch?: boolean;
  confirmPlanSwitch?: boolean;
  bearerToken?: string;
}): Promise<CreateCheckoutResult> {
  // Worker Billing Gateway path (Desktop Cloud Gateway + Web `cloudflare_d1` with Bearer token):
  // delegate checkout strictly to Cloudflare Worker `/public/billing/checkout`
  // (PayOS secrets live strictly in Cloudflare Worker secrets, never in Electron or Next.js).
  if (shouldUseWorkerBillingGateway(params.bearerToken)) {
    const cloudRes = await commercialCheckoutCloudGateway({
      skuId: params.skuId,
      couponCode: params.couponCode,
      acknowledgePlanSwitch: params.acknowledgePlanSwitch,
      confirmPlanSwitch: params.confirmPlanSwitch,
      bearerToken: params.bearerToken,
    });
    if (!cloudRes.ok) {
      return cloudRes;
    }
    let qrDataUrl: string | undefined;
    if (!cloudRes.instantActivated && cloudRes.qrCode) {
      qrDataUrl = await QRCode.toDataURL(cloudRes.qrCode, { width: 260, margin: 1 });
    }
    return {
      ...cloudRes,
      ...(qrDataUrl ? { qrDataUrl } : {}),
    };
  }

  if (isLegacyDirectPayosBlockedInProduction()) {
    return {
      ok: false,
      httpStatus: 503,
      code: 'LEGACY_PAYOS_DISABLED_IN_PRODUCTION',
      error:
        'Luồng thanh toán PayOS trực tiếp cũ bị khóa trong Production. Vui lòng sử dụng Cloud Gateway hoặc bật rõ WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS=1.',
    };
  }

  const sku = getBillingSku(params.skuId);
  if (!sku) {
    return { ok: false, httpStatus: 400, error: 'Gói học không hợp lệ hoặc đã ngừng áp dụng.' };
  }

  // Generalized Plan-Tier Transition Guard (BE-04 / Policy PA3):
  // Require explicit confirmation whenever switching between two different active paid tiers.
  const switchCheck = detectPlanTierSwitch(
    params.user.planTier,
    params.user.planExpiresAt,
    sku.planTier
  );
  const confirmedPlanSwitch =
    switchCheck.kind === 'self_study_to_pro'
      ? params.confirmPlanSwitch === true || params.acknowledgePlanSwitch === true
      : params.confirmPlanSwitch === true;
  if (switchCheck.requiresConfirmation && !confirmedPlanSwitch) {
    return {
      ok: false,
      httpStatus: 409,
      code: switchCheck.warningCode || 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      requiresAcknowledgement: true,
      requiresConfirmation: true,
      isDowngrade: switchCheck.isDowngrade,
      currentPlanTier: switchCheck.currentPlanTier,
      targetPlanTier: switchCheck.targetPlanTier,
      remainingDays: switchCheck.remainingDays,
      error:
        switchCheck.warningMessage ||
        `Bạn đang có gói ${PAYOS_PLAN_LABELS_VI[switchCheck.currentPlanTier as Exclude<PlanTier, 'free'>] || switchCheck.currentPlanTier} còn ${switchCheck.remainingDays} ngày. Vui lòng xác nhận để chuyển sang gói mới.`,
    };
  }

  let coupon: CouponRecord | null = null;
  const cleanCoupon = String(params.couponCode || '').trim().toUpperCase();
  if (cleanCoupon) {
    coupon = await commercialFindCoupon(cleanCoupon);
    if (!coupon) {
      return { ok: false, error: `Mã giảm giá "${cleanCoupon}" không tồn tại.` };
    }
  }

  const calc = calculateCouponDiscount(sku.amountVnd, coupon);
  if (calc.error) {
    return { ok: false, error: calc.error };
  }

  const orderCode = generatePayosOrderCode();
  const transferContent = `WORDNEST ${orderCode}`;

  // 100% discount coupon -> atomically redeem coupon FIRST before activating!
  if (calc.finalAmountVnd === 0) {
    if (coupon) {
      const redeemed = await commercialRedeemCoupon(coupon.code, params.user.id);
      if (!redeemed.ok) {
        return {
          ok: false,
          error: redeemed.error || 'Mã giảm giá đã hết lượt hoặc không còn hiệu lực.',
        };
      }
    }
    const order = await commercialCreateOrder({
      orderCode,
      userId: params.user.id,
      planTier: sku.planTier,
      durationDays: sku.durationDays,
      amountVnd: sku.amountVnd,
      discountVnd: calc.discountVnd,
      couponCode: coupon?.code ?? null,
      paymentProvider: 'coupon_100',
    });
    const fulfilled = await fulfillPaidOrderOnce({
      orderCode: order.orderCode,
      providerTxId: `coupon_${coupon?.code || 'FREE'}`,
      paidAmountVnd: 0,
      skipCouponRedeem: Boolean(coupon),
      actor: 'coupon_100',
    });
    if (!fulfilled.ok) {
      return {
        ok: false,
        error: fulfilled.error || 'Không thể kích hoạt gói miễn phí lúc này.',
      };
    }
    return {
      ok: true,
      instantActivated: true,
      order: fulfilled.order || order,
      expiresAt: fulfilled.expiresAt,
    };
  }

  const payosCfg = getPayosConfig();
  if (payosCfg) {
    const returnUrl = `${params.appOrigin}/bang-gia?paid=${orderCode}`;
    const cancelUrl = `${params.appOrigin}/bang-gia?cancelled=${orderCode}`;
    const description = transferContent.slice(0, 25);
    const numericOrderCode = Number(orderCode);
    const signature = signPayosPaymentRequest(
      {
        amount: calc.finalAmountVnd,
        cancelUrl,
        description,
        orderCode: numericOrderCode,
        returnUrl,
      },
      payosCfg.checksumKey
    );

    const res = await fetch(`${PAYOS_API_BASE_URL}/v2/payment-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': payosCfg.clientId,
        'x-api-key': payosCfg.apiKey,
      },
      body: JSON.stringify({
        orderCode: numericOrderCode,
        amount: calc.finalAmountVnd,
        description,
        returnUrl,
        cancelUrl,
        signature,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
    });

    if (res.status >= 300 && res.status < 400) {
      return {
        ok: false,
        error: `Cổng PayOS trả về chuyển hướng bất thường (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json().catch(() => ({}))) as {
      code?: string;
      desc?: string;
      data?: {
        qrCode?: string;
        checkoutUrl?: string;
        accountNumber?: string;
        accountName?: string;
        bin?: string;
      };
    };

    if (!res.ok || data.code !== '00' || !data.data?.qrCode) {
      return {
        ok: false,
        httpStatus: res.status >= 500 || !res.ok ? 502 : 400,
        retryable: res.status >= 500 || res.status === 429,
        error: data.desc || 'Không thể khởi tạo mã VietQR từ PayOS lúc này. Vui lòng thử lại.',
      };
    }

    const order = await commercialCreateOrder({
      orderCode,
      userId: params.user.id,
      planTier: sku.planTier,
      durationDays: sku.durationDays,
      amountVnd: sku.amountVnd,
      discountVnd: calc.discountVnd,
      couponCode: coupon?.code ?? null,
      paymentProvider: 'payos',
      checkoutUrl: data.data.checkoutUrl || null,
      qrCode: data.data.qrCode,
    });

    const qrDataUrl = await QRCode.toDataURL(data.data.qrCode, { width: 260, margin: 1 });
    return {
      ok: true,
      sandboxMode: false,
      order,
      qrCode: data.data.qrCode,
      qrDataUrl,
      checkoutUrl: data.data.checkoutUrl || null,
      transferContent: description,
      bankInfo: {
        bankName: data.data.bin || 'VietQR PayOS',
        accountNumber: data.data.accountNumber || '',
        accountName: data.data.accountName || 'WORDNEST',
      },
    };
  }

  // Local development sandbox mode (when PayOS credentials aren't configured yet)
  if (process.env.NODE_ENV === 'production') {
    return {
      ok: false,
      error: `Cổng thanh toán PayOS đang được cấu hình. Vui lòng liên hệ ${SUPPORT_EMAIL}.`,
    };
  }

  const sandboxQrPayload = `VIETQR|WORDNEST|ORDER:${orderCode}|AMOUNT:${calc.finalAmountVnd}|DESC:${transferContent}`;
  const order = await commercialCreateOrder({
    orderCode,
    userId: params.user.id,
    planTier: sku.planTier,
    durationDays: sku.durationDays,
    amountVnd: sku.amountVnd,
    discountVnd: calc.discountVnd,
    couponCode: coupon?.code ?? null,
    paymentProvider: 'payos',
    checkoutUrl: null,
    qrCode: sandboxQrPayload,
  });
  const qrDataUrl = await QRCode.toDataURL(sandboxQrPayload, { width: 260, margin: 1 });

  return {
    ok: true,
    sandboxMode: true,
    order,
    qrCode: sandboxQrPayload,
    qrDataUrl,
    checkoutUrl: null,
    transferContent,
    bankInfo: {
      bankName: 'Chế độ thử nghiệm nội bộ (Sandbox VietQR)',
      accountNumber: 'PAYOS-SANDBOX',
      accountName: 'WORDNEST TEST',
    },
  };
}

export async function queryPayosOrderLiveStatus(
  orderCode: string
): Promise<{ status: string; providerTxId?: string; amountPaid: number } | null> {
  if (isLegacyDirectPayosBlockedInProduction()) return null;
  const cfg = getPayosConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${PAYOS_API_BASE_URL}/v2/payment-requests/${encodeURIComponent(orderCode)}`,
      {
        method: 'GET',
        headers: {
          'x-client-id': cfg.clientId,
          'x-api-key': cfg.apiKey,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      }
    );
    if (res.status >= 300 && res.status < 400) return null;
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      code?: string;
      data?: {
        status?: string;
        id?: string;
        amountPaid?: number | string;
        amount?: number | string;
      };
    };
    if (data.code !== '00' || !data.data?.status) return null;
    // Security fail-closed: only trust PayOS `amountPaid` (never fall back to requested `amount`)
    const parsedAmountPaid = parsePayosStatusAmountPaid(data.data);
    return {
      status: String(data.data.status).toUpperCase(),
      providerTxId: data.data.id,
      amountPaid: parsedAmountPaid ?? 0,
    };
  } catch {
    return null;
  }
}

/**
 * 5-Minute Reconciliation Job: checks pending PayOS orders from the last 24h
 * and rescues any order already marked PAID on PayOS whose webhook was delayed/dropped.
 */
export async function reconcilePendingPayosOrders(): Promise<{
  checked: number;
  rescued: number;
  expired: number;
}> {
  if (isLegacyDirectPayosBlockedInProduction()) {
    throw new Error(
      'Legacy direct-D1 PayOS reconciliation is blocked in production unless WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS=1.'
    );
  }
  const all = await commercialListAllOrders();
  const nowMs = Date.now();
  const pending = all.filter(
    (o) =>
      o.status === 'pending' &&
      o.paymentProvider === 'payos' &&
      nowMs - Date.parse(o.createdAt) <= 24 * 60 * 60 * 1000
  );

  let rescued = 0;
  let expired = 0;
  for (const ord of pending) {
    const live = await queryPayosOrderLiveStatus(ord.orderCode);
    if (!live) continue;
    if (live.status === 'PAID') {
      const res = await fulfillPaidOrderOnce({
        orderCode: ord.orderCode,
        providerTxId: live.providerTxId,
        paidAmountVnd: live.amountPaid,
        actor: 'reconcile_cron',
      });
      if (res.ok && !res.alreadyPaid) rescued += 1;
    } else if (live.status === 'CANCELLED' || live.status === 'EXPIRED') {
      const updated = await commercialUpdateOrderStatus({
        orderCode: ord.orderCode,
        status: live.status === 'CANCELLED' ? 'cancelled' : 'expired',
        onlyIfStatus: 'pending',
      });
      if (updated && updated.status !== 'pending' && updated.status !== 'paid') {
        expired += 1;
      }
    }
  }
  return { checked: pending.length, rescued, expired };
}

/**
 * Redeems a B2B / University Club activation code (`kind === 'club_activation'`).
 */
export async function redeemClubActivationCode(params: {
  user: PublicAuthUser;
  code: string;
  confirmPlanSwitch?: boolean;
  bearerToken?: string;
}): Promise<{
  ok: boolean;
  httpStatus?: number;
  planTier?: Exclude<PlanTier, 'free'>;
  clubName?: string | null;
  expiresAt?: string;
  user?: PublicAuthUser;
  code?: string;
  requiresAcknowledgement?: boolean;
  requiresConfirmation?: boolean;
  isDowngrade?: boolean;
  currentPlanTier?: string;
  targetPlanTier?: string;
  remainingDays?: number;
  retryable?: boolean;
  retryAfterSec?: number;
  error?: string;
}> {
  if (shouldUseWorkerBillingGateway(params.bearerToken)) {
    return commercialRedeemClubCodeCloudGateway(params.code, params.bearerToken, {
      confirmPlanSwitch: params.confirmPlanSwitch,
    });
  }
  if (isLegacyDirectPayosBlockedInProduction()) {
    return {
      ok: false,
      httpStatus: 503,
      error:
        'Luồng kích hoạt mã CLB trực tiếp cũ bị khóa trong Production. Vui lòng sử dụng Cloud Gateway hoặc bật rõ WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS=1.',
    };
  }
  const cleanCode = String(params.code || '').trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: 'Vui lòng nhập mã kích hoạt Lớp / CLB.' };
  }
  const found = await commercialFindCoupon(cleanCode);
  if (!found) {
    return { ok: false, error: 'Mã kích hoạt không tồn tại. Vui lòng kiểm tra lại với Ban Chủ Nhiệm CLB.' };
  }
  if (found.kind !== 'club_activation') {
    return {
      ok: false,
      error: 'Đây là mã giảm giá đơn hàng — vui lòng áp dụng ở bước thanh toán VietQR.',
    };
  }
  if (!found.active) {
    return { ok: false, error: 'Mã kích hoạt đã tạm ngưng.' };
  }
  if (found.expiresAt && found.expiresAt < new Date().toISOString()) {
    return { ok: false, error: 'Mã kích hoạt đã hết hạn.' };
  }
  if (found.usedCount >= found.maxUses) {
    return { ok: false, error: 'Mã kích hoạt đã hết lượt sử dụng.' };
  }
  const targetTier: Exclude<PlanTier, 'free'> = found.grantPlanTier || 'club';
  const currentUser = await dbFindUserById(params.user.id);
  const switchCheck = detectPlanTierSwitch(
    currentUser?.planTier ?? params.user.planTier,
    currentUser?.planExpiresAt ?? params.user.planExpiresAt,
    targetTier
  );
  if (switchCheck.requiresConfirmation && params.confirmPlanSwitch !== true) {
    return {
      ok: false,
      httpStatus: 409,
      code: switchCheck.warningCode || 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      requiresAcknowledgement: true,
      requiresConfirmation: true,
      isDowngrade: switchCheck.isDowngrade,
      currentPlanTier: switchCheck.currentPlanTier,
      targetPlanTier: switchCheck.targetPlanTier,
      remainingDays: switchCheck.remainingDays,
      error:
        switchCheck.warningMessage ||
        `Bạn đang có gói học khác còn ${switchCheck.remainingDays} ngày. Vui lòng xác nhận để chuyển sang gói CLB.`,
    };
  }

  const redeemed = await commercialRedeemCoupon(cleanCode, params.user.id);
  if (!redeemed.ok || !redeemed.coupon) {
    return { ok: false, error: redeemed.error || 'Không thể sử dụng mã kích hoạt này.' };
  }

  const durationDays = Math.max(1, redeemed.coupon.grantDurationDays || 30);
  const expiresAt = computeNextExpirationIso(
    currentUser?.planTier,
    currentUser?.planExpiresAt,
    targetTier,
    durationDays
  );

  await commercialGrantSubscription({
    userId: params.user.id,
    planTier: targetTier,
    expiresAt,
    clubName: redeemed.coupon.clubName || null,
    actor: `club_code:${cleanCode}`,
    actorId: params.user.id,
  });

  await sendWordNestReceiptEmail({
    to: params.user.email,
    displayName: params.user.displayName,
    orderCode: cleanCode,
    planLabel: redeemed.coupon.clubName
      ? `Lớp Học / CLB · ${redeemed.coupon.clubName}`
      : PLAN_LABELS_VI[targetTier],
    finalAmountVnd: 0,
    expiresAtIso: expiresAt,
  }).catch(() => {});

  return {
    ok: true,
    planTier: targetTier,
    clubName: redeemed.coupon.clubName || null,
    expiresAt,
  };
}
