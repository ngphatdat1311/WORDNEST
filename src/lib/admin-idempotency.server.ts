/**
 * Lightweight Server-Side Idempotency Guard for Sensitive Admin Mutations
 *
 * Prevents accidental double execution when an Admin double-clicks or a flaky network
 * retries a hard-to-reverse request (`DELETE /users/:id`, `DELETE /users/:id/data`,
 * `DELETE /users/:id/devices`, manual plan activation, etc.).
 *
 * Behavior:
 *  - Reads `Idempotency-Key` header (or optional fallback key in body).
 *  - If no key is sent, runs normally (100% backward-compatible).
 *  - If the same `(actorId, actionScope, key)` is currently in-flight → returns `{ status: 'in_flight' }` (HTTP 409).
 *  - If the same key succeeded recently (TTL 120s) → returns cached response `{ status: 'replay', response }`.
 *  - If the previous attempt failed with 4xx/5xx → releases the key so the Admin can fix and retry.
 */

import { callD1Worker, getStorageMode } from './auth/auth-storage.server.ts';

const IDEMPOTENCY_TTL_MS = 2 * 60 * 1000;
const MAX_ENTRIES = 500;

interface IdempotencyEntry {
  state: 'in_flight' | 'completed';
  expiresAt: number;
  statusCode?: number;
  body?: unknown;
}

const store = new Map<string, IdempotencyEntry>();

function pruneExpired(now: number): void {
  for (const [k, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(k);
    }
  }
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

export function extractIdempotencyKey(
  headers: Headers,
  bodyKey?: unknown
): string | null {
  const raw =
    headers.get('idempotency-key') ||
    headers.get('x-idempotency-key') ||
    (typeof bodyKey === 'string' ? bodyKey : '');
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return null;
  return trimmed;
}

export type AdminIdempotencyClaim =
  | {
      kind: 'proceed';
      release: (result?: { ok: boolean; statusCode: number; body: unknown }) => void | Promise<void>;
    }
  | { kind: 'in_flight' }
  | { kind: 'replay'; statusCode: number; body: unknown };

export function claimAdminIdempotency(params: {
  actorId: string;
  scope: string;
  key: string | null;
}): AdminIdempotencyClaim {
  if (!params.key) {
    return { kind: 'proceed', release: () => {} };
  }
  const now = Date.now();
  pruneExpired(now);

  const compositeKey = `${params.actorId}::${params.scope}::${params.key}`;
  const existing = store.get(compositeKey);
  if (existing && existing.expiresAt > now) {
    if (existing.state === 'in_flight') {
      return { kind: 'in_flight' };
    }
    return {
      kind: 'replay',
      statusCode: existing.statusCode ?? 200,
      body: existing.body ?? { ok: true, idempotentReplay: true },
    };
  }

  store.set(compositeKey, {
    state: 'in_flight',
    expiresAt: now + IDEMPOTENCY_TTL_MS,
  });

  let released = false;
  return {
    kind: 'proceed',
    release: (result) => {
      if (released) return;
      released = true;
      if (result && result.ok) {
        store.set(compositeKey, {
          state: 'completed',
          expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
          statusCode: result.statusCode,
          body: result.body,
        });
      } else {
        store.delete(compositeKey);
      }
    },
  };
}

/**
 * Distributed Admin Idempotency Claim:
 * - In `cloudflare_d1` mode, persists the claim atomically in D1 (`admin_idempotency_keys`)
 *   so duplicate manual plan grants or CLB coupon batches are blocked across ALL serverless instances.
 * - In `local_file` mode (or if Worker is unreachable), seamlessly falls back to in-memory `claimAdminIdempotency`.
 */
export async function claimAdminIdempotencyDistributed(params: {
  actorId: string;
  scope: string;
  key: string | null;
}): Promise<AdminIdempotencyClaim> {
  if (!params.key) {
    return { kind: 'proceed', release: () => {} };
  }
  if (getStorageMode() !== 'cloudflare_d1') {
    return claimAdminIdempotency(params);
  }

  const compositeKey = `${params.actorId}::${params.scope}::${params.key}`;
  try {
    const res = await callD1Worker<{
      kind?: 'proceed' | 'in_flight' | 'replay';
      statusCode?: number;
      body?: unknown;
    }>('/api/admin/idempotency/claim', {
      method: 'POST',
      body: JSON.stringify({
        compositeKey,
        actorId: params.actorId,
        scope: params.scope,
        ttlMs: IDEMPOTENCY_TTL_MS,
      }),
    });

    if (res?.kind === 'in_flight') return { kind: 'in_flight' };
    if (res?.kind === 'replay') {
      return {
        kind: 'replay',
        statusCode: typeof res.statusCode === 'number' ? res.statusCode : 200,
        body: res.body ?? { ok: true, idempotentReplay: true },
      };
    }
    if (res?.kind === 'proceed') {
      let released = false;
      return {
        kind: 'proceed',
        release: async (result) => {
          if (released) return;
          released = true;
          try {
            await callD1Worker('/api/admin/idempotency/release', {
              method: 'POST',
              body: JSON.stringify({
                compositeKey,
                ok: Boolean(result?.ok),
                statusCode: result?.statusCode ?? 200,
                body: result?.body,
                ttlMs: IDEMPOTENCY_TTL_MS,
              }),
            });
          } catch {
            // Non-fatal: key expires automatically after IDEMPOTENCY_TTL_MS
          }
        },
      };
    }
  } catch {
    // Fallback to process-local idempotency when Worker endpoint is unavailable
  }
  return claimAdminIdempotency(params);
}

export function __resetAdminIdempotencyForTests(): void {
  store.clear();
}
