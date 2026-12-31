import crypto from 'node:crypto';
import {
  formatRequiredScopesVi,
  hasAdminScope,
  sanitizeAdminScopes,
  type AdminScope,
} from '../../../src/lib/admin-rbac.ts';
import {
  computePasswordVersionAsync,
  constantTimeEqualStrings,
  decryptSecretAtRestWeb,
  isPbkdf2PasswordHash,
  isValidUserRole,
  MAX_ACTIVE_DEVICES_PER_USER,
  normalizePlanTier,
  normalizeRecoveryCode,
  signScopedTokenAsync,
  toPublicAuthUser,
  verifyPasswordPbkdf2,
  verifyRecoveryCodePbkdf2,
  verifyScopedTokenAsync,
  verifyTotpCodeAsync,
} from '../../../src/lib/shared-auth-core.ts';
import { computeNextExpirationIsoCore } from '../../../src/lib/shared-payos-core.ts';
import {
  getQuotaPeriodKeysCore,
  MAX_AOEDE_CLAUSES_PER_TURN,
  resolveEffectivePlanTierCore,
} from '../../../src/lib/shared-entitlements-core.ts';
import {
  ensureAiKeysTable,
  ensureCommercialTables,
  ensureSecurityStateTables,
  ensureUsers2faColumns,
} from './schema.ts';
import {
  GEMINI_PROXY_MAX_PER_MIN_ADMIN,
  GEMINI_PROXY_MAX_PER_MIN_LEARNER,
  GEMINI_PROXY_RATE_WINDOW_MS,
  LOGIN_WINDOW_MS,
  MAX_PROGRESS_BYTES,
  MAX_RATE_KEYS,
  type AdminAuthResult,
  type AiKeyRow,
  type BearerAuthResult,
  type D1Database,
  type DeviceRow,
  type Env,
  type PlanTier,
  type SessionPayload,
  type TwoFactorChallengePayload,
  type UserRow,
} from './types.ts';

// In-memory isolate fast-path caches (backed by D1 tables for cross-isolate persistence)
export const loginAttempts = new Map<string, { count: number; resetAt: number }>();
export const aiProxyRateLimits = new Map<string, { count: number; resetAt: number }>();
export const lastUsedTotpStep = new Map<string, number>();
export const aiKeyCooldownUntil = new Map<string, number>();

let cachedAiKeys: { keys: AiKeyRow[]; fetchedAt: number } | null = null;
let aiKeyRoundRobinCursor = 0;

export function invalidateAiKeysCache(): void {
  cachedAiKeys = null;
}

export function getNextAiKeyStartIdx(poolLength: number): number {
  if (poolLength <= 0) return 0;
  const startIdx = aiKeyRoundRobinCursor % poolLength;
  aiKeyRoundRobinCursor = (aiKeyRoundRobinCursor + 1) % 1_000_000;
  return startIdx;
}

export function resetInMemorySecurityCaches(): void {
  loginAttempts.clear();
  aiProxyRateLimits.clear();
  lastUsedTotpStep.clear();
  aiKeyCooldownUntil.clear();
  cachedAiKeys = null;
  aiKeyRoundRobinCursor = 0;
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      ...extraHeaders,
    },
  });
}

export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    },
  });
}

/**
 * Informational-only PayOS return / cancel landing page (MR-34 / D5 & C3).
 * Strictly read-only: ZERO DB mutations and ZERO entitlement fulfillment.
 * NOTE: `workers.dev` PayOS returnUrl/cancelUrl compatibility is UNVERIFIED / NEEDS VALIDATION.
 */
