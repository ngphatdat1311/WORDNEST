import type { PlanTier } from './auth-db.server.ts';
import { formatVnd } from './format.ts';
import { FREE_SAMPLE_EXAM_IDS, PLAN_ENTITLEMENTS } from './plan-entitlements.ts';
import { YOUTUBE_AI_DAILY_LIMITS } from './shared-entitlements-core.ts';
import {
  SHARED_BILLING_SKUS,
  type SharedBillingSkuId,
} from './shared-payos-core.ts';

export type BillingSkuId = SharedBillingSkuId;

export interface BillingSkuSpec {
  id: BillingSkuId;
  name: string;
  shortDesc: string;
  planTier: Exclude<PlanTier, 'free'>;
  durationDays: number;
  amountVnd: number;
  testOnly?: boolean;
}

/**
 * Canonical billing SKU catalog (Single Source of Truth across PayOS backend,
 * Cloudflare Worker `shared-payos-core.ts`, `/bang-gia`, `BillingCheckoutModal`,
 * legal pages, and OpenGraph image).
 */
export const BILLING_SKUS: Record<BillingSkuId, BillingSkuSpec> = {
  self_study_year: {
    ...SHARED_BILLING_SKUS.self_study_year,
    shortDesc: 'Mở 100% 14 Bộ Đề TOEIC (2.800 câu) + lời giải 4 lớp + 2.000+ từ vựng',
  },
  pro_month: {
    ...SHARED_BILLING_SKUS.pro_month,
    shortDesc: `Full Tự Học + ${PLAN_ENTITLEMENTS.pro.tutorQuotaLimit} lượt Cô My/${PLAN_ENTITLEMENTS.pro.tutorQuotaPeriod} (${PLAN_ENTITLEMENTS.pro.aoedeQuotaLimit} giọng Aoede)`,
  },
  pro_quarter: {
    ...SHARED_BILLING_SKUS.pro_quarter,
    shortDesc: 'Full Gia Sư Pro 90 ngày — tiết kiệm 14%',
  },
  pro_test_2k: {
    ...SHARED_BILLING_SKUS.pro_test_2k,
    shortDesc: 'Kiểm thử chuyển khoản thật VietQR tự động kích hoạt sau 5 giây',
  },
};

export const CLUB_PRICE_PER_MEMBER_VND = 39_000;
export const CLUB_MIN_MEMBERS = 20;

export interface B2bGroupPricingTier {
  id: 'group_small' | 'class_small' | 'semester_campus' | 'club_large';
  name: string;
  sizeLabel: string;
  priceText: string;
  unitLabel: string;
  highlight: string;
}

/**
 * Flexible group, classroom, campus semester, and large-club tiers (UX-602)
 * solving the hard 20-member floor while preserving `CLUB_MIN_MEMBERS` for 39k rate.
 */
export const B2B_GROUP_PRICING_TIERS: readonly B2bGroupPricingTier[] = [
  {
    id: 'group_small',
    name: 'Nhóm Bạn / Phòng KTX',
    sizeLabel: '3–5 thành viên',
    priceText: formatVnd(49_000),
    unitLabel: '/ người / tháng',
    highlight: 'Rủ bạn cùng phòng mua chung · Tiết kiệm rõ rệt so với lẻ · Kích hoạt mã nhóm 5 giây',
  },
  {
    id: 'class_small',
    name: 'Lớp Kèm Nhỏ / Gia Sư',
    sizeLabel: '10–19 học viên',
    priceText: formatVnd(45_000),
    unitLabel: '/ HV / tháng',
    highlight: 'Tặng Cổng Giáo viên /giao-vien, nhập CSV 0đ OTP & thu hồi/chuyển ghế linh hoạt',
  },
  {
    id: 'semester_campus',
    name: 'Gói Học Kỳ Đại Học',
    sizeLabel: 'Từ 15 sinh viên · 4 tháng',
    priceText: formatVnd(149_000),
    unitLabel: '/ SV / trọn kỳ 4 tháng',
    highlight: 'Khớp trọn 1 học kỳ luyện chuẩn đầu ra (~37k/tháng) · Xuất biên nhận thanh toán điện tử / chứng từ quyết toán Đoàn–Hội',
  },
  {
    id: 'club_large',
    name: 'CLB Tiếng Anh & Trung tâm',
    sizeLabel: `Từ ${CLUB_MIN_MEMBERS} thành viên`,
    priceText: formatVnd(CLUB_PRICE_PER_MEMBER_VND),
    unitLabel: '/ HV / tháng',
    highlight: 'Giảm ~20% so với gói nhóm nhỏ · In Tên & Logo CLB lên Thẻ Chứng Nhận HD + Live Mock Exam Event',
  },
] as const;

