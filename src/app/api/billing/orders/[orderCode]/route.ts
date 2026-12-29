import { NextRequest, NextResponse } from 'next/server';
import { hasAdminScope } from '@/lib/admin-rbac';
import { getD1Config } from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  commercialGetOrderByCode,
  commercialPollOrderCloudGateway,
} from '@/lib/commercial-db.server';
import {
  fulfillPaidOrderOnce,
  queryPayosOrderLiveStatus,
  shouldUseWorkerBillingGateway,
} from '@/lib/payos.server';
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
        retryable: true,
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

    // Worker Billing Gateway path (Desktop Cloud Gateway + Web `cloudflare_d1` with Bearer token):
    // forward authenticated poll to Worker `/public/billing/orders/:orderCode` (Worker runs live
    // PayOS rescue + atomic D1 fulfillment; `commercialPollOrderCloudGateway` invalidates
    // `cloudMe` & D1 user caches immediately when Worker confirms `paid`).
    // Exception: Admin inspecting another learner's order in Web direct-D1 mode uses the admin
    // D1 endpoint (`commercialGetOrderByCode`) because `/public/billing/orders/:orderCode` is strictly user-scoped.
    const canBillingInspect = hasAdminScope(auth.user, 'billing_ops');
    const isAdminDirectD1 = canBillingInspect && Boolean(getD1Config());
    if (shouldUseWorkerBillingGateway(auth.sessionToken)) {
      const cloudRes = await commercialPollOrderCloudGateway({
        orderCode,
        bearerToken: auth.sessionToken,
      });
      if (cloudRes.ok) {
        const order = cloudRes.order;
        if (order && (order.userId === auth.user.id || canBillingInspect)) {
          return NextResponse.json(
            {
              ok: true,
              order,
              paid: cloudRes.paid === true && order.status === 'paid',
              ...(cloudRes.user ? { user: cloudRes.user } : {}),
              ...(cloudRes.warning ? { warning: cloudRes.warning } : {}),
            },
            { headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
      } else if (!isAdminDirectD1 || cloudRes.httpStatus !== 404) {
        const { httpStatus, retryAfterSec, ...errPayload } = cloudRes;
        return NextResponse.json(errPayload, {
          status: httpStatus,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            ...(retryAfterSec ? { 'Retry-After': String(retryAfterSec) } : {}),
          },
        });
      }
      // BE-03: If admin is inspecting another learner's order (404 from user-scoped /public/billing/orders),
      // fall through cleanly to admin direct-D1 inspection below!
    }

    const order = await commercialGetOrderByCode(orderCode);
    if (!order || (order.userId !== auth.user.id && !canBillingInspect)) {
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
    console.error('[GET /api/billing/orders/:orderCode]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, retryable: true, error: 'Lỗi kiểm tra trạng thái đơn hàng.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
