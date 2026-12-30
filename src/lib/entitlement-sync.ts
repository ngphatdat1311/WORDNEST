import type { PublicAuthUser } from './auth/auth-types.ts';
import { resolveEffectivePlanTier, type EffectivePlanTier } from './plan-entitlements.ts';

export const ENTITLEMENT_BROADCAST_CHANNEL = 'wordnest-entitlement-v1';
export const ENTITLEMENT_DOM_EVENT = 'wordnest:entitlement-updated';

export type EntitlementSyncReason = 'paid' | 'coupon_100' | 'club_redeem' | 'sandbox';

/**
 * Strictly non-sensitive signal broadcast across same-origin tabs/windows.
 * NEVER carries JWT, session tokens, email, user objects, or secrets.
 */
export interface EntitlementRefetchBroadcastMessage {
  type: 'refetch_entitlement';
  reason: EntitlementSyncReason;
  senderId: string;
  ts: number;
}

export interface AuthMeEntitlementSnapshot {
  authenticated: boolean;
  user: PublicAuthUser | null;
  effectivePlanTier?: EffectivePlanTier;
}

function generateSenderId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `tab_${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

const LOCAL_TAB_SENDER_ID = generateSenderId();

export function getLocalEntitlementSenderId(): string {
  return LOCAL_TAB_SENDER_ID;
}

export function buildEntitlementBroadcastMessage(
  reason: EntitlementSyncReason,
  senderId: string = LOCAL_TAB_SENDER_ID,
  nowMs: number = Date.now()
): EntitlementRefetchBroadcastMessage {
  return {
    type: 'refetch_entitlement',
    reason,
    senderId,
    ts: Number.isFinite(nowMs) ? nowMs : Date.now(),
  };
}

/**
 * Broadcasts a refetch-only entitlement signal to sibling tabs via `BroadcastChannel('wordnest-entitlement-v1')`.
 * Safely no-ops if `BroadcastChannel` is unsupported or blocked.
 */
export function broadcastEntitlementRefetch(
  reason: EntitlementSyncReason,
  opts?: {
    senderId?: string;
    BroadcastChannelCtor?: typeof BroadcastChannel | null;
  }
): boolean {
  const Ctor =
    opts && 'BroadcastChannelCtor' in opts
      ? opts.BroadcastChannelCtor
      : typeof BroadcastChannel !== 'undefined'
        ? BroadcastChannel
        : null;
  if (!Ctor) return false;
  try {
    const channel = new Ctor(ENTITLEMENT_BROADCAST_CHANNEL);
    const payload = buildEntitlementBroadcastMessage(reason, opts?.senderId ?? LOCAL_TAB_SENDER_ID);
    channel.postMessage(payload);
    channel.close();
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribes to sibling-tab entitlement refetch signals on `BroadcastChannel('wordnest-entitlement-v1')`.
 * Ignores self-originated messages (matching `senderId`) to prevent broadcast/refetch loops.
 */
export function subscribeEntitlementBroadcast(
  onRefetch: (msg: EntitlementRefetchBroadcastMessage) => void,
  opts?: {
    localSenderId?: string;
    BroadcastChannelCtor?: typeof BroadcastChannel | null;
  }
): () => void {
  const Ctor =
    opts && 'BroadcastChannelCtor' in opts
      ? opts.BroadcastChannelCtor
      : typeof BroadcastChannel !== 'undefined'
        ? BroadcastChannel
        : null;
  if (!Ctor) return () => {};

  const localId = opts?.localSenderId ?? LOCAL_TAB_SENDER_ID;
  let channel: BroadcastChannel | null = null;
  try {
    channel = new Ctor(ENTITLEMENT_BROADCAST_CHANNEL);
    channel.onmessage = (ev: MessageEvent) => {
      const data = ev?.data as Partial<EntitlementRefetchBroadcastMessage> | null;
      if (
        !data ||
        typeof data !== 'object' ||
        data.type !== 'refetch_entitlement' ||
        typeof data.senderId !== 'string' ||
        !data.senderId ||
        data.senderId === localId
      ) {
        return;
      }
      onRefetch({
        type: 'refetch_entitlement',
        reason:
          data.reason === 'paid' ||
          data.reason === 'coupon_100' ||
          data.reason === 'club_redeem' ||
          data.reason === 'sandbox'
            ? data.reason
            : 'paid',
        senderId: data.senderId,
        ts: typeof data.ts === 'number' && Number.isFinite(data.ts) ? data.ts : Date.now(),
      });
    };
  } catch {
    channel = null;
  }

  return () => {
    try {
      channel?.close();
    } catch {
      // Ignore cleanup errors
    }
    channel = null;
  };
}

const ALLOWED_PLAN_TIERS = new Set(['free', 'self_study', 'pro', 'club']);
const ALLOWED_USER_ROLES = new Set(['admin', 'learner', 'teacher', 'club_leader']);
const ISO_DATE_STRICT_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

function parseStrictIsoTimestampMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !ISO_DATE_STRICT_RE.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * FR-MED-1: Strictly validates a server-returned user object before applying entitlement.
 * - Enforces allowlists for `planTier` and `role`.
 * - Rejects disabled users (`disabled === true`) and non-boolean `disabled`.
 * - Requires `planExpiresAt` to be `null`/`undefined` or a valid ISO-8601 date string.
 * - When `requireUnexpiredPaid` is true (paid fallback after Worker confirmation), rejects expired paid plans.
 * - NEVER silently coerces invalid objects into `'free'` to hide validation errors.
 */
export function isValidVerifiedUserEntitlement(
  raw: unknown,
  opts?: { requireUnexpiredPaid?: boolean; nowMs?: number }
): raw is PublicAuthUser {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const u = raw as Record<string, unknown>;
  if (typeof u.id !== 'string' || u.id.trim().length === 0) return false;
  if (typeof u.username !== 'string' || u.username.trim().length === 0) return false;
  if (typeof u.role !== 'string' || !ALLOWED_USER_ROLES.has(u.role)) return false;
  if (typeof u.planTier !== 'string' || !ALLOWED_PLAN_TIERS.has(u.planTier)) return false;
  if (u.disabled !== undefined && typeof u.disabled !== 'boolean') return false;
  if (u.disabled === true) return false;

  if (u.planExpiresAt !== null && u.planExpiresAt !== undefined) {
    const expMs = parseStrictIsoTimestampMs(u.planExpiresAt);
    if (expMs === null) return false;
    if (opts?.requireUnexpiredPaid && u.planTier !== 'free' && u.role !== 'admin') {
      const nowMs =
        typeof opts.nowMs === 'number' && Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
      if (expMs <= nowMs) return false;
    }
  }

  return true;
}

/**
 * FR-MED-2: Fail-safe freshness guard preventing an older or timestamp-invalid `/api/auth/me`
 * response from overwriting a newer verified Worker user entitlement.
 */
export function shouldApplyIncomingEntitlement(
  currentUser: PublicAuthUser | null | undefined,
  incomingUser: PublicAuthUser
): boolean {
  if (!currentUser) return true;
  if (currentUser.id !== incomingUser.id) return true;

  const currentMs = parseStrictIsoTimestampMs(currentUser.updatedAt);
  const incomingMs = parseStrictIsoTimestampMs(incomingUser.updatedAt);

  if (currentMs !== null) {
    // Fail-safe: NEVER treat missing/invalid incoming timestamp as newer than a valid verified timestamp
    if (incomingMs === null) return false;
    return incomingMs >= currentMs;
  }

  return true;
}

export function buildVerifiedEntitlementSnapshot(
  user: PublicAuthUser,
  nowMs?: number
): AuthMeEntitlementSnapshot {
  return {
    authenticated: true,
    user,
    effectivePlanTier: resolveEffectivePlanTier(user, nowMs),
  };
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (ms <= 0) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    const onAbort = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Bounded retry fetch for `GET /api/auth/me` after a confirmed payment/redemption.
 * Retries only on transient network/5xx/429 failures; stops immediately on 401/403 or abort.
 */
export async function fetchAuthMeWithRetry(opts?: {
  fetchImpl?: typeof fetch;
  maxAttempts?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  attempts: number;
  data?: AuthMeEntitlementSnapshot;
  status?: number;
  aborted?: boolean;
}> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  const maxAttempts = Math.max(1, Math.min(5, Math.floor(opts?.maxAttempts ?? 3)));
  const baseDelayMs = Math.max(0, Math.floor(opts?.baseDelayMs ?? 800));
  const signal = opts?.signal;

  let lastStatus: number | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      return { ok: false, attempts: attempt - 1, aborted: true };
    }
    try {
      const res = await fetchFn('/api/auth/me', {
        cache: 'no-store',
        ...(signal ? { signal } : {}),
      });
      lastStatus = res.status;

      if (res.status === 401 || res.status === 403) {
        return { ok: false, attempts: attempt, status: res.status };
      }

      if (res.ok) {
        const body = (await res.json().catch(() => null)) as AuthMeEntitlementSnapshot | null;
        if (body && body.authenticated && isValidVerifiedUserEntitlement(body.user)) {
          return {
            ok: true,
            attempts: attempt,
            status: res.status,
            data: {
              authenticated: true,
              user: body.user,
              effectivePlanTier: body.effectivePlanTier || resolveEffectivePlanTier(body.user),
            },
          };
        }
      }

      const retryableStatus = res.status === 429 || res.status >= 500;
      if (!retryableStatus) {
        return { ok: false, attempts: attempt, status: res.status };
      }
    } catch {
      if (signal?.aborted) {
        return { ok: false, attempts: attempt, aborted: true };
      }
    }

    if (attempt < maxAttempts) {
      const waited = await sleepWithSignal(baseDelayMs * attempt, signal);
      if (!waited) {
        return { ok: false, attempts: attempt, aborted: true };
      }
    }
  }

  return { ok: false, attempts: maxAttempts, status: lastStatus };
}

/**
 * Parses `Retry-After` HTTP header (numeric seconds or HTTP-date) or JSON `retryAfterSec`
 * and computes the next safe polling delay in milliseconds (strictly bounded).
 */
export function parseRetryAfterMs(
  retryAfterHeader: string | null | undefined,
  retryAfterSecBody?: number | null,
  nowMs: number = Date.now()
): number | null {
  if (typeof retryAfterHeader === 'string' && retryAfterHeader.trim()) {
    const trimmed = retryAfterHeader.trim();
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const secs = Number(trimmed);
      if (Number.isFinite(secs) && secs > 0) {
        return Math.round(secs * 1000);
      }
    }
    const parsedDateMs = Date.parse(trimmed);
    if (Number.isFinite(parsedDateMs) && parsedDateMs > nowMs) {
      return parsedDateMs - nowMs;
    }
  }
  if (
    typeof retryAfterSecBody === 'number' &&
    Number.isFinite(retryAfterSecBody) &&
    retryAfterSecBody > 0
  ) {
    return Math.round(retryAfterSecBody * 1000);
  }
  return null;
}

export function computeNextOrderPollDelayMs(params: {
  status?: number | null;
  retryAfterHeader?: string | null;
  retryAfterSec?: number | null;
  consecutiveErrors: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  nowMs?: number;
}): number {
  const baseDelayMs = Math.max(500, Math.floor(params.baseDelayMs ?? 3_000));
  const maxDelayMs = Math.max(baseDelayMs, Math.floor(params.maxDelayMs ?? 60_000));

  if (params.status === 429) {
    const headerMs = parseRetryAfterMs(
      params.retryAfterHeader,
      params.retryAfterSec,
      params.nowMs
    );
    const fallback429 = Math.max(baseDelayMs, 15_000);
    return Math.max(baseDelayMs, Math.min(maxDelayMs, headerMs ?? fallback429));
  }

  if (params.consecutiveErrors > 0) {
    const expCap = Math.min(maxDelayMs, 15_000);
    const step = Math.min(4, Math.max(1, Math.floor(params.consecutiveErrors)));
    const backoff = baseDelayMs * Math.pow(2, step - 1);
    return Math.max(baseDelayMs, Math.min(expCap, backoff));
  }

  return baseDelayMs;
}

export interface OrderPollPayload {
  ok?: boolean;
  paid?: boolean;
  retryable?: boolean;
  retryAfterSec?: number;
  warning?: string;
  error?: string;
  user?: PublicAuthUser;
  order?: {
    status?: string;
    orderCode?: string;
    finalAmountVnd?: number;
    planTier?: string;
  };
}

export interface OrderPollingController {
  stop: () => void;
  /** Exposed for deterministic tests */
  triggerPollNow: () => Promise<void>;
  isStopped: () => boolean;
}

/**
 * Concurrency-safe recursive `setTimeout` polling loop for `/api/billing/orders/:orderCode`:
 * - Strictly at most 1 request `inFlight` at any moment (slow >3s polls NEVER overlap).
 * - `settled` guard guarantees terminal handlers (`onPaid` / `onTerminalError` / `onAuthExpired`) run AT MOST ONCE.
 * - Honors HTTP 429 `Retry-After` and bounded error backoff.
 * - Cleanly cancels timers and aborts in-flight fetch on `stop()` (modal close / unmount).
 */
export function startOrderPollingLoop(params: {
  orderCode: string;
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxDurationMs?: number;
  fetchImpl?: typeof fetch;
  onPaid: (data: OrderPollPayload) => void;
  onTerminalError: (reason: 'cancelled' | 'expired' | 'not_found', message: string) => void;
  onAuthExpired: (message: string) => void;
  onNotice: (notice: string | null) => void;
}): OrderPollingController {
  const fetchFn = params.fetchImpl ?? fetch;
  const baseDelayMs = params.baseDelayMs ?? 3_000;
  const maxDelayMs = params.maxDelayMs ?? 60_000;
  const maxDurationMs = params.maxDurationMs ?? 15 * 60 * 1_000;
  const startedAtMs = Date.now();

  let active = true;
  let inFlight = false;
  let settled = false;
  let consecutiveErrors = 0;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;

  const clearScheduledTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const handleVisibilityChange = () => {
    if (!active || settled) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void runPollOnce();
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  const stop = () => {
    active = false;
    settled = true;
    clearScheduledTimer();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (activeController) {
      try {
        activeController.abort();
      } catch {
        // Ignore abort errors
      }
      activeController = null;
    }
  };

  const scheduleNext = (delayMs: number) => {
    if (!active || settled) return;
    if (Date.now() - startedAtMs >= maxDurationMs) {
      stop();
      params.onNotice(
        'Đã tạm dừng tự động kiểm tra sau 15 phút. Nếu bạn vừa chuyển khoản, hãy bấm "Tôi đã chuyển khoản — kiểm tra ngay".'
      );
      return;
    }
    clearScheduledTimer();
    timerId = setTimeout(() => {
      timerId = null;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        scheduleNext(Math.max(delayMs, 10_000));
        return;
      }
      void runPollOnce();
    }, delayMs);
  };

  const runPollOnce = async (): Promise<void> => {
    if (!active || settled || inFlight) return;
    inFlight = true;
    clearScheduledTimer();

    const controller = new AbortController();
    activeController = controller;
    let nextDelayMs = baseDelayMs;

    try {
      const res = await fetchFn(
        `/api/billing/orders/${encodeURIComponent(params.orderCode)}`,
        {
          cache: 'no-store',
          signal: controller.signal,
        }
      );

      if (!active || settled || controller.signal.aborted) return;

      if (res.status === 401) {
        settled = true;
        active = false;
        params.onNotice(null);
        params.onAuthExpired(
          'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại để tiếp tục kiểm tra đơn hàng.'
        );
        return;
      }

      const data = (await res.json().catch(() => ({}))) as OrderPollPayload;
      if (!active || settled || controller.signal.aborted) return;

      if (res.status === 404) {
        settled = true;
        active = false;
        params.onNotice(null);
        params.onTerminalError(
          'not_found',
          data.error || 'Không tìm thấy đơn hàng hoặc đơn không thuộc tài khoản hiện tại.'
        );
        return;
      }

      if (res.status === 429 || !res.ok || data.retryable) {
        consecutiveErrors += 1;
        nextDelayMs = computeNextOrderPollDelayMs({
          status: res.status,
          retryAfterHeader: res.headers.get('Retry-After'),
          retryAfterSec: data.retryAfterSec,
          consecutiveErrors,
          baseDelayMs,
          maxDelayMs,
        });
        params.onNotice(
          data.error || 'Kết nối tới máy chủ thanh toán tạm gián đoạn — đang tự động thử lại...'
        );
        return;
      }

      consecutiveErrors = 0;
      const orderStatus = data.order?.status;

      // Trust ONLY Worker/server-confirmed `paid: true` AND `order.status === 'paid'`
      if (data.ok && data.paid === true && orderStatus === 'paid') {
        settled = true;
        active = false;
        params.onNotice(null);
        params.onPaid(data);
        return;
      }

      if (orderStatus === 'cancelled') {
        settled = true;
        active = false;
        params.onNotice(null);
        params.onTerminalError(
          'cancelled',
          `Đơn hàng #${params.orderCode} đã bị hủy. Bạn có thể tạo mã VietQR mới nếu cần.`
        );
        return;
      }

      if (orderStatus === 'expired') {
        settled = true;
        active = false;
        params.onNotice(null);
        params.onTerminalError(
          'expired',
          `Đơn hàng #${params.orderCode} đã hết hạn thanh toán. Vui lòng tạo mã VietQR mới.`
        );
        return;
      }

      nextDelayMs = baseDelayMs;
      params.onNotice(data.warning || null);
    } catch {
      if (!active || settled || controller.signal.aborted) return;
      consecutiveErrors += 1;
      nextDelayMs = computeNextOrderPollDelayMs({
        status: null,
        consecutiveErrors,
        baseDelayMs,
        maxDelayMs,
      });
      params.onNotice('Đang chờ kết nối mạng để tiếp tục kiểm tra trạng thái đơn...');
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
      inFlight = false;
      if (active && !settled) {
        scheduleNext(nextDelayMs);
      }
    }
  };

  scheduleNext(baseDelayMs);

  return {
    stop,
    triggerPollNow: runPollOnce,
    isStopped: () => !active || settled,
  };
}
