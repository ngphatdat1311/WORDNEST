import { NextRequest, NextResponse } from 'next/server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
} from '@/lib/admin-idempotency.server';
import {
  ALL_ADMIN_SCOPES,
  formatAdminAuditDetail,
  hasAdminScope,
  isAdminOwner,
  validateAdminReason,
} from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAdminScope,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import {
  getSystemConfig,
  getSystemConfigHistory,
  normalizeSystemConfig,
  saveSystemConfig,
} from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminScope(req, ALL_ADMIN_SCOPES, {
    auditDeniedAction: 'admin_system_config_read',
  });
  if (auth.errorResponse) return auth.errorResponse;

  const [config, history] = await Promise.all([
    getSystemConfig({ bypassCache: true, ignoreEnvOverride: true }),
    getSystemConfigHistory(),
  ]);

  return NextResponse.json(
    {
      ok: true,
      config,
      history,
      canEditConfig: hasAdminScope(auth.user, 'sys_ops'),
      canToggleMaintenance: isAdminOwner(auth.user),
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminScope(req, 'sys_ops', {
    auditDeniedAction: 'admin_system_config_update',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 32 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Nội dung cấu hình quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      config?: unknown;
      rollbackRevisionId?: string;
      reason?: string;
      idempotencyKey?: string;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu cấu hình không phải JSON hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const reasonCheck = validateAdminReason(body?.reason);
    if (!reasonCheck.ok) {
      return NextResponse.json(
        { error: reasonCheck.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const prevConfig = await getSystemConfig({ bypassCache: true, ignoreEnvOverride: true });
    const isRollback = Boolean(body?.rollbackRevisionId?.trim());
    let candidateConfig = prevConfig;

    if (isRollback) {
      if (!isAdminOwner(auth.user)) {
        await dbRecordAuditEvent({
          actor: auth.user.username,
          action: 'admin_scope_denied',
          target: 'system_config',
          detail: formatAdminAuditDetail({
            result: 'denied',
            summary: 'Chỉ Super Admin (owner) mới được khôi phục cấu hình hệ thống.',
          }),
        }).catch(() => {});
        return NextResponse.json(
          { error: 'Chỉ Super Admin (owner) mới được phép khôi phục phiên bản cấu hình.' },
          { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const history = await getSystemConfigHistory();
      const targetRev = history.find((r) => r.id === body.rollbackRevisionId?.trim());
      if (!targetRev) {
        return NextResponse.json(
          { error: 'Không tìm thấy phiên bản cấu hình cần khôi phục.' },
          { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      candidateConfig = normalizeSystemConfig(targetRev.snapshot, prevConfig);
    } else {
      if (!body?.config || typeof body.config !== 'object' || Array.isArray(body.config)) {
        return NextResponse.json(
          { error: 'Thiếu đối tượng cấu hình (config) hợp lệ.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      candidateConfig = normalizeSystemConfig(body.config, prevConfig);
      const togglingMaintenance =
        candidateConfig.maintenanceMode.enabled !== prevConfig.maintenanceMode.enabled ||
        candidateConfig.maintenanceMode.mode !== prevConfig.maintenanceMode.mode ||
        candidateConfig.maintenanceMode.title !== prevConfig.maintenanceMode.title ||
        candidateConfig.maintenanceMode.message !== prevConfig.maintenanceMode.message ||
        candidateConfig.maintenanceMode.estimatedEndAt !== prevConfig.maintenanceMode.estimatedEndAt ||
        candidateConfig.maintenanceMode.startsAt !== prevConfig.maintenanceMode.startsAt ||
        candidateConfig.maintenanceMode.allowAdminBypass !==
          prevConfig.maintenanceMode.allowAdminBypass;
      if (togglingMaintenance && !isAdminOwner(auth.user)) {
        await dbRecordAuditEvent({
          actor: auth.user.username,
          action: 'admin_scope_denied',
          target: 'system_config:maintenance',
          detail: formatAdminAuditDetail({
            result: 'denied',
            summary: 'Chỉ Super Admin (owner) mới được bật/tắt Chế độ bảo trì.',
          }),
        }).catch(() => {});
        return NextResponse.json(
          { error: 'Chỉ Super Admin (owner) mới được bật/tắt hoặc sửa Chế độ bảo trì.' },
          { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    const idempotencyKey = extractIdempotencyKey(req.headers, body?.idempotencyKey);
    const claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: isRollback ? 'admin_system_config_rollback' : 'admin_system_config_update',
      key: idempotencyKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { error: 'Thao tác lưu cấu hình đang được xử lý, vui lòng chờ giây lát.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    try {
      const saved = await saveSystemConfig({
        nextConfig: candidateConfig,
        actor: auth.user.username,
        reason: reasonCheck.reason,
      });

      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: isRollback ? 'admin_system_config_rollback' : 'admin_system_config_update',
        target: isRollback ? `rev:${body.rollbackRevisionId}` : 'system_config_v1',
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: saved.summary,
          reason: reasonCheck.reason,
        }),
      }).catch(() => {});

      const responsePayload = {
        ok: true,
        config: saved.config,
        history: saved.history,
        summary: saved.summary,
      };
      await claim.release({ ok: true, statusCode: 200, body: responsePayload });

      return NextResponse.json(responsePayload, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (err) {
      await claim.release({ ok: false, statusCode: 500, body: null });
      throw err;
    }
  } catch (err) {
    console.error('[PUT /api/admin/system-config]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Không thể lưu cấu hình hệ thống lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
