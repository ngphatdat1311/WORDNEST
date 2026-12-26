import type { CloudSyncConfig } from '@/types/wordnest';

/**
 * Isolated storage keys for sensitive client credentials so they NEVER live
 * inside the primary learning-data blob (`wordnest-v2-storage`) or JSON backups.
 *
 * - `wordnest-client-secrets-v1` (localStorage): user-entered BYOK secrets
 *   (`geminiApiKey`, `supabaseAnonKey`) that must survive browser reloads.
 * - `wordnest-session-secrets-v1` (sessionStorage): ephemeral OAuth session
 *   tokens (`accessToken`, `refreshToken`) scoped to the active browser session.
 */
export const CLIENT_SECRETS_STORAGE_KEY = 'wordnest-client-secrets-v1';
export const SESSION_SECRETS_STORAGE_KEY = 'wordnest-session-secrets-v1';

export const PERSISTENT_SECRET_FIELDS = ['geminiApiKey', 'supabaseAnonKey'] as const;
export const SESSION_SECRET_FIELDS = ['accessToken', 'refreshToken'] as const;
export const ALL_CLOUD_SYNC_SECRET_FIELDS = [
  ...PERSISTENT_SECRET_FIELDS,
  ...SESSION_SECRET_FIELDS,
] as const;

