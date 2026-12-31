import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createAsyncJsonFileStore,
  withPerFileLock,
  type AsyncJsonCacheStats,
} from '../async-json-store.server.ts';
import { resolveEffectivePlanTier } from '../plan-entitlements.ts';
import {
  constantTimeEqualStrings,
  parseSignedTokenEnvelope,
  type SharedSessionPayload,
} from '../shared-auth-core.ts';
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
import {
  getBootstrapOfflineSnapshotSealer,
  resetOfflineSealerClientForTests,
} from './offline-sealer-client.server.ts';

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

// ═══════════════════════════════════════════════════════════════════════════════
// MR-14: OFFLINE AUTH CONTINUITY & THREAT-MODEL CONTRACT (WAVE 1 INTERFACE ONLY)
// ═══════════════════════════════════════════════════════════════════════════════
//
// SPECIFICATION FOR WAVE 2A ELECTRON BRIDGE (DO NOT IMPLEMENT IN WAVE 1):
//
// [C1] Desktop Loopback Sealer Bridge Security Contract:
//   - Bind strictly to loopback `127.0.0.1` ONLY (never `0.0.0.0` or `::`).
//   - Authenticate every request with a per-session `>= 256-bit` CSPRNG token
//     (`crypto.randomBytes(32)`) held strictly in RAM (never written to disk).
//   - Verify caller token in constant time (`crypto.timingSafeEqual`).
//   - Rotate bridge token on every Next.js child respawn; revoke immediately on
//     app/window close or user logout.
//   - Accept `POST` + `Content-Type: application/json` ONLY.
//   - Enforce strict `Host` allowlist (`127.0.0.1:<port>` / `localhost:<port>`).
//   - Reject any request containing an `Origin` header; emit ZERO CORS headers.
//   - Enforce strict request body cap `<= 16 KB`.
//   - Zero logging of bridge auth token, sealed ciphertext blob, or plaintext session.
//
// [C4] Process Secret Passing & Same-UID Boundary:
//   - Passing the bridge token via `process.env` is acceptable ONLY within the
//     same-UID Electron main -> Next.js child process boundary (acknowledging
//     same-UID `/proc/<pid>/environ` visibility on Linux).
//   - Hardened alternative for Wave 2A: deliver the bridge token once over an
//     inherited anonymous pipe/FD (`stdio` pipe) and close the FD immediately
//     after reading into RAM so it never appears in `process.env`.

/**
 * OS-backed cryptographic sealer interface for offline auth continuity snapshots.
 * Wave 2A will supply an Electron `safeStorage` bridge implementation; Wave 1 ships
 * with a strict fail-closed default that NEVER writes plaintext or custom-obfuscated
 * snapshots to disk.
 */
export interface OfflineSnapshotSealer {
  isAvailable(): Promise<boolean>;
  seal(plaintextUtf8: string): Promise<Buffer>;
  unseal(ciphertext: Buffer): Promise<string>;
  rotateOrClear(): Promise<void>;
}

/**
 * Default fail-closed sealer: refuses disk sealing when native OS keychain/DPAPI is unavailable.
 */
export const FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER: OfflineSnapshotSealer = {
  async isAvailable(): Promise<boolean> {
    return false;
  },
  async seal(): Promise<Buffer> {
    throw new Error('OS-backed OfflineSnapshotSealer is unavailable (fail-closed).');
  },
  async unseal(): Promise<string> {
    throw new Error('OS-backed OfflineSnapshotSealer is unavailable (fail-closed).');
  },
  async rotateOrClear(): Promise<void> {
    // No-op in fail-closed RAM-only mode
  },
};

export interface SealedOfflineAuthSnapshot {
  version: 1;
  userId: string;
  deviceId: string | null;
  /** Hex SHA-256 of the verified session token (device/token binding) */
  tokenHash: string;
  /** Per-install random salt binding snapshots to this installation */
  installSalt: string;
  /** Monotonic revocation/logout generation counter (anti-replay) */
  logoutGeneration: number;
  /** Epoch ms when Worker last verified this session online */
  verifiedAtMs: number;
  /** Authoritative server UTC clock ms observed from Worker response */
  lastServerUtcMs: number;
  /** Session token `exp * 1000` upper bound (if decodable from envelope) */
  tokenExpMs: number | null;
  user: PublicAuthUser;
}

export interface SealedOfflineAuthMeta {
  version: 1;
  installSalt: string;
  logoutGeneration: number;
  maxObservedWallClockMs: number;
  lastKnownServerUtcMs: number;
}

/**
 * Approved D6 offline auth continuity TTLs (configurable via runtime config / env overrides):
 * - Identity continuity TTL: 7 days (`min(verifiedAt + offlineAuthTtlMs, tokenExpMs)`)
 * - Paid entitlement offline grace TTL: 72 hours (`min(verifiedAt + offlinePaidGraceTtlMs, planExpiresAt)`)
 * - RAM-only fallback when OS sealer is unavailable: 5 minutes
 */
