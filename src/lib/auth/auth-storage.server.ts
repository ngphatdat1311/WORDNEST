import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import path from 'node:path';
import {
  createAsyncJsonFileStore,
  withPerFileLock,
  type AsyncJsonCacheStats,
} from '../async-json-store.server.ts';
import {
  decryptSecretWithMaterials,
  encryptSecretWithMaterials,
  hashPassword,
  hashTokenKey,
  isEncryptedSecret,
  normalizeUsername,
} from './auth-crypto.server.ts';
import {
  CloudGatewayHttpError,
  ProgressConflictError,
  SESSION_COOKIE_NAME,
  type AuthUserRecord,
  type LocalDbFile,
  type PublicAuthUser,
  type StorageBackendMode,
  type UserProgressRecord,
} from './auth-types.ts';

const MAX_PROGRESS_BYTES = 5 * 1024 * 1024; // 5MB per learner

// In-memory brute-force protection for login attempts (bounded to prevent memory DoS)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_FAILURES = 12;
const MAX_USERNAME_LOGIN_FAILURES = 20;
const MAX_IP_LOGIN_FAILURES = 24;
const MAX_LOGIN_RATE_KEYS = 5000;

// In-process async per-file mutex to serialize local JSON DB read-modify-write mutations (prevents lost updates)
export async function withLocalDbLock<T>(fn: () => T | Promise<T>): Promise<T> {
  return withPerFileLock(getLocalDbPath(), fn);
}

// Non-blocking mtime+size+ino cached JSON store for local auth DB (T9-06)
const localAuthJsonStore = createAsyncJsonFileStore<Partial<LocalDbFile>>(16);
const localSessionSecretByPath = new Map<string, string>();

export function invalidateLocalAuthDbCache(filePath?: string): void {
  localAuthJsonStore.invalidate(filePath);
  if (!filePath) {
    localSessionSecretByPath.clear();
  } else {
    localSessionSecretByPath.delete(path.resolve(/*turbopackIgnore: true*/ filePath));
  }
}

export function getLocalAuthDbCacheStats(): AsyncJsonCacheStats {
  return localAuthJsonStore.getStats();
}

// Per-request Bearer session token store for zero-secret Cloud Gateway mode.
// Stored on globalThis so Turbopack/Next.js server chunks always share one singleton store.
const BEARER_STORE_SYMBOL = Symbol.for('wordnest.requestBearerTokenStore');
const globalForBearer = globalThis as unknown as Record<
  symbol,
  AsyncLocalStorage<string | undefined> | undefined
>;
const requestBearerTokenStore =
  globalForBearer[BEARER_STORE_SYMBOL] ??
  (globalForBearer[BEARER_STORE_SYMBOL] = new AsyncLocalStorage<string | undefined>());

export function setRequestBearerToken(token: string | undefined): void {
  requestBearerTokenStore.enterWith(token || undefined);
}

export function getRequestBearerToken(): string | undefined {
  return requestBearerTokenStore.getStore();
}

