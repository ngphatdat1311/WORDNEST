/**
 * WordNest Shared PayOS & Billing SSOT Core (100% Web-Standard / Runtime-Agnostic)
 *
 * Single Source of Truth shared directly between:
 *  - Next.js Server & UI catalog (`src/lib/billing-catalog.ts`, `src/lib/payos.server.ts`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/*`)
 *
 * Strictly uses Web-standard APIs (`globalThis.crypto`, `crypto.subtle`, `TextEncoder`,
 * `Uint8Array`) with ZERO `node:*`, `Buffer`, `process`, or `next/*` dependencies so
 * Next.js and Cloudflare Workers share identical SKUs, pricing, durations, coupon math,
 * expiration logic, PayOS v2 HMAC-SHA256 signing/verification, and status classification.
 */

import {
  constantTimeEqualStrings,
  encodeHex,
  hmacBytes,
  randomBytesWeb,
  type SharedPlanTier,
} from './shared-auth-core.ts';

export type PaidPlanTier = Exclude<SharedPlanTier, 'free'>;
export type SharedBillingSkuId = 'self_study_year' | 'pro_month' | 'pro_quarter' | 'pro_test_2k';
export type SharedCouponKind = 'percent' | 'fixed_vnd' | 'club_activation';

export interface SharedBillingSkuCoreSpec {
  readonly id: SharedBillingSkuId;
  readonly name: string;
  readonly planTier: PaidPlanTier;
  readonly durationDays: number;
  readonly amountVnd: number;
  readonly testOnly?: boolean;
}

export interface SharedCouponLike {
  code: string;
  kind: SharedCouponKind;
  discountValue: number;
  grantPlanTier?: PaidPlanTier | null;
  grantDurationDays?: number | null;
  clubName?: string | null;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt?: string | null;
}

export interface CouponDiscountCalculation {
  discountVnd: number;
  finalAmountVnd: number;
  error?: string;
}

export const PAYOS_API_BASE_URL = 'https://api-merchant.payos.vn';
export const PAYOS_ORDER_CODE_MAX_RETRIES = 5;

export const PAYOS_PLAN_LABELS_VI: Readonly<Record<PaidPlanTier, string>> = Object.freeze({
  self_study: 'Tự Học',
  pro: 'Gia Sư Pro',
  club: 'Lớp Học / CLB',
});

/**
 * Canonical Billing SKU Single Source of Truth (id, name, tier, durationDays, amountVnd, testOnly).
 * Both Next.js (`src/lib/billing-catalog.ts`, `src/lib/payos.server.ts`) and Cloudflare Worker
 * MUST read pricing and duration exclusively from this table to guarantee zero price drift.
 */
export const SHARED_BILLING_SKUS: Readonly<Record<SharedBillingSkuId, SharedBillingSkuCoreSpec>> =
  Object.freeze({
    self_study_year: Object.freeze({
      id: 'self_study_year' as const,
      name: 'Gói Tự Học (1 năm)',
      planTier: 'self_study' as const,
      durationDays: 365,
      amountVnd: 149_000,
    }),
    pro_month: Object.freeze({
      id: 'pro_month' as const,
      name: 'Gói Gia Sư Pro (1 tháng)',
      planTier: 'pro' as const,
      durationDays: 30,
      amountVnd: 69_000,
    }),
    pro_quarter: Object.freeze({
      id: 'pro_quarter' as const,
      name: 'Gói Gia Sư Pro (3 tháng)',
      planTier: 'pro' as const,
      durationDays: 90,
      amountVnd: 179_000,
    }),
    pro_test_2k: Object.freeze({
      id: 'pro_test_2k' as const,
      name: 'Đơn Test PayOS 2.000đ (Pro 3 ngày)',
      planTier: 'pro' as const,
      durationDays: 3,
      amountVnd: 2_000,
      testOnly: true,
    }),
  });

/**
 * Resolves a canonical SKU spec from `SHARED_BILLING_SKUS`.
 * Test-only SKUs (`pro_test_2k`) are gated behind explicit `allowTestSku: true`.
 */
export function getSharedBillingSku(
  skuId: string,
  options?: { allowTestSku?: boolean }
): SharedBillingSkuCoreSpec | null {
  if (!skuId || !Object.prototype.hasOwnProperty.call(SHARED_BILLING_SKUS, skuId)) {
    return null;
  }
  const spec = SHARED_BILLING_SKUS[skuId as SharedBillingSkuId];
  if (spec.testOnly && !options?.allowTestSku) {
    return null;
  }
  return spec;
}

