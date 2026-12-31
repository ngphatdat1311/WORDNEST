import {
  computePasswordVersionAsync,
  hashPasswordPbkdf2,
  normalizeUsername,
  parseUserAgentDeviceInfo,
  SESSION_REMEMBER_TTL_SEC,
  SESSION_SHORT_TTL_SEC,
} from '../../../src/lib/shared-auth-core.ts';
import { getMaxActiveDevicesForTier } from '../../../src/lib/shared-entitlements-core.ts';
import { anonymizeUserD1, checkCanAnonymizeUserD1 } from './account-anonymize.ts';
import {
  ADMIN_MAX_ACTIVE_DEVICES,
  ADMIN_SESSION_MAX_TTL_SEC,
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  clearRateLimitPersistent,
  createSessionToken,
  createTwoFactorChallengeToken,
  decryptSecretAtRest,
  getClientIp,
  jsonResponse,
  mapUserRow,
  recordRateFailurePersistent,
  resolveEffectivePlanTierWorker,
  resolveFreshOrActiveDeviceIdD1,
  toPublicUser,
  upsertUserDeviceD1,
  verifyAndConsumeRecoveryCode,
  verifyPassword,
  verifyScopedPayload,
  verifyTotpCode,
  writeAuditLogSafe,
} from './helpers.ts';
import { ensureCommercialTables, ensureSchema, ensureUsers2faColumns } from './schema.ts';
import {
  MAX_2FA_FAILURES,
  MAX_IP_LOGIN_FAILURES,
  MAX_LOGIN_FAILURES,
  MAX_USERNAME_LOGIN_FAILURES,
  type Env,
  type ExecutionContext,
  type TwoFactorChallengePayload,
} from './types.ts';

