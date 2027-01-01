import type { PublicAuthUser } from './auth/auth-types.ts';
import {
  getMaxActiveDevicesForTier,
  resolveEffectivePlanTierCore,
  SHARED_TIER_LIMITS,
  type EffectivePlanTier,
} from './shared-entitlements-core.ts';

export { getMaxActiveDevicesForTier, type EffectivePlanTier };

export interface PlanEntitlementSpec {
  tier: EffectivePlanTier;
  label: string;
  shortLabel: string;
  badgeText: string;
  priceText: string;
  allExamsUnlocked: boolean;
  staticExplanationFreeLimit: number; // 15 for free, Infinity for paid/admin
  tutorQuotaLimit: number;
  tutorQuotaPeriod: 'ngày' | 'tháng';
  aoedeQuotaLimit: number; // Aoede TTS quota per period (1/day free, 0 self_study, 80/month pro, 30/month club)
  swGradeLimit: number; // monthly Speaking/Writing grade quota
  maxFsrsWords: number;
  maxCustomLessons: number;
  canUsePersonalGeminiKey: boolean;
  unlimitedCustomBuilder: boolean;
  clubCertificateBadge: boolean;
  maxActiveDevices: number;
}

/**
 * Sample exam IDs unlocked permanently for the Free (`Trải Nghiệm`) tier.
 * Includes only the two operational TOEIC 450-550 Bộ 1 (LC + RC) papers (D3/C-3).
 */
export const FREE_SAMPLE_EXAM_IDS = new Set<string>([
  'toeic-ai-450-t1-lc',
  'toeic-ai-450-t1-rc',
]);

function quotaPeriodToVi(period: 'day' | 'month'): 'ngày' | 'tháng' {
  return period === 'day' ? 'ngày' : 'tháng';
}

export const PLAN_ENTITLEMENTS: Record<EffectivePlanTier, PlanEntitlementSpec> = {
  free: {
    tier: 'free',
    label: 'Trải Nghiệm (Miễn phí)',
    shortLabel: 'Trải Nghiệm',
    badgeText: 'FREE',
    priceText: '0đ',
    allExamsUnlocked: false,
    staticExplanationFreeLimit: 15,
    tutorQuotaLimit: SHARED_TIER_LIMITS.free.textLimit,
    tutorQuotaPeriod: quotaPeriodToVi(SHARED_TIER_LIMITS.free.period),
    aoedeQuotaLimit: SHARED_TIER_LIMITS.free.ttsLimit,
    swGradeLimit: SHARED_TIER_LIMITS.free.swGradeLimit,
    maxFsrsWords: 100,
    maxCustomLessons: 5,
    canUsePersonalGeminiKey: false,
    unlimitedCustomBuilder: false,
    clubCertificateBadge: false,
    maxActiveDevices: SHARED_TIER_LIMITS.free.maxActiveDevices,
  },
  self_study: {
    tier: 'self_study',
    label: 'Tự Học (149k/năm)',
    shortLabel: 'Tự Học',
    badgeText: 'TỰ HỌC',
    priceText: '149k/năm',
    allExamsUnlocked: true,
    staticExplanationFreeLimit: Number.POSITIVE_INFINITY,
    tutorQuotaLimit: SHARED_TIER_LIMITS.self_study.textLimit,
    tutorQuotaPeriod: quotaPeriodToVi(SHARED_TIER_LIMITS.self_study.period),
    aoedeQuotaLimit: SHARED_TIER_LIMITS.self_study.ttsLimit,
    swGradeLimit: SHARED_TIER_LIMITS.self_study.swGradeLimit,
    maxFsrsWords: Number.POSITIVE_INFINITY,
    maxCustomLessons: Number.POSITIVE_INFINITY,
    canUsePersonalGeminiKey: true,
    unlimitedCustomBuilder: true,
    clubCertificateBadge: false,
    maxActiveDevices: SHARED_TIER_LIMITS.self_study.maxActiveDevices,
  },
  pro: {
    tier: 'pro',
    label: 'Gia Sư Pro',
    shortLabel: 'Gia Sư Pro',
    badgeText: 'PRO',
    priceText: '69k/tháng',
    allExamsUnlocked: true,
    staticExplanationFreeLimit: Number.POSITIVE_INFINITY,
    tutorQuotaLimit: SHARED_TIER_LIMITS.pro.textLimit,
    tutorQuotaPeriod: quotaPeriodToVi(SHARED_TIER_LIMITS.pro.period),
    aoedeQuotaLimit: SHARED_TIER_LIMITS.pro.ttsLimit,
    swGradeLimit: SHARED_TIER_LIMITS.pro.swGradeLimit,
    maxFsrsWords: Number.POSITIVE_INFINITY,
    maxCustomLessons: Number.POSITIVE_INFINITY,
    canUsePersonalGeminiKey: true,
    unlimitedCustomBuilder: true,
    clubCertificateBadge: false,
    maxActiveDevices: SHARED_TIER_LIMITS.pro.maxActiveDevices,
  },
  club: {
    tier: 'club',
    label: 'Lớp Học / CLB',
    shortLabel: 'Lớp / CLB',
    badgeText: 'CLB',
    priceText: '39k/HV/tháng',
    allExamsUnlocked: true,
    staticExplanationFreeLimit: Number.POSITIVE_INFINITY,
    tutorQuotaLimit: SHARED_TIER_LIMITS.club.textLimit,
    tutorQuotaPeriod: quotaPeriodToVi(SHARED_TIER_LIMITS.club.period),
    aoedeQuotaLimit: SHARED_TIER_LIMITS.club.ttsLimit,
    swGradeLimit: SHARED_TIER_LIMITS.club.swGradeLimit,
    maxFsrsWords: Number.POSITIVE_INFINITY,
    maxCustomLessons: Number.POSITIVE_INFINITY,
    canUsePersonalGeminiKey: true,
    unlimitedCustomBuilder: true,
    clubCertificateBadge: true,
    maxActiveDevices: SHARED_TIER_LIMITS.club.maxActiveDevices,
  },
  admin: {
    tier: 'admin',
    label: 'Quản trị WordNest',
    shortLabel: 'Admin',
    badgeText: 'ADMIN',
    priceText: 'Nội bộ',
    allExamsUnlocked: true,
    staticExplanationFreeLimit: Number.POSITIVE_INFINITY,
    tutorQuotaLimit: SHARED_TIER_LIMITS.admin.textLimit,
    tutorQuotaPeriod: quotaPeriodToVi(SHARED_TIER_LIMITS.admin.period),
    aoedeQuotaLimit: SHARED_TIER_LIMITS.admin.ttsLimit,
    swGradeLimit: SHARED_TIER_LIMITS.admin.swGradeLimit,
    maxFsrsWords: Number.POSITIVE_INFINITY,
    maxCustomLessons: Number.POSITIVE_INFINITY,
    canUsePersonalGeminiKey: true,
    unlimitedCustomBuilder: true,
    clubCertificateBadge: true,
    maxActiveDevices: SHARED_TIER_LIMITS.admin.maxActiveDevices,
  },
};

