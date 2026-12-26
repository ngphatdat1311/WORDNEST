import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { SUPPORT_EMAIL } from './app-config.ts';
import {
  dbFindUserById,
  type PlanTier,
  type PublicAuthUser,
} from './auth-db.server.ts';
import {
  commercialCreateOrder,
  commercialFindCoupon,
  commercialGetOrderByCode,
  commercialGrantSubscription,
  commercialListAllOrders,
  commercialRedeemCoupon,
  commercialTransitionOrderToPaidAtomic,
  commercialUpdateOrderStatus,
  type CouponRecord,
  type OrderRecord,
} from './commercial-db.server.ts';
import { sendWordNestReceiptEmail } from './email-resend.server.ts';

export type BillingSkuId = 'self_study_year' | 'pro_month' | 'pro_quarter' | 'pro_test_2k';

export interface BillingSkuSpec {
  id: BillingSkuId;
  name: string;
  shortDesc: string;
  planTier: Exclude<PlanTier, 'free'>;
  durationDays: number;
  amountVnd: number;
  testOnly?: boolean;
}

export const BILLING_SKUS: Record<BillingSkuId, BillingSkuSpec> = {
  self_study_year: {
    id: 'self_study_year',
    name: 'Gói Tự Học (1 năm)',
    shortDesc: 'Mở 100% 5 Bộ Đề TOEIC + 200/200 lời giải + 2.000+ từ vựng',
    planTier: 'self_study',
    durationDays: 365,
    amountVnd: 149_000,
  },
  pro_month: {
    id: 'pro_month',
    name: 'Gói Gia Sư Pro (1 tháng)',
    shortDesc: 'Full Tự Học + 600 lượt Cô My/tháng (200 giọng Aoede)',
    planTier: 'pro',
    durationDays: 30,
    amountVnd: 59_000,
  },
  pro_quarter: {
    id: 'pro_quarter',
    name: 'Gói Gia Sư Pro (3 tháng)',
    shortDesc: 'Full Gia Sư Pro 90 ngày — tiết kiệm 16%',
    planTier: 'pro',
    durationDays: 90,
    amountVnd: 149_000,
  },
  pro_test_2k: {
    id: 'pro_test_2k',
    name: 'Đơn Test PayOS 2.000đ (Pro 3 ngày)',
    shortDesc: 'Kiểm thử chuyển khoản thật VietQR tự động kích hoạt sau 5 giây',
    planTier: 'pro',
    durationDays: 3,
    amountVnd: 2_000,
    testOnly: true,
  },
};

