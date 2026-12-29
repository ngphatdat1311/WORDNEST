import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getPublicAppOrigin } from '@/lib/app-config';
import { dbFindUserByEmail, isCloudGatewayMode, normalizeEmail } from '@/lib/auth-db.server';
import { isValidEmailAddress } from '@/lib/auth-self-signup.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { commercialCreateOtp, generateSixDigitOtp } from '@/lib/commercial-db.server';
import {
  checkAndRecordOtpSendRateDistributed,
  sendWordNestOtpEmail,
} from '@/lib/email-resend.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const UNIFORM_RESET_OTP_MESSAGE =
  'Nếu email này đã đăng ký WordNest, mã đặt lại 6 số đã được gửi tới hộp thư của bạn.';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  if (isCloudGatewayMode()) {
    const webOrigin = getPublicAppOrigin();
    return NextResponse.json(
      {
        code: 'DESKTOP_USE_WEB_AUTH',
        webAuthUrl: `${webOrigin}/?login=1`,
        error:
          'Ứng dụng Desktop không lưu khóa gửi email. Vui lòng đặt lại mật khẩu trên cổng web chính thức của WordNest rồi quay lại đăng nhập nhé.',
      },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { email?: string };
    try {
      body = JSON.parse(raw.text) as { email?: string };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const email = normalizeEmail(body?.email || '');
    if (!isValidEmailAddress(email)) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đúng địa chỉ email đã đăng ký.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(req);
    const [ipRate, emailRate] = await Promise.all([
      checkAndRecordOtpSendRateDistributed(`reset:ip:${ip}`),
      checkAndRecordOtpSendRateDistributed(`reset:email:${email}`),
    ]);
    if (!ipRate.allowed || !emailRate.allowed) {
      const wait = Math.max(ipRate.retryAfterSec || 0, emailRate.retryAfterSec || 0);
      return NextResponse.json(
        { error: `Bạn vừa yêu cầu mã đặt lại quá nhiều lần. Vui lòng thử lại sau ${wait} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } }
      );
    }

    const isProd = process.env.NODE_ENV === 'production';
    const user = await dbFindUserByEmail(email);
    // Avoid user enumeration & block Admin password reset via Email OTP (SEC-07):
    // return identical uniform HTTP 200 response without creating/sending an OTP.
    if (!user || user.disabled || user.role === 'admin') {
      if (isProd) {
        await new Promise((r) => setTimeout(r, 80 + crypto.randomInt(0, 70)));
      }
      return NextResponse.json(
        {
          ok: true,
          email,
          expiresInMinutes: 10,
          message: UNIFORM_RESET_OTP_MESSAGE,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const code = generateSixDigitOtp();
    await commercialCreateOtp({ email, purpose: 'reset_password', code, ttlMinutes: 10 });
    const sent = await sendWordNestOtpEmail({
      to: email,
      code,
      purpose: 'reset_password',
      displayName: user.displayName,
    });

    if (!sent.delivered) {
      if (isProd) {
        console.error('[POST /api/auth/forgot-password/request-otp] Email send failed:', sent.error);
        return NextResponse.json(
          {
            ok: true,
            email,
            expiresInMinutes: 10,
            message: UNIFORM_RESET_OTP_MESSAGE,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: sent.error || 'Chưa thể gửi email đặt lại mật khẩu lúc này.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        email,
        expiresInMinutes: 10,
        ...(!isProd ? { provider: sent.provider } : {}),
        ...(!isProd && sent.devOtpPreview ? { devOtpPreview: sent.devOtpPreview } : {}),
        message: UNIFORM_RESET_OTP_MESSAGE,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[POST /api/auth/forgot-password/request-otp]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi gửi mã đặt lại mật khẩu.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
