import { NextRequest, NextResponse } from 'next/server';
import { hasAdminScope } from '@/lib/admin-rbac';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { commercialGetOrderByCode } from '@/lib/commercial-db.server';
import { fulfillPaidOrderOnce, getPayosConfig } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

/**
 * Strictly non-production local sandbox endpoint so the founder can simulate a bank
 * VietQR transfer confirmation before attaching real PayOS keys.
 * Permanently disabled (HTTP 403) in production, when live PayOS keys are configured,
 * when WORDNEST_ENABLE_BILLING_SANDBOX !== '1', or when caller is not an Admin.
 */
export async function POST(req: NextRequest) {
  if (
    process.env.NODE_ENV === 'production' ||
    Boolean(getPayosConfig()) ||
    process.env.WORDNEST_ENABLE_BILLING_SANDBOX !== '1'
  ) {
    return NextResponse.json(
      { ok: false, error: 'Chế độ giả lập thanh toán chỉ khả dụng ở môi trường thử nghiệm cục bộ.' },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  if (!hasAdminScope(auth.user, 'billing_ops')) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Chỉ Quản trị viên có quyền Quản lý thanh toán mới được phép xác nhận đơn giả lập.',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as { orderCode?: string };
    const orderCode = String(body?.orderCode || '').trim();
    const order = await commercialGetOrderByCode(orderCode);
    if (!order) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy đơn hàng hợp lệ.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const res = await fulfillPaidOrderOnce({
      orderCode,
      providerTxId: `sandbox_${Date.now()}`,
      paidAmountVnd: order.finalAmountVnd,
      actor: `sandbox_confirm:${auth.user.username}`,
    });
    return NextResponse.json(res, {
      status: res.ok ? 200 : 400,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    console.error('[POST /api/billing/sandbox-confirm]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Không thể giả lập xác nhận đơn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
