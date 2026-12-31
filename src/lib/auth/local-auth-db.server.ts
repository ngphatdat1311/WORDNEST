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
  isEncryptedSecret,
} from './auth-crypto.server.ts';
import {
  type AuthUserRecord,
  type LocalDbFile,
} from './auth-types.ts';
import {
  callD1Worker,
  getD1Config,
  getStorageMode,
  isCloudGatewayMode,
} from './d1-client.server.ts';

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
