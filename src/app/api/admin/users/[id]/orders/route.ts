import { NextRequest, NextResponse } from 'next/server';
import { dbFindUserById } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialListUserOrders } from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAdminScope(req, ['support', 'billing_ops'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: `user_orders:${id}`,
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

    const orders = await commercialListUserOrders(target.id);
    return NextResponse.json(
      {
        ok: true,
        userId: target.id,
        username: target.username,
        planTier: target.planTier || 'free',
        planExpiresAt: target.planExpiresAt ?? null,
        orders,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể tải lịch sử đơn hàng của học viên.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
