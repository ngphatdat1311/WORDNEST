import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { dbExportFullSnapshot } from '@/lib/auth-db.server';
import { SNAPSHOT_BACKUP_SCOPE } from '@/lib/auth/auth-progress.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, 'owner', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'export_all_db',
  });
  if (auth.errorResponse) return auth.errorResponse;
  const rl = checkApiRateLimit(API_RATE_LIMITS.adminExport, auth.user.id);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn xuất dữ liệu quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }
  try {
    const rawLimit = req.nextUrl.searchParams.get('limit');
    const rawOffset = req.nextUrl.searchParams.get('offset');
    const limit = rawLimit !== null ? Number(rawLimit) : undefined;
    const offset = rawOffset !== null ? Number(rawOffset) : undefined;
    const snapshot = await dbExportFullSnapshot(auth.user.username, {
      ...(limit !== undefined && Number.isFinite(limit) ? { limit } : {}),
      ...(offset !== undefined && Number.isFinite(offset) ? { offset } : {}),
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="wordnest-learner-snapshot-${stamp}.json"`,
        'X-WordNest-Backup-Scope': SNAPSHOT_BACKUP_SCOPE,
      },
    });
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể xuất bản sao lưu snapshot.');
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
