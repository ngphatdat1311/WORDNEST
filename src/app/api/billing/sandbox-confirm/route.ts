import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { commercialGetOrderByCode } from '@/lib/commercial-db.server';
import { fulfillPaidOrderOnce, getPayosConfig } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

/**
 * Strictly non-production local sandbox endpoint so the founder can simulate a bank
 * VietQR transfer confirmation before attaching real PayOS keys.
 * Permanently disabled (HTTP 403) in production or when live PayOS keys are configured.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === 'production' || getPayosConfig()) {
    return NextResponse.json(
      { ok: false, error: 'Chế độ giả lập thanh toán chỉ khả dụng ở môi trường thử nghiệm cục bộ.' },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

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
    if (!order || (order.userId !== auth.user.id && auth.user.role !== 'admin')) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy đơn hàng hợp lệ.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const res = await fulfillPaidOrderOnce({
      orderCode,
      providerTxId: `sandbox_${Date.now()}`,
      actor: 'sandbox_confirm',
    });
    return NextResponse.json(res, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[POST /api/billing/sandbox-confirm]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể giả lập xác nhận đơn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
