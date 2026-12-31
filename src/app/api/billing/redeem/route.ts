import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
} from '@/lib/auth/distributed-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { redeemClubActivationCode } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  const redeemWindowSec = Math.ceil(API_RATE_LIMITS.authWrite.windowMs / 1000);
  const distRl = await distributedRateLimitCheck({
    scope: 'billing_redeem',
    key: auth.user.id,
    limit: API_RATE_LIMITS.authWrite.maxRequests,
    windowSec: redeemWindowSec,
  });
  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `redeem:${auth.user.id}`);
  if (!distRl.allowed || !rl.allowed) {
    const retryAfterSec = Math.max(distRl.retryAfterSec || 0, rl.retryAfterSec || 0, 1);
    return NextResponse.json(
      { ok: false, error: `Bạn thử nhập mã quá nhanh. Vui lòng chờ ${retryAfterSec} giây.` },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(retryAfterSec) } }
    );
  }
  if (distRl.backend === 'cloudflare_d1') {
    await distributedRateLimitRecord({
      scope: 'billing_redeem',
      key: auth.user.id,
      limit: API_RATE_LIMITS.authWrite.maxRequests,
      windowSec: redeemWindowSec,
    });
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu mã kích hoạt không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { code?: string; confirmPlanSwitch?: boolean; acknowledgePlanSwitch?: boolean };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu mã kích hoạt JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const result = await redeemClubActivationCode({
      user: auth.user,
      code: String(body?.code || ''),
      confirmPlanSwitch: body?.confirmPlanSwitch === true || body?.acknowledgePlanSwitch === true,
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
    captureServerError(err, { route: 'POST /api/billing/redeem' });
    console.error('[POST /api/billing/redeem]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Không thể kích hoạt mã CLB lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