export const DEFAULT_OFFLINE_IDENTITY_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (D6)
export const DEFAULT_OFFLINE_PAID_GRACE_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours (D6)
export const DEFAULT_PROVISIONAL_OFFLINE_AUTH_TTL_MS = DEFAULT_OFFLINE_IDENTITY_TTL_MS;
export const DEFAULT_RAM_OFFLINE_GRACE_MS = 5 * 60 * 1000; // 5 minutes (D6)
const DEFAULT_CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000;
const DEFAULT_SEALER_CLEAR_TIMEOUT_MS = 800;

export interface OfflineAuthRuntimeConfig {
  sealer?: OfflineSnapshotSealer;
  /** Configurable offline identity continuity TTL in ms (D6 default: 7 days) */
  offlineAuthTtlMs?: number;
  /** Configurable offline paid-entitlement grace TTL in ms (D6 default: 72 hours) */
  offlinePaidGraceTtlMs?: number;
  /** Short RAM-only grace window when OS sealer is unavailable (D6 default: 5 minutes) */
  ramOfflineGraceMs?: number;
  /** Per-install salt bound into sealed snapshots */
  installSalt?: string;
  /** Optional disk path for OS-sealed ciphertext ONLY (ignored when sealer.isAvailable() is false) */
  snapshotFilePath?: string | null;
  /** Optional disk path for OS-sealed anti-replay/rollback metadata (`offline-auth-meta.enc`) */
  metaFilePath?: string | null;
  /** Wall clock tolerance for minor NTP drift before flagging rollback anomaly */
  clockRollbackToleranceMs?: number;
  /** Injectable wall-clock function for deterministic threat-model tests */
  nowFn?: () => number;
}

interface InternalOfflineAuthState {
  sealer: OfflineSnapshotSealer;
  sealerExplicitlyConfigured: boolean;
  offlineAuthTtlMs: number | null;
  offlinePaidGraceTtlMs: number | null;
  ramOfflineGraceMs: number;
  installSalt: string;
  installSaltExplicitlyConfigured: boolean;
  installSaltHydratedFromMeta: boolean;
  snapshotFilePath: string | null;
  snapshotPathExplicitlyConfigured: boolean;
  metaFilePath: string | null;
  metaPathExplicitlyConfigured: boolean;
  clockRollbackToleranceMs: number;
  nowFn: () => number;
  logoutGeneration: number;
  maxObservedWallClockMs: number;
  lastKnownServerUtcMs: number;
  clockRollbackDetected: boolean;
  inMemorySealedSnapshot: Buffer | null;
}

function createInitialOfflineAuthState(): InternalOfflineAuthState {
  const envInstallSalt = (process.env.WORDNEST_INSTALL_SALT || '').trim();
  return {
    sealer: FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER,
    sealerExplicitlyConfigured: false,
    offlineAuthTtlMs: null,
    offlinePaidGraceTtlMs: null,
    ramOfflineGraceMs: DEFAULT_RAM_OFFLINE_GRACE_MS,
    installSalt: envInstallSalt || crypto.randomBytes(16).toString('hex'),
    installSaltExplicitlyConfigured: envInstallSalt.length > 0,
    installSaltHydratedFromMeta: false,
    snapshotFilePath: null,
    snapshotPathExplicitlyConfigured: false,
    metaFilePath: null,
    metaPathExplicitlyConfigured: false,
    clockRollbackToleranceMs: DEFAULT_CLOCK_ROLLBACK_TOLERANCE_MS,
    nowFn: () => Date.now(),
    logoutGeneration: 0,
    maxObservedWallClockMs: 0,
    lastKnownServerUtcMs: 0,
    clockRollbackDetected: false,
    inMemorySealedSnapshot: null,
  };
}

let offlineAuthState: InternalOfflineAuthState = createInitialOfflineAuthState();

function getEffectiveOfflineSealer(): OfflineSnapshotSealer {
  if (offlineAuthState.sealerExplicitlyConfigured) {
    return offlineAuthState.sealer;
  }
  const bootstrapSealer = getBootstrapOfflineSnapshotSealer();
  if (bootstrapSealer) {
    return bootstrapSealer;
  }
  return FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER;
}

function getEffectiveSnapshotFilePath(): string | null {
  if (offlineAuthState.snapshotPathExplicitlyConfigured) {
    return offlineAuthState.snapshotFilePath;
  }
  const dataDir = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (dataDir && getBootstrapOfflineSnapshotSealer()) {
    return path.join(dataDir, 'offline-auth-snapshot.enc');
  }
  return null;
}

function getEffectiveMetaFilePath(): string | null {
  if (offlineAuthState.metaPathExplicitlyConfigured) {
    return offlineAuthState.metaFilePath;
  }
  const dataDir = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (
    dataDir &&
    !offlineAuthState.snapshotPathExplicitlyConfigured &&
    getBootstrapOfflineSnapshotSealer()
  ) {
    return path.join(dataDir, 'offline-auth-meta.enc');
  }
  return null;
}

function getOfflineNowMs(): number {
  return offlineAuthState.nowFn();
}