export function renderPayosReturnHtmlResponse(
  mode: 'return' | 'cancel',
  searchParams: URLSearchParams
): Response {
  const sanitizeParam = (name: string): string | null => {
    const val = searchParams.get(name);
    if (val === null) return null;
    const trimmed = val.trim().slice(0, 64);
    return trimmed ? escapeHtml(trimmed) : null;
  };

  const orderCode = sanitizeParam('orderCode');
  const status = sanitizeParam('status');
  const cancel = sanitizeParam('cancel');
  const code = sanitizeParam('code');

  const isCancel = mode === 'cancel' || cancel === 'true' || status === 'CANCELLED';
  const title = isCancel
    ? 'Đã hủy giao dịch thanh toán — WordNest'
    : 'Đã quay lại từ cổng thanh toán PayOS — WordNest';
  const heading = isCancel
    ? 'Giao dịch thanh toán đã được hủy'
    : 'Đã ghi nhận quay lại từ PayOS';
  const badgeText = isCancel ? 'ĐÃ HỦY' : 'CHỜ XÁC NHẬN TỰ ĐỘNG';
  const badgeColor = isCancel ? '#991b1b' : '#1e40af';
  const badgeBg = isCancel ? '#fee2e2' : '#dbeafe';
  const message = isCancel
    ? 'Bạn đã hủy bước thanh toán trên PayOS. Không có gói học nào bị thay đổi — bạn có thể quay lại ứng dụng WordNest bất cứ lúc nào.'
    : 'Trang này chỉ hiển thị thông tin tham khảo và không tự động kích hoạt gói học. Vui lòng quay lại ứng dụng WordNest — hệ thống sẽ tự xác nhận giao dịch qua PayOS trong vài giây.';

  const rows: Array<[string, string]> = [];
  if (orderCode) rows.push(['Mã đơn hàng (orderCode)', orderCode]);
  if (status) rows.push(['Trạng thái (status)', status]);
  if (cancel) rows.push(['Cờ hủy (cancel)', cancel]);
  if (code) rows.push(['Mã phản hồi (code)', code]);

  const detailsHtml =
    rows.length > 0
      ? `<dl class="meta">${rows
          .map(([label, val]) => `<div class="row"><dt>${escapeHtml(label)}</dt><dd>${val}</dd></div>`)
          .join('')}</dl>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f8fafc; color: #0f172a; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
    .card { width: 100%; max-width: 480px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06); }
    .badge { display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; padding: 4px 10px; border-radius: 999px; color: ${badgeColor}; background: ${badgeBg}; margin-bottom: 14px; }
    h1 { margin: 0 0 12px; font-size: 20px; line-height: 1.35; }
    p { margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155; }
    .meta { margin: 0 0 16px; padding: 12px 14px; background: #f1f5f9; border-radius: 10px; font-size: 13px; }
    .row { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; }
    dt { color: #475569; font-weight: 600; }
    dd { margin: 0; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
    .hint { font-size: 12px; color: #64748b; margin-bottom: 0; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">${escapeHtml(badgeText)}</span>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
    ${detailsHtml}
    <p class="hint">Bạn có thể đóng tab trình duyệt này và quay lại ứng dụng WordNest.</p>
  </main>
</body>
</html>`;

  return htmlResponse(html, 200);
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  return constantTimeEqualStrings(a, b);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || typeof password !== 'string') return false;
  if (isPbkdf2PasswordHash(storedHash)) {
    return verifyPasswordPbkdf2(password, storedHash);
  }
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

export function getSessionSigningSecret(env: Env): string {
  const custom = (env.SESSION_SECRET || '').trim();
  if (custom.length >= 16) return custom;
  return crypto.createHash('sha256').update(`wn-session::${env.WORKER_SECRET}`).digest('hex');
}

export async function signScopedPayload(payload: object, env: Env): Promise<string> {
  return signScopedTokenAsync(payload, getSessionSigningSecret(env), { versioned: false });
}

export async function verifyScopedPayload<T extends { exp?: number }>(
  token: string | undefined | null,
  env: Env
): Promise<T | null> {
  return verifyScopedTokenAsync<T>(token, getSessionSigningSecret(env));
}

export async function createSessionToken(
  user: UserRow,
  ttlSeconds: number,
  env: Env,
  deviceId?: string | null
): Promise<string> {
  const cleanDid = deviceId ? String(deviceId).trim().slice(0, 64) : undefined;
  const payload: SessionPayload = {
    uid: user.id,
    u: user.username,
    role: user.role,
    pv: await computePasswordVersionAsync(user.passwordHash),
    ...(cleanDid ? { did: cleanDid } : {}),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signScopedPayload(payload, env);
}

export async function createTwoFactorChallengeToken(
  user: UserRow,
  rememberMe: boolean,
  env: Env
): Promise<string> {
  const payload: TwoFactorChallengePayload = {
    kind: '2fa_login',
    uid: user.id,
    u: user.username,
    role: 'admin',
    pv: await computePasswordVersionAsync(user.passwordHash),
    rememberMe: Boolean(rememberMe),
    exp: Math.floor(Date.now() / 1000) + 300,
  };
  return signScopedPayload(payload, env);
}

// ═══ TOTP 2FA (HYBRID D1-PERSISTED + RAM REPLAY PROTECTION) & RECOVERY CODES ═══

const TOTP_REPLAY_TTL_MS = 5 * 60 * 1000;

export async function consumeTotpStepD1(
  db: D1Database | undefined,
  userId: string,
  matchedStep: number
): Promise<{ ok: boolean; replayed?: boolean }> {
  const prevRamStep = lastUsedTotpStep.get(userId);
  if (prevRamStep !== undefined && matchedStep <= prevRamStep) {
    return { ok: false, replayed: true };
  }

  if (db) {
    try {
      await ensureSecurityStateTables(db);
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + TOTP_REPLAY_TTL_MS).toISOString();

      // Block reuse of the same step or any older step persisted in D1 across isolates
      const latestUsed = await db
        .prepare(
          'SELECT MAX(step) AS max_step FROM used_totp_codes WHERE user_id = ? AND expires_at > ?'
        )
        .bind(userId, nowIso)
        .first<{ max_step?: number | null }>();
      if (
        latestUsed &&
        latestUsed.max_step !== null &&
        latestUsed.max_step !== undefined &&
        matchedStep <= Number(latestUsed.max_step)
      ) {
        lastUsedTotpStep.set(userId, Number(latestUsed.max_step));
        return { ok: false, replayed: true };
      }

      const insertRes = await db
        .prepare(
          `INSERT OR IGNORE INTO used_totp_codes (user_id, step, expires_at, created_at)
           VALUES (?, ?, ?, ?)`
        )
        .bind(userId, matchedStep, expiresAt, nowIso)
        .run();
      if (typeof insertRes.meta?.changes === 'number' && insertRes.meta.changes === 0) {
        lastUsedTotpStep.set(userId, matchedStep);
        return { ok: false, replayed: true };
      }
    } catch {
      // Fallback to in-memory replay map if ephemeral/mock DB cannot persist table
    }
  }

  lastUsedTotpStep.delete(userId);
  lastUsedTotpStep.set(userId, matchedStep);
  if (lastUsedTotpStep.size > 1000) {
    const oldest = lastUsedTotpStep.keys().next().value;
    if (oldest !== undefined) lastUsedTotpStep.delete(oldest);
  }
  return { ok: true };
}