export async function handlePublicAuthRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext
): Promise<Response | null> {
  // POST /public/auth/login
  if (request.method === 'POST' && url.pathname === '/public/auth/login') {
    const body = (await request.json().catch(() => null)) as {
      username?: string;
      password?: string;
      rememberMe?: boolean;
      deviceId?: string;
      userAgent?: string;
    } | null;
    const username = normalizeUsername(body?.username);
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = body?.rememberMe !== false;

    if (!username || !password) {
      return jsonResponse({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' }, 400);
    }

    const ip = getClientIp(request);
    const rateKey = `${ip}::${username}`;
    const [r1, r2, r3] = await Promise.all([
      checkRateLimitPersistent(env.DB, rateKey, MAX_LOGIN_FAILURES),
      checkRateLimitPersistent(env.DB, `ip::${ip}`, MAX_IP_LOGIN_FAILURES),
      checkRateLimitPersistent(env.DB, `user::${username}`, MAX_USERNAME_LOGIN_FAILURES),
    ]);
    if (!r1.allowed || !r2.allowed || !r3.allowed) {
      const waitSec = Math.max(r1.retryAfterSec || 0, r2.retryAfterSec || 0, r3.retryAfterSec || 0);
      return jsonResponse(
        { error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${waitSec} giây.` },
        429,
        { 'Retry-After': String(waitSec) }
      );
    }

    await ensureUsers2faColumns(env.DB);
    let row = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
      .bind(username)
      .first();
    if (!row) {
      row = await env.DB.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1')
        .bind(username)
        .first();
    }
    if (!row && username.includes('@')) {
      row = await env.DB.prepare(
        'SELECT * FROM users WHERE email IS NOT NULL AND LOWER(email) = LOWER(?) LIMIT 1'
      )
        .bind(username)
        .first();
    }
    const user = row ? mapUserRow(row) : null;

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      await Promise.all([
        recordRateFailurePersistent(env.DB, rateKey),
        recordRateFailurePersistent(env.DB, `ip::${ip}`),
        recordRateFailurePersistent(env.DB, `user::${username}`),
      ]);
      return jsonResponse({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' }, 401);
    }

    if (user.disabled) {
      return jsonResponse(
        { error: 'Tài khoản này đang bị Admin tạm khóa. Vui lòng liên hệ quản trị viên.' },
        403
      );
    }

    await Promise.all([
      clearRateLimitPersistent(env.DB, rateKey),
      clearRateLimitPersistent(env.DB, `user::${username}`),
    ]);

    // Admin-only 2FA Authenticator challenge (fail-closed: never silently bypass when totpEnabled=true)
    if (user.role === 'admin' && user.totpEnabled) {
      const decryptedTotpSecret = user.totpSecret
        ? await decryptSecretAtRest(user.totpSecret, env)
        : '';
      if (!decryptedTotpSecret) {
        return jsonResponse(
          {
            error:
              'Không thể giải mã cấu hình xác thực 2 lớp (2FA) của tài khoản Admin. Vui lòng kiểm tra khóa mã hóa máy chủ trước khi đăng nhập.',
            code: 'ADMIN_2FA_SECRET_UNAVAILABLE',
          },
          503
        );
      }
      const challengeToken = await createTwoFactorChallengeToken(user, rememberMe, env);
      return jsonResponse({
        ok: true,
        requiresTwoFactor: true,
        challengeToken,
        username: user.username,
        displayName: user.displayName,
        rememberMe,
      });
    }

    const now = new Date().toISOString();
    const rawTtl = rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
    const tokenTtl = user.role === 'admin' ? Math.min(rawTtl, ADMIN_SESSION_MAX_TTL_SEC) : rawTtl;

    const rawDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
    const rawUserAgent =
      typeof body?.userAgent === 'string' && body.userAgent.trim()
        ? body.userAgent.trim()
        : request.headers.get('User-Agent') || '';
    let sessionDeviceId: string | undefined;
    await ensureCommercialTables(env.DB);
    const candidateDeviceId = await resolveFreshOrActiveDeviceIdD1(env.DB, user.id, rawDeviceId);
    const info = parseUserAgentDeviceInfo(rawUserAgent);
    const effectiveTier = resolveEffectivePlanTierWorker(user);
    const maxDevices =
      user.role === 'admin' ? ADMIN_MAX_ACTIVE_DEVICES : getMaxActiveDevicesForTier(effectiveTier);
    const devRes = await upsertUserDeviceD1(env.DB, {
      userId: user.id,
      deviceId: candidateDeviceId,
      deviceLabel: info.deviceLabel,
      browser: info.browser,
      os: info.os,
      maxDevices,
    });
    const persisted = devRes.devices.some((d) => d.id === candidateDeviceId);
    if (rawDeviceId || persisted) {
      sessionDeviceId = candidateDeviceId;
    }

    const sessionToken = await createSessionToken(user, tokenTtl, env, sessionDeviceId);

    ctx.waitUntil(
      Promise.all([
        env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, user.id).run(),
        writeAuditLogSafe(
          env.DB,
          user.username,
          'login',
          user.username,
          'Đăng nhập thành công vào WordNest (Cloud Gateway).'
        ),
      ]).catch(() => {})
    );

    return jsonResponse({
      ok: true,
      user: toPublicUser({ ...user, lastLoginAt: now }),
      sessionToken,
      ...(sessionDeviceId ? { deviceId: sessionDeviceId } : {}),
      rememberMe,
      storageMode: 'cloudflare_d1',
    });
  }

  // POST /public/auth/verify-2fa
  if (request.method === 'POST' && url.pathname === '/public/auth/verify-2fa') {
    const body = (await request.json().catch(() => null)) as {
      challengeToken?: string;
      code?: string;
      deviceId?: string;
      userAgent?: string;
    } | null;
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!challengeToken || !code) {
      return jsonResponse(
        { error: 'Vui lòng nhập mã xác thực 6 số từ ứng dụng Authenticator (hoặc mã dự phòng).' },
        400
      );
    }

    const challenge = await verifyScopedPayload<TwoFactorChallengePayload>(challengeToken, env);
    if (
      !challenge ||
      challenge.kind !== '2fa_login' ||
      typeof challenge.uid !== 'string' ||
      challenge.role !== 'admin' ||
      typeof challenge.pv !== 'string'
    ) {
      return jsonResponse(
        { error: 'Phiên xác nhận 2FA đã hết hạn (quá 5 phút). Vui lòng đăng nhập lại.' },
        401
      );
    }

    const ip = getClientIp(request);
    const rateKey = `2fa::${ip}::${challenge.uid}`;
    const user2faKey = `2fa-user::${challenge.uid}`;
    const [r1, r2, r3] = await Promise.all([
      checkRateLimitPersistent(env.DB, rateKey, MAX_2FA_FAILURES),
      checkRateLimitPersistent(env.DB, user2faKey, MAX_2FA_FAILURES * 2),
      checkRateLimitPersistent(env.DB, `ip::${ip}`, MAX_IP_LOGIN_FAILURES),
    ]);
    if (!r1.allowed || !r2.allowed || !r3.allowed) {
      const waitSec = Math.max(r1.retryAfterSec || 0, r2.retryAfterSec || 0, r3.retryAfterSec || 0);
      return jsonResponse(
        { error: `Nhập sai mã 2FA quá nhiều lần. Vui lòng thử lại sau ${waitSec} giây.` },
        429,
        { 'Retry-After': String(waitSec) }
      );
    }

    await ensureUsers2faColumns(env.DB);
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(challenge.uid).first();
    const user = row ? mapUserRow(row) : null;
    if (
      !user ||
      user.disabled ||
      user.role !== 'admin' ||
      !user.totpEnabled ||
      !user.totpSecret ||
      (await computePasswordVersionAsync(user.passwordHash)) !== challenge.pv
    ) {
      return jsonResponse(
        { error: 'Trạng thái tài khoản Admin đã thay đổi. Vui lòng đăng nhập lại từ đầu.' },
        401
      );
    }

    const plainTotpSecret = await decryptSecretAtRest(user.totpSecret, env);
    const totpCheck = await verifyTotpCode(plainTotpSecret, code, user.id, env.DB);
    let usedRecoveryCode = false;
    let remainingRecoveryHashes = user.totpRecoveryHashes;

    if (!totpCheck.valid) {
      if (totpCheck.replayed) {
        return jsonResponse(
          { error: 'Mã 6 số này vừa được sử dụng. Vui lòng đợi chu kỳ 30 giây tiếp theo để nhập mã mới.' },
          401
        );
      }
      const recoveryCheck = await verifyAndConsumeRecoveryCode(code, user.totpRecoveryHashes);
      if (!recoveryCheck.valid) {
        await Promise.all([
          recordRateFailurePersistent(env.DB, rateKey),
          recordRateFailurePersistent(env.DB, user2faKey),
          recordRateFailurePersistent(env.DB, `ip::${ip}`),
        ]);
        return jsonResponse(
          { error: 'Mã Authenticator hoặc mã dự phòng không đúng. Kiểm tra lại đồng hồ thiết bị và thử lại.' },
          401
        );
      }
      usedRecoveryCode = true;
      remainingRecoveryHashes = recoveryCheck.remainingHashes;
      await env.DB.prepare('UPDATE users SET totp_recovery_hashes = ?, updated_at = ? WHERE id = ?')
        .bind(JSON.stringify(remainingRecoveryHashes), new Date().toISOString(), user.id)
        .run();
    }

    await Promise.all([
      clearRateLimitPersistent(env.DB, rateKey),
      clearRateLimitPersistent(env.DB, user2faKey),
    ]);

    const now = new Date().toISOString();
    const rawTtl = challenge.rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
    const tokenTtl = Math.min(rawTtl, ADMIN_SESSION_MAX_TTL_SEC);

    // Track Admin 2FA session in `user_devices` (up to 10 active sessions) and bind `did` (SEC-01)
    await ensureCommercialTables(env.DB);
    const rawDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
    const rawUserAgent =
      typeof body?.userAgent === 'string' && body.userAgent.trim()
        ? body.userAgent.trim()
        : request.headers.get('User-Agent') || '';
    const candidateDeviceId = await resolveFreshOrActiveDeviceIdD1(env.DB, user.id, rawDeviceId);
    const info = parseUserAgentDeviceInfo(rawUserAgent);
    const devRes = await upsertUserDeviceD1(env.DB, {
      userId: user.id,
      deviceId: candidateDeviceId,
      deviceLabel: info.deviceLabel,
      browser: info.browser,
      os: info.os,
      maxDevices: ADMIN_MAX_ACTIVE_DEVICES,
    });
    const sessionDeviceId =
      rawDeviceId || devRes.devices.some((d) => d.id === candidateDeviceId)
        ? candidateDeviceId
        : undefined;

    const sessionToken = await createSessionToken(user, tokenTtl, env, sessionDeviceId);

    ctx.waitUntil(
      Promise.all([
        env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, user.id).run(),
        writeAuditLogSafe(
          env.DB,
          user.username,
          usedRecoveryCode ? 'login_2fa_recovery' : 'login_2fa',
          user.username,
          usedRecoveryCode
            ? `Đăng nhập Admin thành công bằng mã dự phòng 2FA (còn ${remainingRecoveryHashes.length} mã).`
            : 'Đăng nhập Admin thành công (đã xác thực 2FA Authenticator · Cloud Gateway).'
        ),
      ]).catch(() => {})
    );

    return jsonResponse({
      ok: true,
      user: toPublicUser({
        ...user,
        totpRecoveryHashes: remainingRecoveryHashes,
        lastLoginAt: now,
      }),
      sessionToken,
      ...(sessionDeviceId ? { deviceId: sessionDeviceId } : {}),
      rememberMe: challenge.rememberMe,
      usedRecoveryCode,
      remainingRecoveryCodes: remainingRecoveryHashes.length,
      storageMode: 'cloudflare_d1',
    });
  }

  // GET /public/auth/me
  if (request.method === 'GET' && url.pathname === '/public/auth/me') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);
    return jsonResponse({
      ok: true,
      user: toPublicUser(auth.user),
      deviceId: auth.payload.did || null,
      storageMode: 'cloudflare_d1',
    });
  }

  // PATCH /public/account/profile — Self-update displayName and/or password (preserves current `did`)
  if (request.method === 'PATCH' && url.pathname === '/public/account/profile') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const body = (await request.json().catch(() => null)) as {
      displayName?: string;
      currentPassword?: string;
      newPassword?: string;
    } | null;
    if (!body) {
      return jsonResponse({ error: 'Thiếu dữ liệu cần cập nhật.' }, 400);
    }

    const trimmedName = typeof body.displayName === 'string' ? body.displayName.trim() : undefined;
    if (trimmedName !== undefined && (trimmedName.length < 2 || trimmedName.length > 60)) {
      return jsonResponse({ error: 'Tên hiển thị cần dài từ 2 đến 60 ký tự.' }, 400);
    }

    const wantsPasswordChange = typeof body.newPassword === 'string' && body.newPassword.length > 0;
    if (wantsPasswordChange) {
      if (
        typeof body.currentPassword !== 'string' ||
        !body.currentPassword ||
        !(await verifyPassword(body.currentPassword, auth.user.passwordHash))
      ) {
        return jsonResponse({ error: 'Mật khẩu hiện tại chưa chính xác.' }, 400);
      }
      if (body.newPassword!.length < 6 || body.newPassword!.length > 128) {
        return jsonResponse({ error: 'Mật khẩu mới cần dài từ 6 đến 128 ký tự.' }, 400);
      }
      if (body.newPassword === body.currentPassword) {
        return jsonResponse({ error: 'Mật khẩu mới cần khác với mật khẩu hiện tại.' }, 400);
      }
    }

    if (trimmedName === undefined && !wantsPasswordChange) {
      return jsonResponse({
        ok: true,
        user: toPublicUser(auth.user),
        passwordChanged: false,
      });
    }

    const now = new Date().toISOString();
    const nextDisplayName = trimmedName !== undefined ? trimmedName : auth.user.displayName;
    const nextPasswordHash = wantsPasswordChange
      ? await hashPasswordPbkdf2(body.newPassword!)
      : auth.user.passwordHash;
    const nextMustChange = wantsPasswordChange ? 0 : auth.user.mustChangePassword ? 1 : 0;

    await env.DB.prepare(
      `UPDATE users
          SET display_name = ?, password_hash = ?, must_change_password = ?, updated_at = ?
        WHERE id = ?`
    )
      .bind(nextDisplayName, nextPasswordHash, nextMustChange, now, auth.user.id)
      .run();

    const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(auth.user.id)
      .first();
    const updatedUser = updatedRow
      ? mapUserRow(updatedRow)
      : {
          ...auth.user,
          displayName: nextDisplayName,
          passwordHash: nextPasswordHash,
          mustChangePassword: Boolean(nextMustChange),
          updatedAt: now,
        };

    const refreshedTtl =
      updatedUser.role === 'admin'
        ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
        : SESSION_REMEMBER_TTL_SEC;
    const refreshedSessionToken = wantsPasswordChange
      ? await createSessionToken(updatedUser, refreshedTtl, env, auth.payload.did)
      : undefined;

    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        auth.user.username,
        wantsPasswordChange ? 'change_password' : 'update_profile',
        auth.user.username,
        wantsPasswordChange
          ? 'Học viên tự đổi mật khẩu tài khoản (Cloud Gateway).'
          : `Học viên cập nhật tên hiển thị thành "${nextDisplayName}" (Cloud Gateway).`
      )
    );

    return jsonResponse({
      ok: true,
      user: toPublicUser(updatedUser),
      passwordChanged: wantsPasswordChange,
      ...(refreshedSessionToken ? { refreshedSessionToken } : {}),
    });
  }

  // POST /public/account/delete — Self-delete & anonymize account (preserves anonymized accounting records)
  if (request.method === 'POST' && url.pathname === '/public/account/delete') {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);
    await ensureSchema(env.DB);

    const body = (await request.json().catch(() => null)) as {
      confirmation?: string;
      confirmText?: string;
      password?: string;
      confirmEmail?: string;
    } | null;
    const phrase = String(body?.confirmation ?? body?.confirmText ?? '').trim().toUpperCase();
    if (phrase !== 'XOA TAI KHOAN') {
      return jsonResponse(
        { error: 'Vui lòng nhập chính xác cụm từ xác nhận "XOA TAI KHOAN".' },
        400
      );
    }

    const providedPassword = typeof body?.password === 'string' ? body.password : '';
    const providedEmail = typeof body?.confirmEmail === 'string' ? body.confirmEmail.trim().toLowerCase() : '';
    const userEmail = (auth.user.email || '').trim().toLowerCase();

    if (auth.user.googleSub) {
      const passwordOk = providedPassword
        ? await verifyPassword(providedPassword, auth.user.passwordHash)
        : false;
      const emailOk = Boolean(userEmail && providedEmail && providedEmail === userEmail);
      if (!passwordOk && !emailOk) {
        return jsonResponse(
          { error: 'Vui lòng nhập đúng mật khẩu hoặc địa chỉ email của tài khoản Google này để xác nhận xóa.' },
          400
        );
      }
    } else if (!providedPassword || !(await verifyPassword(providedPassword, auth.user.passwordHash))) {
      return jsonResponse(
        { error: 'Mật khẩu xác nhận chưa chính xác.' },
        400
      );
    }

    const check = await checkCanAnonymizeUserD1(env.DB, auth.user);
    if (!check.allowed) {
      return jsonResponse({ ok: false, error: check.error }, 409);
    }

    await anonymizeUserD1(env.DB, auth.user, 'account_self_delete');
    return jsonResponse({
      ok: true,
      anonymized: true,
      message:
        'Tài khoản của bạn đã được xóa và ẩn danh hóa thành công. Chứng từ giao dịch (nếu có) đã được ẩn danh và lưu trữ theo quy định kế toán.',
    });
  }

  return null;
}
