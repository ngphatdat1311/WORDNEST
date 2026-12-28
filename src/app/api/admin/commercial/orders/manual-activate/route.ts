import { NextRequest, NextResponse } from 'next/server';
import { adminManualGrantPlan } from '@/lib/admin-commercial.server';
import { getStorageMode, type PlanTier } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { commercialManualFulfillOrderWorker } from '@/lib/commercial-db.server';
import { fulfillPaidOrderOnce } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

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
    };

    // Mode A: Approve a pending PayOS order manually (e.g. customer mistyped transfer memo)
    if (body.orderCode && body.orderCode.trim()) {
      const cleanOrderCode = body.orderCode.trim();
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
        return NextResponse.json(fulfilled, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      return NextResponse.json(
        {
          ok: true,
          mode: 'order_approved',
          alreadyPaid: fulfilled.alreadyPaid,
          expiresAt: fulfilled.expiresAt,
          message: fulfilled.alreadyPaid
            ? 'Đơn hàng này đã được duyệt trước đó.'
            : `Đã duyệt đơn #${cleanOrderCode} và mở gói cho học viên thành công!`,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Mode B: Directly grant / extend a plan on a learner account
    if (!body.userId) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng chọn học viên hoặc mã đơn hàng cần duyệt.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const granted = await adminManualGrantPlan({
      userId: body.userId,
      planTier: body.planTier || 'pro',
      durationDays: Number(body.durationDays) || 30,
      clubName: body.clubName || null,
      actor: auth.user.username,
      actorId: auth.user.id,
    });

    return NextResponse.json(
      {
        ok: true,
        mode: 'manual_grant',
        expiresAt: granted.expiresAt,
        message: 'Đã cập nhật / gia hạn gói học thành công!',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể kích hoạt gói tay lúc này.';
    return NextResponse.json(
      { ok: false, error: msg },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
