import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/d1-worker/src/index.ts';
import { createSessionToken as createWorkerSessionToken } from '../cloudflare/d1-worker/src/helpers.ts';
import type { Env, ExecutionContext } from '../cloudflare/d1-worker/src/types.ts';
import { detectPlanTierSwitch } from '../src/lib/shared-payos-core.ts';
import { resolveEffectivePlanTierCore } from '../src/lib/shared-entitlements-core.ts';
import { startOrderPollingLoop } from '../src/lib/entitlement-sync.ts';

function createMockD1(sqlite: DatabaseSync): Env['DB'] {
  const makeStatement = (sql: string, bound: unknown[] = []) => ({
    bind(...params: unknown[]) {
      return makeStatement(sql, params);
    },
    async first<T = Record<string, unknown>>(): Promise<T | null> {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bound as Array<string | number | null | Uint8Array>));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bound as Array<string | number | null | Uint8Array>));
      return { results: rows as T[] };
    },
    async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bound as Array<string | number | null | Uint8Array>));
      return { success: true, meta: { changes: Number(info.changes || 0) } };
    },
  });

  return {
    prepare(sql: string) {
      return makeStatement(sql, []);
    },
    async batch(statements: Array<ReturnType<typeof makeStatement>>) {
      const out = [];
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) {
          out.push(await s.run());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  } as unknown as Env['DB'];
}

