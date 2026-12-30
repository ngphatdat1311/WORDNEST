import { NextRequest, NextResponse } from 'next/server';
import { ALL_ADMIN_SCOPES, hasAdminScope } from '@/lib/admin-rbac';
import { dbGetAdminOverview } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ALL_ADMIN_SCOPES);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const overview = await dbGetAdminOverview();
    const canSeeUsers = hasAdminScope(auth.user, ['support', 'class_ops', 'billing_ops']);
    const canSeeAudit = hasAdminScope(auth.user, ['sys_ops', 'support', 'owner']);
    return NextResponse.json(
      {
        ok: true,
        ...overview,
        users: canSeeUsers ? overview.users : [],
        auditLogs: canSeeAudit ? overview.auditLogs : [],
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/admin/overview]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Không thể tải tổng quan Database lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
