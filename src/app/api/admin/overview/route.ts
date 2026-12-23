import { NextRequest, NextResponse } from 'next/server';
import { dbGetAdminOverview } from '@/lib/auth-db.server';
import { requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const overview = await dbGetAdminOverview();
    return NextResponse.json({ ok: true, ...overview });
  } catch (err) {
    console.error('[GET /api/admin/overview]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải tổng quan Database.' },
      { status: 500 }
    );
  }
}
