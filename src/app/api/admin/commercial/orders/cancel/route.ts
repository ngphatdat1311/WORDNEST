import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail, validateAdminReason } from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  commercialGetOrderByCode,
  commercialUpdateOrderStatus,
} from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_order_cancel',
  });
  if (auth.errorResponse) return auth.errorResponse;

  let auditTarget = 'order:unknown';
  let auditReason = '';

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { orderCode?: unknown; reason?: unknown };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'JSON yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim() : '';
    if (!orderCode) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng cung cấp mã đơn hàng cần hủy.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    auditTarget = `order:${orderCode}`;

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

    const existing = await commercialGetOrderByCode(orderCode);
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // BILL-004 invariant: paid orders are NEVER reverted or cancelled via this endpoint
    if (existing.status === 'paid') {
      return NextResponse.json(
        {
          ok: false,
          error: 'Không thể hủy đơn hàng đã thanh toán.',
          code: 'ORDER_ALREADY_PAID',
        },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (existing.status !== 'pending') {
      return NextResponse.json(
        {
          ok: false,
          error: `Chỉ có thể hủy đơn hàng đang chờ thanh toán (trạng thái hiện tại: ${existing.status}).`,
        },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const updated = await commercialUpdateOrderStatus({
      orderCode,
      status: 'cancelled',
      onlyIfStatus: 'pending',
    });

    if (!updated || updated.status !== 'cancelled') {
      return NextResponse.json(
        {
          ok: false,
          error: 'Đơn hàng đã thay đổi trạng thái trước khi hủy. Vui lòng tải lại.',
        },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_order_cancel',
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Hủy đơn hàng chờ thanh toán #${orderCode} (userId=${updated.userId}, ${updated.planTier}, ${updated.finalAmountVnd}đ).`,
        reason: auditReason,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        order: updated,
        message: `Đã hủy đơn hàng #${orderCode} thành công.`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể hủy đơn hàng lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_order_cancel',
      target: auditTarget,
      detail: formatAdminAuditDetail({
        result: 'failed',
        summary: `Hủy đơn hàng thất bại (${safe.message}).`,
        reason: auditReason,
      }),
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
