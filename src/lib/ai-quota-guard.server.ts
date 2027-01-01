import crypto from 'node:crypto';
import path from 'node:path';
import { createAsyncJsonFileStore, withPerFileLock } from './async-json-store.server.ts';
import {
  callD1WorkerJson,
  getLocalAuthDbPath,
  getStorageMode,
  isCloudGatewayMode,
  type PublicAuthUser,
} from './auth-db.server.ts';
import {
  commercialConsumeQuotaIfBelowLimit,
  commercialGetQuotaCount,
  commercialRefundQuota,
  invalidateLocalCommercialDbCache,
  type QuotaMetric,
} from './commercial-db.server.ts';
import { isValidGeminiKeyFormat } from './gemini-key-pool.server.ts';
import {
  getPlanEntitlements,
  resolveEffectivePlanTier,
  type EffectivePlanTier,
} from './plan-entitlements.ts';
import {
  GENERAL_AI_DAILY_LIMITS,
  getQuotaPeriodKeysCore,
  YOUTUBE_AI_DAILY_LIMITS,
} from './shared-entitlements-core.ts';

export { GENERAL_AI_DAILY_LIMITS, YOUTUBE_AI_DAILY_LIMITS };

// Matches standard Google AI Studio (`AIza...`) and Google Gemini Express (`AQ....`) keys
const STRICT_PERSONAL_GEMINI_KEY_RE = /^(?:AIza[0-9A-Za-z_-]{20,80}|AQ\.[0-9A-Za-z._-]{20,120})$/;

/**
 * In Cloud Gateway mode (`isCloudGatewayMode() === true`), Cloudflare Worker `POST /public/ai/gemini`
 * is the SOLE authoritative quota deduction point (deducting strictly after `upstream.ok === true`).
 * Next.js performs read-only quota prechecks (`GET /public/commercial/quota`) to fail fast before
 * building large prompts while guaranteeing zero double-deduction and zero charge on upstream failures.
 * In non-Gateway modes (`local_file` / direct server-to-server D1), preserves atomic pre-consumption.
 */
async function precheckOrConsumeQuota(params: {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  maxLimit: number;
  delta?: number;
  turnId?: string | null;
  maxClausesPerTurn?: number;
}): Promise<{ consumed: boolean; usedCount: number; deduplicated?: boolean }> {
  const delta = params.delta ?? 1;
  if (isCloudGatewayMode()) {
    const currentUsed = await commercialGetQuotaCount({
      userId: params.userId,
      periodKey: params.periodKey,
      metric: params.metric,
    });
    return {
      consumed: currentUsed + delta <= params.maxLimit,
      usedCount: currentUsed,
    };
  }
  return commercialConsumeQuotaIfBelowLimit({
    userId: params.userId,
    periodKey: params.periodKey,
    metric: params.metric,
    maxLimit: params.maxLimit,
    delta,
    ...(params.turnId ? { turnId: params.turnId } : {}),
    ...(params.maxClausesPerTurn ? { maxClausesPerTurn: params.maxClausesPerTurn } : {}),
  });
}

// Short-TTL dedupe cache so 1 Cô My reply (up to 8 TTS clauses with same turnId) deducts at most 1 aoede_turns.
const AOEDE_TURN_DEDUPE_TTL_MS = 15 * 60_000;
const AOEDE_TURN_DEDUPE_MAX_ENTRIES = 2000;
const MAX_AOEDE_CLAUSES_PER_TURN = 8;
const consumedAoedeTurnIds = new Map<string, { expiresAt: number; count: number }>();
const inFlightAoedeTurnDecisions = new Map<string, Promise<VoiceQuotaPolicyDecision>>();

function pruneExpiredAoedeTurnIds(nowMs: number): void {
  if (consumedAoedeTurnIds.size <= AOEDE_TURN_DEDUPE_MAX_ENTRIES) return;
  for (const [k, entry] of consumedAoedeTurnIds.entries()) {
    if (entry.expiresAt <= nowMs) {
      consumedAoedeTurnIds.delete(k);
    }
  }
  while (consumedAoedeTurnIds.size > AOEDE_TURN_DEDUPE_MAX_ENTRIES) {
    const oldestKey = consumedAoedeTurnIds.keys().next().value;
    if (oldestKey === undefined) break;
    consumedAoedeTurnIds.delete(oldestKey);
  }
}

export function resetAoedeTurnDedupeForTests(): void {
  consumedAoedeTurnIds.clear();
  inFlightAoedeTurnDecisions.clear();
}