/**
 * Pure coupon validation & VND discount calculation shared across Next.js and Cloudflare Worker.
 */
export function calculateCouponDiscountCore(
  baseAmountVnd: number,
  coupon: SharedCouponLike | null,
  nowIso: string = new Date().toISOString()
): CouponDiscountCalculation {
  const safeBase = Number.isFinite(baseAmountVnd) ? Math.max(0, Math.round(baseAmountVnd)) : 0;
  if (!coupon) return { discountVnd: 0, finalAmountVnd: safeBase };
  if (!coupon.active) {
    return { discountVnd: 0, finalAmountVnd: safeBase, error: 'Mã giảm giá đã tạm ngưng.' };
  }
  if (coupon.expiresAt) {
    const expMs = Date.parse(coupon.expiresAt);
    const nowMs = Date.parse(nowIso);
    if (!Number.isFinite(expMs)) {
      return {
        discountVnd: 0,
        finalAmountVnd: safeBase,
        error: 'Mã giảm giá có thời hạn không hợp lệ.',
      };
    }
    const effectiveNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
    if (expMs < effectiveNowMs) {
      return { discountVnd: 0, finalAmountVnd: safeBase, error: 'Mã giảm giá đã hết hạn.' };
    }
  }
  if (
    typeof coupon.usedCount !== 'number' ||
    typeof coupon.maxUses !== 'number' ||
    !Number.isFinite(coupon.usedCount) ||
    !Number.isFinite(coupon.maxUses) ||
    coupon.usedCount < 0 ||
    coupon.maxUses <= 0 ||
    coupon.usedCount >= coupon.maxUses
  ) {
    return { discountVnd: 0, finalAmountVnd: safeBase, error: 'Mã giảm giá đã hết lượt sử dụng.' };
  }
  if (coupon.kind === 'club_activation') {
    return {
      discountVnd: 0,
      finalAmountVnd: safeBase,
      error: 'Đây là mã kích hoạt Lớp / CLB — vui lòng nhập ở tab "Mã kích hoạt CLB".',
    };
  }
  if (coupon.kind !== 'percent' && coupon.kind !== 'fixed_vnd') {
    return {
      discountVnd: 0,
      finalAmountVnd: safeBase,
      error: 'Loại mã giảm giá không hợp lệ.',
    };
  }
  if (typeof coupon.discountValue !== 'number' || !Number.isFinite(coupon.discountValue)) {
    return {
      discountVnd: 0,
      finalAmountVnd: safeBase,
      error: 'Giá trị giảm giá của mã không hợp lệ.',
    };
  }
  const discountVnd =
    coupon.kind === 'percent'
      ? Math.min(safeBase, Math.round((safeBase * Math.max(0, Math.min(100, coupon.discountValue))) / 100))
      : Math.min(safeBase, Math.max(0, Math.round(coupon.discountValue)));
  return {
    discountVnd,
    finalAmountVnd: Math.max(0, safeBase - discountVnd),
  };
}

/**
 * Computes extended expiration ISO timestamp.
 * Preserves remaining active days when renewing the same tier (`currentPlanTier === nextPlanTier`).
 * Under temporary policy PA3, switching from `self_study` to `pro` starts from `nowMs` (callers
 * surface a mandatory confirmation warning via `detectSelfStudyToProPlanSwitch`).
 */
export function computeNextExpirationIsoCore(
  currentPlanTier: SharedPlanTier | undefined,
  currentExpiresAt: string | null | undefined,
  nextPlanTier: PaidPlanTier,
  durationDays: number,
  nowMs: number = Date.now()
): string {
  const safeNowMs = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  let baseMs = safeNowMs;
  if (currentPlanTier && currentPlanTier === nextPlanTier && currentExpiresAt) {
    const expMs = Date.parse(currentExpiresAt);
    if (Number.isFinite(expMs) && expMs > safeNowMs) {
      baseMs = expMs;
    }
  }
  const safeDays = Number.isFinite(durationDays) ? Math.max(1, Math.round(durationDays)) : 30;
  return new Date(baseMs + safeDays * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Policy PA3 helper: detects when an active `self_study` learner is purchasing `pro`
 * so both Desktop UI and Worker checkout guard can require explicit user acknowledgement.
 */
export function detectSelfStudyToProPlanSwitch(params: {
  currentPlanTier?: SharedPlanTier | null;
  currentExpiresAt?: string | null;
  targetPlanTier: PaidPlanTier;
  nowMs?: number;
}): { requiresAcknowledgement: boolean; remainingDays: number } {
  const nowMs =
    typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  if (params.currentPlanTier !== 'self_study' || params.targetPlanTier !== 'pro') {
    return { requiresAcknowledgement: false, remainingDays: 0 };
  }
  if (!params.currentExpiresAt) {
    return { requiresAcknowledgement: false, remainingDays: 0 };
  }
  const expMs = Date.parse(params.currentExpiresAt);
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return { requiresAcknowledgement: false, remainingDays: 0 };
  }
  const remainingDays = Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000)));
  return { requiresAcknowledgement: true, remainingDays };
}

