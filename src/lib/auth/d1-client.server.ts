import { AsyncLocalStorage } from 'node:async_hooks';
import {
  ProgressConflictError,
  SESSION_COOKIE_NAME,
  type AuthUserRecord,
  type StorageBackendMode,
} from './auth-types.ts';

/**
 * MR-15: Provisional progress payload cap (900 KB) — pending final decision D9
 * (keeps JSON snapshots safely below D1/SQLite 1 MB row ceiling).
 * Configurable via `WORDNEST_MAX_PROGRESS_BYTES` prior to D9 finalization.
 */
export const PROVISIONAL_MAX_PROGRESS_BYTES = 900 * 1024; // 900 KB provisional (pending D9)

export function resolveMaxProgressBytes(): number {
  const configured = Number(process.env.WORDNEST_MAX_PROGRESS_BYTES);
  if (Number.isFinite(configured) && configured >= 1024 && configured <= 5 * 1024 * 1024) {
    return Math.floor(configured);
  }
  return PROVISIONAL_MAX_PROGRESS_BYTES;
}

export class ProgressPayloadTooLargeError extends Error {
  readonly code = 'PAYLOAD_TOO_LARGE' as const;
  readonly status = 413 as const;
  readonly payloadBytes: number;
  readonly maxBytes: number;

  constructor(payloadBytes: number, maxBytes: number) {
    const payloadKb = Math.ceil(payloadBytes / 1024);
    const maxKb = Math.floor(maxBytes / 1024);
    super(
      `Dữ liệu tiến độ (${payloadKb}KB) vượt quá giới hạn tạm thời ${maxKb}KB (PAYLOAD_TOO_LARGE).`
    );
    this.name = 'ProgressPayloadTooLargeError';
    this.payloadBytes = payloadBytes;
    this.maxBytes = maxBytes;
  }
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

export function getWorkerBaseUrl(): string {
  return (
    process.env.WORDNEST_CLOUD_URL ||
    process.env.WORDNEST_D1_WORKER_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
}

export function getStorageMode(): StorageBackendMode {
  return getD1Config() || getCloudGatewayUrl() ? 'cloudflare_d1' : 'local_file';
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
  const maxBytes = resolveMaxProgressBytes();
  if (payloadBytes > maxBytes) {
    throw new ProgressPayloadTooLargeError(payloadBytes, maxBytes);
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
      if (res.status === 413 || body.code === 'PAYLOAD_TOO_LARGE') {
        const bodyMaxBytes = Number(body.maxBytes);
        const bodyPayloadBytes = Number(body.payloadBytes);
        const effectiveMaxBytes =
          Number.isFinite(bodyMaxBytes) && bodyMaxBytes > 0
            ? Math.floor(bodyMaxBytes)
            : resolveMaxProgressBytes();
        const effectivePayloadBytes =
          Number.isFinite(bodyPayloadBytes) && bodyPayloadBytes > 0
            ? Math.floor(bodyPayloadBytes)
            : effectiveMaxBytes + 1;
        throw new ProgressPayloadTooLargeError(effectivePayloadBytes, effectiveMaxBytes);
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