export function isStrictPersonalGeminiKeyFormat(raw: string | null | undefined): boolean {
  const k = String(raw || '').trim();
  return isValidGeminiKeyFormat(k) && STRICT_PERSONAL_GEMINI_KEY_RE.test(k);
}

/**
 * Evaluates a caller's `x-gemini-key` BYOK header against their plan entitlement (`canUsePersonalGeminiKey`).
 * - If the user's plan does NOT permit BYOK (e.g. `free`), strips `x-gemini-key` from `effectiveHeaders`
 *   so downstream key resolution NEVER uses it to bypass quotas or mutate shared state.
 * - If the user's plan DOES permit BYOK (`self_study`, `pro`, `club`, `admin`), validates strict key format.
 */
export function resolveByokHeaderForUser(
  user: PublicAuthUser,
  headers: Headers,
  now: Date = new Date()
): {
  tier: EffectivePlanTier;
  canUsePersonalKey: boolean;
  hasRawHeaderKey: boolean;
  hasValidPersonalKey: boolean;
  blockedByPlan: boolean;
  invalidKeyFormat: boolean;
  effectiveHeaders: Headers;
} {
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  const rawKey = (headers.get('x-gemini-key') || '').trim();
  const hasRawHeaderKey = rawKey.length > 0;

  if (!hasRawHeaderKey) {
    return {
      tier,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      hasRawHeaderKey: false,
      hasValidPersonalKey: false,
      blockedByPlan: false,
      invalidKeyFormat: false,
      effectiveHeaders: headers,
    };
  }

  if (!spec.canUsePersonalGeminiKey) {
    const stripped = new Headers(headers);
    stripped.delete('x-gemini-key');
    return {
      tier,
      canUsePersonalKey: false,
      hasRawHeaderKey: true,
      hasValidPersonalKey: false,
      blockedByPlan: true,
      invalidKeyFormat: false,
      effectiveHeaders: stripped,
    };
  }

  const validFormat = isStrictPersonalGeminiKeyFormat(rawKey);
  if (!validFormat) {
    return {
      tier,
      canUsePersonalKey: true,
      hasRawHeaderKey: true,
      hasValidPersonalKey: false,
      blockedByPlan: false,
      invalidKeyFormat: true,
      effectiveHeaders: headers,
    };
  }

  return {
    tier,
    canUsePersonalKey: true,
    hasRawHeaderKey: true,
    hasValidPersonalKey: true,
    blockedByPlan: false,
    invalidKeyFormat: false,
    effectiveHeaders: headers,
  };
}

export function getQuotaPeriodKeys(now: Date = new Date()): {
  dayKey: string;
  monthKey: string;
} {
  return getQuotaPeriodKeysCore(now);
}

export interface QuotaConsumptionReceipt {
  userId: string;
  periodKey: string;
  metric: QuotaMetric;
  delta: number;
  refundId?: string;
  refunded?: boolean;
}

const localCommercialRefundStore = createAsyncJsonFileStore<{
  quotaCounters?: Record<
    string,
    { userId: string; periodKey: string; metric: QuotaMetric; usedCount: number; updatedAt: string }
  >;
  [k: string]: unknown;
}>(4);

/**
 * Refunds a pre-consumed quota turn when upstream Gemini fails, times out,
 * or no API key is configured (AI-12 + Prompt 4 Direct-D1 parity).
 * - Idempotent per receipt (`receipt.refunded`) AND server-side in D1 via `refundId`.
 * - Guaranteed no-op in Cloud Gateway mode (where Worker only deducts post-success).
 */
export async function refundQuotaIfConsumed(
  receipt: QuotaConsumptionReceipt | null | undefined
): Promise<boolean> {
  if (!receipt || receipt.refunded) return false;
  if (isCloudGatewayMode()) return false;

  receipt.refunded = true;
  const delta = Math.max(1, Math.round(receipt.delta || 1));

  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const refundId =
        receipt.refundId ||
        `rf_${receipt.userId}_${receipt.periodKey}_${receipt.metric}_${crypto.randomUUID()}`;
      const res = await commercialRefundQuota({
        userId: receipt.userId,
        periodKey: receipt.periodKey,
        metric: receipt.metric,
        delta,
        refundId,
      });
      return res.refunded;
    } catch {
      return false;
    }
  }

  if (getStorageMode() !== 'local_file') return false;
  const commercialPath = path.join(path.dirname(getLocalAuthDbPath()), 'wordnest-commercial-db.json');
  const key = `${receipt.userId}::${receipt.periodKey}::${receipt.metric}`;

  try {
    return await withPerFileLock(commercialPath, async () => {
      localCommercialRefundStore.invalidate(commercialPath);
      const res = await localCommercialRefundStore.read(commercialPath);
      if (!res.exists || !res.value || typeof res.value !== 'object') return false;
      const counters =
        res.value.quotaCounters && typeof res.value.quotaCounters === 'object'
          ? res.value.quotaCounters
          : null;
      if (!counters || !counters[key]) return false;
      const prev = Number(counters[key].usedCount || 0);
      if (prev <= 0) return false;
      counters[key] = {
        ...counters[key],
        usedCount: Math.max(0, prev - delta),
        updatedAt: new Date().toISOString(),
      };
      await localCommercialRefundStore.writeAtomic(commercialPath, res.value, { pretty: true });
      invalidateLocalCommercialDbCache(commercialPath);
      return true;
    });
  } catch {
    return false;
  }
}

