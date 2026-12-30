import { NextRequest, NextResponse } from 'next/server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import {
  computePasswordVersion,
  createTwoFactorSetupToken,
  dbDisableAdminTotp,
  dbEnableAdminTotp,
  dbFindUserById,
  dbUpdateAdminRecoveryHashes,
  toPublicUser,
  verifyPassword,
  verifyTwoFactorSetupToken,
} from '@/lib/auth-db.server';
import {
  buildOtpAuthUri,
  clearTotpReplayGuardDistributed,
  formatTotpSecretForDisplay,
  generateRecoveryCodes,
  generateTotpQrDataUrl,
  generateTotpSecret,
  hashRecoveryCode,
  verifyAndConsumeRecoveryCode,
  verifyAndConsumeTotpCodeDistributed,
} from '@/lib/admin-totp.server';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
  getD1Config,
  getStorageMode,
} from '@/lib/auth/auth-storage.server';
import { getClientIp, PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit, SlidingWindowRateLimiter } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_2FA_BODY_BYTES = 16 * 1024;
const ADMIN_2FA_WINDOW_SEC = 10 * 60;
const admin2faSensitiveLimiter = new SlidingWindowRateLimiter(8, ADMIN_2FA_WINDOW_SEC * 1000);
const admin2faUserLimiter = new SlidingWindowRateLimiter(12, ADMIN_2FA_WINDOW_SEC * 1000);

