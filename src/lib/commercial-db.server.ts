import crypto from 'node:crypto';
import path from 'node:path';
import {
  createAsyncJsonFileStore,
  withPerFileLock,
  type AsyncJsonCacheStats,
} from './async-json-store.server.ts';
import {
  callD1WorkerJson,
  dbListUserDevices,
  dbUpdateUser,
  getCloudGatewayUrl,
  getD1EndpointUrl,
  getLocalAuthDbPath,
  getRequestBearerToken,
  getStorageMode,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  isCloudGatewayMode,
  normalizeEmail,
  normalizePlanTier,
  type PlanTier,
  type PublicAuthUser,
  type StorageBackendMode,
} from './auth-db.server.ts';
import { getQuotaPeriodKeysCore } from './shared-entitlements-core.ts';

export type OtpPurpose = 'register' | 'reset_password' | 'verify_email';
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled';
export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'expired' | 'refunded';
export type OrderProvider = 'payos' | 'manual' | 'coupon_100';
export type CouponKind = 'percent' | 'fixed_vnd' | 'club_activation';
export type QuotaMetric = 'tutor_turns' | 'aoede_turns' | 'sw_grades';
export type FeedbackReason = 'wrong_answer' | 'typo_display' | 'audio_image_mismatch' | 'other';
export type FeedbackStatus = 'open' | 'resolved' | 'dismissed';

export interface EmailOtpRecord {
  id: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  consumedAt: string | null;
  createdAt: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planTier: PlanTier;
  status: SubscriptionStatus;
  startedAt: string;
  expiresAt: string | null;
  sourceOrderId: string | null;
  clubName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  planTier: Exclude<PlanTier, 'free'>;
  durationDays: number;
  amountVnd: number;
  discountVnd: number;
  finalAmountVnd: number;
  couponCode: string | null;
  status: OrderStatus;
  paymentProvider: OrderProvider;
  providerTxId: string | null;
  checkoutUrl: string | null;
  qrCode: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRecord {
  code: string;
  kind: CouponKind;
  discountValue: number;
  grantPlanTier: Exclude<PlanTier, 'free'> | null;
  grantDurationDays: number | null;
  clubName: string | null;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
}

export interface QuotaCounterRecord {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  usedCount: number;
  updatedAt: string;
}

export interface QuestionFeedbackRecord {
  id: string;
  userId: string | null;
  username: string;
  examId: string;
  examTitle: string | null;
  questionId: string | null;
  questionNumber: number;
  reason: FeedbackReason;
  note: string;
  status: FeedbackStatus;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface WaitlistRecord {
  id: string;
  email: string;
  fullName: string;
  targetTrack: string;
  source: string;
  note?: string;
  createdAt: string;
}

interface LocalCommercialStore {
  version: number;
  emailOtps: EmailOtpRecord[];
  subscriptions: SubscriptionRecord[];
  orders: OrderRecord[];
  coupons: CouponRecord[];
  couponRedemptions?: Record<string, string>; // key: `${couponCode}::${userId}` -> ISO timestamp (BE-09)
  quotaCounters: Record<string, QuotaCounterRecord>;
  quotaRefundIds?: Record<string, string>; // key: refundId -> ISO timestamp (idempotent local refund)
  questionFeedback: QuestionFeedbackRecord[];
  waitlist: WaitlistRecord[];
}

export const COMMERCIAL_TABLE_NAMES = [
  'email_otps',
  'user_devices',
  'subscriptions',
  'orders',
  'coupons',
  'quota_counters',
  'question_feedback',
  'waitlist',
] as const;

async function withCommercialLock<T>(fn: () => T | Promise<T>): Promise<T> {
  return withPerFileLock(getLocalCommercialPath(), fn);
}

const localCommercialJsonStore = createAsyncJsonFileStore<Partial<LocalCommercialStore>>(16);

export function invalidateLocalCommercialDbCache(filePath?: string): void {
  localCommercialJsonStore.invalidate(filePath);
}

export function getLocalCommercialDbCacheStats(): AsyncJsonCacheStats {
  return localCommercialJsonStore.getStats();
}

function getLocalCommercialPath(): string {
  const authPath = getLocalAuthDbPath();
  return path.join(path.dirname(authPath), 'wordnest-commercial-db.json');
}

async function readLocalCommercialDb(): Promise<LocalCommercialStore> {
  const filePath = getLocalCommercialPath();
  try {
    const res = await localCommercialJsonStore.read(filePath);
    if (res.exists) {
      const parsed = res.value;
      return {
        version: parsed.version || 1,
        emailOtps: Array.isArray(parsed.emailOtps) ? parsed.emailOtps : [],
        subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
        couponRedemptions:
          parsed.couponRedemptions && typeof parsed.couponRedemptions === 'object'
            ? parsed.couponRedemptions
            : {},
        quotaCounters:
          parsed.quotaCounters && typeof parsed.quotaCounters === 'object' ? parsed.quotaCounters : {},
        quotaRefundIds:
          parsed.quotaRefundIds && typeof parsed.quotaRefundIds === 'object'
            ? parsed.quotaRefundIds
            : {},
        questionFeedback: Array.isArray(parsed.questionFeedback) ? parsed.questionFeedback : [],
        waitlist: Array.isArray(parsed.waitlist) ? parsed.waitlist : [],
      };
    }
  } catch {
    // Fall through to clean store
  }
  return {
    version: 1,
    emailOtps: [],
    subscriptions: [],
    orders: [],
    coupons: [],
    quotaCounters: {},
    questionFeedback: [],
    waitlist: [],
  };
}

async function writeLocalCommercialDb(store: LocalCommercialStore): Promise<void> {
  const filePath = getLocalCommercialPath();
  await localCommercialJsonStore.writeAtomic(filePath, store, { pretty: true });
}

export function hashOtpCode(email: string, purpose: OtpPurpose, code: string): string {
  const cleanEmail = normalizeEmail(email);
  const cleanCode = String(code || '').trim();
  // SEC-10: Keyed HMAC-SHA256 prevents offline brute-force over the 6-digit OTP space if D1 leaks
  const hmacKey =
    (process.env.WORDNEST_SESSION_SECRET || '').trim() ||
    (process.env.WORDNEST_D1_API_SECRET || '').trim() ||
    'wn-local-otp-hmac-dev-key';
  return crypto
    .createHmac('sha256', hmacKey)
    .update(`wn-otp-v2::${cleanEmail}::${purpose}::${cleanCode}`)
    .digest('hex');
}

export function generateSixDigitOtp(): string {
  const n = crypto.randomInt(0, 1_000_000);
  return String(n).padStart(6, '0');
}

// ─── 1. EMAIL OTPS ───────────────────────────────────────────────────────────

export async function commercialCreateOtp(params: {
  email: string;
  purpose: OtpPurpose;
  code: string;
  ttlMinutes?: number;
}): Promise<EmailOtpRecord> {
  const email = normalizeEmail(params.email);
  const now = new Date();
  const ttlMs = Math.max(1, Math.min(30, params.ttlMinutes ?? 10)) * 60_000;
  const record: EmailOtpRecord = {
    id: `otp_${crypto.randomBytes(6).toString('hex')}`,
    email,
    purpose: params.purpose,
    codeHash: hashOtpCode(email, params.purpose, params.code),
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
    attempts: 0,
    consumedAt: null,
    createdAt: now.toISOString(),
  };

  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson('/api/commercial/otps', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    return record;
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    // Invalidate prior unconsumed OTPs for the same (email, purpose) to prevent replay of earlier codes
    for (const existing of db.emailOtps) {
      if (existing.email === email && existing.purpose === params.purpose && !existing.consumedAt) {
        existing.consumedAt = record.createdAt;
      }
    }
    db.emailOtps.unshift(record);
    if (db.emailOtps.length > 500) db.emailOtps = db.emailOtps.slice(0, 500);
    await writeLocalCommercialDb(db);
    return record;
  });
}

export async function commercialVerifyOtp(params: {
  email: string;
  purpose: OtpPurpose;
  code: string;
  maxAttempts?: number;
}): Promise<{
  ok: boolean;
  reason?: 'not_found' | 'expired' | 'too_many_attempts' | 'invalid_code';
  attemptsRemaining?: number;
}> {
  const email = normalizeEmail(params.email);
  const codeHash = hashOtpCode(email, params.purpose, params.code);
  const maxAttempts = Math.max(1, Math.min(10, params.maxAttempts ?? 5));

  if (getStorageMode() === 'cloudflare_d1') {
    return callD1WorkerJson('/api/commercial/otps/verify', {
      method: 'POST',
      body: JSON.stringify({ email, purpose: params.purpose, codeHash, maxAttempts }),
    });
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const latest = db.emailOtps.find(
      (o) => o.email === email && o.purpose === params.purpose && !o.consumedAt
    );
    if (!latest) return { ok: false, reason: 'not_found' as const };
    const nowIso = new Date().toISOString();
    if (latest.expiresAt < nowIso) return { ok: false, reason: 'expired' as const };
    if (latest.attempts >= maxAttempts) return { ok: false, reason: 'too_many_attempts' as const };

    latest.attempts += 1;
    const a = Buffer.from(latest.codeHash, 'utf8');
    const b = Buffer.from(codeHash, 'utf8');
    const matched = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!matched) {
      await writeLocalCommercialDb(db);
      return {
        ok: false,
        reason: 'invalid_code' as const,
        attemptsRemaining: Math.max(0, maxAttempts - latest.attempts),
      };
    }

    latest.consumedAt = nowIso;
    for (const other of db.emailOtps) {
      if (other.email === email && other.purpose === params.purpose && !other.consumedAt) {
        other.consumedAt = nowIso;
      }
    }
    await writeLocalCommercialDb(db);
    return { ok: true };
  });
}