export interface ClientSecrets {
  geminiApiKey?: string;
  supabaseAnonKey?: string;
  accessToken?: string;
  refreshToken?: string;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// Fallback in-memory stores used only in non-browser/SSR environments where Web Storage is absent.
let memoryPersistentSecrets: Pick<ClientSecrets, 'geminiApiKey' | 'supabaseAnonKey'> = {};
let memorySessionSecrets: Pick<ClientSecrets, 'accessToken' | 'refreshToken'> = {};

function getSafeWebStorage(kind: 'local' | 'session'): StorageLike | null {
  try {
    const scope = globalThis as unknown as {
      localStorage?: StorageLike;
      sessionStorage?: StorageLike;
      window?: {
        localStorage?: StorageLike;
        sessionStorage?: StorageLike;
      };
    };
    const storage =
      kind === 'local'
        ? (scope.window?.localStorage ?? scope.localStorage)
        : (scope.window?.sessionStorage ?? scope.sessionStorage);
    if (
      storage &&
      typeof storage.getItem === 'function' &&
      typeof storage.setItem === 'function' &&
      typeof storage.removeItem === 'function'
    ) {
      return storage;
    }
  } catch {
    // Private browsing mode or blocked storage access
  }
  return null;
}

function readJsonRecord<T extends Record<string, string | undefined>>(
  storage: StorageLike,
  key: string,
  allowedKeys: readonly (keyof T)[]
): Partial<T> {
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    const out: Partial<T> = {};
    for (const k of allowedKeys) {
      const val = record[String(k)];
      if (typeof val === 'string' && val.length > 0) {
        out[k] = val as T[keyof T];
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeJsonRecord<T extends Record<string, string | undefined>>(
  storage: StorageLike,
  key: string,
  data: Partial<T>,
  allowedKeys: readonly (keyof T)[]
): void {
  const cleaned: Record<string, string> = {};
  let hasAny = false;
  for (const k of allowedKeys) {
    const val = data[k];
    if (typeof val === 'string' && val.length > 0) {
      cleaned[String(k)] = val;
      hasAny = true;
    }
  }
  try {
    if (!hasAny) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(cleaned));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readPersistentBucket(): Pick<ClientSecrets, 'geminiApiKey' | 'supabaseAnonKey'> {
  const ls = getSafeWebStorage('local');
  if (!ls) {
    return { ...memoryPersistentSecrets };
  }
  return readJsonRecord<Pick<ClientSecrets, 'geminiApiKey' | 'supabaseAnonKey'>>(
    ls,
    CLIENT_SECRETS_STORAGE_KEY,
    PERSISTENT_SECRET_FIELDS
  );
}

function writePersistentBucket(
  next: Pick<ClientSecrets, 'geminiApiKey' | 'supabaseAnonKey'>
): void {
  const cleaned: Pick<ClientSecrets, 'geminiApiKey' | 'supabaseAnonKey'> = {};
  if (typeof next.geminiApiKey === 'string' && next.geminiApiKey.length > 0) {
    cleaned.geminiApiKey = next.geminiApiKey;
  }
  if (typeof next.supabaseAnonKey === 'string' && next.supabaseAnonKey.length > 0) {
    cleaned.supabaseAnonKey = next.supabaseAnonKey;
  }
  const ls = getSafeWebStorage('local');
  if (!ls) {
    memoryPersistentSecrets = cleaned;
    return;
  }
  writeJsonRecord(ls, CLIENT_SECRETS_STORAGE_KEY, cleaned, PERSISTENT_SECRET_FIELDS);
}

function readSessionBucket(): Pick<ClientSecrets, 'accessToken' | 'refreshToken'> {
  const ss = getSafeWebStorage('session');
  if (!ss) {
    return { ...memorySessionSecrets };
  }
  return readJsonRecord<Pick<ClientSecrets, 'accessToken' | 'refreshToken'>>(
    ss,
    SESSION_SECRETS_STORAGE_KEY,
    SESSION_SECRET_FIELDS
  );
}

function writeSessionBucket(next: Pick<ClientSecrets, 'accessToken' | 'refreshToken'>): void {
  const cleaned: Pick<ClientSecrets, 'accessToken' | 'refreshToken'> = {};
  if (typeof next.accessToken === 'string' && next.accessToken.length > 0) {
    cleaned.accessToken = next.accessToken;
  }
  if (typeof next.refreshToken === 'string' && next.refreshToken.length > 0) {
    cleaned.refreshToken = next.refreshToken;
  }
  const ss = getSafeWebStorage('session');
  if (!ss) {
    memorySessionSecrets = cleaned;
    return;
  }
  writeJsonRecord(ss, SESSION_SECRETS_STORAGE_KEY, cleaned, SESSION_SECRET_FIELDS);
}

/**
 * Reads all stored client secrets from their isolated storage buckets.
 */
export function readClientSecrets(): ClientSecrets {
  const persistent = readPersistentBucket();
  const session = readSessionBucket();
  return {
    ...persistent,
    ...session,
  };
}

/**
 * Updates only the secret fields explicitly provided in `patch`.
 * Passing an empty string or `undefined` for a field clears that secret cleanly.
 */
export function writeClientSecrets(patch: Partial<ClientSecrets>): void {
  const touchPersistent = 'geminiApiKey' in patch || 'supabaseAnonKey' in patch;
  if (touchPersistent) {
    const prev = readPersistentBucket();
    writePersistentBucket({
      geminiApiKey: 'geminiApiKey' in patch ? patch.geminiApiKey : prev.geminiApiKey,
      supabaseAnonKey: 'supabaseAnonKey' in patch ? patch.supabaseAnonKey : prev.supabaseAnonKey,
    });
  }

  const touchSession = 'accessToken' in patch || 'refreshToken' in patch;
  if (touchSession) {
    const prev = readSessionBucket();
    writeSessionBucket({
      accessToken: 'accessToken' in patch ? patch.accessToken : prev.accessToken,
      refreshToken: 'refreshToken' in patch ? patch.refreshToken : prev.refreshToken,
    });
  }
}

/**
 * Synchronizes any secret fields contained in a `cloudSync` patch to isolated secret storage.
 */
export function syncCloudSyncSecretsFromPatch(patch: Partial<CloudSyncConfig>): void {
  const secretPatch: Partial<ClientSecrets> = {};
  let hasSecretField = false;

  if ('geminiApiKey' in patch) {
    secretPatch.geminiApiKey = typeof patch.geminiApiKey === 'string' ? patch.geminiApiKey : '';
    hasSecretField = true;
  }
  if ('supabaseAnonKey' in patch) {
    secretPatch.supabaseAnonKey =
      typeof patch.supabaseAnonKey === 'string' ? patch.supabaseAnonKey : '';
    hasSecretField = true;
  }
  if ('accessToken' in patch) {
    secretPatch.accessToken = typeof patch.accessToken === 'string' ? patch.accessToken : '';
    hasSecretField = true;
  }
  if ('refreshToken' in patch) {
    secretPatch.refreshToken = typeof patch.refreshToken === 'string' ? patch.refreshToken : '';
    hasSecretField = true;
  }

  if (hasSecretField) {
    writeClientSecrets(secretPatch);
  }
}

/**
 * Returns a sanitized copy of `CloudSyncConfig` containing ONLY non-sensitive metadata,
 * stripping `geminiApiKey`, `accessToken`, `refreshToken`, and blanking `supabaseAnonKey`
 * before persisting into the primary `wordnest-v2-storage` learning blob.
 */
export function stripCloudSyncSecrets(cloudSync: CloudSyncConfig): CloudSyncConfig {
  return {
    enabled: Boolean(cloudSync.enabled),
    ...(cloudSync.autoSync !== undefined ? { autoSync: cloudSync.autoSync } : {}),
    ...(cloudSync.authMode !== undefined ? { authMode: cloudSync.authMode } : {}),
    supabaseUrl: typeof cloudSync.supabaseUrl === 'string' ? cloudSync.supabaseUrl : '',
    supabaseAnonKey: '',
    syncCode: typeof cloudSync.syncCode === 'string' ? cloudSync.syncCode : '',
    ...(cloudSync.userEmail !== undefined ? { userEmail: cloudSync.userEmail } : {}),
    ...(cloudSync.userId !== undefined ? { userId: cloudSync.userId } : {}),
    lastSyncedAt: typeof cloudSync.lastSyncedAt === 'string' ? cloudSync.lastSyncedAt : null,
  };
}

function nonEmptyString(val: unknown): string | undefined {
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

/**
 * Backward-compatible rehydration helper:
 * 1) If a legacy `wordnest-v2-storage` payload (e.g. upgraded from v3.0.0) still contains
 *    `geminiApiKey`, `supabaseAnonKey`, `accessToken`, or `refreshToken`, transparently
 *    migrates those values into isolated secret storage.
 * 2) Merges non-sensitive persisted metadata with secrets from isolated storage so runtime
 *    `state.cloudSync` keeps working seamlessly for Cô My BYOK and Cloud Sync.
 */
export function migrateAndMergeCloudSyncSecrets(
  persistedCloudSync: Partial<CloudSyncConfig> | undefined,
  currentCloudSync: CloudSyncConfig
): CloudSyncConfig {
  const legacyGemini = nonEmptyString(persistedCloudSync?.geminiApiKey);
  const legacyAnonKey = nonEmptyString(persistedCloudSync?.supabaseAnonKey);
  const legacyAccessToken = nonEmptyString(persistedCloudSync?.accessToken);
  const legacyRefreshToken = nonEmptyString(persistedCloudSync?.refreshToken);

  const migrationPatch: Partial<ClientSecrets> = {};
  let hasLegacySecrets = false;

  if (legacyGemini) {
    migrationPatch.geminiApiKey = legacyGemini;
    hasLegacySecrets = true;
  }
  if (legacyAnonKey) {
    migrationPatch.supabaseAnonKey = legacyAnonKey;
    hasLegacySecrets = true;
  }
  if (legacyAccessToken) {
    migrationPatch.accessToken = legacyAccessToken;
    hasLegacySecrets = true;
  }
  if (legacyRefreshToken) {
    migrationPatch.refreshToken = legacyRefreshToken;
    hasLegacySecrets = true;
  }

  if (hasLegacySecrets) {
    writeClientSecrets(migrationPatch);
  }

  const storedSecrets = readClientSecrets();
  const baseMetadata = stripCloudSyncSecrets({
    ...currentCloudSync,
    ...(persistedCloudSync && typeof persistedCloudSync === 'object' ? persistedCloudSync : {}),
  });

  const resolvedGemini =
    legacyGemini ?? storedSecrets.geminiApiKey ?? nonEmptyString(currentCloudSync.geminiApiKey);
  const resolvedAnonKey =
    legacyAnonKey ?? storedSecrets.supabaseAnonKey ?? nonEmptyString(currentCloudSync.supabaseAnonKey) ?? '';
  const resolvedAccessToken =
    legacyAccessToken ?? storedSecrets.accessToken ?? nonEmptyString(currentCloudSync.accessToken);
  const resolvedRefreshToken =
    legacyRefreshToken ?? storedSecrets.refreshToken ?? nonEmptyString(currentCloudSync.refreshToken);

  return {
    ...baseMetadata,
    supabaseAnonKey: resolvedAnonKey,
    ...(resolvedGemini !== undefined ? { geminiApiKey: resolvedGemini } : {}),
    ...(resolvedAccessToken !== undefined ? { accessToken: resolvedAccessToken } : {}),
    ...(resolvedRefreshToken !== undefined ? { refreshToken: resolvedRefreshToken } : {}),
  };
}

/**
 * Clears all stored client secrets (persistent + session + memory fallback).
 */
export function clearClientSecrets(): void {
  memoryPersistentSecrets = {};
  memorySessionSecrets = {};
  const ls = getSafeWebStorage('local');
  if (ls) {
    try {
      ls.removeItem(CLIENT_SECRETS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  const ss = getSafeWebStorage('session');
  if (ss) {
    try {
      ss.removeItem(SESSION_SECRETS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
