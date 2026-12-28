import { NextRequest, NextResponse } from 'next/server';
import { claimAdminIdempotency, extractIdempotencyKey } from '@/lib/admin-idempotency.server';
import {
  formatAdminAuditDetail,
  hasAdminScope,
  isAdminOwner,
  sanitizeAuditText,
  validateAdminReason,
  type AdminScope,
} from '@/lib/admin-rbac';
import {
  dbDeleteUser,
  dbFindUserById,
  dbRecordAuditEvent,
  dbUpdateUser,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  toPublicUser,
  UserRole,
} from '@/lib/auth-db.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAdminScope,
  shouldUseSecureCookie,
} from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminScope(req, 'support');
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;
  let auditReason = '';
  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Dữ liệu yêu cầu quá lớn.' : 'Dữ liệu JSON không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      displayName?: string;
      role?: UserRole;
      disabled?: boolean;
      mustChangePassword?: boolean;
      newPassword?: string;
      adminScopes?: AdminScope[];
      reason?: string;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text);
    } catch {
      body = null;
    }
    auditReason = sanitizeAuditText(body?.reason ?? req.headers.get('x-admin-reason') ?? '', 180);

    const existingTarget = await dbFindUserById(id);
    if (!existingTarget) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const isSelf = auth.user.id === existingTarget.id;
    const touchesAdminPrivilege =
      existingTarget.role === 'admin' ||
      body?.role === 'admin' ||
      body?.adminScopes !== undefined;
    const isSelfNonRoleEdit = isSelf && body?.role === undefined && body?.adminScopes === undefined;

    if (touchesAdminPrivilege && !isSelfNonRoleEdit && !isAdminOwner(auth.user)) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: existingTarget.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối sửa tài khoản/nhóm quyền Admin đối với @${existingTarget.username} (chỉ Chủ hệ thống được phép).`,
          reason: auditReason,
        }),
      });
      return NextResponse.json(
        {
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền chỉnh sửa tài khoản Admin hoặc phân quyền quản trị.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const changesEducatorRole =
      body?.role !== undefined &&
      body.role !== existingTarget.role &&
      (body.role === 'teacher' ||
        body.role === 'club_leader' ||
        existingTarget.role === 'teacher' ||
        existingTarget.role === 'club_leader');
    if (changesEducatorRole && !hasAdminScope(auth.user, ['owner', 'class_ops'])) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: existingTarget.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối đổi vai trò Giáo viên/CLB cho @${existingTarget.username} (cần quyền Quản lý lớp học hoặc Chủ hệ thống).`,
          reason: auditReason,
        }),
      });
      return NextResponse.json(
        {
          error:
            'Chỉ Chủ hệ thống hoặc Quản lý lớp học mới có quyền nâng/hạ vai trò Giáo viên hoặc Chủ nhiệm CLB.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const updated = await dbUpdateUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      displayName: body?.displayName,
      role: body?.role,
      disabled: body?.disabled,
      mustChangePassword: body?.mustChangePassword,
      newPassword: body?.newPassword,
      adminScopes: body?.adminScopes,
      reason: auditReason || undefined,
    });
    const res = NextResponse.json({ ok: true, user: toPublicUser(updated) }, { headers: PRIVATE_NO_STORE_HEADERS });
    if (updated._refreshedSessionToken) {
      res.cookies.set(SESSION_COOKIE_NAME, updated._refreshedSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.';
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'update_user',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Cập nhật tài khoản thất bại (${msg}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { error: msg },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, 'owner', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `delete_user:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  let claim: ReturnType<typeof claimAdminIdempotency> | null = null;
  let auditReason = '';
  try {
    let body: { reason?: string; idempotencyKey?: string } | null = null;
    const rawBody = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (rawBody.ok && rawBody.text.trim()) {
      try {
        body = JSON.parse(rawBody.text) as { reason?: string; idempotencyKey?: string };
      } catch {
        body = null;
      }
    }

    const reasonCheck = validateAdminReason(
      body?.reason ?? req.headers.get('x-admin-reason'),
      { required: true, minLen: 5, maxLen: 200 }
    );
    if (!reasonCheck.ok) {
      return NextResponse.json(
        { error: reasonCheck.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditReason = reasonCheck.reason;

    const idemKey = extractIdempotencyKey(req.headers, body?.idempotencyKey);
    claim = claimAdminIdempotency({
      actorId: auth.user.id,
      scope: `admin_delete_user:${id}`,
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { error: 'Yêu cầu xóa tài khoản đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    await dbDeleteUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      reason: auditReason,
    });
    const responseBody = { ok: true };
    claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') claim.release();
    const msg = err instanceof Error ? err.message : 'Không thể xóa tài khoản.';
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'delete_user',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Xóa tài khoản thất bại (${msg}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { error: msg },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
