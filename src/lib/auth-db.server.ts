import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getPlanEntitlements, resolveEffectivePlanTier } from './plan-entitlements.ts';

export type UserRole = 'admin' | 'learner';
export type StorageBackendMode = 'cloudflare_d1' | 'local_file';
export type PlanTier = 'free' | 'self_study' | 'pro' | 'club';

export interface AuthUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  disabled: boolean;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  totpSecret?: string | null;
  totpRecoveryHashes?: string[];
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  clubName?: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
}

export interface PublicAuthUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  disabled: boolean;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  totpRecoveryCount: number;
  email: string | null;
  emailVerified: boolean;
  googleSub: string | null;
  planTier: PlanTier;
  planExpiresAt: string | null;
  clubName: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface UserProgressRecord {
  userId: string;
  payloadJson: string;
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
  streakCount: number;
  payloadBytes: number;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface UserDeviceRecord {
  id: string;
  userId: string;
  deviceLabel: string;
  browser: string;
  os: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface AccountPlanSummary {
  tier: 'free' | 'self_study' | 'pro' | 'club' | 'admin';
  label: string;
  badgeText: string;
  expiresAt: string | null;
  tutorQuotaUsed: number;
  tutorQuotaLimit: number;
  tutorQuotaPeriod: 'ngày' | 'tháng';
  canUsePersonalKey: boolean;
}

interface LocalDbFile {
  version: number;
  sessionSecret: string;
  users: AuthUserRecord[];
  progress: Record<string, UserProgressRecord>;
  auditLogs: AuditLogEntry[];
  devices?: Record<string, UserDeviceRecord[]>;
}

export const SESSION_COOKIE_NAME = 'wn_session';
export const DEVICE_COOKIE_NAME = 'wn_device_id';
export const MAX_ACTIVE_DEVICES_PER_USER = 2;
export const SESSION_REMEMBER_TTL_SEC = 60 * 60 * 24 * 90; // 90 days when "Ghi nhớ đăng nhập" is checked
export const SESSION_SHORT_TTL_SEC = 60 * 60 * 12; // 12 hours (session cookie) when unchecked
const MAX_PROGRESS_BYTES = 5 * 1024 * 1024; // 5MB per learner
const USERNAME_REGEX = /^[a-z0-9_.-]{3,32}$/;

// In-memory brute-force protection for login attempts (bounded to prevent memory DoS)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_FAILURES = 12;
const MAX_USERNAME_LOGIN_FAILURES = 20;
const MAX_IP_LOGIN_FAILURES = 24;
const MAX_LOGIN_RATE_KEYS = 5000;

// In-process async mutex to serialize local JSON DB read-modify-write mutations (prevents lost updates)
let localDbWriteChain: Promise<void> = Promise.resolve();
async function withLocalDbLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const prev = localDbWriteChain;
  let release!: () => void;
  localDbWriteChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

// Per-request Bearer session token store for zero-secret Cloud Gateway mode.
// Stored on globalThis so Turbopack/Next.js server chunks always share one singleton store.
const BEARER_STORE_SYMBOL = Symbol.for('wordnest.requestBearerTokenStore');
const globalForBearer = globalThis as unknown as Record<symbol, AsyncLocalStorage<string | undefined> | undefined>;
const requestBearerTokenStore =
  globalForBearer[BEARER_STORE_SYMBOL] ??
  (globalForBearer[BEARER_STORE_SYMBOL] = new AsyncLocalStorage<string | undefined>());
export function setRequestBearerToken(token: string | undefined): void {
  requestBearerTokenStore.enterWith(token || undefined);
}
export function getRequestBearerToken(): string | undefined {
  return requestBearerTokenStore.getStore();
}
export function extractSessionTokenFromCookieHeader(cookieHeader: string | null | undefined): string | undefined {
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

// Short-TTL cache for Cloudflare D1 user list to avoid full-table HTTP fetch on every authenticated request
const D1_USERS_CACHE_TTL_MS = 15_000;
let cachedD1Users: { users: AuthUserRecord[]; fetchedAt: number } | null = null;
export function invalidateD1UsersCache(): void {
  cachedD1Users = null;
}

// Short-TTL cache for Cloud Gateway `/public/auth/me` verification (keyed by SHA-256 of session token)
const CLOUD_ME_CACHE_TTL_MS = 15_000;
const MAX_CLOUD_ME_CACHE_ENTRIES = 500;
const cloudMeCache = new Map<string, { user: PublicAuthUser; deviceId?: string; fetchedAt: number }>();
function hashTokenKey(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
export function invalidateCloudMeCache(token?: string | null): void {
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
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function computePasswordVersion(passwordHash: string): string {
  return crypto.createHash('sha256').update(`wn-pv::${passwordHash}`).digest('base64url').slice(0, 12);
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

export function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function isValidPassword(password: string): boolean {
  return typeof password === 'string' && password.length >= 6 && password.length <= 128;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof password !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actualBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function normalizePlanTier(raw: unknown): PlanTier {
  if (raw === 'self_study' || raw === 'pro' || raw === 'club') return raw;
  return 'free';
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function toPublicUser(u: AuthUserRecord): PublicAuthUser {
  const isAdmin = u.role === 'admin';
  const rawRecoveryCount = (u as AuthUserRecord & { totpRecoveryCount?: unknown }).totpRecoveryCount;
  const strippedTotpCount = typeof rawRecoveryCount === 'number' ? rawRecoveryCount : null;
  const totpEnabled =
    isAdmin && Boolean(u.totpEnabled && (u.totpSecret || strippedTotpCount !== null));
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    disabled: Boolean(u.disabled),
    mustChangePassword: Boolean(u.mustChangePassword),
    totpEnabled,
    totpRecoveryCount: totpEnabled
      ? Array.isArray(u.totpRecoveryHashes)
        ? u.totpRecoveryHashes.length
        : (strippedTotpCount ?? 0)
      : 0,
    email: u.email ? normalizeEmail(u.email) : null,
    emailVerified: Boolean(u.emailVerified),
    googleSub: u.googleSub ?? null,
    planTier: normalizePlanTier(u.planTier),
    planExpiresAt: u.planExpiresAt ?? null,
    clubName: u.clubName ?? null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt ?? null,
  };
}

// ═══ AT-REST SECRET ENCRYPTION (AES-256-GCM, BACKWARD-COMPATIBLE WITH PLAINTEXT) ═══

const SECRET_ENC_PREFIX = 'enc:v1:';

function deriveSecretKeyFromMaterial(material: string): Buffer {
  return crypto.createHash('sha256').update(`wn-secrets-v1::${material}`).digest();
}

function getLocalSessionSecretRaw(): string | null {
  try {
    const dbPath = getLocalDbPath();
    if (!fs.existsSync(/*turbopackIgnore: true*/ dbPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ dbPath, 'utf8')) as {
      sessionSecret?: unknown;
    };
    return typeof parsed?.sessionSecret === 'string' && parsed.sessionSecret.trim()
      ? parsed.sessionSecret.trim()
      : null;
  } catch {
    return null;
  }
}

function collectSecretKeyMaterials(localFallbackSecret?: string, allowCreateLocalDb = false): string[] {
  const candidates: string[] = [];
  const push = (val?: string | null) => {
    const clean = String(val || '').trim();
    if (clean && !candidates.includes(clean)) candidates.push(clean);
  };
  push(process.env.WORDNEST_SECRETS_ENC_KEY);
  push(process.env.WORDNEST_SESSION_SECRET);
  push(process.env.WORDNEST_D1_API_SECRET);
  push(localFallbackSecret);
  push(getLocalSessionSecretRaw());
  if (candidates.length === 0 && allowCreateLocalDb) {
    try {
      push(readLocalDb().sessionSecret);
    } catch {
      // Ignore fallback error
    }
  }
  return candidates;
}

export function isEncryptedSecret(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(SECRET_ENC_PREFIX);
}

export function encryptSecretAtRest(plaintext: string, localFallbackSecret?: string): string {
  const clean = String(plaintext || '');
  if (!clean) return '';
  if (clean.startsWith(SECRET_ENC_PREFIX)) return clean;
  const materials = collectSecretKeyMaterials(localFallbackSecret, true);
  if (materials.length === 0) {
    throw new Error('Không tìm thấy khóa mã hóa bí mật (WORDNEST_SECRETS_ENC_KEY / WORDNEST_SESSION_SECRET).');
  }
  const key = deriveSecretKeyFromMaterial(materials[0]);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${SECRET_ENC_PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptSecretAtRest(stored: string | null | undefined, localFallbackSecret?: string): string {
  const raw = String(stored || '');
  if (!raw) return '';
  // Backward-compatible with legacy plaintext secrets
  if (!raw.startsWith(SECRET_ENC_PREFIX)) return raw;
  const payload = raw.slice(SECRET_ENC_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  const [ivB64, tagB64, dataB64] = parts;
  let iv: Buffer;
  let tag: Buffer;
  let data: Buffer;
  try {
    iv = Buffer.from(ivB64, 'base64url');
    tag = Buffer.from(tagB64, 'base64url');
    data = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return '';
  } catch {
    return '';
  }
  const materials = collectSecretKeyMaterials(localFallbackSecret, false);
  for (const material of materials) {
    try {
      const key = deriveSecretKeyFromMaterial(material);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      // Try next candidate key (supports seamless key rotation)
    }
  }
  return '';
}

function decryptUserRecordSecrets(u: AuthUserRecord, localFallbackSecret?: string): AuthUserRecord {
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
  const streakObj = obj.streak && typeof obj.streak === 'object' ? (obj.streak as Record<string, unknown>) : null;
  const streakCount = streakObj && typeof streakObj.count === 'number' && Number.isFinite(streakObj.count)
    ? Math.max(0, Math.round(streakObj.count))
    : 0;
  return { payloadJson, wordsCount, examsCount, lessonsCount, streakCount, payloadBytes };
}

function getLocalDbPath(): string {
  if (process.env.WORDNEST_AUTH_DB_PATH) {
    return path.resolve(process.env.WORDNEST_AUTH_DB_PATH);
  }
  // When running inside Electron standalone build (.next/standalone), store alongside project/user data safely
  const baseDir = process.env.WORDNEST_DATA_DIR || path.join(process.cwd(), 'data');
  return path.join(baseDir, 'wordnest-auth-db.json');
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

function readLocalDb(): LocalDbFile {
  const dbPath = getLocalDbPath();
  if (fs.existsSync(/*turbopackIgnore: true*/ dbPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ dbPath, 'utf8')) as Partial<LocalDbFile>;
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        const missingSecret = !parsed.sessionSecret || typeof parsed.sessionSecret !== 'string';
        const resolvedSessionSecret = missingSecret
          ? crypto.randomBytes(32).toString('hex')
          : parsed.sessionSecret!;
        const loaded: LocalDbFile = {
          version: parsed.version || 1,
          sessionSecret: resolvedSessionSecret,
          users: parsed.users.map((u) => decryptUserRecordSecrets(u, resolvedSessionSecret)),
          progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          devices: parsed.devices && typeof parsed.devices === 'object' ? parsed.devices : {},
        };
        if (missingSecret) {
          writeLocalDb(loaded);
        }
        return loaded;
      }
    } catch {
      // Fall through and re-seed cleanly if corrupted
    }
  }
  const seeded: LocalDbFile = {
    version: 1,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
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
  writeLocalDb(seeded);
  return seeded;
}

function writeLocalDb(db: LocalDbFile): void {
  const dbPath = getLocalDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
  const tmpPath = `${dbPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const persistedDb: LocalDbFile = {
    ...db,
    users: db.users.map((u) =>
      u.totpSecret
        ? { ...u, totpSecret: encryptSecretAtRest(u.totpSecret, db.sessionSecret) }
        : u
    ),
  };
  fs.writeFileSync(tmpPath, JSON.stringify(persistedDb, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, dbPath);
  try {
    fs.chmodSync(dbPath, 0o600);
  } catch {
    // Ignore chmod errors on platforms without POSIX permissions (e.g. Windows)
  }
}

function appendLocalAudit(db: LocalDbFile, actor: string, action: string, target: string, detail: string) {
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

export function buildD1AuthHeaders(bearerToken?: string): { url: string; headers: Record<string, string> } | null {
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

export function getLocalAuthDbPath(): string {
  return getLocalDbPath();
}

export class ProgressConflictError extends Error {
  readonly status = 409;
  readonly conflict = true;
  readonly currentUpdatedAt: string | null;
  readonly currentPayloadJson: string | null;

  constructor(params: {
    message?: string;
    currentUpdatedAt: string | null;
    currentPayloadJson: string | null;
  }) {
    super(params.message || 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.');
    this.name = 'ProgressConflictError';
    this.currentUpdatedAt = params.currentUpdatedAt;
    this.currentPayloadJson = params.currentPayloadJson;
  }
}

export async function callD1WorkerJson<T>(
  endpoint: string,
  init: RequestInit = {},
  opts?: { bearerToken?: string }
): Promise<T> {
  return callD1Worker<T>(endpoint, init, opts);
}

async function callD1Worker<T>(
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
      throw new Error(typeof body.error === 'string' ? body.error : `Cloudflare D1 Worker HTTP ${res.status}`);
    }
    return body as T;
  } finally {
    clearTimeout(timeout);
  }
}

export class CloudGatewayHttpError extends Error {
  status: number;
  retryAfter?: string;
  constructor(message: string, status: number, retryAfter?: string) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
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
    if (cloudMeCache.size >= MAX_CLOUD_ME_CACHE_ENTRIES) {
      const oldest = cloudMeCache.keys().next().value;
      if (oldest !== undefined) cloudMeCache.delete(oldest);
    }
    cloudMeCache.set(cacheKey, { user: body.user, deviceId, fetchedAt: Date.now() });
    return { user: body.user, deviceEvicted: false, deviceId };
  } catch {
    // If temporarily offline but recently verified (< 5 min), avoid kicking user out abruptly
    if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
      return { user: cached.user, deviceEvicted: false, deviceId: cached.deviceId };
    }
    return { user: null, deviceEvicted: false };
  }
}

export async function cloudGatewayGetMe(token: string): Promise<PublicAuthUser | null> {
  const detailed = await cloudGatewayGetMeDetailed(token);
  return detailed.user;
}

export async function cloudGatewayGetProgress(bearerToken?: string): Promise<UserProgressRecord | null> {
  const cloudUrl = getCloudGatewayUrl();
  const token = bearerToken || getRequestBearerToken();
  if (!cloudUrl || !token) return null;
  const res = await fetch(`${cloudUrl}/public/progress`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as { progress?: UserProgressRecord | null; error?: string };
  if (!res.ok) {
    throw new Error(typeof body.error === 'string' ? body.error : `Cloud progress GET HTTP ${res.status}`);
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
    throw new Error(typeof body.error === 'string' ? body.error : `Cloud progress PUT HTTP ${res.status}`);
  }
  return body.progress;
}

let d1SeededOnce = false;
async function ensureD1Seeded(): Promise<void> {
  if (d1SeededOnce || !getD1Config()) return;
  try {
    const res = await callD1Worker<{ users: AuthUserRecord[] }>('/api/users', { method: 'GET' });
    if (Array.isArray(res.users) && res.users.length === 0) {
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

// ═══ SESSION SIGNING & VERIFICATION ═══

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
    return readLocalDb().sessionSecret;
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
  return readLocalDb().sessionSecret;
}

function getSessionSecret(): string {
  return resolveSessionSigningSecret();
}

export interface SessionPayload {
  uid: string;
  u: string;
  role: UserRole;
  exp: number;
  pv?: string;
  did?: string;
}

export interface TwoFactorChallengePayload {
  kind: '2fa_login';
  uid: string;
  u: string;
  role: 'admin';
  pv: string;
  rememberMe: boolean;
  exp: number;
}

export interface TwoFactorSetupPayload {
  kind: '2fa_setup';
  uid: string;
  pv: string;
  secret: string;
  exp: number;
}

function signScopedPayload(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyScopedPayload<T extends { exp?: number }>(token: string | undefined | null): T | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!data || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createTwoFactorChallengeToken(
  user: AuthUserRecord,
  rememberMe: boolean,
  ttlSeconds = 300
): string {
  const payload: TwoFactorChallengePayload = {
    kind: '2fa_login',
    uid: user.id,
    u: user.username,
    role: 'admin',
    pv: computePasswordVersion(user.passwordHash),
    rememberMe: Boolean(rememberMe),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signScopedPayload(payload);
}

export function verifyTwoFactorChallengeToken(
  token: string | undefined | null
): TwoFactorChallengePayload | null {
  const parsed = verifyScopedPayload<TwoFactorChallengePayload>(token);
  if (
    !parsed ||
    parsed.kind !== '2fa_login' ||
    typeof parsed.uid !== 'string' ||
    typeof parsed.u !== 'string' ||
    parsed.role !== 'admin' ||
    typeof parsed.pv !== 'string'
  ) {
    return null;
  }
  return parsed;
}

export function createTwoFactorSetupToken(
  user: AuthUserRecord,
  secret: string,
  ttlSeconds = 600
): string {
  const payload: TwoFactorSetupPayload = {
    kind: '2fa_setup',
    uid: user.id,
    pv: computePasswordVersion(user.passwordHash),
    secret,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signScopedPayload(payload);
}

export function verifyTwoFactorSetupToken(
  token: string | undefined | null
): TwoFactorSetupPayload | null {
  const parsed = verifyScopedPayload<TwoFactorSetupPayload>(token);
  if (
    !parsed ||
    parsed.kind !== '2fa_setup' ||
    typeof parsed.uid !== 'string' ||
    typeof parsed.pv !== 'string' ||
    typeof parsed.secret !== 'string' ||
    !parsed.secret
  ) {
    return null;
  }
  return parsed;
}

export function createSessionToken(
  user: AuthUserRecord | PublicAuthUser,
  ttlSeconds: number = SESSION_REMEMBER_TTL_SEC,
  deviceId?: string | null
): string {
  const pv = 'passwordHash' in user && user.passwordHash ? computePasswordVersion(user.passwordHash) : undefined;
  const cleanDid = deviceId ? String(deviceId).trim().slice(0, 64) : undefined;
  const payload: SessionPayload = {
    uid: user.id,
    u: user.username,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    ...(pv ? { pv } : {}),
    ...(cleanDid ? { did: cleanDid } : {}),
  };
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!data || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'learner') return null;
    return parsed;
  } catch {
    return null;
  }
}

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

export function checkUsernameLoginRateLimit(username: string): { allowed: boolean; retryAfterSec?: number } {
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

// ═══ DATA ACCESS LAYER (DUAL-MODE: CLOUDFLARE D1 OR LOCAL FILE DB) ═══

export async function dbListUsers(forceRefresh = false): Promise<AuthUserRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    if (!forceRefresh && cachedD1Users && Date.now() - cachedD1Users.fetchedAt < D1_USERS_CACHE_TTL_MS) {
      return cachedD1Users.users;
    }
    await ensureD1Seeded();
    const res = await callD1Worker<{ users: AuthUserRecord[] }>('/api/users', { method: 'GET' });
    const users = Array.isArray(res.users) ? res.users.map((u) => decryptUserRecordSecrets(u)) : [];
    cachedD1Users = { users, fetchedAt: Date.now() };
    return users;
  }
  return readLocalDb().users;
}

export async function dbFindUserByUsername(username: string): Promise<AuthUserRecord | null> {
  const norm = normalizeUsername(username);
  const users = await dbListUsers();
  return users.find((u) => u.username === norm) || null;
}

export async function dbFindUserById(id: string): Promise<AuthUserRecord | null> {
  const users = await dbListUsers();
  return users.find((u) => u.id === id) || null;
}

export async function dbFindUserByEmail(email: string): Promise<AuthUserRecord | null> {
  const norm = normalizeEmail(email);
  if (!norm) return null;
  const users = await dbListUsers();
  return users.find((u) => u.email && normalizeEmail(u.email) === norm) || null;
}

export async function dbFindUserByGoogleSub(googleSub: string): Promise<AuthUserRecord | null> {
  const clean = String(googleSub || '').trim();
  if (!clean) return null;
  const users = await dbListUsers();
  return users.find((u) => u.googleSub === clean) || null;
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
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: username,
        action,
        target: username,
        detail,
        createdAt: now,
      }),
    }).catch(() => {});
    invalidateD1UsersCache();
    return;
  }
  await withLocalDbLock(() => {
    const db = readLocalDb();
    const u = db.users.find((x) => x.id === userId);
    if (u) {
      u.lastLoginAt = now;
      appendLocalAudit(db, username, action, username, detail);
      writeLocalDb(db);
    }
  });
}

export async function dbCreateUser(params: {
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
  actor: string;
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  clubName?: string | null;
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
  const record: AuthUserRecord = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    username,
    displayName,
    role: params.role === 'admin' ? 'admin' : 'learner',
    passwordHash: hashPassword(params.password),
    disabled: false,
    mustChangePassword: false,
    email,
    emailVerified: Boolean(params.emailVerified),
    googleSub,
    planTier: normalizePlanTier(params.planTier),
    planExpiresAt: params.planExpiresAt ?? null,
    clubName: params.clubName ?? null,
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
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'create_user',
        target: username,
        detail: `Cấp tài khoản mới (${record.role}) cho ${displayName}.`,
        createdAt: now,
      }),
    }).catch(() => {});
    return record;
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    if (db.users.some((u) => u.username === username)) {
      throw new Error(`Tài khoản "${username}" đã tồn tại.`);
    }
    if (email && db.users.some((u) => u.email && normalizeEmail(u.email) === email)) {
      throw new Error(`Email "${email}" đã được đăng ký.`);
    }
    db.users.push(record);
    appendLocalAudit(db, params.actor, 'create_user', username, `Cấp tài khoản mới (${record.role}) cho ${displayName}.`);
    writeLocalDb(db);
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
}): Promise<AuthUserRecord & { _refreshedSessionToken?: string }> {
  const users = await dbListUsers();
  const target = users.find((u) => u.id === params.userId);
  if (!target) {
    throw new Error('Không tìm thấy tài khoản.');
  }

  if (params.userId === params.actorId && params.disabled === true) {
    throw new Error('Không thể tự khóa tài khoản Admin đang đăng nhập.');
  }
  if (params.userId === params.actorId && params.role === 'learner') {
    throw new Error('Không thể tự hạ quyền tài khoản Admin đang đăng nhập.');
  }
  if (target.role === 'admin' && (params.role === 'learner' || params.disabled === true)) {
    const activeAdmins = users.filter((u) => u.role === 'admin' && !u.disabled && u.id !== target.id);
    if (activeAdmins.length === 0) {
      throw new Error('Hệ thống phải còn ít nhất 1 tài khoản Admin hoạt động.');
    }
  }

  const now = new Date().toISOString();
  const patch: Partial<AuthUserRecord> = { updatedAt: now };
  const changes: string[] = [];

  if (typeof params.displayName === 'string' && params.displayName.trim()) {
    patch.displayName = params.displayName.trim().slice(0, 60);
    changes.push(`tên="${patch.displayName}"`);
  }
  if (params.role === 'admin' || params.role === 'learner') {
    patch.role = params.role;
    changes.push(`quyền=${params.role}`);
    // 2FA Authenticator applies strictly to admin accounts; clear if demoted to learner
    if (params.role === 'learner' && target.totpEnabled) {
      patch.totpEnabled = false;
      patch.totpSecret = null;
      patch.totpRecoveryHashes = [];
      changes.push('gỡ 2FA Admin');
    }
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

  const detail = changes.length ? `Cập nhật ${target.username}: ${changes.join(', ')}` : `Cập nhật ${target.username}`;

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
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: patch.passwordHash ? 'reset_password' : 'update_user',
        target: target.username,
        detail,
        createdAt: now,
      }),
    }).catch(() => {});
    const merged: AuthUserRecord & { _refreshedSessionToken?: string } = res.user || { ...target, ...patch };
    if (res.refreshedSessionToken) {
      merged._refreshedSessionToken = res.refreshedSessionToken;
    }
    return merged;
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản.');
    db.users[idx] = { ...db.users[idx], ...patch };
    appendLocalAudit(db, params.actor, patch.passwordHash ? 'reset_password' : 'update_user', target.username, detail);
    writeLocalDb(db);
    return db.users[idx];
  });
}

export async function dbDeleteUser(params: { userId: string; actor: string; actorId: string }): Promise<void> {
  if (params.userId === params.actorId) {
    throw new Error('Không thể tự xóa tài khoản Admin đang đăng nhập.');
  }
  const users = await dbListUsers();
  const target = users.find((u) => u.id === params.userId);
  if (!target) {
    throw new Error('Không tìm thấy tài khoản để xóa.');
  }
  if (target.role === 'admin') {
    const remainingAdmins = users.filter((u) => u.role === 'admin' && !u.disabled && u.id !== target.id);
    if (remainingAdmins.length === 0) {
      throw new Error('Không thể xóa Admin cuối cùng của hệ thống.');
    }
  }

  const now = new Date().toISOString();
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker(`/api/users/${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    invalidateD1UsersCache();
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'delete_user',
        target: target.username,
        detail: `Đã xóa tài khoản ${target.username} và dữ liệu tiến độ liên quan.`,
        createdAt: now,
      }),
    }).catch(() => {});
    return;
  }

  await withLocalDbLock(() => {
    const db = readLocalDb();
    db.users = db.users.filter((u) => u.id !== target.id);
    delete db.progress[target.id];
    appendLocalAudit(
      db,
      params.actor,
      'delete_user',
      target.username,
      `Đã xóa tài khoản ${target.username} và dữ liệu tiến độ liên quan.`
    );
    writeLocalDb(db);
  });
}

export async function dbEnableAdminTotp(params: {
  userId: string;
  actor: string;
  secret: string;
  recoveryHashes: string[];
}): Promise<AuthUserRecord> {
  const users = await dbListUsers(true);
  const target = users.find((u) => u.id === params.userId);
  if (!target || target.role !== 'admin') {
    throw new Error('Chỉ tài khoản Quản trị viên (Admin) mới được bật xác thực 2FA.');
  }
  const now = new Date().toISOString();
  const patch: Partial<AuthUserRecord> = {
    totpEnabled: true,
    totpSecret: params.secret,
    totpRecoveryHashes: params.recoveryHashes,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const encryptedPatch: Partial<AuthUserRecord> = {
      ...patch,
      totpSecret: encryptSecretAtRest(params.secret),
    };
    const res = await callD1Worker<{ user: AuthUserRecord }>(`/api/users/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(encryptedPatch),
    });
    invalidateD1UsersCache();
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'enable_2fa',
        target: target.username,
        detail: `Đã bật xác thực 2 lớp (Authenticator 2FA) cho Admin @${target.username}.`,
        createdAt: now,
      }),
    }).catch(() => {});
    return res.user ? decryptUserRecordSecrets(res.user) : { ...target, ...patch };
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản Admin.');
    db.users[idx] = { ...db.users[idx], ...patch };
    appendLocalAudit(
      db,
      params.actor,
      'enable_2fa',
      target.username,
      `Đã bật xác thực 2 lớp (Authenticator 2FA) cho Admin @${target.username}.`
    );
    writeLocalDb(db);
    return db.users[idx];
  });
}

export async function dbDisableAdminTotp(params: {
  userId: string;
  actor: string;
}): Promise<AuthUserRecord> {
  const users = await dbListUsers(true);
  const target = users.find((u) => u.id === params.userId);
  if (!target || target.role !== 'admin') {
    throw new Error('Chỉ tài khoản Quản trị viên (Admin) mới có cài đặt 2FA.');
  }
  const now = new Date().toISOString();
  const patch: Partial<AuthUserRecord> = {
    totpEnabled: false,
    totpSecret: null,
    totpRecoveryHashes: [],
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1Worker<{ user: AuthUserRecord }>(`/api/users/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    invalidateD1UsersCache();
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'disable_2fa',
        target: target.username,
        detail: `Đã tắt xác thực 2 lớp (Authenticator 2FA) cho Admin @${target.username}.`,
        createdAt: now,
      }),
    }).catch(() => {});
    return res.user ? decryptUserRecordSecrets(res.user) : { ...target, ...patch };
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản Admin.');
    db.users[idx] = { ...db.users[idx], ...patch };
    appendLocalAudit(
      db,
      params.actor,
      'disable_2fa',
      target.username,
      `Đã tắt xác thực 2 lớp (Authenticator 2FA) cho Admin @${target.username}.`
    );
    writeLocalDb(db);
    return db.users[idx];
  });
}

export async function dbUpdateAdminRecoveryHashes(params: {
  userId: string;
  actor: string;
  recoveryHashes: string[];
  action: 'regenerate_2fa_codes' | 'use_2fa_recovery_code';
  detail: string;
}): Promise<AuthUserRecord> {
  const users = await dbListUsers(true);
  const target = users.find((u) => u.id === params.userId);
  if (!target || target.role !== 'admin') {
    throw new Error('Chỉ tài khoản Quản trị viên (Admin) mới có mã dự phòng 2FA.');
  }
  const now = new Date().toISOString();
  const patch: Partial<AuthUserRecord> = {
    totpRecoveryHashes: params.recoveryHashes,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1Worker<{ user: AuthUserRecord }>(`/api/users/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    invalidateD1UsersCache();
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: params.action,
        target: target.username,
        detail: params.detail,
        createdAt: now,
      }),
    }).catch(() => {});
    return res.user ? decryptUserRecordSecrets(res.user) : { ...target, ...patch };
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === target.id);
    if (idx < 0) throw new Error('Không tìm thấy tài khoản Admin.');
    db.users[idx] = { ...db.users[idx], ...patch };
    appendLocalAudit(db, params.actor, params.action, target.username, params.detail);
    writeLocalDb(db);
    return db.users[idx];
  });
}

export async function dbGetUserProgress(
  userId: string,
  opts?: { isAdminRead?: boolean; bearerToken?: string }
): Promise<UserProgressRecord | null> {
  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode() && !opts?.isAdminRead) {
      return cloudGatewayGetProgress(opts?.bearerToken);
    }
    await ensureD1Seeded();
    const res = await callD1Worker<{ progress: UserProgressRecord | null }>(
      `/api/progress/${encodeURIComponent(userId)}`,
      { method: 'GET' },
      { bearerToken: opts?.bearerToken }
    );
    return res.progress || null;
  }
  const db = readLocalDb();
  return db.progress[userId] || null;
}

export async function dbSaveUserProgress(params: {
  userId: string;
  payload: unknown;
  actor?: string;
  isAdminEdit?: boolean;
  bearerToken?: string;
  expectedUpdatedAt?: string | null;
}): Promise<UserProgressRecord> {
  const summary = summarizeProgressPayload(params.payload);
  const expectedPrevMs =
    typeof params.expectedUpdatedAt === 'string' &&
    Number.isFinite(Date.parse(params.expectedUpdatedAt))
      ? Date.parse(params.expectedUpdatedAt)
      : 0;
  const now = new Date(Math.max(Date.now(), expectedPrevMs > 0 ? expectedPrevMs + 1 : 0)).toISOString();
  const record: UserProgressRecord = {
    userId: params.userId,
    ...summary,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    if (isCloudGatewayMode() && !params.isAdminEdit) {
      return cloudGatewaySaveProgress(
        params.payload,
        params.bearerToken,
        params.expectedUpdatedAt
      );
    }
    const d1Body =
      params.expectedUpdatedAt !== undefined
        ? { ...record, expectedUpdatedAt: params.expectedUpdatedAt }
        : record;
    const d1Res = await callD1Worker<{ ok?: boolean; updatedAt?: string }>(
      `/api/progress/${encodeURIComponent(params.userId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(d1Body),
      },
      { bearerToken: params.bearerToken }
    );
    const savedRecord: UserProgressRecord = {
      ...record,
      updatedAt: typeof d1Res.updatedAt === 'string' ? d1Res.updatedAt : record.updatedAt,
    };
    if (params.isAdminEdit && params.actor) {
      await callD1Worker('/api/audit', {
        method: 'POST',
        body: JSON.stringify({
          id: `log_${crypto.randomBytes(6).toString('hex')}`,
          actor: params.actor,
          action: 'admin_edit_data',
          target: params.userId,
          detail: `Admin cập nhật DB tiến độ (${summary.wordsCount} từ, ${summary.examsCount} bài thi).`,
          createdAt: savedRecord.updatedAt,
        }),
      }).catch(() => {});
    }
    return savedRecord;
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    const existing = db.progress[params.userId] || null;
    if (params.expectedUpdatedAt !== undefined) {
      const currentUpdatedAt = existing?.updatedAt ?? null;
      if (currentUpdatedAt !== params.expectedUpdatedAt) {
        throw new ProgressConflictError({
          currentUpdatedAt,
          currentPayloadJson: existing?.payloadJson ?? null,
        });
      }
    }
    const existingMs =
      existing?.updatedAt && Number.isFinite(Date.parse(existing.updatedAt))
        ? Date.parse(existing.updatedAt)
        : 0;
    const finalUpdatedAt = new Date(
      Math.max(Date.parse(now), existingMs > 0 ? existingMs + 1 : 0)
    ).toISOString();
    const finalRecord: UserProgressRecord = {
      ...record,
      updatedAt: finalUpdatedAt,
    };
    db.progress[params.userId] = finalRecord;
    if (params.isAdminEdit && params.actor) {
      const targetUser = db.users.find((u) => u.id === params.userId)?.username || params.userId;
      appendLocalAudit(
        db,
        params.actor,
        'admin_edit_data',
        targetUser,
        `Admin cập nhật DB tiến độ (${summary.wordsCount} từ, ${summary.examsCount} bài thi).`
      );
    }
    writeLocalDb(db);
    return finalRecord;
  });
}

export async function dbDeleteUserProgress(params: { userId: string; actor: string }): Promise<void> {
  const now = new Date().toISOString();
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker(`/api/progress/${encodeURIComponent(params.userId)}`, { method: 'DELETE' });
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'admin_reset_data',
        target: params.userId,
        detail: 'Admin đã đặt lại (reset) toàn bộ dữ liệu học của tài khoản này.',
        createdAt: now,
      }),
    }).catch(() => {});
    return;
  }

  await withLocalDbLock(() => {
    const db = readLocalDb();
    const targetUser = db.users.find((u) => u.id === params.userId)?.username || params.userId;
    delete db.progress[params.userId];
    appendLocalAudit(
      db,
      params.actor,
      'admin_reset_data',
      targetUser,
      'Admin đã đặt lại (reset) toàn bộ dữ liệu học của tài khoản này.'
    );
    writeLocalDb(db);
  });
}

