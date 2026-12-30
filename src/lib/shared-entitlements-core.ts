/**
 * WordNest Shared Entitlements, Quota & Device Limits Core (100% Pure TypeScript)
 *
 * Single source of truth (SSOT) shared directly between:
 *  - Next.js Server & UI (`src/lib/plan-entitlements.ts`, `src/app/api/auth/devices/route.ts`,
 *    `src/app/api/auth/profile/route.ts`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/types.ts`, `ai-routes.ts`,
 *    `auth-routes.ts`, `public-routes.ts`, `helpers.ts`)
 *
 * Strictly pure TypeScript with ZERO `node:*` imports so both runtimes execute
 * identical plan quotas, per-minute rate limits, device caps, and period key math.
 *
 * Multi-turn accounting model:
 *  - 1 successful user request to a text Gemini model (`tutor_turns`) = 1 `tutor_turns`.
 *  - 1 successful user turn to the Aoede TTS model (`aoede_turns`, deduplicated by `turnId`
 *    across 2-5 clauses up to `MAX_AOEDE_CLAUSES_PER_TURN`) = 1 `aoede_turns`.
 *  - Auxiliary utility routes (`util`: lookup/translate/ai-coach/tutor-stt/companion) use
 *    `periodKey = util:<dayKey>` and NEVER deduct from `tutor_turns`.
 *  - Heavy multimodal YouTube transcription (`youtube`) uses `periodKey = ytai:<dayKey>`
 *    and NEVER deducts from `tutor_turns`.
 *  - Speaking & Writing 1-1 grading (`sw_grades`) uses monthly `metric = 'sw_grades'`.
 *  - Failed upstream attempts (429/503/network error) and internal API-key rotation retries
 *    MUST NOT deduct user quota.
 */

import { normalizePlanTier, type SharedPlanTier } from './shared-auth-core.ts';

export type EffectivePlanTier = SharedPlanTier | 'admin';
export type QuotaPeriodUnit = 'day' | 'month';
export type SharedQuotaMetric = 'tutor_turns' | 'aoede_turns' | 'sw_grades';
export type AiQuotaScope = 'tutor_turns' | 'aoede_turns' | 'util' | 'youtube' | 'sw_grades';

export const ALLOWED_AI_QUOTA_SCOPES = new Set<AiQuotaScope>([
  'tutor_turns',
  'aoede_turns',
  'util',
  'youtube',
  'sw_grades',
]);

/** Max clauses that may share one deduplicated Aoede `turnId` before charging a new turn. */
export const MAX_AOEDE_CLAUSES_PER_TURN = 8;

/** Free-tier learning storage ceilings shared between Next.js and Cloudflare D1 Worker. */
export const FREE_PLAN_MAX_FSRS_WORDS = 100;
export const FREE_PLAN_MAX_CUSTOM_LESSONS = 5;

export const GENERAL_AI_DAILY_LIMITS: Record<EffectivePlanTier, number> = {
  free: 15,
  self_study: 40,
  pro: 150,
  club: 100,
  admin: 99999,
};

export const YOUTUBE_AI_DAILY_LIMITS: Record<EffectivePlanTier, number> = {
  free: 1,
  self_study: 2,
  pro: 5,
  club: 3,
  admin: 99999,
};

export interface SharedTierEntitlementLimits {
  textLimit: number;
  ttsLimit: number;
  period: QuotaPeriodUnit;
  swGradeLimit: number;
  maxActiveDevices: number;
}

/**
 * Commercial plan quotas & concurrent active device limits (SSOT — DO NOT drift between Next.js and Worker).
 * Sustainable Unit-Economics Tiering (Phương án 1, approved 29/12/2026):
 * - free:       text 3 / day,    Aoede 1 / day (taste),  sw 0,   devices 2
 * - self_study: text 3 / day,    Aoede 0 (Hoài My 0đ / BYOK), sw 0, devices 3
 * - pro:        text 300 / mo,   Aoede 80 / mo,          sw 10,  devices 3
 * - club:       text 150 / mo,   Aoede 30 / mo,          sw 5,   devices 3
 * - admin:      text 99999 / mo, Aoede 99999 / mo,       sw 99999, devices 5
 */
export const SHARED_TIER_LIMITS: Record<EffectivePlanTier, SharedTierEntitlementLimits> = {
  free: {
    textLimit: 3,
    ttsLimit: 1,
    period: 'day',
    swGradeLimit: 0,
    maxActiveDevices: 2,
  },
  self_study: {
    textLimit: 3,
    ttsLimit: 0,
    period: 'day',
    swGradeLimit: 0,
    maxActiveDevices: 3,
  },
  pro: {
    textLimit: 300,
    ttsLimit: 80,
    period: 'month',
    swGradeLimit: 10,
    maxActiveDevices: 3,
  },
  club: {
    textLimit: 150,
    ttsLimit: 30,
    period: 'month',
    swGradeLimit: 5,
    maxActiveDevices: 3,
  },
  admin: {
    textLimit: 99999,
    ttsLimit: 99999,
    period: 'month',
    swGradeLimit: 99999,
    maxActiveDevices: 5,
  },
};

