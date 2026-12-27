import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildGeminiGenerateUrl, buildGeminiStreamUrl, GEMINI_FAST_MODELS } from './ai-models.ts';
import {
  buildD1AuthHeaders,
  decryptSecretAtRest,
  encryptSecretAtRest,
  extractSessionTokenFromCookieHeader,
  getCloudGatewayUrl,
  getRequestBearerToken,
  getStorageMode,
  isCloudGatewayMode,
  isEncryptedSecret,
} from './auth-db.server.ts';
import type { AiQuotaScope } from './shared-entitlements-core.ts';

export const CLOUD_PROXY_KEY_SENTINEL = '__wordnest_cloud_proxy__';

export type AiKeyHealthStatus = 'ok' | 'rate_limited' | 'invalid' | 'error' | 'unknown';

export interface AiKeyRecord {
  id: string;
  label: string;
  apiKey: string;
  enabled: boolean;
  lastStatus: AiKeyHealthStatus;
  lastLatencyMs: number | null;
  lastError: string | null;
  lastCheckedAt: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAiKey {
  id: string;
  label: string;
  maskedKey: string;
  keyFormat: 'AQ' | 'AIza' | 'other';
  enabled: boolean;
  lastStatus: AiKeyHealthStatus;
  lastLatencyMs: number | null;
  lastError: string | null;
  lastCheckedAt: string | null;
  usageCount: number;
  source: 'database' | 'env';
  createdAt: string;
  updatedAt: string;
}

const KEY_CACHE_TTL_MS = 45_000;
let cachedDbKeys: { keys: AiKeyRecord[]; fetchedAt: number } | null = null;
let roundRobinCursor = 0;
const cooldownUntilMs = new Map<string, number>();

// Serialize local AI keys JSON read-modify-write mutations (prevents Promise.all probe overwrites)
let localAiKeysWriteChain: Promise<void> = Promise.resolve();
async function withLocalAiKeysLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const prev = localAiKeysWriteChain;
  let release!: () => void;
  localAiKeysWriteChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function maskApiKey(raw: string): string {
  const k = String(raw || '').trim();
  if (!k) return '••••••••';
  if (k.includes('••••')) return k;
  if (k.length <= 12) return '••••••••';
  return `${k.slice(0, 7)}••••${k.slice(-4)}`;
}

export function detectKeyFormat(raw: string): 'AQ' | 'AIza' | 'other' {
  const k = String(raw || '').trim();
  if (k.startsWith('AQ.')) return 'AQ';
  if (k.startsWith('AIza')) return 'AIza';
  return 'other';
}

export function isValidGeminiKeyFormat(raw: string): boolean {
  const k = String(raw || '').trim();
  return k.length >= 20 && k.length <= 200 && /^[A-Za-z0-9._-]+$/.test(k);
}

export function toPublicAiKey(rec: AiKeyRecord, source: 'database' | 'env' = 'database'): PublicAiKey {
  return {
    id: rec.id,
    label: rec.label,
    maskedKey: maskApiKey(rec.apiKey),
    keyFormat: detectKeyFormat(rec.apiKey),
    enabled: Boolean(rec.enabled),
    lastStatus: rec.lastStatus || 'unknown',
    lastLatencyMs: rec.lastLatencyMs ?? null,
    lastError: rec.lastError ?? null,
    lastCheckedAt: rec.lastCheckedAt ?? null,
    usageCount: Number(rec.usageCount) || 0,
    source,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

function getLocalAiKeysPath(): string {
  const baseDir = process.env.WORDNEST_DATA_DIR || path.join(process.cwd(), 'data');
  return path.join(baseDir, 'wordnest-ai-keys.json');
}

function decryptAiKeyRecord(rec: AiKeyRecord): AiKeyRecord {
  if (!rec || !rec.apiKey || !isEncryptedSecret(rec.apiKey)) return rec;
  return {
    ...rec,
    apiKey: decryptSecretAtRest(rec.apiKey),
  };
}

function readLocalAiKeys(): AiKeyRecord[] {
  const p = getLocalAiKeysPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ p)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf8')) as unknown;
    return Array.isArray(parsed) ? (parsed as AiKeyRecord[]).map(decryptAiKeyRecord) : [];
  } catch {
    return [];
  }
}

function writeLocalAiKeys(keys: AiKeyRecord[]): void {
  const p = getLocalAiKeysPath();
  fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 });
  const encryptedKeys = keys.map((k) =>
    k.apiKey && !k.apiKey.includes('••••')
      ? { ...k, apiKey: encryptSecretAtRest(k.apiKey) }
      : k
  );
  const tmp = `${p}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(encryptedKeys, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, p);
  try {
    fs.chmodSync(p, 0o600);
  } catch {
    // Ignore on platforms without POSIX chmod
  }
}

function readEnvFallbackKeys(): AiKeyRecord[] {
  const rawList = [
    ...(process.env.GEMINI_API_KEYS || '').split(/[\n,;]+/),
    process.env.GEMINI_API_KEY || '',
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(rawList));
  const now = new Date().toISOString();
  return unique.map((apiKey, idx) => ({
    id: `env_key_${idx + 1}`,
    label: `Env Gemini Key #${idx + 1}`,
    apiKey,
    enabled: true,
    lastStatus: 'unknown' as const,
    lastLatencyMs: null,
    lastError: null,
    lastCheckedAt: null,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  }));
}