export interface TutorQuotaCheckResult {
  allowed: boolean;
  tier: EffectivePlanTier;
  used: number;
  limit: number;
  remaining: number;
  period: 'ngày' | 'tháng';
  bypassedByPersonalKey: boolean;
  canUsePersonalKey: boolean;
  deferredToCloudGateway?: boolean;
  reasonVi?: string;
  consumptionReceipt?: QuotaConsumptionReceipt;
}

export interface AiFeatureQuotaResult {
  allowed: boolean;
  tier: EffectivePlanTier;
  used: number;
  limit: number;
  remaining: number;
  period: 'ngày' | 'tháng';
  metric: QuotaMetric;
  bypassedByPersonalKey: boolean;
  canUsePersonalKey: boolean;
  requiredPlanUpgrade?: boolean;
  reasonVi?: string;
  consumptionReceipt?: QuotaConsumptionReceipt;
}

export async function getUserLiveTutorQuotaSummary(
  user: PublicAuthUser,
  now: Date = new Date()
): Promise<{
  tier: EffectivePlanTier;
  used: number;
  limit: number;
  remaining: number;
  period: 'ngày' | 'tháng';
  aoedeUsed: number;
  aoedeLimit: number;
}> {
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  if (tier === 'admin') {
    return {
      tier,
      used: 0,
      limit: spec.tutorQuotaLimit,
      remaining: spec.tutorQuotaLimit,
      period: spec.tutorQuotaPeriod,
      aoedeUsed: 0,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
  }
  const { dayKey, monthKey } = getQuotaPeriodKeys(now);
  const periodKey = spec.tutorQuotaPeriod === 'ngày' ? dayKey : monthKey;
  const [used, aoedeUsed] = await Promise.all([
    commercialGetQuotaCount({ userId: user.id, periodKey, metric: 'tutor_turns' }),
    commercialGetQuotaCount({ userId: user.id, periodKey, metric: 'aoede_turns' }),
  ]);
  return {
    tier,
    used,
    limit: spec.tutorQuotaLimit,
    remaining: Math.max(0, spec.tutorQuotaLimit - used),
    period: spec.tutorQuotaPeriod,
    aoedeUsed,
    aoedeLimit: spec.aoedeQuotaLimit,
  };
}

export async function checkAndConsumeTutorQuota(
  user: PublicAuthUser,
  options: {
    hasPersonalKey?: boolean;
    hasValidPersonalKey?: boolean;
    now?: Date;
    /**
     * When true in Cloud Gateway mode (`isCloudGatewayMode() === true`), skips the redundant
     * `GET /public/commercial/quota` HTTP pre-check because Cloudflare Worker `POST /public/ai/gemini`
     * atomically enforces quota and returns structured 429/403 JSON. Ignored in `local_file` and direct D1 modes.
     */
    skipCloudGatewayPrecheck?: boolean;
  } = {}
): Promise<TutorQuotaCheckResult> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  const hasByok = Boolean(options.hasValidPersonalKey ?? options.hasPersonalKey);

  // Admin always bypasses; personal Gemini key bypasses ONLY when the plan permits BYOK
  if (tier === 'admin') {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.tutorQuotaLimit,
      remaining: spec.tutorQuotaLimit,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: false,
      canUsePersonalKey: true,
    };
  }
  if (spec.canUsePersonalGeminiKey && hasByok) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.tutorQuotaLimit,
      remaining: spec.tutorQuotaLimit,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: true,
      canUsePersonalKey: true,
    };
  }

  if (isCloudGatewayMode() && options.skipCloudGatewayPrecheck) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.tutorQuotaLimit,
      remaining: spec.tutorQuotaLimit,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      deferredToCloudGateway: true,
    };
  }

  const { dayKey, monthKey } = getQuotaPeriodKeys(now);
  const periodKey = spec.tutorQuotaPeriod === 'ngày' ? dayKey : monthKey;
  const consumedRes = await precheckOrConsumeQuota({
    userId: user.id,
    periodKey,
    metric: 'tutor_turns',
    maxLimit: spec.tutorQuotaLimit,
    delta: 1,
  });

  if (!consumedRes.consumed) {
    const proSpec = getPlanEntitlements('pro');
    const reasonVi =
      tier === 'pro' || tier === 'club'
        ? `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt Cô My tháng này. Bạn vẫn có thể xem trọn bộ lời giải chi tiết 4 lớp miễn phí, hoặc kết nối trợ lý AI cá nhân trong Hồ sơ tài khoản (chỉ mất 60 giây) để hỏi tiếp không bị gián đoạn!`
        : tier === 'self_study'
          ? `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt Cô My trải nghiệm hôm nay. Bạn vẫn có thể xem lời giải chi tiết 4 lớp miễn phí, nâng cấp Gia Sư Pro (${proSpec.tutorQuotaLimit} lượt/tháng), hoặc kết nối trợ lý AI cá nhân trong Hồ sơ (60 giây).`
          : `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt hỏi Cô My miễn phí hôm nay. Bạn vẫn có thể xem lời giải chi tiết 4 lớp miễn phí, nâng cấp gói Gia Sư Pro (${proSpec.priceText} · ${proSpec.tutorQuotaLimit} lượt) hoặc quay lại vào ngày mai nhé!`;
    return {
      allowed: false,
      tier,
      used: consumedRes.usedCount,
      limit: spec.tutorQuotaLimit,
      remaining: 0,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      reasonVi,
    };
  }

  const consumptionReceipt: QuotaConsumptionReceipt | undefined = !isCloudGatewayMode()
    ? {
        userId: user.id,
        periodKey,
        metric: 'tutor_turns',
        delta: 1,
        refundId: crypto.randomUUID(),
      }
    : undefined;

  return {
    allowed: true,
    tier,
    used: consumedRes.usedCount,
    limit: spec.tutorQuotaLimit,
    remaining: Math.max(0, spec.tutorQuotaLimit - consumedRes.usedCount),
    period: spec.tutorQuotaPeriod,
    bypassedByPersonalKey: false,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
    ...(consumptionReceipt ? { consumptionReceipt } : {}),
  };
}

