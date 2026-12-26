import { NextRequest, NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { normalizeEmail } from '@/lib/auth-db.server';
import { completePasswordResetByEmail } from '@/lib/auth-self-signup.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { commercialVerifyOtp } from '@/lib/commercial-db.server';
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
    const ipRate = checkApiRateLimit(RESET_VERIFY_IP_LIMIT, clientIp);
    const emailRate = email
      ? checkApiRateLimit(RESET_VERIFY_EMAIL_LIMIT, email)
      : { allowed: true, remaining: RESET_VERIFY_EMAIL_LIMIT.maxRequests, retryAfterSec: 0 };
    if (!ipRate.allowed || !emailRate.allowed) {
      const wait = Math.max(ipRate.retryAfterSec, emailRate.retryAfterSec);
      return NextResponse.json(
        { error: `Bạn thử xác thực đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau ${wait} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } }
      );
    }

    const code = String(body?.code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: 'Mã xác thực phải gồm đúng 6 chữ số.' },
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
      newPassword: String(body?.newPassword || ''),
    });

    return NextResponse.json(
      {
        ok: true,
        message: 'Đã đặt lại mật khẩu thành công! Mọi thiết bị đăng nhập trước đó đã tự động đăng xuất.',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể đặt lại mật khẩu lúc này.';
    const isClient =
      msg.includes('Mật khẩu') || msg.includes('email') || msg.includes('Không tìm thấy');
    return NextResponse.json(
      { error: msg },
      { status: isClient ? 400 : 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
