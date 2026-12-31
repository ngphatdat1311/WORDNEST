import crypto from 'node:crypto';
import {
  formatAdminAuditDetail,
  isAdminOwner,
  sanitizeAdminScopes,
  type AdminScope,
} from './admin-rbac.ts';
import { getPlanEntitlements, resolveEffectivePlanTier } from './plan-entitlements.ts';
import {
  createSessionTokenWithSecret,
  createTwoFactorChallengeTokenWithSecret,
  createTwoFactorSetupTokenWithSecret,
  hashPassword,
  isValidPassword,
  isValidUsername,
  normalizeEmail,
  normalizePlanTier,
  normalizeUsername,
  toPublicUser,
  verifyPassword,
  verifySessionTokenWithSecret,
  verifyTwoFactorChallengeTokenWithSecret,
  verifyTwoFactorSetupTokenWithSecret,
} from './auth/auth-crypto.server.ts';
import {
  ADMIN_SESSION_MAX_TTL_SEC,
  appendLocalAudit,
  callD1Worker,
  D1_USERS_CACHE_TTL_MS,
  decryptUserRecordSecrets,
  encryptSecretAtRest,
  ensureD1Seeded,
  getCachedD1UserLookup,
  getCachedD1Users,
  getRequestBearerToken,
  getStorageMode,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  isCloudGatewayMode,
  isD1SeededOnce,
  markD1SeededOnce,
  readLocalDb,
  resolveSessionSigningSecret,
  setCachedD1UserLookup,
  setCachedD1Users,
  setRequestBearerToken,
  withLocalDbLock,
  writeLocalDb,
} from './auth/auth-storage.server.ts';
import {
  SESSION_REMEMBER_TTL_SEC,
  type AccountPlanSummary,
  type AuthUserRecord,
  type PlanTier,
  type PublicAuthUser,
  type SessionPayload,
  type TwoFactorChallengePayload,
  type TwoFactorSetupPayload,
  type UserRole,
} from './auth/auth-types.ts';

// Facade re-exports — preserves 100% compatibility with all existing src/ and tests/ callers
export * from './auth/auth-types.ts';
export * from './auth/auth-devices.server.ts';
export * from './auth/auth-progress.server.ts';
export {
  computePasswordVersion,
  hashPassword,
  isEncryptedSecret,
  isValidPassword,
  isValidUsername,
  normalizeEmail,
  normalizePlanTier,
  normalizeUsername,
  toPublicUser,
  verifyPassword,
} from './auth/auth-crypto.server.ts';
export {
  buildD1AuthHeaders,
  buildSeedUsers,
  callD1WorkerJson,
  checkIpLoginRateLimit,
  checkLoginRateLimit,
  checkUsernameLoginRateLimit,
  clearLoginFailures,
  clearUsernameLoginFailures,
  cloudGatewayGetMe,
  cloudGatewayGetMeDetailed,
  cloudGatewayGetProgress,
  cloudGatewayLogin,
  cloudGatewaySaveProgress,
  cloudGatewayVerify2fa,
  decryptSecretAtRest,
  encryptSecretAtRest,
  ensureLocalSessionSecretLoaded,
  extractSessionTokenFromCookieHeader,
  getCloudGatewayUrl,
  getD1Config,
  getD1EndpointUrl,
  getLocalAuthDbCacheStats,
  getLocalAuthDbPath,
  getRequestBearerToken,
  getStorageMode,
  invalidateCloudMeCache,
  invalidateD1UsersCache,
  invalidateLocalAuthDbCache,
  isCloudGatewayMode,
  recordIpLoginFailure,
  recordLoginFailure,
  recordUsernameLoginFailure,
  resolveSessionSigningSecret,
  setRequestBearerToken,
  summarizeProgressPayload,
} from './auth/auth-storage.server.ts';

/**
 * Runtime diagnostics snapshot of configured auth environment flags (boolean/mode only; never exposes secret values).
 */
