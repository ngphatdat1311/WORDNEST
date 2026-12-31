import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail, validateAdminReason } from '@/lib/admin-rbac';
import { dbFindUserById, dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  commercialListUserQuotas,
  commercialResetUserQuotas,
  type QuotaCounterRecord,
  type QuotaResetScope,
} from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getQuotaPeriodKeysCore } from '@/lib/shared-entitlements-core';

export const runtime = 'nodejs';

type AdminQuotaBucket = 'tutor_turn' | 'aoede_tts' | 'util_ai' | 'yt_dictation' | 'sw_grading';

function classifyQuotaBucket(row: QuotaCounterRecord): AdminQuotaBucket {
  if (row.periodKey.startsWith('util:')) return 'util_ai';
  if (row.periodKey.startsWith('ytai:')) return 'yt_dictation';
  if (row.metric === 'aoede_turns') return 'aoede_tts';
  if (row.metric === 'sw_grades') return 'sw_grading';
  return 'tutor_turn';
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, ['support', 'billing_ops'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_quota:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const target = await dbFindUserById(id);
    if (!target) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const { dayKey, monthKey } = getQuotaPeriodKeysCore(new Date());
    const rows = await commercialListUserQuotas(target.id);
    const quotas = rows.map((row) => {
      const bucket = classifyQuotaBucket(row);
      const isCurrentPeriod =
        row.periodKey === dayKey ||
        row.periodKey === monthKey ||
        row.periodKey === `util:${dayKey}` ||
        row.periodKey === `ytai:${dayKey}`;
      return {
        ...row,
        bucket,
        isCurrentPeriod,
      };
    });

    return NextResponse.json(
      {
        ok: true,
        userId: target.id,
        username: target.username,
        dayKey,
        monthKey,
        quotas,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể tải hạn mức AI của học viên.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, ['support', 'billing_ops'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_quota_reset:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  let auditTarget = id;
  let auditReason = '';

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { scope?: unknown; reason?: unknown };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'JSON yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (body.scope !== 'today' && body.scope !== 'month' && body.scope !== 'all') {
      return NextResponse.json(
        { ok: false, error: 'Phạm vi reset không hợp lệ (chỉ chấp nhận today, month hoặc all).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const scope: QuotaResetScope = body.scope;

    const reasonCheck = validateAdminReason(
      body.reason ?? req.headers.get('x-admin-reason'),
      { required: true, minLen: 5, maxLen: 200 }
    );
    if (!reasonCheck.ok) {
      return NextResponse.json(
        { ok: false, error: reasonCheck.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditReason = reasonCheck.reason;

    const target = await dbFindUserById(id);
    if (!target) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditTarget = target.username;

    const { dayKey, monthKey } = getQuotaPeriodKeysCore(new Date());
    const result = await commercialResetUserQuotas({
      userId: target.id,
      scope,
      dayKey,
      monthKey,
    });

    const scopeLabel =
      scope === 'today' ? 'hôm nay' : scope === 'month' ? 'tháng hiện tại' : 'toàn bộ';

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_user_quota_reset',
      target: target.username,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Reset hạn mức AI (${scope}) của @${target.username}: đã xóa ${result.deletedCount} bản ghi.`,
        reason: auditReason,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        userId: target.id,
        scope,
        deletedCount: result.deletedCount,
        message: `Đã reset hạn mức AI (${scopeLabel}) của @${target.username} (${result.deletedCount} bộ đếm).`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể reset hạn mức AI lúc này.');
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_user_quota_reset',
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Reset hạn mức AI thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