/**
 * Enforces Speaking & Writing 1-1 evaluation quota (`swGradeLimit`):
 * - Free: 0/month (cannot bypass via BYOK because `canUsePersonalGeminiKey === false`).
 * - Self-Study: 0/month from shared budget (allowed only with valid personal BYOK key).
 * - Pro / Club: 15/month from shared budget (or unlimited with personal BYOK key).
 * - Admin: unlimited.
 */
export async function checkAndConsumeSwGradeQuota(
  user: PublicAuthUser,
  options: { hasPersonalKey?: boolean; hasValidPersonalKey?: boolean; now?: Date } = {}
): Promise<AiFeatureQuotaResult> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  const hasByok = Boolean(options.hasValidPersonalKey ?? options.hasPersonalKey);

  if (tier === 'admin') {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.swGradeLimit,
      remaining: spec.swGradeLimit,
      period: 'tháng',
      metric: 'sw_grades',
      bypassedByPersonalKey: false,
      canUsePersonalKey: true,
    };
  }

  if (spec.canUsePersonalGeminiKey && hasByok) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.swGradeLimit,
      remaining: spec.swGradeLimit,
      period: 'tháng',
      metric: 'sw_grades',
      bypassedByPersonalKey: true,
      canUsePersonalKey: true,
    };
  }

  if (spec.swGradeLimit <= 0) {
    const proSwLimit = getPlanEntitlements('pro').swGradeLimit;
    const reasonVi =
      tier === 'self_study'
        ? `Gói Tự Học chưa bao gồm lượt chấm Speaking & Writing 1-1 từ quỹ AI hệ thống. Bạn có thể nâng cấp Gia Sư Pro (${proSwLimit} lượt/tháng) hoặc kết nối trợ lý AI cá nhân trong Hồ sơ (60 giây) nhé!`
        : `Tính năng chấm Speaking & Writing 1-1 bằng Cô My dành cho gói Gia Sư Pro (${proSwLimit} lượt/tháng). Nâng cấp ngay để được chấm chi tiết từng tiêu chí nhé!`;
    return {
      allowed: false,
      tier,
      used: 0,
      limit: 0,
      remaining: 0,
      period: 'tháng',
      metric: 'sw_grades',
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      requiredPlanUpgrade: true,
      reasonVi,
    };
  }

  const { monthKey } = getQuotaPeriodKeys(now);
  const consumedRes = await precheckOrConsumeQuota({
    userId: user.id,
    periodKey: monthKey,
    metric: 'sw_grades',
    maxLimit: spec.swGradeLimit,
    delta: 1,
  });

  if (!consumedRes.consumed) {
    return {
      allowed: false,
      tier,
      used: consumedRes.usedCount,
      limit: spec.swGradeLimit,
      remaining: 0,
      period: 'tháng',
      metric: 'sw_grades',
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      requiredPlanUpgrade: false,
      reasonVi: `Bạn đã dùng hết ${spec.swGradeLimit} lượt chấm Speaking & Writing 1-1 tháng này. Bạn có thể xem lại nhận xét cũ và bài mẫu, hoặc kết nối trợ lý AI cá nhân trong Hồ sơ tài khoản để tiếp tục chấm không giới hạn!`,
    };
  }

  const consumptionReceipt: QuotaConsumptionReceipt | undefined = !isCloudGatewayMode()
    ? {
        userId: user.id,
        periodKey: monthKey,
        metric: 'sw_grades',
        delta: 1,
        refundId: crypto.randomUUID(),
      }
    : undefined;

  return {
    allowed: true,
    tier,
    used: consumedRes.usedCount,
    limit: spec.swGradeLimit,
    remaining: Math.max(0, spec.swGradeLimit - consumedRes.usedCount),
    period: 'tháng',
    metric: 'sw_grades',
    bypassedByPersonalKey: false,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
    ...(consumptionReceipt ? { consumptionReceipt } : {}),
  };
}