export function extractSessionTokenFromCookieHeader(
  cookieHeader: string | null | undefined
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    if (name === SESSION_COOKIE_NAME) {
      const val = part.slice(idx + 1).trim();
      if (!val) return undefined;
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return undefined;
}

// Short-TTL cache for Cloudflare D1 user list & indexed single-user lookups
export const D1_USERS_CACHE_TTL_MS = 15_000;
const MAX_D1_USER_LOOKUP_CACHE = 500;
let cachedD1Users: { users: AuthUserRecord[]; fetchedAt: number } | null = null;
const d1UserLookupCache = new Map<string, { user: AuthUserRecord | null; fetchedAt: number }>();

export function getCachedD1Users(): { users: AuthUserRecord[]; fetchedAt: number } | null {
  return cachedD1Users;
}
export function setCachedD1Users(users: AuthUserRecord[]): void {
  cachedD1Users = { users, fetchedAt: Date.now() };
}
export function getCachedD1UserLookup(
  cacheKey: string
): { hit: true; user: AuthUserRecord | null } | { hit: false } {
  const entry = d1UserLookupCache.get(cacheKey);
  if (!entry) return { hit: false };
  if (Date.now() - entry.fetchedAt >= D1_USERS_CACHE_TTL_MS) {
    d1UserLookupCache.delete(cacheKey);
    return { hit: false };
  }
  return { hit: true, user: entry.user };
}
export function setCachedD1UserLookup(cacheKey: string, user: AuthUserRecord | null): void {
  if (d1UserLookupCache.size >= MAX_D1_USER_LOOKUP_CACHE) {
    const oldest = d1UserLookupCache.keys().next().value;
    if (oldest !== undefined) d1UserLookupCache.delete(oldest);
  }
  d1UserLookupCache.delete(cacheKey);
  d1UserLookupCache.set(cacheKey, { user, fetchedAt: Date.now() });
}
export function invalidateD1UsersCache(): void {
  cachedD1Users = null;
  d1UserLookupCache.clear();
}

// Short-TTL cache for Cloud Gateway `/public/auth/me` verification (keyed by SHA-256 of session token)
const CLOUD_ME_CACHE_TTL_MS = 15_000;
const MAX_CLOUD_ME_CACHE_ENTRIES = 500;
let cloudMeCacheEpoch = 0;
const cloudMeCache = new Map<
  string,
  { user: PublicAuthUser; deviceId?: string; fetchedAt: number }
>();

export function invalidateCloudMeCache(token?: string | null): void {
  cloudMeCacheEpoch += 1;
  if (!token) {
    cloudMeCache.clear();
    return;
  }
  cloudMeCache.delete(hashTokenKey(token));
}

function validateSafeWorkerUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function getD1Config(): { url: string; secret: string } | null {
  const url = validateSafeWorkerUrl(process.env.WORDNEST_D1_WORKER_URL || '');
  const secret = (process.env.WORDNEST_D1_API_SECRET || '').trim();
  if (!url || !secret) return null;
  return { url, secret };
}

export function getCloudGatewayUrl(): string | null {
  if ((process.env.WORDNEST_AUTH_MODE || '').trim().toLowerCase() === 'local_file') {
    return null;
  }
  if (getD1Config()) {
    return null;
  }
  const explicitCloud = validateSafeWorkerUrl(process.env.WORDNEST_CLOUD_URL || '');
  if (explicitCloud) return explicitCloud;
  // Preserve isolated local_file tests when WORDNEST_AUTH_DB_PATH is set without explicit WORDNEST_CLOUD_URL
  if ((process.env.WORDNEST_AUTH_DB_PATH || '').trim()) {
    return null;
  }
  const workerOnly = validateSafeWorkerUrl(process.env.WORDNEST_D1_WORKER_URL || '');
  return workerOnly;
}

export function isCloudGatewayMode(): boolean {
  return !getD1Config() && Boolean(getCloudGatewayUrl());
}

export function getD1EndpointUrl(): string | null {
  return getD1Config()?.url || getCloudGatewayUrl();
}

export function getStorageMode(): StorageBackendMode {
  return getD1Config() || getCloudGatewayUrl() ? 'cloudflare_d1' : 'local_file';
}

export function getLocalDbPath(): string {
  if (process.env.WORDNEST_AUTH_DB_PATH) {
    return path.resolve(process.env.WORDNEST_AUTH_DB_PATH);
  }
  // When running inside Electron standalone build (.next/standalone), store alongside project/user data safely
  const baseDir = process.env.WORDNEST_DATA_DIR || path.join(process.cwd(), 'data');
  return path.join(baseDir, 'wordnest-auth-db.json');
}

export function getLocalAuthDbPath(): string {
  return getLocalDbPath();
}

function getCachedLocalSessionSecret(): string | null {
  const dbPath = getLocalDbPath();
  return localSessionSecretByPath.get(dbPath) || null;
}

function getOrCreateCachedLocalSessionSecret(): string {
  const dbPath = getLocalDbPath();
  const existing = localSessionSecretByPath.get(dbPath);
  if (existing) return existing;
  const generated = crypto.randomBytes(32).toString('hex');
  localSessionSecretByPath.set(dbPath, generated);
  return generated;
}

function collectSecretKeyMaterials(
  localFallbackSecret?: string,
  allowGenerateLocalFallback = false
): string[] {
  const candidates: string[] = [];
  const push = (val?: string | null) => {
    const clean = String(val || '').trim();
    if (clean && !candidates.includes(clean)) candidates.push(clean);
  };
  push(process.env.WORDNEST_SECRETS_ENC_KEY);
  push(process.env.WORDNEST_SESSION_SECRET);
  push(process.env.WORDNEST_D1_API_SECRET);
  push(localFallbackSecret);
  push(getCachedLocalSessionSecret());
  if (candidates.length === 0 && allowGenerateLocalFallback) {
    push(getOrCreateCachedLocalSessionSecret());
  }
  return candidates;
}

export function encryptSecretAtRest(plaintext: string, localFallbackSecret?: string): string {
  return encryptSecretWithMaterials(plaintext, collectSecretKeyMaterials(localFallbackSecret, true));
}

export function decryptSecretAtRest(
  stored: string | null | undefined,
  localFallbackSecret?: string
): string {
  return decryptSecretWithMaterials(stored, collectSecretKeyMaterials(localFallbackSecret, false));
}

export function decryptUserRecordSecrets(
  u: AuthUserRecord,
  localFallbackSecret?: string
): AuthUserRecord {
  if (!u.totpSecret || !isEncryptedSecret(u.totpSecret)) return u;
  const plain = decryptSecretAtRest(u.totpSecret, localFallbackSecret);
  return {
    ...u,
    totpSecret: plain || null,
  };
}

export function summarizeProgressPayload(raw: unknown): {
  payloadJson: string;
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
  streakCount: number;
  payloadBytes: number;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Dữ liệu tiến độ học không hợp lệ (phải là JSON object).');
  }
  const obj = raw as Record<string, unknown>;
  const payloadJson = JSON.stringify(obj);
  const payloadBytes = Buffer.byteLength(payloadJson, 'utf8');
  if (payloadBytes > MAX_PROGRESS_BYTES) {
    throw new Error('Dữ liệu tiến độ vượt quá giới hạn 5MB.');
  }
  const wordsCount = Array.isArray(obj.words) ? obj.words.length : 0;
  const examsCount = Array.isArray(obj.examHistory) ? obj.examHistory.length : 0;
  const lessonsCount = Array.isArray(obj.customLessons)
    ? obj.customLessons.length
    : Array.isArray(obj.dictationLessons)
      ? obj.dictationLessons.length
      : 0;
  const streakObj =
    obj.streak && typeof obj.streak === 'object' ? (obj.streak as Record<string, unknown>) : null;
  const streakCount =
    streakObj && typeof streakObj.count === 'number' && Number.isFinite(streakObj.count)
      ? Math.max(0, Math.round(streakObj.count))
      : 0;
  return { payloadJson, wordsCount, examsCount, lessonsCount, streakCount, payloadBytes };
}

