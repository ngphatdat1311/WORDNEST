import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getPublicAppOrigin } from '@/lib/app-config';
import {
  createSessionToken,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  isCloudGatewayMode,
  isValidPassword,
  normalizeEmail,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  toPublicUser,
} from '@/lib/auth-db.server';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
} from '@/lib/auth/distributed-rate-limit.server';
import { completeEmailRegistration } from '@/lib/auth-self-signup.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  shouldUseSecureCookie,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { commercialVerifyOtp } from '@/lib/commercial-db.server';
import { captureServerError } from '@/lib/observability.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

const REGISTER_VERIFY_IP_LIMIT = {
  bucket: 'auth_register_verify_ip',
  maxRequests: 15,
  windowMs: 10 * 60_000,
} as const;
const REGISTER_VERIFY_EMAIL_LIMIT = {
  bucket: 'auth_register_verify_email',
  maxRequests: 8,
  windowMs: 10 * 60_000,
} as const;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const sysCfg = await getSystemConfig().catch(() => null);
  if (sysCfg && sysCfg.featureFlags.enableSelfSignup === false) {
    return NextResponse.json(
      {
        code: 'SIGNUP_DISABLED',
        error: 'Hệ thống đang tạm đóng đăng ký tài khoản mới. Vui lòng quay lại sau.',
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (isCloudGatewayMode()) {
    return NextResponse.json(
      {
        code: 'DESKTOP_USE_WEB_AUTH',
        webAuthUrl: `${getPublicAppOrigin()}/?login=1`,
        error:
          'Ứng dụng Desktop không hỗ trợ đăng ký OTP trực tiếp. Vui lòng tạo tài khoản trên cổng web chính thức của WordNest rồi quay lại đăng nhập.',
      },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 12 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu đăng ký không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      email?: string;
      code?: string;
      displayName?: string;
      password?: string;
      acceptedPrivacyPolicy?: boolean;
      privacyPolicyVersion?: string;
    };
    try {
      body = JSON.parse(raw.text) as {
        email?: string;
        code?: string;
        displayName?: string;
        password?: string;
        acceptedPrivacyPolicy?: boolean;
        privacyPolicyVersion?: string;
      };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu đăng ký không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (body?.acceptedPrivacyPolicy === false) {
      return NextResponse.json(
        { error: 'Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật trước khi đăng ký.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const email = normalizeEmail(body?.email || '');
    const clientIp = getClientIp(req);
    const ipWindowSec = Math.ceil(REGISTER_VERIFY_IP_LIMIT.windowMs / 1000);
    const emailWindowSec = Math.ceil(REGISTER_VERIFY_EMAIL_LIMIT.windowMs / 1000);
    const [distIpRate, distEmailRate] = await Promise.all([
      distributedRateLimitCheck({
        scope: REGISTER_VERIFY_IP_LIMIT.bucket,
        key: clientIp,
        limit: REGISTER_VERIFY_IP_LIMIT.maxRequests,
        windowSec: ipWindowSec,
      }),
      email
        ? distributedRateLimitCheck({
            scope: REGISTER_VERIFY_EMAIL_LIMIT.bucket,
            key: email,
            limit: REGISTER_VERIFY_EMAIL_LIMIT.maxRequests,
            windowSec: emailWindowSec,
          })
        : Promise.resolve({ allowed: true, retryAfterSec: 0, backend: 'local_memory' as const }),
    ]);
    const ipRate = checkApiRateLimit(REGISTER_VERIFY_IP_LIMIT, clientIp);
    const emailRate = email
      ? checkApiRateLimit(REGISTER_VERIFY_EMAIL_LIMIT, email)
      : { allowed: true, remaining: REGISTER_VERIFY_EMAIL_LIMIT.maxRequests, retryAfterSec: 0 };
    if (!distIpRate.allowed || !distEmailRate.allowed || !ipRate.allowed || !emailRate.allowed) {
      const wait = Math.max(
        distIpRate.retryAfterSec || 0,
        distEmailRate.retryAfterSec || 0,
        ipRate.retryAfterSec,
        emailRate.retryAfterSec,
        1
      );
      return NextResponse.json(
        { error: `Bạn thử xác thực quá nhiều lần. Vui lòng thử lại sau ${wait} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(wait) } }
      );
    }
    if (distIpRate.backend === 'cloudflare_d1' || distEmailRate.backend === 'cloudflare_d1') {
      await Promise.all([
        distributedRateLimitRecord({
          scope: REGISTER_VERIFY_IP_LIMIT.bucket,
          key: clientIp,
          limit: REGISTER_VERIFY_IP_LIMIT.maxRequests,
          windowSec: ipWindowSec,
        }),
        ...(email
          ? [
              distributedRateLimitRecord({
                scope: REGISTER_VERIFY_EMAIL_LIMIT.bucket,
                key: email,
                limit: REGISTER_VERIFY_EMAIL_LIMIT.maxRequests,
                windowSec: emailWindowSec,
              }),
            ]
          : []),
      ]);
    }

    const code = String(body?.code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: 'Mã xác thực phải gồm đúng 6 chữ số.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Validate displayName & password BEFORE consuming the 6-digit OTP so typos don't burn the code
    const rawDisplayName = String(body?.displayName || '').trim();
    const rawPassword = String(body?.password || '');
    if (rawDisplayName.length < 2) {
      return NextResponse.json(
        { error: 'Tên hiển thị cần ít nhất 2 ký tự.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (!isValidPassword(rawPassword)) {
      return NextResponse.json(
        { error: 'Mật khẩu cần ít nhất 6 ký tự (tối đa 128 ký tự).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const verified = await commercialVerifyOtp({
      email,
      purpose: 'register',
      code,
      maxAttempts: 5,
    });
    if (!verified.ok) {
      const msg =
        verified.reason === 'expired'
          ? 'Mã xác thực đã hết hạn (quá 10 phút). Vui lòng bấm gửi lại mã mới.'
          : verified.reason === 'too_many_attempts'
            ? 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng bấm gửi mã mới.'
            : 'Mã xác thực 6 số chưa chính xác. Vui lòng kiểm tra lại hộp thư.';
      return NextResponse.json(
        { error: msg, reason: verified.reason },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const created = await completeEmailRegistration({
      email,
      displayName: String(body?.displayName || ''),
      password: String(body?.password || ''),
    });

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
    await dbTouchUserDevice({
      userId: created.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
    }).catch(() => {});

    const token = createSessionToken(created, SESSION_REMEMBER_TTL_SEC, deviceId);
    const res = NextResponse.json(
      {
        ok: true,
        user: toPublicUser(created),
        storageMode: getStorageMode(),
      },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
    const secureCookie = shouldUseSecureCookie(req);
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: SESSION_REMEMBER_TTL_SEC,
    });
    if (!existingDeviceId) {
      res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookie,
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isClient =
      rawMsg.includes('Email') || rawMsg.includes('Tên hiển thị') || rawMsg.includes('Mật khẩu');
    if (!isClient) {
      captureServerError(err, { route: 'POST /api/auth/register/verify' });
    }
    const safe = resolveSafeApiError(err, 'Không thể hoàn tất đăng ký tài khoản.', {
      allowDomainMessage: isClient,
      domainStatus: 400,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
