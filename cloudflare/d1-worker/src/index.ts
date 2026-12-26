/**
 * WordNest Cloudflare Worker + D1 Database & Public Cloud Gateway
 * - Free tier: 5GB SQLite storage, 5M reads/day, 100k writes/day, never pauses.
 * - Dual-access security model:
 *   1. Server-to-server / Admin API (`/api/*`): protected by `X-WordNest-Worker-Secret`
 *      OR verified Admin Bearer JWT (`Authorization: Bearer <token>` with `role === 'admin'`).
 *   2. Zero-Secret Public Cloud Gateway (`/public/*`) for packaged Desktop Apps (Mac/Win/Linux):
 *      - `POST /public/auth/login` & `POST /public/auth/verify-2fa`: verifies scrypt password + Admin TOTP 2FA,
 *        mints HMAC-SHA256 signed session token (signed with `env.WORKER_SECRET` which NEVER leaves Cloudflare).
 *      - `GET /public/auth/me`: validates Bearer session token against live D1 user status & password version (`pv`).
 *      - `GET / PUT /public/progress`: strictly scoped to authenticated `user.id`.
 *      - `POST /public/ai/gemini`: authenticated streaming Gemini proxy rotating shared D1 `ai_keys`
 *        entirely server-side (Gemini API keys NEVER leave Cloudflare).
 *      - `POST /public/ai/usage`: authenticated token telemetry ingestion bound to `auth.user.id`.
 */

import crypto from 'node:crypto';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface Env {
  DB: D1Database;
  WORKER_SECRET: string;
  SESSION_SECRET?: string;
  SECRETS_ENC_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_ORIGIN?: string;
  APP_RECONCILE_URL?: string;
  CRON_SECRET?: string;
}

type PlanTier = 'free' | 'self_study' | 'pro' | 'club';

interface UserRow {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'learner';
  passwordHash: string;
  disabled: boolean;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  totpSecret: string | null;
  totpRecoveryHashes: string[];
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

interface AiKeyRow {
  id: string;
  label: string;
  apiKey: string;
  enabled: boolean;
  lastStatus: string;
  lastLatencyMs: number | null;
  lastError: string | null;
  lastCheckedAt: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface SessionPayload {
  uid: string;
  u: string;
  role: 'admin' | 'learner';
  pv: string;
  did?: string;
  exp: number;
}

interface TwoFactorChallengePayload {
  kind: '2fa_login';
  uid: string;
  u: string;
  role: 'admin';
  pv: string;
  rememberMe: boolean;
  exp: number;
}

const SESSION_REMEMBER_TTL_SEC = 60 * 60 * 24 * 90; // 90 days
const SESSION_SHORT_TTL_SEC = 60 * 60 * 12; // 12 hours
const MAX_ACTIVE_DEVICES_PER_USER = 2;
const MAX_PROGRESS_BYTES = 5 * 1024 * 1024; // 5 MB
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_FAILURES = 12;
const MAX_USERNAME_LOGIN_FAILURES = 20;
const MAX_IP_LOGIN_FAILURES = 24;
const MAX_2FA_FAILURES = 6;
const MAX_PUBLIC_WAITLIST_PER_WINDOW = 10;
const MAX_PUBLIC_FEEDBACK_PER_WINDOW = 15;
const MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW = 10;
const MAX_RATE_KEYS = 5000;
const ALLOWED_QUOTA_METRICS = new Set(['tutor_turns', 'aoede_turns', 'sw_grades']);
const ALLOWED_FEEDBACK_REASONS = new Set(['wrong_answer', 'typo_display', 'audio_image_mismatch', 'other']);
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const MAX_GEMINI_PROXY_BYTES = 4 * 1024 * 1024; // 4 MB
const GEMINI_PROXY_RATE_WINDOW_MS = 60_000;
const GEMINI_PROXY_MAX_PER_MIN_LEARNER = 30;
const GEMINI_PROXY_MAX_PER_MIN_ADMIN = 120;
const GEMINI_TTS_MODEL_NAME = 'gemini-3.8-flash-lite-tts';
const ALLOWED_GEMINI_MODELS = new Set<string>([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  GEMINI_TTS_MODEL_NAME,
]);
const WORKER_GEMINI_PROXY_LIMITS: Record<
  PlanTier,
  { textLimit: number; ttsLimit: number; period: 'day' | 'month' }
> = {
  free: { textLimit: 15, ttsLimit: 3, period: 'day' },
  self_study: { textLimit: 80, ttsLimit: 3, period: 'day' },
  pro: { textLimit: 1000, ttsLimit: 200, period: 'month' },
  club: { textLimit: 1000, ttsLimit: 200, period: 'month' },
};

// Per-database schema flags & short-TTL caches (WeakSet avoids cross-DB test pollution)
const aiKeysTableReadyDbs = new WeakSet<D1Database>();
const aiUsageTableReadyDbs = new WeakSet<D1Database>();
const users2faColumnsReadyDbs = new WeakSet<D1Database>();
const appSettingsTableReadyDbs = new WeakSet<D1Database>();
const examAiCacheTableReadyDbs = new WeakSet<D1Database>();
const commercialTablesReadyDbs = new WeakSet<D1Database>();

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const aiProxyRateLimits = new Map<string, { count: number; resetAt: number }>();
const lastUsedTotpStep = new Map<string, number>();
const aiKeyCooldownUntil = new Map<string, number>();
let cachedAiKeys: { keys: AiKeyRow[]; fetchedAt: number } | null = null;
let aiKeyRoundRobinCursor = 0;

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function normalizeUsername(raw: unknown): string {
  return String(raw || '').trim().toLowerCase();
}

function computePasswordVersion(passwordHash: string): string {
  return crypto.createHash('sha256').update(`wn-pv::${passwordHash}`).digest('base64url').slice(0, 12);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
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

function getSessionSigningSecret(env: Env): string {
  const custom = (env.SESSION_SECRET || '').trim();
  if (custom.length >= 16) return custom;
  return crypto.createHash('sha256').update(`wn-session::${env.WORKER_SECRET}`).digest('hex');
}

function signScopedPayload(payload: object, env: Env): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret(env))
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyScopedPayload<T extends { exp?: number }>(token: string | undefined | null, env: Env): T | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!data || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret(env))
    .update(data)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createSessionToken(
  user: UserRow,
  ttlSeconds: number,
  env: Env,
  deviceId?: string | null
): string {
  const cleanDid = deviceId ? String(deviceId).trim().slice(0, 64) : undefined;
  const payload: SessionPayload = {
    uid: user.id,
    u: user.username,
    role: user.role,
    pv: computePasswordVersion(user.passwordHash),
    ...(cleanDid ? { did: cleanDid } : {}),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  return signScopedPayload(payload, env);
}

function createTwoFactorChallengeToken(user: UserRow, rememberMe: boolean, env: Env): string {
  const payload: TwoFactorChallengePayload = {
    kind: '2fa_login',
    uid: user.id,
    u: user.username,
    role: 'admin',
    pv: computePasswordVersion(user.passwordHash),
    rememberMe: Boolean(rememberMe),
    exp: Math.floor(Date.now() / 1000) + 300,
  };
  return signScopedPayload(payload, env);
}

// ═══ TOTP 2FA & RECOVERY CODE VERIFICATION (Matches admin-totp.server.ts) ═══

function decodeBase32(raw: string): Buffer {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0) throw new Error('Invalid Base32 secret');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function computeHotp(secret: string, counter: number): string {
  const key = decodeBase32(secret);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0');
}

function verifyTotpCode(secret: string, rawInput: string, userId: string): { valid: boolean; replayed?: boolean } {
  const code = String(rawInput || '').replace(/[\s-]+/g, '').trim();
  if (!/^\d{6}$/.test(code) || !secret) return { valid: false };
  const currentStep = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS);
  for (let delta = -1; delta <= 1; delta++) {
    const step = currentStep + delta;
    if (step < 0) continue;
    let candidate: string;
    try {
      candidate = computeHotp(secret, step);
    } catch {
      return { valid: false };
    }
    if (timingSafeEqualStr(candidate, code)) {
      const prevStep = lastUsedTotpStep.get(userId);
      if (prevStep !== undefined && step <= prevStep) {
        return { valid: false, replayed: true };
      }
      lastUsedTotpStep.delete(userId);
      lastUsedTotpStep.set(userId, step);
      if (lastUsedTotpStep.size > 1000) {
        const oldest = lastUsedTotpStep.keys().next().value;
        if (oldest !== undefined) lastUsedTotpStep.delete(oldest);
      }
      return { valid: true };
    }
  }
  return { valid: false };
}

function verifyRecoveryCodeHash(inputCode: string, storedHash: string): boolean {
  const norm = String(inputCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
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

function verifyAndConsumeRecoveryCode(
  inputCode: string,
  storedHashes: string[]
): { valid: boolean; remainingHashes: string[] } {
  if (!Array.isArray(storedHashes) || storedHashes.length === 0) {
    return { valid: false, remainingHashes: storedHashes || [] };
  }
  let matchedIdx = -1;
  for (let i = 0; i < storedHashes.length; i++) {
    if (verifyRecoveryCodeHash(inputCode, storedHashes[i]) && matchedIdx === -1) {
      matchedIdx = i;
    }
  }
  if (matchedIdx === -1) return { valid: false, remainingHashes: storedHashes };
  return {
    valid: true,
    remainingHashes: storedHashes.filter((_, idx) => idx !== matchedIdx),
  };
}

// ═══ RATE LIMITING ═══

function getClientIp(request: Request): string {
  const cfIp = (request.headers.get('CF-Connecting-IP') || '').trim();
  return cfIp || 'unknown-client';
}

function checkRateLimit(key: string, maxFailures: number): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) return { allowed: true };
  if (entry.count >= maxFailures) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true };
}