export function resolveOfflineAuthTtlMs(): number {
  if (
    typeof offlineAuthState.offlineAuthTtlMs === 'number' &&
    Number.isFinite(offlineAuthState.offlineAuthTtlMs) &&
    offlineAuthState.offlineAuthTtlMs > 0
  ) {
    return Math.floor(offlineAuthState.offlineAuthTtlMs);
  }
  const envVal = Number(process.env.WORDNEST_OFFLINE_AUTH_TTL_MS);
  if (Number.isFinite(envVal) && envVal >= 60_000) {
    return Math.floor(envVal);
  }
  return DEFAULT_OFFLINE_IDENTITY_TTL_MS;
}

export function resolveOfflinePaidGraceTtlMs(): number {
  if (
    typeof offlineAuthState.offlinePaidGraceTtlMs === 'number' &&
    Number.isFinite(offlineAuthState.offlinePaidGraceTtlMs) &&
    offlineAuthState.offlinePaidGraceTtlMs > 0
  ) {
    return Math.floor(offlineAuthState.offlinePaidGraceTtlMs);
  }
  const envVal = Number(process.env.WORDNEST_OFFLINE_PAID_GRACE_TTL_MS);
  if (Number.isFinite(envVal) && envVal >= 60_000) {
    return Math.floor(envVal);
  }
  return DEFAULT_OFFLINE_PAID_GRACE_TTL_MS;
}

export function configureOfflineAuthRuntime(opts: OfflineAuthRuntimeConfig): void {
  if (opts.sealer) {
    offlineAuthState.sealer = opts.sealer;
    offlineAuthState.sealerExplicitlyConfigured = true;
  }
  if (opts.offlineAuthTtlMs !== undefined) offlineAuthState.offlineAuthTtlMs = opts.offlineAuthTtlMs;
  if (opts.offlinePaidGraceTtlMs !== undefined) {
    offlineAuthState.offlinePaidGraceTtlMs = opts.offlinePaidGraceTtlMs;
  }
  if (opts.ramOfflineGraceMs !== undefined) offlineAuthState.ramOfflineGraceMs = opts.ramOfflineGraceMs;
  if (opts.installSalt !== undefined) {
    offlineAuthState.installSalt = opts.installSalt;
    offlineAuthState.installSaltExplicitlyConfigured = true;
    offlineAuthState.installSaltHydratedFromMeta = false;
  }
  if (opts.snapshotFilePath !== undefined) {
    offlineAuthState.snapshotFilePath = opts.snapshotFilePath;
    offlineAuthState.snapshotPathExplicitlyConfigured = true;
  }
  if (opts.metaFilePath !== undefined) {
    offlineAuthState.metaFilePath = opts.metaFilePath;
    offlineAuthState.metaPathExplicitlyConfigured = true;
  }
  if (opts.clockRollbackToleranceMs !== undefined) {
    offlineAuthState.clockRollbackToleranceMs = Math.max(0, opts.clockRollbackToleranceMs);
  }
  if (opts.nowFn) offlineAuthState.nowFn = opts.nowFn;
}

export function getOfflineAuthDiagnostics(): {
  logoutGeneration: number;
  maxObservedWallClockMs: number;
  lastKnownServerUtcMs: number;
  clockRollbackDetected: boolean;
  hasInMemorySealedSnapshot: boolean;
  installSalt: string;
  offlineAuthTtlMs: number;
  offlinePaidGraceTtlMs: number;
  ramOfflineGraceMs: number;
} {
  return {
    logoutGeneration: offlineAuthState.logoutGeneration,
    maxObservedWallClockMs: offlineAuthState.maxObservedWallClockMs,
    lastKnownServerUtcMs: offlineAuthState.lastKnownServerUtcMs,
    clockRollbackDetected: offlineAuthState.clockRollbackDetected,
    hasInMemorySealedSnapshot: offlineAuthState.inMemorySealedSnapshot !== null,
    installSalt: offlineAuthState.installSalt,
    offlineAuthTtlMs: resolveOfflineAuthTtlMs(),
    offlinePaidGraceTtlMs: resolveOfflinePaidGraceTtlMs(),
    ramOfflineGraceMs: offlineAuthState.ramOfflineGraceMs,
  };
}

export function resetOfflineAuthRuntimeForTests(): void {
  cloudMeCache.clear();
  cloudMeCacheEpoch += 1;
  offlineAuthState = createInitialOfflineAuthState();
  resetOfflineSealerClientForTests();
  clearPendingRemoteRevocationsForTests();
}

export function extractUnverifiedTokenClaims(token: string): {
  uid?: string;
  did?: string;
  expMs: number | null;
} {
  const env = parseSignedTokenEnvelope(token);
  if (!env) return { expMs: null };
  try {
    const parsed = JSON.parse(
      Buffer.from(env.payloadB64, 'base64url').toString('utf8')
    ) as Partial<SharedSessionPayload>;
    const expMs =
      typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) ? parsed.exp * 1000 : null;
    const uid = typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : undefined;
    const did = typeof parsed.did === 'string' && parsed.did ? parsed.did : undefined;
    return { uid, did, expMs };
  } catch {
    return { expMs: null };
  }
}

