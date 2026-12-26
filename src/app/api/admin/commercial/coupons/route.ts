import { NextRequest, NextResponse } from 'next/server';
import { adminGenerateClubCodeBatch } from '@/lib/admin-commercial.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { commercialCreateCoupon, type CouponKind } from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 12 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu tạo mã không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as {
      mode?: 'discount' | 'club_batch';
      code?: string;
      kind?: CouponKind;
      discountValue?: number;
      maxUses?: number;
      expiresAt?: string | null;
      prefix?: string;
      count?: number;
      clubName?: string;
      durationDays?: number;
    };

    if (body.mode === 'club_batch') {
      const batch = await adminGenerateClubCodeBatch({
        prefix: String(body.prefix || 'CLB'),
        count: Number(body.count) || 10,
        clubName: String(body.clubName || 'CLB Tiếng Anh'),
        durationDays: Number(body.durationDays) || 30,
        createdBy: auth.user.username,
      });
      return NextResponse.json(
        {
          ok: true,
          mode: 'club_batch',
          codes: batch,
          message: `Đã xuất ${batch.length} mã kích hoạt cho "${batch[0]?.clubName || 'CLB'}"!`,
        },
        { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const coupon = await commercialCreateCoupon({
      code: String(body.code || ''),
      kind: body.kind === 'fixed_vnd' ? 'fixed_vnd' : 'percent',
      discountValue: Number(body.discountValue) || 10,
      maxUses: Number(body.maxUses) || 50,
      expiresAt: body.expiresAt || null,
      createdBy: auth.user.username,
    });

    return NextResponse.json(
      {
        ok: true,
        mode: 'discount',
        coupon,
        message: `Đã tạo mã giảm giá "${coupon.code}" thành công!`,
      },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể tạo mã khuyến mãi.';
    return NextResponse.json(
      { ok: false, error: msg },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