function setupBillingWorkerFixture() {
  const sqlite = new DatabaseSync(':memory:');
  const schemaPath = path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql');
  sqlite.exec(fs.readFileSync(schemaPath, 'utf8'));

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO users (id, username, email, display_name, password_hash, role, plan_tier, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'learner', 'free', 0, ?, ?)`
    )
    .run('usr_p5_learner', 'p5learner@wordnest.vn', 'p5learner@wordnest.vn', 'P5 Learner', 'scrypt$fake$hash', now, now);

  sqlite
    .prepare(
      `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
       VALUES (?, ?, 'Test Device', 'Chrome', 'Linux', ?, ?)`
    )
    .run('dev_p5_1', 'usr_p5_learner', now, now);

  const env = {
    DB: createMockD1(sqlite),
    WORKER_SECRET: 'test-worker-secret-p5-0123456789abcdef',
    SESSION_SECRET: 'test-session-secret-p5-0123456789abcdef',
    SECRETS_ENC_KEY: 'test-secrets-enc-key-32chars-min-ok',
  } as unknown as Env;
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;

  const userRow = {
    id: 'usr_p5_learner',
    username: 'p5learner@wordnest.vn',
    displayName: 'P5 Learner',
    role: 'learner' as const,
    passwordHash: 'scrypt$fake$hash',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpSecret: null,
    totpRecoveryHashes: [],
    email: 'p5learner@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'free' as const,
    planExpiresAt: null,
    clubName: null,
    adminScopes: null,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return { sqlite, env, ctx, userRow };
}

describe('Prompt 5/10 — Business, PayOS Billing & Entitlement Hardening', () => {
  it('BILL-001 (P1): Worker POST /public/billing/checkout enforces featureFlags.enablePayosCheckout === false', async () => {
    const { sqlite, env, ctx, userRow } = setupBillingWorkerFixture();
    const now = new Date().toISOString();
    sqlite
      .prepare('INSERT OR REPLACE INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)')
      .run('system_config_v1', JSON.stringify({ featureFlags: { enablePayosCheckout: false } }), now);

    const token = await createWorkerSessionToken(userRow, 3600, env, 'dev_p5_1');
    const req = new Request('https://worker.test/public/billing/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ skuId: 'pro_month' }),
    });
    const res = await worker.fetch(req, env, ctx);
    assert.equal(res.status, 503, 'Disabled PayOS checkout flag must return HTTP 503 on Worker');
    const json = (await res.json()) as { code?: string };
    assert.equal(json.code, 'CHECKOUT_DISABLED');
  });

  it('BILL-002 (P1): detectPlanTierSwitch guards self_study -> club, marks pro -> club as downgrade, and omits raw parameter names', () => {
    const futureExp = new Date(Date.now() + 200 * 86400_000).toISOString();

    const ssToClub = detectPlanTierSwitch('self_study', futureExp, 'club');
    assert.equal(ssToClub.requiresConfirmation, true, 'self_study -> club must require confirmation');
    assert.equal(ssToClub.warningCode, 'PLAN_SWITCH_CONFIRMATION_REQUIRED');
    assert.ok(
      ssToClub.warningMessage && !ssToClub.warningMessage.includes('confirmPlanSwitch'),
      'Must not leak raw param name'
    );

    const proToClub = detectPlanTierSwitch('pro', futureExp, 'club');
    assert.equal(proToClub.requiresConfirmation, true);
    assert.equal(proToClub.kind, 'cross_tier_switch', 'pro -> club must be cross_tier_switch');
    assert.ok(proToClub.warningMessage && !proToClub.warningMessage.includes('confirmPlanSwitch'));
  });

  it('BILL-004 (P2): Worker PATCH /api/commercial/orders/:orderCode blocks paid -> pending reversion (409)', async () => {
    const { sqlite, env, ctx } = setupBillingWorkerFixture();
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at, paid_at)
         VALUES ('ord_p5_1', '1234567890', 'usr_p5_learner', 'pro', 30, 69000, 0, 69000, 'paid', 'payos', ?, ?, ?)`
      )
      .run(now, now, now);

    const req = new Request('https://worker.test/api/commercial/orders/1234567890', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-WordNest-Worker-Secret': env.WORKER_SECRET!,
      },
      body: JSON.stringify({ status: 'pending' }),
    });
    const res = await worker.fetch(req, env, ctx);
    assert.equal(res.status, 409, 'Reverting a paid order to pending must be rejected with HTTP 409');
  });

  it('BILL-005 (P2): resolveEffectivePlanTierCore fails closed on malformed/expired planExpiresAt & redeem-club enforces 16KB body cap', async () => {
    assert.equal(
      resolveEffectivePlanTierCore({
        role: 'learner',
        planTier: 'pro',
        planExpiresAt: 'not-a-valid-date',
      }),
      'free',
      'Malformed planExpiresAt must fail closed to free'
    );
    assert.equal(
      resolveEffectivePlanTierCore({
        role: 'learner',
        planTier: 'pro',
        planExpiresAt: '2020-01-01T00:00:00.000Z',
      }),
      'free',
      'Expired planExpiresAt must resolve to free'
    );

    const { env, ctx, userRow } = setupBillingWorkerFixture();
    const token = await createWorkerSessionToken(userRow, 3600, env, 'dev_p5_1');
    const req = new Request('https://worker.test/public/billing/redeem-club', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code: 'A'.repeat(20_000) }),
    });
    const res = await worker.fetch(req, env, ctx);
    assert.equal(res.status, 413, 'Oversized redeem-club payload must return HTTP 413');
  });

  it('BILL-008 & BILL-009 (P2): startOrderPollingLoop stops after maxDurationMs & useAppUpdater has zero AbortSignal.any()', async () => {
    let noticeText: string | null = null;
    const ctrl = startOrderPollingLoop({
      orderCode: '9999999999',
      baseDelayMs: 5,
      maxDurationMs: 1,
      fetchImpl: (async () =>
        new Response(JSON.stringify({ order: { status: 'pending' } }), { status: 200 })) as typeof fetch,
      onPaid: () => {},
      onTerminalError: () => {},
      onAuthExpired: () => {},
      onNotice: (n) => {
        noticeText = n;
      },
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(ctrl.isStopped(), true, 'Polling loop must auto-stop after maxDurationMs');
    assert.ok(noticeText && String(noticeText).includes('tạm dừng'), 'Must show clear timeout notice');

    const updaterSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/shell/useAppUpdater.ts'),
      'utf8'
    );
    assert.ok(!updaterSrc.includes('AbortSignal.any('), 'useAppUpdater.ts must not call AbortSignal.any(');
  });
});
