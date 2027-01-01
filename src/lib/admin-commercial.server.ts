import crypto from 'node:crypto';
import {
  dbFindUserById,
  dbListUsers,
  type PlanTier,
} from './auth-db.server.ts';
import {
  commercialCreateCoupon,
  commercialGetOrdersStats,
  commercialGrantSubscription,
  commercialListAllOrders,
  commercialListCoupons,
  commercialListQuestionFeedback,
  commercialListWaitlist,
  commercialUpdateQuestionFeedback,
  type CouponRecord,
  type FeedbackStatus,
  type OrderRecord,
  type QuestionFeedbackRecord,
  type WaitlistRecord,
} from './commercial-db.server.ts';
import { computeNextExpirationIso } from './payos.server.ts';
import { resolveEffectivePlanTier } from './plan-entitlements.ts';
import { getAdminTelemetrySummary } from './telemetry.server.ts';

export interface EnrichedAdminOrder extends OrderRecord {
  username: string;
  displayName: string;
  email: string | null;
}

export interface AdminCommercialDashboard {
  generatedAt: string;
  revenue: {
    todayVnd: number;
    last7dVnd: number;
    last30dVnd: number;
    allTimeVnd: number;
    paidOrdersCount: number;
    pendingOrdersCount: number;
    estimatedMonthlyAiCostVnd: number;
    actualAiCost30dVnd: number;
    aiCostSource: 'telemetry_30d' | 'reserve_model';
    estimatedNetMargin30dVnd: number;
  };
  subscribers: {
    totalUsers: number;
    freeCount: number;
    selfStudyCount: number;
    proCount: number;
    clubCount: number;
  };
  orders: EnrichedAdminOrder[];
  coupons: CouponRecord[];
  feedback: QuestionFeedbackRecord[];
  feedbackHotspots: Array<{
    key: string;
    examId: string;
    examTitle: string | null;
    questionNumber: number;
    openCount: number;
    totalCount: number;
  }>;
  waitlist: WaitlistRecord[];
}

export async function buildAdminCommercialDashboard(
  nowMs: number = Date.now(),
  options: { includeBilling?: boolean; includeContent?: boolean } = {}
): Promise<AdminCommercialDashboard> {
  const includeBilling = options.includeBilling !== false;
  const includeContent = options.includeContent !== false;
  const [users, orders, orderStats, coupons, feedback, waitlist, telemetrySummary] = await Promise.all([
    includeBilling ? dbListUsers(true) : Promise.resolve([]),
    includeBilling ? commercialListAllOrders({ limit: 300, offset: 0 }) : Promise.resolve([]),
    includeBilling
      ? commercialGetOrdersStats(nowMs)
      : Promise.resolve({
          todayVnd: 0,
          last7dVnd: 0,
          last30dVnd: 0,
          allTimeVnd: 0,
          paidOrdersCount: 0,
          pendingOrdersCount: 0,
        }),
    includeBilling ? commercialListCoupons() : Promise.resolve([]),
    includeContent ? commercialListQuestionFeedback() : Promise.resolve([]),
    includeBilling ? commercialListWaitlist() : Promise.resolve([]),
    includeBilling ? getAdminTelemetrySummary().catch(() => null) : Promise.resolve(null),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));

  let freeCount = 0;
  let selfStudyCount = 0;
  let proCount = 0;
  let clubCount = 0;
  for (const u of users) {
    if (u.role === 'admin') continue;
    const eff = resolveEffectivePlanTier(
      {
        role: u.role,
        planTier: u.planTier ?? 'free',
        planExpiresAt: u.planExpiresAt ?? null,
      },
      nowMs
    );
    if (eff === 'self_study') selfStudyCount += 1;
    else if (eff === 'pro') proCount += 1;
    else if (eff === 'club') clubCount += 1;
    else freeCount += 1;
  }

  // Revenue KPIs come from unbounded SQL aggregates (`orderStats`), staying 100% accurate past 300+ orders
  const {
    todayVnd,
    last7dVnd,
    last30dVnd,
    allTimeVnd,
    paidOrdersCount,
    pendingOrdersCount,
  } = orderStats;

  const enrichedOrders: EnrichedAdminOrder[] = orders.map((o) => {
    const owner = userMap.get(o.userId);
    return {
      ...o,
      username: owner?.username || 'unknown',
      displayName: owner?.displayName || 'Học viên',
      email: owner?.email ?? null,
    };
  });

  // Conservative blended AI cost model: ~8,500đ/month per active Pro/Club learner (200 Aoede + 400 Hoài My + Flash Lite)
  const estimatedMonthlyAiCostVnd = (proCount + clubCount) * 8_500;
  const telemetry30d = telemetrySummary?.tokens?.last30Days;
  const hasActualTelemetry = Boolean(telemetry30d && telemetry30d.requests > 0);
  const actualAiCost30dVnd = hasActualTelemetry
    ? Math.max(0, Math.round(telemetry30d?.estimatedCostVnd || 0))
    : 0;
  const aiCostSource: 'telemetry_30d' | 'reserve_model' = hasActualTelemetry
    ? 'telemetry_30d'
    : 'reserve_model';
  const effectiveAiCost30dVnd = hasActualTelemetry
    ? actualAiCost30dVnd
    : estimatedMonthlyAiCostVnd;
  const estimatedNetMargin30dVnd = last30dVnd - effectiveAiCost30dVnd;

  // Group question feedback hotspots ranked by open count
  const hotspotMap = new Map<
    string,
    {
      key: string;
      examId: string;
      examTitle: string | null;
      questionNumber: number;
      openCount: number;
      totalCount: number;
    }
  >();
  for (const fb of feedback) {
    const key = `${fb.examId}#${fb.questionNumber}`;
    const existing = hotspotMap.get(key) || {
      key,
      examId: fb.examId,
      examTitle: fb.examTitle,
      questionNumber: fb.questionNumber,
      openCount: 0,
      totalCount: 0,
    };
    existing.totalCount += 1;
    if (fb.status === 'open') existing.openCount += 1;
    hotspotMap.set(key, existing);
  }
  const feedbackHotspots = Array.from(hotspotMap.values()).sort(
    (a, b) => b.openCount - a.openCount || b.totalCount - a.totalCount
  );

  return {
    generatedAt: new Date(nowMs).toISOString(),
    revenue: {
      todayVnd,
      last7dVnd,
      last30dVnd,
      allTimeVnd,
      paidOrdersCount,
      pendingOrdersCount,
      estimatedMonthlyAiCostVnd,
      actualAiCost30dVnd,
      aiCostSource,
      estimatedNetMargin30dVnd,
    },
    subscribers: {
      totalUsers: freeCount + selfStudyCount + proCount + clubCount,
      freeCount,
      selfStudyCount,
      proCount,
      clubCount,
    },
    orders: enrichedOrders,
    coupons,
    feedback,
    feedbackHotspots,
    waitlist,
  };
}

