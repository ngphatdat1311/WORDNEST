/**
 * WordNest Cloudflare D1 Worker — PayOS v2 Payment Engine (Phase 2)
 *
 * Implements the complete server-side PayOS lifecycle on Cloudflare Workers:
 *  - Authenticated checkout (`POST /public/billing/checkout`) with SSOT SKUs, coupon math,
 *    Policy PA3 acknowledgement guard, Write-Ahead pending order insertion with up to
 *    `PAYOS_ORDER_CODE_MAX_RETRIES` (5) orderCode collision retries, and 100% Web Crypto signing.
 *  - Official PayOS v2 HTTPS Webhook (`POST /webhooks/payos`) with byte-size limit,
 *    persistent IP rate limiting, HMAC-SHA256 verification, and ping (`orderCode=123`) support.
 *  - Live order polling rescue (`GET /public/billing/orders/:orderCode`) with fail-closed
 *    amount verification and 7-state PayOS classification (never marks `expired` on timeout/network errors).
 *  - 5-minute Cron reconciliation (`reconcilePendingPayosOrdersWorker`) rescuing delayed/dropped
 *    webhooks and cleaning confirmed `CANCELLED`/`EXPIRED` or aged `NOT_FOUND` Write-Ahead orphans.
 *  - 1-batch atomic D1 fulfillment (`fulfillPaidOrderAtomicD1`) with chained `EXISTS`, `CHECK`
 *    constraint rollback invariant, and explicit `meta.changes` verification for every statement.
 *
 * Strictly uses Web-standard APIs (ZERO `node:*` imports) and NEVER exposes PayOS secrets.
 */

import { normalizePlanTier, randomHexWeb } from '../../../src/lib/shared-auth-core.ts';
import {
  buildPayosTransferContent,
  calculateCouponDiscountCore,
  classifyPayosLiveQueryResponse,
  classifyPayosWebhookPayload,
  computeNextExpirationIsoCore,
  detectPlanTierSwitch,
  generatePayosOrderCodeWeb,
  getSharedBillingSku,
  PAYOS_API_BASE_URL,
  PAYOS_ORDER_CODE_MAX_RETRIES,
  PAYOS_PLAN_LABELS_VI,
  signPayosPaymentRequestWeb,
  verifyPayosWebhookSignatureWeb,
  type PaidPlanTier,
  type PayosLiveQueryOutcome,
  type SharedCouponKind,
  type SharedCouponLike,
} from '../../../src/lib/shared-payos-core.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  escapeHtml,
  getClientIp,
  jsonResponse,
  mapUserRow,
  recordRateFailurePersistent,
  toPublicUser,
  writeAuditLogSafe,
} from './helpers.ts';
import { ensureCommercialTables } from './schema.ts';
import {
  MAX_ORDER_POLL_PER_WINDOW,
  MAX_PAYOS_WEBHOOK_BYTES,
  MAX_PUBLIC_CHECKOUT_PER_WINDOW,
  MAX_WEBHOOK_PAYOS_PER_WINDOW,
  ORDER_POLL_WINDOW_MS,
  PAYOS_ORPHAN_NOT_FOUND_GRACE_MS,
  WEBHOOK_PAYOS_WINDOW_MS,
  type D1Database,
  type D1PreparedStatement,
  type Env,
  type ExecutionContext,
} from './types.ts';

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