async function callD1KeysApi<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
  const authCfg = buildD1AuthHeaders();
  if (!authCfg) throw new Error('Cloudflare D1 Worker chưa được cấu hình.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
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
      throw new Error(typeof body.error === 'string' ? body.error : `D1 Worker HTTP ${res.status}`);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export function invalidateAiKeyCache(): void {
  cachedDbKeys = null;
}

export async function listRawAiKeys(forceRefresh = false): Promise<{
  keys: AiKeyRecord[];
  source: 'database' | 'env';
}> {
  if (!forceRefresh && cachedDbKeys && Date.now() - cachedDbKeys.fetchedAt < KEY_CACHE_TTL_MS) {
    if (cachedDbKeys.keys.length > 0) {
      return { keys: cachedDbKeys.keys, source: 'database' };
    }
  }

  let dbKeys: AiKeyRecord[] = [];
  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1KeysApi<{ keys: AiKeyRecord[] }>('/api/ai-keys', { method: 'GET' });
      dbKeys = Array.isArray(res.keys) ? res.keys.map(decryptAiKeyRecord) : [];
    } catch {
      dbKeys = [];
    }
  } else {
    dbKeys = await withLocalAiKeysLock(() => {
      const existing = readLocalAiKeys();
      // Auto-seed local AI keys from env on first boot if local store is empty
      if (existing.length === 0) {
        const envKeys = readEnvFallbackKeys();
        if (envKeys.length > 0) {
          const seeded = envKeys.map((k, i) => ({
            ...k,
            id: `key_pro_${i + 1}`,
            label: `Gemini Pro #${i + 1}`,
          }));
          writeLocalAiKeys(seeded);
          return seeded;
        }
      }
      return existing;
    });
  }

  cachedDbKeys = { keys: dbKeys, fetchedAt: Date.now() };
  if (dbKeys.length > 0) {
    return { keys: dbKeys, source: 'database' };
  }
  return { keys: readEnvFallbackKeys(), source: 'env' };
}

