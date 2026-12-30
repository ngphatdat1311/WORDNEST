import { NextRequest, NextResponse } from 'next/server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
  type AdminIdempotencyClaim,
} from '@/lib/admin-idempotency.server';
import {
  formatAdminAuditDetail,
  isAdminOwner,
  validateAdminReason,
} from '@/lib/admin-rbac';
import {
  dbFindUserById,
  dbListUserDevices,
  dbRecordAuditEvent,
  dbRevokeAllUserDevices,
  dbRevokeUserDevice,
  type UserDeviceRecord,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

/**
 * Strips any internal/extra columns so Admin device views ONLY ever expose
 * minimal troubleshooting metadata — never tokens, hashes, or session secrets.
 */
function toMinimalAdminDeviceView(d: UserDeviceRecord) {
  return {
    id: d.id,
    deviceLabel: d.deviceLabel,
    browser: d.browser,
    os: d.os,
    lastActiveAt: d.lastActiveAt,
    createdAt: d.createdAt,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, 'support', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_devices:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const target = await dbFindUserById(id);
    if (!target) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (target.role === 'admin' && target.id !== auth.user.id && !isAdminOwner(auth.user)) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: target.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối xem danh sách thiết bị của tài khoản Admin @${target.username} (chỉ Chủ hệ thống được phép).`,
        }),
      });
      return NextResponse.json(
        {
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền xem thiết bị của tài khoản Admin khác.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const devices = await dbListUserDevices(target.id, { asAdmin: true });
    if (target.id !== auth.user.id) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_device_list',
        target: target.username,
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: `Xem danh sách thiết bị đang đăng nhập của @${target.username} (${devices.length} thiết bị).`,
        }),
      });
    }

    const isTargetAdmin = target.role === 'admin';
    const canForceRevokeSessions =
      !isTargetAdmin || isAdminOwner(auth.user) || target.id === auth.user.id;
    return NextResponse.json(
      {
        ok: true,
        userId: target.id,
        username: target.username,
        role: target.role,
        canForceRevokeSessions,
        sessionPolicyNote: isTargetAdmin
          ? 'Phiên tài khoản Admin được theo dõi tối đa 10 thiết bị (hiệu lực tối đa 24 giờ/phiên). Chủ hệ thống (Owner) hoặc chính tài khoản Admin đó có thể thu hồi thiết bị ngay lập tức.'
          : 'Mỗi phiên học viên/giáo viên/CLB đều kiểm tra danh sách thiết bị theo thời gian thực. Thu hồi thiết bị sẽ đăng xuất máy đó ngay ở yêu cầu tiếp theo mà không ảnh hưởng các máy khác.',
        devices: devices.map(toMinimalAdminDeviceView),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể tải danh sách thiết bị.');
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
  const auth = await requireAdminScope(req, 'support', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_devices_revoke:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  let claim: AdminIdempotencyClaim | null = null;
  let auditAction = 'admin_device_revoke';
  let auditTarget = id;
  let auditReason = '';

  try {
    const target = await dbFindUserById(id);
    if (!target) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditTarget = target.username;

    // SEC-01: Allow Owner to revoke sessions on any Admin account AND allow any Admin to self-revoke
    // their own other/all sessions, while still blocking non-owner Admins from touching other Admins/Owner.
    if (target.role === 'admin' && target.id !== auth.user.id && !isAdminOwner(auth.user)) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: target.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối đăng xuất thiết bị tài khoản Admin @${target.username} (chỉ Chủ hệ thống được phép).`,
        }),
      });
      return NextResponse.json(
        {
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền thao tác thiết bị của tài khoản Admin khác.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const rawBody = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      deviceId?: string;
      revokeAll?: boolean;
      reason?: string;
      idempotencyKey?: string;
    } | null = null;
    if (rawBody.text.trim()) {
      try {
        body = JSON.parse(rawBody.text) as {
          deviceId?: string;
          revokeAll?: boolean;
          reason?: string;
          idempotencyKey?: string;
        };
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

    const revokeAll = Boolean(body?.revokeAll);
    const deviceId = String(body?.deviceId || '').trim();
    if (!revokeAll && !deviceId) {
      return NextResponse.json(
        { error: 'Cần chọn một thiết bị cụ thể hoặc bật tùy chọn đăng xuất tất cả thiết bị.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    auditAction = revokeAll ? 'admin_device_revoke_all' : 'admin_device_revoke';
    const idemKey = extractIdempotencyKey(req.headers, body?.idempotencyKey);
    claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: `${auditAction}:${target.id}:${revokeAll ? 'all' : deviceId}`,
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { error: 'Yêu cầu đăng xuất thiết bị đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    if (revokeAll) {
      const res = await dbRevokeAllUserDevices({
        userId: target.id,
        actor: auth.user.username,
        targetLabel: target.username,
        reason: auditReason,
        skipAudit: true,
      });
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_device_revoke_all',
        target: target.username,
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: `Đăng xuất tất cả thiết bị của @${target.username} (${res.revokedCount} thiết bị đã thu hồi).`,
          reason: auditReason,
        }),
      });
      const responseBody = {
        ok: true,
        revokedAll: true,
        revokedCount: res.revokedCount,
        devices: res.devices.map(toMinimalAdminDeviceView),
        message:
          res.revokedCount > 0
            ? `Đã đăng xuất toàn bộ ${res.revokedCount} thiết bị của @${target.username}.`
            : `Tài khoản @${target.username} hiện không có thiết bị nào đang hoạt động.`,
      };
      await claim.release({ ok: true, statusCode: 200, body: responseBody });
      return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    const res = await dbRevokeUserDevice({
      userId: target.id,
      deviceId,
      actor: auth.user.username,
      targetLabel: target.username,
      reason: auditReason,
      skipAudit: true,
      asAdmin: true,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_device_revoke',
      target: target.username,
      detail: formatAdminAuditDetail({
        result: res.removed ? 'ok' : 'failed',
        summary: res.removed
          ? `Đăng xuất thiết bị "${res.revokedDevice?.deviceLabel || deviceId}" của @${target.username}.`
          : `Không tìm thấy thiết bị ${deviceId} của @${target.username} để đăng xuất.`,
        reason: auditReason,
      }),
    });
    const responseBody = {
      ok: true,
      removed: res.removed,
      devices: res.devices.map(toMinimalAdminDeviceView),
      message: res.removed
        ? `Đã đăng xuất thiết bị của @${target.username} thành công.`
        : 'Thiết bị này đã được đăng xuất trước đó.',
    };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể đăng xuất thiết bị lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: auditAction,
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Thu hồi thiết bị thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