export type PlanTierSwitchKind =
  | 'none'
  | 'self_study_to_pro'
  | 'downgrade_to_self_study'
  | 'cross_tier_switch';

export interface PlanTierSwitchResult {
  requiresConfirmation: boolean;
  requiresAcknowledgement: boolean;
  isDowngrade: boolean;
  kind: PlanTierSwitchKind;
  currentPlanTier: SharedPlanTier;
  targetPlanTier: PaidPlanTier;
  remainingDays: number;
  warningCode: 'PLAN_SWITCH_ACK_REQUIRED' | 'PLAN_SWITCH_CONFIRMATION_REQUIRED' | null;
  warningMessage: string | null;
}

/**
 * Generalized plan-tier transition guard (BE-04) covering:
 *  - `self_study -> pro` (Policy PA3: `PLAN_SWITCH_ACK_REQUIRED`)
 *  - `pro -> self_study` & `club -> self_study` (downgrade: `PLAN_SWITCH_CONFIRMATION_REQUIRED`)
 *  - `pro -> club` & `club -> pro` (cross-tier switch: `PLAN_SWITCH_CONFIRMATION_REQUIRED`)
 *
 * Returns `requiresConfirmation: false` when renewing the same tier, switching from `free`,
 * or when the current plan has already expired.
 */
export function detectPlanTierSwitch(
  currentPlanTier: SharedPlanTier | null | undefined,
  currentPlanExpiresAt: string | null | undefined,
  targetPlanTier: PaidPlanTier,
  nowMs: number = Date.now()
): PlanTierSwitchResult {
  const safeCurrent: SharedPlanTier =
    currentPlanTier === 'self_study' || currentPlanTier === 'pro' || currentPlanTier === 'club'
      ? currentPlanTier
      : 'free';
  const safeNowMs = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const noneResult: PlanTierSwitchResult = {
    requiresConfirmation: false,
    requiresAcknowledgement: false,
    isDowngrade: false,
    kind: 'none',
    currentPlanTier: safeCurrent,
    targetPlanTier,
    remainingDays: 0,
    warningCode: null,
    warningMessage: null,
  };

  if (safeCurrent === 'free' || safeCurrent === targetPlanTier) {
    return noneResult;
  }
  if (!currentPlanExpiresAt) {
    return noneResult;
  }
  const expMs = Date.parse(currentPlanExpiresAt);
  if (!Number.isFinite(expMs) || expMs <= safeNowMs) {
    return noneResult;
  }
  const remainingDays = Math.max(1, Math.ceil((expMs - safeNowMs) / (24 * 60 * 60 * 1000)));

  if (safeCurrent === 'self_study' && targetPlanTier === 'pro') {
    return {
      requiresConfirmation: true,
      requiresAcknowledgement: true,
      isDowngrade: false,
      kind: 'self_study_to_pro',
      currentPlanTier: safeCurrent,
      targetPlanTier,
      remainingDays,
      warningCode: 'PLAN_SWITCH_ACK_REQUIRED',
      warningMessage: `Bạn đang có gói Tự Học còn ${remainingDays} ngày. Khi nâng cấp sang Gia Sư Pro, thời hạn gói Pro sẽ tính mới từ hôm nay (chưa cộng dồn ngày còn lại của gói Tự Học). Vui lòng xác nhận để tiếp tục tạo đơn.`,
    };
  }

  if ((safeCurrent === 'pro' || safeCurrent === 'club') && targetPlanTier === 'self_study') {
    const currentLabel = PAYOS_PLAN_LABELS_VI[safeCurrent];
    return {
      requiresConfirmation: true,
      requiresAcknowledgement: true,
      isDowngrade: true,
      kind: 'downgrade_to_self_study',
      currentPlanTier: safeCurrent,
      targetPlanTier,
      remainingDays,
      warningCode: 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      warningMessage: `Bạn đang có gói ${currentLabel} còn ${remainingDays} ngày. Chuyển sang gói Tự Học sẽ hạ bậc gói hiện tại và không cộng dồn ngày còn lại của gói ${currentLabel}. Vui lòng bấm xác nhận để tiếp tục.`,
    };
  }

  if (
    (safeCurrent === 'self_study' && targetPlanTier === 'club') ||
    (safeCurrent === 'pro' && targetPlanTier === 'club') ||
    (safeCurrent === 'club' && targetPlanTier === 'pro')
  ) {
    const currentLabel = PAYOS_PLAN_LABELS_VI[safeCurrent];
    const targetLabel = PAYOS_PLAN_LABELS_VI[targetPlanTier];
    return {
      requiresConfirmation: true,
      requiresAcknowledgement: true,
      isDowngrade: false,
      kind: 'cross_tier_switch',
      currentPlanTier: safeCurrent,
      targetPlanTier,
      remainingDays,
      warningCode: 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      warningMessage: `Bạn đang có gói ${currentLabel} còn ${remainingDays} ngày. Chuyển sang gói ${targetLabel} sẽ thay thế gói hiện tại và tính thời hạn mới từ hôm nay (không cộng dồn ngày còn lại). Vui lòng bấm xác nhận để tiếp tục.`,
    };
  }

  return noneResult;
}

