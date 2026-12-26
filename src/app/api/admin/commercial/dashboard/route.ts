import { NextRequest, NextResponse } from 'next/server';
import { buildAdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const dashboard = await buildAdminCommercialDashboard();
    return NextResponse.json({ ok: true, dashboard }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[GET /api/admin/commercial/dashboard]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể tải dữ liệu doanh thu thương mại.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