export async function addAiKey(params: {
  label: string;
  apiKey: string;
  actor: string;
}): Promise<AiKeyRecord> {
  const apiKey = String(params.apiKey || '').trim();
  if (!isValidGeminiKeyFormat(apiKey)) {
    throw new Error('Định dạng Gemini API Key không hợp lệ (phải dài >= 20 ký tự, không chứa khoảng trắng).');
  }
  const label = String(params.label || '').trim().slice(0, 60) || 'Gemini Pro Key';
  const now = new Date().toISOString();
  const record: AiKeyRecord = {
    id: `key_${crypto.randomBytes(5).toString('hex')}`,
    label,
    apiKey,
    enabled: true,
    lastStatus: 'unknown',
    lastLatencyMs: null,
    lastError: null,
    lastCheckedAt: null,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const encryptedRecord: AiKeyRecord = {
      ...record,
      apiKey: encryptSecretAtRest(record.apiKey),
    };
    await callD1KeysApi('/api/ai-keys', { method: 'POST', body: JSON.stringify(encryptedRecord) });
    await callD1KeysApi('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor: params.actor,
        action: 'add_ai_key',
        target: label,
        detail: `Thêm Gemini API Key dùng chung (${maskApiKey(apiKey)}).`,
        createdAt: now,
      }),
    }).catch(() => {});
  } else {
    await withLocalAiKeysLock(() => {
      const keys = readLocalAiKeys();
      keys.push(record);
      writeLocalAiKeys(keys);
    });
  }
  invalidateAiKeyCache();
  return record;
}

export async function updateAiKey(params: {
  id: string;
  label?: string;
  enabled?: boolean;
  lastStatus?: AiKeyHealthStatus;
  lastLatencyMs?: number | null;
  lastError?: string | null;
  lastCheckedAt?: string | null;
  incrementUsage?: boolean;
}): Promise<AiKeyRecord | null> {
  const now = new Date().toISOString();
  const patch = {
    ...(params.label !== undefined ? { label: params.label.trim().slice(0, 60) } : {}),
    ...(params.enabled !== undefined ? { enabled: params.enabled } : {}),
    ...(params.lastStatus !== undefined ? { lastStatus: params.lastStatus } : {}),
    ...(params.lastLatencyMs !== undefined ? { lastLatencyMs: params.lastLatencyMs } : {}),
    ...(params.lastError !== undefined ? { lastError: params.lastError } : {}),
    ...(params.lastCheckedAt !== undefined ? { lastCheckedAt: params.lastCheckedAt } : {}),
    ...(params.incrementUsage ? { incrementUsage: true } : {}),
    updatedAt: now,
  };

  if (getStorageMode() === 'cloudflare_d1') {
    const res = await callD1KeysApi<{ key: AiKeyRecord | null }>(
      `/api/ai-keys/${encodeURIComponent(params.id)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
    invalidateAiKeyCache();
    return res.key ? decryptAiKeyRecord(res.key) : null;
  }

  const updated = await withLocalAiKeysLock(() => {
    const keys = readLocalAiKeys();
    const idx = keys.findIndex((k) => k.id === params.id);
    if (idx < 0) return null;
    const cur = keys[idx];
    keys[idx] = {
      ...cur,
      label: patch.label ?? cur.label,
      enabled: patch.enabled ?? cur.enabled,
      lastStatus: patch.lastStatus ?? cur.lastStatus,
      lastLatencyMs: patch.lastLatencyMs !== undefined ? patch.lastLatencyMs : cur.lastLatencyMs,
      lastError: patch.lastError !== undefined ? patch.lastError : cur.lastError,
      lastCheckedAt: patch.lastCheckedAt !== undefined ? patch.lastCheckedAt : cur.lastCheckedAt,
      usageCount: params.incrementUsage ? (cur.usageCount || 0) + 1 : cur.usageCount,
      updatedAt: now,
    };
    writeLocalAiKeys(keys);
    return keys[idx];
  });
  invalidateAiKeyCache();
  return updated;
}

export async function deleteAiKey(id: string, actor: string): Promise<void> {
  if (getStorageMode() === 'cloudflare_d1') {
    await callD1KeysApi(`/api/ai-keys/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await callD1KeysApi('/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        id: `log_${crypto.randomBytes(6).toString('hex')}`,
        actor,
        action: 'delete_ai_key',
        target: id,
        detail: `Xóa Gemini API Key (${id}) khỏi kho dùng chung.`,
        createdAt: new Date().toISOString(),
      }),
    }).catch(() => {});
  } else {
    await withLocalAiKeysLock(() => {
      const keys = readLocalAiKeys().filter((k) => k.id !== id);
      writeLocalAiKeys(keys);
    });
  }
  invalidateAiKeyCache();
}