/**
 * Enforces daily quota for auxiliary Gemini AI routes (translate AI, lookup AI fallback,
 * tutor-stt, ai-coach, tutor-companion dictation/shadowing/leech coach).
 * Uses `periodKey = util:<dayKey>` with `metric = 'tutor_turns'` to remain 100% compatible
 * with existing D1 `quota_counters` CHECK constraints without conflicting with Cô My turns.
 */
export async function checkAndConsumeGeneralAiQuota(
  user: PublicAuthUser,
  options: { hasPersonalKey?: boolean; hasValidPersonalKey?: boolean; now?: Date } = {}
): Promise<AiFeatureQuotaResult> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  const limit = GENERAL_AI_DAILY_LIMITS[tier] ?? GENERAL_AI_DAILY_LIMITS.free;
  const hasByok = Boolean(options.hasValidPersonalKey ?? options.hasPersonalKey);

  if (tier === 'admin') {
    return {
      allowed: true,
      tier,
      used: 0,
      limit,
      remaining: limit,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: false,
      canUsePersonalKey: true,
    };
  }

  if (spec.canUsePersonalGeminiKey && hasByok) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit,
      remaining: limit,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: true,
      canUsePersonalKey: true,
    };
  }

  const { dayKey } = getQuotaPeriodKeys(now);
  const periodKey = `util:${dayKey}`;
  const consumedRes = await precheckOrConsumeQuota({
    userId: user.id,
    periodKey,
    metric: 'tutor_turns',
    maxLimit: limit,
    delta: 1,
  });

  if (!consumedRes.consumed) {
    const reasonVi = spec.canUsePersonalGeminiKey
      ? `Bạn đã dùng hết ${limit} lượt trợ lý AI bổ trợ hôm nay. Bạn vẫn có thể xem lời giải chi tiết 4 lớp miễn phí, quay lại vào ngày mai hoặc kết nối trợ lý AI cá nhân trong Hồ sơ nhé!`
      : `Gói Trải Nghiệm giới hạn ${limit} lượt trợ lý AI bổ trợ mỗi ngày. Bạn vẫn có thể xem lời giải chi tiết 4 lớp miễn phí, hoặc nâng cấp gói Tự Học / Gia Sư Pro để mở rộng hạn mức ngay nhé!`;
    return {
      allowed: false,
      tier,
      used: consumedRes.usedCount,
      limit,
      remaining: 0,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      reasonVi,
    };
  }

  const consumptionReceipt: QuotaConsumptionReceipt | undefined = !isCloudGatewayMode()
    ? {
        userId: user.id,
        periodKey,
        metric: 'tutor_turns',
        delta: 1,
        refundId: crypto.randomUUID(),
      }
    : undefined;

  return {
    allowed: true,
    tier,
    used: consumedRes.usedCount,
    limit,
    remaining: Math.max(0, limit - consumedRes.usedCount),
    period: 'ngày',
    metric: 'tutor_turns',
    bypassedByPersonalKey: false,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
    ...(consumptionReceipt ? { consumptionReceipt } : {}),
  };
}

