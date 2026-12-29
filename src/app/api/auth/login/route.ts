import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkIpLoginRateLimit,
  checkLoginRateLimit,
  checkUsernameLoginRateLimit,
  clearLoginFailures,
  clearUsernameLoginFailures,
  CloudGatewayHttpError,
  cloudGatewayLogin,
  createSessionToken,
  createTwoFactorChallengeToken,
  dbFindUserByEmail,
  dbFindUserByUsername,
  dbIsDeviceActive,
  dbMarkUserLogin,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  isCloudGatewayMode,
  normalizeUsername,
  recordIpLoginFailure,
  recordLoginFailure,
  recordUsernameLoginFailure,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  SESSION_SHORT_TTL_SEC,
  toPublicUser,
  verifyPassword,
} from '@/lib/auth-db.server';
import {
  ADMIN_MAX_ACTIVE_DEVICES,
  ADMIN_SESSION_MAX_TTL_SEC,
  distributedRateLimitCheck,
  distributedRateLimitClear,
  distributedRateLimitRecord,
} from '@/lib/auth/auth-storage.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  shouldUseSecureCookie,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { captureServerError } from '@/lib/observability.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_LOGIN_BODY_BYTES = 16 * 1024;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_LOGIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Yêu cầu đăng nhập quá lớn.' : 'Dữ liệu đăng nhập không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { username?: string; password?: string; rememberMe?: boolean } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { username?: string; password?: string; rememberMe?: boolean };
    } catch {
      body = null;
    }
    const username = normalizeUsername(body?.username || '');
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = body?.rememberMe !== false;

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Zero-Secret Cloud Gateway mode (packaged Desktop App): authenticate directly against Cloudflare Worker
    if (isCloudGatewayMode()) {
      const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
      const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
      const cloudRes = await cloudGatewayLogin({
        username,
        password,
        rememberMe,
        deviceId,
        userAgent: req.headers.get('user-agent') || '',
      });
      if (cloudRes.requiresTwoFactor) {
        return NextResponse.json(cloudRes, { headers: PRIVATE_NO_STORE_HEADERS });
      }
      const res = NextResponse.json(
        {
          ok: true,
          user: cloudRes.user,
          storageMode: cloudRes.storageMode,
          rememberMe: cloudRes.rememberMe,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
      const cloudCookieMaxAge =
        cloudRes.user.role === 'admin'
          ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
          : SESSION_REMEMBER_TTL_SEC;
      res.cookies.set(SESSION_COOKIE_NAME, cloudRes.sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        ...(cloudRes.rememberMe ? { maxAge: cloudCookieMaxAge } : {}),
      });
      const resolvedDeviceId = cloudRes.deviceId || deviceId;
      if (!existingDeviceId || existingDeviceId !== resolvedDeviceId) {
        res.cookies.set(DEVICE_COOKIE_NAME, resolvedDeviceId, {
          httpOnly: true,
          sameSite: 'lax',
          secure: shouldUseSecureCookie(req),
          path: '/',
          maxAge: SESSION_REMEMBER_TTL_SEC,
        });
      }
      return res;
    }

    const clientIp = getClientIp(req);
    const rateKey = `${clientIp}::${username}`;
    const rate = checkLoginRateLimit(rateKey);
    const ipRate = checkIpLoginRateLimit(clientIp);
    const userRate = checkUsernameLoginRateLimit(username);
    const isDirectD1 = getStorageMode() === 'cloudflare_d1';
    const [distPair, distIp, distUser] = isDirectD1
      ? await Promise.all([
          distributedRateLimitCheck({ scope: 'login_pair', key: rateKey, limit: 12, windowSec: 300 }),
          distributedRateLimitCheck({ scope: 'login_ip', key: clientIp, limit: 24, windowSec: 300 }),
          distributedRateLimitCheck({ scope: 'login_user', key: username, limit: 20, windowSec: 300 }),
        ])
      : [{ allowed: true }, { allowed: true }, { allowed: true }];
    if (
      !rate.allowed ||
      !ipRate.allowed ||
      !userRate.allowed ||
      !distPair.allowed ||
      !distIp.allowed ||
      !distUser.allowed
    ) {
      const waitSec = Math.max(
        rate.retryAfterSec || 0,
        ipRate.retryAfterSec || 0,
        userRate.retryAfterSec || 0,
        distPair.retryAfterSec || 0,
        distIp.retryAfterSec || 0,
        distUser.retryAfterSec || 0,
        1
      );
      return NextResponse.json(
        { error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${waitSec} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(waitSec) } }
      );
    }

    const user = username.includes('@')
      ? (await dbFindUserByEmail(username)) || (await dbFindUserByUsername(username))
      : await dbFindUserByUsername(username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(rateKey);
      recordIpLoginFailure(clientIp);
      recordUsernameLoginFailure(username);
      if (isDirectD1) {
        await Promise.all([
          distributedRateLimitRecord({ scope: 'login_pair', key: rateKey, limit: 12, windowSec: 300 }),
          distributedRateLimitRecord({ scope: 'login_ip', key: clientIp, limit: 24, windowSec: 300 }),
          distributedRateLimitRecord({ scope: 'login_user', key: username, limit: 20, windowSec: 300 }),
        ]);
      }
      return NextResponse.json(
        { error: 'Tên đăng nhập hoặc mật khẩu không đúng.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (user.disabled) {
      return NextResponse.json(
        { error: 'Tài khoản này đang bị Admin tạm khóa. Vui lòng liên hệ quản trị viên.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    clearLoginFailures(rateKey);
    clearUsernameLoginFailures(username);
    if (isDirectD1) {
      await Promise.all([
        distributedRateLimitClear({ scope: 'login_pair', key: rateKey }),
        distributedRateLimitClear({ scope: 'login_user', key: username }),
      ]);
    }

    // Admin-only Two-Factor Authentication (TOTP Authenticator) challenge
    // Security P0 fail-closed: NEVER skip 2FA when `totpEnabled` is true even if at-rest secret decryption fails.
    if (user.role === 'admin' && user.totpEnabled) {
      if (!user.totpSecret) {
        return NextResponse.json(
          {
            error:
              'Không thể giải mã cấu hình xác thực 2 lớp (2FA) của tài khoản Admin. Vui lòng kiểm tra khóa mã hóa hệ thống (WORDNEST_SECRETS_ENC_KEY) trước khi đăng nhập.',
            code: 'ADMIN_2FA_SECRET_UNAVAILABLE',
          },
          { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const challengeToken = createTwoFactorChallengeToken(user, rememberMe);
      return NextResponse.json(
        {
          ok: true,
          requiresTwoFactor: true,
          challengeToken,
          username: user.username,
          displayName: user.displayName,
          rememberMe,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbMarkUserLogin(user.id, user.username);

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const canReuseDeviceId =
      Boolean(existingDeviceId) && (await dbIsDeviceActive(user.id, existingDeviceId!));
    const deviceId = canReuseDeviceId
      ? existingDeviceId!
      : `dev_${crypto.randomBytes(8).toString('hex')}`;
    const maxDevices =
      user.role === 'admin'
        ? ADMIN_MAX_ACTIVE_DEVICES
        : getPlanEntitlements(resolveEffectivePlanTier(user)).maxActiveDevices;
    await dbTouchUserDevice({
      userId: user.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
      maxDevices,
    }).catch(() => {});

    const rawTtl = rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
    const tokenTtl = user.role === 'admin' ? Math.min(rawTtl, ADMIN_SESSION_MAX_TTL_SEC) : rawTtl;
    const token = createSessionToken(user, tokenTtl, deviceId);
    const res = NextResponse.json(
      {
        ok: true,
        user: toPublicUser({ ...user, lastLoginAt: new Date().toISOString() }),
        storageMode: getStorageMode(),
        rememberMe,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(req),
      path: '/',
      ...(rememberMe ? { maxAge: tokenTtl } : {}),
    });
    if (!existingDeviceId || existingDeviceId !== deviceId) {
      res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    if (err instanceof CloudGatewayHttpError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: err.status,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            ...(err.retryAfter ? { 'Retry-After': err.retryAfter } : {}),
          },
        }
      );
    }
    captureServerError(err, { route: 'POST /api/auth/login' });
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json(
      { error: 'Lỗi máy chủ khi đăng nhập. Vui lòng thử lại sau.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
