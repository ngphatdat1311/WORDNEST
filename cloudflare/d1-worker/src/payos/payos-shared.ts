/**
 * WordNest Cloudflare D1 Worker — PayOS Shared Types, Config, API Client & Receipt Mailer
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 */

import { normalizePlanTier } from '../../../../src/lib/shared-auth-core.ts';
import {
  classifyPayosLiveQueryResponse,
  PAYOS_API_BASE_URL,
  PAYOS_PLAN_LABELS_VI,
  signPayosPaymentRequestWeb,
  type PaidPlanTier,
  type PayosLiveQueryOutcome,
  type SharedCouponKind,
  type SharedCouponLike,
} from '../../../../src/lib/shared-payos-core.ts';
import { escapeHtml } from '../helpers.ts';
import type { Env } from '../types.ts';

export interface WorkerPayosConfig {
  clientId: string;
  apiKey: string;
  checksumKey: string;
}

export interface D1OrderRow {
  id: string;
  order_code: string;
  user_id: string;
  plan_tier: PaidPlanTier;
  duration_days: number;
  amount_vnd: number;
  discount_vnd: number;
  final_amount_vnd: number;
  coupon_code: string | null;
  status: 'pending' | 'paid' | 'cancelled' | 'expired' | 'refunded';
  payment_provider: 'payos' | 'manual' | 'coupon_100';
  provider_tx_id: string | null;
  checkout_url: string | null;
  qr_code: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicOrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  planTier: PaidPlanTier;
  durationDays: number;
  amountVnd: number;
  discountVnd: number;
  finalAmountVnd: number;
  couponCode: string | null;
  status: 'pending' | 'paid' | 'cancelled' | 'expired' | 'refunded';
  paymentProvider: 'payos' | 'manual' | 'coupon_100';
  providerTxId: string | null;
  checkoutUrl: string | null;
  qrCode: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function getWorkerPayosConfig(env: Env): WorkerPayosConfig | null {
  const clientId = String(env.PAYOS_CLIENT_ID || '').trim();
  const apiKey = String(env.PAYOS_API_KEY || '').trim();
  const checksumKey = String(env.PAYOS_CHECKSUM_KEY || '').trim();
  if (!clientId || !apiKey || !checksumKey) return null;
  return { clientId, apiKey, checksumKey };
}

/**
 * Derives clean Worker return/cancel origin for PayOS v2 payment links (MR-34 / D5 & C3).
 * Priority: dedicated `env.PAYOS_RETURN_BASE_URL` (when valid http/https URL),
 * otherwise `new URL(request.url).origin`.
 * Strictly does NOT reuse `APP_ORIGIN` as the Worker return origin.
 *
 * NOTE: `workers.dev` PayOS returnUrl/cancelUrl compatibility is currently
 * UNVERIFIED / NEEDS VALIDATION against live PayOS checkout.
 */
export function resolvePayosReturnOrigin(request: Request, env: Env): string {
  const dedicated = String(env.PAYOS_RETURN_BASE_URL || '').trim().replace(/\/+$/, '');
  if (dedicated) {
    try {
      const parsed = new URL(dedicated);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to request origin
    }
  }
  try {
    const reqUrl = new URL(request.url);
    if (reqUrl.protocol === 'https:' || reqUrl.protocol === 'http:') {
      return reqUrl.origin;
    }
  } catch {
    // Defensive fallback
  }
  return 'https://wordnest.io.vn';
}

export function mapD1OrderRowToPublic(r: Record<string, unknown>): PublicOrderRecord {
  const tier = normalizePlanTier(r.plan_tier);
  const safeTier: PaidPlanTier = tier === 'free' ? 'self_study' : tier;
  return {
    id: String(r.id),
    orderCode: String(r.order_code),
    userId: String(r.user_id),
    planTier: safeTier,
    durationDays: Number(r.duration_days || 30),
    amountVnd: Number(r.amount_vnd || 0),
    discountVnd: Number(r.discount_vnd || 0),
    finalAmountVnd: Number(r.final_amount_vnd || 0),
    couponCode: r.coupon_code ? String(r.coupon_code) : null,
    status: String(r.status || 'pending') as PublicOrderRecord['status'],
    paymentProvider: String(r.payment_provider || 'payos') as PublicOrderRecord['paymentProvider'],
    providerTxId: r.provider_tx_id ? String(r.provider_tx_id) : null,
    checkoutUrl: r.checkout_url ? String(r.checkout_url) : null,
    qrCode: r.qr_code ? String(r.qr_code) : null,
    paidAt: r.paid_at ? String(r.paid_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapD1CouponRow(r: Record<string, unknown>): SharedCouponLike {
  const grantTier = r.grant_plan_tier ? normalizePlanTier(r.grant_plan_tier) : null;
  return {
    code: String(r.code),
    kind: String(r.kind) as SharedCouponKind,
    discountValue: Number(r.discount_value ?? 0),
    grantPlanTier: grantTier && grantTier !== 'free' ? grantTier : null,
    grantDurationDays:
      r.grant_duration_days !== null && r.grant_duration_days !== undefined
        ? Number(r.grant_duration_days)
        : null,
    clubName: r.club_name ? String(r.club_name) : null,
    maxUses: Number(r.max_uses ?? 0),
    usedCount: Number(r.used_count ?? 0),
    active: Boolean(Number(r.active ?? 0)),
    expiresAt: r.expires_at ? String(r.expires_at) : null,
  };
}

export async function readRequestTextWithLimit(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: 'Payload quá lớn.' };
    }
  }
  try {
    const buf = await request.arrayBuffer();
    if (buf.byteLength > maxBytes) {
      return { ok: false, status: 413, error: 'Payload quá lớn.' };
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    return { ok: true, text };
  } catch {
    return { ok: false, status: 400, error: 'Không thể đọc dữ liệu yêu cầu.' };
  }
}

// ═══ PAYOS v2 LIVE API CLIENT (WORKER-NATIVE) ═══

export type CreatePayosLinkResult =
  | {
      ok: true;
      qrCode: string;
      checkoutUrl: string | null;
      providerTxId: string | null;
      bankInfo: {
        bankName: string;
        accountNumber: string;
        accountName: string;
      };
    }
  | {
      ok: false;
      outcome: 'REJECTED_BY_PAYOS' | 'TRANSPORT_OR_TIMEOUT';
      payosCode?: string;
      error: string;
    };

export async function createPayosPaymentLinkWorker(
  cfg: WorkerPayosConfig,
  params: {
    orderCode: string;
    amountVnd: number;
    description: string;
    returnUrl: string;
    cancelUrl: string;
  }
): Promise<CreatePayosLinkResult> {
  const numericOrderCode = Number(params.orderCode);
  if (!Number.isSafeInteger(numericOrderCode) || numericOrderCode <= 0) {
    return {
      ok: false,
      outcome: 'REJECTED_BY_PAYOS',
      error: 'Mã đơn hàng không hợp lệ.',
    };
  }
  const signature = await signPayosPaymentRequestWeb(
    {
      amount: params.amountVnd,
      cancelUrl: params.cancelUrl,
      description: params.description,
      orderCode: numericOrderCode,
      returnUrl: params.returnUrl,
    },
    cfg.checksumKey
  );

  let res: Response;
  try {
    res = await fetch(`${PAYOS_API_BASE_URL}/v2/payment-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': cfg.clientId,
        'x-api-key': cfg.apiKey,
      },
      body: JSON.stringify({
        orderCode: numericOrderCode,
        amount: params.amountVnd,
        description: params.description,
        returnUrl: params.returnUrl,
        cancelUrl: params.cancelUrl,
        signature,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return {
      ok: false,
      outcome: 'TRANSPORT_OR_TIMEOUT',
      error: 'Kết nối PayOS tạm thời gián đoạn hoặc quá thời gian chờ.',
    };
  }

  // Explicitly refuse unexpected 3xx redirects even if a custom fetch runtime returns them
  if (res.status >= 300 && res.status < 400) {
    return {
      ok: false,
      outcome: 'TRANSPORT_OR_TIMEOUT',
      error: `Cổng PayOS trả về chuyển hướng bất thường (HTTP ${res.status}).`,
    };
  }

  // HTTP 5xx or 429: PayOS state is uncertain -> MUST treat as TRANSPORT_OR_TIMEOUT (keep pending!)
  if (res.status >= 500 || res.status === 429) {
    return {
      ok: false,
      outcome: 'TRANSPORT_OR_TIMEOUT',
      error: `Cổng PayOS tạm thời bận (HTTP ${res.status}).`,
    };
  }

  const parsed = (await res.json().catch(() => null)) as {
    code?: string;
    desc?: string;
    data?: {
      id?: string;
      paymentLinkId?: string;
      qrCode?: string;
      checkoutUrl?: string;
      accountNumber?: string;
      accountName?: string;
      bin?: string;
    } | null;
  } | null;

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      outcome: 'TRANSPORT_OR_TIMEOUT',
      error: 'Phản hồi PayOS không hợp lệ.',
    };
  }

  if (res.ok && String(parsed.code || '') === '00' && parsed.data?.qrCode) {
    return {
      ok: true,
      qrCode: String(parsed.data.qrCode),
      checkoutUrl: parsed.data.checkoutUrl ? String(parsed.data.checkoutUrl) : null,
      providerTxId: parsed.data.paymentLinkId
        ? String(parsed.data.paymentLinkId)
        : parsed.data.id
          ? String(parsed.data.id)
          : null,
      bankInfo: {
        bankName: parsed.data.bin ? String(parsed.data.bin) : 'VietQR PayOS',
        accountNumber: parsed.data.accountNumber ? String(parsed.data.accountNumber) : '',
        accountName: parsed.data.accountName ? String(parsed.data.accountName) : 'WORDNEST',
      },
    };
  }

  const payosCode = parsed.code !== undefined ? String(parsed.code) : undefined;
  // Code 231 means payment request already exists on PayOS -> treat as uncertain/keep pending
  if (payosCode === '231') {
    return {
      ok: false,
      outcome: 'TRANSPORT_OR_TIMEOUT',
      payosCode,
      error: parsed.desc || 'Đơn hàng đã tồn tại trên PayOS và đang chờ đối soát.',
    };
  }

  return {
    ok: false,
    outcome: 'REJECTED_BY_PAYOS',
    payosCode,
    error: parsed.desc || 'Không thể khởi tạo mã VietQR từ PayOS lúc này. Vui lòng thử lại.',
  };
}

export async function queryPayosOrderLiveStatusWorker(
  cfg: WorkerPayosConfig,
  orderCode: string
): Promise<PayosLiveQueryOutcome> {
  let res: Response;
  try {
    res = await fetch(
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
  } catch (err) {
    return {
      kind: 'NETWORK_ERROR',
      detail: err instanceof Error ? err.name : 'Network or timeout error querying PayOS',
    };
  }

  // Explicitly reject unexpected 3xx redirects to prevent credential forwarding or subrequest amplification
  if (res.status >= 300 && res.status < 400) {
    return {
      kind: 'NETWORK_ERROR',
      detail: `Unexpected redirect HTTP ${res.status} querying PayOS`,
    };
  }

  const payload = (await res.json().catch(() => null)) as {
    code?: unknown;
    desc?: unknown;
    data?: Record<string, unknown> | null;
  } | null;

  return classifyPayosLiveQueryResponse(res.status, payload);
}

// ═══ WRITE-AHEAD PENDING ORDER WITH COLLISION RETRY (MAX 5) ═══

export function isOrderCodeUniqueError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed/i.test(msg) && /order_code/i.test(msg);
}

export function isPendingUserCouponUniqueError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /UNIQUE constraint failed/i.test(msg) &&
    /orders\.user_id/i.test(msg) &&
    /orders\.coupon_code/i.test(msg)
  );
}

export class PendingCouponOrderConflictError extends Error {
  readonly code = 'COUPON_ORDER_PENDING' as const;
  readonly couponCode: string;

  constructor(couponCode: string) {
    super(`Bạn đang có một đơn hàng chờ thanh toán với mã ưu đãi "${couponCode}".`);
    this.name = 'PendingCouponOrderConflictError';
    this.couponCode = couponCode;
  }
}


/**
 * `POST /webhooks/payos` — Public HTTPS PayOS v2 Webhook authenticated strictly via HMAC-SHA256.
 */
export async function sendWorkerReceiptEmail(
  env: Env,
  params: {
    to: string;
    displayName: string;
    orderCode: string;
    planTier: string;
    amountVnd: number;
    expiresAt: string | null;
  }
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = String(env.RESEND_API_KEY || '').trim();
  const toEmail = String(params.to || '').trim().toLowerCase();
  if (!apiKey || !toEmail || !toEmail.includes('@')) {
    return { sent: false, skipped: true };
  }
  const fromEmail =
    String(env.WORDNEST_EMAIL_FROM || '').trim() || 'WordNest <no-reply@wordnest.io.vn>';
  const planLabel =
    PAYOS_PLAN_LABELS_VI[params.planTier as PaidPlanTier] || params.planTier || 'WordNest';
  const amountText = `${Math.max(0, Math.round(params.amountVnd)).toLocaleString('vi-VN')}đ`;
  const expiryText = params.expiresAt
    ? new Date(params.expiresAt).toLocaleDateString('vi-VN')
    : 'Theo gói kích hoạt';
  const appUrl =
    String(env.APP_ORIGIN || '').trim().replace(/\/+$/, '') || 'https://wordnest.io.vn';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#FDFBF7;color:#1F1A14;border:1px solid #E8DFD1;border-radius:16px">
      <h2 style="margin:0 0 12px;color:#134E4A">Biên lai kích hoạt gói WordNest</h2>
      <p style="margin:0 0 16px;line-height:1.6">Xin chào <strong>${escapeHtml(params.displayName || 'bạn')}</strong>, thanh toán VietQR của bạn đã được xác nhận và gói học đã mở tự động.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">
        <tr><td style="padding:8px 0;color:#6B5E4E">Mã đơn hàng</td><td style="padding:8px 0;text-align:right;font-weight:600">#${escapeHtml(params.orderCode)}</td></tr>
        <tr><td style="padding:8px 0;color:#6B5E4E">Gói dịch vụ</td><td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(planLabel)}</td></tr>
        <tr><td style="padding:8px 0;color:#6B5E4E">Số tiền đã thanh toán</td><td style="padding:8px 0;text-align:right;font-weight:600;color:#15803D">${escapeHtml(amountText)}</td></tr>
        <tr><td style="padding:8px 0;color:#6B5E4E">Hạn sử dụng</td><td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(expiryText)}</td></tr>
      </table>
      <a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:10px 18px;background:#134E4A;color:#fff;text-decoration:none;border-radius:10px;font-weight:600">Vào học trên WordNest ngay</a>
      <p style="margin:16px 0 0;font-size:12px;color:#6B5E4E">Cần hỗ trợ? Nhắn trực tiếp trong mục Tin nhắn hỗ trợ hoặc gửi email về support@wordnest.io.vn.</p>
    </div>
  `.trim();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `[WordNest] Biên lai thanh toán đơn #${params.orderCode}`,
        html,
      }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) {
      return { sent: false, error: `HTTP_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.name : 'ResendError' };
  }
}

export async function dispatchWorkerReceiptForOrder(
  env: Env,
  orderCode: string,
  paidAmountVnd: number
): Promise<void> {
  if (!String(env.RESEND_API_KEY || '').trim()) return;
  try {
    const row = await env.DB.prepare(
      `SELECT o.order_code, o.plan_tier, o.final_amount_vnd, u.email, u.display_name, u.plan_expires_at
         FROM orders o
         JOIN users u ON u.id = o.user_id
        WHERE o.order_code = ?
        LIMIT 1`
    )
      .bind(orderCode)
      .first<{
        order_code?: string;
        plan_tier?: string;
        final_amount_vnd?: number;
        email?: string | null;
        display_name?: string | null;
        plan_expires_at?: string | null;
      }>();
    if (!row?.email) return;
    await sendWorkerReceiptEmail(env, {
      to: String(row.email),
      displayName: String(row.display_name || 'Học viên'),
      orderCode: String(row.order_code || orderCode),
      planTier: String(row.plan_tier || 'self_study'),
      amountVnd: paidAmountVnd > 0 ? paidAmountVnd : Number(row.final_amount_vnd || 0),
      expiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null,
    });
  } catch {
    // Non-blocking best-effort receipt email
  }
}

