import { hashTokenKey } from './auth-crypto.server.ts';
import {
  CloudGatewayHttpError,
  ProgressConflictError,
  type PublicAuthUser,
  type StorageBackendMode,
  type UserProgressRecord,
} from './auth-types.ts';
import {
  getCloudGatewayUrl,
  getRequestBearerToken,
  ProgressPayloadTooLargeError,
  resolveMaxProgressBytes,
} from './d1-client.server.ts';
import {
  CLOUD_ME_CACHE_TTL_MS,
  cloudMeCache,
  extractUnverifiedTokenClaims,
  getCloudMeCacheEpoch,
  getOfflineAuthState,
  getOfflineNowMs,
  MAX_CLOUD_ME_CACHE_ENTRIES,
  persistOfflineSnapshotIfSealerAvailable,
  registerRemoteRevocationResetHook,
  resolveOfflineGraceSession,
  revokeOfflineAuthSession,
  type CloudGatewayMeResult,
} from './offline-auth.server.ts';

export async function cloudGatewayLogin(params: {
  username: string;
  password: string;
  rememberMe: boolean;
  deviceId?: string;
  userAgent?: string;
}): Promise<
  | {
      ok: true;
      requiresTwoFactor: true;
      challengeToken: string;
      username: string;
      displayName: string;
      rememberMe: boolean;
    }
  | {
      ok: true;
      requiresTwoFactor?: false;
      user: PublicAuthUser;
      sessionToken: string;
      deviceId?: string;
      rememberMe: boolean;
      storageMode: StorageBackendMode;
    }
> {
  const cloudUrl = getCloudGatewayUrl();
  if (!cloudUrl) {
    throw new CloudGatewayHttpError('Chưa cấu hình máy chủ WordNest Cloud.', 503);
  }
  let res: Response;
  try {
    res = await fetch(`${cloudUrl}/public/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });
  } catch {
    throw new CloudGatewayHttpError(
      'Không thể kết nối máy chủ tài khoản WordNest Cloud. Vui lòng kiểm tra kết nối Internet và thử lại.',
      503
    );
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const errMsg =
      typeof body.error === 'string'
        ? body.error
        : res.status === 404
          ? 'Máy chủ WordNest Cloud chưa được cập nhật cổng đăng nhập mới. Liên hệ Admin để cập nhật Worker.'
          : `Đăng nhập thất bại (HTTP ${res.status}).`;
    throw new CloudGatewayHttpError(errMsg, res.status, res.headers.get('Retry-After') || undefined);
  }
  if (body.requiresTwoFactor && typeof body.challengeToken === 'string') {
    return {
      ok: true,
      requiresTwoFactor: true,
      challengeToken: body.challengeToken,
      username: String(body.username || params.username),
      displayName: String(body.displayName || params.username),
      rememberMe: body.rememberMe !== false,
    };
  }
  if (!body.user || typeof body.sessionToken !== 'string') {
    throw new CloudGatewayHttpError('Phản hồi đăng nhập từ máy chủ không hợp lệ.', 502);
  }
  return {
    ok: true,
    user: body.user as PublicAuthUser,
    sessionToken: body.sessionToken,
    ...(typeof body.deviceId === 'string' && body.deviceId.trim()
      ? { deviceId: body.deviceId.trim() }
      : {}),
    rememberMe: body.rememberMe !== false,
    storageMode: 'cloudflare_d1',
  };
}

export async function cloudGatewayVerify2fa(params: {
  challengeToken: string;
  code: string;
  deviceId?: string;
  userAgent?: string;
}): Promise<{
  ok: true;
  user: PublicAuthUser;
  sessionToken: string;
  deviceId?: string;
  rememberMe: boolean;
  usedRecoveryCode: boolean;
  remainingRecoveryCodes: number;
  storageMode: StorageBackendMode;
}> {
  const cloudUrl = getCloudGatewayUrl();
  if (!cloudUrl) {
    throw new CloudGatewayHttpError('Chưa cấu hình máy chủ WordNest Cloud.', 503);
  }
  let res: Response;
  try {
    res = await fetch(`${cloudUrl}/public/auth/verify-2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });
  } catch {
    throw new CloudGatewayHttpError(
      'Không thể kết nối máy chủ xác thực 2FA WordNest Cloud. Kiểm tra kết nối Internet và thử lại.',
      503
    );
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new CloudGatewayHttpError(
      typeof body.error === 'string' ? body.error : `Xác thực 2FA thất bại (HTTP ${res.status}).`,
      res.status,
      res.headers.get('Retry-After') || undefined
    );
  }
  if (!body.user || typeof body.sessionToken !== 'string') {
    throw new CloudGatewayHttpError('Phản hồi xác thực 2FA từ máy chủ không hợp lệ.', 502);
  }
  return {
    ok: true,
    user: body.user as PublicAuthUser,
    sessionToken: body.sessionToken,
    ...(typeof body.deviceId === 'string' && body.deviceId.trim()
      ? { deviceId: body.deviceId.trim() }
      : {}),
    rememberMe: body.rememberMe !== false,
    usedRecoveryCode: Boolean(body.usedRecoveryCode),
    remainingRecoveryCodes: Number(body.remainingRecoveryCodes) || 0,
    storageMode: 'cloudflare_d1',
  };
}