export async function clearTotpReplayD1(db: D1Database | undefined, userId: string): Promise<void> {
  lastUsedTotpStep.delete(userId);
  if (!db) return;
  try {
    await ensureSecurityStateTables(db);
    await db.prepare('DELETE FROM used_totp_codes WHERE user_id = ?').bind(userId).run();
  } catch {
    // Non-fatal cleanup
  }
}

export async function verifyTotpCode(
  secret: string,
  rawInput: string,
  userId: string,
  db?: D1Database
): Promise<{ valid: boolean; replayed?: boolean }> {
  const check = await verifyTotpCodeAsync(secret, rawInput, {
    consumeStep: false,
  });
  if (!check.valid || check.matchedStep === undefined) {
    return { valid: false };
  }
  const consumed = await consumeTotpStepD1(db, userId, check.matchedStep);
  if (!consumed.ok) {
    return { valid: false, replayed: Boolean(consumed.replayed) };
  }
  return { valid: true };
}

async function verifyRecoveryCodeHash(inputCode: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('rec_pbkdf2$')) {
    return verifyRecoveryCodePbkdf2(inputCode, storedHash);
  }
  const norm = normalizeRecoveryCode(inputCode);
  if (norm.length < 6 || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'rec') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actualBuf = crypto.scryptSync(norm, salt, 32);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export async function verifyAndConsumeRecoveryCode(
  inputCode: string,
  storedHashes: string[]
): Promise<{ valid: boolean; remainingHashes: string[] }> {
  if (!Array.isArray(storedHashes) || storedHashes.length === 0) {
    return { valid: false, remainingHashes: storedHashes || [] };
  }
  let matchedIdx = -1;
  for (let i = 0; i < storedHashes.length; i++) {
    if ((await verifyRecoveryCodeHash(inputCode, storedHashes[i])) && matchedIdx === -1) {
      matchedIdx = i;
    }
  }
  if (matchedIdx === -1) return { valid: false, remainingHashes: storedHashes };
  return {
    valid: true,
    remainingHashes: storedHashes.filter((_, idx) => idx !== matchedIdx),
  };
}

// ═══ RATE LIMITING (HYBRID D1-PERSISTED + RAM FAST-PATH) ═══

export function getClientIp(request: Request): string {
  const cfIp = (request.headers.get('CF-Connecting-IP') || '').trim();
  return cfIp || 'unknown-client';
}

export function checkRateLimit(
  key: string,
  maxFailures: number
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) return { allowed: true };
  if (entry.count >= maxFailures) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true };
}

export function recordRateFailure(key: string, windowMs: number = LOGIN_WINDOW_MS): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
    loginAttempts.delete(key);
    loginAttempts.set(key, entry);
  }
  if (loginAttempts.size > MAX_RATE_KEYS) {
    for (const [k, v] of loginAttempts) {
      if (v.resetAt <= now) loginAttempts.delete(k);
    }
    while (loginAttempts.size > MAX_RATE_KEYS) {
      const oldest = loginAttempts.keys().next().value;
      if (oldest === undefined) break;
      loginAttempts.delete(oldest);
    }
  }
}

export async function checkRateLimitPersistent(
  db: D1Database,
  key: string,
  maxFailures: number
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  const ram = checkRateLimit(key, maxFailures);
  if (!ram.allowed) return ram;

  try {
    await ensureSecurityStateTables(db);
    const now = Date.now();
    const row = await db
      .prepare('SELECT count, reset_at FROM rate_limit_counters WHERE rate_key = ?')
      .bind(key)
      .first<{ count?: number; reset_at?: number }>();
    if (!row) return { allowed: true };
    const resetAt = Number(row.reset_at || 0);
    const count = Number(row.count || 0);
    if (resetAt <= now) return { allowed: true };
    if (count >= maxFailures) {
      loginAttempts.set(key, { count, resetAt });
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }
    return { allowed: true };
  } catch {
    return ram;
  }
}