async function checkAdmin2faSensitiveRateLimit(
  req: NextRequest,
  userId: string
): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const ipUserKey = `${userId}::${ip}`;
  const userKey = `user::${userId}`;

  // Distributed D1 rate limit check in Direct D1 / multi-instance Vercel mode (SEC-02)
  const useDistributed = getStorageMode() === 'cloudflare_d1' && Boolean(getD1Config());
  if (useDistributed) {
    const [distIpUser, distUser] = await Promise.all([
      distributedRateLimitCheck({
        scope: 'admin_2fa_ip_user',
        key: ipUserKey,
        limit: 8,
        windowSec: ADMIN_2FA_WINDOW_SEC,
      }),
      distributedRateLimitCheck({
        scope: 'admin_2fa_user',
        key: userKey,
        limit: 12,
        windowSec: ADMIN_2FA_WINDOW_SEC,
      }),
    ]);
    if (!distIpUser.allowed || !distUser.allowed) {
      const retryAfterSec = Math.max(distIpUser.retryAfterSec || 0, distUser.retryAfterSec || 0, 1);
      return NextResponse.json(
        { error: `Bạn thao tác xác thực 2FA quá nhiều lần. Vui lòng thử lại sau ${retryAfterSec} giây.` },
        {
          status: 429,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            'Retry-After': String(retryAfterSec),
          },
        }
      );
    }
    await Promise.all([
      distributedRateLimitRecord({
        scope: 'admin_2fa_ip_user',
        key: ipUserKey,
        limit: 8,
        windowSec: ADMIN_2FA_WINDOW_SEC,
      }),
      distributedRateLimitRecord({
        scope: 'admin_2fa_user',
        key: userKey,
        limit: 12,
        windowSec: ADMIN_2FA_WINDOW_SEC,
      }),
    ]);
  }

  const byIpAndUser = admin2faSensitiveLimiter.allow(ipUserKey);
  const byUser = admin2faUserLimiter.allow(userKey);
  if (!byIpAndUser.allowed || !byUser.allowed) {
    const retryAfterSec = Math.max(byIpAndUser.retryAfterSec, byUser.retryAfterSec, 1);
    return NextResponse.json(
      { error: `Bạn thao tác xác thực 2FA quá nhiều lần. Vui lòng thử lại sau ${retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(retryAfterSec),
        },
      }
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const record = await dbFindUserById(auth.user.id);
  if (!record || record.role !== 'admin') {
    return NextResponse.json(
      { error: 'Không tìm thấy tài khoản Admin.' },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      username: record.username,
      totpEnabled: Boolean(record.totpEnabled),
      ...(record.totpEnabled && !record.totpSecret ? { totpSecretUnavailable: true } : {}),
      recoveryCodesRemaining:
        record.totpEnabled && Array.isArray(record.totpRecoveryHashes)
          ? record.totpRecoveryHashes.length
          : 0,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_2FA_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      action?: string;
      setupToken?: string;
      code?: string;
      password?: string;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text) as {
        action?: string;
        setupToken?: string;
        code?: string;
        password?: string;
      };
    } catch {
      body = null;
    }

    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const record = await dbFindUserById(auth.user.id);
    if (!record || record.role !== 'admin') {
      return NextResponse.json(
        { error: 'Chỉ tài khoản Admin mới được quản lý 2FA.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (action === 'setup') {
      if (record.totpEnabled) {
        return NextResponse.json(
          { error: 'Xác thực 2 lớp (2FA) đang được bật. Vui lòng tắt 2FA hiện tại trước khi thiết lập lại.' },
          { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const secret = generateTotpSecret();
      const otpAuthUri = buildOtpAuthUri(record.username, secret, 'WordNest Admin');
      const qrDataUrl = await generateTotpQrDataUrl(otpAuthUri);
      const setupToken = createTwoFactorSetupToken(record, secret, 600);
      return NextResponse.json(
        {
          ok: true,
          setupToken,
          manualSecret: formatTotpSecretForDisplay(secret),
          otpAuthUri,
          qrDataUrl,
          issuer: 'WordNest Admin',
          accountName: record.username,
          expiresInSec: 600,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (action === 'enable') {
      if (record.totpEnabled) {
        return NextResponse.json(
          { error: 'Xác thực 2 lớp (2FA) đang được bật. Vui lòng tắt 2FA hiện tại trước khi thiết lập lại.' },
          { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const setupToken = typeof body?.setupToken === 'string' ? body.setupToken.trim() : '';
      const code = typeof body?.code === 'string' ? body.code.trim() : '';
      const parsed = verifyTwoFactorSetupToken(setupToken);
      if (
        !parsed ||
        parsed.uid !== record.id ||
        parsed.pv !== computePasswordVersion(record.passwordHash)
      ) {
        return NextResponse.json(
          { error: 'Mã QR thiết lập đã hết hạn (quá 10 phút). Vui lòng tạo lại mã QR mới.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const verified = await verifyAndConsumeTotpCodeDistributed(parsed.secret, code, {
        userId: record.id,
      });
      if (!verified.valid) {
        return NextResponse.json(
          { error: 'Mã 6 số chưa khớp. Hãy kiểm tra lại ứng dụng Authenticator và thử nhập lại.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const recoveryCodes = generateRecoveryCodes(8);
      const recoveryHashes = recoveryCodes.map((c) => hashRecoveryCode(c));
      const updated = await dbEnableAdminTotp({
        userId: record.id,
        actor: record.username,
        secret: parsed.secret,
        recoveryHashes,
      });

      return NextResponse.json(
        {
          ok: true,
          user: toPublicUser(updated),
          totpEnabled: true,
          recoveryCodes,
          recoveryCodesRemaining: recoveryCodes.length,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (action === 'regenerate_codes') {
      const rateLimitErr = await checkAdmin2faSensitiveRateLimit(req, record.id);
      if (rateLimitErr) return rateLimitErr;

      if (!record.totpEnabled || !record.totpSecret) {
        return NextResponse.json(
          { error: 'Tài khoản Admin hiện chưa bật xác thực 2FA.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const password = typeof body?.password === 'string' ? body.password : '';
      const code = typeof body?.code === 'string' ? body.code.trim() : '';
      if (!verifyPassword(password, record.passwordHash)) {
        return NextResponse.json(
          { error: 'Mật khẩu Admin hiện tại không chính xác.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const verified = await verifyAndConsumeTotpCodeDistributed(record.totpSecret, code, {
        userId: record.id,
      });
      if (!verified.valid) {
        return NextResponse.json(
          {
            error: verified.replayed
              ? 'Mã 6 số này vừa được sử dụng. Vui lòng đợi chu kỳ 30 giây tiếp theo để nhập mã mới.'
              : 'Mã 6 số Authenticator không đúng.',
          },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const recoveryCodes = generateRecoveryCodes(8);
      const recoveryHashes = recoveryCodes.map((c) => hashRecoveryCode(c));
      const updated = await dbUpdateAdminRecoveryHashes({
        userId: record.id,
        actor: record.username,
        recoveryHashes,
        action: 'regenerate_2fa_codes',
        detail: `Admin @${record.username} đã tạo mới 8 mã dự phòng 2FA (hủy toàn bộ mã cũ).`,
      });

      return NextResponse.json(
        {
          ok: true,
          user: toPublicUser(updated),
          recoveryCodes,
          recoveryCodesRemaining: recoveryCodes.length,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (action === 'disable') {
      const rateLimitErr = await checkAdmin2faSensitiveRateLimit(req, record.id);
      if (rateLimitErr) return rateLimitErr;

      if (!record.totpEnabled || !record.totpSecret) {
        return NextResponse.json(
          { error: 'Tài khoản Admin hiện đã tắt 2FA.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const password = typeof body?.password === 'string' ? body.password : '';
      const code = typeof body?.code === 'string' ? body.code.trim() : '';
      if (!verifyPassword(password, record.passwordHash)) {
        return NextResponse.json(
          { error: 'Mật khẩu Admin hiện tại không chính xác.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const totpCheck = await verifyAndConsumeTotpCodeDistributed(record.totpSecret, code, {
        userId: record.id,
      });
      if (totpCheck.replayed) {
        return NextResponse.json(
          { error: 'Mã 6 số này vừa được sử dụng. Vui lòng đợi chu kỳ 30 giây tiếp theo hoặc dùng mã dự phòng.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const totpOk = totpCheck.valid;
      const recoveryOk = totpOk
        ? false
        : verifyAndConsumeRecoveryCode(code, record.totpRecoveryHashes).valid;
      if (!totpOk && !recoveryOk) {
        return NextResponse.json(
          { error: 'Cần nhập đúng mã 6 số Authenticator (hoặc mã dự phòng) để tắt 2FA.' },
          { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      await clearTotpReplayGuardDistributed(record.id);
      const updated = await dbDisableAdminTotp({
        userId: record.id,
        actor: record.username,
      });

      return NextResponse.json(
        {
          ok: true,
          user: toPublicUser(updated),
          totpEnabled: false,
          recoveryCodesRemaining: 0,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { error: 'Thao tác 2FA không được hỗ trợ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Lỗi máy chủ khi xử lý 2FA Admin.');
    console.error('[POST /api/admin/2fa]', safe.errorName);
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