/**
 * Enforces strict daily quota for heavy multimodal YouTube audio AI transcription (`forceAi=1` / Layer 3).
 * Free tier is capped at 2 videos/day so unbounded 15-minute multimodal calls cannot drain AI budget.
 */
export async function checkAndConsumeYoutubeAiQuota(
  user: PublicAuthUser,
  options: { hasPersonalKey?: boolean; hasValidPersonalKey?: boolean; now?: Date } = {}
): Promise<AiFeatureQuotaResult> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);
  const limit = YOUTUBE_AI_DAILY_LIMITS[tier] ?? YOUTUBE_AI_DAILY_LIMITS.free;
  const hasByok = Boolean(options.hasValidPersonalKey ?? options.hasPersonalKey);

  if (tier === 'admin') {
    return {
      allowed: true,
      tier,
      used: 0,
      limit,
      remaining: limit,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: false,
      canUsePersonalKey: true,
    };
  }

  if (spec.canUsePersonalGeminiKey && hasByok) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit,
      remaining: limit,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: true,
      canUsePersonalKey: true,
    };
  }

  const { dayKey } = getQuotaPeriodKeys(now);
  const periodKey = `ytai:${dayKey}`;
  const consumedRes = await precheckOrConsumeQuota({
    userId: user.id,
    periodKey,
    metric: 'tutor_turns',
    maxLimit: limit,
    delta: 1,
  });

  if (!consumedRes.consumed) {
    const reasonVi = spec.canUsePersonalGeminiKey
      ? `Bạn đã dùng hết ${limit} lượt AI nghe & bóc phụ đề YouTube hôm nay. Bạn có thể dùng phụ đề sẵn có của video, quay lại vào ngày mai hoặc kết nối trợ lý AI cá nhân trong Hồ sơ nhé!`
      : `Gói Trải Nghiệm hỗ trợ tối đa ${limit} lượt AI nghe & tạo phụ đề video YouTube mỗi ngày. Nâng cấp gói Tự Học hoặc Gia Sư Pro để bóc thêm video nhé!`;
    return {
      allowed: false,
      tier,
      used: consumedRes.usedCount,
      limit,
      remaining: 0,
      period: 'ngày',
      metric: 'tutor_turns',
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      reasonVi,
    };
  }

  const consumptionReceipt: QuotaConsumptionReceipt | undefined = !isCloudGatewayMode()
    ? {
        userId: user.id,
        periodKey,
        metric: 'tutor_turns',
        delta: 1,
        refundId: crypto.randomUUID(),
      }
    : undefined;

  return {
    allowed: true,
    tier,
    used: consumedRes.usedCount,
    limit,
    remaining: Math.max(0, limit - consumedRes.usedCount),
    period: 'ngày',
    metric: 'tutor_turns',
    bypassedByPersonalKey: false,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
    ...(consumptionReceipt ? { consumptionReceipt } : {}),
  };
}

export interface VoiceQuotaPolicyDecision {
  allowAoede: boolean;
  voicePolicyHeader: 'admin' | 'personal_key' | 'aoede_quota_ok' | 'pro_hoaimy_eco' | 'free_hoaimy_eco';
  aoedeUsed: number;
  aoedeLimit: number;
  deduplicatedByTurnId?: boolean;
  consumptionReceipt?: QuotaConsumptionReceipt;
}

/**
 * Protects Aoede TTS budget:
 * - Pro / Club turns 1..200/month -> exclusive Gemini Aoede voice.
 * - Pro / Club turns 201..600/month -> seamlessly routes to 0đ Edge Neural Hoài My + Ava.
 * - Free / Self-Study -> first 3 Aoede tastes/day, then seamless Hoài My + Ava.
 * - Admin or learner with valid personal Gemini key (when plan allows BYOK) -> always Aoede without deducting system quota.
 * - Multiple TTS clauses sharing the same `turnId` deduct at most 1 `aoede_turns`!
 */