export function getBillingSku(skuId: string): BillingSkuSpec | null {
  const spec = BILLING_SKUS[skuId as BillingSkuId];
  if (!spec) return null;
  if (
    spec.testOnly &&
    process.env.NODE_ENV === 'production' &&
    process.env.WORDNEST_ENABLE_2K_TEST_SKU !== '1'
  ) {
    return null;
  }
  return spec;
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
 * Generates a unique numeric PayOS orderCode (10 digits, safely under JS MAX_SAFE_INTEGER).
 */
export function generatePayosOrderCode(): string {
  const tsPart = Math.floor(Date.now() / 1000) % 10_000_000; // 7 digits
  const randPart = crypto.randomInt(100, 999); // 3 digits
  return `${tsPart}${randPart}`;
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
  const canonical = `amount=${params.amount}&cancelUrl=${params.cancelUrl}&description=${params.description}&orderCode=${params.orderCode}&returnUrl=${params.returnUrl}`;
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
  const sortedKeys = Object.keys(data).sort();
  const parts = sortedKeys.map((k) => {
    const val = data[k];
    if (val === null || val === undefined || val === 'null' || val === 'undefined') {
      return `${k}=`;
    }
    if (typeof val === 'object') {
      return `${k}=${JSON.stringify(val)}`;
    }
    return `${k}=${String(val)}`;
  });
  return crypto.createHmac('sha256', checksumKey).update(parts.join('&')).digest('hex');
}

export function verifyPayosWebhookSignature(
  data: Record<string, unknown>,
  signature: string,
  checksumKey: string
): boolean {
  if (!signature || !checksumKey || !data || typeof data !== 'object') return false;
  const expected = computePayosDataSignature(data, checksumKey);
  const a = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function calculateCouponDiscount(
  baseAmountVnd: number,
  coupon: CouponRecord | null
): { discountVnd: number; finalAmountVnd: number; error?: string } {
  if (!coupon) return { discountVnd: 0, finalAmountVnd: baseAmountVnd };
  if (!coupon.active) {
    return { discountVnd: 0, finalAmountVnd: baseAmountVnd, error: 'Mã giảm giá đã tạm ngưng.' };
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date().toISOString()) {
    return { discountVnd: 0, finalAmountVnd: baseAmountVnd, error: 'Mã giảm giá đã hết hạn.' };
  }
  if (coupon.usedCount >= coupon.maxUses) {
    return { discountVnd: 0, finalAmountVnd: baseAmountVnd, error: 'Mã giảm giá đã hết lượt sử dụng.' };
  }
  if (coupon.kind === 'club_activation') {
    return {
      discountVnd: 0,
      finalAmountVnd: baseAmountVnd,
      error: 'Đây là mã kích hoạt Lớp / CLB — vui lòng nhập ở tab "Mã kích hoạt CLB".',
    };
  }
  const discountVnd =
    coupon.kind === 'percent'
      ? Math.min(baseAmountVnd, Math.round((baseAmountVnd * Math.min(100, coupon.discountValue)) / 100))
      : Math.min(baseAmountVnd, Math.max(0, coupon.discountValue));
  return {
    discountVnd,
    finalAmountVnd: Math.max(0, baseAmountVnd - discountVnd),
  };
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
  let baseMs = nowMs;
  if (currentPlanTier && currentPlanTier === nextPlanTier && currentExpiresAt) {
    const expMs = Date.parse(currentExpiresAt);
    if (Number.isFinite(expMs) && expMs > nowMs) {
      baseMs = expMs;
    }
  }
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
}

const PLAN_LABELS_VI: Record<Exclude<PlanTier, 'free'>, string> = {
  self_study: 'Tự Học',
  pro: 'Gia Sư Pro',
  club: 'Lớp Học / CLB',
};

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
    const couponRes = await commercialRedeemCoupon(existing.couponCode).catch((err) => ({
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
  error?: string;
}

export async function createVietQrCheckout(params: {
  user: PublicAuthUser;
  skuId: string;
  couponCode?: string;
  appOrigin: string;
}): Promise<CreateCheckoutResult> {
  const sku = getBillingSku(params.skuId);
  if (!sku) {
    return { ok: false, error: 'Gói học không hợp lệ hoặc đã ngừng áp dụng.' };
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
      const redeemed = await commercialRedeemCoupon(coupon.code);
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

    const res = await fetch('https://api-merchant.payos.vn/v2/payment-requests', {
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
      signal: AbortSignal.timeout(12_000),
    });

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
  const cfg = getPayosConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `https://api-merchant.payos.vn/v2/payment-requests/${encodeURIComponent(orderCode)}`,
      {
        method: 'GET',
        headers: {
          'x-client-id': cfg.clientId,
          'x-api-key': cfg.apiKey,
        },
        signal: AbortSignal.timeout(8_000),
      }
    );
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
    const rawAmountPaid = data.data.amountPaid ?? data.data.amount ?? 0;
    const parsedAmountPaid = Number(rawAmountPaid);
    return {
      status: String(data.data.status).toUpperCase(),
      providerTxId: data.data.id,
      amountPaid: Number.isFinite(parsedAmountPaid) ? parsedAmountPaid : 0,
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
}): Promise<{
  ok: boolean;
  planTier?: Exclude<PlanTier, 'free'>;
  clubName?: string | null;
  expiresAt?: string;
  error?: string;
}> {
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
  const redeemed = await commercialRedeemCoupon(cleanCode);
  if (!redeemed.ok || !redeemed.coupon) {
    return { ok: false, error: redeemed.error || 'Không thể sử dụng mã kích hoạt này.' };
  }

  const targetTier: Exclude<PlanTier, 'free'> = redeemed.coupon.grantPlanTier || 'club';
  const durationDays = Math.max(1, redeemed.coupon.grantDurationDays || 30);
  const currentUser = await dbFindUserById(params.user.id);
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
