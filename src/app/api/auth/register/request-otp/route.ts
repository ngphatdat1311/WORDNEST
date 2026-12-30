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
import { checkAndRecordOtpSendRateDistributed, sendWordNestOtpEmail } from '@/lib/email-resend.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const sysConfig = await getSystemConfig();
  if (!sysConfig.featureFlags.enableSelfSignup) {
    return NextResponse.json(
      {
        code: 'SIGNUP_DISABLED',
        error: 'Hệ thống đang tạm đóng đăng ký tài khoản mới. Vui lòng quay lại sau nhé.',
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (isCloudGatewayMode()) {
    const webOrigin = getPublicAppOrigin();
    return NextResponse.json(
      {
        code: 'DESKTOP_USE_WEB_AUTH',
        webAuthUrl: `${webOrigin}/?login=1`,
        error:
          'Ứng dụng Desktop không lưu khóa gửi email. Vui lòng tạo tài khoản trên cổng web chính thức của WordNest rồi quay lại đăng nhập nhé.',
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
    let body: { email?: string; displayName?: string };
    try {
      body = JSON.parse(raw.text) as { email?: string; displayName?: string };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const email = normalizeEmail(body?.email || '');
    if (!isValidEmailAddress(email)) {
      return NextResponse.json(
        { error: 'Vui lòng nhập địa chỉ email hợp lệ (ví dụ: tenban@gmail.com).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(req);
    const [ipRate, emailRate] = await Promise.all([
      checkAndRecordOtpSendRateDistributed(`reg:ip:${ip}`),
      checkAndRecordOtpSendRateDistributed(`reg:email:${email}`),
    ]);
    if (!ipRate.allowed || !emailRate.allowed) {
      const wait = Math.max(ipRate.retryAfterSec || 0, emailRate.retryAfterSec || 0);
      return NextResponse.json(
        { error: `Bạn vừa yêu cầu mã quá nhiều lần. Vui lòng thử lại sau ${wait} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } }
      );
    }

    const existing = await dbFindUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'Email này đã có tài khoản WordNest. Vui lòng bấm tab "Đăng nhập" hoặc "Quên mật khẩu".' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const code = generateSixDigitOtp();
    await commercialCreateOtp({ email, purpose: 'register', code, ttlMinutes: 10 });
    const sent = await sendWordNestOtpEmail({
      to: email,
      code,
      purpose: 'register',
      displayName: String(body?.displayName || '').trim().slice(0, 60) || undefined,
    });

    if (!sent.delivered) {
      return NextResponse.json(
        { error: sent.error || 'Chưa thể gửi mã xác thực lúc này.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        email,
        expiresInMinutes: 10,
        provider: sent.provider,
        ...(sent.devOtpPreview ? { devOtpPreview: sent.devOtpPreview } : {}),
        message: 'Đã gửi mã xác thực 6 số tới hộp thư của bạn (kiểm tra cả mục Quảng cáo / Spam nếu chưa thấy).',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[POST /api/auth/register/request-otp]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi gửi mã xác thực.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