function recordRateFailure(key: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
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

// ═══ SCHEMA & ROW MAPPERS ═══

async function ensureUsers2faColumns(db: D1Database): Promise<void> {
  if (users2faColumnsReadyDbs.has(db)) return;
  const { results } = await db.prepare('PRAGMA table_info(users)').all<{ name?: string }>();
  const existing = new Set(results.map((r) => String(r.name || '')));
  if (!existing.has('totp_enabled')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0').run();
  }
  if (!existing.has('totp_secret')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_secret TEXT').run();
  }
  if (!existing.has('totp_recovery_hashes')) {
    await db.prepare('ALTER TABLE users ADD COLUMN totp_recovery_hashes TEXT').run();
  }
  if (!existing.has('email')) {
    await db.prepare('ALTER TABLE users ADD COLUMN email TEXT').run();
  }
  if (!existing.has('email_verified')) {
    await db.prepare('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0').run();
  }
  if (!existing.has('google_sub')) {
    await db.prepare('ALTER TABLE users ADD COLUMN google_sub TEXT').run();
  }
  if (!existing.has('plan_tier')) {
    await db.prepare("ALTER TABLE users ADD COLUMN plan_tier TEXT NOT NULL DEFAULT 'free'").run();
  }
  if (!existing.has('plan_expires_at')) {
    await db.prepare('ALTER TABLE users ADD COLUMN plan_expires_at TEXT').run();
  }
  if (!existing.has('club_name')) {
    await db.prepare('ALTER TABLE users ADD COLUMN club_name TEXT').run();
  }
  await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL').run();
  await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_users_plan_tier ON users(plan_tier)').run();
  users2faColumnsReadyDbs.add(db);
}

async function ensureCommercialTables(db: D1Database): Promise<void> {
  if (commercialTablesReadyDbs.has(db)) return;
  await ensureUsers2faColumns(db);
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS email_otps (
         id TEXT PRIMARY KEY,
         email TEXT NOT NULL,
         purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset_password', 'verify_email')),
         code_hash TEXT NOT NULL,
         expires_at TEXT NOT NULL,
         attempts INTEGER NOT NULL DEFAULT 0,
         consumed_at TEXT,
         created_at TEXT NOT NULL
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_email_otps_email_purpose ON email_otps(email, purpose, created_at DESC)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS user_devices (
         id TEXT NOT NULL,
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         device_label TEXT NOT NULL,
         browser TEXT NOT NULL,
         os TEXT NOT NULL,
         session_version TEXT,
         last_active_at TEXT NOT NULL,
         revoked_at TEXT,
         created_at TEXT NOT NULL,
         PRIMARY KEY (user_id, id)
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(user_id, last_active_at DESC)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS subscriptions (
         id TEXT PRIMARY KEY,
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         plan_tier TEXT NOT NULL CHECK (plan_tier IN ('free', 'self_study', 'pro', 'club')),
         status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'cancelled')),
         started_at TEXT NOT NULL,
         expires_at TEXT,
         source_order_id TEXT,
         club_name TEXT,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status, expires_at DESC)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS orders (
         id TEXT PRIMARY KEY,
         order_code TEXT NOT NULL UNIQUE,
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         plan_tier TEXT NOT NULL CHECK (plan_tier IN ('self_study', 'pro', 'club')),
         duration_days INTEGER NOT NULL DEFAULT 30,
         amount_vnd INTEGER NOT NULL,
         discount_vnd INTEGER NOT NULL DEFAULT 0,
         final_amount_vnd INTEGER NOT NULL,
         coupon_code TEXT,
         status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled', 'expired', 'refunded')),
         payment_provider TEXT NOT NULL DEFAULT 'payos' CHECK (payment_provider IN ('payos', 'manual', 'coupon_100')),
         provider_tx_id TEXT,
         checkout_url TEXT,
         qr_code TEXT,
         paid_at TEXT,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS coupons (
         code TEXT PRIMARY KEY,
         kind TEXT NOT NULL CHECK (kind IN ('percent', 'fixed_vnd', 'club_activation')),
         discount_value INTEGER NOT NULL DEFAULT 0,
         grant_plan_tier TEXT CHECK (grant_plan_tier IS NULL OR grant_plan_tier IN ('self_study', 'pro', 'club')),
         grant_duration_days INTEGER,
         club_name TEXT,
         max_uses INTEGER NOT NULL DEFAULT 1,
         used_count INTEGER NOT NULL DEFAULT 0,
         active INTEGER NOT NULL DEFAULT 1,
         expires_at TEXT,
         created_by TEXT NOT NULL,
         created_at TEXT NOT NULL
       )`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS quota_counters (
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         period_key TEXT NOT NULL,
         metric TEXT NOT NULL CHECK (metric IN ('tutor_turns', 'aoede_turns', 'sw_grades')),
         used_count INTEGER NOT NULL DEFAULT 0,
         updated_at TEXT NOT NULL,
         PRIMARY KEY (user_id, period_key, metric)
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_quota_counters_period ON quota_counters(period_key, metric)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS question_feedback (
         id TEXT PRIMARY KEY,
         user_id TEXT,
         username TEXT NOT NULL DEFAULT 'anonymous',
         exam_id TEXT NOT NULL,
         exam_title TEXT,
         question_id TEXT,
         question_number INTEGER NOT NULL DEFAULT 0,
         reason TEXT NOT NULL CHECK (reason IN ('wrong_answer', 'typo_display', 'audio_image_mismatch', 'other')),
         note TEXT NOT NULL DEFAULT '',
         status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
         resolved_by TEXT,
         resolved_at TEXT,
         created_at TEXT NOT NULL
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_question_feedback_status ON question_feedback(status, created_at DESC)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_question_feedback_exam ON question_feedback(exam_id, question_number)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS waitlist (
         id TEXT PRIMARY KEY,
         email TEXT NOT NULL UNIQUE,
         full_name TEXT NOT NULL DEFAULT '',
         target_track TEXT NOT NULL DEFAULT 'toeic_600',
         source TEXT NOT NULL DEFAULT 'landing',
         created_at TEXT NOT NULL
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_waitlist_created ON waitlist(created_at DESC)'),
  ]);

  // Backwards-compatible migration for legacy D1 databases where `user_devices` had single-column PK `id`
  const devCols = await db.prepare('PRAGMA table_info(user_devices)').all<{ name?: string; pk?: number }>();
  const userIdCol = devCols.results.find((c) => String(c.name || '') === 'user_id');
  if (userIdCol && Number(userIdCol.pk || 0) === 0) {
    await db.batch([
      db.prepare('DROP TABLE IF EXISTS user_devices_v2'),
      db.prepare(
        `CREATE TABLE user_devices_v2 (
           id TEXT NOT NULL,
           user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           device_label TEXT NOT NULL,
           browser TEXT NOT NULL,
           os TEXT NOT NULL,
           session_version TEXT,
           last_active_at TEXT NOT NULL,
           revoked_at TEXT,
           created_at TEXT NOT NULL,
           PRIMARY KEY (user_id, id)
         )`
      ),
      db.prepare(
        `INSERT OR IGNORE INTO user_devices_v2 (id, user_id, device_label, browser, os, session_version, last_active_at, revoked_at, created_at)
         SELECT id, user_id, device_label, browser, os, session_version, last_active_at, revoked_at, created_at FROM user_devices`
      ),
      db.prepare('DROP TABLE user_devices'),
      db.prepare('ALTER TABLE user_devices_v2 RENAME TO user_devices'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(user_id, last_active_at DESC)'),
    ]);
  }

  commercialTablesReadyDbs.add(db);
}

async function ensureAiKeysTable(db: D1Database): Promise<void> {
  if (aiKeysTableReadyDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ai_keys (
         id TEXT PRIMARY KEY,
         label TEXT NOT NULL,
         api_key TEXT NOT NULL,
         enabled INTEGER NOT NULL DEFAULT 1,
         last_status TEXT NOT NULL DEFAULT 'unknown',
         last_latency_ms INTEGER,
         last_error TEXT,
         last_checked_at TEXT,
         usage_count INTEGER NOT NULL DEFAULT 0,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`
    )
    .run();
  aiKeysTableReadyDbs.add(db);
}

async function ensureAiUsageTable(db: D1Database): Promise<void> {
  if (aiUsageTableReadyDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ai_usage_logs (
         id TEXT PRIMARY KEY,
         user_id TEXT NOT NULL,
         username TEXT NOT NULL,
         endpoint TEXT NOT NULL,
         model TEXT NOT NULL,
         prompt_tokens INTEGER NOT NULL DEFAULT 0,
         completion_tokens INTEGER NOT NULL DEFAULT 0,
         total_tokens INTEGER NOT NULL DEFAULT 0,
         latency_ms INTEGER NOT NULL DEFAULT 0,
         created_at TEXT NOT NULL
       )`
    )
    .run();
  aiUsageTableReadyDbs.add(db);
}

async function ensureAppSettingsTable(db: D1Database): Promise<void> {
  if (appSettingsTableReadyDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS app_settings (
         key TEXT PRIMARY KEY,
         value_json TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`
    )
    .run();
  appSettingsTableReadyDbs.add(db);
}

async function ensureExamAiCacheTable(db: D1Database): Promise<void> {
  if (examAiCacheTableReadyDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS exam_ai_cache (
         cache_key TEXT PRIMARY KEY,
         kind TEXT NOT NULL,
         payload_json TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`
    )
    .run();
  examAiCacheTableReadyDbs.add(db);
}

function parseUserAgentDeviceInfo(userAgent: string): {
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

function computeNextExpirationIsoWorker(
  currentPlanTier: PlanTier | undefined,
  currentExpiresAt: string | null | undefined,
  nextPlanTier: Exclude<PlanTier, 'free'>,
  durationDays: number,
  nowMs: number = Date.now()
): string {
  let baseMs = nowMs;
  if (currentPlanTier && currentPlanTier === nextPlanTier && currentExpiresAt) {
    const expMs = Date.parse(currentExpiresAt);
    if (Number.isFinite(expMs) && expMs > nowMs) {
      baseMs = expMs;
    }
  }
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
}

function mapDeviceRow(r: Record<string, unknown>) {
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

async function upsertUserDeviceD1(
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
  devices: ReturnType<typeof mapDeviceRow>[];
  evictedDevice?: ReturnType<typeof mapDeviceRow>;
}> {
  const maxDevices = Math.max(1, Math.min(5, Math.round(params.maxDevices || MAX_ACTIVE_DEVICES_PER_USER)));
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

  let evictedDevice: ReturnType<typeof mapDeviceRow> | undefined;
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

function parseRecoveryHashes(raw: unknown): string[] {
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

function normalizePlanTier(raw: unknown): PlanTier {
  if (raw === 'self_study' || raw === 'pro' || raw === 'club') return raw;
  return 'free';
}

function resolveEffectivePlanTierWorker(user: UserRow, nowMs = Date.now()): PlanTier | 'admin' {
  if (user.role === 'admin') return 'admin';
  const raw = normalizePlanTier(user.planTier);
  if (raw === 'free') return 'free';
  if (user.planExpiresAt) {
    const expMs = Date.parse(user.planExpiresAt);
    if (Number.isFinite(expMs) && expMs < nowMs) {
      return 'free';
    }
  }
  return raw;
}

function getWorkerQuotaPeriodKeys(now: Date = new Date()): { dayKey: string; monthKey: string } {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    monthKey: `${yyyy}-${mm}`,
  };
}

function checkAiProxyUserRateLimit(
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

async function consumeQuotaAtomicD1(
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

function mapUserRow(r: Record<string, unknown>): UserRow {
  return {
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    role: r.role === 'admin' ? 'admin' : 'learner',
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
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
  };
}

function toPublicUser(u: UserRow) {
  const isAdmin = u.role === 'admin';
  const totpEnabled = isAdmin && Boolean(u.totpEnabled && u.totpSecret);
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    disabled: Boolean(u.disabled),
    mustChangePassword: Boolean(u.mustChangePassword),
    totpEnabled,
    totpRecoveryCount: totpEnabled ? u.totpRecoveryHashes.length : 0,
    email: u.email ?? null,
    emailVerified: Boolean(u.emailVerified),
    googleSub: u.googleSub ?? null,
    planTier: u.planTier || 'free',
    planExpiresAt: u.planExpiresAt ?? null,
    clubName: u.clubName ?? null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt ?? null,
  };
}

function mapProgressRow(r: Record<string, unknown>) {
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

const SECRET_ENC_PREFIX = 'enc:v1:';

function decryptSecretAtRest(stored: string | null | undefined, env: Env): string {
  const raw = String(stored || '');
  if (!raw) return '';
  if (!raw.startsWith(SECRET_ENC_PREFIX)) return raw;
  const payload = raw.slice(SECRET_ENC_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  let iv: Buffer;
  let tag: Buffer;
  let data: Buffer;
  try {
    iv = Buffer.from(parts[0], 'base64url');
    tag = Buffer.from(parts[1], 'base64url');
    data = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return '';
  } catch {
    return '';
  }
  const candidates = [env.SECRETS_ENC_KEY, env.SESSION_SECRET, env.WORKER_SECRET]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  for (const material of candidates) {
    try {
      const key = crypto.createHash('sha256').update(`wn-secrets-v1::${material}`).digest();
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      // Try next key candidate
    }
  }
  return '';
}

function maskApiKeyValue(raw: string): string {
  const k = String(raw || '').trim();
  if (!k || k.length <= 12) return '••••••••';
  return `${k.slice(0, 7)}••••${k.slice(-4)}`;
}

function maskAiKeyRowForBearer(row: AiKeyRow, env: Env): AiKeyRow & { maskedKey: string } {
  const plain = decryptSecretAtRest(row.apiKey, env);
  const masked = maskApiKeyValue(plain);
  return {
    ...row,
    apiKey: masked,
    maskedKey: masked,
  };
}

function mapAiKeyRow(r: Record<string, unknown>): AiKeyRow {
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

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

function authErrorResponse(auth: { status: number; error: string; deviceEvicted?: boolean }): Response {
  return jsonResponse(
    {
      error: auth.error,
      ...(auth.deviceEvicted ? { deviceEvicted: true } : {}),
    },
    auth.status
  );
}

async function authenticateBearerUser(
  request: Request,
  env: Env
): Promise<
  | { ok: true; user: UserRow; payload: SessionPayload }
  | { ok: false; status: number; error: string; deviceEvicted?: boolean }
> {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: 'Chưa đăng nhập hoặc thiếu mã phiên.' };
  }
  const payload = verifyScopedPayload<SessionPayload>(token, env);
  if (!payload || typeof payload.uid !== 'string' || (payload.role !== 'admin' && payload.role !== 'learner')) {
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
  const expectedPv = computePasswordVersion(user.passwordHash);
  if (!payload.pv || payload.pv !== expectedPv) {
    return { ok: false, status: 401, error: 'Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.' };
  }
  if (user.role !== 'admin' && typeof payload.did === 'string' && payload.did.trim()) {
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
        error: 'Thiết bị này đã bị đăng xuất do tài khoản đăng nhập trên thiết bị khác.',
        deviceEvicted: true,
      };
    }
  }
  return { ok: true, user, payload };
}

async function authorizeAdminRequest(
  request: Request,
  env: Env
): Promise<
  | { ok: true; mode: 'secret'; user?: undefined }
  | { ok: true; mode: 'admin_bearer'; user: UserRow }
  | { ok: false; status: number; error: string }
> {
  const secret = request.headers.get('X-WordNest-Worker-Secret') || '';
  if (secret && env.WORKER_SECRET && timingSafeEqualStr(secret, env.WORKER_SECRET)) {
    return { ok: true, mode: 'secret' };
  }
  const bearer = extractBearerToken(request);
  if (bearer) {
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return auth;
    if (auth.user.role !== 'admin') {
      return { ok: false, status: 403, error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập.' };
    }
    return { ok: true, mode: 'admin_bearer', user: auth.user };
  }
  return { ok: false, status: 401, error: 'Unauthorized worker secret' };
}

async function getEnabledAiKeysPool(env: Env): Promise<AiKeyRow[]> {
  const now = Date.now();
  if (cachedAiKeys && now - cachedAiKeys.fetchedAt < 30_000) {
    return cachedAiKeys.keys;
  }
  await ensureAiKeysTable(env.DB);
  const { results } = await env.DB.prepare(
    'SELECT * FROM ai_keys WHERE enabled = 1 ORDER BY created_at ASC'
  ).all();
  const keys = results
    .map((r) => {
      const mapped = mapAiKeyRow(r);
      return { ...mapped, apiKey: decryptSecretAtRest(mapped.apiKey, env) };
    })
    .filter((k) => k.enabled && Boolean(k.apiKey));
  cachedAiKeys = { keys, fetchedAt: now };
  return keys;
}

function summarizeProgressPayload(raw: unknown): {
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

async function writeAuditLogSafe(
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

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // ═══ 0. PUBLIC HEALTH CHECK ═══
    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({ ok: true, engine: 'cloudflare-d1', cloudGateway: true });
    }

    if (!env.WORKER_SECRET) {
      return jsonResponse({ error: 'Worker secret is not configured.' }, 500);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 1. ZERO-SECRET PUBLIC CLOUD GATEWAY (`/public/*`) FOR PACKAGED DESKTOP APPS
    // ═══════════════════════════════════════════════════════════════════════════

    if (url.pathname.startsWith('/public/')) {
      try {
        // POST /public/auth/login
        if (request.method === 'POST' && url.pathname === '/public/auth/login') {
          const body = (await request.json().catch(() => null)) as {
            username?: string;
            password?: string;
            rememberMe?: boolean;
            deviceId?: string;
            userAgent?: string;
          } | null;
          const username = normalizeUsername(body?.username);
          const password = typeof body?.password === 'string' ? body.password : '';
          const rememberMe = body?.rememberMe !== false;

          if (!username || !password) {
            return jsonResponse({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' }, 400);
          }

          const ip = getClientIp(request);
          const rateKey = `${ip}::${username}`;
          const r1 = checkRateLimit(rateKey, MAX_LOGIN_FAILURES);
          const r2 = checkRateLimit(`ip::${ip}`, MAX_IP_LOGIN_FAILURES);
          const r3 = checkRateLimit(`user::${username}`, MAX_USERNAME_LOGIN_FAILURES);
          if (!r1.allowed || !r2.allowed || !r3.allowed) {
            const waitSec = Math.max(r1.retryAfterSec || 0, r2.retryAfterSec || 0, r3.retryAfterSec || 0);
            return jsonResponse(
              { error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${waitSec} giây.` },
              429,
              { 'Retry-After': String(waitSec) }
            );
          }

          await ensureUsers2faColumns(env.DB);
          let row = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
            .bind(username)
            .first();
          if (!row) {
            row = await env.DB.prepare(
              'SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)'
            )
              .bind(username, username)
              .first();
          }
          const user = row ? mapUserRow(row) : null;

          if (!user || !verifyPassword(password, user.passwordHash)) {
            recordRateFailure(rateKey);
            recordRateFailure(`ip::${ip}`);
            recordRateFailure(`user::${username}`);
            return jsonResponse({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' }, 401);
          }

          if (user.disabled) {
            return jsonResponse(
              { error: 'Tài khoản này đang bị Admin tạm khóa. Vui lòng liên hệ quản trị viên.' },
              403
            );
          }

          loginAttempts.delete(rateKey);
          loginAttempts.delete(`user::${username}`);

          // Admin-only 2FA Authenticator challenge
          if (user.role === 'admin' && user.totpEnabled && user.totpSecret) {
            const challengeToken = createTwoFactorChallengeToken(user, rememberMe, env);
            return jsonResponse({
              ok: true,
              requiresTwoFactor: true,
              challengeToken,
              username: user.username,
              displayName: user.displayName,
              rememberMe,
            });
          }

          const now = new Date().toISOString();
          const tokenTtl = rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;

          const rawDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
          const rawUserAgent =
            typeof body?.userAgent === 'string' && body.userAgent.trim()
              ? body.userAgent.trim()
              : request.headers.get('User-Agent') || '';
          let sessionDeviceId: string | undefined;
          if (user.role !== 'admin') {
            await ensureCommercialTables(env.DB);
            const candidateDeviceId = rawDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
            const info = parseUserAgentDeviceInfo(rawUserAgent);
            const devRes = await upsertUserDeviceD1(env.DB, {
              userId: user.id,
              deviceId: candidateDeviceId,
              deviceLabel: info.deviceLabel,
              browser: info.browser,
              os: info.os,
              maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
            });
            const persisted = devRes.devices.some((d) => d.id === candidateDeviceId);
            if (rawDeviceId || persisted) {
              sessionDeviceId = candidateDeviceId;
            }
          }

          const sessionToken = createSessionToken(user, tokenTtl, env, sessionDeviceId);

          ctx.waitUntil(
            Promise.all([
              env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, user.id).run(),
              writeAuditLogSafe(
                env.DB,
                user.username,
                'login',
                user.username,
                'Đăng nhập thành công vào WordNest (Cloud Gateway).'
              ),
            ]).catch(() => {})
          );

          return jsonResponse({
            ok: true,
            user: toPublicUser({ ...user, lastLoginAt: now }),
            sessionToken,
            ...(sessionDeviceId ? { deviceId: sessionDeviceId } : {}),
            rememberMe,
            storageMode: 'cloudflare_d1',
          });
        }

        // POST /public/auth/verify-2fa
        if (request.method === 'POST' && url.pathname === '/public/auth/verify-2fa') {
          const body = (await request.json().catch(() => null)) as {
            challengeToken?: string;
            code?: string;
          } | null;
          const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
          const code = typeof body?.code === 'string' ? body.code.trim() : '';
          if (!challengeToken || !code) {
            return jsonResponse(
              { error: 'Vui lòng nhập mã xác thực 6 số từ ứng dụng Authenticator (hoặc mã dự phòng).' },
              400
            );
          }

          const challenge = verifyScopedPayload<TwoFactorChallengePayload>(challengeToken, env);
          if (
            !challenge ||
            challenge.kind !== '2fa_login' ||
            typeof challenge.uid !== 'string' ||
            challenge.role !== 'admin' ||
            typeof challenge.pv !== 'string'
          ) {
            return jsonResponse(
              { error: 'Phiên xác nhận 2FA đã hết hạn (quá 5 phút). Vui lòng đăng nhập lại.' },
              401
            );
          }

          const ip = getClientIp(request);
          const rateKey = `2fa::${ip}::${challenge.uid}`;
          const user2faKey = `2fa-user::${challenge.uid}`;
          const r1 = checkRateLimit(rateKey, MAX_2FA_FAILURES);
          const r2 = checkRateLimit(user2faKey, MAX_2FA_FAILURES * 2);
          const r3 = checkRateLimit(`ip::${ip}`, MAX_IP_LOGIN_FAILURES);
          if (!r1.allowed || !r2.allowed || !r3.allowed) {
            const waitSec = Math.max(r1.retryAfterSec || 0, r2.retryAfterSec || 0, r3.retryAfterSec || 0);
            return jsonResponse(
              { error: `Nhập sai mã 2FA quá nhiều lần. Vui lòng thử lại sau ${waitSec} giây.` },
              429,
              { 'Retry-After': String(waitSec) }
            );
          }

          await ensureUsers2faColumns(env.DB);
          const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(challenge.uid).first();
          const user = row ? mapUserRow(row) : null;
          if (
            !user ||
            user.disabled ||
            user.role !== 'admin' ||
            !user.totpEnabled ||
            !user.totpSecret ||
            computePasswordVersion(user.passwordHash) !== challenge.pv
          ) {
            return jsonResponse(
              { error: 'Trạng thái tài khoản Admin đã thay đổi. Vui lòng đăng nhập lại từ đầu.' },
              401
            );
          }

          const plainTotpSecret = decryptSecretAtRest(user.totpSecret, env);
          const totpCheck = verifyTotpCode(plainTotpSecret, code, user.id);
          let usedRecoveryCode = false;
          let remainingRecoveryHashes = user.totpRecoveryHashes;

          if (!totpCheck.valid) {
            if (totpCheck.replayed) {
              return jsonResponse(
                { error: 'Mã 6 số này vừa được sử dụng. Vui lòng đợi chu kỳ 30 giây tiếp theo để nhập mã mới.' },
                401
              );
            }
            const recoveryCheck = verifyAndConsumeRecoveryCode(code, user.totpRecoveryHashes);
            if (!recoveryCheck.valid) {
              recordRateFailure(rateKey);
              recordRateFailure(user2faKey);
              recordRateFailure(`ip::${ip}`);
              return jsonResponse(
                { error: 'Mã Authenticator hoặc mã dự phòng không đúng. Kiểm tra lại đồng hồ thiết bị và thử lại.' },
                401
              );
            }
            usedRecoveryCode = true;
            remainingRecoveryHashes = recoveryCheck.remainingHashes;
            await env.DB.prepare('UPDATE users SET totp_recovery_hashes = ?, updated_at = ? WHERE id = ?')
              .bind(JSON.stringify(remainingRecoveryHashes), new Date().toISOString(), user.id)
              .run();
          }

          loginAttempts.delete(rateKey);
          loginAttempts.delete(user2faKey);

          const now = new Date().toISOString();
          const tokenTtl = challenge.rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
          const sessionToken = createSessionToken(user, tokenTtl, env);

          ctx.waitUntil(
            Promise.all([
              env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, user.id).run(),
              writeAuditLogSafe(
                env.DB,
                user.username,
                usedRecoveryCode ? 'login_2fa_recovery' : 'login_2fa',
                user.username,
                usedRecoveryCode
                  ? `Đăng nhập Admin thành công bằng mã dự phòng 2FA (còn ${remainingRecoveryHashes.length} mã).`
                  : 'Đăng nhập Admin thành công (đã xác thực 2FA Authenticator · Cloud Gateway).'
              ),
            ]).catch(() => {})
          );

          return jsonResponse({
            ok: true,
            user: toPublicUser({
              ...user,
              totpRecoveryHashes: remainingRecoveryHashes,
              lastLoginAt: now,
            }),
            sessionToken,
            rememberMe: challenge.rememberMe,
            usedRecoveryCode,
            remainingRecoveryCodes: remainingRecoveryHashes.length,
            storageMode: 'cloudflare_d1',
          });
        }

        // GET /public/auth/me
        if (request.method === 'GET' && url.pathname === '/public/auth/me') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);
          return jsonResponse({
            ok: true,
            user: toPublicUser(auth.user),
            deviceId: auth.payload.did || null,
            storageMode: 'cloudflare_d1',
          });
        }

        // GET / PUT /public/progress (Strictly scoped to authenticated user!)
        if (url.pathname === '/public/progress') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          if (request.method === 'GET') {
            const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
              .bind(auth.user.id)
              .first();
            return jsonResponse({ ok: true, progress: row ? mapProgressRow(row) : null });
          }

          if (request.method === 'PUT') {
            const body = (await request.json().catch(() => null)) as {
              payload?: unknown;
              expectedUpdatedAt?: string | null;
            } | null;
            if (!body || !body.payload) {
              return jsonResponse({ error: 'Thiếu dữ liệu payload để đồng bộ.' }, 400);
            }
            const hasExpected =
              Object.prototype.hasOwnProperty.call(body, 'expectedUpdatedAt') &&
              body.expectedUpdatedAt !== undefined;
            if (
              hasExpected &&
              body.expectedUpdatedAt !== null &&
              typeof body.expectedUpdatedAt !== 'string'
            ) {
              return jsonResponse({ error: 'Tham số expectedUpdatedAt không hợp lệ.' }, 400);
            }
            let summary;
            try {
              summary = summarizeProgressPayload(body.payload);
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Dữ liệu tiến độ không hợp lệ.';
              return jsonResponse({ error: msg }, msg.includes('5MB') ? 413 : 400);
            }
            const expectedUpdatedAt = hasExpected ? (body.expectedUpdatedAt ?? null) : undefined;
            const prevMs =
              typeof expectedUpdatedAt === 'string' && Number.isFinite(Date.parse(expectedUpdatedAt))
                ? Date.parse(expectedUpdatedAt)
                : 0;
            const now = new Date(Math.max(Date.now(), prevMs > 0 ? prevMs + 1 : 0)).toISOString();

            if (hasExpected) {
              const writeRes =
                expectedUpdatedAt === null
                  ? await env.DB.prepare(
                      `INSERT OR IGNORE INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                    )
                      .bind(
                        auth.user.id,
                        summary.payloadJson,
                        summary.wordsCount,
                        summary.examsCount,
                        summary.lessonsCount,
                        summary.streakCount,
                        summary.payloadBytes,
                        now
                      )
                      .run()
                  : await env.DB.prepare(
                      `UPDATE user_progress
                       SET payload_json = ?,
                           words_count = ?,
                           exams_count = ?,
                           lessons_count = ?,
                           streak_count = ?,
                           payload_bytes = ?,
                           updated_at = ?
                       WHERE user_id = ? AND updated_at = ?`
                    )
                      .bind(
                        summary.payloadJson,
                        summary.wordsCount,
                        summary.examsCount,
                        summary.lessonsCount,
                        summary.streakCount,
                        summary.payloadBytes,
                        now,
                        auth.user.id,
                        expectedUpdatedAt
                      )
                      .run();

              if (Number(writeRes.meta?.changes ?? 0) !== 1) {
                const currentRow = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
                  .bind(auth.user.id)
                  .first();
                const currentProgress = currentRow ? mapProgressRow(currentRow) : null;
                let currentPayload: unknown = null;
                if (currentProgress?.payloadJson) {
                  try {
                    currentPayload = JSON.parse(currentProgress.payloadJson);
                  } catch {
                    currentPayload = null;
                  }
                }
                return jsonResponse(
                  {
                    error: 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.',
                    conflict: true,
                    updatedAt: currentProgress?.updatedAt ?? null,
                    payloadJson: currentProgress?.payloadJson ?? null,
                    payload: currentPayload,
                  },
                  409
                );
              }
            } else {
              await env.DB.prepare(
                `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(user_id) DO UPDATE SET
                   payload_json = excluded.payload_json,
                   words_count = excluded.words_count,
                   exams_count = excluded.exams_count,
                   lessons_count = excluded.lessons_count,
                   streak_count = excluded.streak_count,
                   payload_bytes = excluded.payload_bytes,
                   updated_at = excluded.updated_at`
              )
                .bind(
                  auth.user.id,
                  summary.payloadJson,
                  summary.wordsCount,
                  summary.examsCount,
                  summary.lessonsCount,
                  summary.streakCount,
                  summary.payloadBytes,
                  now
                )
                .run();
            }

            return jsonResponse({
              ok: true,
              progress: {
                userId: auth.user.id,
                ...summary,
                updatedAt: now,
              },
            });
          }
        }

        // POST /public/ai/gemini — Authenticated server-side Gemini proxy (keys NEVER leave Cloudflare)
        if (request.method === 'POST' && url.pathname === '/public/ai/gemini') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          const rate = checkAiProxyUserRateLimit(auth.user.id, auth.user.role === 'admin');
          if (!rate.allowed) {
            return jsonResponse(
              { error: 'Bạn gọi AI quá nhanh, vui lòng chờ vài giây rồi thử lại.' },
              429,
              { 'Retry-After': String(rate.retryAfterSec) }
            );
          }

          const declaredLen = Number(request.headers.get('content-length') || '0');
          if (Number.isFinite(declaredLen) && declaredLen > MAX_GEMINI_PROXY_BYTES) {
            return jsonResponse({ error: 'Nội dung gửi tới AI vượt quá giới hạn 4MB.' }, 413);
          }

          const rawText = await request.text();
          if (Buffer.byteLength(rawText, 'utf8') > MAX_GEMINI_PROXY_BYTES) {
            return jsonResponse({ error: 'Nội dung gửi tới AI vượt quá giới hạn 4MB.' }, 413);
          }

          let body: {
            model?: string;
            stream?: boolean;
            payload?: Record<string, unknown>;
          } | null = null;
          try {
            body = JSON.parse(rawText) as {
              model?: string;
              stream?: boolean;
              payload?: Record<string, unknown>;
            };
          } catch {
            body = null;
          }

          const model = String(body?.model || '').trim();
          const stream = Boolean(body?.stream);
          const payload = body?.payload;

          if (!ALLOWED_GEMINI_MODELS.has(model)) {
            return jsonResponse(
              { error: 'Model Gemini không nằm trong danh sách cho phép của WordNest.' },
              400
            );
          }
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return jsonResponse({ error: 'Thiếu nội dung payload cho Gemini API.' }, 400);
          }

          // Enforce plan tier + atomic quota directly in D1 `quota_counters` BEFORE touching `ai_keys` (T7-05, T8-01)
          const effectiveTier = resolveEffectivePlanTierWorker(auth.user);
          if (effectiveTier !== 'admin') {
            await ensureCommercialTables(env.DB);
            const isTts = model === GEMINI_TTS_MODEL_NAME;
            const tierSpec = WORKER_GEMINI_PROXY_LIMITS[effectiveTier];
            const { dayKey, monthKey } = getWorkerQuotaPeriodKeys();
            const periodKey = `proxy:${tierSpec.period === 'day' ? dayKey : monthKey}`;
            const metric = isTts ? 'aoede_turns' : 'tutor_turns';
            const maxLimit = isTts ? tierSpec.ttsLimit : tierSpec.textLimit;

            const quotaRes = await consumeQuotaAtomicD1(env.DB, {
              userId: auth.user.id,
              periodKey,
              metric,
              delta: 1,
              maxLimit,
            });
            if (!quotaRes.consumed) {
              return jsonResponse(
                {
                  error:
                    effectiveTier === 'free'
                      ? `Tài khoản Trải Nghiệm đã dùng hết ${maxLimit} lượt AI ${isTts ? 'giọng Aoede ' : ''}hôm nay. Nâng cấp gói Tự Học hoặc Gia Sư Pro để tiếp tục nhé!`
                      : `Bạn đã đạt giới hạn ${maxLimit} lượt AI ${isTts ? 'giọng Aoede ' : ''}trong chu kỳ này.`,
                  quotaExceeded: true,
                  tier: effectiveTier,
                  used: quotaRes.usedCount,
                  limit: maxLimit,
                },
                429
              );
            }
          }

          const dbPool = await getEnabledAiKeysPool(env);
          const now = Date.now();
          const readyKeys = dbPool.filter((k) => {
            const until = aiKeyCooldownUntil.get(k.id) || 0;
            return until <= now && k.lastStatus !== 'invalid';
          });
          let candidateKeys: Array<{ id: string; apiKey: string; fromDb: boolean }> = (
            readyKeys.length > 0 ? readyKeys : dbPool
          ).map((k) => ({ id: k.id, apiKey: k.apiKey, fromDb: true }));

          if (candidateKeys.length === 0 && env.GEMINI_API_KEY?.trim()) {
            candidateKeys = [{ id: 'env_worker_key', apiKey: env.GEMINI_API_KEY.trim(), fromDb: false }];
          }

          if (candidateKeys.length === 0) {
            return jsonResponse(
              { error: 'Hệ thống chưa cấu hình Gemini API Key dùng chung trên Cloudflare D1.' },
              503
            );
          }

          // Round-robin rotation across healthy pool, retrying up to 3 keys on 429/503
          const startIdx = aiKeyRoundRobinCursor % candidateKeys.length;
          aiKeyRoundRobinCursor = (aiKeyRoundRobinCursor + 1) % 1_000_000;
          const ordered = [
            ...candidateKeys.slice(startIdx),
            ...candidateKeys.slice(0, startIdx),
          ].slice(0, Math.min(3, candidateKeys.length));

          const encodedModel = encodeURIComponent(model);
          const targetUrl = stream
            ? `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:streamGenerateContent?alt=sse`
            : `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
          const serializedPayload = JSON.stringify(payload);

          let lastRes: Response | null = null;
          for (let i = 0; i < ordered.length; i++) {
            const chosen = ordered[i];
            const upstream = await fetch(targetUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': chosen.apiKey,
              },
              body: serializedPayload,
            });

            if (upstream.ok) {
              if (chosen.fromDb) {
                ctx.waitUntil(
                  env.DB.prepare(
                    'UPDATE ai_keys SET usage_count = COALESCE(usage_count, 0) + 1, updated_at = ? WHERE id = ?'
                  )
                    .bind(new Date().toISOString(), chosen.id)
                    .run()
                    .catch(() => {})
                );
              }
              return new Response(upstream.body, {
                status: upstream.status,
                headers: {
                  'Content-Type':
                    upstream.headers.get('Content-Type') ||
                    (stream ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8'),
                  'Cache-Control': 'no-store',
                },
              });
            }

            if (upstream.status === 429) {
              aiKeyCooldownUntil.set(chosen.id, Date.now() + 60_000);
            } else if (upstream.status === 401 || upstream.status === 403) {
              aiKeyCooldownUntil.set(chosen.id, Date.now() + 600_000);
            }

            lastRes = upstream;
            const retryable = upstream.status === 429 || upstream.status === 503 || upstream.status === 401 || upstream.status === 403;
            if (!retryable || i === ordered.length - 1) {
              return new Response(upstream.body, {
                status: upstream.status,
                headers: {
                  'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
                  'Cache-Control': 'no-store',
                },
              });
            }
            // Drain unused error body before trying next key
            await upstream.body?.cancel().catch(() => {});
          }

          return lastRes || jsonResponse({ error: 'Gemini proxy upstream error' }, 502);
        }

        // POST /public/ai/usage — Authenticated token telemetry bound to caller's userId
        if (request.method === 'POST' && url.pathname === '/public/ai/usage') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          await ensureAiUsageTable(env.DB);
          const ev = (await request.json().catch(() => null)) as Record<string, unknown> | null;
          if (!ev) return jsonResponse({ error: 'Invalid telemetry payload' }, 400);

          const id =
            typeof ev.id === 'string' && ev.id.trim()
              ? ev.id.trim().slice(0, 64)
              : `tok_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
          const endpoint = String(ev.endpoint || 'exam-tutor').slice(0, 48);
          const model = String(ev.model || 'gemini').slice(0, 64);

          await env.DB.prepare(
            `INSERT OR REPLACE INTO ai_usage_logs
             (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              id,
              auth.user.id,
              auth.user.username,
              endpoint,
              model,
              Math.max(0, Number(ev.promptTokens) || 0),
              Math.max(0, Number(ev.completionTokens) || 0),
              Math.max(0, Number(ev.totalTokens) || 0),
              Math.max(0, Number(ev.latencyMs) || 0),
              typeof ev.createdAt === 'string' ? ev.createdAt : new Date().toISOString()
            )
            .run();
          return jsonResponse({ ok: true }, 201);
        }

        // GET / PUT /public/cache/exam-knowledge — Shared D1 cache for extracted transcripts (GET: any authed user; PUT: Server/Admin ONLY to block poisoning T8-04)
        if (url.pathname === '/public/cache/exam-knowledge') {
          if (request.method === 'GET') {
            const auth = await authenticateBearerUser(request, env);
            if (!auth.ok) return authErrorResponse(auth);
            await ensureExamAiCacheTable(env.DB);
            const key = String(url.searchParams.get('key') || '').trim().slice(0, 140);
            if (!key) return jsonResponse({ error: 'Missing cache key' }, 400);
            const row = await env.DB.prepare('SELECT payload_json, updated_at FROM exam_ai_cache WHERE cache_key = ?')
              .bind(key)
              .first<{ payload_json?: string; updated_at?: string }>();
            let value: unknown = null;
            if (row?.payload_json) {
              try {
                value = JSON.parse(String(row.payload_json));
              } catch {
                value = null;
              }
            }
            return jsonResponse({ ok: true, key, value, updatedAt: row?.updated_at || null });
          }
          if (request.method === 'PUT') {
            const adminWriteAuth = await authorizeAdminRequest(request, env);
            if (!adminWriteAuth.ok) {
              return jsonResponse({ error: adminWriteAuth.error }, adminWriteAuth.status);
            }
            await ensureExamAiCacheTable(env.DB);
            const body = (await request.json().catch(() => null)) as {
              key?: string;
              kind?: string;
              value?: unknown;
            } | null;
            const key = String(body?.key || '').trim().slice(0, 140);
            const kind = String(body?.kind || 'transcript').trim().slice(0, 32);
            if (!key || !body || body.value === undefined) {
              return jsonResponse({ error: 'Invalid cache payload' }, 400);
            }
            const serialized = JSON.stringify(body.value);
            if (Buffer.byteLength(serialized, 'utf8') > 64 * 1024) {
              return jsonResponse({ error: 'Cache entry exceeds 64KB' }, 413);
            }
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO exam_ai_cache (cache_key, kind, payload_json, updated_at)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(cache_key) DO UPDATE SET
                 kind = excluded.kind,
                 payload_json = excluded.payload_json,
                 updated_at = excluded.updated_at`
            )
              .bind(key, kind, serialized, now)
              .run();
            return jsonResponse({ ok: true, key, updatedAt: now });
          }
        }

        // GET / POST /public/commercial/quota — Strictly bound to auth.user.id (Desktop Zero-Secret Mode)
        if (url.pathname === '/public/commercial/quota') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);
          await ensureCommercialTables(env.DB);

          if (request.method === 'GET') {
            const periodKey = String(url.searchParams.get('periodKey') || '').trim().slice(0, 64);
            const metric = String(url.searchParams.get('metric') || 'tutor_turns').trim();
            if (!periodKey) return jsonResponse({ error: 'Missing periodKey' }, 400);
            if (!ALLOWED_QUOTA_METRICS.has(metric)) {
              return jsonResponse({ error: 'Invalid quota metric' }, 400);
            }
            const row = await env.DB.prepare(
              'SELECT used_count, updated_at FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
            )
              .bind(auth.user.id, periodKey, metric)
              .first<{ used_count?: number; updated_at?: string }>();
            return jsonResponse({
              ok: true,
              usedCount: Number(row?.used_count || 0),
              updatedAt: row?.updated_at || null,
            });
          }

          if (request.method === 'POST') {
            const q = (await request.json().catch(() => null)) as {
              periodKey?: string;
              metric?: string;
              delta?: number;
              maxLimit?: number;
            } | null;
            const periodKey = String(q?.periodKey || '').trim().slice(0, 64);
            const metric = String(q?.metric || 'tutor_turns').trim();
            const delta = Math.max(1, Math.min(20, Math.round(Number(q?.delta) || 1)));
            if (!periodKey) return jsonResponse({ error: 'Missing periodKey' }, 400);
            if (!ALLOWED_QUOTA_METRICS.has(metric)) {
              return jsonResponse({ error: 'Invalid quota metric' }, 400);
            }
            if (typeof q?.maxLimit === 'number' && Number.isFinite(q.maxLimit)) {
              const atomic = await consumeQuotaAtomicD1(env.DB, {
                userId: auth.user.id,
                periodKey,
                metric,
                delta,
                maxLimit: Math.max(0, Math.floor(q.maxLimit)),
              });
              return jsonResponse({
                ok: true,
                consumed: atomic.consumed,
                usedCount: atomic.usedCount,
              });
            }
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(user_id, period_key, metric) DO UPDATE SET
                 used_count = quota_counters.used_count + excluded.used_count,
                 updated_at = excluded.updated_at`
            )
              .bind(auth.user.id, periodKey, metric, delta, now)
              .run();
            const row = await env.DB.prepare(
              'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
            )
              .bind(auth.user.id, periodKey, metric)
              .first<{ used_count?: number }>();
            return jsonResponse({
              ok: true,
              consumed: true,
              usedCount: Number(row?.used_count || delta),
            });
          }
        }

        // GET / PUT / DELETE /public/devices — Strictly bound to auth.user.id (max 2 active devices)
        if (url.pathname === '/public/devices') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);
          await ensureCommercialTables(env.DB);

          if (request.method === 'GET') {
            const { results } = await env.DB.prepare(
              'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
            )
              .bind(auth.user.id)
              .all();
            return jsonResponse({
              ok: true,
              devices: results.map(mapDeviceRow),
              currentDeviceId: auth.payload.did || null,
              maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
            });
          }

          if (request.method === 'PUT') {
            const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
            const deviceId = String(body?.id || body?.deviceId || auth.payload.did || '')
              .trim()
              .slice(0, 64);
            if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
            const parsedUa = parseUserAgentDeviceInfo(
              typeof body?.userAgent === 'string' && body.userAgent.trim()
                ? body.userAgent
                : request.headers.get('User-Agent') || ''
            );
            const result = await upsertUserDeviceD1(env.DB, {
              userId: auth.user.id,
              deviceId,
              deviceLabel: String(body?.deviceLabel || parsedUa.deviceLabel).trim().slice(0, 120),
              browser: String(body?.browser || parsedUa.browser).trim().slice(0, 60),
              os: String(body?.os || parsedUa.os).trim().slice(0, 60),
              sessionVersion:
                typeof body?.sessionVersion === 'string' ? body.sessionVersion.slice(0, 64) : null,
              maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
              createdAt: typeof body?.createdAt === 'string' ? body.createdAt : undefined,
            });
            return jsonResponse({
              ok: true,
              devices: result.devices,
              ...(result.evictedDevice ? { evictedDevice: result.evictedDevice } : {}),
            });
          }

          if (request.method === 'DELETE') {
            let deviceId = String(url.searchParams.get('deviceId') || '').trim();
            if (!deviceId) {
              const body = (await request.json().catch(() => null)) as { deviceId?: string } | null;
              deviceId = String(body?.deviceId || '').trim();
            }
            if (!deviceId) return jsonResponse({ error: 'Thiếu mã thiết bị cần đăng xuất.' }, 400);
            const now = new Date().toISOString();
            const updateRes = await env.DB.prepare(
              'UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL'
            )
              .bind(now, deviceId, auth.user.id)
              .run();
            const removed = Number(updateRes.meta?.changes ?? 0) > 0;
            if (removed) {
              ctx.waitUntil(
                writeAuditLogSafe(
                  env.DB,
                  auth.user.username,
                  'revoke_device',
                  auth.user.username,
                  `Đăng xuất từ xa thiết bị (${deviceId}) qua Cloud Gateway.`
                )
              );
            }
            const { results } = await env.DB.prepare(
              'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
            )
              .bind(auth.user.id)
              .all();
            return jsonResponse({
              ok: true,
              removed,
              devices: results.map(mapDeviceRow),
            });
          }
        }

        // PATCH /public/account/profile — Self-update displayName and/or password (preserves current `did`)
        if (request.method === 'PATCH' && url.pathname === '/public/account/profile') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          const body = (await request.json().catch(() => null)) as {
            displayName?: string;
            currentPassword?: string;
            newPassword?: string;
          } | null;
          if (!body) {
            return jsonResponse({ error: 'Thiếu dữ liệu cần cập nhật.' }, 400);
          }

          const trimmedName = typeof body.displayName === 'string' ? body.displayName.trim() : undefined;
          if (trimmedName !== undefined && (trimmedName.length < 2 || trimmedName.length > 60)) {
            return jsonResponse({ error: 'Tên hiển thị cần dài từ 2 đến 60 ký tự.' }, 400);
          }

          const wantsPasswordChange = typeof body.newPassword === 'string' && body.newPassword.length > 0;
          if (wantsPasswordChange) {
            if (
              typeof body.currentPassword !== 'string' ||
              !body.currentPassword ||
              !verifyPassword(body.currentPassword, auth.user.passwordHash)
            ) {
              return jsonResponse({ error: 'Mật khẩu hiện tại chưa chính xác.' }, 400);
            }
            if (body.newPassword!.length < 6 || body.newPassword!.length > 128) {
              return jsonResponse({ error: 'Mật khẩu mới cần dài từ 6 đến 128 ký tự.' }, 400);
            }
            if (body.newPassword === body.currentPassword) {
              return jsonResponse({ error: 'Mật khẩu mới cần khác với mật khẩu hiện tại.' }, 400);
            }
          }

          if (trimmedName === undefined && !wantsPasswordChange) {
            return jsonResponse({
              ok: true,
              user: toPublicUser(auth.user),
              passwordChanged: false,
            });
          }

          const now = new Date().toISOString();
          const nextDisplayName = trimmedName !== undefined ? trimmedName : auth.user.displayName;
          const nextPasswordHash = wantsPasswordChange ? hashPassword(body.newPassword!) : auth.user.passwordHash;
          const nextMustChange = wantsPasswordChange ? 0 : auth.user.mustChangePassword ? 1 : 0;

          await env.DB.prepare(
            `UPDATE users
                SET display_name = ?, password_hash = ?, must_change_password = ?, updated_at = ?
              WHERE id = ?`
          )
            .bind(nextDisplayName, nextPasswordHash, nextMustChange, now, auth.user.id)
            .run();

          const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
            .bind(auth.user.id)
            .first();
          const updatedUser = updatedRow ? mapUserRow(updatedRow) : {
            ...auth.user,
            displayName: nextDisplayName,
            passwordHash: nextPasswordHash,
            mustChangePassword: Boolean(nextMustChange),
            updatedAt: now,
          };

          const refreshedSessionToken = wantsPasswordChange
            ? createSessionToken(updatedUser, SESSION_REMEMBER_TTL_SEC, env, auth.payload.did)
            : undefined;

          ctx.waitUntil(
            writeAuditLogSafe(
              env.DB,
              auth.user.username,
              wantsPasswordChange ? 'change_password' : 'update_profile',
              auth.user.username,
              wantsPasswordChange
                ? 'Học viên tự đổi mật khẩu tài khoản (Cloud Gateway).'
                : `Học viên cập nhật tên hiển thị thành "${nextDisplayName}" (Cloud Gateway).`
            )
          );

          return jsonResponse({
            ok: true,
            user: toPublicUser(updatedUser),
            passwordChanged: wantsPasswordChange,
            ...(refreshedSessionToken ? { refreshedSessionToken } : {}),
          });
        }

        // POST /public/feedback — Submit question feedback strictly bound to auth.user.id & auth.user.username
        if (request.method === 'POST' && url.pathname === '/public/feedback') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          const fbKey = `feedback::${auth.user.id}`;
          const fbRate = checkRateLimit(fbKey, MAX_PUBLIC_FEEDBACK_PER_WINDOW);
          if (!fbRate.allowed) {
            return jsonResponse(
              { error: `Bạn gửi báo lỗi quá nhanh. Vui lòng thử lại sau ${fbRate.retryAfterSec} giây.` },
              429,
              { 'Retry-After': String(fbRate.retryAfterSec || 60) }
            );
          }

          const rawText = await request.text();
          if (Buffer.byteLength(rawText, 'utf8') > 4 * 1024) {
            return jsonResponse({ error: 'Nội dung báo lỗi quá dài (tối đa 4 KB).' }, 413);
          }
          let fb: Record<string, unknown> | null = null;
          try {
            fb = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            fb = null;
          }
          const examId = String(fb?.examId || '').trim().slice(0, 120);
          if (!examId) {
            return jsonResponse({ error: 'Thiếu thông tin mã đề thi.' }, 400);
          }

          recordRateFailure(fbKey);
          await ensureCommercialTables(env.DB);

          const id =
            typeof fb?.id === 'string' && /^qfb_[a-zA-Z0-9_-]{6,40}$/.test(fb.id.trim())
              ? fb.id.trim()
              : `qfb_${crypto.randomBytes(6).toString('hex')}`;
          const rawReason = String(fb?.reason || 'other').trim();
          const reason = ALLOWED_FEEDBACK_REASONS.has(rawReason) ? rawReason : 'other';
          const questionNumber =
            typeof fb?.questionNumber === 'number' && Number.isFinite(fb.questionNumber)
              ? Math.max(0, Math.round(fb.questionNumber))
              : 0;
          const now = new Date().toISOString();

          await env.DB.prepare(
            `INSERT INTO question_feedback (id, user_id, username, exam_id, exam_title, question_id, question_number, reason, note, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
          )
            .bind(
              id,
              auth.user.id,
              auth.user.username,
              examId,
              fb?.examTitle ? String(fb.examTitle).trim().slice(0, 200) : null,
              fb?.questionId ? String(fb.questionId).trim().slice(0, 80) : null,
              questionNumber,
              reason,
              String(fb?.note || '').trim().slice(0, 600),
              now
            )
            .run();

          return jsonResponse(
            {
              ok: true,
              id,
              userId: auth.user.id,
              username: auth.user.username,
            },
            201
          );
        }

        // GET /public/billing/orders — Strictly caller's own orders
        if (request.method === 'GET' && url.pathname === '/public/billing/orders') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);
          await ensureCommercialTables(env.DB);
          const { results } = await env.DB.prepare(
            'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
          )
            .bind(auth.user.id)
            .all();
          return jsonResponse({ ok: true, orders: results });
        }

        // GET /public/billing/orders/:orderCode — Strictly caller's own order
        const publicOrderMatch = url.pathname.match(/^\/public\/billing\/orders\/([^/]+)$/);
        if (publicOrderMatch && request.method === 'GET') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);
          await ensureCommercialTables(env.DB);
          const orderCode = decodeURIComponent(publicOrderMatch[1]).trim();
          const row = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ? AND user_id = ?')
            .bind(orderCode, auth.user.id)
            .first();
          return jsonResponse({ ok: true, order: row || null });
        }

        // POST /public/billing/redeem-club — Atomic club activation code redemption bound to auth.user.id
        if (request.method === 'POST' && url.pathname === '/public/billing/redeem-club') {
          const auth = await authenticateBearerUser(request, env);
          if (!auth.ok) return authErrorResponse(auth);

          const redeemKey = `redeem-club::${auth.user.id}`;
          const redeemRate = checkRateLimit(redeemKey, MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW);
          if (!redeemRate.allowed) {
            return jsonResponse(
              {
                ok: false,
                error: `Bạn thử nhập mã quá nhanh. Vui lòng chờ ${redeemRate.retryAfterSec} giây.`,
              },
              429,
              { 'Retry-After': String(redeemRate.retryAfterSec || 60) }
            );
          }

          const body = (await request.json().catch(() => null)) as { code?: string } | null;
          const cleanCode = String(body?.code || '').trim().toUpperCase();
          if (!cleanCode) {
            return jsonResponse({ ok: false, error: 'Vui lòng nhập mã kích hoạt Lớp / CLB.' }, 400);
          }

          recordRateFailure(redeemKey);
          await ensureCommercialTables(env.DB);

          const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(cleanCode).first();
          if (!row) {
            return jsonResponse(
              {
                ok: false,
                error: 'Mã kích hoạt không tồn tại. Vui lòng kiểm tra lại với Ban Chủ Nhiệm CLB.',
              },
              404
            );
          }
          if (String(row.kind) !== 'club_activation') {
            return jsonResponse(
              {
                ok: false,
                error: 'Đây là mã giảm giá đơn hàng — vui lòng áp dụng ở bước thanh toán VietQR.',
              },
              400
            );
          }
          if (!Number(row.active)) {
            return jsonResponse({ ok: false, error: 'Mã ưu đãi đã tạm ngưng.' }, 400);
          }
          const nowIso = new Date().toISOString();
          if (row.expires_at && String(row.expires_at) < nowIso) {
            return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết hạn.' }, 400);
          }
          if (Number(row.used_count) >= Number(row.max_uses)) {
            return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' }, 409);
          }

          const updateResult = await env.DB.prepare(
            `UPDATE coupons
                SET used_count = used_count + 1
              WHERE code = ?
                AND kind = 'club_activation'
                AND active = 1
                AND used_count < max_uses
                AND (expires_at IS NULL OR expires_at >= ?)`
          )
            .bind(cleanCode, nowIso)
            .run();
          if (Number(updateResult.meta?.changes ?? 0) !== 1) {
            return jsonResponse(
              { ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' },
              409
            );
          }

          const rawTier = normalizePlanTier(row.grant_plan_tier);
          const targetTier: Exclude<PlanTier, 'free'> = rawTier === 'free' ? 'club' : rawTier;
          const durationDays = Math.max(1, Number(row.grant_duration_days) || 30);
          const clubName = row.club_name ? String(row.club_name) : null;
          const expiresAt = computeNextExpirationIsoWorker(
            auth.user.planTier,
            auth.user.planExpiresAt,
            targetTier,
            durationDays
          );
          const subId = `sub_${crypto.randomBytes(6).toString('hex')}`;

          await env.DB.batch([
            env.DB.prepare(
              `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, club_name, created_at, updated_at)
               VALUES (?, ?, ?, 'active', ?, ?, NULL, ?, ?, ?)`
            ).bind(subId, auth.user.id, targetTier, nowIso, expiresAt, clubName, nowIso, nowIso),
            env.DB.prepare(
              'UPDATE users SET plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ? WHERE id = ?'
            ).bind(targetTier, expiresAt, clubName, nowIso, auth.user.id),
          ]);

          ctx.waitUntil(
            writeAuditLogSafe(
              env.DB,
              auth.user.username,
              'redeem_club_code',
              auth.user.username,
              `Kích hoạt mã CLB ${cleanCode} (${targetTier}, ${durationDays} ngày${clubName ? ` · ${clubName}` : ''}).`
            )
          );

          const freshUserRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
            .bind(auth.user.id)
            .first();
          const freshUser = freshUserRow
            ? mapUserRow(freshUserRow)
            : { ...auth.user, planTier: targetTier, planExpiresAt: expiresAt, clubName };

          return jsonResponse({
            ok: true,
            planTier: targetTier,
            clubName,
            expiresAt,
            user: toPublicUser(freshUser),
          });
        }

        // POST /public/waitlist — Public waitlist signup with IP rate-limiting
        if (request.method === 'POST' && url.pathname === '/public/waitlist') {
          const ip = getClientIp(request);
          const wlKey = `waitlist::${ip}`;
          const wlRate = checkRateLimit(wlKey, MAX_PUBLIC_WAITLIST_PER_WINDOW);
          if (!wlRate.allowed) {
            return jsonResponse(
              { ok: false, error: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau giây lát.' },
              429,
              { 'Retry-After': String(wlRate.retryAfterSec || 60) }
            );
          }

          const rawText = await request.text();
          if (Buffer.byteLength(rawText, 'utf8') > 4 * 1024) {
            return jsonResponse({ ok: false, error: 'Dữ liệu đăng ký không hợp lệ.' }, 413);
          }
          let w: Record<string, unknown> | null = null;
          try {
            w = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            w = null;
          }
          const email = String(w?.email || '').trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return jsonResponse({ ok: false, error: 'Địa chỉ email chưa đúng định dạng.' }, 400);
          }

          recordRateFailure(wlKey);
          await ensureCommercialTables(env.DB);

          const existing = await env.DB.prepare('SELECT id FROM waitlist WHERE email = ?')
            .bind(email)
            .first<{ id?: string }>();
          const alreadyRegistered = Boolean(existing?.id);
          const id =
            existing?.id ||
            (typeof w?.id === 'string' && /^wl_[a-zA-Z0-9_-]{6,40}$/.test(w.id.trim())
              ? w.id.trim()
              : `wl_${crypto.randomBytes(6).toString('hex')}`);
          const now = new Date().toISOString();

          await env.DB.prepare(
            `INSERT INTO waitlist (id, email, full_name, target_track, source, created_at)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(email) DO UPDATE SET
               full_name = CASE WHEN excluded.full_name != '' THEN excluded.full_name ELSE waitlist.full_name END,
               target_track = excluded.target_track`
          )
            .bind(
              id,
              email,
              String(w?.fullName || '').trim().slice(0, 80),
              String(w?.targetTrack || 'toeic_600').trim().slice(0, 40),
              String(w?.source || 'landing').trim().slice(0, 40),
              now
            )
            .run();

          return jsonResponse(
            { ok: true, id, alreadyRegistered },
            alreadyRegistered ? 200 : 201
          );
        }

        return jsonResponse({ error: 'Not Found' }, 404);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'Internal Cloud Gateway error' },
          500
        );
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 2. ADMIN / SERVER-TO-SERVER API (`/api/*`) — SECRET OR ADMIN BEARER TOKEN
    // ═══════════════════════════════════════════════════════════════════════════

    const adminAuth = await authorizeAdminRequest(request, env);
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error }, adminAuth.status);
    }

    try {
      // GET /api/users
      if (request.method === 'GET' && url.pathname === '/api/users') {
        await ensureUsers2faColumns(env.DB);
        const { results } = await env.DB.prepare(
          'SELECT * FROM users ORDER BY created_at ASC'
        ).all();
        const mapped = results.map(mapUserRow);
        return jsonResponse({
          users: adminAuth.mode === 'admin_bearer' ? mapped.map(toPublicUser) : mapped,
        });
      }

      // POST /api/users
      if (request.method === 'POST' && url.pathname === '/api/users') {
        await ensureUsers2faColumns(env.DB);
        const u = (await request.json()) as Record<string, unknown>;
        const recoveryHashesJson = Array.isArray(u.totpRecoveryHashes)
          ? JSON.stringify(u.totpRecoveryHashes)
          : null;
        await env.DB.prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, totp_secret, totp_recovery_hashes, email, email_verified, google_sub, plan_tier, plan_expires_at, club_name, created_at, updated_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            u.id,
            u.username,
            u.displayName,
            u.role,
            u.passwordHash,
            u.disabled ? 1 : 0,
            u.mustChangePassword ? 1 : 0,
            u.totpEnabled ? 1 : 0,
            u.totpSecret || null,
            recoveryHashesJson,
            u.email ? String(u.email).trim().toLowerCase() : null,
            u.emailVerified ? 1 : 0,
            u.googleSub ? String(u.googleSub).trim() : null,
            normalizePlanTier(u.planTier),
            u.planExpiresAt || null,
            u.clubName || null,
            u.createdAt,
            u.updatedAt,
            u.lastLoginAt || null
          )
          .run();
        return jsonResponse({ ok: true }, 201);
      }

      // GET / PATCH / DELETE /api/users/:id
      const userMatch = url.pathname.match(/^\/api\/users\/([^/]+)$/);
      if (userMatch && request.method === 'GET') {
        await ensureUsers2faColumns(env.DB);
        const id = decodeURIComponent(userMatch[1]);
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        const mapped = row ? mapUserRow(row) : null;
        return jsonResponse({
          user: mapped ? (adminAuth.mode === 'admin_bearer' ? toPublicUser(mapped) : mapped) : null,
        });
      }
      if (userMatch && request.method === 'PATCH') {
        await ensureUsers2faColumns(env.DB);
        const id = decodeURIComponent(userMatch[1]);
        const patch = (await request.json()) as Record<string, unknown>;
        const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        if (!existing) return jsonResponse({ error: 'User not found' }, 404);

        const next = {
          displayName: patch.displayName ?? existing.display_name,
          role: patch.role ?? existing.role,
          passwordHash: patch.passwordHash ?? existing.password_hash,
          disabled: typeof patch.disabled === 'boolean' ? (patch.disabled ? 1 : 0) : existing.disabled,
          mustChangePassword:
            typeof patch.mustChangePassword === 'boolean'
              ? patch.mustChangePassword
                ? 1
                : 0
              : existing.must_change_password,
          totpEnabled:
            typeof patch.totpEnabled === 'boolean'
              ? patch.totpEnabled
                ? 1
                : 0
              : Number(existing.totp_enabled || 0),
          totpSecret: patch.totpSecret !== undefined ? patch.totpSecret : existing.totp_secret ?? null,
          totpRecoveryHashes:
            patch.totpRecoveryHashes !== undefined
              ? Array.isArray(patch.totpRecoveryHashes)
                ? JSON.stringify(patch.totpRecoveryHashes)
                : null
              : existing.totp_recovery_hashes ?? null,
          email:
            patch.email !== undefined
              ? patch.email
                ? String(patch.email).trim().toLowerCase()
                : null
              : existing.email ?? null,
          emailVerified:
            typeof patch.emailVerified === 'boolean'
              ? patch.emailVerified
                ? 1
                : 0
              : Number(existing.email_verified || 0),
          googleSub:
            patch.googleSub !== undefined
              ? patch.googleSub
                ? String(patch.googleSub).trim()
                : null
              : existing.google_sub ?? null,
          planTier:
            patch.planTier !== undefined
              ? normalizePlanTier(patch.planTier)
              : normalizePlanTier(existing.plan_tier),
          planExpiresAt:
            patch.planExpiresAt !== undefined ? patch.planExpiresAt : existing.plan_expires_at ?? null,
          clubName: patch.clubName !== undefined ? patch.clubName : existing.club_name ?? null,
          updatedAt: patch.updatedAt ?? new Date().toISOString(),
          lastLoginAt: patch.lastLoginAt !== undefined ? patch.lastLoginAt : existing.last_login_at,
        };

        await env.DB.prepare(
          `UPDATE users
             SET display_name = ?, role = ?, password_hash = ?, disabled = ?, must_change_password = ?, totp_enabled = ?, totp_secret = ?, totp_recovery_hashes = ?, email = ?, email_verified = ?, google_sub = ?, plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ?, last_login_at = ?
           WHERE id = ?`
        )
          .bind(
            next.displayName,
            next.role,
            next.passwordHash,
            next.disabled,
            next.mustChangePassword,
            next.totpEnabled,
            next.totpSecret,
            next.totpRecoveryHashes,
            next.email,
            next.emailVerified,
            next.googleSub,
            next.planTier,
            next.planExpiresAt,
            next.clubName,
            next.updatedAt,
            next.lastLoginAt,
            id
          )
          .run();

        const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
        const updatedUser = updatedRow ? mapUserRow(updatedRow) : null;
        // If an Admin logged in via Bearer token changed their own password, issue a fresh session token
        const refreshedSessionToken =
          adminAuth.mode === 'admin_bearer' &&
          adminAuth.user &&
          adminAuth.user.id === id &&
          typeof patch.passwordHash === 'string' &&
          updatedUser
            ? createSessionToken(updatedUser, SESSION_REMEMBER_TTL_SEC, env)
            : undefined;

        return jsonResponse({
          ok: true,
          user: updatedUser
            ? adminAuth.mode === 'admin_bearer'
              ? toPublicUser(updatedUser)
              : updatedUser
            : null,
          ...(refreshedSessionToken ? { refreshedSessionToken } : {}),
        });
      }

      // DELETE /api/users/:id (atomic batch across user & tenant-scoped tables)
      if (userMatch && request.method === 'DELETE') {
        await ensureCommercialTables(env.DB);
        const id = decodeURIComponent(userMatch[1]);
        await env.DB.batch([
          env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(id),
          env.DB.prepare('DELETE FROM user_devices WHERE user_id = ?').bind(id),
          env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(id),
          env.DB.prepare('DELETE FROM quota_counters WHERE user_id = ?').bind(id),
          env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
        ]);
        return jsonResponse({ ok: true });
      }

      // GET / PUT / DELETE /api/progress/:userId
      const progMatch = url.pathname.match(/^\/api\/progress\/([^/]+)$/);
      if (progMatch) {
        const userId = decodeURIComponent(progMatch[1]);
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
            .bind(userId)
            .first();
          return jsonResponse({ progress: row ? mapProgressRow(row) : null });
        }
        if (request.method === 'PUT') {
          const p = (await request.json()) as Record<string, unknown>;
          const hasExpected =
            Object.prototype.hasOwnProperty.call(p, 'expectedUpdatedAt') &&
            p.expectedUpdatedAt !== undefined;
          if (
            hasExpected &&
            p.expectedUpdatedAt !== null &&
            typeof p.expectedUpdatedAt !== 'string'
          ) {
            return jsonResponse({ error: 'Tham số expectedUpdatedAt không hợp lệ.' }, 400);
          }
          const expectedUpdatedAt = hasExpected
            ? ((p.expectedUpdatedAt as string | null) ?? null)
            : undefined;
          const requestedMs =
            typeof p.updatedAt === 'string' && Number.isFinite(Date.parse(p.updatedAt))
              ? Date.parse(p.updatedAt)
              : Date.now();
          const prevMs =
            typeof expectedUpdatedAt === 'string' && Number.isFinite(Date.parse(expectedUpdatedAt))
              ? Date.parse(expectedUpdatedAt)
              : 0;
          const nextUpdatedAt = new Date(
            Math.max(requestedMs, prevMs > 0 ? prevMs + 1 : 0)
          ).toISOString();

          if (hasExpected) {
            const writeRes =
              expectedUpdatedAt === null
                ? await env.DB.prepare(
                    `INSERT OR IGNORE INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                  )
                    .bind(
                      userId,
                      p.payloadJson,
                      p.wordsCount || 0,
                      p.examsCount || 0,
                      p.lessonsCount || 0,
                      p.streakCount || 0,
                      p.payloadBytes || 0,
                      nextUpdatedAt
                    )
                    .run()
                : await env.DB.prepare(
                    `UPDATE user_progress
                     SET payload_json = ?,
                         words_count = ?,
                         exams_count = ?,
                         lessons_count = ?,
                         streak_count = ?,
                         payload_bytes = ?,
                         updated_at = ?
                     WHERE user_id = ? AND updated_at = ?`
                  )
                    .bind(
                      p.payloadJson,
                      p.wordsCount || 0,
                      p.examsCount || 0,
                      p.lessonsCount || 0,
                      p.streakCount || 0,
                      p.payloadBytes || 0,
                      nextUpdatedAt,
                      userId,
                      expectedUpdatedAt
                    )
                    .run();

            if (Number(writeRes.meta?.changes ?? 0) !== 1) {
              const currentRow = await env.DB.prepare('SELECT * FROM user_progress WHERE user_id = ?')
                .bind(userId)
                .first();
              const currentProgress = currentRow ? mapProgressRow(currentRow) : null;
              let currentPayload: unknown = null;
              if (currentProgress?.payloadJson) {
                try {
                  currentPayload = JSON.parse(currentProgress.payloadJson);
                } catch {
                  currentPayload = null;
                }
              }
              return jsonResponse(
                {
                  error: 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.',
                  conflict: true,
                  updatedAt: currentProgress?.updatedAt ?? null,
                  payloadJson: currentProgress?.payloadJson ?? null,
                  payload: currentPayload,
                },
                409
              );
            }
          } else {
            await env.DB.prepare(
              `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET
                 payload_json = excluded.payload_json,
                 words_count = excluded.words_count,
                 exams_count = excluded.exams_count,
                 lessons_count = excluded.lessons_count,
                 streak_count = excluded.streak_count,
                 payload_bytes = excluded.payload_bytes,
                 updated_at = excluded.updated_at`
            )
              .bind(
                userId,
                p.payloadJson,
                p.wordsCount || 0,
                p.examsCount || 0,
                p.lessonsCount || 0,
                p.streakCount || 0,
                p.payloadBytes || 0,
                nextUpdatedAt
              )
              .run();
          }
          return jsonResponse({ ok: true, updatedAt: nextUpdatedAt });
        }
        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM user_progress WHERE user_id = ?').bind(userId).run();
          return jsonResponse({ ok: true });
        }
      }

      // POST /api/audit
      if (request.method === 'POST' && url.pathname === '/api/audit') {
        const a = (await request.json()) as Record<string, unknown>;
        await env.DB.prepare(
          `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(a.id, a.actor, a.action, a.target, a.detail, a.createdAt || new Date().toISOString())
          .run();
        return jsonResponse({ ok: true }, 201);
      }

      // GET /api/admin/overview
      if (request.method === 'GET' && url.pathname === '/api/admin/overview') {
        await ensureUsers2faColumns(env.DB);
        const [usersRes, progRes, auditRes] = await Promise.all([
          env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all(),
          env.DB.prepare(
            'SELECT user_id, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at FROM user_progress'
          ).all(),
          env.DB.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all(),
        ]);
        const mappedOverviewUsers = usersRes.results.map(mapUserRow);
        return jsonResponse({
          users:
            adminAuth.mode === 'admin_bearer'
              ? mappedOverviewUsers.map(toPublicUser)
              : mappedOverviewUsers,
          progress: progRes.results.map((r) => ({
            userId: String(r.user_id),
            payloadJson: '',
            wordsCount: Number(r.words_count) || 0,
            examsCount: Number(r.exams_count) || 0,
            lessonsCount: Number(r.lessons_count) || 0,
            streakCount: Number(r.streak_count) || 0,
            payloadBytes: Number(r.payload_bytes) || 0,
            updatedAt: String(r.updated_at),
          })),
          auditLogs: auditRes.results.map((r) => ({
            id: String(r.id),
            actor: String(r.actor),
            action: String(r.action),
            target: String(r.target),
            detail: String(r.detail),
            createdAt: String(r.created_at),
          })),
        });
      }

      // GET / POST / PATCH / DELETE /api/ai-keys (Shared Gemini API Key Pool — Admin only)
      if (url.pathname === '/api/ai-keys' || /^\/api\/ai-keys\/([^/]+)$/.test(url.pathname)) {
        await ensureAiKeysTable(env.DB);

        if (request.method === 'GET' && url.pathname === '/api/ai-keys') {
          const { results } = await env.DB.prepare(
            'SELECT * FROM ai_keys ORDER BY created_at ASC'
          ).all();
          const mapped = results.map(mapAiKeyRow);
          return jsonResponse({
            keys:
              adminAuth.mode === 'admin_bearer'
                ? mapped.map((k) => maskAiKeyRowForBearer(k, env))
                : mapped,
          });
        }

        if (request.method === 'POST' && url.pathname === '/api/ai-keys') {
          const k = (await request.json()) as Record<string, unknown>;
          const now = new Date().toISOString();
          await env.DB.prepare(
            `INSERT INTO ai_keys (id, label, api_key, enabled, last_status, last_latency_ms, last_error, last_checked_at, usage_count, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              k.id,
              k.label,
              k.apiKey,
              k.enabled === false ? 0 : 1,
              k.lastStatus || 'unknown',
              k.lastLatencyMs ?? null,
              k.lastError ?? null,
              k.lastCheckedAt ?? null,
              Number(k.usageCount) || 0,
              k.createdAt || now,
              k.updatedAt || now
            )
            .run();
          cachedAiKeys = null;
          return jsonResponse({ ok: true }, 201);
        }

        const keyMatch = url.pathname.match(/^\/api\/ai-keys\/([^/]+)$/);
        if (keyMatch && request.method === 'PATCH') {
          const id = decodeURIComponent(keyMatch[1]);
          const existing = await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(id).first();
          if (!existing) return jsonResponse({ error: 'AI key not found' }, 404);
          const patch = (await request.json()) as Record<string, unknown>;
          const next = {
            label: patch.label !== undefined ? patch.label : existing.label,
            enabled: typeof patch.enabled === 'boolean' ? (patch.enabled ? 1 : 0) : existing.enabled,
            lastStatus: patch.lastStatus !== undefined ? patch.lastStatus : existing.last_status,
            lastLatencyMs: patch.lastLatencyMs !== undefined ? patch.lastLatencyMs : existing.last_latency_ms,
            lastError: patch.lastError !== undefined ? patch.lastError : existing.last_error,
            lastCheckedAt: patch.lastCheckedAt !== undefined ? patch.lastCheckedAt : existing.last_checked_at,
            usageCount: patch.incrementUsage
              ? (Number(existing.usage_count) || 0) + 1
              : Number(existing.usage_count) || 0,
            updatedAt: patch.updatedAt ?? new Date().toISOString(),
          };
          await env.DB.prepare(
            `UPDATE ai_keys
               SET label = ?, enabled = ?, last_status = ?, last_latency_ms = ?, last_error = ?, last_checked_at = ?, usage_count = ?, updated_at = ?
             WHERE id = ?`
          )
            .bind(
              next.label,
              next.enabled,
              next.lastStatus,
              next.lastLatencyMs,
              next.lastError,
              next.lastCheckedAt,
              next.usageCount,
              next.updatedAt,
              id
            )
            .run();
          cachedAiKeys = null;
          const updated = await env.DB.prepare('SELECT * FROM ai_keys WHERE id = ?').bind(id).first();
          const mappedKey = updated ? mapAiKeyRow(updated) : null;
          return jsonResponse({
            ok: true,
            key: mappedKey
              ? adminAuth.mode === 'admin_bearer'
                ? maskAiKeyRowForBearer(mappedKey, env)
                : mappedKey
              : null,
          });
        }

        if (keyMatch && request.method === 'DELETE') {
          const id = decodeURIComponent(keyMatch[1]);
          await env.DB.prepare('DELETE FROM ai_keys WHERE id = ?').bind(id).run();
          cachedAiKeys = null;
          return jsonResponse({ ok: true });
        }
      }

      // POST / GET /api/ai-usage (Token usage telemetry)
      if (url.pathname === '/api/ai-usage') {
        await ensureAiUsageTable(env.DB);

        if (request.method === 'POST') {
          const ev = (await request.json()) as Record<string, unknown>;
          await env.DB.prepare(
            `INSERT OR REPLACE INTO ai_usage_logs
             (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              ev.id,
              ev.userId,
              ev.username,
              ev.endpoint,
              ev.model,
              Number(ev.promptTokens) || 0,
              Number(ev.completionTokens) || 0,
              Number(ev.totalTokens) || 0,
              Number(ev.latencyMs) || 0,
              ev.createdAt || new Date().toISOString()
            )
            .run();
          return jsonResponse({ ok: true }, 201);
        }

        if (request.method === 'GET') {
          const limit = Math.min(3000, Math.max(50, Number(url.searchParams.get('limit')) || 1500));
          const { results } = await env.DB.prepare(
            'SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT ?'
          )
            .bind(limit)
            .all();
          return jsonResponse({
            events: results.map((r) => ({
              id: String(r.id),
              userId: String(r.user_id),
              username: String(r.username),
              endpoint: String(r.endpoint),
              model: String(r.model),
              promptTokens: Number(r.prompt_tokens) || 0,
              completionTokens: Number(r.completion_tokens) || 0,
              totalTokens: Number(r.total_tokens) || 0,
              latencyMs: Number(r.latency_ms) || 0,
              createdAt: String(r.created_at),
            })),
          });
        }
      }

      // GET / PUT /api/cache/exam-knowledge — Server-to-server D1 cache for extracted transcripts
      if (url.pathname === '/api/cache/exam-knowledge') {
        await ensureExamAiCacheTable(env.DB);
        if (request.method === 'GET') {
          const key = String(url.searchParams.get('key') || '').trim().slice(0, 140);
          if (!key) return jsonResponse({ error: 'Missing cache key' }, 400);
          const row = await env.DB.prepare('SELECT payload_json, updated_at FROM exam_ai_cache WHERE cache_key = ?')
            .bind(key)
            .first<{ payload_json?: string; updated_at?: string }>();
          let value: unknown = null;
          if (row?.payload_json) {
            try {
              value = JSON.parse(String(row.payload_json));
            } catch {
              value = null;
            }
          }
          return jsonResponse({ ok: true, key, value, updatedAt: row?.updated_at || null });
        }
        if (request.method === 'PUT') {
          const body = (await request.json().catch(() => null)) as {
            key?: string;
            kind?: string;
            value?: unknown;
          } | null;
          const key = String(body?.key || '').trim().slice(0, 140);
          const kind = String(body?.kind || 'transcript').trim().slice(0, 32);
          if (!key || !body || body.value === undefined) {
            return jsonResponse({ error: 'Invalid cache payload' }, 400);
          }
          const serialized = JSON.stringify(body.value);
          if (Buffer.byteLength(serialized, 'utf8') > 64 * 1024) {
            return jsonResponse({ error: 'Cache entry exceeds 64KB' }, 413);
          }
          const now = new Date().toISOString();
          await env.DB.prepare(
            `INSERT INTO exam_ai_cache (cache_key, kind, payload_json, updated_at)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(cache_key) DO UPDATE SET
               kind = excluded.kind,
               payload_json = excluded.payload_json,
               updated_at = excluded.updated_at`
          )
            .bind(key, kind, serialized, now)
            .run();
          return jsonResponse({ ok: true, key, updatedAt: now });
        }
      }

      // GET / PUT /api/admin/settings/:key (Admin system settings, e.g. AI daily quota targets)
      const settingMatch = url.pathname.match(/^\/api\/admin\/settings\/([a-zA-Z0-9_.-]{1,64})$/);
      if (settingMatch) {
        await ensureAppSettingsTable(env.DB);
        const settingKey = decodeURIComponent(settingMatch[1]);
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT value_json, updated_at FROM app_settings WHERE key = ?')
            .bind(settingKey)
            .first<{ value_json?: string; updated_at?: string }>();
          let value: unknown = null;
          if (row?.value_json) {
            try {
              value = JSON.parse(String(row.value_json));
            } catch {
              value = null;
            }
          }
          return jsonResponse({ ok: true, key: settingKey, value, updatedAt: row?.updated_at || null });
        }
        if (request.method === 'PUT') {
          const body = (await request.json().catch(() => null)) as { value?: unknown } | null;
          if (!body || body.value === undefined) {
            return jsonResponse({ error: 'Missing setting value' }, 400);
          }
          const now = new Date().toISOString();
          await env.DB.prepare(
            `INSERT INTO app_settings (key, value_json, updated_at)
             VALUES (?, ?, ?)
             ON CONFLICT(key) DO UPDATE SET
               value_json = excluded.value_json,
               updated_at = excluded.updated_at`
          )
            .bind(settingKey, JSON.stringify(body.value), now)
            .run();
          return jsonResponse({ ok: true, key: settingKey, updatedAt: now });
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // 3. COMMERCIAL v3.0 D1 ROUTES (`/api/commercial/*`, 8 TABLES)
      // ═══════════════════════════════════════════════════════════════════════
      if (url.pathname.startsWith('/api/commercial/')) {
        await ensureCommercialTables(env.DB);

        // GET /api/commercial/health
        if (request.method === 'GET' && url.pathname === '/api/commercial/health') {
          const tableNames = [
            'email_otps',
            'user_devices',
            'subscriptions',
            'orders',
            'coupons',
            'quota_counters',
            'question_feedback',
            'waitlist',
          ] as const;
          const counts: Record<string, number> = {};
          for (const tbl of tableNames) {
            const row = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).first<{ cnt?: number }>();
            counts[tbl] = Number(row?.cnt || 0);
          }
          return jsonResponse({ ok: true, schemaVersion: 'v3.0-commercial', tables: counts });
        }

        // POST /api/commercial/otps
        if (request.method === 'POST' && url.pathname === '/api/commercial/otps') {
          const o = (await request.json()) as Record<string, unknown>;
          await env.DB.prepare(
            `INSERT INTO email_otps (id, email, purpose, code_hash, expires_at, attempts, consumed_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              o.id,
              String(o.email || '').trim().toLowerCase(),
              o.purpose,
              o.codeHash,
              o.expiresAt,
              0,
              null,
              o.createdAt || new Date().toISOString()
            )
            .run();
          return jsonResponse({ ok: true }, 201);
        }

        // POST /api/commercial/otps/verify
        if (request.method === 'POST' && url.pathname === '/api/commercial/otps/verify') {
          const body = (await request.json()) as {
            email?: string;
            purpose?: string;
            codeHash?: string;
            maxAttempts?: number;
          };
          const email = String(body.email || '').trim().toLowerCase();
          const purpose = String(body.purpose || 'register');
          const codeHash = String(body.codeHash || '');
          const maxAttempts = Math.max(1, Math.min(10, Number(body.maxAttempts) || 5));
          const latest = await env.DB.prepare(
            `SELECT * FROM email_otps
             WHERE email = ? AND purpose = ? AND consumed_at IS NULL
             ORDER BY created_at DESC LIMIT 1`
          )
            .bind(email, purpose)
            .first();
          if (!latest) return jsonResponse({ ok: false, reason: 'not_found' });
          const nowIso = new Date().toISOString();
          if (String(latest.expires_at) < nowIso) {
            return jsonResponse({ ok: false, reason: 'expired' });
          }
          const attemptsBefore = Number(latest.attempts || 0);
          if (attemptsBefore >= maxAttempts) {
            return jsonResponse({ ok: false, reason: 'too_many_attempts' });
          }
          // Atomic attempt increment BEFORE code comparison to block parallel brute-force race
          const attemptUpdate = await env.DB.prepare(
            `UPDATE email_otps
             SET attempts = attempts + 1
             WHERE id = ? AND consumed_at IS NULL AND attempts < ? AND expires_at >= ?`
          )
            .bind(latest.id, maxAttempts, nowIso)
            .run();
          if (Number(attemptUpdate.meta?.changes || 0) !== 1) {
            const fresh = await env.DB.prepare(
              'SELECT attempts, consumed_at, expires_at FROM email_otps WHERE id = ?'
            )
              .bind(latest.id)
              .first<{ attempts?: number; consumed_at?: string | null; expires_at?: string }>();
            if (!fresh || fresh.consumed_at) {
              return jsonResponse({ ok: false, reason: 'not_found' });
            }
            if (String(fresh.expires_at || '') < nowIso) {
              return jsonResponse({ ok: false, reason: 'expired' });
            }
            return jsonResponse({ ok: false, reason: 'too_many_attempts' });
          }
          if (!timingSafeEqualStr(String(latest.code_hash), codeHash)) {
            return jsonResponse({
              ok: false,
              reason: 'invalid_code',
              attemptsRemaining: Math.max(0, maxAttempts - (attemptsBefore + 1)),
            });
          }
          // Atomic single-use consume to prevent parallel OTP replay
          const consumeUpdate = await env.DB.prepare(
            'UPDATE email_otps SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL'
          )
            .bind(nowIso, latest.id)
            .run();
          if (Number(consumeUpdate.meta?.changes || 0) !== 1) {
            return jsonResponse({ ok: false, reason: 'not_found' });
          }
          return jsonResponse({ ok: true, id: latest.id });
        }

        // GET / PUT / DELETE /api/commercial/devices/:userId
        const devMatch = url.pathname.match(/^\/api\/commercial\/devices\/([^/]+)$/);
        if (devMatch) {
          const userId = decodeURIComponent(devMatch[1]);
          if (request.method === 'GET') {
            const { results } = await env.DB.prepare(
              'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
            )
              .bind(userId)
              .all();
            return jsonResponse({
              devices: results.map((r) => ({
                id: String(r.id),
                userId: String(r.user_id),
                deviceLabel: String(r.device_label),
                browser: String(r.browser),
                os: String(r.os),
                sessionVersion: r.session_version ? String(r.session_version) : null,
                lastActiveAt: String(r.last_active_at),
                createdAt: String(r.created_at),
              })),
            });
          }
          if (request.method === 'PUT') {
            const body = (await request.json()) as Record<string, unknown>;
            const deviceId = String(body.id || '').trim().slice(0, 64);
            if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
            const maxDevices = Math.max(1, Math.min(5, Number(body.maxDevices) || 2));
            const now = new Date().toISOString();
            await env.DB.prepare(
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
                deviceId,
                userId,
                body.deviceLabel || 'Trình duyệt Web',
                body.browser || 'Trình duyệt Web',
                body.os || 'Máy tính',
                body.sessionVersion || null,
                now,
                body.createdAt || now
              )
              .run();
            const { results } = await env.DB.prepare(
              'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
            )
              .bind(userId)
              .all();
            let evictedDevice: Record<string, unknown> | undefined;
            if (results.length > maxDevices) {
              const toEvict = results.slice(maxDevices);
              for (const ev of toEvict) {
                await env.DB.prepare('UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ?')
                  .bind(now, ev.id, userId)
                  .run();
              }
              evictedDevice = {
                id: String(toEvict[0].id),
                userId: String(toEvict[0].user_id),
                deviceLabel: String(toEvict[0].device_label),
                browser: String(toEvict[0].browser),
                os: String(toEvict[0].os),
                lastActiveAt: String(toEvict[0].last_active_at),
                createdAt: String(toEvict[0].created_at),
              };
            }
            const activeRows = results.slice(0, maxDevices).map((r) => ({
              id: String(r.id),
              userId: String(r.user_id),
              deviceLabel: String(r.device_label),
              browser: String(r.browser),
              os: String(r.os),
              lastActiveAt: String(r.last_active_at),
              createdAt: String(r.created_at),
            }));
            return jsonResponse({ ok: true, devices: activeRows, ...(evictedDevice ? { evictedDevice } : {}) });
          }
          if (request.method === 'DELETE') {
            const deviceId = String(url.searchParams.get('deviceId') || '').trim();
            if (!deviceId) return jsonResponse({ error: 'Missing deviceId' }, 400);
            const now = new Date().toISOString();
            await env.DB.prepare('UPDATE user_devices SET revoked_at = ? WHERE id = ? AND user_id = ?')
              .bind(now, deviceId, userId)
              .run();
            const { results } = await env.DB.prepare(
              'SELECT * FROM user_devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC'
            )
              .bind(userId)
              .all();
            return jsonResponse({
              ok: true,
              devices: results.map((r) => ({
                id: String(r.id),
                userId: String(r.user_id),
                deviceLabel: String(r.device_label),
                browser: String(r.browser),
                os: String(r.os),
                lastActiveAt: String(r.last_active_at),
                createdAt: String(r.created_at),
              })),
            });
          }
        }

        // GET / POST /api/commercial/subscriptions
        if (url.pathname === '/api/commercial/subscriptions') {
          if (request.method === 'GET') {
            const userId = url.searchParams.get('userId');
            const stmt = userId
              ? env.DB.prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC').bind(userId)
              : env.DB.prepare('SELECT * FROM subscriptions ORDER BY created_at DESC LIMIT 200');
            const { results } = await stmt.all();
            return jsonResponse({ subscriptions: results });
          }
          if (request.method === 'POST') {
            const s = (await request.json()) as Record<string, unknown>;
            const now = new Date().toISOString();
            await env.DB.batch([
              env.DB.prepare(
                `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, club_name, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).bind(
                s.id,
                s.userId,
                normalizePlanTier(s.planTier),
                s.status || 'active',
                s.startedAt || now,
                s.expiresAt || null,
                s.sourceOrderId || null,
                s.clubName || null,
                s.createdAt || now,
                now
              ),
              env.DB.prepare(
                'UPDATE users SET plan_tier = ?, plan_expires_at = ?, club_name = ?, updated_at = ? WHERE id = ?'
              ).bind(
                normalizePlanTier(s.planTier),
                s.expiresAt || null,
                s.clubName || null,
                now,
                s.userId
              ),
            ]);
            return jsonResponse({ ok: true }, 201);
          }
        }

        // GET / POST /api/commercial/orders & GET / PATCH /api/commercial/orders/:orderCode
        if (url.pathname === '/api/commercial/orders') {
          if (request.method === 'GET') {
            const userId = url.searchParams.get('userId');
            const stmt = userId
              ? env.DB.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').bind(userId)
              : env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 300');
            const { results } = await stmt.all();
            return jsonResponse({ orders: results });
          }
          if (request.method === 'POST') {
            const o = (await request.json()) as Record<string, unknown>;
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, coupon_code, status, payment_provider, provider_tx_id, checkout_url, qr_code, paid_at, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
              .bind(
                o.id,
                String(o.orderCode),
                o.userId,
                o.planTier,
                Number(o.durationDays) || 30,
                Number(o.amountVnd) || 0,
                Number(o.discountVnd) || 0,
                Number(o.finalAmountVnd) || 0,
                o.couponCode || null,
                o.status || 'pending',
                o.paymentProvider || 'payos',
                o.providerTxId || null,
                o.checkoutUrl || null,
                o.qrCode || null,
                o.paidAt || null,
                o.createdAt || now,
                now
              )
              .run();
            return jsonResponse({ ok: true }, 201);
          }
        }

        const orderMatch = url.pathname.match(/^\/api\/commercial\/orders\/([^/]+)$/);
        if (orderMatch) {
          const orderCode = decodeURIComponent(orderMatch[1]);
          if (request.method === 'GET') {
            const row = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?').bind(orderCode).first();
            return jsonResponse({ order: row || null });
          }
          if (request.method === 'PATCH') {
            const patch = (await request.json()) as Record<string, unknown>;
            const existing = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?').bind(orderCode).first();
            if (!existing) return jsonResponse({ error: 'Order not found' }, 404);
            const now = new Date().toISOString();
            const onlyIfStatus =
              typeof patch.onlyIfStatus === 'string' && patch.onlyIfStatus.trim()
                ? patch.onlyIfStatus.trim()
                : null;
            const nextStatus = patch.status ?? existing.status;
            const nextProviderTxId =
              patch.providerTxId !== undefined ? patch.providerTxId : existing.provider_tx_id;
            const nextCheckoutUrl =
              patch.checkoutUrl !== undefined ? patch.checkoutUrl : existing.checkout_url;
            const nextQrCode =
              patch.qrCode !== undefined ? patch.qrCode : existing.qr_code;
            const nextPaidAt =
              patch.paidAt !== undefined ? patch.paidAt : existing.paid_at;

            const updateResult = onlyIfStatus
              ? await env.DB.prepare(
                  `UPDATE orders
                     SET status = ?, provider_tx_id = ?, checkout_url = ?, qr_code = ?, paid_at = ?, updated_at = ?
                   WHERE order_code = ? AND status = ?`
                )
                  .bind(
                    nextStatus,
                    nextProviderTxId,
                    nextCheckoutUrl,
                    nextQrCode,
                    nextPaidAt,
                    now,
                    orderCode,
                    onlyIfStatus
                  )
                  .run()
              : await env.DB.prepare(
                  `UPDATE orders
                     SET status = ?, provider_tx_id = ?, checkout_url = ?, qr_code = ?, paid_at = ?, updated_at = ?
                   WHERE order_code = ?`
                )
                  .bind(
                    nextStatus,
                    nextProviderTxId,
                    nextCheckoutUrl,
                    nextQrCode,
                    nextPaidAt,
                    now,
                    orderCode
                  )
                  .run();

            const transitioned = Number(updateResult.meta?.changes ?? 0) === 1;
            const updated = await env.DB.prepare('SELECT * FROM orders WHERE order_code = ?').bind(orderCode).first();
            return jsonResponse({ ok: true, transitioned, order: updated });
          }
        }

        // GET / POST /api/commercial/coupons & POST /api/commercial/coupons/:code/redeem
        if (url.pathname === '/api/commercial/coupons') {
          if (request.method === 'GET') {
            const code = url.searchParams.get('code');
            if (code) {
              const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?')
                .bind(code.trim().toUpperCase())
                .first();
              return jsonResponse({ coupon: row || null });
            }
            const { results } = await env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
            return jsonResponse({ coupons: results });
          }
          if (request.method === 'POST') {
            const c = (await request.json()) as Record<string, unknown>;
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT OR REPLACE INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, expires_at, created_by, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
              .bind(
                String(c.code || '').trim().toUpperCase(),
                c.kind,
                Number(c.discountValue) || 0,
                c.grantPlanTier || null,
                c.grantDurationDays ? Number(c.grantDurationDays) : null,
                c.clubName || null,
                Math.max(1, Number(c.maxUses) || 1),
                Number(c.usedCount) || 0,
                c.active === false ? 0 : 1,
                c.expiresAt || null,
                c.createdBy || 'admin',
                c.createdAt || now
              )
              .run();
            return jsonResponse({ ok: true }, 201);
          }
        }

        const redeemMatch = url.pathname.match(/^\/api\/commercial\/coupons\/([^/]+)\/redeem$/);
        if (redeemMatch && request.method === 'POST') {
          const code = decodeURIComponent(redeemMatch[1]).trim().toUpperCase();
          const nowIso = new Date().toISOString();
          const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
          if (!row) return jsonResponse({ ok: false, error: 'Mã ưu đãi không tồn tại.' }, 404);
          if (!Number(row.active)) return jsonResponse({ ok: false, error: 'Mã ưu đãi đã tạm ngưng.' }, 400);
          if (row.expires_at && String(row.expires_at) < nowIso) {
            return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết hạn.' }, 400);
          }
          if (Number(row.used_count) >= Number(row.max_uses)) {
            return jsonResponse({ ok: false, error: 'Mã ưu đãi đã hết lượt sử dụng.' }, 409);
          }
          const updateResult = await env.DB.prepare(
            `UPDATE coupons
                SET used_count = used_count + 1
              WHERE code = ?
                AND active = 1
                AND used_count < max_uses
                AND (expires_at IS NULL OR expires_at >= ?)`
          )
            .bind(code, nowIso)
            .run();
          if (Number(updateResult.meta?.changes ?? 0) !== 1) {
            return jsonResponse({ ok: false, error: 'Mã đã hết lượt hoặc không còn hiệu lực.' }, 409);
          }
          const updated = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first();
          return jsonResponse({ ok: true, coupon: updated });
        }

        // GET / POST /api/commercial/quota
        if (url.pathname === '/api/commercial/quota') {
          if (request.method === 'GET') {
            const userId = String(url.searchParams.get('userId') || '').trim();
            const periodKey = String(url.searchParams.get('periodKey') || '').trim();
            const metric = String(url.searchParams.get('metric') || 'tutor_turns').trim();
            if (!userId || !periodKey) return jsonResponse({ error: 'Missing userId or periodKey' }, 400);
            const row = await env.DB.prepare(
              'SELECT used_count, updated_at FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
            )
              .bind(userId, periodKey, metric)
              .first<{ used_count?: number; updated_at?: string }>();
            return jsonResponse({
              ok: true,
              usedCount: Number(row?.used_count || 0),
              updatedAt: row?.updated_at || null,
            });
          }
          if (request.method === 'POST') {
            const q = (await request.json()) as {
              userId?: string;
              periodKey?: string;
              metric?: string;
              delta?: number;
              maxLimit?: number;
            };
            const userId = String(q.userId || '').trim();
            const periodKey = String(q.periodKey || '').trim();
            const metric = String(q.metric || 'tutor_turns').trim();
            const delta = Math.max(1, Number(q.delta) || 1);
            if (!userId || !periodKey) {
              return jsonResponse({ error: 'Missing userId or periodKey' }, 400);
            }
            if (typeof q.maxLimit === 'number' && Number.isFinite(q.maxLimit)) {
              const atomic = await consumeQuotaAtomicD1(env.DB, {
                userId,
                periodKey,
                metric,
                delta,
                maxLimit: Math.max(0, Math.floor(q.maxLimit)),
              });
              return jsonResponse({
                ok: true,
                consumed: atomic.consumed,
                usedCount: atomic.usedCount,
              });
            }
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(user_id, period_key, metric) DO UPDATE SET
                 used_count = quota_counters.used_count + excluded.used_count,
                 updated_at = excluded.updated_at`
            )
              .bind(userId, periodKey, metric, delta, now)
              .run();
            const row = await env.DB.prepare(
              'SELECT used_count FROM quota_counters WHERE user_id = ? AND period_key = ? AND metric = ?'
            )
              .bind(userId, periodKey, metric)
              .first<{ used_count?: number }>();
            return jsonResponse({
              ok: true,
              consumed: true,
              usedCount: Number(row?.used_count || delta),
            });
          }
        }

        // GET / POST / PATCH /api/commercial/question-feedback
        if (url.pathname === '/api/commercial/question-feedback') {
          if (request.method === 'GET') {
            const status = url.searchParams.get('status');
            const stmt = status
              ? env.DB.prepare('SELECT * FROM question_feedback WHERE status = ? ORDER BY created_at DESC LIMIT 200').bind(status)
              : env.DB.prepare('SELECT * FROM question_feedback ORDER BY created_at DESC LIMIT 200');
            const { results } = await stmt.all();
            return jsonResponse({ items: results });
          }
          if (request.method === 'POST') {
            const fb = (await request.json()) as Record<string, unknown>;
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO question_feedback (id, user_id, username, exam_id, exam_title, question_id, question_number, reason, note, status, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
            )
              .bind(
                fb.id,
                fb.userId || null,
                fb.username || 'anonymous',
                fb.examId,
                fb.examTitle || null,
                fb.questionId || null,
                Number(fb.questionNumber) || 0,
                fb.reason || 'other',
                fb.note || '',
                fb.createdAt || now
              )
              .run();
            return jsonResponse({ ok: true }, 201);
          }
          if (request.method === 'PATCH') {
            const patch = (await request.json()) as { id?: string; status?: string; resolvedBy?: string };
            if (!patch.id) return jsonResponse({ error: 'Missing feedback id' }, 400);
            const now = new Date().toISOString();
            await env.DB.prepare(
              'UPDATE question_feedback SET status = ?, resolved_by = ?, resolved_at = ? WHERE id = ?'
            )
              .bind(patch.status || 'resolved', patch.resolvedBy || 'admin', now, patch.id)
              .run();
            return jsonResponse({ ok: true });
          }
        }

        // GET / POST /api/commercial/waitlist
        if (url.pathname === '/api/commercial/waitlist') {
          if (request.method === 'GET') {
            const { results } = await env.DB.prepare(
              'SELECT * FROM waitlist ORDER BY created_at DESC LIMIT 500'
            ).all();
            return jsonResponse({ items: results });
          }
          if (request.method === 'POST') {
            const w = (await request.json()) as Record<string, unknown>;
            const email = String(w.email || '').trim().toLowerCase();
            if (!email) return jsonResponse({ error: 'Missing email' }, 400);
            const now = new Date().toISOString();
            await env.DB.prepare(
              `INSERT INTO waitlist (id, email, full_name, target_track, source, created_at)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(email) DO UPDATE SET
                 full_name = CASE WHEN excluded.full_name != '' THEN excluded.full_name ELSE waitlist.full_name END,
                 target_track = excluded.target_track`
            )
              .bind(
                w.id,
                email,
                String(w.fullName || '').trim(),
                String(w.targetTrack || 'toeic_600').trim(),
                String(w.source || 'landing').trim(),
                w.createdAt || now
              )
              .run();
            return jsonResponse({ ok: true }, 201);
          }
        }
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Internal D1 Worker error' },
        500
      );
    }
  },

  async scheduled(event: unknown, env: Env): Promise<void> {
    const rawDirectUrl = String(env.APP_RECONCILE_URL || '').trim();
    const rawOrigin = String(env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
    const candidateUrl = rawDirectUrl || (rawOrigin ? `${rawOrigin}/api/billing/reconcile` : '');
    const cronSecret = String(env.CRON_SECRET || '').trim();
    if (!candidateUrl || !cronSecret) {
      return;
    }
    let targetUrl: string;
    try {
      const parsed = new URL(candidateUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
      targetUrl = parsed.toString();
    } catch {
      console.error('[wordnest-d1-api cron] Invalid reconcile URL configured');
      return;
    }

    const cronExpr =
      typeof event === 'object' && event !== null && 'cron' in event
        ? String((event as { cron?: unknown }).cron || '*/5 * * * *')
        : '*/5 * * * *';

    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'X-WordNest-Cron-Secret': cronSecret,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      const snippet = (await res.text().catch(() => '')).slice(0, 200);
      if (!res.ok) {
        console.error(
          `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile failed HTTP ${res.status}: ${snippet}`
        );
        return;
      }
      console.log(`[wordnest-d1-api cron:${cronExpr}] PayOS reconcile OK: ${snippet}`);
    } catch (err) {
      console.error(
        `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  },
};

export default worker;