export async function dbGetAdminOverview(): Promise<{
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  users: Array<
    PublicAuthUser & {
      stats: {
        wordsCount: number;
        examsCount: number;
        lessonsCount: number;
        streakCount: number;
        payloadBytes: number;
        syncedAt: string | null;
      };
    }
  >;
  totals: {
    totalUsers: number;
    activeUsers: number;
    totalWords: number;
    totalExams: number;
    totalLessons: number;
    totalBytes: number;
  };
  auditLogs: AuditLogEntry[];
}> {
  const mode = getStorageMode();
  let users: AuthUserRecord[] = [];
  let progressMap: Record<string, UserProgressRecord> = {};
  let auditLogs: AuditLogEntry[] = [];

  if (mode === 'cloudflare_d1') {
    await ensureD1Seeded();
    const res = await callD1Worker<{
      users: AuthUserRecord[];
      progress: UserProgressRecord[];
      auditLogs: AuditLogEntry[];
    }>('/api/admin/overview', { method: 'GET' });
    users = Array.isArray(res.users) ? res.users : [];
    for (const p of Array.isArray(res.progress) ? res.progress : []) {
      progressMap[p.userId] = p;
    }
    auditLogs = Array.isArray(res.auditLogs) ? res.auditLogs : [];
  } else {
    const db = readLocalDb();
    users = db.users;
    progressMap = db.progress;
    auditLogs = db.auditLogs;
  }

  let totalWords = 0;
  let totalExams = 0;
  let totalLessons = 0;
  let totalBytes = 0;

  const enriched = users.map((u) => {
    const p = progressMap[u.id];
    const stats = {
      wordsCount: p?.wordsCount || 0,
      examsCount: p?.examsCount || 0,
      lessonsCount: p?.lessonsCount || 0,
      streakCount: p?.streakCount || 0,
      payloadBytes: p?.payloadBytes || 0,
      syncedAt: p?.updatedAt || null,
    };
    totalWords += stats.wordsCount;
    totalExams += stats.examsCount;
    totalLessons += stats.lessonsCount;
    totalBytes += stats.payloadBytes;
    return { ...toPublicUser(u), stats };
  });

  return {
    storageMode: mode,
    d1WorkerUrl: getD1EndpointUrl(),
    users: enriched,
    totals: {
      totalUsers: enriched.length,
      activeUsers: enriched.filter((u) => !u.disabled).length,
      totalWords,
      totalExams,
      totalLessons,
      totalBytes,
    },
    auditLogs: auditLogs.slice(0, 60),
  };
}

