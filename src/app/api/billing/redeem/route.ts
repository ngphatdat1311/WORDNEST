import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { redeemClubActivationCode } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `redeem:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Bạn thử nhập mã quá nhanh. Vui lòng chờ ${rl.retryAfterSec} giây.` },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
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