export function getAuthEnvFlags(): {
  authMode: string;
  hasD1WorkerUrl: boolean;
  hasD1ApiSecret: boolean;
  hasSessionSecret: boolean;
  hasSecretsEncKey: boolean;
  hasAdminPassword: boolean;
} {
  return {
    authMode: (process.env.WORDNEST_AUTH_MODE || '').trim(),
    hasD1WorkerUrl: Boolean((process.env.WORDNEST_D1_WORKER_URL || '').trim()),
    hasD1ApiSecret: Boolean((process.env.WORDNEST_D1_API_SECRET || '').trim()),
    hasSessionSecret: Boolean((process.env.WORDNEST_SESSION_SECRET || '').trim()),
    hasSecretsEncKey: Boolean((process.env.WORDNEST_SECRETS_ENC_KEY || '').trim()),
    hasAdminPassword: Boolean((process.env.WORDNEST_ADMIN_PASSWORD || '').trim()),
  };
}

// ═══ SESSION & 2FA TOKEN SIGNING FACADE ═══

export function createTwoFactorChallengeToken(
  user: AuthUserRecord,
  rememberMe: boolean,
  ttlSeconds = 300
): string {
  return createTwoFactorChallengeTokenWithSecret(
    user,
    rememberMe,
    resolveSessionSigningSecret(),
    ttlSeconds
  );
}

export function verifyTwoFactorChallengeToken(
  token: string | undefined | null
): TwoFactorChallengePayload | null {
  return verifyTwoFactorChallengeTokenWithSecret(token, resolveSessionSigningSecret());
}

export function createTwoFactorSetupToken(
  user: AuthUserRecord,
  secret: string,
  ttlSeconds = 600
): string {
  return createTwoFactorSetupTokenWithSecret(
    user,
    secret,
    resolveSessionSigningSecret(),
    ttlSeconds
  );
}

export function verifyTwoFactorSetupToken(
  token: string | undefined | null
): TwoFactorSetupPayload | null {
  return verifyTwoFactorSetupTokenWithSecret(token, resolveSessionSigningSecret());
}

export function createSessionToken(
  user: AuthUserRecord | PublicAuthUser,
  ttlSeconds: number = SESSION_REMEMBER_TTL_SEC,
  deviceId?: string | null
): string {
  return createSessionTokenWithSecret(user, resolveSessionSigningSecret(), ttlSeconds, deviceId);
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  return verifySessionTokenWithSecret(token, resolveSessionSigningSecret());
}

// ═══ DATA ACCESS LAYER (USERS & TOTP) ═══

async function postD1AuditLog(
  actor: string,
  action: string,
  target: string,
  detail: string,
  createdAt: string
) {
  await callD1Worker('/api/audit', {
    method: 'POST',
    body: JSON.stringify({
      id: `log_${crypto.randomBytes(6).toString('hex')}`,
      actor,
      action,
      target,
      detail,
      createdAt,
    }),
  }).catch(() => {});
}

export async function dbListUsers(forceRefresh = false): Promise<AuthUserRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const cached = getCachedD1Users();
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < D1_USERS_CACHE_TTL_MS) {
      return cached.users;
    }
    await ensureD1Seeded();
    const res = await callD1Worker<{ users: AuthUserRecord[] }>('/api/users', { method: 'GET' });
    const users = Array.isArray(res.users) ? res.users.map((u) => decryptUserRecordSecrets(u)) : [];
    setCachedD1Users(users);
    return users;
  }
  return (await readLocalDb()).users;
}

async function findD1UserIndexed(
  kind: 'id' | 'username' | 'email' | 'googleSub',
  value: string,
  matchFromList: (u: AuthUserRecord) => boolean,
  options?: { bypassCache?: boolean }
): Promise<AuthUserRecord | null> {
  const cacheKey = `${kind}:${value}`;
  if (!options?.bypassCache) {
    const cachedSingle = getCachedD1UserLookup(cacheKey);
    if (cachedSingle.hit) {
      return cachedSingle.user;
    }

    const cachedList = getCachedD1Users();
    if (cachedList && Date.now() - cachedList.fetchedAt < D1_USERS_CACHE_TTL_MS) {
      const found = cachedList.users.find(matchFromList) || null;
      setCachedD1UserLookup(cacheKey, found);
      return found;
    }
  }

  const query = `/api/users/lookup?${kind}=${encodeURIComponent(value)}`;
  try {
    let res = await callD1Worker<{ user: AuthUserRecord | null }>(query, { method: 'GET' });
    if (!res.user && !isD1SeededOnce() && !isCloudGatewayMode()) {
      await ensureD1Seeded();
      res = await callD1Worker<{ user: AuthUserRecord | null }>(query, { method: 'GET' });
    }
    if (res.user) {
      markD1SeededOnce();
    }
    const mapped = res.user ? decryptUserRecordSecrets(res.user) : null;
    setCachedD1UserLookup(cacheKey, mapped);
    return mapped;
  } catch (err) {
    const status = (err as Error & { status?: number })?.status;
    if (status !== 404) {
      throw err;
    }
    // Backwards-compatible fallback for legacy D1 Workers / test mocks without `/api/users/lookup`
    const users = await dbListUsers();
    return users.find(matchFromList) || null;
  }
}