export async function dbExportFullSnapshot(actor: string): Promise<Record<string, unknown>> {
  const overview = await dbGetAdminOverview();
  const progressByUsername: Record<string, unknown> = {};
  const BATCH_SIZE = 5;
  for (let i = 0; i < overview.users.length; i += BATCH_SIZE) {
    const batch = overview.users.slice(i, i + BATCH_SIZE);
    const records = await Promise.all(batch.map((u) => dbGetUserProgress(u.id, { isAdminRead: true })));
    batch.forEach((u, idx) => {
      const rec = records[idx];
      if (rec?.payloadJson) {
        try {
          progressByUsername[u.username] = JSON.parse(rec.payloadJson);
        } catch {
          progressByUsername[u.username] = null;
        }
      }
    });
  }

  const now = new Date().toISOString();
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1Worker('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor,
        action: 'export_db',
        target: 'database',
        detail: `Xuất bản sao lưu toàn bộ DB (${overview.users.length} tài khoản).`,
        createdAt: now,
      }),
    }).catch(() => {});
  } else {
    await withLocalDbLock(() => {
      const db = readLocalDb();
      appendLocalAudit(db, actor, 'export_db', 'database', `Xuất bản sao lưu toàn bộ DB (${overview.users.length} tài khoản).`);
      writeLocalDb(db);
    });
  }

  return {
    schema: 'wordnest-admin-db-snapshot-v1',
    exportedAt: now,
    exportedBy: actor,
    storageMode: overview.storageMode,
    totals: overview.totals,
    users: overview.users,
    progressByUsername,
  };
}

