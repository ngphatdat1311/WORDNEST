import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { commercialGetSchemaSummary } from '@/lib/commercial-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const summary = await commercialGetSchemaSummary(auth.user.id);
    return NextResponse.json(
      { ok: true, ...summary },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/admin/commercial-health]', err);
    return NextResponse.json(
      { error: 'Không thể kiểm tra trạng thái cơ sở dữ liệu thương mại.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