export const PRO_QUARTER_SAVINGS_PCT = Math.round(
  (1 - BILLING_SKUS.pro_quarter.amountVnd / (BILLING_SKUS.pro_month.amountVnd * 3)) * 100
);

export const PRO_QUARTER_MONTHLY_EQUIV_VND =
  Math.floor(BILLING_SKUS.pro_quarter.amountVnd / 3 / 100) * 100;

export const SELF_STUDY_MONTHLY_EQUIV_VND =
  Math.floor(BILLING_SKUS.self_study_year.amountVnd / 12 / 100) * 100;

/** Number of full TOEIC sample exam sets (LC + RC pair) unlocked in `FREE_SAMPLE_EXAM_IDS`. */
export const FREE_TOEIC_SAMPLE_SET_COUNT = new Set(
  Array.from(FREE_SAMPLE_EXAM_IDS)
    .filter((id) => id.startsWith('toeic-'))
    .map((id) => id.replace(/-(?:lc|rc)$/i, ''))
).size;

/** Number of Wave-2 IELTS sample exams unlocked in `FREE_SAMPLE_EXAM_IDS`. */
export const FREE_IELTS_SAMPLE_COUNT = Array.from(FREE_SAMPLE_EXAM_IDS).filter((id) =>
  id.startsWith('ielts-')
).length;

export function formatVndShortK(amountVnd: number): string {
  if (amountVnd >= 1000 && amountVnd % 1000 === 0) {
    return `${Math.round(amountVnd / 1000)}k`;
  }
  return formatVnd(amountVnd);
}

export interface CheckoutSkuOptionItem {
  id: BillingSkuId;
  title: string;
  priceText: string;
  subText: string;
  badge?: string;
}

export function getPublicCheckoutSkuOptions(): CheckoutSkuOptionItem[] {
  const pro = PLAN_ENTITLEMENTS.pro;
  return [
    {
      id: 'self_study_year',
      title: 'Tự Học · 12 tháng',
      priceText: formatVnd(BILLING_SKUS.self_study_year.amountVnd),
      subText: `Chỉ ~${formatVnd(SELF_STUDY_MONTHLY_EQUIV_VND)}/tháng · Full 14 Bộ Đề (2.800 câu) + lời giải + 2.000+ từ`,
      badge: '12 tháng',
    },
    {
      id: 'pro_month',
      title: 'Gia Sư Pro · 1 tháng',
      priceText: formatVnd(BILLING_SKUS.pro_month.amountVnd),
      subText: `Full Tự Học + ${pro.tutorQuotaLimit} lượt Cô My/${pro.tutorQuotaPeriod} (${pro.aoedeQuotaLimit} giọng Aoede)`,
    },
    {
      id: 'pro_quarter',
      title: 'Gia Sư Pro · 3 tháng',
      priceText: formatVnd(BILLING_SKUS.pro_quarter.amountVnd),
      subText: `Tiết kiệm ${PRO_QUARTER_SAVINGS_PCT}% (~${formatVnd(PRO_QUARTER_MONTHLY_EQUIV_VND)}/tháng) · Kèm ${pro.tutorQuotaLimit} lượt Cô My/${pro.tutorQuotaPeriod}`,
      badge: 'Phổ biến',
    },
  ];
}

export interface PricingPlanCardSpec {
  id: 'free' | 'self_study' | 'pro' | 'b2b';
  name: string;
  badge: string;
  price: string;
  unit: string;
  desc: string;
  cta: string;
  href: string;
  checkoutSku?: BillingSkuId;
  checkoutTab?: 'vietqr' | 'club';
  featured: boolean;
  features: string[];
}

export interface PricingComparisonRow {
  feature: string;
  free: string;
  selfStudy: string;
  pro: string;
  club: string;
}

