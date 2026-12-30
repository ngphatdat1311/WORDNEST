import { NextRequest, NextResponse } from 'next/server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { adminGenerateClubCodeBatch } from '@/lib/admin-commercial.server';
import {
  claimAdminIdempotencyDistributed,
  extractIdempotencyKey,
  type AdminIdempotencyClaim,
} from '@/lib/admin-idempotency.server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialCreateCoupon, type CouponKind } from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops');
  if (auth.errorResponse) return auth.errorResponse;

  let claim: AdminIdempotencyClaim | null = null;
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
      idempotencyKey?: string;
    };

    const idemKey = extractIdempotencyKey(req.headers, body.idempotencyKey);
    claim = await claimAdminIdempotencyDistributed({
      actorId: auth.user.id,
      scope: 'admin_coupons_create',
      key: idemKey,
    });
    if (claim.kind === 'in_flight') {
      return NextResponse.json(
        { ok: false, error: 'Yêu cầu tạo mã đang được xử lý. Vui lòng đợi vài giây.' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (claim.kind === 'replay') {
      return NextResponse.json(claim.body, {
        status: claim.statusCode,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    if (body.mode === 'club_batch') {
      const batch = await adminGenerateClubCodeBatch({
        prefix: String(body.prefix || 'CLB'),
        count: Number(body.count) || 10,
        clubName: String(body.clubName || 'CLB Tiếng Anh'),
        durationDays: Number(body.durationDays) || 30,
        createdBy: auth.user.username,
      });
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_club_codes_batch',
        target: batch[0]?.clubName || String(body.clubName || 'CLB'),
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: `Xuất lô ${batch.length} mã CLB (prefix=${String(body.prefix || 'CLB')}, ${Number(body.durationDays) || 30} ngày).`,
        }),
      });
      const responseBody = {
        ok: true,
        mode: 'club_batch',
        codes: batch,
        message: `Đã xuất ${batch.length} mã kích hoạt cho "${batch[0]?.clubName || 'CLB'}"!`,
      };
      await claim.release({ ok: true, statusCode: 201, body: responseBody });
      return NextResponse.json(responseBody, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const coupon = await commercialCreateCoupon({
      code: String(body.code || ''),
      kind: body.kind === 'fixed_vnd' ? 'fixed_vnd' : 'percent',
      discountValue: Number(body.discountValue) || 10,
      maxUses: Number(body.maxUses) || 50,
      expiresAt: body.expiresAt || null,
      createdBy: auth.user.username,
    });
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_coupon_create',
      target: coupon.code,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Tạo mã giảm giá ${coupon.code} (${coupon.kind}=${coupon.discountValue}, maxUses=${coupon.maxUses}).`,
      }),
    });

    const responseBody = {
      ok: true,
      mode: 'discount',
      coupon,
      message: `Đã tạo mã giảm giá "${coupon.code}" thành công!`,
    };
    await claim.release({ ok: true, statusCode: 201, body: responseBody });
    return NextResponse.json(responseBody, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (claim?.kind === 'proceed') await claim.release();
    const safe = resolveSafeApiError(err, 'Không thể tạo mã khuyến mãi.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