// ─── 2. SUBSCRIPTIONS ────────────────────────────────────────────────────────

export async function commercialGrantSubscription(params: {
  userId: string;
  planTier: PlanTier;
  expiresAt: string | null;
  sourceOrderId?: string | null;
  clubName?: string | null;
  actor: string;
  actorId: string;
}): Promise<SubscriptionRecord> {
  const now = new Date().toISOString();
  const planTier = normalizePlanTier(params.planTier);
  const record: SubscriptionRecord = {
    id: `sub_${crypto.randomBytes(6).toString('hex')}`,
    userId: params.userId,
    planTier,
    status: 'active',
    startedAt: now,
    expiresAt: params.expiresAt,
    sourceOrderId: params.sourceOrderId ?? null,
    clubName: params.clubName ?? null,
    createdAt: now,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson('/api/commercial/subscriptions', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    invalidateD1UsersCache();
    invalidateCloudMeCache();
    return record;
  }

  await withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    db.subscriptions.unshift(record);
    await writeLocalCommercialDb(db);
  });
  await dbUpdateUser({
    userId: params.userId,
    actor: params.actor,
    actorId: params.actorId,
    planTier,
    planExpiresAt: params.expiresAt,
    clubName: params.clubName ?? null,
  });
  return record;
}

export async function commercialListUserSubscriptions(userId: string): Promise<SubscriptionRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ subscriptions: Record<string, unknown>[] }>(
      `/api/commercial/subscriptions?userId=${encodeURIComponent(userId)}`
    );
    return (res.subscriptions || []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      planTier: normalizePlanTier(r.plan_tier),
      status: (r.status as SubscriptionStatus) || 'active',
      startedAt: String(r.started_at),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      sourceOrderId: r.source_order_id ? String(r.source_order_id) : null,
      clubName: r.club_name ? String(r.club_name) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }
  const db = await readLocalCommercialDb();
  return db.subscriptions.filter((s) => s.userId === userId);
}

export async function commercialRevokeUserSubscription(params: {
  userId: string;
  actor: string;
  actorId: string;
}): Promise<{ revokedCount: number }> {
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; revokedCount?: number }>(
      '/api/commercial/subscriptions/revoke-user',
      {
        method: 'POST',
        body: JSON.stringify({ userId: params.userId }),
      }
    );
    invalidateD1UsersCache();
    invalidateCloudMeCache();
    return { revokedCount: Number(res.revokedCount ?? 0) };
  }

  const now = new Date().toISOString();
  const revokedCount = await withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    let count = 0;
    for (const sub of db.subscriptions) {
      if (sub.userId === params.userId && sub.status === 'active') {
        sub.status = 'cancelled';
        sub.updatedAt = now;
        count += 1;
      }
    }
    if (count > 0) {
      await writeLocalCommercialDb(db);
    }
    return count;
  });

  await dbUpdateUser({
    userId: params.userId,
    actor: params.actor,
    actorId: params.actorId,
    planTier: 'free',
    planExpiresAt: null,
    clubName: null,
  });
  return { revokedCount };
}

// ─── 3. ORDERS ───────────────────────────────────────────────────────────────

export async function commercialCreateOrder(params: {
  orderCode: string;
  userId: string;
  planTier: Exclude<PlanTier, 'free'>;
  durationDays: number;
  amountVnd: number;
  discountVnd?: number;
  couponCode?: string | null;
  paymentProvider?: OrderProvider;
  checkoutUrl?: string | null;
  qrCode?: string | null;
}): Promise<OrderRecord> {
  const now = new Date().toISOString();
  const discountVnd = Math.max(0, Math.round(params.discountVnd || 0));
  const amountVnd = Math.max(0, Math.round(params.amountVnd));
  const finalAmountVnd = Math.max(0, amountVnd - discountVnd);
  const record: OrderRecord = {
    id: `ord_${crypto.randomBytes(6).toString('hex')}`,
    orderCode: String(params.orderCode).trim(),
    userId: params.userId,
    planTier: params.planTier,
    durationDays: Math.max(1, Math.round(params.durationDays)),
    amountVnd,
    discountVnd,
    finalAmountVnd,
    couponCode: params.couponCode ? params.couponCode.trim().toUpperCase() : null,
    status: 'pending',
    paymentProvider: params.paymentProvider || 'payos',
    providerTxId: null,
    checkoutUrl: params.checkoutUrl ?? null,
    qrCode: params.qrCode ?? null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson('/api/commercial/orders', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    return record;
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    if (db.orders.some((o) => o.orderCode === record.orderCode)) {
      throw new Error(`Mã đơn hàng "${record.orderCode}" đã tồn tại.`);
    }
    db.orders.unshift(record);
    await writeLocalCommercialDb(db);
    return record;
  });
}

