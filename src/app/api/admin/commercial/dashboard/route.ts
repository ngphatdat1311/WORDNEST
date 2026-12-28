import { NextRequest, NextResponse } from 'next/server';
import { buildAdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { hasAdminScope } from '@/lib/admin-rbac';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ['billing_ops', 'content_ops']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const canBilling = hasAdminScope(auth.user, 'billing_ops');
    const canContent = hasAdminScope(auth.user, 'content_ops');
    const full = await buildAdminCommercialDashboard(Date.now(), {
      includeBilling: canBilling,
      includeContent: canContent,
    });
    const dashboard = {
      ...full,
      revenue: canBilling
        ? full.revenue
        : {
            todayVnd: 0,
            last7dVnd: 0,
            last30dVnd: 0,
            allTimeVnd: 0,
            paidOrdersCount: 0,
            pendingOrdersCount: 0,
            estimatedMonthlyAiCostVnd: 0,
            estimatedNetMargin30dVnd: 0,
          },
      subscribers: canBilling
        ? full.subscribers
        : {
            freeCount: 0,
            selfStudyCount: 0,
            proCount: 0,
            clubCount: 0,
          },
      orders: canBilling ? full.orders : [],
      coupons: canBilling ? full.coupons : [],
      waitlist: canBilling ? full.waitlist : [],
      feedback: canContent ? full.feedback : [],
      feedbackHotspots: canContent ? full.feedbackHotspots : [],
    };
    return NextResponse.json({ ok: true, dashboard }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[GET /api/admin/commercial/dashboard]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể tải dữ liệu doanh thu thương mại.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