export async function dbFindUserByUsername(username: string): Promise<AuthUserRecord | null> {
  const norm = normalizeUsername(username);
  if (!norm) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    return findD1UserIndexed('username', norm, (u) => u.username === norm);
  }
  return (await readLocalDb()).users.find((u) => u.username === norm) || null;
}

export async function dbFindUserById(
  id: string,
  options?: { bypassCache?: boolean }
): Promise<AuthUserRecord | null> {
  const clean = String(id || '').trim();
  if (!clean) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    return findD1UserIndexed('id', clean, (u) => u.id === clean, options);
  }
  return (await readLocalDb()).users.find((u) => u.id === clean) || null;
}

export async function dbFindUserByEmail(email: string): Promise<AuthUserRecord | null> {
  const norm = normalizeEmail(email);
  if (!norm) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    return findD1UserIndexed('email', norm, (u) => Boolean(u.email && normalizeEmail(u.email) === norm));
  }
  return (await readLocalDb()).users.find((u) => u.email && normalizeEmail(u.email) === norm) || null;
}

export async function dbFindUserByGoogleSub(googleSub: string): Promise<AuthUserRecord | null> {
  const clean = String(googleSub || '').trim();
  if (!clean) return null;
  if (getStorageMode() === 'cloudflare_d1') {
    return findD1UserIndexed('googleSub', clean, (u) => u.googleSub === clean);
  }
  return (await readLocalDb()).users.find((u) => u.googleSub === clean) || null;
}

export async function dbMarkUserLogin(
  userId: string,
  username: string,
  detail = 'Đăng nhập thành công vào WordNest.',
  action = 'login'
): Promise<void> {
  const now = new Date().toISOString();
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ lastLoginAt: now }),
    });
    await postD1AuditLog(username, action, username, detail, now);
    invalidateD1UsersCache();
    return;
  }
  await withLocalDbLock(async () => {
    const db = await readLocalDb();
    const u = db.users.find((x) => x.id === userId);
    if (u) {
      u.lastLoginAt = now;
      appendLocalAudit(db, username, action, username, detail);
      await writeLocalDb(db);
    }
  });
}