function mapD1OrderRow(r: Record<string, unknown>): OrderRecord {
  return {
    id: String(r.id),
    orderCode: String(r.order_code),
    userId: String(r.user_id),
    planTier: (r.plan_tier as Exclude<PlanTier, 'free'>) || 'pro',
    durationDays: Number(r.duration_days) || 30,
    amountVnd: Number(r.amount_vnd) || 0,
    discountVnd: Number(r.discount_vnd) || 0,
    finalAmountVnd: Number(r.final_amount_vnd) || 0,
    couponCode: r.coupon_code ? String(r.coupon_code) : null,
    status: (r.status as OrderStatus) || 'pending',
    paymentProvider: (r.payment_provider as OrderProvider) || 'payos',
    providerTxId: r.provider_tx_id ? String(r.provider_tx_id) : null,
    checkoutUrl: r.checkout_url ? String(r.checkout_url) : null,
    qrCode: r.qr_code ? String(r.qr_code) : null,
    paidAt: r.paid_at ? String(r.paid_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function commercialGetOrderByCode(orderCode: string): Promise<OrderRecord | null> {
  const code = String(orderCode || '').trim();
  if (!code) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? `/public/billing/orders/${encodeURIComponent(code)}`
      : `/api/commercial/orders/${encodeURIComponent(code)}`;
    const res = await callD1WorkerJson<{ order: Record<string, unknown> | null }>(endpoint);
    const r = res.order;
    if (!r) return null;
    return mapD1OrderRow(r);
  }
  const db = await readLocalCommercialDb();
  return db.orders.find((o) => o.orderCode === code) || null;
}

export async function commercialManualFulfillOrderWorker(params: {
  orderCode: string;
  providerTxId?: string | null;
  actor?: string;
}): Promise<{
  ok: boolean;
  alreadyPaid?: boolean;
  expiresAt?: string;
  error?: string;
}> {
  const code = String(params.orderCode || '').trim();
  if (!code) return { ok: false, error: 'Thiếu mã đơn hàng.' };
  const res = await callD1WorkerJson<{
    ok?: boolean;
    alreadyPaid?: boolean;
    expiresAt?: string;
    error?: string;
  }>(`/api/commercial/orders/${encodeURIComponent(code)}/manual-fulfill`, {
    method: 'POST',
    body: JSON.stringify({
      providerTxId: params.providerTxId || undefined,
      actor: params.actor || 'admin:manual',
    }),
  });
  if (res.ok) {
    invalidateD1UsersCache();
    return {
      ok: true,
      alreadyPaid: Boolean(res.alreadyPaid),
      expiresAt: res.expiresAt,
    };
  }
  return {
    ok: false,
    error: res.error || 'Không thể duyệt đơn hàng trên Cloudflare Worker.',
  };
}

export async function commercialUpdateOrderStatus(params: {
  orderCode: string;
  status: OrderStatus;
  providerTxId?: string | null;
  paidAt?: string | null;
  onlyIfStatus?: OrderStatus;
}): Promise<OrderRecord | null> {
  const code = String(params.orderCode || '').trim();
  const now = new Date().toISOString();

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; transitioned?: boolean; order?: Record<string, unknown> | null }>(
      `/api/commercial/orders/${encodeURIComponent(code)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: params.status,
          providerTxId: params.providerTxId,
          paidAt: params.paidAt ?? (params.status === 'paid' ? now : undefined),
          onlyIfStatus: params.onlyIfStatus,
        }),
      }
    );
    if (res.order) return mapD1OrderRow(res.order);
    return commercialGetOrderByCode(code);
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const order = db.orders.find((o) => o.orderCode === code);
    if (!order) return null;
    if (params.onlyIfStatus && order.status !== params.onlyIfStatus) {
      return { ...order };
    }
    order.status = params.status;
    if (params.providerTxId !== undefined) order.providerTxId = params.providerTxId;
    if (params.paidAt !== undefined) order.paidAt = params.paidAt;
    else if (params.status === 'paid' && !order.paidAt) order.paidAt = now;
    order.updatedAt = now;
    await writeLocalCommercialDb(db);
    return { ...order };
  });
}

/**
 * Atomic single-winner transition `pending -> paid` for an order.
 * Guarantees AT MOST ONE concurrent caller observes `transitioned: true` across
 * both `local_file` (serialized write lock) and `cloudflare_d1` (`WHERE status = 'pending'` + `meta.changes === 1`).
 */
export async function commercialTransitionOrderToPaidAtomic(params: {
  orderCode: string;
  providerTxId?: string | null;
  paidAt?: string | null;
  paidAmountVnd?: number;
  skipAmountCheck?: boolean;
}): Promise<{
  transitioned: boolean;
  order: OrderRecord | null;
  reason?: 'not_found' | 'already_paid' | 'invalid_status' | 'insufficient_amount';
}> {
  const code = String(params.orderCode || '').trim();
  if (!code) {
    return { transitioned: false, order: null, reason: 'not_found' };
  }
  const now = new Date().toISOString();

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1WorkerJson<{
        ok?: boolean;
        transitioned?: boolean;
        order?: Record<string, unknown> | null;
      }>(`/api/commercial/orders/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'paid',
          onlyIfStatus: 'pending',
          providerTxId: params.providerTxId,
          paidAt: params.paidAt ?? now,
        }),
      });
      const mapped = res.order ? mapD1OrderRow(res.order) : await commercialGetOrderByCode(code);
      if (res.transitioned === true && mapped) {
        return { transitioned: true, order: mapped };
      }
      if (!mapped) {
        return { transitioned: false, order: null, reason: 'not_found' };
      }
      if (mapped.status === 'paid') {
        return { transitioned: false, order: mapped, reason: 'already_paid' };
      }
      return { transitioned: false, order: mapped, reason: 'invalid_status' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/not found|404/i.test(msg)) {
        return { transitioned: false, order: null, reason: 'not_found' };
      }
      throw err;
    }
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const order = db.orders.find((o) => o.orderCode === code);
    if (!order) {
      return { transitioned: false, order: null, reason: 'not_found' as const };
    }
    if (order.status === 'paid') {
      return { transitioned: false, order: { ...order }, reason: 'already_paid' as const };
    }
    if (order.status !== 'pending') {
      return { transitioned: false, order: { ...order }, reason: 'invalid_status' as const };
    }
    if (!params.skipAmountCheck && params.paidAmountVnd !== undefined) {
      if (
        typeof params.paidAmountVnd !== 'number' ||
        !Number.isFinite(params.paidAmountVnd) ||
        params.paidAmountVnd < order.finalAmountVnd
      ) {
        return { transitioned: false, order: { ...order }, reason: 'insufficient_amount' as const };
      }
    }
    order.status = 'paid';
    if (params.providerTxId !== undefined) order.providerTxId = params.providerTxId;
    order.paidAt = params.paidAt ?? now;
    order.updatedAt = now;
    await writeLocalCommercialDb(db);
    return { transitioned: true, order: { ...order } };
  });
}

export async function commercialListUserOrders(userId: string): Promise<OrderRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? '/public/billing/orders'
      : `/api/commercial/orders?userId=${encodeURIComponent(userId)}`;
    const res = await callD1WorkerJson<{ orders: Record<string, unknown>[] }>(endpoint);
    return (res.orders || []).map(mapD1OrderRow);
  }
  const db = await readLocalCommercialDb();
  return db.orders.filter((o) => o.userId === userId);
}

export interface OrderAggregateStats {
  todayVnd: number;
  last7dVnd: number;
  last30dVnd: number;
  allTimeVnd: number;
  totalOrdersCount: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  expiredOrdersCount: number;
  refundedOrdersCount: number;
  byStatus: Record<string, { count: number; totalVnd: number }>;
  byPlanTier: Record<string, { paidCount: number; revenueVnd: number }>;
  dailyRevenue: Array<{ day: string; paidCount: number; revenueVnd: number }>;
}

function computeOrderAggregateStatsFromList(
  orders: OrderRecord[],
  nowMs: number = Date.now()
): OrderAggregateStats {
  const vnNow = new Date(nowMs + 7 * 60 * 60 * 1000);
  const vnDayStartMs =
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()) -
    7 * 60 * 60 * 1000;
  const last7dMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const last30dMs = nowMs - 30 * 24 * 60 * 60 * 1000;

  let todayVnd = 0;
  let last7dVnd = 0;
  let last30dVnd = 0;
  let allTimeVnd = 0;
  let paidOrdersCount = 0;
  let pendingOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let expiredOrdersCount = 0;
  let refundedOrdersCount = 0;

  const byStatus: Record<string, { count: number; totalVnd: number }> = {};
  const byPlanTier: Record<string, { paidCount: number; revenueVnd: number }> = {};
  const dailyMap = new Map<string, { day: string; paidCount: number; revenueVnd: number }>();

  for (const o of orders) {
    const st = byStatus[o.status] || { count: 0, totalVnd: 0 };
    st.count += 1;
    st.totalVnd += o.finalAmountVnd;
    byStatus[o.status] = st;

    if (o.status === 'paid') {
      paidOrdersCount += 1;
      allTimeVnd += o.finalAmountVnd;
      const tierStat = byPlanTier[o.planTier] || { paidCount: 0, revenueVnd: 0 };
      tierStat.paidCount += 1;
      tierStat.revenueVnd += o.finalAmountVnd;
      byPlanTier[o.planTier] = tierStat;

      const paidIso = o.paidAt || o.updatedAt || o.createdAt;
      const paidTs = Date.parse(paidIso);
      if (Number.isFinite(paidTs)) {
        if (paidTs >= vnDayStartMs) todayVnd += o.finalAmountVnd;
        if (paidTs >= last7dMs) last7dVnd += o.finalAmountVnd;
        if (paidTs >= last30dMs) {
          last30dVnd += o.finalAmountVnd;
          // ADM-008: Bucket dailyRevenue by Asia/Ho_Chi_Minh (+07:00) calendar day
          const day = new Date(paidTs + 7 * 3600_000).toISOString().slice(0, 10);
          const dayEntry = dailyMap.get(day) || { day, paidCount: 0, revenueVnd: 0 };
          dayEntry.paidCount += 1;
          dayEntry.revenueVnd += o.finalAmountVnd;
          dailyMap.set(day, dayEntry);
        }
      }
    } else if (o.status === 'pending') {
      pendingOrdersCount += 1;
    } else if (o.status === 'cancelled') {
      cancelledOrdersCount += 1;
    } else if (o.status === 'expired') {
      expiredOrdersCount += 1;
    } else if (o.status === 'refunded') {
      refundedOrdersCount += 1;
    }
  }

  return {
    todayVnd,
    last7dVnd,
    last30dVnd,
    allTimeVnd,
    totalOrdersCount: orders.length,
    paidOrdersCount,
    pendingOrdersCount,
    cancelledOrdersCount,
    expiredOrdersCount,
    refundedOrdersCount,
    byStatus,
    byPlanTier,
    dailyRevenue: Array.from(dailyMap.values()).sort((a, b) => a.day.localeCompare(b.day)),
  };
}

export async function commercialGetOrdersStats(
  nowMs: number = Date.now()
): Promise<OrderAggregateStats> {
  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1WorkerJson<{ ok?: boolean; stats?: OrderAggregateStats }>(
        `/api/commercial/orders/stats?nowMs=${encodeURIComponent(String(Math.floor(nowMs)))}`
      );
      if (res && res.stats) {
        return res.stats;
      }
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status !== 404) throw err;
    }
    const fallbackOrders = await commercialListAllOrders();
    return computeOrderAggregateStatsFromList(fallbackOrders, nowMs);
  }
  const db = await readLocalCommercialDb();
  return computeOrderAggregateStatsFromList(db.orders, nowMs);
}

