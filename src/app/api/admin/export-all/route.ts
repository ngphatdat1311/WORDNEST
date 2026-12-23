import { NextRequest, NextResponse } from 'next/server';
import { dbExportFullSnapshot } from '@/lib/auth-db.server';
import { requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const snapshot = await dbExportFullSnapshot(auth.user.username);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="wordnest-db-backup-${stamp}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xuất toàn bộ Database.' },
      { status: 500 }
    );
  }
}