export async function dbCreateUser(params: {
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
  actor: string;
  mustChangePassword?: boolean;
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  clubName?: string | null;
  adminScopes?: readonly AdminScope[] | null;
}): Promise<AuthUserRecord> {
  const username = normalizeUsername(params.username);
  if (!isValidUsername(username)) {
    throw new Error('Tên đăng nhập phải dài 3–32 ký tự, chỉ gồm chữ thường, số và dấu . _ -');
  }
  if (!isValidPassword(params.password)) {
    throw new Error('Mật khẩu phải từ 6 đến 128 ký tự.');
  }
  const displayName = String(params.displayName || '').trim().slice(0, 60) || username;
  const email = params.email ? normalizeEmail(params.email) : null;
  const googleSub = params.googleSub ? String(params.googleSub).trim() : null;
  const now = new Date().toISOString();
  const resolvedRole: UserRole =
    params.role === 'admin' || params.role === 'teacher' || params.role === 'club_leader'
      ? params.role
      : 'learner';
  // Least-privilege default — newly created admin without explicit scopes starts with `['support']`
  // (never silently escalated to `owner`).
  const sanitizedScopes = sanitizeAdminScopes(params.adminScopes);
  const resolvedAdminScopes: AdminScope[] | null | undefined =
    resolvedRole === 'admin' ? (sanitizedScopes !== null ? sanitizedScopes : ['support']) : undefined;
  const record: AuthUserRecord = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    username,
    displayName,
    role: resolvedRole,
    passwordHash: hashPassword(params.password),
    disabled: false,
    mustChangePassword: Boolean(params.mustChangePassword),
    email,
    emailVerified: Boolean(params.emailVerified),
    googleSub,
    planTier: normalizePlanTier(params.planTier),
    planExpiresAt: params.planExpiresAt ?? null,
    clubName: params.clubName ?? null,
    ...(resolvedAdminScopes !== undefined ? { adminScopes: resolvedAdminScopes } : {}),
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const existing = await dbFindUserByUsername(username);
    if (existing) {
      throw new Error(`Tài khoản "${username}" đã tồn tại.`);
    }
    if (email) {
      const existingEmail = await dbFindUserByEmail(email);
      if (existingEmail) {
        throw new Error(`Email "${email}" đã được đăng ký.`);
      }
    }
    await callD1Worker('/api/users', { method: 'POST', body: JSON.stringify(record) });
    invalidateD1UsersCache();
    await postD1AuditLog(
      params.actor,
      'create_user',
      username,
      `Cấp tài khoản mới (${record.role}) cho ${displayName}.`,
      now
    );
    return record;
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    if (db.users.some((u) => u.username === username)) {
      throw new Error(`Tài khoản "${username}" đã tồn tại.`);
    }
    if (email && db.users.some((u) => u.email && normalizeEmail(u.email) === email)) {
      throw new Error(`Email "${email}" đã được đăng ký.`);
    }
    db.users.push(record);
    appendLocalAudit(
      db,
      params.actor,
      'create_user',
      username,
      `Cấp tài khoản mới (${record.role}) cho ${displayName}.`
    );
    await writeLocalDb(db);
    return record;
  });
}