export async function commercialListAllOrders(opts?: {
  limit?: number;
  offset?: number;
}): Promise<OrderRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const params = new URLSearchParams();
    if (opts?.limit && Number.isFinite(opts.limit)) {
      params.set('limit', String(Math.max(1, Math.min(1000, Math.floor(opts.limit)))));
    }
    if (opts?.offset && Number.isFinite(opts.offset)) {
      params.set('offset', String(Math.max(0, Math.floor(opts.offset))));
    }
    const qs = params.toString();
    const res = await callD1WorkerJson<{ orders: Record<string, unknown>[] }>(
      `/api/commercial/orders${qs ? `?${qs}` : ''}`
    );
    return (res.orders || []).map(mapD1OrderRow);
  }
  const db = await readLocalCommercialDb();
  const start = Math.max(0, Math.floor(opts?.offset ?? 0));
  if (opts?.limit && Number.isFinite(opts.limit)) {
    return db.orders.slice(start, start + Math.max(1, Math.floor(opts.limit)));
  }
  return start > 0 ? db.orders.slice(start) : [...db.orders];
}

export async function commercialListCoupons(): Promise<CouponRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ coupons: Record<string, unknown>[] }>(
      '/api/commercial/coupons'
    );
    return (res.coupons || []).map((r) => ({
      code: String(r.code),
      kind: r.kind as CouponKind,
      discountValue: Number(r.discount_value) || 0,
      grantPlanTier: (r.grant_plan_tier as Exclude<PlanTier, 'free'> | null) ?? null,
      grantDurationDays: r.grant_duration_days ? Number(r.grant_duration_days) : null,
      clubName: r.club_name ? String(r.club_name) : null,
      maxUses: Number(r.max_uses) || 1,
      usedCount: Number(r.used_count) || 0,
      active: Boolean(Number(r.active)),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      createdBy: String(r.created_by || 'admin'),
      createdAt: String(r.created_at),
    }));
  }
  const db = await readLocalCommercialDb();
  return [...db.coupons];
}

export async function commercialFindCoupon(code: string): Promise<CouponRecord | null> {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ coupon: Record<string, unknown> | null }>(
      `/api/commercial/coupons?code=${encodeURIComponent(clean)}`
    );
    const r = res.coupon;
    if (!r) return null;
    return {
      code: String(r.code),
      kind: r.kind as CouponKind,
      discountValue: Number(r.discount_value) || 0,
      grantPlanTier: (r.grant_plan_tier as Exclude<PlanTier, 'free'> | null) ?? null,
      grantDurationDays: r.grant_duration_days ? Number(r.grant_duration_days) : null,
      clubName: r.club_name ? String(r.club_name) : null,
      maxUses: Number(r.max_uses) || 1,
      usedCount: Number(r.used_count) || 0,
      active: Boolean(Number(r.active)),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      createdBy: String(r.created_by || 'admin'),
      createdAt: String(r.created_at),
    };
  }
  const db = await readLocalCommercialDb();
  return db.coupons.find((c) => c.code === clean) || null;
}

export async function commercialUpdateQuestionFeedback(params: {
  id: string;
  status: FeedbackStatus;
  resolvedBy: string;
}): Promise<boolean> {
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; updated?: boolean }>(
      '/api/commercial/question-feedback',
      {
        method: 'PATCH',
        body: JSON.stringify(params),
      }
    );
    return typeof res.updated === 'boolean' ? res.updated : true;
  }
  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const item = db.questionFeedback.find((f) => f.id === params.id);
    if (!item) return false;
    item.status = params.status;
    item.resolvedBy = params.resolvedBy;
    item.resolvedAt = new Date().toISOString();
    await writeLocalCommercialDb(db);
    return true;
  });
}

// ─── 4. COUPONS ──────────────────────────────────────────────────────────────

export async function commercialCreateCoupon(params: {
  code: string;
  kind: CouponKind;
  discountValue: number;
  grantPlanTier?: Exclude<PlanTier, 'free'> | null;
  grantDurationDays?: number | null;
  clubName?: string | null;
  maxUses?: number;
  expiresAt?: string | null;
  createdBy: string;
}): Promise<CouponRecord> {
  const code = String(params.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    throw new Error('Mã ưu đãi chỉ gồm 3–32 ký tự chữ hoa, số, gạch ngang hoặc gạch dưới.');
  }
  const record: CouponRecord = {
    code,
    kind: params.kind,
    discountValue: Math.max(0, Math.round(params.discountValue)),
    grantPlanTier: params.grantPlanTier ?? null,
    grantDurationDays: params.grantDurationDays ?? null,
    clubName: params.clubName ?? null,
    maxUses: Math.max(1, Math.round(params.maxUses ?? 1)),
    usedCount: 0,
    active: true,
    expiresAt: params.expiresAt ?? null,
    createdBy: params.createdBy,
    createdAt: new Date().toISOString(),
  };

  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson('/api/commercial/coupons', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    return record;
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const idx = db.coupons.findIndex((c) => c.code === code);
    if (idx >= 0) {
      record.usedCount = db.coupons[idx].usedCount;
      db.coupons[idx] = record;
    } else {
      db.coupons.unshift(record);
    }
    await writeLocalCommercialDb(db);
    return record;
  });
}

export async function commercialRedeemCoupon(
  code: string,
  userId?: string
): Promise<{
  ok: boolean;
  coupon?: CouponRecord;
  error?: string;
}> {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return { ok: false, error: 'Vui lòng nhập mã ưu đãi.' };

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const cleanUserId = typeof userId === 'string' ? userId.trim() : '';
      const res = await callD1WorkerJson<{
        ok: boolean;
        coupon?: Record<string, unknown>;
        error?: string;
      }>(`/api/commercial/coupons/${encodeURIComponent(cleanCode)}/redeem`, {
        method: 'POST',
        body: JSON.stringify(cleanUserId ? { userId: cleanUserId } : {}),
      });
      if (!res.ok || !res.coupon) {
        return { ok: false, error: res.error || 'Không thể áp dụng mã ưu đãi.' };
      }
      const r = res.coupon;
      return {
        ok: true,
        coupon: {
          code: String(r.code),
          kind: r.kind as CouponKind,
          discountValue: Number(r.discount_value) || 0,
          grantPlanTier: (r.grant_plan_tier as Exclude<PlanTier, 'free'> | null) ?? null,
          grantDurationDays: r.grant_duration_days ? Number(r.grant_duration_days) : null,
          clubName: r.club_name ? String(r.club_name) : null,
          maxUses: Number(r.max_uses) || 1,
          usedCount: Number(r.used_count) || 0,
          active: Boolean(Number(r.active)),
          expiresAt: r.expires_at ? String(r.expires_at) : null,
          createdBy: String(r.created_by || 'admin'),
          createdAt: String(r.created_at),
        },
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Mã ưu đãi không hợp lệ.' };
    }
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const coupon = db.coupons.find((c) => c.code === cleanCode);
    if (!coupon) return { ok: false, error: 'Mã ưu đãi không tồn tại.' };
    if (!coupon.active) return { ok: false, error: 'Mã ưu đãi đã tạm ngưng.' };
    if (coupon.expiresAt && coupon.expiresAt < new Date().toISOString()) {
      return { ok: false, error: 'Mã ưu đãi đã hết hạn.' };
    }
    if (coupon.usedCount >= coupon.maxUses) {
      return { ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' };
    }
    const cleanUserId = typeof userId === 'string' ? userId.trim() : '';
    if (cleanUserId) {
      if (!db.couponRedemptions) db.couponRedemptions = {};
      const redemptionKey = `${cleanCode}::${cleanUserId}`;
      if (db.couponRedemptions[redemptionKey]) {
        return { ok: false, error: 'Tài khoản của bạn đã sử dụng mã ưu đãi này trước đó.' };
      }
      db.couponRedemptions[redemptionKey] = new Date().toISOString();
    }
    coupon.usedCount += 1;
    await writeLocalCommercialDb(db);
    return { ok: true, coupon: { ...coupon } };
  });
}

function mapD1CouponRow(r: Record<string, unknown>): CouponRecord {
  return {
    code: String(r.code),
    kind: r.kind as CouponKind,
    discountValue: Number(r.discount_value) || 0,
    grantPlanTier: (r.grant_plan_tier as Exclude<PlanTier, 'free'> | null) ?? null,
    grantDurationDays: r.grant_duration_days ? Number(r.grant_duration_days) : null,
    clubName: r.club_name ? String(r.club_name) : null,
    maxUses: Number(r.max_uses) || 1,
    usedCount: Number(r.used_count) || 0,
    active: Boolean(Number(r.active)),
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    createdBy: String(r.created_by || 'admin'),
    createdAt: String(r.created_at),
  };
}