function mapD1CouponRow(r: Record<string, unknown>): SharedCouponLike {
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

async function readRequestTextWithLimit(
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

function isOrderCodeUniqueError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed/i.test(msg) && /order_code/i.test(msg);
}

function isPendingUserCouponUniqueError(err: unknown): boolean {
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

async function dispatchWorkerReceiptForOrder(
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

export async function handlePayosWebhookRoute(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const ip = getClientIp(request);
  const rlKey = `webhook-payos::${ip}`;
  const rl = await checkRateLimitPersistent(env.DB, rlKey, MAX_WEBHOOK_PAYOS_PER_WINDOW);
  if (!rl.allowed) {
    return jsonResponse(
      { ok: false, error: 'Too many webhook requests' },
      429,
      { 'Retry-After': String(rl.retryAfterSec || 60) }
    );
  }
  await recordRateFailurePersistent(env.DB, rlKey, WEBHOOK_PAYOS_WINDOW_MS);

  const payosCfg = getWorkerPayosConfig(env);
  if (!payosCfg) {
    return jsonResponse(
      { ok: false, error: 'PayOS webhook chưa được cấu hình khóa xác thực.' },
      503
    );
  }

  const rawBody = await readRequestTextWithLimit(request, MAX_PAYOS_WEBHOOK_BYTES);
  if (!rawBody.ok) {
    return jsonResponse({ ok: false, error: rawBody.error }, rawBody.status);
  }

  let body: {
    code?: unknown;
    desc?: unknown;
    success?: unknown;
    data?: Record<string, unknown>;
    signature?: unknown;
  };
  try {
    body = JSON.parse(rawBody.text) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'Payload webhook JSON không hợp lệ.' }, 400);
  }

  if (
    !body ||
    typeof body !== 'object' ||
    !body.data ||
    typeof body.data !== 'object' ||
    Array.isArray(body.data) ||
    typeof body.signature !== 'string'
  ) {
    return jsonResponse({ ok: false, error: 'Thiếu dữ liệu hoặc chữ ký PayOS.' }, 400);
  }

  // Verify HMAC-SHA256 on the raw untouched `body.data` object BEFORE classifying or parsing any field.
  const validSig = await verifyPayosWebhookSignatureWeb(
    body.data,
    body.signature,
    payosCfg.checksumKey
  );
  if (!validSig) {
    return jsonResponse({ ok: false, error: 'Chữ ký PayOS không hợp lệ.' }, 401);
  }

  // Webhook schema strictly reads `body.data.amount` (via `parsePayosWebhookAmount`, no fallback to `amountPaid`).
  const action = classifyPayosWebhookPayload(body);
  if (action.kind === 'ping') {
    return jsonResponse({ ok: true, ping: true });
  }
  if (action.kind === 'ignored') {
    return jsonResponse({ ok: true, ignored: true, reason: action.reason });
  }

  // Fail-closed: reject missing, malformed, or non-positive `data.amount`
  if (!Number.isFinite(action.paidAmountVnd) || action.paidAmountVnd <= 0) {
    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        'worker_payos_webhook',
        'payos_webhook_invalid_amount',
        action.orderCode,
        `Webhook PayOS đơn #${action.orderCode} có số tiền không hợp lệ (${String(body.data.amount)}).`
      )
    );
    return jsonResponse(
      {
        ok: false,
        orderCode: action.orderCode,
        error: 'Số tiền trong webhook PayOS không hợp lệ.',
      },
      422
    );
  }

  const result = await fulfillPaidOrderAtomicD1(env.DB, {
    orderCode: action.orderCode,
    providerTxId: action.providerTxId,
    paidAmountVnd: action.paidAmountVnd,
    actor: 'worker_payos_webhook',
  });

  if (!result.ok) {
    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        'worker_payos_webhook',
        'payos_webhook_rejected',
        action.orderCode,
        `Từ chối webhook PayOS đơn #${action.orderCode} (${result.reason}): ${result.error || ''}`
      )
    );
    return jsonResponse(
      {
        ok: false,
        orderCode: action.orderCode,
        reason: result.reason,
        error: result.error || 'Không thể xác nhận thanh toán đơn hàng.',
      },
      422
    );
  }

  if (!result.alreadyPaid) {
    ctx.waitUntil(dispatchWorkerReceiptForOrder(env, action.orderCode, action.paidAmountVnd));
  }

  return jsonResponse({
    ok: true,
    orderCode: action.orderCode,
    alreadyPaid: Boolean(result.alreadyPaid),
  });
}

// ═══ 5-MINUTE CRON RECONCILIATION (DIRECT WORKER D1 + PAYOS) ═══

export interface WorkerReconcileOrderResult {
  orderCode: string;
  action: 'fulfilled' | 'already_paid' | 'cancelled' | 'expired' | 'pending_kept' | 'error';
  detail?: string;
}

export interface WorkerReconcileSummary {
  checked: number;
  rescued: number;
  fulfilled: number;
  cancelled: number;
  expired: number;
  pendingKept: number;
  errors: number;
  results: WorkerReconcileOrderResult[];
}

