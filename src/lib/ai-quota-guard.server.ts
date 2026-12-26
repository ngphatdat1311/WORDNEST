import type { PublicAuthUser } from './auth-db.server.ts';
import {
  commercialGetQuotaCount,
  commercialIncrementQuota,
} from './commercial-db.server.ts';
import {
  getPlanEntitlements,
  resolveEffectivePlanTier,
  type EffectivePlanTier,
} from './plan-entitlements.ts';

export function getQuotaPeriodKeys(now: Date = new Date()): {
  dayKey: string;
  monthKey: string;
} {
  // Use Vietnam timezone (UTC+7) so daily resets align with Vietnamese learners' midnight
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    monthKey: `${yyyy}-${mm}`,
  };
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
  reasonVi?: string;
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
    commercialGetQuotaCount({ userId: user.id, periodKey: monthKey, metric: 'aoede_turns' }),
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
  options: { hasPersonalKey?: boolean; now?: Date } = {}
): Promise<TutorQuotaCheckResult> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);

  // Admin or learners using their own personal Gemini key never consume shared system budget
  if (tier === 'admin' || options.hasPersonalKey) {
    return {
      allowed: true,
      tier,
      used: 0,
      limit: spec.tutorQuotaLimit,
      remaining: spec.tutorQuotaLimit,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: Boolean(options.hasPersonalKey && tier !== 'admin'),
      canUsePersonalKey: true,
    };
  }

  const { dayKey, monthKey } = getQuotaPeriodKeys(now);
  const periodKey = spec.tutorQuotaPeriod === 'ngày' ? dayKey : monthKey;
  const currentUsed = await commercialGetQuotaCount({
    userId: user.id,
    periodKey,
    metric: 'tutor_turns',
  });

  if (currentUsed >= spec.tutorQuotaLimit) {
    const reasonVi =
      tier === 'pro' || tier === 'club'
        ? `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt Cô My tháng này. Bạn có thể gắn tạm khóa Gemini miễn phí cá nhân (chỉ mất 60 giây trong Hồ sơ tài khoản) để tiếp tục hỏi Cô My không bị gián đoạn!`
        : tier === 'self_study'
          ? `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt Cô My trải nghiệm hôm nay. Với gói Tự Học, bạn có thể gắn khóa Gemini miễn phí cá nhân trong 60 giây để hỏi Cô My không giới hạn, hoặc nâng cấp Gia Sư Pro (600 lượt/tháng).`
          : `Bạn đã dùng hết ${spec.tutorQuotaLimit} lượt hỏi Cô My miễn phí hôm nay. Nâng cấp gói Gia Sư Pro (59k/tháng · 600 lượt) hoặc quay lại vào ngày mai nhé!`;
    return {
      allowed: false,
      tier,
      used: currentUsed,
      limit: spec.tutorQuotaLimit,
      remaining: 0,
      period: spec.tutorQuotaPeriod,
      bypassedByPersonalKey: false,
      canUsePersonalKey: spec.canUsePersonalGeminiKey,
      reasonVi,
    };
  }

  const nextUsed = await commercialIncrementQuota({
    userId: user.id,
    periodKey,
    metric: 'tutor_turns',
    delta: 1,
  });

  return {
    allowed: true,
    tier,
    used: nextUsed,
    limit: spec.tutorQuotaLimit,
    remaining: Math.max(0, spec.tutorQuotaLimit - nextUsed),
    period: spec.tutorQuotaPeriod,
    bypassedByPersonalKey: false,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
  };
}

export interface VoiceQuotaPolicyDecision {
  allowAoede: boolean;
  voicePolicyHeader: 'admin' | 'personal_key' | 'aoede_quota_ok' | 'pro_hoaimy_eco' | 'free_hoaimy_eco';
  aoedeUsed: number;
  aoedeLimit: number;
}

/**
 * Protects Aoede TTS budget:
 * - Pro / Club turns 1..200/month -> exclusive Gemini Aoede voice.
 * - Pro / Club turns 201..600/month -> seamlessly routes to 0đ Edge Neural Hoài My + Ava.
 * - Free / Self-Study -> first 3 Aoede tastes/day, then seamless Hoài My + Ava.
 * - Admin or learner with personal Gemini key -> always Aoede without deducting system quota.
 */
export async function evaluateAndConsumeAoedePolicy(
  user: PublicAuthUser,
  options: { hasPersonalKey?: boolean; now?: Date } = {}
): Promise<VoiceQuotaPolicyDecision> {
  const now = options.now || new Date();
  const tier = resolveEffectivePlanTier(user, now.getTime());
  const spec = getPlanEntitlements(tier);

  if (tier === 'admin') {
    return {
      allowAoede: true,
      voicePolicyHeader: 'admin',
      aoedeUsed: 0,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
  }
  if (options.hasPersonalKey) {
    return {
      allowAoede: true,
      voicePolicyHeader: 'personal_key',
      aoedeUsed: 0,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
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
      aoedeUsed: used,
      aoedeLimit: spec.aoedeQuotaLimit,
    };
  }

  const nextUsed = await commercialIncrementQuota({
    userId: user.id,
    periodKey,
    metric: 'aoede_turns',
    delta: 1,
  });

  return {
    allowAoede: true,
    voicePolicyHeader: 'aoede_quota_ok',
    aoedeUsed: nextUsed,
    aoedeLimit: spec.aoedeQuotaLimit,
  };
}