export function buildSeedUsers(): AuthUserRecord[] {
  const now = new Date().toISOString();
  const isProd = process.env.NODE_ENV === 'production';
  const configuredAdminPass = (process.env.WORDNEST_ADMIN_PASSWORD || '').trim();

  if (isProd) {
    if (configuredAdminPass.length < 12) {
      throw new Error(
        'WORDNEST_ADMIN_PASSWORD (tối thiểu 12 ký tự) là bắt buộc khi khởi tạo cơ sở dữ liệu ở môi trường production.'
      );
    }
    return [
      {
        id: 'usr_admin',
        username: 'admin',
        displayName: 'Quản trị viên',
        role: 'admin',
        passwordHash: hashPassword(configuredAdminPass),
        disabled: false,
        mustChangePassword: false,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null,
      },
    ];
  }

  const initialAdminPass = configuredAdminPass || 'WordNest@2026';
  const defaultLearnerPass = 'wordnest123';
  return [
    {
      id: 'usr_admin',
      username: 'admin',
      displayName: 'Quản trị viên',
      role: 'admin',
      passwordHash: hashPassword(initialAdminPass),
      disabled: false,
      mustChangePassword: !configuredAdminPass,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    },
    {
      id: 'usr_learner_1',
      username: 'hocvien1',
      displayName: 'Học viên 1',
      role: 'learner',
      passwordHash: hashPassword(defaultLearnerPass),
      disabled: false,
      mustChangePassword: false,
      planTier: 'pro',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    },
    {
      id: 'usr_learner_2',
      username: 'hocvien2',
      displayName: 'Học viên 2',
      role: 'learner',
      passwordHash: hashPassword(defaultLearnerPass),
      disabled: false,
      mustChangePassword: false,
      planTier: 'self_study',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    },
    {
      id: 'usr_learner_3',
      username: 'hocvien3',
      displayName: 'Học viên 3',
      role: 'learner',
      passwordHash: hashPassword(defaultLearnerPass),
      disabled: false,
      mustChangePassword: false,
      planTier: 'free',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    },
  ];
}

