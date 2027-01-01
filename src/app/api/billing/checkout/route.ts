import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
} from '@/lib/auth/distributed-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  resolvePublicAppOrigin,
} from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { createVietQrCheckout } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const sysConfig = await getSystemConfig();
    if (!sysConfig.featureFlags.enablePayosCheckout) {
      return NextResponse.json(
        {
          ok: false,
          code: 'CHECKOUT_DISABLED',
          error: 'Cổng thanh toán VietQR đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  const checkoutWindowSec = Math.ceil(API_RATE_LIMITS.authWrite.windowMs / 1000);
  const distRl = await distributedRateLimitCheck({
    scope: 'billing_checkout',
    key: auth.user.id,
    limit: API_RATE_LIMITS.authWrite.maxRequests,
    windowSec: checkoutWindowSec,
  });
  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `checkout:${auth.user.id}`);
  if (!distRl.allowed || !rl.allowed) {
    const retryAfterSec = Math.max(distRl.retryAfterSec || 0, rl.retryAfterSec || 0, 1);
    return NextResponse.json(
      { ok: false, error: `Bạn tạo đơn quá nhanh. Vui lòng thử lại sau ${retryAfterSec} giây.` },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(retryAfterSec) } }
    );
  }
  if (distRl.backend === 'cloudflare_d1') {
    await distributedRateLimitRecord({
      scope: 'billing_checkout',
      key: auth.user.id,
      limit: API_RATE_LIMITS.authWrite.maxRequests,
      windowSec: checkoutWindowSec,
    });
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu tạo đơn không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      skuId?: string;
      couponCode?: string;
      acknowledgePlanSwitch?: boolean;
      confirmPlanSwitch?: boolean;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu tạo đơn JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const appOrigin = resolvePublicAppOrigin(req);

    const result = await createVietQrCheckout({
      user: auth.user,
      skuId: String(body?.skuId || ''),
      couponCode: body?.couponCode,
      acknowledgePlanSwitch: body?.acknowledgePlanSwitch === true,
      confirmPlanSwitch: body?.confirmPlanSwitch === true,
      appOrigin,
      bearerToken: auth.sessionToken,
    });

    const { httpStatus, retryAfterSec, ...publicPayload } = result;
    const status = httpStatus ?? (result.ok ? 200 : 400);
    const headers: Record<string, string> = {
      ...PRIVATE_NO_STORE_HEADERS,
      ...(retryAfterSec ? { 'Retry-After': String(retryAfterSec) } : {}),
    };
    return NextResponse.json(publicPayload, { status, headers });
  } catch (err) {
    captureServerError(err, { route: 'POST /api/billing/checkout' });
    console.error('[POST /api/billing/checkout]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Không thể khởi tạo đơn thanh toán lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
