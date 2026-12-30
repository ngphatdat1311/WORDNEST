import { NextRequest, NextResponse } from 'next/server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
  type AdminIdempotencyClaim,
} from '@/lib/admin-idempotency.server';
import { formatAdminAuditDetail, validateAdminReason } from '@/lib/admin-rbac';
import {
  dbDeleteUserProgress,
  dbFindUserById,
  dbGetUserProgress,
  dbRecordAuditEvent,
  dbSaveUserProgress,
  toPublicUser,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_PROGRESS_REQ_BYTES = 5_500_000;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, ['support', 'sys_ops'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_data:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const user = await dbFindUserById(id);
    if (!user) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const rec = await dbGetUserProgress(id, { isAdminRead: true });
    let payload: unknown = null;
    if (rec?.payloadJson) {
      try {
        payload = JSON.parse(rec.payloadJson);
      } catch {
        payload = null;
      }
    }
    const stats = {
      wordsCount: rec?.wordsCount || 0,
      examsCount: rec?.examsCount || 0,
      lessonsCount: rec?.lessonsCount || 0,
      streakCount: rec?.streakCount || 0,
      payloadBytes: rec?.payloadBytes || 0,
    };

    // Mandatory privacy audit log whenever an Admin inspects another account's full learning payload
    if (user.id !== auth.user.id) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_user_data_read',
        target: user.username,
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: `Xem sâu dữ liệu học của @${user.username} (${stats.wordsCount} từ, ${stats.examsCount} đề, ${stats.payloadBytes}B).`,
        }),
      });
    }

    return NextResponse.json(
      {
        ok: true,
        user: toPublicUser(user),
        updatedAt: rec?.updatedAt || null,
        stats,
        payload,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể đọc dữ liệu DB của người dùng.');
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, 'owner', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_data_edit:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;
  let claim: AdminIdempotencyClaim | null = null;
  let auditReason = '';
  try {
    const user = await dbFindUserById(id);
    if (!user) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const rawBody = await readRequestTextWithByteLimit(req, MAX_PROGRESS_REQ_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        {
          error:
            rawBody.status === 413
              ? 'Dữ liệu tiến độ vượt quá giới hạn 5MB.'
              : 'Thiếu dữ liệu JSON hợp lệ.',
        },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { payload?: unknown; reason?: string; idempotencyKey?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text) as {
        payload?: unknown;
        reason?: string;
        idempotencyKey?: string;
      };
    } catch {
      body = null;
    }
    if (!body || !body.payload) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu JSON hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const reasonCheck = validateAdminReason(
      body.reason ?? req.headers.get('x-admin-reason'),
      { required: true, minLen: 5, maxLen: 200 }
    );
    if (!reasonCheck.ok) {
      return NextResponse.json(
        { error: reasonCheck.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditReason = reasonCheck.reason;

    const idemKey = extractIdempotencyKey(req.headers, body.idempotencyKey);
    claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: `admin_edit_data:${id}`,
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { error: 'Yêu cầu ghi dữ liệu DB đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    const saved = await dbSaveUserProgress({
      userId: id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: true,
      reason: auditReason,
    });
    const responseBody = {
      ok: true,
      updatedAt: saved.updatedAt,
      wordsCount: saved.wordsCount,
      examsCount: saved.examsCount,
      payloadBytes: saved.payloadBytes,
    };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể lưu dữ liệu DB.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_edit_data',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Ghi đè dữ liệu tiến độ thất bại (${safe.message}).`,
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
    auditTarget: `user_data_reset:${id}`,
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
      scope: `admin_reset_data:${id}`,
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { error: 'Yêu cầu đặt lại dữ liệu đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    await dbDeleteUserProgress({ userId: id, actor: auth.user.username, reason: auditReason });
    const responseBody = { ok: true };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể đặt lại dữ liệu DB.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_reset_data',
      target: id,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Đặt lại dữ liệu học thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