export async function evaluateAndConsumeAoedePolicy(
  user: PublicAuthUser,
  options: { hasPersonalKey?: boolean; hasValidPersonalKey?: boolean; turnId?: string; now?: Date } = {}
): Promise<VoiceQuotaPolicyDecision> {
  const now = options.now || new Date();
  const nowMs = now.getTime();
  const tier = resolveEffectivePlanTier(user, nowMs);
  const spec = getPlanEntitlements(tier);
  const hasByok = Boolean(options.hasValidPersonalKey ?? options.hasPersonalKey);

  if (tier === 'admin') {
    return {
      allowAoede: true,
      voicePolicyHeader: 'admin',
      aoedeUsed: 0,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
  }
  if (spec.canUsePersonalGeminiKey && hasByok) {
    return {
      allowAoede: true,
      voicePolicyHeader: 'personal_key',
      aoedeUsed: 0,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
  }
  if (spec.aoedeQuotaLimit <= 0) {
    return {
      allowAoede: false,
      voicePolicyHeader: 'free_hoaimy_eco',
      aoedeUsed: 0,
      aoedeLimit: 0,
    };
  }

  const { dayKey, monthKey } = getQuotaPeriodKeys(now);
  const periodKey = spec.tutorQuotaPeriod === 'ngày' ? dayKey : monthKey;
  const cleanTurnId =
    typeof options.turnId === 'string' && options.turnId.trim()
      ? options.turnId.trim().slice(0, 80)
      : '';
  const dedupeKey = cleanTurnId ? `${user.id}::${periodKey}::${cleanTurnId}` : '';

  if (dedupeKey) {
    const entry = consumedAoedeTurnIds.get(dedupeKey);
    if (entry && entry.expiresAt > nowMs && entry.count < MAX_AOEDE_CLAUSES_PER_TURN) {
      entry.count += 1;
      const currentUsed = await commercialGetQuotaCount({
        userId: user.id,
        periodKey,
        metric: 'aoede_turns',
      });
      return {
        allowAoede: true,
        voicePolicyHeader: 'aoede_quota_ok',
        aoedeUsed: currentUsed,
        aoedeLimit: spec.aoedeQuotaLimit,
        deduplicatedByTurnId: true,
      };
    }

    const existingFlight = inFlightAoedeTurnDecisions.get(dedupeKey);
    if (existingFlight) {
      const decision = await existingFlight;
      if (decision.allowAoede) {
        const latest = consumedAoedeTurnIds.get(dedupeKey);
        if (latest && latest.expiresAt > nowMs) {
          if (latest.count >= MAX_AOEDE_CLAUSES_PER_TURN) {
            return {
              allowAoede: false,
              voicePolicyHeader: tier === 'pro' || tier === 'club' ? 'pro_hoaimy_eco' : 'free_hoaimy_eco',
              aoedeUsed: decision.aoedeUsed,
              aoedeLimit: spec.aoedeQuotaLimit,
            };
          }
          latest.count += 1;
        }
        return { ...decision, deduplicatedByTurnId: true };
      }
      return decision;
    }
  }

  const runConsume = async (): Promise<VoiceQuotaPolicyDecision> => {
    let consumedRes: { consumed: boolean; usedCount: number; deduplicated?: boolean };

    if (getStorageMode() === 'cloudflare_d1' && !isCloudGatewayMode() && cleanTurnId) {
      // Pass turnId to D1 quota endpoint so multi-clause replies share 1 aoede_turns across serverless instances.
      // Gracefully falls back to standard atomic quota consumption if Worker does not yet handle turnId.
      try {
        const res = await callD1WorkerJson<{
          consumed?: boolean;
          usedCount?: number;
          deduplicated?: boolean;
        }>('/api/commercial/quota', {
          method: 'POST',
          body: JSON.stringify({
            userId: user.id,
            periodKey,
            metric: 'aoede_turns',
            delta: 1,
            maxLimit: spec.aoedeQuotaLimit,
            turnId: cleanTurnId,
            maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
          }),
        });
        consumedRes = {
          consumed: Boolean(res.consumed),
          usedCount: Number(res.usedCount ?? 0),
          deduplicated: Boolean(res.deduplicated),
        };
      } catch {
        consumedRes = await precheckOrConsumeQuota({
          userId: user.id,
          periodKey,
          metric: 'aoede_turns',
          maxLimit: spec.aoedeQuotaLimit,
          delta: 1,
          turnId: cleanTurnId,
          maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
        });
      }
    } else {
      consumedRes = await precheckOrConsumeQuota({
        userId: user.id,
        periodKey,
        metric: 'aoede_turns',
        maxLimit: spec.aoedeQuotaLimit,
        delta: 1,
        turnId: cleanTurnId,
        maxClausesPerTurn: MAX_AOEDE_CLAUSES_PER_TURN,
      });
    }

    if (!consumedRes.consumed) {
      // In Cloud Gateway mode, when currentUsed >= maxLimit and cleanTurnId is present,
      // check Worker's atomic D1 `hasActiveTurnDedupD1` so a cold serverless instance never
      // prematurely cuts off multi-clause replies mid-sentence!
      if (isCloudGatewayMode() && cleanTurnId) {
        let allowViaWorkerDedup = false;
        try {
          const checkRes = await callD1WorkerJson<{ active?: boolean }>(
            `/public/ai/aoede-turn-active?periodKey=${encodeURIComponent(periodKey)}&turnId=${encodeURIComponent(cleanTurnId)}`
          );
          allowViaWorkerDedup = Boolean(checkRes?.active);
        } catch {
          // Fail closed: do NOT allow over-limit turnId when check endpoint is unavailable
          allowViaWorkerDedup = false;
        }
        if (allowViaWorkerDedup) {
          if (dedupeKey) {
            consumedAoedeTurnIds.set(dedupeKey, {
              expiresAt: nowMs + AOEDE_TURN_DEDUPE_TTL_MS,
              count: 1,
            });
            pruneExpiredAoedeTurnIds(nowMs);
          }
          return {
            allowAoede: true,
            voicePolicyHeader: 'aoede_quota_ok',
            aoedeUsed: consumedRes.usedCount,
            aoedeLimit: spec.aoedeQuotaLimit,
            deduplicatedByTurnId: true,
          };
        }
      }
      return {
        allowAoede: false,
        voicePolicyHeader: tier === 'pro' || tier === 'club' ? 'pro_hoaimy_eco' : 'free_hoaimy_eco',
        aoedeUsed: consumedRes.usedCount,
        aoedeLimit: spec.aoedeQuotaLimit,
      };
    }

    if (dedupeKey) {
      consumedAoedeTurnIds.set(dedupeKey, {
        expiresAt: nowMs + AOEDE_TURN_DEDUPE_TTL_MS,
        count: 1,
      });
      pruneExpiredAoedeTurnIds(nowMs);
    }

    const consumptionReceipt: QuotaConsumptionReceipt | undefined =
      !isCloudGatewayMode() && !consumedRes.deduplicated
        ? {
            userId: user.id,
            periodKey,
            metric: 'aoede_turns',
            delta: 1,
            refundId: crypto.randomUUID(),
          }
        : undefined;

    return {
      allowAoede: true,
      voicePolicyHeader: 'aoede_quota_ok',
      aoedeUsed: consumedRes.usedCount,
      aoedeLimit: spec.aoedeQuotaLimit,
      ...(consumedRes.deduplicated ? { deduplicatedByTurnId: true } : {}),
      ...(consumptionReceipt ? { consumptionReceipt } : {}),
    };
  };

  if (!dedupeKey) {
    return runConsume();
  }

  const flight = runConsume();
  inFlightAoedeTurnDecisions.set(dedupeKey, flight);
  try {
    return await flight;
  } finally {
    inFlightAoedeTurnDecisions.delete(dedupeKey);
  }
}

/**
 * Read-only cold-cache precheck for official voice preview (`preview: true` with `TUTOR_VOICE_SAMPLE_SCRIPT`).
 * Ensures plans with `aoedeQuotaLimit === 0` (e.g. `self_study`) or users whose Aoede quota is already
 * exhausted do NOT hammer Worker `aoede_turns` or trip the global Aoede circuit breaker (AI-03).
 */
export async function canAttemptAoedePreviewWithoutQuotaError(
  user: PublicAuthUser,
  options: { hasValidPersonalKey?: boolean; now?: Date } = {}
): Promise<{
  allowAoede: boolean;
  voicePolicyHeader: 'preview_audition_free' | 'pro_hoaimy_eco' | 'free_hoaimy_eco';
}> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);

  if (tier === 'admin' || (spec.canUsePersonalGeminiKey && options.hasValidPersonalKey)) {
    return { allowAoede: true, voicePolicyHeader: 'preview_audition_free' };
  }
  if (spec.aoedeQuotaLimit <= 0) {
    return { allowAoede: false, voicePolicyHeader: 'free_hoaimy_eco' };
  }

  const { dayKey, monthKey } = getQuotaPeriodKeys(now);
  const periodKey = spec.tutorQuotaPeriod === 'ngày' ? dayKey : monthKey;
  const used = await commercialGetQuotaCount({
    userId: user.id,
    periodKey,
    metric: 'aoede_turns',
  });
  if (used >= spec.aoedeQuotaLimit) {
    return {
      allowAoede: false,
      voicePolicyHeader: tier === 'pro' || tier === 'club' ? 'pro_hoaimy_eco' : 'free_hoaimy_eco',
    };
  }
  return { allowAoede: true, voicePolicyHeader: 'preview_audition_free' };
}