export function parseUserAgentDeviceInfo(userAgent: string): {
  browser: string;
  os: string;
  deviceLabel: string;
} {
  const ua = String(userAgent || '');
  let browser = 'Trình duyệt Web';
  if (/Electron/i.test(ua)) browser = 'WordNest Desktop';
  else if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Máy tính';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return {
    browser,
    os,
    deviceLabel: `${browser} · ${os}`,
  };
}

export function buildAccountPlanSummary(user: PublicAuthUser, tutorQuotaUsed = 0): AccountPlanSummary {
  const effectiveTier = resolveEffectivePlanTier(user);
  const spec = getPlanEntitlements(effectiveTier);
  return {
    tier: effectiveTier,
    label: user.clubName && effectiveTier === 'club' ? `${spec.label} · ${user.clubName}` : spec.label,
    badgeText: spec.badgeText,
    expiresAt: user.planExpiresAt ?? null,
    tutorQuotaUsed: Math.max(0, Math.round(tutorQuotaUsed)),
    tutorQuotaLimit: spec.tutorQuotaLimit,
    tutorQuotaPeriod: spec.tutorQuotaPeriod,
    canUsePersonalKey: spec.canUsePersonalGeminiKey,
  };
}

export async function dbIsDeviceActive(userId: string, deviceId: string): Promise<boolean> {
  const cleanId = String(deviceId || '').trim();
  if (!cleanId) return false;
  try {
    const devices = await dbListUserDevices(userId);
    // Fail-closed: if token carries a deviceId, it MUST exist in the user's active devices list
    return devices.some((d) => d.id === cleanId);
  } catch (err) {
    console.error('[WordNest Auth] dbIsDeviceActive failed (fail-closed):', err);
    return false;
  }
}