async function parseOrHydrateLocalDb(dbPath: string): Promise<LocalDbFile | null> {
  try {
    const readRes = await localAuthJsonStore.read(dbPath);
    if (!readRes.exists) return null;
    const parsed = readRes.value;
    if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
      const missingSecret = !parsed.sessionSecret || typeof parsed.sessionSecret !== 'string';
      const resolvedSessionSecret = missingSecret
        ? getOrCreateCachedLocalSessionSecret()
        : parsed.sessionSecret!;
      localSessionSecretByPath.set(dbPath, resolvedSessionSecret);
      const loaded: LocalDbFile = {
        version: parsed.version || 1,
        sessionSecret: resolvedSessionSecret,
        users: parsed.users.map((u) => decryptUserRecordSecrets(u, resolvedSessionSecret)),
        progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        devices: parsed.devices && typeof parsed.devices === 'object' ? parsed.devices : {},
      };
      if (missingSecret) {
        await writeLocalDb(loaded);
      }
      return loaded;
    }
  } catch {
    // Fall through and re-seed cleanly if corrupted
  }
  return null;
}

export async function readLocalDb(): Promise<LocalDbFile> {
  const dbPath = getLocalDbPath();
  const existing = await parseOrHydrateLocalDb(dbPath);
  if (existing) return existing;

  return withPerFileLock(`seed::${dbPath}`, async () => {
    const rechecked = await parseOrHydrateLocalDb(dbPath);
    if (rechecked) return rechecked;

    const seededSecret =
      localSessionSecretByPath.get(dbPath) || crypto.randomBytes(32).toString('hex');
    const seeded: LocalDbFile = {
      version: 1,
      sessionSecret: seededSecret,
      users: buildSeedUsers(),
      progress: {},
      devices: {},
      auditLogs: [
        {
          id: `log_${crypto.randomBytes(6).toString('hex')}`,
          actor: 'system',
          action: 'db_init',
          target: 'database',
          detail: 'Khởi tạo cơ sở dữ liệu với 1 tài khoản Admin và 3 tài khoản học viên mặc định.',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    localSessionSecretByPath.set(dbPath, seededSecret);
    await writeLocalDb(seeded);
    return seeded;
  });
}

export async function writeLocalDb(db: LocalDbFile): Promise<void> {
  const dbPath = getLocalDbPath();
  localSessionSecretByPath.set(dbPath, db.sessionSecret);
  const persistedDb: LocalDbFile = {
    ...db,
    users: db.users.map((u) =>
      u.totpSecret
        ? { ...u, totpSecret: encryptSecretAtRest(u.totpSecret, db.sessionSecret) }
        : u
    ),
  };
  await localAuthJsonStore.writeAtomic(dbPath, persistedDb, { pretty: true });
}

export async function ensureLocalSessionSecretLoaded(): Promise<void> {
  if (getStorageMode() !== 'local_file') return;
  const envSecret = (process.env.WORDNEST_SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return;
  const dbPath = getLocalDbPath();
  if (localSessionSecretByPath.has(dbPath)) return;
  await readLocalDb();
}

export function appendLocalAudit(
  db: LocalDbFile,
  actor: string,
  action: string,
  target: string,
  detail: string
): void {
  db.auditLogs.unshift({
    id: `log_${crypto.randomBytes(6).toString('hex')}`,
    actor,
    action,
    target,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
}

export function buildD1AuthHeaders(
  bearerToken?: string
): { url: string; headers: Record<string, string> } | null {
  const direct = getD1Config();
  if (direct) {
    return {
      url: direct.url,
      headers: { 'X-WordNest-Worker-Secret': direct.secret },
    };
  }
  const cloudUrl = getCloudGatewayUrl();
  const token = bearerToken || getRequestBearerToken();
  if (cloudUrl && token) {
    return {
      url: cloudUrl,
      headers: { Authorization: `Bearer ${token}` },
    };
  }
  return null;
}

export async function callD1Worker<T>(
  endpoint: string,
  init: RequestInit = {},
  opts?: { bearerToken?: string }
): Promise<T> {
  const authCfg = buildD1AuthHeaders(opts?.bearerToken);
  if (!authCfg) {
    throw new Error('Cloudflare D1 Worker chưa được cấu hình hoặc thiếu phiên đăng nhập.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${authCfg.url}${endpoint}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...authCfg.headers,
        ...(init.headers || {}),
      },
      cache: 'no-store',
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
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
      const err = new Error(
        typeof body.error === 'string' ? body.error : `Cloudflare D1 Worker HTTP ${res.status}`
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return body as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function callD1WorkerJson<T>(
  endpoint: string,
  init: RequestInit = {},
  opts?: { bearerToken?: string }
): Promise<T> {
  return callD1Worker<T>(endpoint, init, opts);
}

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
}): Promise<{
  ok: true;
  user: PublicAuthUser;
  sessionToken: string;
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
    rememberMe: body.rememberMe !== false,
    usedRecoveryCode: Boolean(body.usedRecoveryCode),
    remainingRecoveryCodes: Number(body.remainingRecoveryCodes) || 0,
    storageMode: 'cloudflare_d1',
  };
}

export async function cloudGatewayGetMeDetailed(token: string): Promise<{
  user: PublicAuthUser | null;
  deviceEvicted: boolean;
  deviceId?: string;
}> {
  const cloudUrl = getCloudGatewayUrl();
  if (!cloudUrl || !token) return { user: null, deviceEvicted: false };
  const cacheKey = hashTokenKey(token);
  const cached = cloudMeCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CLOUD_ME_CACHE_TTL_MS) {
    return { user: cached.user, deviceEvicted: false, deviceId: cached.deviceId };
  }
  // FR-MED-2: Snapshot invalidation epoch BEFORE calling Worker so a slow in-flight `/public/auth/me`
  // that started before `invalidateCloudMeCache()` can NEVER write stale entitlement back into cache.
  const requestEpoch = cloudMeCacheEpoch;
  try {
    const res = await fetch(`${cloudUrl}/public/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) {
      cloudMeCache.delete(cacheKey);
      const errBody = (await res.json().catch(() => ({}))) as { deviceEvicted?: boolean };
      return {
        user: null,
        deviceEvicted: res.status === 401 && Boolean(errBody.deviceEvicted),
      };
    }
    const body = (await res.json().catch(() => ({}))) as {
      user?: PublicAuthUser;
      deviceId?: string | null;
    };
    if (!body.user || typeof body.user.id !== 'string') {
      return { user: null, deviceEvicted: false };
    }
    const deviceId =
      typeof body.deviceId === 'string' && body.deviceId.trim() ? body.deviceId.trim() : undefined;
    if (cloudMeCacheEpoch === requestEpoch) {
      if (cloudMeCache.size >= MAX_CLOUD_ME_CACHE_ENTRIES) {
        const oldest = cloudMeCache.keys().next().value;
        if (oldest !== undefined) cloudMeCache.delete(oldest);
      }
      cloudMeCache.set(cacheKey, { user: body.user, deviceId, fetchedAt: Date.now() });
    }
    return { user: body.user, deviceEvicted: false, deviceId };
  } catch {
    // If temporarily offline but recently verified (< 5 min) and cache was NOT invalidated, avoid abrupt logout
    if (cached && cloudMeCacheEpoch === requestEpoch && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
      return { user: cached.user, deviceEvicted: false, deviceId: cached.deviceId };
    }
    return { user: null, deviceEvicted: false };
  }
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
  if (!res.ok || !body.progress) {
    throw new Error(
      typeof body.error === 'string' ? body.error : `Cloud progress PUT HTTP ${res.status}`
    );
  }
  return body.progress;
}

let d1SeededOnce = false;
export function isD1SeededOnce(): boolean {
  return d1SeededOnce;
}
export function markD1SeededOnce(): void {
  d1SeededOnce = true;
}

export async function ensureD1Seeded(): Promise<void> {
  if (d1SeededOnce || !getD1Config()) return;
  try {
    let isEmpty = false;
    try {
      // Lightweight indexed existence probe (T9-05: avoids full-table SELECT * FROM users on cold start)
      const existsRes = await callD1Worker<{ ok?: boolean; exists?: boolean }>(
        '/api/users/lookup?exists=1',
        { method: 'GET' }
      );
      if (typeof existsRes.exists === 'boolean') {
        isEmpty = !existsRes.exists;
      } else {
        const res = await callD1Worker<{ users: AuthUserRecord[] }>('/api/users?fields=public', {
          method: 'GET',
        });
        isEmpty = Array.isArray(res.users) && res.users.length === 0;
      }
    } catch (probeErr) {
      const status = (probeErr as Error & { status?: number })?.status;
      if (status !== 404) throw probeErr;
      // Backwards-compatible fallback for older D1 Workers / test mocks without `/api/users/lookup`
      const res = await callD1Worker<{ users: AuthUserRecord[] }>('/api/users', { method: 'GET' });
      isEmpty = Array.isArray(res.users) && res.users.length === 0;
    }

    if (isEmpty) {
      const seedUsers = buildSeedUsers();
      for (const u of seedUsers) {
        await callD1Worker('/api/users', {
          method: 'POST',
          body: JSON.stringify(u),
        });
      }
      await callD1Worker('/api/audit', {
        method: 'POST',
        body: JSON.stringify({
          id: `log_${crypto.randomBytes(6).toString('hex')}`,
          actor: 'system',
          action: 'db_init',
          target: 'cloudflare_d1',
          detail:
            seedUsers.length === 1
              ? 'Khởi tạo Cloudflare D1 với 1 tài khoản Quản trị viên (production).'
              : 'Khởi tạo Cloudflare D1 với 1 Admin và 3 tài khoản học viên mặc định.',
          createdAt: new Date().toISOString(),
        }),
      });
    }
    d1SeededOnce = true;
  } catch (err) {
    console.error('[WordNest Auth D1] Seed check failed:', err);
    throw err;
  }
}

let ephemeralCloudSessionSecret: string | null = null;
let warnedLocalProdSessionSecret = false;

export function resolveSessionSigningSecret(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const envSecret = (process.env.WORDNEST_SESSION_SECRET || '').trim();
  const d1 = getD1Config();

  if (isProd) {
    if (envSecret) {
      if (envSecret.length < 32) {
        throw new Error(
          'WORDNEST_SESSION_SECRET ở môi trường production phải dài tối thiểu 32 ký tự.'
        );
      }
      if (d1 && envSecret === d1.secret) {
        throw new Error(
          'WORDNEST_SESSION_SECRET ở môi trường production phải tách biệt hoàn toàn với WORDNEST_D1_API_SECRET.'
        );
      }
      return envSecret;
    }
    if (d1) {
      throw new Error(
        'Thiếu WORDNEST_SESSION_SECRET (>= 32 ký tự) ở môi trường production. Không cho phép dùng chung WORDNEST_D1_API_SECRET làm khóa ký phiên.'
      );
    }
    if (isCloudGatewayMode()) {
      if (!ephemeralCloudSessionSecret) {
        ephemeralCloudSessionSecret = crypto.randomBytes(32).toString('hex');
      }
      return ephemeralCloudSessionSecret;
    }
    const isElectronDesktop =
      process.env.WORDNEST_ELECTRON_APP === '1' || Boolean(process.env.ELECTRON_RUN_AS_NODE);
    if (!isElectronDesktop && !warnedLocalProdSessionSecret) {
      warnedLocalProdSessionSecret = true;
      console.warn(
        '[WordNest Security] WORDNEST_SESSION_SECRET chưa được đặt ở production (local_file); đang dùng khóa ngẫu nhiên cục bộ riêng biệt.'
      );
    }
    return getOrCreateCachedLocalSessionSecret();
  }

  if (envSecret.length >= 16) return envSecret;
  if (d1) {
    return crypto.createHash('sha256').update(`wn-session::${d1.secret}`).digest('hex');
  }
  if (isCloudGatewayMode()) {
    if (!ephemeralCloudSessionSecret) {
      ephemeralCloudSessionSecret = crypto.randomBytes(32).toString('hex');
    }
    return ephemeralCloudSessionSecret;
  }
  return getOrCreateCachedLocalSessionSecret();
}

// ═══ LOGIN BRUTE-FORCE RATE LIMITERS ═══

function pruneLoginAttempts(now: number): void {
  if (loginAttempts.size <= MAX_LOGIN_RATE_KEYS) return;
  for (const [k, v] of loginAttempts) {
    if (v.resetAt <= now) loginAttempts.delete(k);
  }
  while (loginAttempts.size > MAX_LOGIN_RATE_KEYS) {
    const oldest = loginAttempts.keys().next().value;
    if (oldest === undefined) break;
    loginAttempts.delete(oldest);
  }
}

export function checkLoginRateLimit(
  key: string,
  maxFailures: number = MAX_LOGIN_FAILURES
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= maxFailures) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true };
}

export function checkUsernameLoginRateLimit(
  username: string
): { allowed: boolean; retryAfterSec?: number } {
  return checkLoginRateLimit(`user::${normalizeUsername(username)}`, MAX_USERNAME_LOGIN_FAILURES);
}

export function checkIpLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  return checkLoginRateLimit(`ip::${ip}`, MAX_IP_LOGIN_FAILURES);
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
    // Refresh recency for LRU eviction
    loginAttempts.delete(key);
    loginAttempts.set(key, entry);
  }
  pruneLoginAttempts(now);
}

export function recordUsernameLoginFailure(username: string): void {
  recordLoginFailure(`user::${normalizeUsername(username)}`);
}

export function recordIpLoginFailure(ip: string): void {
  recordLoginFailure(`ip::${ip}`);
}

export function clearLoginFailures(key: string): void {
  loginAttempts.delete(key);
}

export function clearUsernameLoginFailures(username: string): void {
  loginAttempts.delete(`user::${normalizeUsername(username)}`);
}