export async function commercialUpdateCoupon(params: {
  code: string;
  active?: boolean;
  maxUses?: number;
  expiresAt?: string | null;
}): Promise<CouponRecord | null> {
  const cleanCode = String(params.code || '').trim().toUpperCase();
  if (!cleanCode) return null;

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1WorkerJson<{ ok?: boolean; coupon?: Record<string, unknown> | null }>(
        `/api/commercial/coupons/${encodeURIComponent(cleanCode)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...(typeof params.active === 'boolean' ? { active: params.active } : {}),
            ...(typeof params.maxUses === 'number' && Number.isFinite(params.maxUses)
              ? { maxUses: Math.max(1, Math.round(params.maxUses)) }
              : {}),
            ...(params.expiresAt !== undefined ? { expiresAt: params.expiresAt } : {}),
          }),
        }
      );
      return res.coupon ? mapD1CouponRow(res.coupon) : null;
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status === 404) return null;
      throw err;
    }
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const coupon = db.coupons.find((c) => c.code === cleanCode);
    if (!coupon) return null;
    if (typeof params.active === 'boolean') {
      coupon.active = params.active;
    }
    if (typeof params.maxUses === 'number' && Number.isFinite(params.maxUses)) {
      coupon.maxUses = Math.max(1, Math.round(params.maxUses));
    }
    if (params.expiresAt !== undefined) {
      coupon.expiresAt = params.expiresAt ? String(params.expiresAt) : null;
    }
    await writeLocalCommercialDb(db);
    return { ...coupon };
  });
}

export async function commercialDeleteCoupon(code: string): Promise<
  | { ok: true; deleted: true; code: string }
  | { ok: false; reason: 'not_found' | 'in_use'; error: string }
> {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, reason: 'not_found', error: 'Không tìm thấy mã ưu đãi.' };
  }

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      await callD1WorkerJson<{ ok?: boolean; deleted?: boolean; code?: string }>(
        `/api/commercial/coupons/${encodeURIComponent(cleanCode)}`,
        { method: 'DELETE' }
      );
      return { ok: true, deleted: true, code: cleanCode };
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status === 404) {
        return { ok: false, reason: 'not_found', error: 'Không tìm thấy mã ưu đãi.' };
      }
      if (status === 409) {
        return {
          ok: false,
          reason: 'in_use',
          error: 'Mã đã có người sử dụng không thể xóa — hãy dùng nút Tạm khóa.',
        };
      }
      throw err;
    }
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const idx = db.coupons.findIndex((c) => c.code === cleanCode);
    if (idx < 0) {
      return { ok: false, reason: 'not_found' as const, error: 'Không tìm thấy mã ưu đãi.' };
    }
    if (db.coupons[idx].usedCount > 0) {
      return {
        ok: false,
        reason: 'in_use' as const,
        error: 'Mã đã có người sử dụng không thể xóa — hãy dùng nút Tạm khóa.',
      };
    }
    db.coupons.splice(idx, 1);
    await writeLocalCommercialDb(db);
    return { ok: true, deleted: true as const, code: cleanCode };
  });
}

export async function commercialReconcilePendingOrdersWorker(): Promise<{
  checked: number;
  rescued: number;
  expired: number;
}> {
  const res = await callD1WorkerJson<{
    ok?: boolean;
    checked?: number;
    rescued?: number;
    fulfilled?: number;
    expired?: number;
    cancelled?: number;
  }>('/api/commercial/orders/reconcile', { method: 'POST', body: JSON.stringify({}) });
  const rescued = Number(res.rescued ?? res.fulfilled ?? 0);
  if (rescued > 0) {
    invalidateD1UsersCache();
  }
  return {
    checked: Number(res.checked ?? 0),
    rescued,
    expired: Number(res.expired || 0) + Number(res.cancelled || 0),
  };
}

export async function commercialCancelActiveClubSubscriptions(params: {
  userId: string;
  clubName?: string | null;
}): Promise<void> {
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson('/api/commercial/subscriptions/cancel-club', {
      method: 'POST',
      body: JSON.stringify({
        userId: params.userId,
        clubName: params.clubName ?? null,
      }),
    });
    return;
  }
  await withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    let changed = false;
    const normClub = (params.clubName || '').trim().toLowerCase();
    for (const sub of db.subscriptions) {
      if (
        sub.userId === params.userId &&
        sub.planTier === 'club' &&
        sub.status === 'active' &&
        (!normClub || (sub.clubName || '').trim().toLowerCase() === normClub)
      ) {
        sub.status = 'cancelled';
        changed = true;
      }
    }
    if (changed) {
      await writeLocalCommercialDb(db);
    }
  });
}

function normalizeWorkerOrderRow(r: Record<string, unknown>): OrderRecord {
  if (typeof r.orderCode === 'string' && typeof r.userId === 'string') {
    return {
      id: String(r.id || ''),
      orderCode: String(r.orderCode),
      userId: String(r.userId),
      planTier: (r.planTier as Exclude<PlanTier, 'free'>) || 'pro',
      durationDays: Number(r.durationDays) || 30,
      amountVnd: Number(r.amountVnd) || 0,
      discountVnd: Number(r.discountVnd) || 0,
      finalAmountVnd: Number(r.finalAmountVnd) || 0,
      couponCode: r.couponCode ? String(r.couponCode) : null,
      status: (r.status as OrderStatus) || 'pending',
      paymentProvider: (r.paymentProvider as OrderProvider) || 'payos',
      providerTxId: r.providerTxId ? String(r.providerTxId) : null,
      checkoutUrl: r.checkoutUrl ? String(r.checkoutUrl) : null,
      qrCode: r.qrCode ? String(r.qrCode) : null,
      paidAt: r.paidAt ? String(r.paidAt) : null,
      createdAt: String(r.createdAt || ''),
      updatedAt: String(r.updatedAt || ''),
    };
  }
  return mapD1OrderRow(r);
}

function isAbortOrTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name || '') : '';
  return name === 'AbortError' || name === 'TimeoutError';
}

export interface CloudGatewayCheckoutResult {
  ok: boolean;
  httpStatus: number;
  instantActivated?: boolean;
  sandboxMode?: boolean;
  order?: OrderRecord;
  qrCode?: string;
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

export async function commercialCheckoutCloudGateway(params: {
  skuId: string;
  couponCode?: string;
  acknowledgePlanSwitch?: boolean;
  confirmPlanSwitch?: boolean;
  bearerToken?: string;
}): Promise<CloudGatewayCheckoutResult> {
  const cloudUrl = getD1EndpointUrl();
  if (!cloudUrl) {
    return {
      ok: false,
      httpStatus: 503,
      retryable: true,
      error: 'Máy chủ thanh toán WordNest Cloud chưa sẵn sàng. Vui lòng thử lại sau.',
    };
  }
  const token = (params.bearerToken || getRequestBearerToken() || '').trim();
  if (!token) {
    return {
      ok: false,
      httpStatus: 401,
      error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.',
    };
  }

  let res: Response;
  try {
    res = await fetch(`${cloudUrl}/public/billing/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        skuId: String(params.skuId || '').trim(),
        ...(params.couponCode ? { couponCode: String(params.couponCode).trim() } : {}),
        ...(params.acknowledgePlanSwitch === true ? { acknowledgePlanSwitch: true } : {}),
        ...(params.confirmPlanSwitch === true ? { confirmPlanSwitch: true } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
  } catch (err) {
    const isTimeout = isAbortOrTimeoutError(err);
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : 503,
      retryable: true,
      error: isTimeout
        ? 'Kết nối tới máy chủ thanh toán WordNest Cloud quá thời gian chờ. Vui lòng thử lại sau vài giây.'
        : 'Không thể kết nối máy chủ thanh toán WordNest Cloud. Vui lòng kiểm tra kết nối Internet và thử lại.',
    };
  }

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const retryAfterHeader = Number(res.headers.get('Retry-After') || 0);
  const retryAfterSec =
    Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : undefined;

  if (res.status === 401) {
    invalidateCloudMeCache(token);
    return {
      ok: false,
      httpStatus: 401,
      error:
        typeof body.error === 'string'
          ? body.error
          : 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  if (
    res.status === 409 &&
    (body.code === 'PLAN_SWITCH_ACK_REQUIRED' ||
      body.code === 'PLAN_SWITCH_CONFIRMATION_REQUIRED' ||
      body.requiresConfirmation === true ||
      body.requiresAcknowledgement === true)
  ) {
    return {
      ok: false,
      httpStatus: 409,
      code:
        typeof body.code === 'string' && body.code
          ? body.code
          : 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      requiresAcknowledgement: true,
      requiresConfirmation: true,
      isDowngrade: body.isDowngrade === true,
      currentPlanTier:
        typeof body.currentPlanTier === 'string' ? body.currentPlanTier : 'self_study',
      targetPlanTier: typeof body.targetPlanTier === 'string' ? body.targetPlanTier : 'pro',
      remainingDays:
        typeof body.remainingDays === 'number' && Number.isFinite(body.remainingDays)
          ? body.remainingDays
          : 0,
      error:
        typeof body.error === 'string'
          ? body.error
          : 'Vui lòng xác nhận trước khi chuyển đổi gói học.',
    };
  }

  if (!res.ok || body.ok !== true) {
    const isRetryable =
      body.retryable === true || res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
    return {
      ok: false,
      httpStatus: res.status || 502,
      ...(typeof body.code === 'string' ? { code: body.code } : {}),
      ...(isRetryable ? { retryable: true } : {}),
      ...(typeof body.pendingOrderCode === 'string'
        ? { pendingOrderCode: body.pendingOrderCode }
        : {}),
      ...(retryAfterSec ? { retryAfterSec } : {}),
      error:
        typeof body.error === 'string'
          ? body.error
          : 'Không thể khởi tạo đơn thanh toán từ WordNest Cloud lúc này.',
    };
  }

  const orderObj =
    body.order && typeof body.order === 'object' && !Array.isArray(body.order)
      ? normalizeWorkerOrderRow(body.order as Record<string, unknown>)
      : undefined;

  if (!orderObj) {
    return {
      ok: false,
      httpStatus: 502,
      retryable: true,
      error: 'Phản hồi đơn thanh toán từ máy chủ không hợp lệ.',
    };
  }

  const instantActivated = body.instantActivated === true && orderObj.status === 'paid';
  // ONLY invalidate cloudMe & D1 user caches when Worker explicitly confirmed instant activation (`paid`),
  // NEVER when returning a pending VietQR code or checkoutUrl.
  if (instantActivated) {
    invalidateCloudMeCache(token);
    invalidateD1UsersCache();
  }

  const rawBank =
    body.bankInfo && typeof body.bankInfo === 'object' && !Array.isArray(body.bankInfo)
      ? (body.bankInfo as Record<string, unknown>)
      : null;

  return {
    ok: true,
    httpStatus: 200,
    instantActivated,
    sandboxMode: false,
    order: orderObj,
    ...(typeof body.qrCode === 'string' && body.qrCode ? { qrCode: body.qrCode } : {}),
    ...(body.checkoutUrl !== undefined
      ? { checkoutUrl: typeof body.checkoutUrl === 'string' ? body.checkoutUrl : null }
      : {}),
    ...(typeof body.transferContent === 'string' ? { transferContent: body.transferContent } : {}),
    ...(rawBank
      ? {
          bankInfo: {
            bankName: String(rawBank.bankName || 'VietQR PayOS'),
            accountNumber: String(rawBank.accountNumber || ''),
            accountName: String(rawBank.accountName || 'WORDNEST'),
          },
        }
      : {}),
    ...(typeof body.expiresAt === 'string' ? { expiresAt: body.expiresAt } : {}),
    ...(body.user && typeof body.user === 'object' ? { user: body.user as PublicAuthUser } : {}),
  };
}

export interface CloudGatewayPollOrderResult {
  ok: boolean;
  httpStatus: number;
  order?: OrderRecord | null;
  paid?: boolean;
  user?: PublicAuthUser;
  warning?: string;
  retryable?: boolean;
  retryAfterSec?: number;
  error?: string;
}

export async function commercialPollOrderCloudGateway(params: {
  orderCode: string;
  bearerToken?: string;
}): Promise<CloudGatewayPollOrderResult> {
  const code = String(params.orderCode || '').trim();
  if (!code) {
    return { ok: false, httpStatus: 400, error: 'Mã đơn hàng không hợp lệ.' };
  }
  const cloudUrl = getD1EndpointUrl();
  if (!cloudUrl) {
    return {
      ok: false,
      httpStatus: 503,
      retryable: true,
      error: 'Máy chủ WordNest Cloud chưa sẵn sàng.',
    };
  }
  const token = (params.bearerToken || getRequestBearerToken() || '').trim();
  if (!token) {
    return {
      ok: false,
      httpStatus: 401,
      error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.',
    };
  }

  let res: Response;
  try {
    res = await fetch(`${cloudUrl}/public/billing/orders/${encodeURIComponent(code)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });
  } catch (err) {
    const isTimeout = isAbortOrTimeoutError(err);
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : 503,
      retryable: true,
      error: 'Tạm thời không kết nối được máy chủ WordNest Cloud để kiểm tra đơn hàng.',
    };
  }

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const retryAfterHeader = Number(res.headers.get('Retry-After') || 0);
  const retryAfterSec =
    Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : undefined;

  if (res.status === 401) {
    invalidateCloudMeCache(token);
    return {
      ok: false,
      httpStatus: 401,
      error:
        typeof body.error === 'string'
          ? body.error
          : 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  if (res.status === 429) {
    return {
      ok: false,
      httpStatus: 429,
      retryable: true,
      retryAfterSec: retryAfterSec || 15,
      error:
        typeof body.error === 'string'
          ? body.error
          : 'Bạn kiểm tra trạng thái đơn quá nhanh. Vui lòng thử lại sau giây lát.',
    };
  }

  if (!res.ok) {
    const isRetryable = res.status >= 500;
    return {
      ok: false,
      httpStatus: res.status >= 500 ? 503 : res.status,
      ...(isRetryable ? { retryable: true } : {}),
      error:
        typeof body.error === 'string' ? body.error : 'Lỗi kiểm tra trạng thái đơn hàng từ Cloud.',
    };
  }

  if (!body.order || typeof body.order !== 'object' || Array.isArray(body.order)) {
    return {
      ok: false,
      httpStatus: 404,
      order: null,
      paid: false,
      error: 'Không tìm thấy đơn hàng.',
    };
  }

  const mappedOrder = normalizeWorkerOrderRow(body.order as Record<string, unknown>);
  // Trust ONLY Worker-confirmed paid status matching order.status === 'paid'
  const confirmedPaid = body.paid === true && mappedOrder.status === 'paid';
  if (confirmedPaid) {
    invalidateCloudMeCache(token);
    invalidateD1UsersCache();
  }

  return {
    ok: true,
    httpStatus: 200,
    order: mappedOrder,
    paid: confirmedPaid,
    ...(body.user && typeof body.user === 'object' ? { user: body.user as PublicAuthUser } : {}),
    ...(typeof body.warning === 'string' && body.warning ? { warning: body.warning } : {}),
  };
}

export async function commercialRedeemClubCodeCloudGateway(
  code: string,
  bearerToken?: string,
  options?: { confirmPlanSwitch?: boolean }
): Promise<{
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
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, httpStatus: 400, error: 'Vui lòng nhập mã kích hoạt Lớp / CLB.' };
  }
  const cloudUrl = getD1EndpointUrl();
  if (!cloudUrl) {
    return {
      ok: false,
      httpStatus: 503,
      retryable: true,
      error: 'Máy chủ WordNest Cloud chưa sẵn sàng. Vui lòng thử lại sau.',
    };
  }
  const token = (bearerToken || getRequestBearerToken() || '').trim();
  if (!token) {
    return {
      ok: false,
      httpStatus: 401,
      error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.',
    };
  }

  let res: Response;
  try {
    res = await fetch(`${cloudUrl}/public/billing/redeem-club`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: cleanCode,
        ...(options?.confirmPlanSwitch === true
          ? { confirmPlanSwitch: true, acknowledgePlanSwitch: true }
          : {}),
      }),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });
  } catch (err) {
    const isTimeout = isAbortOrTimeoutError(err);
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : 503,
      retryable: true,
      error: 'Không thể kết nối máy chủ WordNest Cloud để kích hoạt mã CLB. Vui lòng kiểm tra Internet.',
    };
  }

  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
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
    error?: string;
  };
  const retryAfterHeader = Number(res.headers.get('Retry-After') || 0);
  const retryAfterSec =
    Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : undefined;

  if (res.status === 401) {
    invalidateCloudMeCache(token);
    return {
      ok: false,
      httpStatus: 401,
      error: body.error || 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  if (
    res.status === 409 &&
    (body.code === 'PLAN_SWITCH_ACK_REQUIRED' ||
      body.code === 'PLAN_SWITCH_CONFIRMATION_REQUIRED' ||
      body.requiresConfirmation === true ||
      body.requiresAcknowledgement === true)
  ) {
    return {
      ok: false,
      httpStatus: 409,
      code: body.code || 'PLAN_SWITCH_CONFIRMATION_REQUIRED',
      requiresAcknowledgement: true,
      requiresConfirmation: true,
      isDowngrade: body.isDowngrade === true,
      currentPlanTier: body.currentPlanTier,
      targetPlanTier: body.targetPlanTier,
      remainingDays:
        typeof body.remainingDays === 'number' && Number.isFinite(body.remainingDays)
          ? body.remainingDays
          : 0,
      error: body.error || 'Vui lòng xác nhận trước khi chuyển đổi gói học.',
    };
  }

  if (!res.ok || !body.ok) {
    const isRetryable = res.status === 429 || res.status >= 500;
    return {
      ok: false,
      httpStatus: res.status || 400,
      ...(isRetryable ? { retryable: true } : {}),
      ...(retryAfterSec ? { retryAfterSec } : {}),
      error: body.error || 'Không thể kích hoạt mã CLB lúc này.',
    };
  }

  invalidateCloudMeCache(token);
  invalidateD1UsersCache();
  return {
    ok: true,
    httpStatus: 200,
    planTier: body.planTier,
    clubName: body.clubName ?? null,
    expiresAt: body.expiresAt,
    user: body.user,
  };
}

// ─── 5. QUOTA COUNTERS ───────────────────────────────────────────────────────

function quotaKey(userId: string, periodKey: string, metric: QuotaMetric): string {
  return `${userId}::${periodKey}::${metric}`;
}

export async function commercialGetQuotaCount(params: {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
}): Promise<number> {
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? `/public/commercial/quota?periodKey=${encodeURIComponent(params.periodKey)}&metric=${encodeURIComponent(params.metric)}`
      : `/api/commercial/quota?userId=${encodeURIComponent(params.userId)}&periodKey=${encodeURIComponent(params.periodKey)}&metric=${encodeURIComponent(params.metric)}`;
    const res = await callD1WorkerJson<{ usedCount?: number }>(endpoint);
    return Number(res.usedCount || 0);
  }
  const db = await readLocalCommercialDb();
  const entry = db.quotaCounters[quotaKey(params.userId, params.periodKey, params.metric)];
  return entry ? entry.usedCount : 0;
}

export async function commercialIncrementQuota(params: {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  delta?: number;
}): Promise<number> {
  const delta = Math.max(1, Math.round(params.delta ?? 1));
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode() ? '/public/commercial/quota' : '/api/commercial/quota';
    const body = isCloudGatewayMode()
      ? { periodKey: params.periodKey, metric: params.metric, delta }
      : { ...params, delta };
    const res = await callD1WorkerJson<{ usedCount?: number }>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return Number(res.usedCount || delta);
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const key = quotaKey(params.userId, params.periodKey, params.metric);
    const prev = db.quotaCounters[key]?.usedCount || 0;
    const next = prev + delta;
    db.quotaCounters[key] = {
      userId: params.userId,
      periodKey: params.periodKey,
      metric: params.metric,
      usedCount: next,
      updatedAt: new Date().toISOString(),
    };
    await writeLocalCommercialDb(db);
    return next;
  });
}

/**
 * Atomically increments a quota counter ONLY IF `usedCount + delta <= maxLimit`.
 * Prevents TOCTOU race conditions when concurrent requests hit the final remaining turn.
 */
export async function commercialConsumeQuotaIfBelowLimit(params: {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  maxLimit: number;
  delta?: number;
  turnId?: string | null;
  maxClausesPerTurn?: number;
}): Promise<{ consumed: boolean; usedCount: number; deduplicated?: boolean }> {
  const delta = Math.max(1, Math.round(params.delta ?? 1));
  const maxLimit = Math.max(0, Math.floor(params.maxLimit));

  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode() ? '/public/commercial/quota' : '/api/commercial/quota';
    const body = isCloudGatewayMode()
      ? {
          periodKey: params.periodKey,
          metric: params.metric,
          delta,
          maxLimit,
          ...(params.turnId ? { turnId: params.turnId } : {}),
          ...(params.maxClausesPerTurn ? { maxClausesPerTurn: params.maxClausesPerTurn } : {}),
        }
      : {
          userId: params.userId,
          periodKey: params.periodKey,
          metric: params.metric,
          delta,
          maxLimit,
          ...(params.turnId ? { turnId: params.turnId } : {}),
          ...(params.maxClausesPerTurn ? { maxClausesPerTurn: params.maxClausesPerTurn } : {}),
        };
    const res = await callD1WorkerJson<{
      consumed?: boolean;
      allowed?: boolean;
      usedCount?: number;
      used?: number;
      deduplicated?: boolean;
    }>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return {
      consumed: Boolean(res.consumed ?? res.allowed),
      usedCount: Number(res.usedCount ?? res.used ?? 0),
      ...(res.deduplicated ? { deduplicated: true } : {}),
    };
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const key = quotaKey(params.userId, params.periodKey, params.metric);
    const prev = db.quotaCounters[key]?.usedCount || 0;
    if (prev + delta > maxLimit) {
      return { consumed: false, usedCount: prev };
    }
    const next = prev + delta;
    db.quotaCounters[key] = {
      userId: params.userId,
      periodKey: params.periodKey,
      metric: params.metric,
      usedCount: next,
      updatedAt: new Date().toISOString(),
    };
    await writeLocalCommercialDb(db);
    return { consumed: true, usedCount: next };
  });
}

export async function commercialRefundQuota(params: {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  delta?: number;
  refundId: string;
}): Promise<{ refunded: boolean; duplicate?: boolean; usedCount: number }> {
  const delta = Math.max(1, Math.round(params.delta ?? 1));
  if (getStorageMode() === 'cloudflare_d1' && !isCloudGatewayMode()) {
    const res = await callD1WorkerJson<{
      ok?: boolean;
      refunded?: boolean;
      duplicate?: boolean;
      usedCount?: number;
    }>('/api/commercial/quota/refund', {
      method: 'POST',
      body: JSON.stringify({
        userId: params.userId,
        periodKey: params.periodKey,
        metric: params.metric,
        delta,
        refundId: params.refundId,
      }),
    });
    return {
      refunded: Boolean(res.refunded),
      ...(res.duplicate ? { duplicate: true } : {}),
      usedCount: Number(res.usedCount ?? 0),
    };
  }

  if (getStorageMode() !== 'cloudflare_d1') {
    return withCommercialLock(async () => {
      const db = await readLocalCommercialDb();
      const refundId = String(params.refundId || '').trim();
      const key = quotaKey(params.userId, params.periodKey, params.metric);
      const existing = db.quotaCounters[key];
      const prev = existing?.usedCount || 0;
      const refundMap = db.quotaRefundIds || {};
      if (refundId && refundMap[refundId]) {
        return { refunded: false, duplicate: true, usedCount: prev };
      }
      if (!existing || prev <= 0) {
        return { refunded: false, usedCount: 0 };
      }
      const next = Math.max(0, prev - delta);
      db.quotaCounters[key] = {
        userId: params.userId,
        periodKey: params.periodKey,
        metric: params.metric,
        usedCount: next,
        updatedAt: new Date().toISOString(),
      };
      if (refundId) {
        refundMap[refundId] = new Date().toISOString();
        const keys = Object.keys(refundMap);
        if (keys.length > 2000) {
          for (const oldKey of keys.slice(0, keys.length - 1500)) {
            delete refundMap[oldKey];
          }
        }
        db.quotaRefundIds = refundMap;
      }
      await writeLocalCommercialDb(db);
      return { refunded: true, usedCount: next };
    });
  }

  return { refunded: false, usedCount: 0 };
}

export async function commercialListUserQuotas(userId: string): Promise<QuotaCounterRecord[]> {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) return [];

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; quotas?: Record<string, unknown>[] }>(
      `/api/commercial/quota/user/${encodeURIComponent(cleanUserId)}`
    );
    return (res.quotas || []).map((r) => ({
      userId: String(r.user_id || cleanUserId),
      periodKey: String(r.period_key || ''),
      metric: (String(r.metric || 'tutor_turns') as QuotaMetric),
      usedCount: Number(r.used_count || 0),
      updatedAt: String(r.updated_at || ''),
    }));
  }

  const db = await readLocalCommercialDb();
  return Object.values(db.quotaCounters)
    .filter((entry) => entry.userId === cleanUserId)
    .sort(
      (a, b) =>
        b.periodKey.localeCompare(a.periodKey) || a.metric.localeCompare(b.metric)
    );
}

export type QuotaResetScope = 'today' | 'month' | 'all';

export async function commercialResetUserQuotas(params: {
  userId: string;
  scope: QuotaResetScope;
  dayKey?: string;
  monthKey?: string;
}): Promise<{ deletedCount: number }> {
  const cleanUserId = String(params.userId || '').trim();
  if (!cleanUserId) return { deletedCount: 0 };

  const keys = getQuotaPeriodKeysCore(new Date());
  const dayKey = params.dayKey || keys.dayKey;
  const monthKey = params.monthKey || keys.monthKey;

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; deletedCount?: number }>(
      '/api/commercial/quota/reset',
      {
        method: 'POST',
        body: JSON.stringify({
          userId: cleanUserId,
          scope: params.scope,
          dayKey,
          monthKey,
        }),
      }
    );
    return { deletedCount: Number(res.deletedCount ?? 0) };
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    let deletedCount = 0;
    for (const [k, entry] of Object.entries(db.quotaCounters)) {
      if (entry.userId !== cleanUserId) continue;
      let match = false;
      if (params.scope === 'all') {
        match = true;
      } else if (params.scope === 'today') {
        match =
          entry.periodKey === dayKey ||
          entry.periodKey === `util:${dayKey}` ||
          entry.periodKey === `ytai:${dayKey}`;
      } else if (params.scope === 'month') {
        match =
          entry.periodKey === monthKey ||
          entry.periodKey.startsWith(`${monthKey}-`) ||
          entry.periodKey.startsWith(`util:${monthKey}-`) ||
          entry.periodKey.startsWith(`ytai:${monthKey}-`);
      }
      if (match) {
        delete db.quotaCounters[k];
        deletedCount += 1;
      }
    }
    if (deletedCount > 0) {
      await writeLocalCommercialDb(db);
    }
    return { deletedCount };
  });
}

// ─── 6. QUESTION FEEDBACK ────────────────────────────────────────────────────

export async function commercialCreateQuestionFeedback(params: {
  userId?: string | null;
  username?: string;
  examId: string;
  examTitle?: string | null;
  questionId?: string | null;
  questionNumber?: number;
  reason: FeedbackReason;
  note?: string;
}): Promise<QuestionFeedbackRecord> {
  const record: QuestionFeedbackRecord = {
    id: `qfb_${crypto.randomBytes(6).toString('hex')}`,
    userId: params.userId ?? null,
    username: String(params.username || 'anonymous').trim().slice(0, 60),
    examId: String(params.examId).trim().slice(0, 120),
    examTitle: params.examTitle ? String(params.examTitle).trim().slice(0, 200) : null,
    questionId: params.questionId ? String(params.questionId).trim().slice(0, 80) : null,
    questionNumber: Math.max(0, Math.round(params.questionNumber || 0)),
    reason: params.reason,
    note: String(params.note || '').trim().slice(0, 600),
    status: 'open',
    resolvedBy: null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
  };

  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode()) {
      const res = await callD1WorkerJson<{
        ok?: boolean;
        id?: string;
        userId?: string;
        username?: string;
      }>('/public/feedback', {
        method: 'POST',
        body: JSON.stringify({
          id: record.id,
          examId: record.examId,
          examTitle: record.examTitle,
          questionId: record.questionId,
          questionNumber: record.questionNumber,
          reason: record.reason,
          note: record.note,
          createdAt: record.createdAt,
        }),
      });
      return {
        ...record,
        id: res.id || record.id,
        userId: res.userId ?? record.userId,
        username: res.username || record.username,
      };
    }
    await callD1WorkerJson('/api/commercial/question-feedback', {
      method: 'POST',
      body: JSON.stringify(record),
    });
    return record;
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    db.questionFeedback.unshift(record);
    await writeLocalCommercialDb(db);
    return record;
  });
}

export async function commercialListQuestionFeedback(
  status?: FeedbackStatus
): Promise<QuestionFeedbackRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await callD1WorkerJson<{ items: Record<string, unknown>[] }>(
      `/api/commercial/question-feedback${query}`
    );
    return (res.items || []).map((r) => ({
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      username: String(r.username || 'anonymous'),
      examId: String(r.exam_id),
      examTitle: r.exam_title ? String(r.exam_title) : null,
      questionId: r.question_id ? String(r.question_id) : null,
      questionNumber: Number(r.question_number) || 0,
      reason: (r.reason as FeedbackReason) || 'other',
      note: String(r.note || ''),
      status: (r.status as FeedbackStatus) || 'open',
      resolvedBy: r.resolved_by ? String(r.resolved_by) : null,
      resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
      createdAt: String(r.created_at),
    }));
  }
  const db = await readLocalCommercialDb();
  return status ? db.questionFeedback.filter((f) => f.status === status) : db.questionFeedback;
}

// ─── 7. WAITLIST ─────────────────────────────────────────────────────────────

export async function commercialAddWaitlistEntry(params: {
  email: string;
  fullName?: string;
  targetTrack?: string;
  source?: string;
  note?: string;
}): Promise<{ entry: WaitlistRecord; alreadyRegistered: boolean }> {
  const email = normalizeEmail(params.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Địa chỉ email chưa đúng định dạng.');
  }
  const now = new Date().toISOString();
  const cleanNote = String(params.note || '').trim().slice(0, 600);
  const entry: WaitlistRecord = {
    id: `wl_${crypto.randomBytes(6).toString('hex')}`,
    email,
    fullName: String(params.fullName || '').trim().slice(0, 80),
    targetTrack: String(params.targetTrack || 'toeic_600').trim().slice(0, 40),
    source: String(params.source || 'landing').trim().slice(0, 40),
    ...(cleanNote ? { note: cleanNote } : {}),
    createdAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode()) {
      const cloudUrl = getCloudGatewayUrl();
      if (!cloudUrl) {
        throw new Error('Chưa cấu hình máy chủ WordNest Cloud.');
      }
      const res = await fetch(`${cloudUrl}/public/waitlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(12_000),
        cache: 'no-store',
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        alreadyRegistered?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(typeof body.error === 'string' ? body.error : `Cloud waitlist HTTP ${res.status}`);
      }
      return {
        entry: { ...entry, id: body.id || entry.id },
        alreadyRegistered: Boolean(body.alreadyRegistered),
      };
    }
    const res = await callD1WorkerJson<{
      ok?: boolean;
      id?: string;
      alreadyRegistered?: boolean;
    }>('/api/commercial/waitlist', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
    return {
      entry: { ...entry, id: res.id || entry.id },
      alreadyRegistered: Boolean(res.alreadyRegistered),
    };
  }

  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const existing = db.waitlist.find((w) => w.email === email);
    if (existing) {
      if (entry.fullName) existing.fullName = entry.fullName;
      existing.targetTrack = entry.targetTrack;
      if (entry.note) existing.note = entry.note;
      await writeLocalCommercialDb(db);
      return { entry: { ...existing }, alreadyRegistered: true };
    }
    db.waitlist.unshift(entry);
    await writeLocalCommercialDb(db);
    return { entry, alreadyRegistered: false };
  });
}