export async function probeSingleGeminiKey(rec: AiKeyRecord): Promise<AiKeyRecord> {
  const t0 = Date.now();
  let status: AiKeyHealthStatus = 'error';
  let errorMsg: string | null = null;
  const probeModels = GEMINI_FAST_MODELS.slice(0, 3);
  try {
    let lastStatus = 500;
    let lastErrMsg: string | null = null;
    for (const model of probeModels) {
      const res = await fetch(buildGeminiGenerateUrl(model), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': rec.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      lastStatus = res.status;
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      lastErrMsg = body?.error?.message || null;
      if (res.ok) {
        status = 'ok';
        errorMsg = null;
        cooldownUntilMs.delete(rec.id);
        break;
      }
      if (res.status === 401 || res.status === 403) {
        status = 'invalid';
        errorMsg = lastErrMsg || `HTTP ${res.status} — Key không hợp lệ hoặc đã bị thu hồi`;
        cooldownUntilMs.set(rec.id, Date.now() + 600_000);
        break;
      }
      if (res.status === 429) {
        status = 'rate_limited';
        errorMsg = lastErrMsg || 'HTTP 429 — Hết hạn mức tạm thời';
        cooldownUntilMs.set(rec.id, Date.now() + 60_000);
        break;
      }
      // Retry next model only on 503/500 transient overload
      status = 'error';
      errorMsg = lastErrMsg || `HTTP ${lastStatus}`;
    }
  } catch (err) {
    status = 'error';
    errorMsg = err instanceof Error ? err.message : 'Lỗi kết nối Gemini API';
  }
  const latencyMs = Date.now() - t0;
  const checkedAt = new Date().toISOString();

  if (!rec.id.startsWith('env_key_')) {
    const updated = await updateAiKey({
      id: rec.id,
      lastStatus: status,
      lastLatencyMs: latencyMs,
      lastError: errorMsg,
      lastCheckedAt: checkedAt,
    }).catch(() => null);
    if (updated) return updated;
  }
  return {
    ...rec,
    lastStatus: status,
    lastLatencyMs: latencyMs,
    lastError: errorMsg,
    lastCheckedAt: checkedAt,
  };
}

/**
 * Pick the next healthy enabled Gemini API key using round-robin load balancing.
 * Automatically skips keys in cooldown after 429/401/403 errors.
 */
export async function pickSharedGeminiKey(): Promise<{ id: string; apiKey: string; label: string } | null> {
  const { keys } = await listRawAiKeys(false);
  const enabled = keys.filter((k) => k.enabled && k.apiKey && !k.apiKey.includes('••••'));
  if (enabled.length === 0) return null;

  const now = Date.now();
  const ready = enabled.filter((k) => {
    const until = cooldownUntilMs.get(k.id) || 0;
    return until <= now && k.lastStatus !== 'invalid';
  });
  const pool = ready.length > 0 ? ready : enabled;
  const chosen = pool[roundRobinCursor % pool.length];
  roundRobinCursor = (roundRobinCursor + 1) % 1_000_000;
  return { id: chosen.id, apiKey: chosen.apiKey, label: chosen.label };
}

export async function getSharedGeminiKeySummary(): Promise<{
  total: number;
  enabled: number;
  healthy: number;
  source: 'database' | 'env';
  keys: PublicAiKey[];
}> {
  const { keys, source } = await listRawAiKeys(false);
  const publicKeys = keys.map((k) => toPublicAiKey(k, source));
  return {
    total: publicKeys.length,
    enabled: publicKeys.filter((k) => k.enabled).length,
    healthy: publicKeys.filter((k) => k.enabled && (k.lastStatus === 'ok' || k.lastStatus === 'unknown')).length,
    source,
    keys: publicKeys,
  };
}

/**
 * Resolve the shared rotating Gemini Pro key from Cloudflare D1 / Local DB pool
 * (falls back to optional x-gemini-key header or GEMINI_API_KEY env var).
 */
export function markGeminiKeyCooldown(keyId: string | undefined, httpStatus: number): void {
  if (!keyId) return;
  if (httpStatus === 429) {
    cooldownUntilMs.set(keyId, Date.now() + 60_000);
  } else if (httpStatus === 401 || httpStatus === 403) {
    cooldownUntilMs.set(keyId, Date.now() + 600_000);
  }
}

export async function resolveSharedGeminiApiKey(
  headers: Headers
): Promise<{
  apiKey: string;
  keyId?: string;
  fromClientHeader: boolean;
  invalidHeaderKey: boolean;
  viaCloudProxy?: boolean;
  cloudBearerToken?: string;
}> {
  // Always validate explicit client BYOK header first so invalid keys are rejected cleanly
  // (instead of silently burning the shared server pool) and valid personal keys are honored.
  const userKey = (headers.get('x-gemini-key') || '').trim();
  if (userKey) {
    if (isValidGeminiKeyFormat(userKey)) {
      return { apiKey: userKey, fromClientHeader: true, invalidHeaderKey: false };
    }
    return { apiKey: '', fromClientHeader: true, invalidHeaderKey: true };
  }
  // In Zero-Secret Cloud Gateway mode, proxy Gemini calls through Cloudflare Worker using user's Bearer session
  // so raw Gemini API keys never leave Cloudflare or touch learner machines.
  if (isCloudGatewayMode()) {
    const token = getRequestBearerToken() || extractSessionTokenFromCookieHeader(headers.get('cookie'));
    if (getCloudGatewayUrl() && token) {
      return {
        apiKey: CLOUD_PROXY_KEY_SENTINEL,
        fromClientHeader: false,
        invalidHeaderKey: false,
        viaCloudProxy: true,
        cloudBearerToken: token,
      };
    }
    const envKey = (process.env.GEMINI_API_KEY || '').trim();
    if (envKey) {
      return { apiKey: envKey, fromClientHeader: false, invalidHeaderKey: false };
    }
    return { apiKey: '', fromClientHeader: false, invalidHeaderKey: false };
  }
  const picked = await pickSharedGeminiKey();
  if (picked) {
    return { apiKey: picked.apiKey, keyId: picked.id, fromClientHeader: false, invalidHeaderKey: false };
  }
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  if (envKey) {
    return { apiKey: envKey, fromClientHeader: false, invalidHeaderKey: false };
  }
  return { apiKey: '', fromClientHeader: false, invalidHeaderKey: false };
}

/**
 * Unified Gemini HTTP caller supporting both direct API keys and Zero-Secret Cloud Gateway streaming proxy.
 */
export async function fetchGeminiApi(params: {
  model: string;
  body: Record<string, unknown>;
  apiKey: string;
  stream?: boolean;
  signal?: AbortSignal;
  bearerToken?: string;
  quotaScope?: AiQuotaScope;
  turnId?: string;
}): Promise<Response> {
  if (params.apiKey === CLOUD_PROXY_KEY_SENTINEL) {
    const cloudUrl = getCloudGatewayUrl();
    const token = params.bearerToken || getRequestBearerToken();
    if (!cloudUrl || !token) {
      return new Response(
        JSON.stringify({ error: { message: 'Thiếu phiên đăng nhập WordNest Cloud để gọi AI.' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const cleanTurnId =
      typeof params.turnId === 'string' && params.turnId.trim()
        ? params.turnId.trim().slice(0, 80)
        : undefined;
    return fetch(`${cloudUrl}/public/ai/gemini`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        model: params.model,
        stream: Boolean(params.stream),
        payload: params.body,
        ...(params.quotaScope ? { quotaScope: params.quotaScope } : {}),
        ...(cleanTurnId ? { turnId: cleanTurnId } : {}),
      }),
      signal: params.signal,
    });
  }

  return fetch(params.stream ? buildGeminiStreamUrl(params.model) : buildGeminiGenerateUrl(params.model), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey,
    },
    body: JSON.stringify(params.body),
    signal: params.signal,
  });
}