export async function dbListUserDevices(userId: string): Promise<UserDeviceRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? '/public/devices'
      : `/api/commercial/devices/${encodeURIComponent(userId)}`;
    const res = await callD1Worker<{ devices: UserDeviceRecord[] }>(endpoint, { method: 'GET' });
    if (!res || !Array.isArray(res.devices)) {
      throw new Error('Phản hồi danh sách thiết bị từ Cloudflare D1 không hợp lệ.');
    }
    return res.devices;
  }
  const db = readLocalDb();
  const list = Array.isArray(db.devices?.[userId]) ? db.devices![userId] : [];
  return [...list].sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
}

export async function dbTouchUserDevice(params: {
  userId: string;
  deviceId: string;
  userAgent: string;
}): Promise<{ devices: UserDeviceRecord[]; evictedDevice?: UserDeviceRecord }> {
  const cleanId = String(params.deviceId || '').trim().slice(0, 64);
  const info = parseUserAgentDeviceInfo(params.userAgent);
  const now = new Date().toISOString();

  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? '/public/devices'
      : `/api/commercial/devices/${encodeURIComponent(params.userId)}`;
    const res = await callD1Worker<{
      devices?: UserDeviceRecord[];
      evictedDevice?: UserDeviceRecord;
    }>(endpoint, {
      method: 'PUT',
      body: JSON.stringify({
        id: cleanId || `dev_${crypto.randomBytes(6).toString('hex')}`,
        deviceLabel: info.deviceLabel,
        browser: info.browser,
        os: info.os,
        maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
        createdAt: now,
      }),
    }).catch(() => null);
    if (res && Array.isArray(res.devices)) {
      return { devices: res.devices, evictedDevice: res.evictedDevice };
    }
    return {
      devices: [
        {
          id: cleanId || 'dev_current',
          userId: params.userId,
          deviceLabel: info.deviceLabel,
          browser: info.browser,
          os: info.os,
          lastActiveAt: now,
          createdAt: now,
        },
      ],
    };
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    if (!db.devices) db.devices = {};
    const existing = Array.isArray(db.devices[params.userId]) ? [...db.devices[params.userId]] : [];
    const idx = existing.findIndex((d) => d.id === cleanId);

    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        browser: info.browser,
        os: info.os,
        deviceLabel: info.deviceLabel,
        lastActiveAt: now,
      };
    } else {
      existing.unshift({
        id: cleanId || `dev_${crypto.randomBytes(6).toString('hex')}`,
        userId: params.userId,
        deviceLabel: info.deviceLabel,
        browser: info.browser,
        os: info.os,
        lastActiveAt: now,
        createdAt: now,
      });
    }

    existing.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
    let evictedDevice: UserDeviceRecord | undefined;
    if (existing.length > MAX_ACTIVE_DEVICES_PER_USER) {
      evictedDevice = existing.pop();
    }

    db.devices[params.userId] = existing;
    writeLocalDb(db);
    return { devices: existing, evictedDevice };
  });
}