export async function adminManualGrantPlan(params: {
  userId: string;
  planTier: PlanTier;
  durationDays: number;
  clubName?: string | null;
  actor: string;
  actorId: string;
}): Promise<{ expiresAt: string | null }> {
  const target = await dbFindUserById(params.userId);
  if (!target) {
    throw new Error('Không tìm thấy tài khoản học viên.');
  }
  const expiresAt =
    params.planTier === 'free'
      ? null
      : computeNextExpirationIso(
          target.planTier,
          target.planExpiresAt,
          params.planTier,
          Math.max(1, Math.min(3650, Math.round(params.durationDays || 30)))
        );

  await commercialGrantSubscription({
    userId: target.id,
    planTier: params.planTier,
    expiresAt,
    clubName: params.planTier === 'club' ? (params.clubName ?? target.clubName ?? null) : null,
    actor: params.actor,
    actorId: params.actorId,
  });

  return { expiresAt };
}

export async function adminGenerateClubCodeBatch(params: {
  prefix: string;
  count: number;
  clubName: string;
  durationDays: number;
  createdBy: string;
}): Promise<CouponRecord[]> {
  const cleanPrefix = String(params.prefix || 'CLB')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12) || 'CLB';
  const safeCount = Math.max(1, Math.min(100, Math.round(params.count || 10)));
  const safeDays = Math.max(1, Math.min(365, Math.round(params.durationDays || 30)));
  const cleanClub = String(params.clubName || '').trim().slice(0, 80) || 'CLB WordNest';

  const created: CouponRecord[] = [];
  for (let i = 0; i < safeCount; i++) {
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    const code = `${cleanPrefix}-${rand}`.slice(0, 30);
    const rec = await commercialCreateCoupon({
      code,
      kind: 'club_activation',
      discountValue: 100,
      grantPlanTier: 'club',
      grantDurationDays: safeDays,
      clubName: cleanClub,
      maxUses: 1,
      createdBy: params.createdBy,
    });
    created.push(rec);
  }
  return created;
}

export async function adminResolveQuestionFeedback(params: {
  id: string;
  status: FeedbackStatus;
  resolvedBy: string;
}): Promise<boolean> {
  return commercialUpdateQuestionFeedback(params);
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedLead = raw.replace(/^[\x00-\x20]+/, '');
  const needsNeutralize = /^[\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedLead);
  const safe = needsNeutralize ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildWaitlistCsv(items: WaitlistRecord[]): string {
  const header = ['Email', 'Họ tên', 'Mục tiêu', 'Nguồn', 'Ngày đăng ký'].map(escapeCsvCell).join(',');
  const rows = items.map((w) =>
    [w.email, w.fullName, w.targetTrack, w.source, w.createdAt].map(escapeCsvCell).join(',')
  );
  return `\uFEFF${[header, ...rows].join('\n')}`;
}
