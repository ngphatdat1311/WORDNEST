import { normalizeUsername } from './auth-crypto.server.ts';
import {
  callD1Worker,
  getD1Config,
  getStorageMode,
} from './d1-client.server.ts';

// In-memory brute-force protection for login attempts (bounded to prevent memory DoS)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_FAILURES = 12;
const MAX_USERNAME_LOGIN_FAILURES = 20;
const MAX_IP_LOGIN_FAILURES = 24;
const MAX_LOGIN_RATE_KEYS = 5000;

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

