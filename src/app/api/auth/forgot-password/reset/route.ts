import { NextRequest, NextResponse } from 'next/server';
import { getPublicAppOrigin } from '@/lib/app-config';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
} from '@/lib/auth/distributed-rate-limit.server';
import { isCloudGatewayMode, isValidPassword, normalizeEmail } from '@/lib/auth-db.server';
import { completePasswordResetByEmail, isValidEmailAddress } from '@/lib/auth-self-signup.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { commercialVerifyOtp } from '@/lib/commercial-db.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const RESET_VERIFY_IP_LIMIT = {
  bucket: 'auth_reset_verify_ip',
  maxRequests: 15,
  windowMs: 10 * 60_000,
} as const;
const RESET_VERIFY_EMAIL_LIMIT = {
  bucket: 'auth_reset_verify_email',
  maxRequests: 8,
  windowMs: 10 * 60_000,
} as const;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  if (isCloudGatewayMode()) {
    return NextResponse.json(
      {
        code: 'DESKTOP_USE_WEB_AUTH',
        webAuthUrl: `${getPublicAppOrigin()}/?login=1`,
        error:
          'Ứng dụng Desktop không hỗ trợ đặt lại mật khẩu trực tiếp. Vui lòng thực hiện trên cổng web chính thức của WordNest rồi quay lại đăng nhập.',
      },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Yêu cầu đặt lại mật khẩu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    try {
      body = JSON.parse(raw.text) as {
        email?: string;
        code?: string;
        newPassword?: string;
      };
    } catch {
      return NextResponse.json(
        { error: 'Yêu cầu đặt lại mật khẩu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const email = normalizeEmail(body?.email || '');
    const clientIp = getClientIp(req);
    const ipWindowSec = Math.ceil(RESET_VERIFY_IP_LIMIT.windowMs / 1000);
    const emailWindowSec = Math.ceil(RESET_VERIFY_EMAIL_LIMIT.windowMs / 1000);
    const [distIpRate, distEmailRate] = await Promise.all([
      distributedRateLimitCheck({
        scope: RESET_VERIFY_IP_LIMIT.bucket,
        key: clientIp,
        limit: RESET_VERIFY_IP_LIMIT.maxRequests,
        windowSec: ipWindowSec,
      }),
      email
        ? distributedRateLimitCheck({
            scope: RESET_VERIFY_EMAIL_LIMIT.bucket,
            key: email,
            limit: RESET_VERIFY_EMAIL_LIMIT.maxRequests,
            windowSec: emailWindowSec,
          })
        : Promise.resolve({ allowed: true, retryAfterSec: 0, backend: 'local_memory' as const }),
    ]);
    const ipRate = checkApiRateLimit(RESET_VERIFY_IP_LIMIT, clientIp);
    const emailRate = email
      ? checkApiRateLimit(RESET_VERIFY_EMAIL_LIMIT, email)
      : { allowed: true, remaining: RESET_VERIFY_EMAIL_LIMIT.maxRequests, retryAfterSec: 0 };
    if (!distIpRate.allowed || !distEmailRate.allowed || !ipRate.allowed || !emailRate.allowed) {
      const wait = Math.max(
        distIpRate.retryAfterSec || 0,
        distEmailRate.retryAfterSec || 0,
        ipRate.retryAfterSec,
        emailRate.retryAfterSec,
        1
      );
      return NextResponse.json(
        { error: `Bạn thử xác thực đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau ${wait} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } }
      );
    }
    if (distIpRate.backend === 'cloudflare_d1' || distEmailRate.backend === 'cloudflare_d1') {
      await Promise.all([
        distributedRateLimitRecord({
          scope: RESET_VERIFY_IP_LIMIT.bucket,
          key: clientIp,
          limit: RESET_VERIFY_IP_LIMIT.maxRequests,
          windowSec: ipWindowSec,
        }),
        ...(email
          ? [
              distributedRateLimitRecord({
                scope: RESET_VERIFY_EMAIL_LIMIT.bucket,
                key: email,
                limit: RESET_VERIFY_EMAIL_LIMIT.maxRequests,
                windowSec: emailWindowSec,
              }),
            ]
          : []),
      ]);
    }

    const code = String(body?.code || '').replace(/\s+/g, '');
    if (!isValidEmailAddress(email)) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đúng địa chỉ email đã đăng ký.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: 'Mã xác thực phải gồm đúng 6 chữ số.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    // Validate new password BEFORE consuming the one-time OTP so typos do not burn the code.
    const newPassword = String(body?.newPassword || '');
    if (!isValidPassword(newPassword)) {
      return NextResponse.json(
        { error: 'Mật khẩu mới cần tối thiểu 6 ký tự (tối đa 128 ký tự).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const verified = await commercialVerifyOtp({
      email,
      purpose: 'reset_password',
      code,
      maxAttempts: 5,
    });
    if (!verified.ok) {
      const msg =
        verified.reason === 'expired'
          ? 'Mã đặt lại mật khẩu đã hết hạn. Vui lòng gửi lại mã mới.'
          : verified.reason === 'too_many_attempts'
            ? 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng yêu cầu mã mới.'
            : 'Mã xác thực 6 số chưa chính xác.';
      return NextResponse.json(
        { error: msg, reason: verified.reason },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await completePasswordResetByEmail({
      email,
      newPassword,
    });

    return NextResponse.json(
      {
        ok: true,
        message: 'Đã đặt lại mật khẩu thành công! Mọi thiết bị đăng nhập trước đó đã tự động đăng xuất.',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isClient =
      rawMsg.includes('Mật khẩu') || rawMsg.includes('email') || rawMsg.includes('Không tìm thấy');
    const safe = resolveSafeApiError(err, 'Không thể đặt lại mật khẩu lúc này.', {
      allowDomainMessage: isClient,
      domainStatus: 400,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
