import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { getAdminTelemetrySummary } from '@/lib/telemetry.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const summary = await getAdminTelemetrySummary();
    return NextResponse.json(summary, {
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đọc thống kê token & dung lượng DB.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