/**
 * Generates a unique 10-digit numeric PayOS orderCode using Web Crypto (`getRandomValues`).
 * Guaranteed:
 *  - Strictly 10 digits (`1000000100` .. `9999999999`), NEVER has a leading zero.
 *  - Round-trips cleanly with JSON numeric `orderCode` (`String(Number(code)) === code`).
 *  - Safely below `Number.MAX_SAFE_INTEGER` (16 digits) and PayOS v2 integer bounds.
 *  - Callers inserting into `orders(order_code UNIQUE)` under burst traffic MUST retry
 *    up to `PAYOS_ORDER_CODE_MAX_RETRIES` times on UNIQUE collision before calling PayOS.
 */
export function generatePayosOrderCodeWeb(nowMs: number = Date.now()): string {
  const safeNowMs = typeof nowMs === 'number' && Number.isFinite(nowMs) ? Math.max(0, nowMs) : Date.now();
  const tsPart = 1_000_000 + (Math.floor(safeNowMs / 1000) % 9_000_000); // 7 digits: 1000000..9999999
  // Rejection-free unbiased random integer in [100, 999] (range = 900)
  let randOffset = 0;
  const limit = Math.floor(65536 / 900) * 900; // 64800
  for (let i = 0; i < 16; i++) {
    const bytes = randomBytesWeb(2);
    const val = (bytes[0] << 8) | bytes[1];
    if (val < limit) {
      randOffset = val % 900;
      break;
    }
    if (i === 15) {
      randOffset = val % 900;
    }
  }
  const randPart = 100 + randOffset; // 3 digits: 100..999
  return `${tsPart}${randPart}`;
}

export function buildPayosTransferContent(orderCode: string): string {
  return `WORDNEST ${String(orderCode || '').trim()}`.slice(0, 25);
}

// ═══ PAYOS v2 CANONICALIZATION & HMAC-SHA256 (WEB CRYPTO) ═══

export interface PayosPaymentRequestSignParams {
  amount: number;
  cancelUrl: string;
  description: string;
  orderCode: number;
  returnUrl: string;
}

/**
 * Official PayOS v2 payment request canonical string:
 * `amount=...&cancelUrl=...&description=...&orderCode=...&returnUrl=...`
 */
export function buildPayosPaymentRequestCanonical(params: PayosPaymentRequestSignParams): string {
  return `amount=${params.amount}&cancelUrl=${params.cancelUrl}&description=${params.description}&orderCode=${params.orderCode}&returnUrl=${params.returnUrl}`;
}

function sortPlainObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortPlainObjectKeys(item));
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortPlainObjectKeys((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * Official PayOS v2 webhook `data` canonical string:
 * Sort all top-level keys of `data` alphabetically, map `null`/`undefined`/`"null"`/`"undefined"`
 * to empty string, stringify nested objects/arrays deterministically, join with `&`.
 */
export function buildPayosDataCanonical(data: Record<string, unknown>): string {
  const sortedKeys = Object.keys(data).sort();
  const parts = sortedKeys.map((k) => {
    const val = data[k];
    if (val === null || val === undefined || val === 'null' || val === 'undefined') {
      return `${k}=`;
    }
    if (typeof val === 'object') {
      return `${k}=${JSON.stringify(sortPlainObjectKeys(val))}`;
    }
    return `${k}=${String(val)}`;
  });
  return parts.join('&');
}

export async function signPayosPaymentRequestWeb(
  params: PayosPaymentRequestSignParams,
  checksumKey: string
): Promise<string> {
  const canonical = buildPayosPaymentRequestCanonical(params);
  const sigBytes = await hmacBytes('SHA-256', checksumKey, canonical);
  return encodeHex(sigBytes);
}

export async function computePayosDataSignatureWeb(
  data: Record<string, unknown>,
  checksumKey: string
): Promise<string> {
  const canonical = buildPayosDataCanonical(data);
  const sigBytes = await hmacBytes('SHA-256', checksumKey, canonical);
  return encodeHex(sigBytes);
}

export async function verifyPayosWebhookSignatureWeb(
  data: Record<string, unknown>,
  signature: string,
  checksumKey: string
): Promise<boolean> {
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
  const expected = await computePayosDataSignatureWeb(data, checksumKey);
  return constantTimeEqualStrings(cleanSig, expected.toLowerCase());
}

// ═══ PAYOS v2 WEBHOOK & LIVE STATUS CLASSIFICATION ═══

/**
 * Strictly parses a non-negative PayOS monetary amount (VND).
 * Accepts ONLY finite non-negative numbers or trimmed non-empty unsigned decimal numeric strings.
 * Rejects negative numbers, booleans, empty/whitespace strings, objects, arrays, null, undefined,
 * and NaN/Infinity by returning `Number.NaN` (fail-closed).
 */
export function parseStrictPayosAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? raw : Number.NaN;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || !/^\d+(?:\.\d+)?$/.test(trimmed)) {
      return Number.NaN;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : Number.NaN;
  }
  return Number.NaN;
}

/**
 * PayOS v2 Webhook payload amount parser.
 * Official PayOS webhook schema delivers the transferred amount in `data.amount`
 * (NEVER falls back to `data.amountPaid`).
 */
export function parsePayosWebhookAmount(data: Record<string, unknown>): number {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return Number.NaN;
  if (!Object.prototype.hasOwnProperty.call(data, 'amount')) return Number.NaN;
  return parseStrictPayosAmount(data.amount);
}

/**
 * PayOS v2 GET payment request status amount parser.
 * Official `GET /v2/payment-requests/{orderCode}` schema delivers the paid amount in `data.amountPaid`
 * while `data.amount` is only the requested order amount (NEVER falls back to `data.amount`).
 */
export function parsePayosStatusAmountPaid(data: Record<string, unknown>): number {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return Number.NaN;
  if (!Object.prototype.hasOwnProperty.call(data, 'amountPaid')) return Number.NaN;
  return parseStrictPayosAmount(data.amountPaid);
}

export type PayosWebhookAction =
  | { kind: 'ping' }
  | { kind: 'paid'; orderCode: string; paidAmountVnd: number; providerTxId: string | null }
  | { kind: 'ignored'; reason: string };

/**
 * Classifies an already-signature-verified PayOS v2 webhook envelope.
 */
export function classifyPayosWebhookPayload(body: {
  code?: unknown;
  desc?: unknown;
  success?: unknown;
  data?: Record<string, unknown> | null;
}): PayosWebhookAction {
  const data = body?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { kind: 'ignored', reason: 'missing_data' };
  }
  const rawOrderCode = data.orderCode;
  const orderCode =
    typeof rawOrderCode === 'number' && Number.isFinite(rawOrderCode)
      ? String(rawOrderCode)
      : typeof rawOrderCode === 'string'
        ? rawOrderCode.trim()
        : '';
  // Official PayOS webhook URL registration handshake uses orderCode = 123
  if (orderCode === '123') {
    return { kind: 'ping' };
  }
  const topCode = String(body.code ?? '').trim();
  const dataCode = String(data.code ?? '').trim();
  const isPaid = topCode === '00' && body.success !== false && dataCode === '00';
  if (!isPaid) {
    return { kind: 'ignored', reason: 'not_paid_event' };
  }
  if (!orderCode) {
    return { kind: 'ignored', reason: 'missing_order_code' };
  }
  // Official PayOS v2 webhook schema: transferred amount is strictly `data.amount` (no fallback to `amountPaid`)
  const paidAmountVnd = parsePayosWebhookAmount(data);
  const providerTxId =
    typeof data.reference === 'string' && data.reference.trim()
      ? data.reference.trim()
      : typeof data.paymentLinkId === 'string' && data.paymentLinkId.trim()
        ? data.paymentLinkId.trim()
        : null;
  return {
    kind: 'paid',
    orderCode,
    paidAmountVnd,
    providerTxId,
  };
}

