import { NextRequest, NextResponse } from 'next/server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { adminManualGrantPlan } from '@/lib/admin-commercial.server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
  type AdminIdempotencyClaim,
} from '@/lib/admin-idempotency.server';
import { formatAdminAuditDetail, validateAdminReason } from '@/lib/admin-rbac';
import { dbRecordAuditEvent, getStorageMode, type PlanTier } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialManualFulfillOrderWorker } from '@/lib/commercial-db.server';
import { fulfillPaidOrderOnce } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'manual_activate_order',
  });
  if (auth.errorResponse) return auth.errorResponse;

  let claim: AdminIdempotencyClaim | null = null;
  let auditTarget = 'manual_activate';
  let auditReason = '';
  let auditAction = 'admin_manual_plan_grant';

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as {
      orderCode?: string;
      userId?: string;
      planTier?: PlanTier;
      durationDays?: number;
      clubName?: string;
      reason?: string;
      idempotencyKey?: string;
    };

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

    const idemKey = extractIdempotencyKey(req.headers, body.idempotencyKey);
    claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: 'admin_manual_activate',
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { ok: false, error: 'Yêu cầu duyệt đơn/bật gói đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    // Mode A: Approve a pending PayOS order manually (e.g. customer mistyped transfer memo)
    if (body.orderCode && body.orderCode.trim()) {
      const cleanOrderCode = body.orderCode.trim();
      auditAction = 'admin_manual_order_approve';
      auditTarget = `order:${cleanOrderCode}`;
      const txId = `manual_admin_${auth.user.username}_${Date.now()}`;
      const actor = `admin:${auth.user.username}`;
      const fulfilled =
        getStorageMode() === 'cloudflare_d1'
          ? await commercialManualFulfillOrderWorker({
              orderCode: cleanOrderCode,
              providerTxId: txId,
              actor,
            })
          : await fulfillPaidOrderOnce({
              orderCode: cleanOrderCode,
              providerTxId: txId,
              actor,
            });
      if (!fulfilled.ok) {
        await dbRecordAuditEvent({
          actor: auth.user.username,
          action: auditAction,
          target: auditTarget,
          detail: formatAdminAuditDetail({
            result: 'failed',
            summary: `Duyệt tay đơn #${cleanOrderCode} thất bại (${fulfilled.error || 'unknown'}).`,
            reason: auditReason,
          }),
        });
        await claim.release();
        return NextResponse.json(fulfilled, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: auditAction,
        target: auditTarget,
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: fulfilled.alreadyPaid
            ? `Đơn #${cleanOrderCode} đã thanh toán trước đó (không cấp trùng).`
            : `Duyệt tay đơn #${cleanOrderCode} thành công (hạn mới: ${fulfilled.expiresAt || '-'}).`,
          reason: auditReason,
        }),
      });
      const responseBody = {
        ok: true,
        mode: 'order_approved',
        alreadyPaid: fulfilled.alreadyPaid,
        expiresAt: fulfilled.expiresAt,
        message: fulfilled.alreadyPaid
          ? 'Đơn hàng này đã được duyệt trước đó.'
          : `Đã duyệt đơn #${cleanOrderCode} và mở gói cho học viên thành công!`,
      };
      await claim.release({ ok: true, statusCode: 200, body: responseBody });
      return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    // Mode B: Directly grant / extend a plan on a learner account
    if (!body.userId) {
      await claim.release();
      return NextResponse.json(
        { ok: false, error: 'Vui lòng chọn học viên hoặc mã đơn hàng cần duyệt.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    auditAction = 'admin_manual_plan_grant';
    auditTarget = body.userId;
    const planTier = body.planTier || 'pro';
    const durationDays = Number(body.durationDays) || 30;
    const granted = await adminManualGrantPlan({
      userId: body.userId,
      planTier,
      durationDays,
      clubName: body.clubName || null,
      actor: auth.user.username,
      actorId: auth.user.id,
    });

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: auditAction,
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Bật/gia hạn gói tay (${planTier}, ${durationDays} ngày, hạn mới: ${granted.expiresAt || '-'}).`,
        reason: auditReason,
      }),
    });

    const responseBody = {
      ok: true,
      mode: 'manual_grant',
      expiresAt: granted.expiresAt,
      message: 'Đã cập nhật / gia hạn gói học thành công!',
    };
    await claim.release({ ok: true, statusCode: 200, body: responseBody });
    return NextResponse.json(responseBody, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể kích hoạt gói tay lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: auditAction,
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Thao tác bật gói/duyệt đơn thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