export async function commercialListWaitlist(): Promise<WaitlistRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ items: Record<string, unknown>[] }>('/api/commercial/waitlist');
    return (res.items || []).map((r) => ({
      id: String(r.id),
      email: String(r.email),
      fullName: String(r.full_name || ''),
      targetTrack: String(r.target_track || 'toeic_600'),
      source: String(r.source || 'landing'),
      ...(r.note ? { note: String(r.note) } : {}),
      createdAt: String(r.created_at),
    }));
  }
  const db = await readLocalCommercialDb();
  return db.waitlist;
}

export async function commercialDeleteWaitlistEntry(id: string): Promise<{ deleted: boolean }> {
  const cleanId = String(id || '').trim();
  if (!cleanId) return { deleted: false };
  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{ ok?: boolean; deleted?: boolean }>(
      `/api/commercial/waitlist/${encodeURIComponent(cleanId)}`,
      { method: 'DELETE' }
    );
    return { deleted: Boolean(res.deleted) };
  }
  return withCommercialLock(async () => {
    const db = await readLocalCommercialDb();
    const before = db.waitlist.length;
    db.waitlist = db.waitlist.filter((w) => w.id !== cleanId);
    if (db.waitlist.length === before) return { deleted: false };
    await writeLocalCommercialDb(db);
    return { deleted: true };
  });
}