export async function cloudGatewayGetMeDetailed(
  token: string,
  opts?: { expectedDeviceId?: string; bypassCache?: boolean }
): Promise<CloudGatewayMeResult> {
  const cloudUrl = getCloudGatewayUrl();
  if (!cloudUrl || !token) return { user: null, deviceEvicted: false, offlineMode: false };
  const nowMs = getOfflineNowMs();
  const cacheKey = hashTokenKey(token);
  const cached = cloudMeCache.get(cacheKey);
  if (
    !opts?.bypassCache &&
    cached &&
    cached.logoutGeneration === getOfflineAuthState().logoutGeneration &&
    nowMs - cached.fetchedAt >= 0 &&
    nowMs - cached.fetchedAt < CLOUD_ME_CACHE_TTL_MS
  ) {
    return {
      user: cached.user,
      deviceEvicted: false,
      deviceId: cached.deviceId,
      offlineMode: false,
    };
  }
  // FR-MED-2: Snapshot invalidation epoch BEFORE calling Worker so a slow in-flight `/public/auth/me`
  // that started before `invalidateCloudMeCache()` can NEVER write stale entitlement back into cache.
  const requestEpoch = getCloudMeCacheEpoch();
  try {
    const res = await fetch(`${cloudUrl}/public/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });

    // MR-14 Pillar 4: Explicit 401/403 revokes RAM cache AND sealed offline snapshot immediately!
    if (res.status === 401 || res.status === 403) {
      const errBody = (await res.json().catch(() => ({}))) as { deviceEvicted?: boolean };
      await revokeOfflineAuthSession({ token, incrementGeneration: true });
      return {
        user: null,
        deviceEvicted: res.status === 401 && Boolean(errBody.deviceEvicted),
        offlineMode: false,
      };
    }

    // MR-14 Pillar 4: Transient 5xx / 429 preserves valid cached/sealed offline session!
    if (res.status >= 500 || res.status === 429) {
      return resolveOfflineGraceSession({
        token,
        cached,
        requestEpoch,
        expectedDeviceId: opts?.expectedDeviceId,
      });
    }

    if (!res.ok) {
      cloudMeCache.delete(cacheKey);
      return { user: null, deviceEvicted: false, offlineMode: false };
    }

    const body = (await res.json().catch(() => ({}))) as {
      user?: PublicAuthUser;
      deviceId?: string | null;
      serverTimeMs?: number;
    };
    if (!body.user || typeof body.user.id !== 'string') {
      return { user: null, deviceEvicted: false, offlineMode: false };
    }

    const verifiedAtMs = getOfflineNowMs();
    const dateHeader = res.headers.get('date');
    const parsedHeaderUtc = dateHeader ? Date.parse(dateHeader) : NaN;
    const serverUtcMs =
      typeof body.serverTimeMs === 'number' && Number.isFinite(body.serverTimeMs)
        ? body.serverTimeMs
        : Number.isFinite(parsedHeaderUtc)
          ? parsedHeaderUtc
          : verifiedAtMs;

    getOfflineAuthState().lastKnownServerUtcMs = Math.max(
      getOfflineAuthState().lastKnownServerUtcMs,
      serverUtcMs
    );
    getOfflineAuthState().maxObservedWallClockMs = Math.max(
      getOfflineAuthState().maxObservedWallClockMs,
      verifiedAtMs,
      serverUtcMs
    );
    getOfflineAuthState().clockRollbackDetected = false;

    const deviceId =
      typeof body.deviceId === 'string' && body.deviceId.trim() ? body.deviceId.trim() : undefined;
    const tokenClaims = extractUnverifiedTokenClaims(token);

    if (getCloudMeCacheEpoch() === requestEpoch) {
      if (cloudMeCache.size >= MAX_CLOUD_ME_CACHE_ENTRIES) {
        const oldest = cloudMeCache.keys().next().value;
        if (oldest !== undefined) cloudMeCache.delete(oldest);
      }
      cloudMeCache.set(cacheKey, {
        user: body.user,
        deviceId,
        fetchedAt: verifiedAtMs,
        verifiedAtMs,
        lastServerUtcMs: serverUtcMs,
        tokenExpMs: tokenClaims.expMs,
        logoutGeneration: getOfflineAuthState().logoutGeneration,
      });
      await persistOfflineSnapshotIfSealerAvailable({
        token,
        user: body.user,
        deviceId,
        verifiedAtMs,
        lastServerUtcMs: serverUtcMs,
        tokenExpMs: tokenClaims.expMs,
        requestEpoch,
      });
    }
    return { user: body.user, deviceEvicted: false, deviceId, offlineMode: false };
  } catch {
    // MR-14 Pillar 4: Network/timeout failure preserves valid cached/sealed offline session!
    return resolveOfflineGraceSession({
      token,
      cached,
      requestEpoch,
      expectedDeviceId: opts?.expectedDeviceId,
    });
  }
}

export const DEFAULT_REMOTE_REVOKE_TIMEOUT_MS = 700;
export const DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS: readonly number[] = [5_000, 15_000, 45_000];
const MAX_PENDING_REMOTE_REVOCATIONS = 64;

interface PendingRemoteRevocationEntry {
  id: string;
  cloudUrl: string;
  deviceId: string;
  token: string; // Strictly RAM-only; NEVER persisted to disk or logged
  attempt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const pendingRemoteRevocations = new Map<string, PendingRemoteRevocationEntry>();
let remoteRevokeRetryDelaysMs: readonly number[] = DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS;

export function setRemoteRevocationRetryDelaysForTests(delaysMs?: readonly number[]): void {
  remoteRevokeRetryDelaysMs =
    Array.isArray(delaysMs) && delaysMs.length > 0
      ? delaysMs.slice(0, 3)
      : DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS;
}

export function clearPendingRemoteRevocationsForTests(): void {
  for (const entry of pendingRemoteRevocations.values()) {
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
    entry.token = '';
  }
  pendingRemoteRevocations.clear();
  remoteRevokeRetryDelaysMs = DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS;
}

registerRemoteRevocationResetHook(clearPendingRemoteRevocationsForTests);

export function getPendingRemoteRevocationCount(): number {
  return pendingRemoteRevocations.size;
}

async function attemptRemoteDeviceRevocation(
  cloudUrl: string,
  deviceId: string,
  token: string,
  timeoutMs: number
): Promise<'revoked' | 'unsupported' | 'retryable'> {
  try {
    const endpoint = `${cloudUrl}/public/devices?deviceId=${encodeURIComponent(deviceId)}`;
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (res.ok || res.status === 401 || res.status === 403) {
      return 'revoked';
    }
    if (res.status === 404 || res.status === 405) {
      return 'unsupported';
    }
    return 'retryable';
  } catch {
    return 'retryable';
  }
}

function schedulePendingRemoteRevocationRetry(entry: PendingRemoteRevocationEntry): void {
  if (entry.attempt >= remoteRevokeRetryDelaysMs.length) {
    entry.token = '';
    pendingRemoteRevocations.delete(entry.id);
    return;
  }
  const delayMs = remoteRevokeRetryDelaysMs[entry.attempt];
  entry.timer = setTimeout(async () => {
    entry.timer = null;
    if (!pendingRemoteRevocations.has(entry.id)) {
      entry.token = '';
      return;
    }
    entry.attempt += 1;
    const outcome = await attemptRemoteDeviceRevocation(
      entry.cloudUrl,
      entry.deviceId,
      entry.token,
      DEFAULT_REMOTE_REVOKE_TIMEOUT_MS
    );
    if (outcome === 'revoked' || outcome === 'unsupported') {
      entry.token = '';
      pendingRemoteRevocations.delete(entry.id);
      return;
    }
    schedulePendingRemoteRevocationRetry(entry);
  }, delayMs);
  if (typeof entry.timer.unref === 'function') {
    entry.timer.unref();
  }
}

/**
 * Bounded upstream Worker session/device revocation using the available
 * `DELETE /public/devices?deviceId=...` endpoint (`<= 700 ms` initial attempt).
 * On transient failure/timeout, schedules RAM-only retries at 5s / 15s / 45s (max 3),
 * never persisting raw session tokens to disk.
 */
export async function revokeRemoteCloudSessionBounded(opts: {
  token?: string | null;
  deviceId?: string | null;
  timeoutMs?: number;
}): Promise<'revoked' | 'pending' | 'skipped'> {
  const cloudUrl = getCloudGatewayUrl();
  const token = (opts.token || '').trim();
  if (!cloudUrl || !token) {
    return 'skipped';
  }
  const claims = extractUnverifiedTokenClaims(token);
  const deviceId = (claims.did || opts.deviceId || '').trim();
  if (!deviceId) {
    return 'skipped';
  }

  const timeoutMs = Math.max(50, opts.timeoutMs ?? DEFAULT_REMOTE_REVOKE_TIMEOUT_MS);
  const outcome = await attemptRemoteDeviceRevocation(cloudUrl, deviceId, token, timeoutMs);
  if (outcome === 'revoked') {
    return 'revoked';
  }
  if (outcome === 'unsupported') {
    return 'skipped';
  }

  // Bounded RAM-only retry queue (5s / 15s / 45s, max 3 attempts; never written to disk)
  if (pendingRemoteRevocations.size >= MAX_PENDING_REMOTE_REVOCATIONS) {
    const oldestKey = pendingRemoteRevocations.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = pendingRemoteRevocations.get(oldestKey);
      if (oldest?.timer) clearTimeout(oldest.timer);
      if (oldest) oldest.token = '';
      pendingRemoteRevocations.delete(oldestKey);
    }
  }
  const id = hashTokenKey(`${token}:${deviceId}`);
  const existing = pendingRemoteRevocations.get(id);
  if (existing?.timer) {
    clearTimeout(existing.timer);
  }
  const entry: PendingRemoteRevocationEntry = {
    id,
    cloudUrl,
    deviceId,
    token,
    attempt: 0,
    timer: null,
  };
  pendingRemoteRevocations.set(id, entry);
  schedulePendingRemoteRevocationRetry(entry);
  return 'pending';
}

export async function cloudGatewayGetMe(token: string): Promise<PublicAuthUser | null> {
  const detailed = await cloudGatewayGetMeDetailed(token);
  return detailed.user;
}

export async function cloudGatewayGetProgress(
  bearerToken?: string
): Promise<UserProgressRecord | null> {
  const cloudUrl = getCloudGatewayUrl();
  const token = bearerToken || getRequestBearerToken();
  if (!cloudUrl || !token) return null;
  const res = await fetch(`${cloudUrl}/public/progress`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as {
    progress?: UserProgressRecord | null;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      typeof body.error === 'string' ? body.error : `Cloud progress GET HTTP ${res.status}`
    );
  }
  return body.progress || null;
}

export async function cloudGatewaySaveProgress(
  payload: unknown,
  bearerToken?: string,
  expectedUpdatedAt?: string | null
): Promise<UserProgressRecord> {
  const cloudUrl = getCloudGatewayUrl();
  const token = bearerToken || getRequestBearerToken();
  if (!cloudUrl || !token) {
    throw new Error('Thiếu phiên đăng nhập WordNest Cloud để đồng bộ tiến độ.');
  }
  const reqBody =
    expectedUpdatedAt !== undefined ? { payload, expectedUpdatedAt } : { payload };
  const res = await fetch(`${cloudUrl}/public/progress`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(reqBody),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as {
    progress?: UserProgressRecord;
    error?: string;
    conflict?: boolean;
    updatedAt?: string | null;
    payloadJson?: string | null;
    payload?: unknown;
    maxBytes?: number;
  };
  if (res.status === 409 && body.conflict === true) {
    const payloadJson =
      typeof body.payloadJson === 'string'
        ? body.payloadJson
        : body.payload && typeof body.payload === 'object'
          ? JSON.stringify(body.payload)
          : null;
    throw new ProgressConflictError({
      message: typeof body.error === 'string' ? body.error : undefined,
      currentUpdatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : null,
      currentPayloadJson: payloadJson,
    });
  }
  if (res.status === 413) {
    const payloadBytes = Buffer.byteLength(JSON.stringify(payload ?? {}), 'utf8');
    const workerMaxBytes = Number(body?.maxBytes);
    const effectiveMaxBytes =
      Number.isFinite(workerMaxBytes) && Number.isInteger(workerMaxBytes) && workerMaxBytes > 0
        ? workerMaxBytes
        : resolveMaxProgressBytes();
    throw new ProgressPayloadTooLargeError(payloadBytes, effectiveMaxBytes);
  }
  if (!res.ok || !body.progress) {
    throw new Error(
      typeof body.error === 'string' ? body.error : `Cloud progress PUT HTTP ${res.status}`
    );
  }
  return body.progress;
}