export type PayosLiveQueryStatus =
  | 'PAID'
  | 'PENDING'
  | 'PROCESSING'
  | 'UNDERPAID'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'API_ERROR';

export interface PayosLiveQueryOutcome {
  kind: PayosLiveQueryStatus;
  providerTxId?: string;
  amountPaid?: number;
  httpStatus?: number;
  payosCode?: string;
  detail?: string;
}

const KNOWN_PAYOS_LIVE_STATUSES = new Set<string>([
  'PAID',
  'PENDING',
  'PROCESSING',
  'UNDERPAID',
  'CANCELLED',
  'EXPIRED',
]);

/**
 * Classifies a `GET /v2/payment-requests/{orderCode}` response from PayOS.
 * Strictly separates `NOT_FOUND`, `API_ERROR`, `PENDING`, `PROCESSING`, `UNDERPAID`,
 * `PAID`, `CANCELLED`, and `EXPIRED` — transient API/HTTP errors NEVER map to `EXPIRED`.
 *
 * FAIL-CLOSED AMOUNT POLICY: Reads strictly `data.amountPaid` (NEVER falls back to
 * requested `data.amount`). Missing or malformed `amountPaid` returns `Number.NaN`.
 */
export function classifyPayosLiveQueryResponse(
  httpStatus: number,
  payload: {
    code?: unknown;
    desc?: unknown;
    data?: Record<string, unknown> | null;
  } | null
): PayosLiveQueryOutcome {
  if (httpStatus === 404) {
    return {
      kind: 'NOT_FOUND',
      httpStatus,
      payosCode: payload?.code !== undefined ? String(payload.code) : undefined,
      detail: typeof payload?.desc === 'string' ? payload.desc : 'Payment request not found',
    };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { kind: 'API_ERROR', httpStatus, detail: 'Empty or non-JSON PayOS response' };
  }
  const payosCode = String(payload.code ?? '').trim();
  const desc = typeof payload.desc === 'string' ? payload.desc : undefined;

  // Only classify verified HTTP 404 or explicit PayOS not-found code '101' as NOT_FOUND.
  // Do NOT map '231' to NOT_FOUND (ambiguous / indicates existing payment request on POST);
  // unverified non-'00' codes fall through to API_ERROR so pending orders are never expired prematurely.
  if (payosCode === '101') {
    return { kind: 'NOT_FOUND', httpStatus, payosCode, detail: desc };
  }
  if (
    httpStatus < 200 ||
    httpStatus >= 300 ||
    payosCode !== '00' ||
    !payload.data ||
    typeof payload.data !== 'object' ||
    Array.isArray(payload.data)
  ) {
    return { kind: 'API_ERROR', httpStatus, payosCode: payosCode || undefined, detail: desc };
  }

  const rawStatus = String(payload.data.status ?? '')
    .trim()
    .toUpperCase();
  if (!KNOWN_PAYOS_LIVE_STATUSES.has(rawStatus)) {
    return {
      kind: 'API_ERROR',
      httpStatus,
      payosCode,
      detail: `Unexpected PayOS status: ${rawStatus || 'empty'}`,
    };
  }

  // Official PayOS v2 GET status schema: paid amount is strictly `data.amountPaid` (never fall back to `data.amount`)
  const parsedAmountPaid = parsePayosStatusAmountPaid(payload.data);
  const providerTxId =
    typeof payload.data.id === 'string' && payload.data.id.trim()
      ? payload.data.id.trim()
      : undefined;

  return {
    kind: rawStatus as 'PAID' | 'PENDING' | 'PROCESSING' | 'UNDERPAID' | 'CANCELLED' | 'EXPIRED',
    providerTxId,
    amountPaid: parsedAmountPaid,
    httpStatus,
    payosCode,
  };
}
