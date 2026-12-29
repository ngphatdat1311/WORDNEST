import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkIpLoginRateLimit,
  checkLoginRateLimit,
  clearLoginFailures,
  CloudGatewayHttpError,
  cloudGatewayVerify2fa,
  computePasswordVersion,
  createSessionToken,
  dbFindUserById,
  dbIsDeviceActive,
  dbMarkUserLogin,
  dbTouchUserDevice,
  dbUpdateAdminRecoveryHashes,
  DEVICE_COOKIE_NAME,
  ensureLocalSessionSecretLoaded,
  getStorageMode,
  isCloudGatewayMode,
  recordIpLoginFailure,
  recordLoginFailure,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  SESSION_SHORT_TTL_SEC,
  toPublicUser,
  verifyTwoFactorChallengeToken,
} from '@/lib/auth-db.server';
import {
  ADMIN_MAX_ACTIVE_DEVICES,
  ADMIN_SESSION_MAX_TTL_SEC,
  distributedRateLimitCheck,
  distributedRateLimitClear,
  distributedRateLimitRecord,
} from '@/lib/auth/auth-storage.server';
import {
  verifyAndConsumeRecoveryCode,
  verifyAndConsumeTotpCodeDistributed,
} from '@/lib/admin-totp.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  shouldUseSecureCookie,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_VERIFY_BODY_BYTES = 16 * 1024;
const MAX_2FA_FAILURES = 6;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_VERIFY_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Yêu cầu xác thực 2FA không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { challengeToken?: string; code?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { challengeToken?: string; code?: string };
    } catch {
      body = null;
    }

    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!challengeToken || !code) {
      return NextResponse.json(
        { error: 'Vui lòng nhập mã xác thực 6 số từ ứng dụng Authenticator (hoặc mã dự phòng).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Zero-Secret Cloud Gateway mode: verify Admin 2FA directly on Cloudflare Worker
    if (isCloudGatewayMode()) {
      const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
      const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
      const cloudRes = await cloudGatewayVerify2fa({
        challengeToken,
        code,
        deviceId,
        userAgent: req.headers.get('user-agent') || '',
      });
      const res = NextResponse.json(
        {
          ok: true,
          user: cloudRes.user,
          storageMode: cloudRes.storageMode,
          rememberMe: cloudRes.rememberMe,
          usedRecoveryCode: cloudRes.usedRecoveryCode,
          remainingRecoveryCodes: cloudRes.remainingRecoveryCodes,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
      const adminMaxAge = Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC);
      res.cookies.set(SESSION_COOKIE_NAME, cloudRes.sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        ...(cloudRes.rememberMe ? { maxAge: adminMaxAge } : {}),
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

    await ensureLocalSessionSecretLoaded();
    const challenge = verifyTwoFactorChallengeToken(challengeToken);
    if (!challenge) {
      return NextResponse.json(
        { error: 'Phiên xác nhận 2FA đã hết hạn (quá 5 phút). Vui lòng đăng nhập lại.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const clientIp = getClientIp(req);
    const rateKey = `2fa::${clientIp}::${challenge.uid}`;
    const user2faRateKey = `2fa-user::${challenge.uid}`;
    const rate = checkLoginRateLimit(rateKey, MAX_2FA_FAILURES);
    const userRate = checkLoginRateLimit(user2faRateKey, MAX_2FA_FAILURES * 2);
    const ipRate = checkIpLoginRateLimit(clientIp);
    const isDirectD1 = getStorageMode() === 'cloudflare_d1';
    const [distPair, distUser, distIp] = isDirectD1
      ? await Promise.all([
          distributedRateLimitCheck({ scope: '2fa_ip_user', key: rateKey, limit: MAX_2FA_FAILURES, windowSec: 300 }),
          distributedRateLimitCheck({ scope: '2fa_user', key: user2faRateKey, limit: MAX_2FA_FAILURES * 2, windowSec: 300 }),
          distributedRateLimitCheck({ scope: 'login_ip', key: clientIp, limit: 24, windowSec: 300 }),
        ])
      : [{ allowed: true }, { allowed: true }, { allowed: true }];
    if (
      !rate.allowed ||
      !userRate.allowed ||
      !ipRate.allowed ||
      !distPair.allowed ||
      !distUser.allowed ||
      !distIp.allowed
    ) {
      const waitSec = Math.max(
        rate.retryAfterSec || 0,
        userRate.retryAfterSec || 0,
        ipRate.retryAfterSec || 0,
        distPair.retryAfterSec || 0,
        distUser.retryAfterSec || 0,
        distIp.retryAfterSec || 0,
        1
      );
      return NextResponse.json(
        { error: `Nhập sai mã 2FA quá nhiều lần. Vui lòng thử lại sau ${waitSec} giây.` },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(waitSec) } }
      );
    }

    const user = await dbFindUserById(challenge.uid);
    if (
      !user ||
      user.disabled ||
      user.role !== 'admin' ||
      !user.totpEnabled ||
      !user.totpSecret ||
      computePasswordVersion(user.passwordHash) !== challenge.pv
    ) {
      return NextResponse.json(
        { error: 'Trạng thái tài khoản Admin đã thay đổi. Vui lòng đăng nhập lại từ đầu.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const totpCheck = await verifyAndConsumeTotpCodeDistributed(user.totpSecret, code, {
      userId: user.id,
    });

    let usedRecoveryCode = false;
    let remainingRecoveryCodes = Array.isArray(user.totpRecoveryHashes)
      ? user.totpRecoveryHashes.length
      : 0;

    if (!totpCheck.valid) {
      if (totpCheck.replayed) {
        return NextResponse.json(
          { error: 'Mã 6 số này vừa được sử dụng. Vui lòng đợi chu kỳ 30 giây tiếp theo để nhập mã mới.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const recoveryCheck = verifyAndConsumeRecoveryCode(code, user.totpRecoveryHashes);
      if (!recoveryCheck.valid) {
        recordLoginFailure(rateKey);
        recordLoginFailure(user2faRateKey);
        recordIpLoginFailure(clientIp);
        if (isDirectD1) {
          await Promise.all([
            distributedRateLimitRecord({ scope: '2fa_ip_user', key: rateKey, limit: MAX_2FA_FAILURES, windowSec: 300 }),
            distributedRateLimitRecord({ scope: '2fa_user', key: user2faRateKey, limit: MAX_2FA_FAILURES * 2, windowSec: 300 }),
            distributedRateLimitRecord({ scope: 'login_ip', key: clientIp, limit: 24, windowSec: 300 }),
          ]);
        }
        return NextResponse.json(
          { error: 'Mã Authenticator hoặc mã dự phòng không đúng. Kiểm tra lại đồng hồ thiết bị và thử lại.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      usedRecoveryCode = true;
      remainingRecoveryCodes = recoveryCheck.remainingHashes.length;
      await dbUpdateAdminRecoveryHashes({
        userId: user.id,
        actor: user.username,
        recoveryHashes: recoveryCheck.remainingHashes,
        action: 'use_2fa_recovery_code',
        detail: `Admin @${user.username} đăng nhập bằng mã dự phòng 2FA (còn ${remainingRecoveryCodes} mã).`,
      });
    }

    clearLoginFailures(rateKey);
    clearLoginFailures(user2faRateKey);
    if (isDirectD1) {
      await Promise.all([
        distributedRateLimitClear({ scope: '2fa_ip_user', key: rateKey }),
        distributedRateLimitClear({ scope: '2fa_user', key: user2faRateKey }),
      ]);
    }

    await dbMarkUserLogin(
      user.id,
      user.username,
      usedRecoveryCode
        ? `Đăng nhập Admin thành công bằng mã dự phòng 2FA (còn ${remainingRecoveryCodes} mã).`
        : 'Đăng nhập Admin thành công (đã xác thực 2FA Authenticator).',
      usedRecoveryCode ? 'login_2fa_recovery' : 'login_2fa'
    );

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const canReuseDeviceId =
      Boolean(existingDeviceId) && (await dbIsDeviceActive(user.id, existingDeviceId!));
    const deviceId = canReuseDeviceId
      ? existingDeviceId!
      : `dev_${crypto.randomBytes(8).toString('hex')}`;
    await dbTouchUserDevice({
      userId: user.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
      maxDevices: ADMIN_MAX_ACTIVE_DEVICES,
    }).catch(() => {});

    const rawTtl = challenge.rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
    const tokenTtl = Math.min(rawTtl, ADMIN_SESSION_MAX_TTL_SEC);
    const token = createSessionToken(user, tokenTtl, deviceId);
    const updatedUser = toPublicUser({
      ...user,
      totpRecoveryHashes: usedRecoveryCode
        ? Array.from({ length: remainingRecoveryCodes }, () => '')
        : user.totpRecoveryHashes,
      lastLoginAt: new Date().toISOString(),
    });

    const res = NextResponse.json(
      {
        ok: true,
        user: updatedUser,
        storageMode: getStorageMode(),
        rememberMe: challenge.rememberMe,
        usedRecoveryCode,
        remainingRecoveryCodes,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(req),
      path: '/',
      ...(challenge.rememberMe ? { maxAge: tokenTtl } : {}),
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
    console.error('[POST /api/auth/login/verify-2fa]', err);
    return NextResponse.json(
      { error: 'Lỗi máy chủ khi xác thực 2FA. Vui lòng thử lại sau.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
