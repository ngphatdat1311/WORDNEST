import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { redeemClubActivationCode } from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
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
    const body = JSON.parse(raw.text) as { code?: string };
    const result = await redeemClubActivationCode({
      user: auth.user,
      code: String(body?.code || ''),
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    captureServerError(err, { route: 'POST /api/billing/redeem' });
    console.error('[POST /api/billing/redeem]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể kích hoạt mã CLB lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