export async function reconcilePendingPayosOrdersWorker(
  env: Env,
  options?: { nowMs?: number; orphanNotFoundGraceMs?: number; maxOrdersPerRun?: number }
): Promise<WorkerReconcileSummary> {
  const payosCfg = getWorkerPayosConfig(env);
  if (!payosCfg || !env.DB || typeof env.DB.prepare !== 'function') {
    return {
      checked: 0,
      rescued: 0,
      fulfilled: 0,
      cancelled: 0,
      expired: 0,
      pendingKept: 0,
      errors: 0,
      results: [],
    };
  }

  await ensureCommercialTables(env.DB);
  const nowMs =
    typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const graceMs = options?.orphanNotFoundGraceMs ?? PAYOS_ORPHAN_NOT_FOUND_GRACE_MS;
  // Default 20 (safe <= 40 subrequests even when all 20 rescue PAID + Resend receipt),
  // hard cap 40 (operators on Workers Free 50-subrequest tier should keep <= 20..24).
  // Guard NaN, Infinity, -Infinity and non-numeric inputs with Number.isFinite.
  const rawMaxOrders = options?.maxOrdersPerRun;
  const maxOrders =
    typeof rawMaxOrders === 'number' && Number.isFinite(rawMaxOrders)
      ? Math.max(1, Math.min(40, Math.floor(rawMaxOrders)))
      : 20;
  const lookbackIso = new Date(nowMs - 48 * 60 * 60 * 1000).toISOString();

  // Fair 2-bucket selection (anti-starvation + round-robin):
  //  1) Fresh bucket (up to ceil(maxOrders / 2)): newest pending orders first (`created_at DESC`)
  //     so active buyers are rescued immediately on the very next 5-minute tick, never stuck behind
  //     old abandoned PENDING orders.
  //  2) Round-robin bucket (remaining slots): least-recently-checked older pending orders
  //     (`updated_at ASC, created_at ASC`). Touching `updated_at` on orders that remain `pending`
  //     rotates them fairly to the back of the queue without ever expiring them on retries/errors.
  const freshLimit = Math.ceil(maxOrders / 2);
  const { results: freshRows } = await env.DB.prepare(
    `SELECT * FROM orders
      WHERE status = 'pending'
        AND payment_provider = 'payos'
        AND created_at >= ?
      ORDER BY created_at DESC
      LIMIT ?`
  )
    .bind(lookbackIso, freshLimit)
    .all<D1OrderRow>();

  const selected: D1OrderRow[] = [...freshRows];
  const seenIds = new Set(freshRows.map((r) => r.id));

  if (selected.length < maxOrders) {
    const { results: agingRows } = await env.DB.prepare(
      `SELECT * FROM orders
        WHERE status = 'pending'
          AND payment_provider = 'payos'
          AND created_at >= ?
        ORDER BY updated_at ASC, created_at ASC
        LIMIT ?`
    )
      .bind(lookbackIso, maxOrders)
      .all<D1OrderRow>();

    for (const row of agingRows) {
      if (selected.length >= maxOrders) break;
      if (!seenIds.has(row.id)) {
        seenIds.add(row.id);
        selected.push(row);
      }
    }
  }

  const summary: WorkerReconcileSummary = {
    checked: selected.length,
    rescued: 0,
    fulfilled: 0,
    cancelled: 0,
    expired: 0,
    pendingKept: 0,
    errors: 0,
    results: [],
  };

  for (const ord of selected) {
    try {
      const live = await queryPayosOrderLiveStatusWorker(payosCfg, ord.order_code);

    if (live.kind === 'PAID') {
      const fulfilled = await fulfillPaidOrderAtomicD1(env.DB, {
        orderCode: ord.order_code,
        providerTxId: live.providerTxId,
        paidAmountVnd: live.amountPaid,
        actor: 'worker_reconcile_cron',
        nowMs,
      });
      if (fulfilled.ok && !fulfilled.alreadyPaid) {
        summary.rescued += 1;
        summary.fulfilled += 1;
        summary.results.push({ orderCode: ord.order_code, action: 'fulfilled' });
        await dispatchWorkerReceiptForOrder(env, ord.order_code, live.amountPaid ?? 0);
      } else if (fulfilled.ok && fulfilled.alreadyPaid) {
        summary.results.push({ orderCode: ord.order_code, action: 'already_paid' });
      } else if (!fulfilled.ok) {
        summary.errors += 1;
        summary.results.push({
          orderCode: ord.order_code,
          action: 'error',
          detail: fulfilled.reason || fulfilled.error,
        });
        await env.DB.prepare(
          `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.id)
          .run();
        await writeAuditLogSafe(
          env.DB,
          'worker_reconcile_cron',
          'payos_cron_fulfill_rejected',
          ord.order_code,
          `Cron đối soát đơn #${ord.order_code} bị từ chối (${fulfilled.reason}): ${fulfilled.error || ''}`
        );
      }
      continue;
    }

    if (live.kind === 'CANCELLED' || live.kind === 'EXPIRED') {
      const nextStatus = live.kind === 'CANCELLED' ? 'cancelled' : 'expired';
      const updateRes = await env.DB.prepare(
        `UPDATE orders SET status = ?, updated_at = ? WHERE order_code = ? AND status = 'pending'`
      )
        .bind(nextStatus, nowIso, ord.order_code)
        .run();
      if (Number(updateRes.meta?.changes ?? 0) === 1) {
        if (nextStatus === 'cancelled') {
          summary.cancelled += 1;
          summary.results.push({ orderCode: ord.order_code, action: 'cancelled' });
        } else {
          summary.expired += 1;
          summary.results.push({ orderCode: ord.order_code, action: 'expired' });
        }
      }
      continue;
    }

    if (live.kind === 'NOT_FOUND') {
      // ONLY expire a Write-Ahead orphan when PayOS explicitly confirms NOT_FOUND
      // AND the order is older than the safe grace window (default 15 minutes).
      const createdMs = Date.parse(ord.created_at);
      if (Number.isFinite(createdMs) && nowMs - createdMs >= graceMs) {
        const updateRes = await env.DB.prepare(
          `UPDATE orders SET status = 'expired', updated_at = ? WHERE order_code = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.order_code)
          .run();
        if (Number(updateRes.meta?.changes ?? 0) === 1) {
          summary.expired += 1;
          summary.results.push({
            orderCode: ord.order_code,
            action: 'expired',
            detail: 'orphan_not_found',
          });
          await writeAuditLogSafe(
            env.DB,
            'worker_reconcile_cron',
            'payos_orphan_expired',
            ord.order_code,
            `Đơn Write-Ahead #${ord.order_code} quá ${Math.round(graceMs / 60_000)} phút và PayOS xác nhận NOT_FOUND -> chuyển expired.`
          );
        }
      } else {
        await env.DB.prepare(
          `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.id)
          .run();
        summary.pendingKept += 1;
        summary.results.push({
          orderCode: ord.order_code,
          action: 'pending_kept',
          detail: 'fresh_not_found',
        });
      }
      continue;
    }

    // PENDING / PROCESSING / UNDERPAID / NETWORK_ERROR / API_ERROR:
    // NEVER mark expired! Rotate `updated_at` so round-robin stays fair on subsequent ticks.
    await env.DB.prepare(
      `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
    )
      .bind(nowIso, ord.id)
      .run();
    if (live.kind === 'NETWORK_ERROR' || live.kind === 'API_ERROR') {
      summary.errors += 1;
      summary.results.push({
        orderCode: ord.order_code,
        action: 'error',
        detail: live.kind,
      });
    } else {
      summary.results.push({
        orderCode: ord.order_code,
        action: 'pending_kept',
        detail: live.kind,
      });
    }
    summary.pendingKept += 1;
    } catch (err) {
      summary.errors += 1;
      summary.results.push({
        orderCode: ord.order_code,
        action: 'error',
        detail: err instanceof Error ? err.name : 'UnknownError',
      });
    }
  }

  // BILL-004: Expire stale pending PayOS orders older than 72h so users are never permanently locked
  // out of single-use coupons via idx_orders_pending_user_coupon (409 COUPON_ORDER_PENDING).
  try {
    const staleCutoffIso = new Date(nowMs - 72 * 60 * 60 * 1000).toISOString();
    const staleRes = await env.DB.prepare(
      `UPDATE orders
         SET status = 'expired', updated_at = ?
       WHERE status = 'pending'
         AND payment_provider = 'payos'
         AND created_at < ?`
    )
      .bind(nowIso, staleCutoffIso)
      .run();
    const expiredCount = Number(staleRes?.meta?.changes || 0);
    if (expiredCount > 0) {
      summary.expired += expiredCount;
    }
  } catch {
    // Non-fatal cleanup
  }

  return summary;
}