export function resolveEffectivePlanTier(
  user:
    | (Pick<PublicAuthUser, 'role'> & {
        planTier?: PublicAuthUser['planTier'];
        planExpiresAt?: PublicAuthUser['planExpiresAt'];
      })
    | null
    | undefined,
  nowMs: number = Date.now()
): EffectivePlanTier {
  return resolveEffectivePlanTierCore(user, nowMs);
}

export function getPlanEntitlements(tier: EffectivePlanTier): PlanEntitlementSpec {
  return PLAN_ENTITLEMENTS[tier] || PLAN_ENTITLEMENTS.free;
}

export function canAccessExam(
  tier: EffectivePlanTier,
  examId: string,
  options?: { isCustomExam?: boolean }
): { allowed: boolean; requiredTier?: 'self_study'; reasonVi?: string } {
  const spec = getPlanEntitlements(tier);
  if (spec.allExamsUnlocked || options?.isCustomExam) {
    return { allowed: true };
  }
  if (FREE_SAMPLE_EXAM_IDS.has(examId)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    requiredTier: 'self_study',
    reasonVi:
      'Gói Trải Nghiệm mở miễn phí bộ đề mẫu TOEIC 450–550 · Bộ 1. Nâng cấp gói Tự Học (149k/năm) hoặc Gia Sư Pro để mở toàn bộ 14 Bộ Đề Thực Chiến (2.800 câu)!',
  };
}

/**
 * Checks whether a learner can view the full Tier-1 Static Explanation for a question.
 * `questionOrderInExam` is 1-based (1..100 within LC or RC).
 */
export function canViewStaticExplanation(
  tier: EffectivePlanTier,
  questionOrderInExam: number,
  options?: { isCustomExam?: boolean }
): { allowed: boolean; freePreviewLimit: number; reasonVi?: string } {
  const spec = getPlanEntitlements(tier);
  if (!Number.isFinite(spec.staticExplanationFreeLimit) || options?.isCustomExam) {
    return { allowed: true, freePreviewLimit: Number.POSITIVE_INFINITY };
  }
  const order = Math.max(1, Math.floor(questionOrderInExam));
  if (order <= spec.staticExplanationFreeLimit) {
    return { allowed: true, freePreviewLimit: spec.staticExplanationFreeLimit };
  }
  return {
    allowed: false,
    freePreviewLimit: spec.staticExplanationFreeLimit,
    reasonVi: `Gói Trải Nghiệm mở sẵn lời giải chi tiết ${spec.staticExplanationFreeLimit} câu đầu. Nâng cấp gói Tự Học (149k/năm) hoặc Gia Sư Pro để xem trọn 200/200 câu giải thích & bẫy đề!`,
  };
}

export function canAddFsrsWord(
  tier: EffectivePlanTier,
  currentWordCount: number
): { allowed: boolean; limit: number; reasonVi?: string } {
  const spec = getPlanEntitlements(tier);
  if (!Number.isFinite(spec.maxFsrsWords) || currentWordCount < spec.maxFsrsWords) {
    return { allowed: true, limit: spec.maxFsrsWords };
  }
  return {
    allowed: false,
    limit: spec.maxFsrsWords,
    reasonVi: `Gói Trải Nghiệm lưu tối đa ${spec.maxFsrsWords} từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn & mở trọn 2.000+ từ vựng có sẵn!`,
  };
}

export function canAddCustomLesson(
  tier: EffectivePlanTier,
  currentCustomLessonCount: number
): { allowed: boolean; limit: number; reasonVi?: string } {
  const spec = getPlanEntitlements(tier);
  if (!Number.isFinite(spec.maxCustomLessons) || currentCustomLessonCount < spec.maxCustomLessons) {
    return { allowed: true, limit: spec.maxCustomLessons };
  }
  return {
    allowed: false,
    limit: spec.maxCustomLessons,
    reasonVi: `Gói Trải Nghiệm tạo tối đa ${spec.maxCustomLessons} bài Nghe video YouTube. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!`,
  };
}
