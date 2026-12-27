import { CloudSyncConfig, WordNestBackupV1 } from '@/types/wordnest';
import { mergeWordNestBackups } from '@/lib/sync-merge';

/**
 * WordNest 2.5 Cloud Sync Adapter (Zero extra SDK dependency).
 *
 * RECOMMENDED SECURE SCHEMA (Supabase Auth + Strict Row-Level Security):
 *   create table if not exists wordnest_user_sync (
 *     user_id uuid primary key references auth.users(id) on delete cascade,
 *     payload jsonb not null,
 *     updated_at timestamptz default now()
 *   );
 *   alter table wordnest_user_sync enable row level security;
 *   create policy "Users manage own sync" on wordnest_user_sync
 *     for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
 */

const CLOUD_TIMEOUT_MS = 15000;

function normalizeSafeSupabaseOrigin(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      return '';
    }
    if (parsed.pathname && parsed.pathname !== '/') {
      return '';
    }
    if (parsed.protocol === 'https:') return parsed.origin;
    // Allow plain HTTP strictly for local Supabase CLI development
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

async function safeReadJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed = (await res.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function resolveSupabaseEndpoints(config: CloudSyncConfig): {
  url: string;
  anonKey: string;
} {
  const rawUrl = (config.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const url = rawUrl ? normalizeSafeSupabaseOrigin(rawUrl) : '';
  const anonKey = (config.supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export interface AuthSessionResult {
  ok: boolean;
  userId?: string;
  email?: string;
  accessToken?: string;
  refreshToken?: string;
  needsEmailConfirm?: boolean;
  /** True ONLY when Supabase explicitly rejected the refresh token (400/401 invalid_grant), never on network/5xx */
  invalidGrant?: boolean;
  error?: string;
}

export async function signUpWithEmail(
  config: CloudSyncConfig,
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const { url, anonKey } = resolveSupabaseEndpoints(config);
  if (!url || !anonKey) {
    return { ok: false, error: 'Thiếu hoặc sai định dạng HTTPS Supabase URL / Anon Key.' };
  }
  try {
    const res = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
      signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });
    const data = await safeReadJson(res);
    if (!res.ok) {
      return {
        ok: false,
        error:
          (typeof data?.msg === 'string' && data.msg) ||
          (typeof data?.error_description === 'string' && data.error_description) ||
          `Đăng ký thất bại (${res.status})`,
      };
    }
    const userObj = (data?.user as Record<string, unknown> | undefined) || undefined;
    if (!data?.access_token) {
      return {
        ok: true,
        needsEmailConfirm: true,
        email: email.trim(),
        userId: typeof userObj?.id === 'string' ? userObj.id : undefined,
      };
    }
    return {
      ok: true,
      userId: typeof userObj?.id === 'string' ? userObj.id : undefined,
      email: typeof userObj?.email === 'string' ? userObj.email : email.trim(),
      accessToken: String(data.access_token),
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi kết nối mạng' };
  }
}

export async function signInWithEmail(
  config: CloudSyncConfig,
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const { url, anonKey } = resolveSupabaseEndpoints(config);
  if (!url || !anonKey) {
    return { ok: false, error: 'Thiếu hoặc sai định dạng HTTPS Supabase URL / Anon Key.' };
  }
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
      signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });
    const data = await safeReadJson(res);
    if (!res.ok || !data?.access_token) {
      return {
        ok: false,
        error:
          (typeof data?.error_description === 'string' && data.error_description) ||
          (typeof data?.msg === 'string' && data.msg) ||
          `Đăng nhập thất bại (${res.status})`,
      };
    }
    const userObj = (data.user as Record<string, unknown> | undefined) || undefined;
    return {
      ok: true,
      userId: typeof userObj?.id === 'string' ? userObj.id : undefined,
      email: typeof userObj?.email === 'string' ? userObj.email : email.trim(),
      accessToken: String(data.access_token),
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi kết nối mạng' };
  }
}

export async function signOutFromSupabase(config: CloudSyncConfig): Promise<void> {
  const { url, anonKey } = resolveSupabaseEndpoints(config);
  if (!url || !anonKey || !config.accessToken) return;
  try {
    await fetch(`${url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${config.accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Best-effort remote revocation
  }
}

const inflightRefreshByToken = new Map<string, Promise<AuthSessionResult>>();

async function executeRefreshRequest(
  url: string,
  anonKey: string,
  refreshToken: string
): Promise<AuthSessionResult> {
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });
    const data = await safeReadJson(res);
    if (!res.ok || !data?.access_token) {
      // Only mark invalidGrant on explicit auth rejection (400/401); never log users out on 5xx/429!
      const isExplicitAuthReject = res.status === 400 || res.status === 401;
      return {
        ok: false,
        invalidGrant: isExplicitAuthReject,
        error: isExplicitAuthReject
          ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
          : `Máy chủ Supabase tạm thời bận (${res.status}). Sẽ thử đồng bộ lại sau.`,
      };
    }
    const userObj = (data.user as Record<string, unknown> | undefined) || undefined;
    return {
      ok: true,
      userId: typeof userObj?.id === 'string' ? userObj.id : undefined,
      email: typeof userObj?.email === 'string' ? userObj.email : undefined,
      accessToken: String(data.access_token),
      refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : refreshToken,
    };
  } catch {
    return {
      ok: false,
      invalidGrant: false,
      error: 'Không thể kết nối máy chủ để làm mới phiên (đang ngoại tuyến hoặc mạng chậm).',
    };
  }
}

const rotatedSessionByOldToken = new Map<string, { result: AuthSessionResult; expiresAt: number }>();
export const ROTATED_TOKEN_STORAGE_KEY = 'wordnest-auth-rotated-v1';
const ROTATED_TOKEN_TTL_MS = 90_000;
let rotatedSessionCleanupTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Clears all rotated Supabase session caches (in-memory, sessionStorage, legacy localStorage)
 * during logout or account switch (MR-04).
 */
export function clearRotatedSupabaseSessions(): void {
  rotatedSessionByOldToken.clear();
  if (rotatedSessionCleanupTimer) {
    clearTimeout(rotatedSessionCleanupTimer);
    rotatedSessionCleanupTimer = null;
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(ROTATED_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    window.sessionStorage?.removeItem(ROTATED_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function clearLegacyLocalStorageRotatedToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(ROTATED_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function scheduleRotatedSessionCleanup(delayMs: number): void {
  if (rotatedSessionCleanupTimer) {
    clearTimeout(rotatedSessionCleanupTimer);
    rotatedSessionCleanupTimer = null;
  }
  const safeDelay = Math.max(0, Math.min(ROTATED_TOKEN_TTL_MS, Math.round(delayMs)));
  rotatedSessionCleanupTimer = setTimeout(() => {
    rotatedSessionCleanupTimer = null;
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage?.getItem(ROTATED_TOKEN_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { expiresAt?: number };
      if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() >= parsed.expiresAt) {
        window.sessionStorage.removeItem(ROTATED_TOKEN_STORAGE_KEY);
      }
    } catch {
      try {
        window.sessionStorage?.removeItem(ROTATED_TOKEN_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  }, safeDelay);
  if (
    rotatedSessionCleanupTimer &&
    typeof rotatedSessionCleanupTimer === 'object' &&
    'unref' in rotatedSessionCleanupTimer &&
    typeof rotatedSessionCleanupTimer.unref === 'function'
  ) {
    rotatedSessionCleanupTimer.unref();
  }
}

function readPersistedRotatedSession(key: string): AuthSessionResult | null {
  if (typeof window === 'undefined') return null;
  // In Electron Desktop there is only a single renderer window; avoid touching web storage
  if (window.wordnestDesktop) return null;
  clearLegacyLocalStorageRotatedToken();
  try {
    const raw = window.sessionStorage?.getItem(ROTATED_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      key?: string;
      result?: AuthSessionResult;
      expiresAt?: number;
    };
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(ROTATED_TOKEN_STORAGE_KEY);
      return null;
    }
    if (parsed.key === key && parsed.result?.ok) {
      return parsed.result;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writePersistedRotatedSession(key: string, result: AuthSessionResult, expiresAt: number): void {
  if (typeof window === 'undefined') return;
  if (window.wordnestDesktop) return;
  clearLegacyLocalStorageRotatedToken();
  try {
    window.sessionStorage?.setItem(
      ROTATED_TOKEN_STORAGE_KEY,
      JSON.stringify({ key, result, expiresAt })
    );
    scheduleRotatedSessionCleanup(Math.max(0, expiresAt - Date.now()) || ROTATED_TOKEN_TTL_MS);
  } catch {
    // Ignore storage write errors
  }
}

let refreshBroadcastChannel: BroadcastChannel | null = null;
function ensureRefreshChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!refreshBroadcastChannel) {
    try {
      refreshBroadcastChannel = new BroadcastChannel('wordnest-auth-refresh-v1');
      if (
        'unref' in refreshBroadcastChannel &&
        typeof (refreshBroadcastChannel as { unref?: () => void }).unref === 'function'
      ) {
        (refreshBroadcastChannel as { unref: () => void }).unref();
      }
      refreshBroadcastChannel.onmessage = (ev) => {
        const msg = ev?.data as
          | { type?: string; key?: string; result?: AuthSessionResult }
          | undefined;
        if (msg?.type === 'rotated' && typeof msg.key === 'string' && msg.result?.ok) {
          rotatedSessionByOldToken.set(msg.key, {
            result: msg.result,
            expiresAt: Date.now() + 90_000,
          });
        }
      };
    } catch {
      refreshBroadcastChannel = null;
    }
  }
  return refreshBroadcastChannel;
}

// Open eagerly on module load so other tabs are listening BEFORE a token rotation begins
if (typeof window !== 'undefined') {
  ensureRefreshChannel();
}

async function refreshSession(
  url: string,
  anonKey: string,
  refreshToken: string
): Promise<AuthSessionResult> {
  const key = `${url}::${refreshToken}`;
  const channel = ensureRefreshChannel();

  // If another tab just rotated this exact single-use refresh token, reuse its fresh session
  const alreadyRotated = rotatedSessionByOldToken.get(key);
  if (alreadyRotated && Date.now() < alreadyRotated.expiresAt) {
    return alreadyRotated.result;
  }
  const persistedRotated = readPersistedRotatedSession(key);
  if (persistedRotated) {
    return persistedRotated;
  }

  const existing = inflightRefreshByToken.get(key);
  if (existing) return existing;

  const runInsideLock = async (): Promise<AuthSessionResult> => {
    // Re-check both in-memory BroadcastChannel cache AND synchronous localStorage inside navigator.locks
    const postLockRotated = rotatedSessionByOldToken.get(key);
    if (postLockRotated && Date.now() < postLockRotated.expiresAt) {
      return postLockRotated.result;
    }
    const postLockPersisted = readPersistedRotatedSession(key);
    if (postLockPersisted) {
      rotatedSessionByOldToken.set(key, {
        result: postLockPersisted,
        expiresAt: Date.now() + 90_000,
      });
      return postLockPersisted;
    }
    const res = await executeRefreshRequest(url, anonKey, refreshToken);
    if (res.ok && res.accessToken && res.refreshToken) {
      const expiresAt = Date.now() + 90_000;
      rotatedSessionByOldToken.set(key, { result: res, expiresAt });
      // Persist synchronously BEFORE releasing navigator.locks so waiting tabs always see the new token
      writePersistedRotatedSession(key, res, expiresAt);
      try {
        channel?.postMessage({ type: 'rotated', key, result: res });
      } catch {
        // Ignore broadcast error
      }
    }
    return res;
  };

  const run = async (): Promise<AuthSessionResult> => {
    const navLocks =
      typeof navigator !== 'undefined' &&
      'locks' in navigator &&
      typeof navigator.locks?.request === 'function'
        ? navigator.locks
        : null;
    if (navLocks) {
      return navLocks.request('wordnest-supabase-refresh', runInsideLock);
    }
    return runInsideLock();
  };

  const promise = run().finally(() => {
    if (inflightRefreshByToken.get(key) === promise) {
      inflightRefreshByToken.delete(key);
    }
  });
  inflightRefreshByToken.set(key, promise);
  return promise;
}

function isExplicitAccountMode(config: CloudSyncConfig): boolean {
  return config.authMode === 'account' || Boolean(config.userId && config.authMode !== 'code');
}

function isAccountSyncReady(config: CloudSyncConfig): boolean {
  return Boolean(config.accessToken && config.userId && config.authMode !== 'code');
}

export interface SupabasePushOptions {
  /** Optimistic concurrency CAS guard: PATCH only when row's `updated_at` equals this timestamp (MR-08). */
  expectedUpdatedAt?: string | null;
  /** Initial-insert CAS mode: POST with `Prefer: resolution=ignore-duplicates,return=representation` (MR-08). */
  insertIfNotExists?: boolean;
}

export async function pushToSupabase(
  config: CloudSyncConfig,
  payload: WordNestBackupV1,
  options?: SupabasePushOptions
): Promise<{
  ok: boolean;
  conflict?: boolean;
  error?: string;
  sessionExpired?: boolean;
  syncedAt?: string;
  refreshedAuth?: Partial<CloudSyncConfig>;
}> {
  const { url, anonKey } = resolveSupabaseEndpoints(config);
  const explicitAccount = isExplicitAccountMode(config);
  const useAccount = isAccountSyncReady(config);
  const cleanSyncCode = (config.syncCode || '').trim();

  if (!url || !anonKey) {
    return { ok: false, error: 'Thiếu hoặc sai định dạng HTTPS Supabase URL / Anon Key.' };
  }
  // Never silently downgrade an account-mode user to the public anonKey wordnest_sync table
  if (explicitAccount && !useAccount) {
    return {
      ok: false,
      sessionExpired: true,
      error: 'Phiên đăng nhập tài khoản đã hết hạn. Vui lòng đăng nhập lại!',
    };
  }
  if (!useAccount && !cleanSyncCode) {
    return { ok: false, error: 'Thiếu thông tin kết nối Supabase (đăng nhập tài khoản hoặc Mã đồng bộ).' };
  }

  const expectedTs =
    typeof options?.expectedUpdatedAt === 'string' && options.expectedUpdatedAt.trim()
      ? options.expectedUpdatedAt.trim()
      : null;
  const expectedPrevMs = expectedTs && Number.isFinite(Date.parse(expectedTs)) ? Date.parse(expectedTs) : 0;
  const syncedAt = new Date(
    Math.max(Date.now(), expectedPrevMs > 0 ? expectedPrevMs + 1 : 0)
  ).toISOString();

  const usePatchCas = Boolean(expectedTs) && !options?.insertIfNotExists;
  const useInsertIgnoreDup = Boolean(options?.insertIfNotExists);

  const sendRequest = async (bearerToken: string) => {
    const baseTable = useAccount
      ? `${url}/rest/v1/wordnest_user_sync`
      : `${url}/rest/v1/wordnest_sync`;

    if (usePatchCas && expectedTs) {
      const filterQuery = useAccount
        ? `user_id=eq.${encodeURIComponent(config.userId!)}&updated_at=eq.${encodeURIComponent(expectedTs)}`
        : `sync_code=eq.${encodeURIComponent(cleanSyncCode)}&updated_at=eq.${encodeURIComponent(expectedTs)}`;
      return fetch(`${baseTable}?${filterQuery}`, {
        method: 'PATCH',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ payload, updated_at: syncedAt }),
        signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
      });
    }

    const bodyObj = useAccount
      ? { user_id: config.userId, payload, updated_at: syncedAt }
      : { sync_code: cleanSyncCode, payload, updated_at: syncedAt };

    return fetch(baseTable, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
        Prefer: useInsertIgnoreDup
          ? 'resolution=ignore-duplicates,return=representation'
          : 'resolution=merge-duplicates',
      },
      body: JSON.stringify(bodyObj),
      signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });
  };

  let refreshedAuth: Partial<CloudSyncConfig> | undefined;
  try {
    let token = useAccount ? config.accessToken! : anonKey;
    let res = await sendRequest(token);

    if (res.status === 401 && useAccount && config.refreshToken) {
      const ref = await refreshSession(url, anonKey, config.refreshToken);
      if (ref.ok && ref.accessToken) {
        token = ref.accessToken;
        refreshedAuth = {
          accessToken: ref.accessToken,
          refreshToken: ref.refreshToken,
        };
        res = await sendRequest(token);
      } else {
        return {
          ok: false,
          sessionExpired: Boolean(ref.invalidGrant),
          error: ref.error || 'Không thể làm mới phiên đăng nhập.',
        };
      }
    }

    if (res.status === 409 && (usePatchCas || useInsertIgnoreDup)) {
      return {
        ok: false,
        conflict: true,
        refreshedAuth,
        error: 'Xung đột đồng bộ Cloud (CAS). Đang tải lại bản mới nhất để hợp nhất.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        sessionExpired: res.status === 401 && useAccount,
        refreshedAuth,
        error: `Lỗi đẩy dữ liệu lên Cloud (HTTP ${res.status}).`,
      };
    }

    if (usePatchCas) {
      const rows = (await res.json().catch(() => null)) as Array<{ updated_at?: string }> | null;
      if (!Array.isArray(rows) || rows.length === 0) {
        return {
          ok: false,
          conflict: true,
          refreshedAuth,
          error: 'Dữ liệu trên Cloud vừa được thiết bị khác cập nhật (CAS 0 rows).',
        };
      }
      const returnedTs =
        typeof rows[0]?.updated_at === 'string' && rows[0].updated_at
          ? rows[0].updated_at
          : syncedAt;
      return { ok: true, syncedAt: returnedTs, refreshedAuth };
    }

    if (useInsertIgnoreDup) {
      const rawText = await res.text().catch(() => '');
      if (rawText.trim()) {
        try {
          const parsed = JSON.parse(rawText) as unknown;
          if (Array.isArray(parsed) && parsed.length === 0) {
            return {
              ok: false,
              conflict: true,
              refreshedAuth,
              error: 'Bản đồng bộ trên Cloud vừa được thiết bị khác khởi tạo trước (ignore-duplicates).',
            };
          }
          if (Array.isArray(parsed) && typeof (parsed[0] as { updated_at?: unknown })?.updated_at === 'string') {
            return {
              ok: true,
              syncedAt: String((parsed[0] as { updated_at: string }).updated_at),
              refreshedAuth,
            };
          }
        } catch {
          // Non-JSON 201 response
        }
      }
    }

    return { ok: true, syncedAt, refreshedAuth };
  } catch (err) {
    return { ok: false, refreshedAuth, error: err instanceof Error ? err.message : 'Lỗi kết nối mạng' };
  }
}

export async function pullFromSupabase(
  config: CloudSyncConfig
): Promise<{
  ok: boolean;
  notFound?: boolean;
  sessionExpired?: boolean;
  payload?: WordNestBackupV1;
  updatedAt?: string;
  error?: string;
  refreshedAuth?: Partial<CloudSyncConfig>;
}> {
  const { url, anonKey } = resolveSupabaseEndpoints(config);
  const explicitAccount = isExplicitAccountMode(config);
  const useAccount = isAccountSyncReady(config);
  const cleanSyncCode = (config.syncCode || '').trim();

  if (!url || !anonKey) {
    return { ok: false, error: 'Thiếu hoặc sai định dạng HTTPS Supabase URL / Anon Key.' };
  }
  if (explicitAccount && !useAccount) {
    return {
      ok: false,
      sessionExpired: true,
      error: 'Phiên đăng nhập tài khoản đã hết hạn. Vui lòng đăng nhập lại!',
    };
  }
  if (!useAccount && !cleanSyncCode) {
    return { ok: false, error: 'Thiếu thông tin kết nối Supabase (đăng nhập tài khoản hoặc Mã đồng bộ).' };
  }

  const fetchRows = async (bearerToken: string) => {
    const queryUrl = useAccount
      ? `${url}/rest/v1/wordnest_user_sync?user_id=eq.${encodeURIComponent(config.userId!)}&select=payload,updated_at&limit=1`
      : `${url}/rest/v1/wordnest_sync?sync_code=eq.${encodeURIComponent(cleanSyncCode)}&select=payload,updated_at&limit=1`;
    return fetch(queryUrl, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${bearerToken}`,
      },
      signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });
  };

  let refreshedAuth: Partial<CloudSyncConfig> | undefined;
  try {
    let token = useAccount ? config.accessToken! : anonKey;
    let res = await fetchRows(token);

    if (res.status === 401 && useAccount && config.refreshToken) {
      const ref = await refreshSession(url, anonKey, config.refreshToken);
      if (ref.ok && ref.accessToken) {
        token = ref.accessToken;
        refreshedAuth = {
          accessToken: ref.accessToken,
          refreshToken: ref.refreshToken,
        };
        res = await fetchRows(token);
      } else {
        return {
          ok: false,
          sessionExpired: Boolean(ref.invalidGrant),
          error: ref.error || 'Không thể làm mới phiên đăng nhập.',
        };
      }
    }

    if (!res.ok) {
      return {
        ok: false,
        sessionExpired: res.status === 401 && useAccount,
        refreshedAuth,
        error: `Lỗi tải dữ liệu từ Cloud (HTTP ${res.status}).`,
      };
    }

    const rows = (await res.json()) as Array<{ payload: unknown; updated_at: string }>;
    const rawPayload = Array.isArray(rows) && rows.length > 0 ? rows[0]?.payload : null;
    if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
      return {
        ok: false,
        notFound: true,
        error: 'Chưa có bản đồng bộ nào trên Cloud.',
        refreshedAuth,
      };
    }

    return {
      ok: true,
      payload: rawPayload as WordNestBackupV1,
      updatedAt: rows[0].updated_at,
      refreshedAuth,
    };
  } catch (err) {
    return { ok: false, refreshedAuth, error: err instanceof Error ? err.message : 'Lỗi kết nối mạng' };
  }
}