async function deleteSealedSnapshotFileIfConfigured(): Promise<void> {
  const filePath = getEffectiveSnapshotFilePath();
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore ENOENT or cleanup errors
  }
}

async function readSealedSnapshotCiphertext(): Promise<Buffer | null> {
  if (offlineAuthState.inMemorySealedSnapshot) {
    return offlineAuthState.inMemorySealedSnapshot;
  }
  const filePath = getEffectiveSnapshotFilePath();
  if (!filePath) return null;
  try {
    const buf = await fs.readFile(/*turbopackIgnore: true*/ filePath);
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

async function hydrateOfflineMetaIfAvailable(
  sealer: OfflineSnapshotSealer
): Promise<{ hydrated: boolean; metaLogoutGeneration: number | null }> {
  const metaPath = getEffectiveMetaFilePath();
  if (!metaPath) return { hydrated: false, metaLogoutGeneration: null };
  try {
    const available = await sealer.isAvailable();
    if (!available) return { hydrated: false, metaLogoutGeneration: null };

    const cipherBuf = await fs.readFile(/*turbopackIgnore: true*/ metaPath);
    if (cipherBuf.length === 0) return { hydrated: false, metaLogoutGeneration: null };

    const plain = await sealer.unseal(cipherBuf);
    const meta = JSON.parse(plain) as Partial<SealedOfflineAuthMeta>;
    const validMeta =
      meta !== null &&
      typeof meta === 'object' &&
      meta.version === 1 &&
      typeof meta.installSalt === 'string' &&
      meta.installSalt.trim().length > 0 &&
      typeof meta.logoutGeneration === 'number' &&
      Number.isInteger(meta.logoutGeneration) &&
      meta.logoutGeneration >= 0 &&
      typeof meta.maxObservedWallClockMs === 'number' &&
      Number.isFinite(meta.maxObservedWallClockMs) &&
      meta.maxObservedWallClockMs >= 0 &&
      typeof meta.lastKnownServerUtcMs === 'number' &&
      Number.isFinite(meta.lastKnownServerUtcMs) &&
      meta.lastKnownServerUtcMs >= 0;

    if (!validMeta) {
      return { hydrated: false, metaLogoutGeneration: null };
    }

    const metaSalt = meta.installSalt!;
    const metaLogoutGeneration = meta.logoutGeneration!;
    const metaMaxWallClockMs = meta.maxObservedWallClockMs!;
    const metaLastServerUtcMs = meta.lastKnownServerUtcMs!;

    const requireExactSalt =
      offlineAuthState.installSaltExplicitlyConfigured ||
      offlineAuthState.installSaltHydratedFromMeta;

    if (requireExactSalt) {
      if (!constantTimeEqualStrings(metaSalt, offlineAuthState.installSalt)) {
        return { hydrated: false, metaLogoutGeneration: null };
      }
    } else {
      // No explicit installSalt was provided via env or runtime config:
      // restore authenticated installSalt from strong safeStorage-sealed metadata.
      offlineAuthState.installSalt = metaSalt;
      offlineAuthState.installSaltHydratedFromMeta = true;
    }

    if (metaLogoutGeneration > offlineAuthState.logoutGeneration) {
      offlineAuthState.logoutGeneration = metaLogoutGeneration;
    }
    if (metaMaxWallClockMs > offlineAuthState.maxObservedWallClockMs) {
      offlineAuthState.maxObservedWallClockMs = metaMaxWallClockMs;
    }
    if (metaLastServerUtcMs > offlineAuthState.lastKnownServerUtcMs) {
      offlineAuthState.lastKnownServerUtcMs = metaLastServerUtcMs;
    }
    return { hydrated: true, metaLogoutGeneration };
  } catch {
    // Missing, unreadable, or corrupt metadata: keep current random salt and fail closed.
    return { hydrated: false, metaLogoutGeneration: null };
  }
}

async function persistOfflineMetaIfAvailable(sealer: OfflineSnapshotSealer): Promise<boolean> {
  const metaPath = getEffectiveMetaFilePath();
  if (!metaPath) return false;
  try {
    const available = await sealer.isAvailable();
    if (!available) return false;
    const meta: SealedOfflineAuthMeta = {
      version: 1,
      installSalt: offlineAuthState.installSalt,
      logoutGeneration: offlineAuthState.logoutGeneration,
      maxObservedWallClockMs: offlineAuthState.maxObservedWallClockMs,
      lastKnownServerUtcMs: offlineAuthState.lastKnownServerUtcMs,
    };
    const ciphertext = await sealer.seal(JSON.stringify(meta));
    await fs.mkdir(path.dirname(metaPath), { recursive: true });
    await fs.writeFile(metaPath, ciphertext, { mode: 0o600 });
    offlineAuthState.installSaltHydratedFromMeta = true;
    return true;
  } catch {
    return false;
  }
}

async function persistOfflineSnapshotIfSealerAvailable(params: {
  token: string;
  user: PublicAuthUser;
  deviceId?: string;
  verifiedAtMs: number;
  lastServerUtcMs: number;
  tokenExpMs: number | null;
  requestEpoch: number;
}): Promise<boolean> {
  const sealer = getEffectiveOfflineSealer();
  let available = false;
  try {
    available = await sealer.isAvailable();
  } catch {
    available = false;
  }
  // Pillar 1 (Fail-Closed): NEVER write plaintext or custom-obfuscated snapshots to disk
  if (!available) return false;
  if (cloudMeCacheEpoch !== params.requestEpoch) return false;

  await hydrateOfflineMetaIfAvailable(sealer);
  const sealingGeneration = offlineAuthState.logoutGeneration;
  const snapshot: SealedOfflineAuthSnapshot = {
    version: 1,
    userId: params.user.id,
    deviceId: params.deviceId ?? null,
    tokenHash: hashTokenKey(params.token),
    installSalt: offlineAuthState.installSalt,
    logoutGeneration: sealingGeneration,
    verifiedAtMs: params.verifiedAtMs,
    lastServerUtcMs: params.lastServerUtcMs,
    tokenExpMs: params.tokenExpMs,
    user: params.user,
  };

  try {
    const ciphertext = await sealer.seal(JSON.stringify(snapshot));
    if (
      cloudMeCacheEpoch !== params.requestEpoch ||
      offlineAuthState.logoutGeneration !== sealingGeneration
    ) {
      return false;
    }
    offlineAuthState.inMemorySealedSnapshot = ciphertext;
    const filePath = getEffectiveSnapshotFilePath();
    if (filePath) {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, ciphertext, { mode: 0o600 });
    }
    await persistOfflineMetaIfAvailable(sealer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Revokes cached & sealed offline auth state, increments `logoutGeneration` (Pillar 5),
 * unlinks the local snapshot file immediately, and calls `OfflineSnapshotSealer.rotateOrClear()`
 * within a strict wall-clock bound (default `<= 800 ms`).
 */
export async function revokeOfflineAuthSession(opts?: {
  token?: string | null;
  incrementGeneration?: boolean;
  sealerClearTimeoutMs?: number;
}): Promise<{
  localRevoked: true;
  bridgeCleared: boolean;
  bridgeWarning: boolean;
}> {
  cloudMeCacheEpoch += 1;
  if (opts?.token) {
    cloudMeCache.delete(hashTokenKey(opts.token));
  } else {
    cloudMeCache.clear();
  }
  if (opts?.incrementGeneration !== false) {
    offlineAuthState.logoutGeneration += 1;
  }
  offlineAuthState.inMemorySealedSnapshot = null;
  await deleteSealedSnapshotFileIfConfigured();

  const sealer = getEffectiveOfflineSealer();
  const clearTimeoutMs = Math.max(
    1,
    opts?.sealerClearTimeoutMs ?? DEFAULT_SEALER_CLEAR_TIMEOUT_MS
  );

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      (async () => {
        const hydrated = await hydrateOfflineMetaIfAvailable(sealer);
        if (
          opts?.incrementGeneration !== false &&
          hydrated.hydrated &&
          hydrated.metaLogoutGeneration !== null
        ) {
          offlineAuthState.logoutGeneration = Math.max(
            offlineAuthState.logoutGeneration,
            hydrated.metaLogoutGeneration + 1
          );
        }
        await persistOfflineMetaIfAvailable(sealer);
        await sealer.rotateOrClear();
      })(),
      new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error('SEALER_CLEAR_TIMEOUT'));
        }, clearTimeoutMs);
      }),
    ]);
    return { localRevoked: true, bridgeCleared: true, bridgeWarning: false };
  } catch (err) {
    if (err instanceof Error && err.message === 'SEALER_CLEAR_TIMEOUT') {
      console.warn('[WordNest Auth] SEALER_CLEAR_TIMEOUT');
    }
    return { localRevoked: true, bridgeCleared: false, bridgeWarning: true };
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}