export async function recordRateFailurePersistent(
  db: D1Database,
  key: string,
  windowMs: number = LOGIN_WINDOW_MS
): Promise<void> {
  recordRateFailure(key, windowMs);
  try {
    await ensureSecurityStateTables(db);
    const now = Date.now();
    const nextResetAt = now + windowMs;
    const nowIso = new Date(now).toISOString();
    await db
      .prepare(
        `INSERT INTO rate_limit_counters (rate_key, count, reset_at, updated_at)
         VALUES (?, 1, ?, ?)
         ON CONFLICT(rate_key) DO UPDATE SET
           count = CASE WHEN rate_limit_counters.reset_at <= ? THEN 1 ELSE rate_limit_counters.count + 1 END,
           reset_at = CASE WHEN rate_limit_counters.reset_at <= ? THEN excluded.reset_at ELSE rate_limit_counters.reset_at END,
           updated_at = excluded.updated_at`
      )
      .bind(key, nextResetAt, nowIso, now, now)
      .run();
  } catch {
    // Non-fatal fallback to RAM counter
  }
}

export async function clearRateLimitPersistent(db: D1Database, key: string): Promise<void> {
  loginAttempts.delete(key);
  try {
    await ensureSecurityStateTables(db);
    await db.prepare('DELETE FROM rate_limit_counters WHERE rate_key = ?').bind(key).run();
  } catch {
    // Non-fatal cleanup
  }
}