// ─── 8. SCHEMA & TABLE HEALTH SUMMARY ────────────────────────────────────────

export async function commercialGetSchemaSummary(sampleUserId?: string): Promise<{
  storageMode: StorageBackendMode;
  schemaVersion: string;
  tables: Record<(typeof COMMERCIAL_TABLE_NAMES)[number], number>;
}> {
  const mode = getStorageMode();
  if (mode === 'cloudflare_d1') {
    const res = await callD1WorkerJson<{
      schemaVersion: string;
      tables: Record<(typeof COMMERCIAL_TABLE_NAMES)[number], number>;
    }>('/api/commercial/health');
    return {
      storageMode: mode,
      schemaVersion: res.schemaVersion || 'v3.0-commercial',
      tables: res.tables,
    };
  }

  const db = await readLocalCommercialDb();
  const sampleDevices = sampleUserId ? await dbListUserDevices(sampleUserId) : [];
  return {
    storageMode: mode,
    schemaVersion: 'v3.0-commercial',
    tables: {
      email_otps: db.emailOtps.length,
      user_devices: sampleDevices.length,
      subscriptions: db.subscriptions.length,
      orders: db.orders.length,
      coupons: db.coupons.length,
      quota_counters: Object.keys(db.quotaCounters).length,
      question_feedback: db.questionFeedback.length,
      waitlist: db.waitlist.length,
    },
  };
}