/**
 * Per-minute burst protection for `/public/ai/gemini` proxy (SSOT).
 */
export const GEMINI_PROXY_RATE_WINDOW_MS = 60_000;
export const GEMINI_PROXY_MAX_PER_MIN_LEARNER = 30;
export const GEMINI_PROXY_MAX_PER_MIN_ADMIN = 120;

export function resolveEffectivePlanTierCore(
  user:
    | {
        role?: string | null;
        planTier?: SharedPlanTier | string | null;
        planExpiresAt?: string | null;
      }
    | null
    | undefined,
  nowMs: number = Date.now()
): EffectivePlanTier {
  if (!user) return 'free';
  if (user.role === 'admin') return 'admin';
  const raw = normalizePlanTier(user.planTier);
  if (raw === 'free') return 'free';
  if (user.planExpiresAt) {
    const expMs = Date.parse(user.planExpiresAt);
    // BILL-005: Fail closed to 'free' on malformed or expired planExpiresAt
    if (!Number.isFinite(expMs) || expMs < nowMs) {
      return 'free';
    }
  }
  return raw;
}

export function getSharedTierLimits(effectiveTier: EffectivePlanTier): SharedTierEntitlementLimits {
  return SHARED_TIER_LIMITS[effectiveTier] || SHARED_TIER_LIMITS.free;
}

export function getMaxActiveDevicesForTier(effectiveTier: EffectivePlanTier): number {
  return getSharedTierLimits(effectiveTier).maxActiveDevices;
}

/**
 * Computes Vietnam-timezone (UTC+7) daily and monthly quota period keys (`YYYY-MM-DD`, `YYYY-MM`).
 * Used identically by Next.js and Cloudflare Worker so `quota_counters` has ONE unified period key
 * per tier (eliminating any `proxy:` prefix bypass loophole).
 */
export function getQuotaPeriodKeysCore(now: Date = new Date()): {
  dayKey: string;
  monthKey: string;
} {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    monthKey: `${yyyy}-${mm}`,
  };
}

export function resolveQuotaPeriodKeyForTier(
  effectiveTier: EffectivePlanTier,
  now: Date = new Date()
): string {
  const spec = getSharedTierLimits(effectiveTier);
  const { dayKey, monthKey } = getQuotaPeriodKeysCore(now);
  return spec.period === 'day' ? dayKey : monthKey;
}

export function isValidAiQuotaScope(raw: unknown): raw is AiQuotaScope {
  return typeof raw === 'string' && ALLOWED_AI_QUOTA_SCOPES.has(raw as AiQuotaScope);
}

export interface ResolvedScopeQuotaSpec {
  scope: AiQuotaScope;
  periodKey: string;
  metric: SharedQuotaMetric;
  maxLimit: number;
  period: QuotaPeriodUnit;
}

/**
 * Resolves authoritative server-side `(periodKey, metric, maxLimit, period)` for any validated
 * `AiQuotaScope` and `EffectivePlanTier`. Clients NEVER specify `maxLimit` or `periodKey`.
 */
export function resolveQuotaSpecForScope(
  effectiveTier: EffectivePlanTier,
  scope: AiQuotaScope,
  now: Date = new Date()
): ResolvedScopeQuotaSpec {
  const tierSpec = getSharedTierLimits(effectiveTier);
  const { dayKey, monthKey } = getQuotaPeriodKeysCore(now);

  switch (scope) {
    case 'aoede_turns':
      return {
        scope,
        periodKey: tierSpec.period === 'day' ? dayKey : monthKey,
        metric: 'aoede_turns',
        maxLimit: tierSpec.ttsLimit,
        period: tierSpec.period,
      };
    case 'util':
      return {
        scope,
        periodKey: `util:${dayKey}`,
        metric: 'tutor_turns',
        maxLimit: GENERAL_AI_DAILY_LIMITS[effectiveTier] ?? GENERAL_AI_DAILY_LIMITS.free,
        period: 'day',
      };
    case 'youtube':
      return {
        scope,
        periodKey: `ytai:${dayKey}`,
        metric: 'tutor_turns',
        maxLimit: YOUTUBE_AI_DAILY_LIMITS[effectiveTier] ?? YOUTUBE_AI_DAILY_LIMITS.free,
        period: 'day',
      };
    case 'sw_grades':
      return {
        scope,
        periodKey: monthKey,
        metric: 'sw_grades',
        maxLimit: tierSpec.swGradeLimit,
        period: 'month',
      };
    case 'tutor_turns':
    default:
      return {
        scope: 'tutor_turns',
        periodKey: tierSpec.period === 'day' ? dayKey : monthKey,
        metric: 'tutor_turns',
        maxLimit: tierSpec.textLimit,
        period: tierSpec.period,
      };
  }
}