/**
 * Conflict-free Two-Way Sync with optimistic CAS protection (MR-08):
 * Pulls remote snapshot -> merges per-record (with deletion tombstones) ->
 * conditionally PATCHes (`updated_at=eq.<ts>` + `Prefer: return=representation`) or
 * inserts (`POST` + `Prefer: resolution=ignore-duplicates` when `notFound`).
 * On CAS conflict (0 rows returned), re-pulls, re-merges, and retries up to 2 times.
 * Always preserves rotated Supabase refresh tokens even when a follow-up request or merge fails.
 */
export async function syncTwoWayWithSupabase(
  config: CloudSyncConfig,
  localBackup: WordNestBackupV1
): Promise<{
  ok: boolean;
  conflict?: boolean;
  mergedPayload?: WordNestBackupV1;
  syncedAt?: string;
  sessionExpired?: boolean;
  refreshedAuth?: Partial<CloudSyncConfig>;
  error?: string;
}> {
  const MAX_CAS_RETRIES = 2;
  let workingConfig: CloudSyncConfig = config;
  let combinedAuth: Partial<CloudSyncConfig> | undefined;

  const absorbAuth = (patch?: Partial<CloudSyncConfig>) => {
    if (!patch) return;
    combinedAuth = { ...(combinedAuth || {}), ...patch };
    workingConfig = { ...workingConfig, ...patch };
  };

  for (let attempt = 0; attempt <= MAX_CAS_RETRIES; attempt++) {
    const pullRes = await pullFromSupabase(workingConfig);
    absorbAuth(pullRes.refreshedAuth);

    if (!pullRes.ok && !pullRes.notFound) {
      return {
        ok: false,
        sessionExpired: pullRes.sessionExpired,
        refreshedAuth: combinedAuth,
        error: pullRes.error,
      };
    }

    let mergedPayload: WordNestBackupV1;
    try {
      // If remote doesn't exist yet (first-ever sync), push local directly
      mergedPayload =
        pullRes.ok && pullRes.payload
          ? mergeWordNestBackups(localBackup, pullRes.payload)
          : localBackup;
    } catch {
      return {
        ok: false,
        refreshedAuth: combinedAuth,
        error: 'Dữ liệu trên Cloud không đúng định dạng, không thể hợp nhất.',
      };
    }

    const pushOptions: SupabasePushOptions = pullRes.notFound
      ? { insertIfNotExists: true }
      : pullRes.updatedAt
        ? { expectedUpdatedAt: pullRes.updatedAt }
        : {};

    const pushRes = await pushToSupabase(workingConfig, mergedPayload, pushOptions);
    absorbAuth(pushRes.refreshedAuth);

    if (pushRes.conflict) {
      if (attempt < MAX_CAS_RETRIES) {
        continue;
      }
      return {
        ok: false,
        conflict: true,
        refreshedAuth: combinedAuth,
        error:
          pushRes.error ||
          'Dữ liệu trên Cloud đang được thiết bị khác cập nhật liên tục. Vui lòng thử lại sau.',
      };
    }

    if (!pushRes.ok) {
      return {
        ok: false,
        sessionExpired: pushRes.sessionExpired,
        refreshedAuth: combinedAuth,
        error: pushRes.error,
      };
    }

    return {
      ok: true,
      mergedPayload,
      syncedAt: pushRes.syncedAt,
      refreshedAuth: combinedAuth,
    };
  }

  return {
    ok: false,
    conflict: true,
    refreshedAuth: combinedAuth,
    error: 'Không thể hoàn tất đồng bộ Cloud do xung đột phiên bản.',
  };
}
