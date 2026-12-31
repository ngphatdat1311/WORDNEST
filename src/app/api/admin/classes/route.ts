import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail, validateAdminReason } from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import {
  deleteTeacherClassroomByAdmin,
  listTeacherClasses,
} from '@/lib/teacher-portal-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ['class_ops', 'owner'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_classes_list',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const classes = await listTeacherClasses(auth.user.id, true);
    const summary = classes.map((c) => ({
      id: c.id,
      name: c.name,
      clubName: c.clubName,
      joinCode: c.joinCode,
      ownerUserId: c.ownerUserId,
      ownerName: c.ownerName,
      seatLimit: c.seatLimit,
      activeMembersCount: c.members.filter((m) => m.status === 'active').length,
      revokedMembersCount: c.members.filter((m) => m.status === 'revoked').length,
      assignmentsCount: c.assignments.length,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
    return NextResponse.json(
      { ok: true, classes: summary, total: summary.length },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể tải danh sách lớp học / CLB.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminScope(req, ['class_ops', 'owner'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_class_delete',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as { classId?: string; reason?: string };
    const classId = String(body.classId || '').trim();
    if (!classId) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu mã lớp học cần xóa.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const reasonCheck = validateAdminReason(body.reason ?? req.headers.get('x-admin-reason'), {
      required: true,
      minLen: 5,
      maxLen: 200,
    });
    if (!reasonCheck.ok) {
      return NextResponse.json(
        { ok: false, error: reasonCheck.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await deleteTeacherClassroomByAdmin(classId);
    if (!result.deleted) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy lớp học cần xóa.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_class_delete',
      target: classId,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Đã xóa lớp học "${result.className || classId}".`,
        reason: reasonCheck.reason,
      }),
    });

    return NextResponse.json(
      { ok: true, deleted: true, classId, message: `Đã xóa lớp "${result.className || classId}".` },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể xóa lớp học lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
