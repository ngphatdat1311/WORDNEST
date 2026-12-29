/**
 * Prompt 4 — Direct-D1 AI Quota Refund & Electron Desktop OTP Security/UX Regression Suite
 *
 * Covers:
 * - 3A: Worker POST /api/commercial/quota/refund atomic decrement, floor at 0, and 5x concurrent duplicate-refund protection
 * - 3A: Next.js refundQuotaIfConsumed() works in Direct-D1 mode (non-Gateway), prevents double refund, and is no-op in Cloud Gateway mode
 * - 3B: /api/auth/providers returns emailOtpEnabled=false + webAuthUrl in cloud_gateway (Electron Desktop) mode
 * - 3B: register/request-otp & forgot-password/request-otp return 400 DESKTOP_USE_WEB_AUTH in cloud_gateway mode (never expecting RESEND_API_KEY in Electron)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import workerModule from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';
import { refundQuotaIfConsumed } from '../src/lib/ai-quota-guard.server.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve(pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href, context);
    }
    if (specifier.startsWith('@/')) {
      const base = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = base + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base)) {
        for (const ext of ['.ts', '.tsx', '/index.ts']) {
          const full = base + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

function createSqliteD1Mock(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const makeStmt = (sql: string, bound: unknown[] = []) => ({
    bind(...values: unknown[]) {
      return makeStmt(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows };
    },
    async run() {
      const info = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
  });

  return {
    db: {
      prepare(sql: string) {
        return makeStmt(sql);
      },
      async batch<T = unknown>(stmts: ReturnType<D1Database['prepare']>[]) {
        const results: T[] = [];
        for (const st of stmts) {
          results.push((await st.run()) as unknown as T);
        }
        return results;
      },
    },
    sqlite,
  };
}

describe('Prompt 4 — Direct-D1 Quota Refund & Electron Desktop OTP Hardening', () => {
  const prevEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'NEXT_PUBLIC_APP_URL',
    'RESEND_API_KEY',
  ];

  before(() => {
    for (const k of ENV_KEYS) prevEnv[k] = process.env[k];
  });

  after(() => {
    for (const k of ENV_KEYS) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
  });

  it('3A: Worker POST /api/commercial/quota/refund decrements atomically, blocks 5x concurrent duplicate refunds, and floors at 0', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env: Env = { DB: db, WORKER_SECRET: 'p4_worker_secret_1234567890' };
    const ctx = { waitUntil: () => {} };
    const now = new Date().toISOString();

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, plan_tier, created_at, updated_at)
         VALUES ('usr_p4_q', 'p4quota', 'P4 Quota', 'learner', 'h', 'pro', ?, ?)`
      )
      .run(now, now);

    // Pre-consume 2 tutor turns
    sqlite
      .prepare(
        `INSERT INTO quota_counters (user_id, period_key, metric, used_count, updated_at)
         VALUES ('usr_p4_q', '2026-12', 'tutor_turns', 2, ?)`
      )
      .run(now);

    // Fire 5 concurrent refund calls with the SAME refundId -> EXACTLY 1 must decrement (2 -> 1)
    const concurrentResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        workerModule.fetch(
          new Request('https://worker.test/api/commercial/quota/refund', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-wordnest-worker-secret': env.WORKER_SECRET!,
            },
            body: JSON.stringify({
              userId: 'usr_p4_q',
              periodKey: '2026-12',
              metric: 'tutor_turns',
              delta: 1,
              refundId: 'rf_same_turn_001',
            }),
          }),
          env,
          ctx
        )
      )
    );

    const payloads = (await Promise.all(concurrentResponses.map((r) => r.json()))) as Array<{
      ok: boolean;
      refunded: boolean;
      duplicate: boolean;
      usedCount: number;
    }>;

    const refundedCount = payloads.filter((p) => p.refunded).length;
    const duplicateCount = payloads.filter((p) => p.duplicate).length;
    assert.equal(refundedCount, 1, 'Exactly 1 concurrent refund may succeed for the same refundId');
    assert.equal(duplicateCount, 4, 'Remaining 4 concurrent refunds must be marked duplicate');

    const afterOne = sqlite
      .prepare("SELECT used_count FROM quota_counters WHERE user_id = 'usr_p4_q' AND metric = 'tutor_turns'")
      .get() as { used_count: number };
    assert.equal(afterOne.used_count, 1);

    // Refund a distinct failed turn (1 -> 0) and verify floor at 0 on over-refund
    const secondRes = await workerModule.fetch(
      new Request('https://worker.test/api/commercial/quota/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wordnest-worker-secret': env.WORKER_SECRET!,
        },
        body: JSON.stringify({
          userId: 'usr_p4_q',
          periodKey: '2026-12',
          metric: 'tutor_turns',
          delta: 5,
          refundId: 'rf_second_turn_002',
        }),
      }),
      env,
      ctx
    );
    assert.equal(secondRes.status, 200);
    const secondJson = (await secondRes.json()) as { refunded: boolean; usedCount: number };
    assert.equal(secondJson.refunded, true);
    assert.equal(secondJson.usedCount, 0, 'used_count must never drop below 0');

    sqlite.close();
  });

  it('3A: Next.js refundQuotaIfConsumed refunds in Direct-D1 mode, prevents double refund, and is no-op in Cloud Gateway mode', async () => {
    const origFetch = globalThis.fetch;
    let refundCalls = 0;
    let lastBody: Record<string, unknown> | null = null;

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/commercial/quota/refund')) {
        refundCalls += 1;
        lastBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ ok: true, refunded: true, usedCount: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch URL in test: ${url}`);
    }) as typeof fetch;

    try {
      // 1. Direct-D1 mode (non-Gateway): refunds once, second call is idempotent no-op
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = 'https://wordnest-d1-api-staging.example.workers.dev';
      process.env.WORDNEST_D1_API_SECRET = 'p4_secret_1234567890';
      process.env.WORDNEST_CLOUD_URL = '';

      const receipt = {
        userId: 'usr_d1_1',
        periodKey: '2026-12',
        metric: 'tutor_turns' as const,
        delta: 1,
        refundId: 'rf_direct_d1_test',
      };
      const first = await refundQuotaIfConsumed(receipt);
      const second = await refundQuotaIfConsumed(receipt);
      assert.equal(first, true);
      assert.equal(second, false);
      assert.equal(refundCalls, 1, 'Duplicate call on same receipt must NOT hit Worker twice');
      assert.equal((lastBody as Record<string, unknown> | null)?.refundId, 'rf_direct_d1_test');

      // 2. Cloud Gateway mode (Desktop): strict no-op (Worker deducts post-success)
      process.env.WORDNEST_D1_API_SECRET = '';
      process.env.WORDNEST_CLOUD_URL = 'https://wordnest-d1-api-staging.example.workers.dev';
      const gwRes = await refundQuotaIfConsumed({
        userId: 'usr_gw_1',
        periodKey: '2026-12',
        metric: 'tutor_turns',
        delta: 1,
        refundId: 'rf_gw_noop',
      });
      assert.equal(gwRes, false);
      assert.equal(refundCalls, 1, 'Cloud Gateway mode must never call /api/commercial/quota/refund');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('3B: Electron Desktop (cloud_gateway) disables local OTP in /api/auth/providers and returns DESKTOP_USE_WEB_AUTH on OTP routes', async () => {
    const { NextRequest } = await import('next/server');
    const providersRoute = await import('../src/app/api/auth/providers/route.ts');
    const registerOtpRoute = await import('../src/app/api/auth/register/request-otp/route.ts');
    const forgotOtpRoute = await import('../src/app/api/auth/forgot-password/request-otp/route.ts');

    process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
    process.env.WORDNEST_D1_WORKER_URL = '';
    process.env.WORDNEST_D1_API_SECRET = '';
    process.env.WORDNEST_CLOUD_URL = 'https://wordnest-d1-api-staging.example.workers.dev';
    process.env.NEXT_PUBLIC_APP_URL = 'https://staging.wordnest.io.vn';
    process.env.RESEND_API_KEY = '';

    const provRes = await providersRoute.GET(new Request('http://localhost:3000/api/auth/providers'));
    assert.equal(provRes.status, 200);
    const provJson = (await provRes.json()) as {
      emailOtpEnabled: boolean;
      cloudGatewayMode: boolean;
      webAuthUrl: string;
    };
    assert.equal(provJson.emailOtpEnabled, false);
    assert.equal(provJson.cloudGatewayMode, true);
    assert.equal(provJson.webAuthUrl, 'https://staging.wordnest.io.vn/?login=1');

    const regRes = await registerOtpRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/register/request-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
        },
        body: JSON.stringify({ email: 'desktop_user@example.com' }),
      })
    );
    assert.equal(regRes.status, 400);
    const regJson = (await regRes.json()) as { code: string; webAuthUrl: string };
    assert.equal(regJson.code, 'DESKTOP_USE_WEB_AUTH');
    assert.equal(regJson.webAuthUrl, 'https://staging.wordnest.io.vn/?login=1');

    const forgotRes = await forgotOtpRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/forgot-password/request-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
        },
        body: JSON.stringify({ email: 'desktop_user@example.com' }),
      })
    );
    assert.equal(forgotRes.status, 400);
    const forgotJson = (await forgotRes.json()) as { code: string };
    assert.equal(forgotJson.code, 'DESKTOP_USE_WEB_AUTH');

    // Static check that LoginGate renders the Desktop redirect card when !emailOtpEnabled
    const loginGateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/LoginGate.tsx'),
      'utf8'
    );
    assert.match(loginGateSrc, /desktop-web-auth-redirect/);

    // Verify all 7 AI routes wire refundQuotaIfConsumed for Direct-D1 outage safety
    for (const rel of [
      'src/app/api/exam-tutor/route.ts',
      'src/app/api/tutor-companion/route.ts',
      'src/app/api/youtube/transcript/route.ts',
      'src/app/api/ai-coach/route.ts',
      'src/app/api/tutor-stt/route.ts',
      'src/app/api/translate/route.ts',
      'src/app/api/lookup/route.ts',
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      assert.match(src, /refundQuotaIfConsumed/, `${rel} must wire refundQuotaIfConsumed`);
    }
  });
});
