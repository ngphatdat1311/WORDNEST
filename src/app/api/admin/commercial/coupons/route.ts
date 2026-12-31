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
import {
  commercialCreateCoupon,
  commercialDeleteCoupon,
  commercialUpdateCoupon,
  type CouponKind,
} from '@/lib/commercial-db.server';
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

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_coupon_update',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu cập nhật mã không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      code?: unknown;
      active?: unknown;
      maxUses?: unknown;
      expiresAt?: unknown;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'JSON yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!code) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng cung cấp mã ưu đãi cần cập nhật.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (
      body.active === undefined &&
      body.maxUses === undefined &&
      body.expiresAt === undefined
    ) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng cung cấp ít nhất một trường cần cập nhật (active, maxUses, expiresAt).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let active: boolean | undefined;
    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') {
        return NextResponse.json(
          { ok: false, error: 'Trạng thái active phải là true hoặc false.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      active = body.active;
    }

    let maxUses: number | undefined;
    if (body.maxUses !== undefined) {
      const parsed = Number(body.maxUses);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 1_000_000) {
        return NextResponse.json(
          { ok: false, error: 'Số lượt sử dụng tối đa phải là số nguyên >= 1.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      maxUses = Math.round(parsed);
    }

    let expiresAt: string | null | undefined;
    if (body.expiresAt !== undefined) {
      if (body.expiresAt === null || body.expiresAt === '') {
        expiresAt = null;
      } else if (typeof body.expiresAt === 'string' && Number.isFinite(Date.parse(body.expiresAt))) {
        expiresAt = new Date(Date.parse(body.expiresAt)).toISOString();
      } else {
        return NextResponse.json(
          { ok: false, error: 'Ngày hết hạn không đúng định dạng.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    const updated = await commercialUpdateCoupon({
      code,
      ...(active !== undefined ? { active } : {}),
      ...(maxUses !== undefined ? { maxUses } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: 'Không tìm thấy mã ưu đãi.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_coupon_update',
      target: updated.code,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Cập nhật mã ${updated.code} (active=${updated.active}, maxUses=${updated.maxUses}, expiresAt=${updated.expiresAt || 'none'}).`,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        coupon: updated,
        message: `Đã cập nhật mã ưu đãi "${updated.code}" thành công.`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể cập nhật mã ưu đãi lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_coupon_delete',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    let code = (req.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
    if (!code) {
      const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
      if (!raw.ok) {
        return NextResponse.json(
          { ok: false, error: 'Dữ liệu xóa mã không hợp lệ.' },
          { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      if (raw.text.trim()) {
        try {
          const parsed = JSON.parse(raw.text) as { code?: unknown };
          if (typeof parsed.code === 'string') {
            code = parsed.code.trim().toUpperCase();
          }
        } catch {
          return NextResponse.json(
            { ok: false, error: 'JSON yêu cầu không hợp lệ.' },
            { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
      }
    }

    if (!code) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng cung cấp mã ưu đãi cần xóa.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await commercialDeleteCoupon(code);
    if (!result.ok) {
      const status = result.reason === 'in_use' ? 409 : 404;
      return NextResponse.json(
        { ok: false, error: result.error, reason: result.reason },
        { status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_coupon_delete',
      target: code,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Xóa mã ưu đãi chưa sử dụng ${code}.`,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        code,
        message: `Đã xóa mã ưu đãi "${code}" thành công.`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể xóa mã ưu đãi lúc này.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
