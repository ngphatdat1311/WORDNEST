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
  dbRecordAuditEvent,
  type PlanTier,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  commercialGrantSubscription,
  commercialRevokeUserSubscription,
} from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const VALID_PLAN_TIERS: readonly PlanTier[] = ['free', 'self_study', 'pro', 'club'] as const;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_plan:${id}`,
  });
  if (auth.errorResponse) return auth.errorResponse;

  let claim: AdminIdempotencyClaim | null = null;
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

    let body: {
      planTier?: unknown;
      durationDays?: unknown;
      mode?: unknown;
      clubName?: unknown;
      reason?: unknown;
      idempotencyKey?: unknown;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'JSON yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (
      typeof body.planTier !== 'string' ||
      !VALID_PLAN_TIERS.includes(body.planTier as PlanTier)
    ) {
      return NextResponse.json(
        { ok: false, error: 'Gói học không hợp lệ (chỉ chấp nhận free, self_study, pro, club).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const planTier = body.planTier as PlanTier;

    const modeRaw = body.mode === undefined ? 'set' : body.mode;
    if (modeRaw !== 'set' && modeRaw !== 'extend') {
      return NextResponse.json(
        { ok: false, error: 'Chế độ cập nhật gói không hợp lệ (chỉ chấp nhận set hoặc extend).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const mode: 'set' | 'extend' = modeRaw;

    let durationDays = 30;
    if (planTier !== 'free' && body.durationDays !== undefined) {
      const parsedDays = Number(body.durationDays);
      if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
        return NextResponse.json(
          { ok: false, error: 'Số ngày hiệu lực phải nằm trong khoảng 1–3650 ngày.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      durationDays = Math.round(parsedDays);
    }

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

    const idemKey = extractIdempotencyKey(
      req.headers,
      typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined
    );
    claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: 'admin_user_plan',
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { ok: false, error: 'Yêu cầu cập nhật gói đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    const target = await dbFindUserById(id);
    if (!target) {
      await claim.release();
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy tài khoản học viên.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditTarget = target.username;

    if (target.role === 'admin' && target.id !== auth.user.id && !isAdminOwner(auth.user)) {
      await claim.release();
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: target.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối đổi gói của tài khoản Admin @${target.username} (chỉ Chủ hệ thống được phép).`,
          reason: auditReason,
        }),
      });
      return NextResponse.json(
        {
          ok: false,
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền cập nhật gói của tài khoản Admin khác.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let planExpiresAt: string | null = null;
    let clubName: string | null = null;
    let message: string;

    if (planTier === 'free') {
      const revoked = await commercialRevokeUserSubscription({
        userId: target.id,
        actor: auth.user.username,
        actorId: auth.user.id,
      });
      planExpiresAt = null;
      clubName = null;
      message = `Đã thu hồi gói và đưa tài khoản @${target.username} về gói Miễn phí (hủy ${revoked.revokedCount} gói đang hoạt động).`;
    } else {
      const nowMs = Date.now();
      const daysMs = durationDays * 24 * 60 * 60 * 1000;
      let baseMs = nowMs;
      if (mode === 'extend' && target.planTier === planTier && target.planExpiresAt) {
        const existingMs = Date.parse(target.planExpiresAt);
        if (Number.isFinite(existingMs) && existingMs > nowMs) {
          baseMs = existingMs;
        }
      }
      planExpiresAt = new Date(baseMs + daysMs).toISOString();
      const cleanClub =
        typeof body.clubName === 'string' ? body.clubName.trim().slice(0, 80) : '';
      clubName =
        planTier === 'club'
          ? cleanClub || target.clubName || null
          : null;

      await commercialGrantSubscription({
        userId: target.id,
        planTier,
        expiresAt: planExpiresAt,
        sourceOrderId: null,
        clubName,
        actor: auth.user.username,
        actorId: auth.user.id,
      });

      message =
        mode === 'extend' && baseMs > nowMs
          ? `Đã gia hạn thêm ${durationDays} ngày gói ${planTier} cho @${target.username}.`
          : `Đã cập nhật gói ${planTier} (${durationDays} ngày) cho @${target.username}.`;
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_user_plan_update',
      target: target.username,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary:
          planTier === 'free'
            ? `Thu hồi gói của @${target.username} về free (trước đó: ${target.planTier}).`
            : `Cập nhật gói @${target.username}: ${target.planTier} -> ${planTier} (mode=${mode}, ${durationDays} ngày, hạn mới=${planExpiresAt}${clubName ? `, club=${clubName}` : ''}).`,
        reason: auditReason,
      }),
    });

    const responseBody = {
      ok: true,
      userId: target.id,
      planTier,
      planExpiresAt,
      clubName,
      message,
    };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể cập nhật gói học cho tài khoản này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_user_plan_update',
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Cập nhật gói thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