// Short-TTL cache for Cloud Gateway `/public/auth/me` verification (keyed by SHA-256 of session token)
const CLOUD_ME_CACHE_TTL_MS = 15_000;
const MAX_CLOUD_ME_CACHE_ENTRIES = 500;
let cloudMeCacheEpoch = 0;
interface CloudMeCacheEntry {
  user: PublicAuthUser;
  deviceId?: string;
  fetchedAt: number;
  verifiedAtMs: number;
  lastServerUtcMs: number;
  tokenExpMs: number | null;
  logoutGeneration: number;
}
const cloudMeCache = new Map<string, CloudMeCacheEntry>();

export function invalidateCloudMeCache(token?: string | null): void {
  cloudMeCacheEpoch += 1;
  offlineAuthState.logoutGeneration += 1;
  offlineAuthState.inMemorySealedSnapshot = null;
  if (!token) {
    cloudMeCache.clear();
  } else {
    cloudMeCache.delete(hashTokenKey(token));
  }
  void deleteSealedSnapshotFileIfConfigured();
  void getEffectiveOfflineSealer().rotateOrClear().catch(() => {});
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

export interface CloudGatewayMeResult {
  user: PublicAuthUser | null;
  deviceEvicted: boolean;
  deviceId?: string;
  offlineMode?: boolean;
  clockAnomalyDetected?: boolean;
  offlinePaidGraceDisabled?: boolean;
}

function updateWallClockAndDetectRollback(
  nowMs: number,
  referenceServerUtcMs?: number
): boolean {
  const tolerance = offlineAuthState.clockRollbackToleranceMs;
  if (
    (offlineAuthState.maxObservedWallClockMs > 0 &&
      nowMs + tolerance < offlineAuthState.maxObservedWallClockMs) ||
    (offlineAuthState.lastKnownServerUtcMs > 0 &&
      nowMs + tolerance < offlineAuthState.lastKnownServerUtcMs) ||
    (typeof referenceServerUtcMs === 'number' &&
      referenceServerUtcMs > 0 &&
      nowMs + tolerance < referenceServerUtcMs)
  ) {
    offlineAuthState.clockRollbackDetected = true;
  }
  if (nowMs > offlineAuthState.maxObservedWallClockMs) {
    offlineAuthState.maxObservedWallClockMs = nowMs;
  }
  return offlineAuthState.clockRollbackDetected;
}

function applyOfflineEntitlementPolicy(
  user: PublicAuthUser,
  effectiveNowMs: number,
  verifiedAtMs: number,
  clockAnomaly: boolean
): { user: PublicAuthUser; paidGraceDisabled: boolean } {
  const resolvedTier = resolveEffectivePlanTier(user, effectiveNowMs);
  const paidGraceDeadlineMs = verifiedAtMs + resolveOfflinePaidGraceTtlMs();
  const paidGraceExpired = effectiveNowMs > paidGraceDeadlineMs;
  const paidGraceDisabled =
    (clockAnomaly || paidGraceExpired) && user.role !== 'admin' && resolvedTier !== 'free';
  const finalTier = paidGraceDisabled ? 'free' : resolvedTier;

  if (user.role !== 'admin' && finalTier === 'free' && user.planTier !== 'free') {
    return {
      user: { ...user, planTier: 'free' },
      paidGraceDisabled,
    };
  }
  return {
    user: { ...user },
    paidGraceDisabled,
  };
}

async function resolveOfflineGraceSession(params: {
  token: string;
  cached?: CloudMeCacheEntry;
  requestEpoch: number;
  expectedDeviceId?: string;
}): Promise<CloudGatewayMeResult> {
  if (cloudMeCacheEpoch !== params.requestEpoch) {
    return { user: null, deviceEvicted: false, offlineMode: false };
  }

  const nowMs = getOfflineNowMs();
  const tokenClaims = extractUnverifiedTokenClaims(params.token);
  const incomingTokenHash = hashTokenKey(params.token);

  // Path A: Try OS-backed sealed snapshot when native sealer is available (Pillars 1-6)
  const sealer = getEffectiveOfflineSealer();
  let sealerAvailable = false;
  try {
    sealerAvailable = await sealer.isAvailable();
  } catch {
    sealerAvailable = false;
  }

  if (sealerAvailable) {
    await hydrateOfflineMetaIfAvailable(sealer);
    const ciphertext = await readSealedSnapshotCiphertext();
    if (ciphertext) {
      try {
        const plain = await sealer.unseal(ciphertext);
        const snap = JSON.parse(plain) as Partial<SealedOfflineAuthSnapshot>;
        const validShape =
          snap &&
          snap.version === 1 &&
          typeof snap.userId === 'string' &&
          typeof snap.tokenHash === 'string' &&
          typeof snap.installSalt === 'string' &&
          typeof snap.logoutGeneration === 'number' &&
          typeof snap.verifiedAtMs === 'number' &&
          typeof snap.lastServerUtcMs === 'number' &&
          snap.user &&
          typeof snap.user.id === 'string';

        if (validShape && snap.user) {
          // Pillar 5: Anti-replay logoutGeneration check
          if (snap.logoutGeneration !== offlineAuthState.logoutGeneration) {
            return { user: null, deviceEvicted: false, offlineMode: false };
          }
          // Pillar 2: Device & token & installSalt binding check
          const tokenHashMatches = constantTimeEqualStrings(snap.tokenHash!, incomingTokenHash);
          const installSaltMatches = constantTimeEqualStrings(
            snap.installSalt!,
            offlineAuthState.installSalt
          );
          const userIdMatches =
            snap.user.id === snap.userId &&
            (!tokenClaims.uid || tokenClaims.uid === snap.userId);
          const snapDeviceId = typeof snap.deviceId === 'string' && snap.deviceId ? snap.deviceId : null;
          const deviceMatches =
            (!params.expectedDeviceId || snapDeviceId === params.expectedDeviceId) &&
            (!tokenClaims.did || !snapDeviceId || snapDeviceId === tokenClaims.did);

          if (!tokenHashMatches || !installSaltMatches || !userIdMatches || !deviceMatches) {
            return { user: null, deviceEvicted: false, offlineMode: false };
          }

          // Pillar 6: Anti-clock-rollback anomaly detection
          const clockAnomaly = updateWallClockAndDetectRollback(nowMs, snap.lastServerUtcMs!);
          const effectiveNowMs = Math.max(
            nowMs,
            offlineAuthState.maxObservedWallClockMs,
            offlineAuthState.lastKnownServerUtcMs,
            snap.lastServerUtcMs!
          );

          // Pillar 3: Separate auth continuity (`min(verifiedAt + offlineAuthTtlMs, tokenExpMs)`)
          // vs paid entitlement (`min(verifiedAt + offlinePaidGraceTtlMs, planExpiresAt)`).
          const ttlDeadlineMs = snap.verifiedAtMs! + resolveOfflineAuthTtlMs();
          const boundTokenExpMs =
            typeof snap.tokenExpMs === 'number' && Number.isFinite(snap.tokenExpMs)
              ? snap.tokenExpMs
              : tokenClaims.expMs;
          const continuityDeadlineMs =
            boundTokenExpMs !== null ? Math.min(ttlDeadlineMs, boundTokenExpMs) : ttlDeadlineMs;

          if (effectiveNowMs > continuityDeadlineMs) {
            return { user: null, deviceEvicted: false, offlineMode: false };
          }

          const { user: effectiveUser, paidGraceDisabled } = applyOfflineEntitlementPolicy(
            snap.user,
            effectiveNowMs,
            snap.verifiedAtMs!,
            clockAnomaly
          );

          return {
            user: effectiveUser,
            deviceEvicted: false,
            deviceId: snapDeviceId ?? undefined,
            offlineMode: true,
            clockAnomalyDetected: clockAnomaly,
            offlinePaidGraceDisabled: paidGraceDisabled,
          };
        }
      } catch {
        // Corrupt or tampered sealed blob (e.g. 422 UNSEAL_FAILED) -> clean up & fail closed
        offlineAuthState.inMemorySealedSnapshot = null;
        await deleteSealedSnapshotFileIfConfigured();
        return { user: null, deviceEvicted: false, offlineMode: false };
      }
    }
  }

  // Path B: Fail-closed RAM-only grace (when OS sealer is unavailable, NEVER read unencrypted disk!)
  const cached = params.cached;
  if (cached && cached.logoutGeneration === offlineAuthState.logoutGeneration) {
    const userIdMatches = !tokenClaims.uid || tokenClaims.uid === cached.user.id;
    const deviceMatches =
      (!params.expectedDeviceId || cached.deviceId === params.expectedDeviceId) &&
      (!tokenClaims.did || !cached.deviceId || cached.deviceId === tokenClaims.did);
    if (!userIdMatches || !deviceMatches) {
      return { user: null, deviceEvicted: false, offlineMode: false };
    }

    const clockAnomaly = updateWallClockAndDetectRollback(nowMs, cached.lastServerUtcMs);
    const effectiveNowMs = Math.max(
      nowMs,
      offlineAuthState.maxObservedWallClockMs,
      offlineAuthState.lastKnownServerUtcMs,
      cached.lastServerUtcMs
    );
    const ramDeadlineMs = cached.verifiedAtMs + offlineAuthState.ramOfflineGraceMs;
    const boundTokenExpMs = cached.tokenExpMs ?? tokenClaims.expMs;
    const continuityDeadlineMs =
      boundTokenExpMs !== null ? Math.min(ramDeadlineMs, boundTokenExpMs) : ramDeadlineMs;

    if (effectiveNowMs <= continuityDeadlineMs) {
      const { user: effectiveUser, paidGraceDisabled } = applyOfflineEntitlementPolicy(
        cached.user,
        effectiveNowMs,
        cached.verifiedAtMs,
        clockAnomaly
      );
      return {
        user: effectiveUser,
        deviceEvicted: false,
        deviceId: cached.deviceId,
        offlineMode: true,
        clockAnomalyDetected: clockAnomaly,
        offlinePaidGraceDisabled: paidGraceDisabled,
      };
    }
  }

  return { user: null, deviceEvicted: false, offlineMode: false };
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
    cached.logoutGeneration === offlineAuthState.logoutGeneration &&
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
  const requestEpoch = cloudMeCacheEpoch;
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

    offlineAuthState.lastKnownServerUtcMs = Math.max(
      offlineAuthState.lastKnownServerUtcMs,
      serverUtcMs
    );
    offlineAuthState.maxObservedWallClockMs = Math.max(
      offlineAuthState.maxObservedWallClockMs,
      verifiedAtMs,
      serverUtcMs
    );
    offlineAuthState.clockRollbackDetected = false;

    const deviceId =
      typeof body.deviceId === 'string' && body.deviceId.trim() ? body.deviceId.trim() : undefined;
    const tokenClaims = extractUnverifiedTokenClaims(token);

    if (cloudMeCacheEpoch === requestEpoch) {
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
        logoutGeneration: offlineAuthState.logoutGeneration,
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

// ═══ DISTRIBUTED D1 RATE LIMITING FOR MULTI-INSTANCE VERCEL WEB (SEC-02) ═══

export const ADMIN_SESSION_MAX_TTL_SEC = 60 * 60 * 24; // 24 hours (SEC-01)
export const ADMIN_MAX_ACTIVE_DEVICES = 10; // Generous tracked Admin session cap (SEC-01)

const distributedRateFallback = new Map<string, { count: number; resetAt: number }>();

function pruneDistributedRateFallback(now: number): void {
  if (distributedRateFallback.size <= MAX_LOGIN_RATE_KEYS) return;
  for (const [k, v] of distributedRateFallback) {
    if (v.resetAt <= now) distributedRateFallback.delete(k);
  }
  while (distributedRateFallback.size > MAX_LOGIN_RATE_KEYS) {
    const oldest = distributedRateFallback.keys().next().value;
    if (oldest === undefined) break;
    distributedRateFallback.delete(oldest);
  }
}

function checkLocalDistributedFallback(
  compositeKey: string,
  limit: number
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = distributedRateFallback.get(compositeKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordLocalDistributedFallback(compositeKey: string, windowSec: number): void {
  const now = Date.now();
  const windowMs = Math.max(1, windowSec) * 1000;
  const entry = distributedRateFallback.get(compositeKey);
  if (!entry || entry.resetAt <= now) {
    distributedRateFallback.set(compositeKey, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
    distributedRateFallback.delete(compositeKey);
    distributedRateFallback.set(compositeKey, entry);
  }
  pruneDistributedRateFallback(now);
}

export function resetDistributedRateLimitsForTests(): void {
  distributedRateFallback.clear();
}

export async function distributedRateLimitCheck(params: {
  scope: string;
  key: string;
  limit: number;
  windowSec?: number;
}): Promise<{ allowed: boolean; retryAfterSec?: number; backend: 'cloudflare_d1' | 'local_memory' }> {
  const scope = String(params.scope || '').trim().slice(0, 48);
  const key = String(params.key || '').trim().slice(0, 160);
  const limit = Math.max(1, Math.floor(params.limit));
  const windowSec = Math.max(1, Math.floor(params.windowSec ?? 300));
  const compositeKey = `${scope}::${key}`;

  if (getStorageMode() === 'cloudflare_d1' && getD1Config()) {
    try {
      const res = await callD1Worker<{
        ok?: boolean;
        allowed?: boolean;
        retryAfterSec?: number;
      }>('/api/security/rate-limit', {
        method: 'POST',
        body: JSON.stringify({ action: 'check', scope, key, limit, windowSec }),
        signal: AbortSignal.timeout(2_500),
      });
      if (typeof res.allowed === 'boolean') {
        return {
          allowed: res.allowed,
          ...(typeof res.retryAfterSec === 'number' && res.retryAfterSec > 0
            ? { retryAfterSec: Math.ceil(res.retryAfterSec) }
            : {}),
          backend: 'cloudflare_d1',
        };
      }
    } catch {
      // Fall back gracefully to local in-memory counter on transient Worker error
    }
  }

  const local = checkLocalDistributedFallback(compositeKey, limit);
  return { ...local, backend: 'local_memory' };
}

export async function distributedRateLimitRecord(params: {
  scope: string;
  key: string;
  limit?: number;
  windowSec?: number;
}): Promise<void> {
  const scope = String(params.scope || '').trim().slice(0, 48);
  const key = String(params.key || '').trim().slice(0, 160);
  const limit = Math.max(1, Math.floor(params.limit ?? 12));
  const windowSec = Math.max(1, Math.floor(params.windowSec ?? 300));
  const compositeKey = `${scope}::${key}`;

  recordLocalDistributedFallback(compositeKey, windowSec);
  if (getStorageMode() === 'cloudflare_d1' && getD1Config()) {
    try {
      await callD1Worker('/api/security/rate-limit', {
        method: 'POST',
        body: JSON.stringify({ action: 'record', scope, key, limit, windowSec }),
        signal: AbortSignal.timeout(2_500),
      });
    } catch {
      // Non-fatal fallback to local counter already recorded above
    }
  }
}

export async function distributedRateLimitClear(params: {
  scope: string;
  key: string;
}): Promise<void> {
  const scope = String(params.scope || '').trim().slice(0, 48);
  const key = String(params.key || '').trim().slice(0, 160);
  const compositeKey = `${scope}::${key}`;

  distributedRateFallback.delete(compositeKey);
  if (getStorageMode() === 'cloudflare_d1' && getD1Config()) {
    try {
      await callD1Worker('/api/security/rate-limit', {
        method: 'POST',
        body: JSON.stringify({ action: 'clear', scope, key }),
      });
    } catch {
      // Non-fatal cleanup
    }
  }
}
