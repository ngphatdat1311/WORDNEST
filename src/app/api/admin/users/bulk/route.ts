import { NextRequest, NextResponse } from 'next/server';
import {
  formatAdminAuditDetail,
  isAdminOwner,
  validateAdminReason,
} from '@/lib/admin-rbac';
import {
  dbFindUserById,
  dbRecordAuditEvent,
  dbUpdateUser,
  type PlanTier,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  commercialGrantSubscription,
  commercialRevokeUserSubscription,
} from '@/lib/commercial-db.server';
import { computeNextExpirationIso } from '@/lib/payos.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const VALID_PLAN_TIERS = new Set<PlanTier>(['free', 'self_study', 'pro', 'club']);
const MAX_BULK_USERS = 100;

export async function POST(req: NextRequest) {
  let auditReason = '';
  let actionType = 'bulk';
  try {
    const raw = await readRequestTextWithByteLimit(req, 32 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as {
      userIds?: string[];
      action?: 'grant_plan' | 'disable' | 'enable';
      planTier?: PlanTier;
      durationDays?: number;
      mode?: 'set' | 'extend';
      clubName?: string | null;
      reason?: string;
    };

    const action = body.action;
    if (action !== 'grant_plan' && action !== 'disable' && action !== 'enable') {
      return NextResponse.json(
        { ok: false, error: 'Thao tác hàng loạt không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    actionType = action;

    const requiredScope = action === 'grant_plan' ? 'billing_ops' : 'support';
    const auth = await requireAdminScope(req, requiredScope, {
      auditDeniedAction: 'admin_scope_denied',
      auditTarget: `bulk:${action}`,
    });
    if (auth.errorResponse) return auth.errorResponse;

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
    auditReason = reasonCheck.reason;

    const uniqueIds = Array.from(
      new Set(
        (Array.isArray(body.userIds) ? body.userIds : [])
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    if (uniqueIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng chọn ít nhất 1 tài khoản.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (uniqueIds.length > MAX_BULK_USERS) {
      return NextResponse.json(
        { ok: false, error: `Mỗi lượt chỉ hỗ trợ tối đa ${MAX_BULK_USERS} tài khoản.` },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const planTier = (body.planTier || 'pro') as PlanTier;
    if (action === 'grant_plan' && !VALID_PLAN_TIERS.has(planTier)) {
      return NextResponse.json(
        { ok: false, error: 'Loại gói tài khoản không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const durationDays = Math.max(1, Math.min(3650, Math.round(Number(body.durationDays) || 30)));
    const mode: 'set' | 'extend' = body.mode === 'extend' ? 'extend' : 'set';
    const clubName = typeof body.clubName === 'string' && body.clubName.trim() ? body.clubName.trim().slice(0, 80) : null;
    const callerIsOwner = isAdminOwner(auth.user);

    let succeededCount = 0;
    let skippedCount = 0;
    const failed: Array<{ userId: string; error: string }> = [];
    const nowMs = Date.now();

    for (const targetId of uniqueIds) {
      try {
        if (targetId === auth.user.id && action !== 'grant_plan') {
          skippedCount += 1;
          continue;
        }
        const target = await dbFindUserById(targetId);
        if (!target) {
          failed.push({ userId: targetId, error: 'Không tìm thấy tài khoản.' });
          continue;
        }
        if (target.role === 'admin' && !callerIsOwner) {
          skippedCount += 1;
          continue;
        }

        if (action === 'grant_plan') {
          if (planTier === 'free') {
            await commercialRevokeUserSubscription({
              userId: target.id,
              actor: auth.user.username,
              actorId: auth.user.id,
            });
          } else {
            const hasSameActiveTier =
              mode === 'extend' &&
              target.planTier === planTier &&
              Boolean(target.planExpiresAt) &&
              new Date(target.planExpiresAt as string).getTime() > nowMs;
            const expiresAt = computeNextExpirationIso(
              hasSameActiveTier ? target.planTier : 'free',
              hasSameActiveTier ? target.planExpiresAt : null,
              planTier,
              durationDays,
              nowMs
            );
            await commercialGrantSubscription({
              userId: target.id,
              planTier,
              sourceOrderId: null,
              clubName: planTier === 'club' ? clubName || target.clubName || null : null,
              expiresAt,
              actor: auth.user.username,
              actorId: auth.user.id,
            });
          }
          succeededCount += 1;
        } else {
          const nextDisabled = action === 'disable';
          if (Boolean(target.disabled) === nextDisabled) {
            skippedCount += 1;
            continue;
          }
          await dbUpdateUser({
            userId: target.id,
            actor: auth.user.username,
            actorId: auth.user.id,
            disabled: nextDisabled,
            reason: auditReason,
          });
          succeededCount += 1;
        }
      } catch (itemErr) {
        failed.push({
          userId: targetId,
          error: itemErr instanceof Error ? itemErr.message : 'Lỗi không xác định.',
        });
      }
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_bulk_user_action',
      target: `${action}:${uniqueIds.length}`,
      detail: formatAdminAuditDetail({
        result: failed.length === 0 ? 'ok' : 'failed',
        summary: `Thao tác hàng loạt (${action}${action === 'grant_plan' ? `:${planTier}:${durationDays}d` : ''}): thành công ${succeededCount}, bỏ qua ${skippedCount}, lỗi ${failed.length}.`,
        reason: auditReason,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        action,
        requestedCount: uniqueIds.length,
        succeededCount,
        skippedCount,
        failedCount: failed.length,
        failed: failed.slice(0, 20),
        message: `Đã xử lý xong: ${succeededCount} thành công${skippedCount ? `, ${skippedCount} bỏ qua` : ''}${failed.length ? `, ${failed.length} lỗi` : ''}.`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, `Không thể thực hiện thao tác hàng loạt (${actionType}).`, {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
