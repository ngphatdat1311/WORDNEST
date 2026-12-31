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
    const rawScope = req.nextUrl?.searchParams?.get('scope') || 'all';
    const scope = rawScope === 'billing' || rawScope === 'content' ? rawScope : 'all';
    const includeBilling = canBilling && scope !== 'content';
    const includeContent = canContent && scope !== 'billing';
    const full = await buildAdminCommercialDashboard(Date.now(), {
      includeBilling,
      includeContent,
    });
    const dashboard = {
      ...full,
      revenue: includeBilling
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
      subscribers: includeBilling
        ? full.subscribers
        : {
            freeCount: 0,
            selfStudyCount: 0,
            proCount: 0,
            clubCount: 0,
          },
      orders: includeBilling ? full.orders : [],
      coupons: includeBilling ? full.coupons : [],
      waitlist: includeBilling ? full.waitlist : [],
      feedback: includeContent ? full.feedback : [],
      feedbackHotspots: includeContent ? full.feedbackHotspots : [],
    };
    return NextResponse.json(
      { ok: true, scope, dashboard },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/admin/commercial/dashboard]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể tải dữ liệu doanh thu thương mại.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
