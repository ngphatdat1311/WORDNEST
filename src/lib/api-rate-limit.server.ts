export interface RateLimitBucketConfig {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const RATE_STORE_SYMBOL = Symbol.for('wordnest.apiRateLimitStore.v1');
const globalForRate = globalThis as unknown as Record<
  symbol,
  Map<string, { count: number; resetAt: number }> | undefined
>;

function getStore(): Map<string, { count: number; resetAt: number }> {
  let store = globalForRate[RATE_STORE_SYMBOL];
  if (!store) {
    store = new Map();
    globalForRate[RATE_STORE_SYMBOL] = store;
  }
  return store;
}

const MAX_STORE_ENTRIES = 6000;

export const API_RATE_LIMITS = {
  aiTutor: { bucket: 'ai_tutor', maxRequests: 25, windowMs: 60_000 },
  aiTts: { bucket: 'ai_tts', maxRequests: 40, windowMs: 60_000 },
  authOtp: { bucket: 'auth_otp', maxRequests: 5, windowMs: 10 * 60_000 },
  authWrite: { bucket: 'auth_write', maxRequests: 15, windowMs: 5 * 60_000 },
  examKeysRead: { bucket: 'exam_keys_read', maxRequests: 30, windowMs: 60_000 },
  examPackAssetRead: { bucket: 'exam_pack_asset_read', maxRequests: 120, windowMs: 60_000 },
  oauthFlow: { bucket: 'oauth_flow', maxRequests: 20, windowMs: 5 * 60_000 },
  adminExport: { bucket: 'admin_export', maxRequests: 15, windowMs: 5 * 60_000 },
  payosWebhook: { bucket: 'payos_webhook', maxRequests: 120, windowMs: 60_000 },
  chatSend: { bucket: 'chat_send', maxRequests: 20, windowMs: 60_000 },
  chatCreate: { bucket: 'chat_create', maxRequests: 20, windowMs: 10 * 60_000 },
  chatReport: { bucket: 'chat_report', maxRequests: 5, windowMs: 10 * 60_000 },
  chatFriendLookup: { bucket: 'chat_friend_lookup', maxRequests: 15, windowMs: 10 * 60_000 },
  chatFriendRequest: { bucket: 'chat_friend_request', maxRequests: 10, windowMs: 10 * 60_000 },
  chatFriendAction: { bucket: 'chat_friend_action', maxRequests: 30, windowMs: 10 * 60_000 },
  examExplanationsSlicePerMin: {
    bucket: 'exam_explanations_slice_per_min',
    maxRequests: 20,
    windowMs: 60_000,
  },
  examExplanationsSlicePerDay: {
    bucket: 'exam_explanations_slice_per_day',
    maxRequests: 250,
    windowMs: 24 * 60 * 60_000,
  },
  telemetryLearning: {
    bucket: 'telemetry_learning',
    maxRequests: 30,
    windowMs: 60_000,
  },
} as const satisfies Record<string, RateLimitBucketConfig>;

function pruneStoreIfNeeded(
  store: Map<string, { count: number; resetAt: number }>,
  nowMs: number
): void {
  if (store.size <= MAX_STORE_ENTRIES) return;
  for (const [k, v] of store) {
    if (v.resetAt <= nowMs) store.delete(k);
  }
  while (store.size > MAX_STORE_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

export interface WeightedRateLimitDecision extends RateLimitDecision {
  exceededBucket?: string;
}

/**
 * Atomically checks and consumes `units` across one or more rate-limit buckets.
 * If any bucket would exceed `maxRequests`, NO bucket is mutated.
 */
export function checkApiRateLimitUnits(
  configs: readonly RateLimitBucketConfig[],
  subjectKey: string,
  units: number,
  nowMs: number = Date.now()
): WeightedRateLimitDecision {
  const cost = Math.max(1, Math.floor(units));
  const store = getStore();

  // Pass 1: validate all buckets before mutating any state
  for (const config of configs) {
    const key = `${config.bucket}::${subjectKey}`;
    const existing = store.get(key);
    const currentCount = existing && existing.resetAt > nowMs ? existing.count : 0;
    if (currentCount + cost > config.maxRequests) {
      const resetAt = existing && existing.resetAt > nowMs ? existing.resetAt : nowMs + config.windowMs;
      return {
        allowed: false,
        remaining: Math.max(0, config.maxRequests - currentCount),
        retryAfterSec: Math.max(1, Math.ceil((resetAt - nowMs) / 1000)),
        exceededBucket: config.bucket,
      };
    }
  }

  // Pass 2: commit consumption across all buckets
  let minRemaining = Number.POSITIVE_INFINITY;
  for (const config of configs) {
    const key = `${config.bucket}::${subjectKey}`;
    const existing = store.get(key);
    if (!existing || existing.resetAt <= nowMs) {
      store.set(key, { count: cost, resetAt: nowMs + config.windowMs });
      minRemaining = Math.min(minRemaining, Math.max(0, config.maxRequests - cost));
    } else {
      existing.count += cost;
      minRemaining = Math.min(minRemaining, Math.max(0, config.maxRequests - existing.count));
    }
  }
  pruneStoreIfNeeded(store, nowMs);

  return {
    allowed: true,
    remaining: Number.isFinite(minRemaining) ? minRemaining : 0,
    retryAfterSec: 0,
  };
}

export function checkApiRateLimit(
  config: RateLimitBucketConfig,
  subjectKey: string,
  nowMs: number = Date.now()
): RateLimitDecision {
  const store = getStore();
  const key = `${config.bucket}::${subjectKey}`;
  const existing = store.get(key);

  if (!existing || existing.resetAt <= nowMs) {
    store.set(key, { count: 1, resetAt: nowMs + config.windowMs });
    if (store.size > MAX_STORE_ENTRIES) {
      for (const [k, v] of store) {
        if (v.resetAt <= nowMs) store.delete(k);
      }
      while (store.size > MAX_STORE_ENTRIES) {
        const oldest = store.keys().next().value;
        if (oldest === undefined) break;
        store.delete(oldest);
      }
    }
    return {
      allowed: true,
      remaining: Math.max(0, config.maxRequests - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - existing.count),
    retryAfterSec: 0,
  };
}

export function resetApiRateLimitStoreForTests(): void {
  getStore().clear();
}
