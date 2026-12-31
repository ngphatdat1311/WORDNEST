import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveEffectivePlanTier } from '../plan-entitlements.ts';
import {
  constantTimeEqualStrings,
  parseSignedTokenEnvelope,
  type SharedSessionPayload,
} from '../shared-auth-core.ts';
import { hashTokenKey } from './auth-crypto.server.ts';
import { type PublicAuthUser } from './auth-types.ts';
import {
  getBootstrapOfflineSnapshotSealer,
  resetOfflineSealerClientForTests,
} from './offline-sealer-client.server.ts';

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


export function getOfflineAuthState(): InternalOfflineAuthState {
  return offlineAuthState;
}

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

export function getOfflineNowMs(): number {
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

let remoteRevocationResetHook: (() => void) | null = null;

export function registerRemoteRevocationResetHook(hook: () => void): void {
  remoteRevocationResetHook = hook;
}

export function resetOfflineAuthRuntimeForTests(): void {
  cloudMeCache.clear();
  cloudMeCacheEpoch += 1;
  offlineAuthState = createInitialOfflineAuthState();
  resetOfflineSealerClientForTests();
  remoteRevocationResetHook?.();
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


export async function persistOfflineSnapshotIfSealerAvailable(params: {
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
export const CLOUD_ME_CACHE_TTL_MS = 15_000;
export const MAX_CLOUD_ME_CACHE_ENTRIES = 500;
let cloudMeCacheEpoch = 0;
export interface CloudMeCacheEntry {
  user: PublicAuthUser;
  deviceId?: string;
  fetchedAt: number;
  verifiedAtMs: number;
  lastServerUtcMs: number;
  tokenExpMs: number | null;
  logoutGeneration: number;
}
export const cloudMeCache = new Map<string, CloudMeCacheEntry>();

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

export function getCloudMeCacheEpoch(): number {
  return cloudMeCacheEpoch;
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

export async function resolveOfflineGraceSession(params: {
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