/**
 * Derives all 4 pricing plan cards directly from `PLAN_ENTITLEMENTS`, `BILLING_SKUS`,
 * `FREE_SAMPLE_EXAM_IDS`, and `showIelts` (Single Source of Truth).
 */
export function getPricingPlanCards(
  proCycle: 'monthly' | 'quarterly',
  showIelts: boolean
): PricingPlanCardSpec[] {
  const free = PLAN_ENTITLEMENTS.free;
  const selfStudy = PLAN_ENTITLEMENTS.self_study;
  const pro = PLAN_ENTITLEMENTS.pro;
  const club = PLAN_ENTITLEMENTS.club;

  const proPrice =
    proCycle === 'monthly'
      ? formatVnd(BILLING_SKUS.pro_month.amountVnd)
      : formatVnd(BILLING_SKUS.pro_quarter.amountVnd);
  const proUnit =
    proCycle === 'monthly'
      ? '/ tháng'
      : `/ 3 tháng (chỉ ~${formatVnd(PRO_QUARTER_MONTHLY_EQUIV_VND)}/th)`;

  const proHoaiMyQuota = Math.max(0, pro.tutorQuotaLimit - pro.aoedeQuotaLimit);
  const freeSampleLine =
    showIelts && FREE_IELTS_SAMPLE_COUNT > 0
      ? `${FREE_TOEIC_SAMPLE_SET_COUNT} bộ Đề TOEIC 450–550 Bộ 1 (200 câu) & ${FREE_IELTS_SAMPLE_COUNT} đề IELTS mẫu`
      : `${FREE_TOEIC_SAMPLE_SET_COUNT} bộ Đề Thực Chiến mẫu TOEIC 450–550 · Bộ 1 (200 câu Nghe + Đọc)`;

  const proFeatures: string[] = [
    'Toàn bộ quyền lợi của gói Tự Học',
    'Bấm học ngay — không cần cài đặt thêm bất kỳ khóa nào',
    `${pro.tutorQuotaLimit} lượt hỏi Cô My 1-1/${pro.tutorQuotaPeriod} (${pro.aoedeQuotaLimit} giọng Aoede + ${proHoaiMyQuota} Hoài My)`,
    'Báo cáo điểm yếu 7 Part TOEIC & Dự báo điểm 990',
    `Thẻ Chứng Nhận thành tích HD · Đồng bộ ${pro.maxActiveDevices} thiết bị`,
  ];
  if (pro.swGradeLimit > 0) {
    proFeatures.splice(
      3,
      0,
      showIelts
        ? `${pro.swGradeLimit} lượt chấm TOEIC & IELTS Nói & Viết/tháng`
        : `${pro.swGradeLimit} lượt chấm TOEIC Nói & Viết/tháng`
    );
  }

  return [
    {
      id: 'free',
      name: free.shortLabel,
      badge: 'Miễn phí trọn đời',
      price: free.priceText,
      unit: 'không cần thẻ',
      desc: 'Làm quen kho đề chuẩn và cách học từ vựng gắn với bài thi.',
      cta: 'Bắt đầu miễn phí',
      href: '/?app=1',
      featured: false,
      features: [
        freeSampleLine,
        `Giải thích chi tiết tiếng Việt ${free.staticExplanationFreeLimit} câu đầu mỗi đề`,
        `Sổ từ FSRS tối đa ${free.maxFsrsWords} từ & tối đa ${free.maxCustomLessons} bài Nghe chép riêng`,
        `${free.tutorQuotaLimit} lượt hỏi Cô My/${free.tutorQuotaPeriod} (${free.aoedeQuotaLimit} giọng Aoede)`,
        `Đồng bộ tối đa ${free.maxActiveDevices} thiết bị cùng lúc`,
      ],
    },
    {
      id: 'self_study',
      name: selfStudy.shortLabel,
      badge: 'Tiết kiệm cả năm',
      price: formatVnd(BILLING_SKUS.self_study_year.amountVnd),
      unit: `/ năm (~${formatVnd(SELF_STUDY_MONTHLY_EQUIV_VND)}/th)`,
      desc: 'Dành cho bạn tự ôn TOEIC nghiêm túc, muốn mở trọn vẹn kho đề và lời giải.',
      cta: 'Thanh toán VietQR ngay',
      href: '/?app=1',
      checkoutSku: 'self_study_year',
      checkoutTab: 'vietqr',
      featured: false,
      features: [
        'Mở 100% 14 Bộ Đề Thực Chiến TOEIC (2.800 câu · 450 → 990)',
        'Mở 100% lời giải chi tiết tiếng Việt 200/200 câu mỗi bộ',
        'Không giới hạn Đi chợ tự lắp đề (373 câu), Sổ từ FSRS & lưu không giới hạn bài Nghe chép (bóc băng AI YouTube theo hạn mức hằng ngày)',
        `${selfStudy.tutorQuotaLimit} lượt hỏi Cô My/${selfStudy.tutorQuotaPeriod} + tùy chọn gắn khóa Gemini cá nhân`,
        `Đồng bộ tối đa ${selfStudy.maxActiveDevices} thiết bị cùng lúc`,
      ],
    },
    {
      id: 'pro',
      name: pro.shortLabel,
      badge: 'Gói trọng tâm',
      price: proPrice,
      unit: proUnit,
      desc: 'Có Cô My đồng hành 1-1 bằng giọng nói tự nhiên & phân tích điểm yếu 7 Part.',
      cta: 'Mua Gia Sư Pro (VietQR)',
      href: '/?app=1',
      checkoutSku: proCycle === 'monthly' ? 'pro_month' : 'pro_quarter',
      checkoutTab: 'vietqr',
      featured: true,
      features: proFeatures,
    },
    {
      id: 'b2b',
      name: 'Lớp Học & CLB',
      badge: `Từ ${CLUB_MIN_MEMBERS} thành viên`,
      price: formatVnd(CLUB_PRICE_PER_MEMBER_VND),
      unit: '/ học viên / tháng',
      desc: 'Giải pháp tiết kiệm cho CLB Tiếng Anh Đại học và lớp ôn thi.',
      cta: 'Nhập mã kích hoạt CLB',
      href: '/huong-dan',
      checkoutSku: 'pro_month',
      checkoutTab: 'club',
      featured: false,
      features: [
        `Tài khoản Lớp/CLB (${club.tutorQuotaLimit} lượt Cô My/${club.tutorQuotaPeriod} · ${club.aoedeQuotaLimit} giọng Aoede · ${club.swGradeLimit} chấm Nói/Viết)`,
        'Miễn phí tài khoản cho Ban Chủ Nhiệm & Giáo viên',
        'Cấp mã kích hoạt nhanh theo danh sách lớp · Thẻ chứng nhận tên CLB',
        `Đồng bộ tối đa ${club.maxActiveDevices} thiết bị · Hỗ trợ thi thử đầu vào`,
      ],
    },
  ];
}

