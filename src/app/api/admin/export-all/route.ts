import { NextRequest, NextResponse } from 'next/server';
import { dbExportFullSnapshot } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, 'owner', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'export_all_db',
  });
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const snapshot = await dbExportFullSnapshot(auth.user.username);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="wordnest-db-backup-${stamp}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xuất toàn bộ Database.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
