import type { AdminScope } from '../../../src/lib/admin-rbac.ts';
import type {
  SharedPlanTier,
  SharedSessionPayload,
  SharedTwoFactorChallengePayload,
  SharedUserRole,
} from '../../../src/lib/shared-auth-core.ts';
import {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_UTIL_GEMINI_MODELS,
  GEMINI_TTS_MODEL,
  UTIL_SCOPE_MAX_OUTPUT_TOKENS,
} from '../../../src/lib/ai-models.ts';
import {
  GEMINI_PROXY_MAX_PER_MIN_ADMIN,
  GEMINI_PROXY_MAX_PER_MIN_LEARNER,
  GEMINI_PROXY_RATE_WINDOW_MS,
  SHARED_TIER_LIMITS,
} from '../../../src/lib/shared-entitlements-core.ts';

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

export interface R2Range {
  offset?: number;
  length?: number;
  suffix?: number;
}

export interface R2Object {
  key: string;
  size: number;
  etag?: string;
  httpMetadata?: {
    contentType?: string;
  };
}

export interface R2ObjectBody extends R2Object {
  body: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2Bucket {
  head(key: string): Promise<R2Object | null>;
  get(key: string, options?: { range?: R2Range }): Promise<R2ObjectBody | null>;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface Env {
  DB: D1Database;
  /** Optional Private R2 bucket for paid WordNest exam assets (D3 / GATE-W2B). */
  EXAM_ASSETS?: R2Bucket;
  WORKER_SECRET: string;
  SESSION_SECRET?: string;
  SECRETS_ENC_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_ORIGIN?: string;
  /** Dedicated PayOS return/cancel base URL (MR-34). Never falls back to APP_ORIGIN. */
  PAYOS_RETURN_BASE_URL?: string;
  APP_RECONCILE_URL?: string;
  CRON_SECRET?: string;
  PAYOS_CLIENT_ID?: string;
  PAYOS_API_KEY?: string;
  PAYOS_CHECKSUM_KEY?: string;
  /** Optional Resend key & sender address for instant payment receipt emails from Worker webhook/cron. */
  RESEND_API_KEY?: string;
  WORDNEST_EMAIL_FROM?: string;
  WORDNEST_ENABLE_2K_TEST_SKU?: string;
  /** When '1' or 'true', PUT /public/progress rejects omitted expectedUpdatedAt with HTTP 400 (MR-07 / D6). */
  STRICT_PROGRESS_CAS?: string;
  /** Optional runtime override for provisional progress payload byte cap (MR-15 / D9). */
  MAX_PROGRESS_BYTES?: string;
  /** Emergency maintenance/updating mode kill-switch (`maintenance` | `updating` | `1` | `true`). */
  WORDNEST_MAINTENANCE_MODE?: string;
  WORDNEST_MAINTENANCE_TITLE?: string;
  WORDNEST_MAINTENANCE_MESSAGE?: string;
  WORDNEST_MAINTENANCE_ETA?: string;
  /** Optional Telegram Bot credentials for zero-cost Founder Ops alerts (B3). */
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export type PlanTier = SharedPlanTier;

export interface UserRow {
  id: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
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
  adminScopes: AdminScope[] | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface AiKeyRow {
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

export interface DeviceRow {
  id: string;
  userId: string;
  deviceLabel: string;
  browser: string;
  os: string;
  lastActiveAt: string;
  createdAt: string;
}

export type SessionPayload = SharedSessionPayload;
export type TwoFactorChallengePayload = SharedTwoFactorChallengePayload;

export type BearerAuthResult =
  | { ok: true; user: UserRow; payload: SessionPayload }
  | { ok: false; status: number; error: string; deviceEvicted?: boolean };

export type AdminAuthResult =
  | { ok: true; mode: 'secret'; user?: undefined; payload?: undefined }
  | { ok: true; mode: 'admin_bearer'; user: UserRow; payload: SessionPayload }
  | { ok: false; status: number; error: string };

// Provisional progress payload byte cap pending D9 live D1 row/export measurement (MR-15).
export const PROVISIONAL_MAX_PROGRESS_BYTES = 900 * 1024; // 900 KB
export const MAX_PROGRESS_BYTES = PROVISIONAL_MAX_PROGRESS_BYTES;
export const MAX_PROGRESS_BYTES_UPPER_BOUND = 5 * 1024 * 1024; // 5 MB ceiling (parity with Next.js auth-storage.server.ts)

export function resolveMaxProgressBytes(env?: Pick<Env, 'MAX_PROGRESS_BYTES'>): number {
  const parsed = Number(env?.MAX_PROGRESS_BYTES);
  if (Number.isFinite(parsed) && parsed >= 1024 && parsed <= MAX_PROGRESS_BYTES_UPPER_BOUND) {
    return Math.floor(parsed);
  }
  return PROVISIONAL_MAX_PROGRESS_BYTES;
}

export const LOGIN_WINDOW_MS = 5 * 60 * 1000;
export const ORDER_POLL_WINDOW_MS = 60 * 1000;
export const MAX_LOGIN_FAILURES = 12;
export const MAX_USERNAME_LOGIN_FAILURES = 20;
export const MAX_IP_LOGIN_FAILURES = 24;
export const MAX_2FA_FAILURES = 6;
export const MAX_OTP_VERIFY_PER_WINDOW = 20;
export const MAX_ORDER_POLL_PER_WINDOW = 60;
export const MAX_PUBLIC_CHECKOUT_PER_WINDOW = 10;
export const MAX_WEBHOOK_PAYOS_PER_WINDOW = 120;
export const WEBHOOK_PAYOS_WINDOW_MS = 60 * 1000;
export const MAX_PAYOS_WEBHOOK_BYTES = 32 * 1024; // 32 KB
export const PAYOS_ORPHAN_NOT_FOUND_GRACE_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_PUBLIC_WAITLIST_PER_WINDOW = 10;
export const MAX_PUBLIC_FEEDBACK_PER_WINDOW = 15;
export const MAX_PUBLIC_REDEEM_CLUB_PER_WINDOW = 10;
export const MAX_RATE_KEYS = 5000;
export const ALLOWED_QUOTA_METRICS = new Set(['tutor_turns', 'aoede_turns', 'sw_grades']);
export const ALLOWED_FEEDBACK_REASONS = new Set([
  'wrong_answer',
  'typo_display',
  'audio_image_mismatch',
  'other',
]);
export const MAX_GEMINI_PROXY_BYTES = 4 * 1024 * 1024; // 4 MB (DoS cap; routes short-circuit HTTP 413 cleanly — AI-06)
export {
  GEMINI_PROXY_RATE_WINDOW_MS,
  GEMINI_PROXY_MAX_PER_MIN_LEARNER,
  GEMINI_PROXY_MAX_PER_MIN_ADMIN,
};
export const GEMINI_TTS_MODEL_NAME = GEMINI_TTS_MODEL;
export { ALLOWED_GEMINI_MODELS, ALLOWED_UTIL_GEMINI_MODELS, UTIL_SCOPE_MAX_OUTPUT_TOKENS };
// Derived directly from `src/lib/shared-entitlements-core.ts` (SSOT — MR-25 / D4).
export const WORKER_GEMINI_PROXY_LIMITS: Record<
  PlanTier,
  { textLimit: number; ttsLimit: number; period: 'day' | 'month' }
> = {
  free: {
    textLimit: SHARED_TIER_LIMITS.free.textLimit,
    ttsLimit: SHARED_TIER_LIMITS.free.ttsLimit,
    period: SHARED_TIER_LIMITS.free.period,
  },
  self_study: {
    textLimit: SHARED_TIER_LIMITS.self_study.textLimit,
    ttsLimit: SHARED_TIER_LIMITS.self_study.ttsLimit,
    period: SHARED_TIER_LIMITS.self_study.period,
  },
  pro: {
    textLimit: SHARED_TIER_LIMITS.pro.textLimit,
    ttsLimit: SHARED_TIER_LIMITS.pro.ttsLimit,
    period: SHARED_TIER_LIMITS.pro.period,
  },
  club: {
    textLimit: SHARED_TIER_LIMITS.club.textLimit,
    ttsLimit: SHARED_TIER_LIMITS.club.ttsLimit,
    period: SHARED_TIER_LIMITS.club.period,
  },
};
