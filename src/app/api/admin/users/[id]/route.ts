import { NextRequest, NextResponse } from 'next/server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
  type AdminIdempotencyClaim,
} from '@/lib/admin-idempotency.server';
import {
  formatAdminAuditDetail,
  hasAdminScope,
  isAdminOwner,
  sanitizeAuditText,
  validateAdminReason,
  type AdminScope,
} from '@/lib/admin-rbac';
import {
  CloudGatewayHttpError,
  dbDeleteUser,
  dbFindUserByEmail,
  dbFindUserById,
  dbRecordAuditEvent,
  dbUpdateUser,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  normalizeEmail,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  toPublicUser,
  type UserRole,
} from '@/lib/auth-db.server';
import { ADMIN_SESSION_MAX_TTL_SEC } from '@/lib/auth/auth-storage.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAdminScope,
  shouldUseSecureCookie,
} from '@/lib/auth-session.server';
import { commercialListUserOrders } from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { listTeacherClassesRawLocal } from '@/lib/teacher-portal-db.server';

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
      email?: string | null;
      emailVerified?: boolean;
      resetTwoFactor?: boolean;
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

    const touchesSecurityReset = body?.resetTwoFactor === true || body?.emailVerified !== undefined;
    if (touchesSecurityReset && !isAdminOwner(auth.user)) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: existingTarget.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối thao tác bảo mật (xác thực Email / gỡ 2FA) cho @${existingTarget.username} (chỉ Chủ hệ thống được phép).`,
          reason: auditReason,
        }),
      });
      return NextResponse.json(
        {
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền xác thực Email thủ công hoặc gỡ 2FA khẩn cấp.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let normalizedNextEmail: string | null | undefined = undefined;
    if (body?.email !== undefined) {
      const trimmedEmail = body.email === null ? '' : String(body.email).trim();
      if (!trimmedEmail) {
        normalizedNextEmail = null;
      } else {
        const cleanEmail = normalizeEmail(trimmedEmail);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return NextResponse.json(
            { error: 'Địa chỉ Email không đúng định dạng.' },
            { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        const dup = await dbFindUserByEmail(cleanEmail);
        if (dup && dup.id !== existingTarget.id) {
          return NextResponse.json(
            { error: `Email "${cleanEmail}" đã được sử dụng bởi tài khoản @${dup.username}.` },
            { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        normalizedNextEmail = cleanEmail;
      }
    }

    const currentDeviceId =
      auth.deviceId || req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || undefined;
    const updated = await dbUpdateUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      displayName: body?.displayName,
      role: body?.role,
      disabled: body?.disabled,
      mustChangePassword: body?.mustChangePassword,
      newPassword: body?.newPassword,
      email: normalizedNextEmail,
      emailVerified: typeof body?.emailVerified === 'boolean' ? body.emailVerified : undefined,
      resetTwoFactor: body?.resetTwoFactor === true ? true : undefined,
      adminScopes: body?.adminScopes,
      reason: auditReason || undefined,
      deviceId: currentDeviceId,
    });
    const res = NextResponse.json({ ok: true, user: toPublicUser(updated) }, { headers: PRIVATE_NO_STORE_HEADERS });
    if (updated._refreshedSessionToken) {
      const cookieMaxAge =
        updated.role === 'admin'
          ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
          : SESSION_REMEMBER_TTL_SEC;
      res.cookies.set(SESSION_COOKIE_NAME, updated._refreshedSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        maxAge: cookieMaxAge,
      });
    }
    return res;
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể cập nhật tài khoản.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'update_user',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Cập nhật tài khoản thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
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

  let claim: AdminIdempotencyClaim | null = null;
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
    claim = await claimAdminIdempotencyDistributed({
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

    // Local-file parity for P0 non-destructive hard-delete guard (D1 mode enforces this inside Worker)
    if (getStorageMode() === 'local_file') {
      const target = await dbFindUserById(id);
      if (target) {
        const [userOrders, localClasses] = await Promise.all([
          commercialListUserOrders(target.id).catch(() => []),
          listTeacherClassesRawLocal().catch(() => []),
        ]);
        const ownedClasses = localClasses.filter((c) => c.ownerUserId === target.id).length;
        const activeClassSeats = localClasses.reduce(
          (acc, c) => acc + c.members.filter((m) => m.status === 'active' && m.userId === target.id).length,
          0
        );
        const reasons: string[] = [];
        if (userOrders.length > 0) reasons.push(`${userOrders.length} đơn hàng thanh toán`);
        if (ownedClasses > 0) reasons.push(`${ownedClasses} lớp học đang quản lý`);
        if (activeClassSeats > 0) reasons.push(`${activeClassSeats} ghế lớp học đang hoạt động`);
        if (reasons.length > 0) {
          await claim.release();
          const blockMsg = `Không thể xóa cứng tài khoản @${target.username} vì còn gắn với ${reasons.join(', ')}. Hãy dùng chức năng "Tạm khóa tài khoản" để bảo toàn lịch sử đối soát và dữ liệu lớp học.`;
          await dbRecordAuditEvent({
            actor: auth.user.username,
            action: 'delete_user',
            target: target.username,
            detail: formatAdminAuditDetail({
              result: 'denied',
              summary: `Chặn xóa cứng @${target.username} do còn dữ liệu cần bảo toàn (${reasons.join(', ')}).`,
              reason: auditReason,
            }),
          });
          return NextResponse.json(
            {
              ok: false,
              code: 'USER_DELETE_PROTECTED_DATA',
              error: blockMsg,
              protectedCounts: { orders: userOrders.length, ownedClasses, activeClassSeats },
            },
            { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
      }
    }

    await dbDeleteUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      reason: auditReason,
    });
    const responseBody = { ok: true };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const isProtectedConflict = err instanceof CloudGatewayHttpError && err.status === 409;
    const safe = resolveSafeApiError(err, 'Không thể xóa tài khoản.', {
      allowDomainMessage: true,
      domainStatus: isProtectedConflict ? 409 : 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'delete_user',
      target: id,
      detail: formatAdminAuditDetail({
        result: isProtectedConflict ? 'denied' : 'failed',
        summary: isProtectedConflict
          ? `Chặn xóa cứng tài khoản do còn dữ liệu cần bảo toàn (${safe.message}).`
          : `Xóa tài khoản thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      {
        error: safe.message,
        ...(isProtectedConflict ? { code: 'USER_DELETE_PROTECTED_DATA' } : {}),
      },
      { status: isProtectedConflict ? 409 : safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
