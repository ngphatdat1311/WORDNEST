import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialDeleteWaitlistEntry } from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_waitlist_delete',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    let id = req.nextUrl.searchParams.get('id')?.trim() || '';
    if (!id) {
      const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
      if (raw.ok && raw.text.trim()) {
        const body = JSON.parse(raw.text) as { id?: string };
        id = String(body.id || '').trim();
      }
    }
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu mã mục Waitlist cần xóa.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await commercialDeleteWaitlistEntry(id);
    if (!result.deleted) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy email này trong danh sách chờ.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_waitlist_delete',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Đã xóa mục Waitlist #${id}.`,
      }),
    });

    return NextResponse.json(
      { ok: true, deleted: true, id, message: 'Đã xóa khỏi danh sách chờ.' },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể xóa mục danh sách chờ.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
