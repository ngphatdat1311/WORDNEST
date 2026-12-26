import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { commercialGetOrderByCode } from '@/lib/commercial-db.server';
import { fulfillPaidOrderOnce, queryPayosOrderLiveStatus } from '@/lib/payos.server';
import { SlidingWindowRateLimiter } from '@/lib/server-cache';

export const runtime = 'nodejs';

const orderStatusLimiter = new SlidingWindowRateLimiter(30, 60_000);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = orderStatusLimiter.allow(`order-status:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Bạn kiểm tra trạng thái đơn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
      },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  try {
    const { orderCode } = await context.params;
    const order = await commercialGetOrderByCode(orderCode);
    if (!order || (order.userId !== auth.user.id && auth.user.role !== 'admin')) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // If still pending on PayOS live mode, poll PayOS directly to guarantee ~5s activation
    if (order.status === 'pending' && order.paymentProvider === 'payos') {
      const live = await queryPayosOrderLiveStatus(order.orderCode);
      if (live?.status === 'PAID') {
        const fulfilled = await fulfillPaidOrderOnce({
          orderCode: order.orderCode,
          providerTxId: live.providerTxId,
          paidAmountVnd: live.amountPaid,
          actor: 'order_poll_rescue',
        });
        const resolvedOrder = fulfilled.order || order;
        return NextResponse.json(
          {
            ok: true,
            order: resolvedOrder,
            paid: fulfilled.ok && resolvedOrder.status === 'paid',
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    return NextResponse.json(
      { ok: true, order, paid: order.status === 'paid' },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/billing/orders/:orderCode]', err);
    return NextResponse.json(
      { ok: false, error: 'Lỗi kiểm tra trạng thái đơn hàng.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