export async function dbRevokeUserDevice(params: {
  userId: string;
  deviceId: string;
  actor: string;
}): Promise<{ removed: boolean; devices: UserDeviceRecord[] }> {
  const targetId = String(params.deviceId || '').trim();
  if (!targetId) {
    throw new Error('Thiếu mã thiết bị cần đăng xuất.');
  }

  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? `/public/devices?deviceId=${encodeURIComponent(targetId)}`
      : `/api/commercial/devices/${encodeURIComponent(params.userId)}?deviceId=${encodeURIComponent(targetId)}`;
    const res = await callD1Worker<{ removed?: boolean; devices?: UserDeviceRecord[] }>(endpoint, {
      method: 'DELETE',
    }).catch(() => ({ removed: false, devices: [] }));
    return {
      removed: typeof res.removed === 'boolean' ? res.removed : true,
      devices: Array.isArray(res.devices) ? res.devices : [],
    };
  }

  return withLocalDbLock(() => {
    const db = readLocalDb();
    if (!db.devices) db.devices = {};
    const existing = Array.isArray(db.devices[params.userId]) ? db.devices[params.userId] : [];
    const found = existing.find((d) => d.id === targetId);
    const next = existing.filter((d) => d.id !== targetId);
    db.devices[params.userId] = next;
    if (found) {
      appendLocalAudit(
        db,
        params.actor,
        'revoke_device',
        params.actor,
        `Đăng xuất từ xa thiết bị "${found.deviceLabel}" (${found.id}).`
      );
    }
    writeLocalDb(db);
    return { removed: Boolean(found), devices: next };
  });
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

  const wantsPasswordChange = typeof params.newPassword === 'string' && params.newPassword.length > 0;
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

  const updated = await dbUpdateUser({
    userId: target.id,
    actor: target.username,
    actorId: target.id,
    ...(trimmedName !== undefined ? { displayName: trimmedName } : {}),
    ...(wantsPasswordChange ? { newPassword: params.newPassword } : {}),
  });

  const cleanDeviceId = typeof params.deviceId === 'string' ? params.deviceId.trim() || undefined : undefined;
  let refreshedSessionToken = updated._refreshedSessionToken;
  if (wantsPasswordChange) {
    // Always embed current deviceId so changing password never drops the `did` device-cap claim
    refreshedSessionToken = createSessionToken(updated, SESSION_REMEMBER_TTL_SEC, cleanDeviceId);
  }

  return {
    user: toPublicUser(updated),
    passwordChanged: wantsPasswordChange,
    refreshedSessionToken,
  };
}
