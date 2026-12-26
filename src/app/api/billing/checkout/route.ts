import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  resolvePublicAppOrigin,
} from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { createVietQrCheckout } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `checkout:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Bạn tạo đơn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu tạo đơn không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as { skuId?: string; couponCode?: string };
    const appOrigin = resolvePublicAppOrigin(req);

    const result = await createVietQrCheckout({
      user: auth.user,
      skuId: String(body?.skuId || ''),
      couponCode: body?.couponCode,
      appOrigin,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    captureServerError(err, { route: 'POST /api/billing/checkout' });
    console.error('[POST /api/billing/checkout]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể khởi tạo đơn thanh toán lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