export async function dbUpdateUser(params: {
  userId: string;
  actor: string;
  actorId: string;
  displayName?: string;
  role?: UserRole;
  disabled?: boolean;
  mustChangePassword?: boolean;
  newPassword?: string;
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  clubName?: string | null;
  adminScopes?: readonly AdminScope[] | null;
  resetTwoFactor?: boolean;
  reason?: string;
  deviceId?: string;
}): Promise<AuthUserRecord & { _refreshedSessionToken?: string }> {
  const target = await dbFindUserById(params.userId);
  if (!target) {
    throw new Error('Không tìm thấy tài khoản.');
  }

  if (params.userId === params.actorId && params.disabled === true) {
    throw new Error('Không thể tự khóa tài khoản Admin đang đăng nhập.');
  }
  if (params.userId === params.actorId && params.role && params.role !== 'admin') {
    throw new Error('Không thể tự hạ quyền tài khoản Admin đang đăng nhập.');
  }
  const nextAdminScopesCandidate =
    params.adminScopes !== undefined ? sanitizeAdminScopes(params.adminScopes) : undefined;
  // Security (ADM-002): Resolve effective next scopes BEFORE evaluating removesOwnerScope
  // so sending { adminScopes: null } on the sole legacy Owner cannot bypass the last-Owner check.
  const resolvedNextAdminScopes =
    nextAdminScopesCandidate === undefined
      ? undefined
      : nextAdminScopesCandidate === null
        ? target.adminScopes ?? ['support']
        : nextAdminScopesCandidate;
  const removesOwnerScope =
    isAdminOwner(target) &&
    ((params.role && params.role !== 'admin') ||
      params.disabled === true ||
      (resolvedNextAdminScopes !== undefined && !resolvedNextAdminScopes.includes('owner')));

  if (
    target.role === 'admin' &&
    ((params.role && params.role !== 'admin') || params.disabled === true || removesOwnerScope)
  ) {
    const users = await dbListUsers(true);
    const activeAdmins = users.filter(
      (u) => u.role === 'admin' && !u.disabled && u.id !== target.id
    );
    if (activeAdmins.length === 0) {
      throw new Error('Hệ thống phải còn ít nhất 1 tài khoản Admin hoạt động.');
    }
    if (removesOwnerScope) {
      const remainingOwners = activeAdmins.filter((u) => isAdminOwner(u));
      if (remainingOwners.length === 0) {
        throw new Error('Hệ thống phải còn ít nhất 1 Chủ hệ thống (Owner) hoạt động.');
      }
    }
  }

  const now = new Date().toISOString();
  const patch: Partial<AuthUserRecord> = { updatedAt: now };
  const changes: string[] = [];

  if (typeof params.displayName === 'string' && params.displayName.trim()) {
    patch.displayName = params.displayName.trim().slice(0, 60);
    changes.push(`tên="${patch.displayName}"`);
  }
  if (
    params.role === 'admin' ||
    params.role === 'teacher' ||
    params.role === 'club_leader' ||
    params.role === 'learner'
  ) {
    patch.role = params.role;
    changes.push(`quyền=${params.role}`);
    if (params.role !== 'admin') {
      if (target.totpEnabled) {
        patch.totpEnabled = false;
        patch.totpSecret = null;
        patch.totpRecoveryHashes = [];
        changes.push('gỡ 2FA Admin');
      }
      if (target.adminScopes !== undefined) {
        patch.adminScopes = null;
      }
    } else if (target.role !== 'admin' && nextAdminScopesCandidate === undefined) {
      // Newly promoted admin defaults to least-privilege `['support']` unless explicit scopes passed
      patch.adminScopes = ['support'];
      changes.push('nhóm quyền=support');
    }
  }
  if (nextAdminScopesCandidate !== undefined && (patch.role ?? target.role) === 'admin') {
    // Parity with Worker: NEVER allow explicit `null` to escalate a scoped admin back to legacy `owner`.
    const safeScopes =
      nextAdminScopesCandidate === null
        ? target.adminScopes ?? ['support']
        : nextAdminScopesCandidate;
    patch.adminScopes = safeScopes;
    changes.push(
      `nhóm quyền=${safeScopes.join('+') || 'none'}`
    );
  }
  if (typeof params.disabled === 'boolean') {
    patch.disabled = params.disabled;
    changes.push(params.disabled ? 'đã khóa' : 'mở khóa');
  }
  if (typeof params.mustChangePassword === 'boolean') {
    patch.mustChangePassword = params.mustChangePassword;
    changes.push(params.mustChangePassword ? 'yêu cầu đổi MK' : 'tắt yêu cầu đổi MK');
  }
  if (typeof params.newPassword === 'string' && params.newPassword.length > 0) {
    if (!isValidPassword(params.newPassword)) {
      throw new Error('Mật khẩu mới phải từ 6 đến 128 ký tự.');
    }
    patch.passwordHash = hashPassword(params.newPassword);
    if (typeof params.mustChangePassword !== 'boolean') {
      patch.mustChangePassword = false;
    }
    changes.push('đổi mật khẩu');
  }
  if (params.email !== undefined) {
    patch.email = params.email ? normalizeEmail(params.email) : null;
    changes.push(`email=${patch.email || 'trống'}`);
  }
  if (typeof params.emailVerified === 'boolean') {
    patch.emailVerified = params.emailVerified;
    changes.push(params.emailVerified ? 'xác thực email' : 'bỏ xác thực email');
  }
  if (params.resetTwoFactor === true) {
    patch.totpEnabled = false;
    patch.totpSecret = null;
    patch.totpRecoveryHashes = [];
    changes.push('gỡ 2FA khẩn cấp');
  }
  if (params.googleSub !== undefined) {
    patch.googleSub = params.googleSub ? String(params.googleSub).trim() : null;
  }
  if (params.planTier !== undefined) {
    patch.planTier = normalizePlanTier(params.planTier);
    changes.push(`gói=${patch.planTier}`);
  }
  if (params.planExpiresAt !== undefined) {
    patch.planExpiresAt = params.planExpiresAt ?? null;
  }
  if (params.clubName !== undefined) {
    patch.clubName = params.clubName ?? null;
  }

  const detailSummary = changes.length
    ? `Cập nhật ${target.username}: ${changes.join(', ')}`
    : `Cập nhật ${target.username}`;
  const detail = params.reason
    ? formatAdminAuditDetail({ result: 'ok', summary: detailSummary, reason: params.reason })
    : detailSummary;

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1Worker<{ user: AuthUserRecord; refreshedSessionToken?: string }>(
      `/api/users/${encodeURIComponent(target.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    invalidateD1UsersCache();
    invalidateCloudMeCache();
    await postD1AuditLog(
      params.actor,
      patch.passwordHash ? 'reset_password' : 'update_user',
      target.username,
      detail,
      now
    );
    const rawMerged: AuthUserRecord = res.user
      ? decryptUserRecordSecrets(res.user)
      : { ...target, ...patch };
    const merged: AuthUserRecord & { _refreshedSessionToken?: string } = {
      ...rawMerged,
      ...(patch.passwordHash ? { passwordHash: patch.passwordHash } : {}),
    };
    if (res.refreshedSessionToken) {
      merged._refreshedSessionToken = res.refreshedSessionToken;
    } else if (
      !isCloudGatewayMode() &&
      params.userId === params.actorId &&
      typeof patch.passwordHash === 'string'
    ) {
      // Direct D1 mode (T8-09 / VAL-SEC-01): mint refreshed session token with updated password version (`pv`),
      // preserving `did` and capping Admin TTL at 24h (`ADMIN_SESSION_MAX_TTL_SEC`).
      const refreshTtl =
        merged.role === 'admin'
          ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
          : SESSION_REMEMBER_TTL_SEC;
      const cleanDid = typeof params.deviceId === 'string' ? params.deviceId.trim() || undefined : undefined;
      merged._refreshedSessionToken = createSessionToken(merged, refreshTtl, cleanDid);
    }
    return merged;
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản.');
    db.users[idx] = { ...db.users[idx], ...patch };
    appendLocalAudit(
      db,
      params.actor,
      patch.passwordHash ? 'reset_password' : 'update_user',
      target.username,
      detail
    );
    await writeLocalDb(db);
    const updatedLocal: AuthUserRecord & { _refreshedSessionToken?: string } = {
      ...db.users[idx],
    };
    if (params.userId === params.actorId && typeof patch.passwordHash === 'string') {
      const refreshTtl =
        updatedLocal.role === 'admin'
          ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
          : SESSION_REMEMBER_TTL_SEC;
      const cleanDid = typeof params.deviceId === 'string' ? params.deviceId.trim() || undefined : undefined;
      updatedLocal._refreshedSessionToken = createSessionToken(
        updatedLocal,
        refreshTtl,
        cleanDid
      );
    }
    return updatedLocal;
  });
}

export async function dbDeleteUser(params: {
  userId: string;
  actor: string;
  actorId: string;
  reason?: string;
}): Promise<void> {
  if (params.userId === params.actorId) {
    throw new Error('Không thể tự xóa tài khoản Admin đang đăng nhập.');
  }
  const target = await dbFindUserById(params.userId);
  if (!target) {
    throw new Error('Không tìm thấy tài khoản để xóa.');
  }
  if (target.role === 'admin') {
    const users = await dbListUsers(true);
    const remainingAdmins = users.filter(
      (u) => u.role === 'admin' && !u.disabled && u.id !== target.id
    );
    if (remainingAdmins.length === 0) {
      throw new Error('Không thể xóa Admin cuối cùng của hệ thống.');
    }
    if (isAdminOwner(target)) {
      const remainingOwners = remainingAdmins.filter((u) => isAdminOwner(u));
      if (remainingOwners.length === 0) {
        throw new Error('Không thể xóa Chủ hệ thống (Owner) cuối cùng.');
      }
    }
  }

  const now = new Date().toISOString();
  const deleteDetail = formatAdminAuditDetail({
    result: 'ok',
    summary: `Đã xóa tài khoản ${target.username} và dữ liệu tiến độ liên quan.`,
    reason: params.reason,
  });
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker(`/api/users/${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    invalidateD1UsersCache();
    await postD1AuditLog(
      params.actor,
      'delete_user',
      target.username,
      deleteDetail,
      now
    );
    return;
  }

  await withLocalDbLock(async () => {
    const db = await readLocalDb();
    db.users = db.users.filter((u) => u.id !== target.id);
    delete db.progress[target.id];
    if (db.devices) delete db.devices[target.id];
    appendLocalAudit(
      db,
      params.actor,
      'delete_user',
      target.username,
      deleteDetail
    );
    await writeLocalDb(db);
  });
}

async function patchAdminTotp(params: {
  userId: string;
  actor: string;
  roleError: string;
  patch: Partial<AuthUserRecord>;
  d1Patch?: Partial<AuthUserRecord>;
  action: string;
  detail: (username: string) => string;
}): Promise<AuthUserRecord> {
  invalidateD1UsersCache();
  const target = await dbFindUserById(params.userId);
  if (!target || target.role !== 'admin') {
    throw new Error(params.roleError);
  }
  const now = new Date().toISOString();
  const fullPatch: Partial<AuthUserRecord> = { ...params.patch, updatedAt: now };
  const detailText = params.detail(target.username);

  if (getStorageMode() === 'cloudflare_d1') {
    const bodyPatch = params.d1Patch ? { ...params.d1Patch, updatedAt: now } : fullPatch;
    const res = await callD1Worker<{ user: AuthUserRecord }>(
      `/api/users/${encodeURIComponent(target.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(bodyPatch),
      }
    );
    invalidateD1UsersCache();
    await postD1AuditLog(params.actor, params.action, target.username, detailText, now);
    return res.user ? decryptUserRecordSecrets(res.user) : { ...target, ...fullPatch };
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản Admin.');
    db.users[idx] = { ...db.users[idx], ...fullPatch };
    appendLocalAudit(db, params.actor, params.action, target.username, detailText);
    await writeLocalDb(db);
    return db.users[idx];
  });
}

export async function dbEnableAdminTotp(params: {
  userId: string;
  actor: string;
  secret: string;
  recoveryHashes: string[];
}): Promise<AuthUserRecord> {
  const patch: Partial<AuthUserRecord> = {
    totpEnabled: true,
    totpSecret: params.secret,
    totpRecoveryHashes: params.recoveryHashes,
  };
  return patchAdminTotp({
    userId: params.userId,
    actor: params.actor,
    roleError: 'Chỉ tài khoản Quản trị viên (Admin) mới được bật xác thực 2FA.',
    patch,
    d1Patch: { ...patch, totpSecret: encryptSecretAtRest(params.secret) },
    action: 'enable_2fa',
    detail: (username) => `Đã bật xác thực 2 lớp (Authenticator 2FA) cho Admin @${username}.`,
  });
}

export async function dbDisableAdminTotp(params: {
  userId: string;
  actor: string;
}): Promise<AuthUserRecord> {
  return patchAdminTotp({
    userId: params.userId,
    actor: params.actor,
    roleError: 'Chỉ tài khoản Quản trị viên (Admin) mới có cài đặt 2FA.',
    patch: { totpEnabled: false, totpSecret: null, totpRecoveryHashes: [] },
    action: 'disable_2fa',
    detail: (username) => `Đã tắt xác thực 2 lớp (Authenticator 2FA) cho Admin @${username}.`,
  });
}

export async function dbUpdateAdminRecoveryHashes(params: {
  userId: string;
  actor: string;
  recoveryHashes: string[];
  action: 'regenerate_2fa_codes' | 'use_2fa_recovery_code';
  detail: string;
}): Promise<AuthUserRecord> {
  return patchAdminTotp({
    userId: params.userId,
    actor: params.actor,
    roleError: 'Chỉ tài khoản Quản trị viên (Admin) mới có mã dự phòng 2FA.',
    patch: { totpRecoveryHashes: params.recoveryHashes },
    action: params.action,
    detail: () => params.detail,
  });
}

export function buildAccountPlanSummary(
  user: PublicAuthUser,
  tutorQuotaUsed = 0
): AccountPlanSummary {
  const effectiveTier = resolveEffectivePlanTier(user);
  const spec = getPlanEntitlements(effectiveTier);
  return {
    tier: effectiveTier,
    label:
      user.clubName && effectiveTier === 'club' ? `${spec.label} · ${user.clubName}` : spec.label,
    badgeText: spec.badgeText,
    expiresAt: user.planExpiresAt ?? null,
    tutorQuotaUsed: Math.max(0, Math.round(tutorQuotaUsed)),
    tutorQuotaLimit: spec.tutorQuotaLimit,
    tutorQuotaPeriod: spec.tutorQuotaPeriod,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
  };
}

export async function dbSelfUpdateAccount(params: {
  userId: string;
  displayName?: string;
  currentPassword?: string;
  newPassword?: string;
  deviceId?: string;
}): Promise<{
  user: PublicAuthUser;
  passwordChanged: boolean;
  refreshedSessionToken?: string;
}> {
  const trimmedName = typeof params.displayName === 'string' ? params.displayName.trim() : undefined;
  if (trimmedName !== undefined && (trimmedName.length < 2 || trimmedName.length > 60)) {
    throw new Error('Tên hiển thị cần dài từ 2 đến 60 ký tự.');
  }

  const wantsPasswordChange =
    typeof params.newPassword === 'string' && params.newPassword.length > 0;
  if (wantsPasswordChange) {
    if (!isValidPassword(params.newPassword!)) {
      throw new Error('Mật khẩu mới cần dài từ 6 đến 128 ký tự.');
    }
    if (params.newPassword === params.currentPassword) {
      throw new Error('Mật khẩu mới cần khác với mật khẩu hiện tại.');
    }
  }

  if (isCloudGatewayMode()) {
    const res = await callD1Worker<{
      ok?: boolean;
      user: PublicAuthUser;
      passwordChanged?: boolean;
      refreshedSessionToken?: string;
    }>('/public/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        ...(trimmedName !== undefined ? { displayName: trimmedName } : {}),
        ...(wantsPasswordChange
          ? { currentPassword: params.currentPassword || '', newPassword: params.newPassword }
          : {}),
      }),
    });
    invalidateCloudMeCache();
    if (res.refreshedSessionToken && getRequestBearerToken()) {
      setRequestBearerToken(res.refreshedSessionToken);
    }
    return {
      user: res.user,
      passwordChanged: Boolean(res.passwordChanged),
      refreshedSessionToken: res.refreshedSessionToken,
    };
  }

  const target = await dbFindUserById(params.userId);
  if (!target || target.disabled) {
    throw new Error('Không tìm thấy tài khoản đang hoạt động.');
  }

  if (wantsPasswordChange) {
    if (!params.currentPassword || !verifyPassword(params.currentPassword, target.passwordHash)) {
      throw new Error('Mật khẩu hiện tại chưa chính xác.');
    }
  }

  if (trimmedName === undefined && !wantsPasswordChange) {
    return { user: toPublicUser(target), passwordChanged: false };
  }

  const cleanDeviceId =
    typeof params.deviceId === 'string' ? params.deviceId.trim() || undefined : undefined;
  const updated = await dbUpdateUser({
    userId: target.id,
    actor: target.username,
    actorId: target.id,
    deviceId: cleanDeviceId,
    ...(trimmedName !== undefined ? { displayName: trimmedName } : {}),
    ...(wantsPasswordChange ? { newPassword: params.newPassword } : {}),
  });

  let refreshedSessionToken = updated._refreshedSessionToken;
  if (wantsPasswordChange) {
    // Always embed current deviceId & cap Admin TTL to 24h (VAL-SEC-01)
    const selfRefreshTtl =
      updated.role === 'admin'
        ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
        : SESSION_REMEMBER_TTL_SEC;
    refreshedSessionToken = createSessionToken(updated, selfRefreshTtl, cleanDeviceId);
  }

  return {
    user: toPublicUser(updated),
    passwordChanged: wantsPasswordChange,
    ...(refreshedSessionToken ? { refreshedSessionToken } : {}),
  };
}

export async function dbSelfDeleteAccount(params: {
  userId: string;
  confirmation: string;
  password?: string;
  confirmEmail?: string;
}): Promise<{ ok: true; anonymized: true }> {
  const { executeSelfDeleteAccount } = await import('./auth/account-self-delete.server');
  return executeSelfDeleteAccount(params, { dbFindUserById, dbListUsers });
}