export function checkAiProxyUserRateLimit(
  userId: string,
  isAdmin: boolean,
  nowMs = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  if (aiProxyRateLimits.size > MAX_RATE_KEYS) {
    for (const [k, v] of aiProxyRateLimits.entries()) {
      if (v.resetAt <= nowMs) aiProxyRateLimits.delete(k);
    }
    if (aiProxyRateLimits.size > MAX_RATE_KEYS) {
      aiProxyRateLimits.clear();
    }
  }
  const maxPerMin = isAdmin ? GEMINI_PROXY_MAX_PER_MIN_ADMIN : GEMINI_PROXY_MAX_PER_MIN_LEARNER;
  const entry = aiProxyRateLimits.get(userId);
  if (!entry || entry.resetAt <= nowMs) {
    aiProxyRateLimits.set(userId, { count: 1, resetAt: nowMs + GEMINI_PROXY_RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxPerMin) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

// ═══ PLAN, DEVICE & QUOTA HELPERS ═══

export function computeNextExpirationIsoWorker(
  currentPlanTier: PlanTier | undefined,
  currentExpiresAt: string | null | undefined,
  nextPlanTier: Exclude<PlanTier, 'free'>,
  durationDays: number,
  nowMs: number = Date.now()
): string {
  return computeNextExpirationIsoCore(
    currentPlanTier,
    currentExpiresAt,
    nextPlanTier,
    durationDays,
    nowMs
  );
}

export function mapDeviceRow(r: Record<string, unknown>): DeviceRow {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    deviceLabel: String(r.device_label),
    browser: String(r.browser),
    os: String(r.os),
    lastActiveAt: String(r.last_active_at),
    createdAt: String(r.created_at),
  };
}

export const ADMIN_SESSION_MAX_TTL_SEC = 60 * 60 * 24; // 24 hours (SEC-01)
export const ADMIN_MAX_ACTIVE_DEVICES = 10; // Generous cap for tracked Admin sessions (SEC-01)

/**
 * Prevent revoked-device session resurrection (VAL-SEC-02 parity for Cloud Gateway):
 * If `rawDeviceId` already exists in `user_devices` for this user with `revoked_at IS NOT NULL`,
 * mint a brand-new device ID so previously revoked JWTs bound to the old `did` can NEVER be revived.
 */
export async function resolveFreshOrActiveDeviceIdD1(
  db: D1Database,
  userId: string,
  rawDeviceId: string
): Promise<string> {
  const clean = rawDeviceId.trim().slice(0, 64);
  if (clean) {
    const existing = await db
      .prepare('SELECT revoked_at FROM user_devices WHERE user_id = ? AND id = ?')
      .bind(userId, clean)
      .first<{ revoked_at?: string | null }>();
    if (!existing || existing.revoked_at == null) {
      return clean;
    }
  }
  return `dev_${crypto.randomBytes(8).toString('hex')}`;
}

export async function upsertUserDeviceD1(
  db: D1Database,
  params: {
    userId: string;
    deviceId: string;
    deviceLabel: string;
    browser: string;
    os: string;
    sessionVersion?: string | null;
    maxDevices: number;
    createdAt?: string;
  }
): Promise<{
  devices: DeviceRow[];
  evictedDevice?: DeviceRow;
}> {
  const maxDevices = Math.max(1, Math.min(ADMIN_MAX_ACTIVE_DEVICES, Math.round(params.maxDevices || MAX_ACTIVE_DEVICES_PER_USER)));
  const maxRow = await db
    .prepare('SELECT MAX(last_active_at) AS max_ts FROM user_devices WHERE user_id = ? AND revoked_at IS NULL')
    .bind(params.userId)
    .first<{ max_ts?: string | null }>();
  let nowMs = Date.now();
  if (maxRow?.max_ts) {
    const prevMs = Date.parse(String(maxRow.max_ts));
    if (Number.isFinite(prevMs) && prevMs >= nowMs) {
      nowMs = prevMs + 1;
    }
  }
  const now = new Date(nowMs).toISOString();

  await db
    .prepare(
      `INSERT INTO user_devices (id, user_id, device_label, browser, os, session_version, last_active_at, revoked_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
       ON CONFLICT(user_id, id) DO UPDATE SET
         device_label = excluded.device_label,
         browser = excluded.browser,
         os = excluded.os,
         session_version = excluded.session_version,
         last_active_at = excluded.last_active_at,
         revoked_at = NULL`
    )
    .bind(
      params.deviceId,
      params.userId,
      params.deviceLabel || 'Trình duyệt Web',
      params.browser || 'Trình duyệt Web',
      params.os || 'Máy tính',
      params.sessionVersion || null,
      now,
      params.createdAt || now
    )
    .run();

  const { results } = await db
    .prepare(
      'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
    )
    .bind(params.userId)
    .all();

  let evictedDevice: DeviceRow | undefined;
  if (results.length > maxDevices) {
    const toEvict = results.slice(maxDevices);
    for (const ev of toEvict) {
      await db
        .prepare('UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ?')
        .bind(now, ev.id, params.userId)
        .run();
    }
    evictedDevice = mapDeviceRow(toEvict[0]);
  }

  return {
    devices: results.slice(0, maxDevices).map(mapDeviceRow),
    evictedDevice,
  };
}

export function resolveEffectivePlanTierWorker(user: UserRow, nowMs = Date.now()): PlanTier | 'admin' {
  return resolveEffectivePlanTierCore(user, nowMs);
}

export function getWorkerQuotaPeriodKeys(now: Date = new Date()): { dayKey: string; monthKey: string } {
  return getQuotaPeriodKeysCore(now);
}

export async function consumeQuotaAtomicD1(
  db: D1Database,
  params: {
    userId: string;
    periodKey: string;
    metric: string;
    delta: number;
    maxLimit: number;
  }
): Promise<{ consumed: boolean; usedCount: number }> {
  const delta = Math.max(1, Math.round(params.delta));
  const maxLimit = Math.max(0, Math.floor(params.maxLimit));
  if (maxLimit < delta) {
    const existing = await db
      .prepare('SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?')
      .bind(params.userId, params.periodKey, params.metric)
      .first<{ used_count?: number }>();
    return { consumed: false, usedCount: Number(existing?.used_count || 0) };
  }
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, period_key, metric) DO UPDATE SET
         used_count = quota_counters.used_count + excluded.used_count,
         updated_at = excluded.updated_at
       WHERE quota_counters.used_count + excluded.used_count <= ?`
    )
    .bind(params.userId, params.periodKey, params.metric, delta, now, maxLimit)
    .run();
  const row = await db
    .prepare('SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?')
    .bind(params.userId, params.periodKey, params.metric)
    .first<{ used_count?: number }>();
  const usedCount = Number(row?.used_count || 0);
  const hasD1ChangesMeta = typeof res.meta?.changes === 'number';
  return {
    consumed: hasD1ChangesMeta
      ? res.meta?.changes === 1
      : Boolean(res.success && usedCount + delta <= maxLimit),
    usedCount,
  };
}

/**
 * Checks whether an active deduplicated turn exists below `maxClausesPerTurn` so subsequent
 * clauses of the user's final allowed Aoede turn are not blocked mid-sentence by precheck.
 */
export async function hasActiveTurnDedupD1(
  db: D1Database,
  params: {
    userId: string;
    periodKey: string;
    metric: string;
    turnId: string;
    maxClausesPerTurn?: number;
  }
): Promise<boolean> {
  const cap = Math.max(1, Math.floor(params.maxClausesPerTurn ?? MAX_AOEDE_CLAUSES_PER_TURN));
  const row = await db
    .prepare(
      `SELECT clause_count FROM quota_turn_dedup
        WHERE user_id = ? AND period_key = ? AND metric = ? AND turn_id = ?
        LIMIT 1`
    )
    .bind(params.userId, params.periodKey, params.metric, params.turnId)
    .first<{ clause_count?: number }>();
  if (!row) return false;
  return Number(row.clause_count || 0) < cap;
}

/**
 * Atomically deduplicates multi-clause Aoede TTS calls sharing the same `turnId` inside ONE
 * `db.batch()` transaction (R2-CRIT-1 / D4):
 * - First clause winning the PK insert increments `quota_counters` by +1 (strictly enforcing `maxLimit`).
 * - Concurrent & subsequent clauses sharing `(userId, periodKey, metric, turnId)` increment only
 *   `clause_count` up to `maxClausesPerTurn` (8) with ZERO additional `quota_counters` deduction.
 * - Beyond `maxClausesPerTurn`, falls through to normal `consumeQuotaAtomicD1` so a fixed `turnId`
 *   cannot be abused for unlimited TTS.
 */
export async function consumeQuotaWithTurnDedupD1(
  db: D1Database,
  params: {
    userId: string;
    periodKey: string;
    metric: string;
    turnId: string;
    maxLimit: number;
    maxClausesPerTurn?: number;
  }
): Promise<{ consumed: boolean; deduplicated: boolean; usedCount: number }> {
  const maxLimit = Math.max(0, Math.floor(params.maxLimit));
  const maxClauses = Math.max(1, Math.floor(params.maxClausesPerTurn ?? MAX_AOEDE_CLAUSES_PER_TURN));
  const now = new Date().toISOString();
  const reqId = `qreq_${crypto.randomBytes(8).toString('hex')}`;

  const batchResults = await db.batch<{ success?: boolean; meta?: { changes?: number } }>([
    // 0. Deduplicate against an already-paid turn below the clause cap
    db
      .prepare(
        `UPDATE quota_turn_dedup
            SET clause_count = clause_count + 1
          WHERE user_id = ?
            AND period_key = ?
            AND metric = ?
            AND turn_id = ?
            AND clause_count < ?`
      )
      .bind(params.userId, params.periodKey, params.metric, params.turnId, maxClauses),
    // 1. Claim first-clause ownership ONLY if no row exists yet AND used_count + 1 <= maxLimit
    db
      .prepare(
        `INSERT OR IGNORE INTO quota_turn_dedup
           (user_id, period_key, metric, turn_id, clause_count, first_req_id, created_at)
         SELECT ?, ?, ?, ?, 1, ?, ?
          WHERE COALESCE(
                  (SELECT used_count FROM quota_counters
                    WHERE user_id = ? AND period_key = ? AND metric = ?),
                  0
                ) + 1 <= ?`
      )
      .bind(
        params.userId,
        params.periodKey,
        params.metric,
        params.turnId,
        reqId,
        now,
        params.userId,
        params.periodKey,
        params.metric,
        maxLimit
      ),
    // 2. Ensure quota_counters row exists when THIS reqId claimed ownership
    db
      .prepare(
        `INSERT OR IGNORE INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
         SELECT ?, ?, ?, 0, ?
          WHERE EXISTS (
            SELECT 1 FROM quota_turn_dedup
             WHERE user_id = ? AND period_key = ? AND metric = ? AND turn_id = ? AND first_req_id = ?
          )`
      )
      .bind(
        params.userId,
        params.periodKey,
        params.metric,
        now,
        params.userId,
        params.periodKey,
        params.metric,
        params.turnId,
        reqId
      ),
    // 3. Increment quota_counters by +1 ONLY when THIS reqId claimed ownership
    db
      .prepare(
        `UPDATE quota_counters
            SET used_count = used_count + 1,
                updated_at = ?
          WHERE user_id = ?
            AND period_key = ?
            AND metric = ?
            AND EXISTS (
              SELECT 1 FROM quota_turn_dedup
               WHERE user_id = ? AND period_key = ? AND metric = ? AND turn_id = ? AND first_req_id = ?
            )`
      )
      .bind(
        now,
        params.userId,
        params.periodKey,
        params.metric,
        params.userId,
        params.periodKey,
        params.metric,
        params.turnId,
        reqId
      ),
  ]);

  const dedupChanges = Number(batchResults[0]?.meta?.changes ?? 0);
  const claimChanges = Number(batchResults[1]?.meta?.changes ?? 0);
  const counterChanges = Number(batchResults[3]?.meta?.changes ?? 0);

  const row = await db
    .prepare('SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?')
    .bind(params.userId, params.periodKey, params.metric)
    .first<{ used_count?: number }>();
  const usedCount = Number(row?.used_count || 0);

  if (dedupChanges === 1) {
    return { consumed: true, deduplicated: true, usedCount };
  }
  if (claimChanges === 1 && counterChanges === 1) {
    return { consumed: true, deduplicated: false, usedCount };
  }

  // If the turn already exists at or above `maxClauses`, fall back to charging a fresh turn
  const existingTurn = await db
    .prepare(
      `SELECT clause_count FROM quota_turn_dedup
        WHERE user_id = ? AND period_key = ? AND metric = ? AND turn_id = ?
        LIMIT 1`
    )
    .bind(params.userId, params.periodKey, params.metric, params.turnId)
    .first<{ clause_count?: number }>();
  if (existingTurn && Number(existingTurn.clause_count || 0) >= maxClauses) {
    const extra = await consumeQuotaAtomicD1(db, {
      userId: params.userId,
      periodKey: params.periodKey,
      metric: params.metric,
      delta: 1,
      maxLimit,
    });
    return { consumed: extra.consumed, deduplicated: false, usedCount: extra.usedCount };
  }

  return { consumed: false, deduplicated: false, usedCount };
}

// ═══ ROW MAPPERS & SECRET ENCRYPTION HELPERS ═══

export function parseRecoveryHashes(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function mapUserRow(r: Record<string, unknown>): UserRow {
  return {
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    role: isValidUserRole(r.role) ? r.role : 'learner',
    passwordHash: String(r.password_hash),
    disabled: Boolean(Number(r.disabled)),
    mustChangePassword: Boolean(Number(r.must_change_password)),
    totpEnabled: Boolean(Number(r.totp_enabled || 0)),
    totpSecret: r.totp_secret ? String(r.totp_secret) : null,
    totpRecoveryHashes: parseRecoveryHashes(r.totp_recovery_hashes),
    email: r.email ? String(r.email) : null,
    emailVerified: Boolean(Number(r.email_verified || 0)),
    googleSub: r.google_sub ? String(r.google_sub) : null,
    planTier: normalizePlanTier(r.plan_tier),
    planExpiresAt: r.plan_expires_at ? String(r.plan_expires_at) : null,
    clubName: r.club_name ? String(r.club_name) : null,
    adminScopes: sanitizeAdminScopes(r.admin_scopes),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
  };
}

export function toPublicUser(u: UserRow) {
  return toPublicAuthUser(u);
}

export function mapProgressRow(r: Record<string, unknown>) {
  return {
    userId: String(r.user_id),
    payloadJson: String(r.payload_json),
    wordsCount: Number(r.words_count) || 0,
    examsCount: Number(r.exams_count) || 0,
    lessonsCount: Number(r.lessons_count) || 0,
    streakCount: Number(r.streak_count) || 0,
    payloadBytes: Number(r.payload_bytes) || 0,
    updatedAt: String(r.updated_at),
  };
}

export async function decryptSecretAtRest(
  stored: string | null | undefined,
  env: Env
): Promise<string> {
  const candidates = [env.SECRETS_ENC_KEY, env.SESSION_SECRET, env.WORKER_SECRET]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  return decryptSecretAtRestWeb(stored, candidates);
}

export function maskApiKeyValue(raw: string): string {
  const k = String(raw || '').trim();
  if (!k || k.length <= 12) return '••••••••';
  return `${k.slice(0, 7)}••••${k.slice(-4)}`;
}

export async function maskAiKeyRowForBearer(
  row: AiKeyRow,
  env: Env
): Promise<AiKeyRow & { maskedKey: string }> {
  const plain = await decryptSecretAtRest(row.apiKey, env);
  const masked = maskApiKeyValue(plain);
  return {
    ...row,
    apiKey: masked,
    maskedKey: masked,
  };
}

export function mapAiKeyRow(r: Record<string, unknown>): AiKeyRow {
  return {
    id: String(r.id),
    label: String(r.label),
    apiKey: String(r.api_key),
    enabled: Boolean(Number(r.enabled)),
    lastStatus: String(r.last_status || 'unknown'),
    lastLatencyMs:
      r.last_latency_ms !== null && r.last_latency_ms !== undefined ? Number(r.last_latency_ms) : null,
    lastError: r.last_error ? String(r.last_error) : null,
    lastCheckedAt: r.last_checked_at ? String(r.last_checked_at) : null,
    usageCount: Number(r.usage_count) || 0,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

// ═══ REQUEST AUTHENTICATION & AUTHORIZATION ═══

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

export function authErrorResponse(auth: {
  status: number;
  error: string;
  deviceEvicted?: boolean;
}): Response {
  return jsonResponse(
    {
      error: auth.error,
      ...(auth.deviceEvicted ? { deviceEvicted: true } : {}),
    },
    auth.status
  );
}

export async function authenticateBearerUser(
  request: Request,
  env: Env
): Promise<BearerAuthResult> {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: 'Chưa đăng nhập hoặc thiếu mã phiên.' };
  }
  const payload = await verifyScopedPayload<SessionPayload>(token, env);
  if (
    !payload ||
    typeof payload.uid !== 'string' ||
    !isValidUserRole(payload.role)
  ) {
    return { ok: false, status: 401, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' };
  }
  await ensureUsers2faColumns(env.DB);
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(payload.uid).first();
  if (!row) {
    return { ok: false, status: 401, error: 'Tài khoản không còn tồn tại.' };
  }
  const user = mapUserRow(row);
  if (user.disabled) {
    return { ok: false, status: 403, error: 'Tài khoản đã bị Admin tạm khóa.' };
  }
  const expectedPv = await computePasswordVersionAsync(user.passwordHash);
  if (!payload.pv || payload.pv !== expectedPv) {
    return { ok: false, status: 401, error: 'Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.' };
  }
  // Verify active device (`did`) for ALL roles including Admins (SEC-01).
  // Legacy tokens minted without `did` remain accepted solely for backward compatibility with synthetic tests.
  if (typeof payload.did === 'string' && payload.did.trim()) {
    await ensureCommercialTables(env.DB);
    const activeDevice = await env.DB.prepare(
      'SELECT id FROM user_devices WHERE user_id = ? AND id = ? AND revoked_at IS NULL'
    )
      .bind(user.id, payload.did.trim())
      .first<{ id?: string }>();
    if (!activeDevice) {
      return {
        ok: false,
        status: 401,
        error: 'Thiết bị này đã bị đăng xuất hoặc bị thu hồi phiên truy cập.',
        deviceEvicted: true,
      };
    }
  }
  return { ok: true, user, payload };
}

export async function authorizeAdminRequest(
  request: Request,
  env: Env
): Promise<AdminAuthResult> {
  const secret = request.headers.get('X-WordNest-Worker-Secret') || '';
  if (secret && env.WORKER_SECRET && timingSafeEqualStr(secret, env.WORKER_SECRET)) {
    return { ok: true, mode: 'secret' };
  }
  const bearer = extractBearerToken(request);
  if (bearer) {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return auth;
    if (auth.user.role !== 'admin') {
      return {
        ok: false,
        status: 403,
        error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập.',
      };
    }
    return { ok: true, mode: 'admin_bearer', user: auth.user, payload: auth.payload };
  }
  return { ok: false, status: 401, error: 'Unauthorized worker secret' };
}

/**
 * Enforces Admin RBAC scopes for direct `admin_bearer` requests to the Worker.
 * Server-to-server `mode === 'secret'` calls are trusted because Next.js already
 * enforced `requireAdminScope` on the authenticated Admin session.
 */
export function requireWorkerAdminScope(
  adminAuth: Extract<AdminAuthResult, { ok: true }>,
  required: AdminScope | readonly AdminScope[]
): Response | null {
  if (adminAuth.mode === 'secret') return null;
  if (hasAdminScope(adminAuth.user, required)) return null;
  return jsonResponse(
    {
      error: `Tài khoản quản trị chưa được cấp quyền "${formatRequiredScopesVi(required)}" cho thao tác này.`,
      code: 'ADMIN_SCOPE_DENIED',
    },
    403
  );
}

export async function getEnabledAiKeysPool(env: Env): Promise<AiKeyRow[]> {
  const now = Date.now();
  if (cachedAiKeys && now - cachedAiKeys.fetchedAt < 30_000) {
    return cachedAiKeys.keys;
  }
  await ensureAiKeysTable(env.DB);
  const { results } = await env.DB.prepare(
    'SELECT * FROM ai_keys WHERE enabled = 1 ORDER BY created_at ASC'
  ).all();
  const keys = (
    await Promise.all(
      results.map(async (r) => {
        const mapped = mapAiKeyRow(r);
        return { ...mapped, apiKey: await decryptSecretAtRest(mapped.apiKey, env) };
      })
    )
  ).filter((k) => k.enabled && Boolean(k.apiKey));
  cachedAiKeys = { keys, fetchedAt: now };
  return keys;
}

export class ProgressPayloadError extends Error {
  readonly code: 'INVALID_PAYLOAD' | 'PAYLOAD_TOO_LARGE';
  readonly status: 400 | 413;
  readonly payloadBytes?: number;
  readonly maxBytes?: number;

  constructor(
    code: 'INVALID_PAYLOAD' | 'PAYLOAD_TOO_LARGE',
    message: string,
    details?: { payloadBytes?: number; maxBytes?: number }
  ) {
    super(message);
    this.name = 'ProgressPayloadError';
    this.code = code;
    this.status = code === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    this.payloadBytes = details?.payloadBytes;
    this.maxBytes = details?.maxBytes;
  }
}

export function summarizeProgressPayload(
  raw: unknown,
  maxBytes: number = MAX_PROGRESS_BYTES
): {
  payloadJson: string;
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
  streakCount: number;
  payloadBytes: number;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ProgressPayloadError(
      'INVALID_PAYLOAD',
      'Dữ liệu tiến độ học không hợp lệ (phải là JSON object).'
    );
  }
  const obj = raw as Record<string, unknown>;
  const payloadJson = JSON.stringify(obj);
  const payloadBytes = Buffer.byteLength(payloadJson, 'utf8');
  if (payloadBytes > maxBytes) {
    const limitKb = Math.round(maxBytes / 1024);
    throw new ProgressPayloadError(
      'PAYLOAD_TOO_LARGE',
      `Dữ liệu tiến độ vượt quá giới hạn ${limitKb}KB.`,
      { payloadBytes, maxBytes }
    );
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

export async function writeAuditLogSafe(
  db: D1Database,
  actor: string,
  action: string,
  target: string,
  detail: string
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `log_${crypto.randomBytes(6).toString('hex')}`,
        actor,
        action,
        target,
        detail,
        new Date().toISOString()
      )
      .run();
  } catch {
    // Non-fatal audit insert
  }
}