/**
 * Derives comparison table rows directly from `PLAN_ENTITLEMENTS` & `FREE_SAMPLE_EXAM_IDS`.
 * When `showIelts === false`, strictly omits Wave-2 IELTS Speaking/Writing claims.
 */
export function getPricingComparisonRows(showIelts: boolean): PricingComparisonRow[] {
  const free = PLAN_ENTITLEMENTS.free;
  const selfStudy = PLAN_ENTITLEMENTS.self_study;
  const pro = PLAN_ENTITLEMENTS.pro;
  const club = PLAN_ENTITLEMENTS.club;

  const freeSampleCell =
    showIelts && FREE_IELTS_SAMPLE_COUNT > 0
      ? `${FREE_TOEIC_SAMPLE_SET_COUNT} bộ TOEIC + ${FREE_IELTS_SAMPLE_COUNT} đề IELTS`
      : `${FREE_TOEIC_SAMPLE_SET_COUNT} bộ mẫu (200 câu)`;

  const rows: PricingComparisonRow[] = [
    {
      feature: 'Kho Đề Thực Chiến WordNest',
      free: freeSampleCell,
      selfStudy: 'Toàn bộ (14 bộ · 2.800 câu)',
      pro: 'Toàn bộ (14 bộ · 2.800 câu)',
      club: 'Toàn bộ (14 bộ · 2.800 câu)',
    },
    {
      feature: 'Lời giải chi tiết tiếng Việt',
      free: `${free.staticExplanationFreeLimit} câu đầu/đề`,
      selfStudy: '100% (200/200 câu)',
      pro: '100% (200/200 câu)',
      club: '100% (200/200 câu)',
    },
    {
      feature: 'Đi chợ tự lắp đề & Ôn từ trước khi thi',
      free: free.unlimitedCustomBuilder ? 'Không giới hạn' : 'Cơ bản',
      selfStudy: selfStudy.unlimitedCustomBuilder ? 'Không giới hạn' : 'Cơ bản',
      pro: pro.unlimitedCustomBuilder ? 'Không giới hạn' : 'Cơ bản',
      club: club.unlimitedCustomBuilder ? 'Không giới hạn' : 'Cơ bản',
    },
    {
      feature: 'Sổ từ vựng FSRS v5',
      free: `Tối đa ${free.maxFsrsWords} từ`,
      selfStudy: 'Không giới hạn',
      pro: 'Không giới hạn',
      club: 'Không giới hạn',
    },
    {
      feature: 'Bài Nghe chép riêng (YouTube / MP3)',
      free: `Tối đa ${free.maxCustomLessons} bài`,
      selfStudy: `Lưu không giới hạn (${YOUTUBE_AI_DAILY_LIMITS.self_study} lượt bóc băng AI/ngày)`,
      pro: `Lưu không giới hạn (${YOUTUBE_AI_DAILY_LIMITS.pro} lượt bóc băng AI/ngày)`,
      club: `Lưu không giới hạn (${YOUTUBE_AI_DAILY_LIMITS.club} lượt bóc băng AI/ngày)`,
    },
    {
      feature: 'Hỏi Gia sư Cô My 1-1',
      free: `${free.tutorQuotaLimit} lượt / ${free.tutorQuotaPeriod}`,
      selfStudy: `${selfStudy.tutorQuotaLimit} lượt / ${selfStudy.tutorQuotaPeriod}`,
      pro: `${pro.tutorQuotaLimit} lượt / ${pro.tutorQuotaPeriod}`,
      club: `${club.tutorQuotaLimit} lượt / ${club.tutorQuotaPeriod}`,
    },
    {
      feature: 'Giọng Cô My Aoede tự nhiên',
      free: free.aoedeQuotaLimit > 0 ? `${free.aoedeQuotaLimit} lượt / ${free.tutorQuotaPeriod}` : 'Giọng Hoài My',
      selfStudy: selfStudy.aoedeQuotaLimit > 0 ? `${selfStudy.aoedeQuotaLimit} lượt / ${selfStudy.tutorQuotaPeriod}` : 'Giọng Hoài My (hoặc khóa Gemini cá nhân)',
      pro: `${pro.aoedeQuotaLimit} lượt / ${pro.tutorQuotaPeriod}`,
      club: `${club.aoedeQuotaLimit} lượt / ${club.tutorQuotaPeriod}`,
    },
    {
      feature: 'Gắn khóa Gemini cá nhân',
      free: free.canUsePersonalGeminiKey ? 'Có' : 'Không',
      selfStudy: selfStudy.canUsePersonalGeminiKey ? 'Có' : 'Không',
      pro: pro.canUsePersonalGeminiKey ? 'Có' : 'Không',
      club: club.canUsePersonalGeminiKey ? 'Có' : 'Không',
    },
    {
      feature: 'Số thiết bị đăng nhập đồng thời',
      free: `${free.maxActiveDevices} thiết bị`,
      selfStudy: `${selfStudy.maxActiveDevices} thiết bị`,
      pro: `${pro.maxActiveDevices} thiết bị`,
      club: `${club.maxActiveDevices} thiết bị`,
    },
  ];

  rows.splice(rows.length - 1, 0, {
    feature: showIelts ? 'Chấm điểm TOEIC & IELTS Nói & Viết' : 'Chấm điểm TOEIC Nói & Viết',
    free: free.swGradeLimit > 0 ? `${free.swGradeLimit} lượt / tháng` : '—',
    selfStudy: selfStudy.swGradeLimit > 0 ? `${selfStudy.swGradeLimit} lượt / tháng` : '—',
    pro: pro.swGradeLimit > 0 ? `${pro.swGradeLimit} lượt / tháng` : '—',
    club: club.swGradeLimit > 0 ? `${club.swGradeLimit} lượt / tháng` : '—',
  });

  return rows;
}
