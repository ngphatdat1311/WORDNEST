import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function extractEnvVarNames(sourceCode: string): Set<string> {
  const names = new Set<string>();
  const re = /process\.env\.([A-Z][A-Z0-9_]+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(sourceCode)) !== null) {
    names.add(match[1]);
  }
  return names;
}

test('T10-01: Production env template & handbook match actual server code env vars 100%', () => {
  const envTemplate = readRepoFile('docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md');
  const handbook = readRepoFile('docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md');
  const envExample = readRepoFile('.env.example');
  const wranglerToml = readRepoFile('cloudflare/d1-worker/wrangler.toml');

  // 1. Extract real env vars from critical production modules
  const googleStartVars = extractEnvVarNames(readRepoFile('src/app/api/auth/google/start/route.ts'));
  const googleCbVars = extractEnvVarNames(readRepoFile('src/app/api/auth/google/callback/route.ts'));
  const googleProviderVars = extractEnvVarNames(readRepoFile('src/app/api/auth/providers/route.ts'));
  const resendVars = extractEnvVarNames(readRepoFile('src/lib/email-resend.server.ts'));
  const payosVars = extractEnvVarNames(readRepoFile('src/lib/payos.server.ts'));
  const authDbVars = extractEnvVarNames(readRepoFile('src/lib/auth-db.server.ts'));
  const keyPoolVars = extractEnvVarNames(readRepoFile('src/lib/gemini-key-pool.server.ts'));
  const serverCacheVars = extractEnvVarNames(readRepoFile('src/lib/server-cache.ts'));
  const reconcileVars = extractEnvVarNames(readRepoFile('src/app/api/billing/reconcile/route.ts'));

  // Cross-check each critical production env var exists in BOTH code and ENV_PRODUCTION_TEMPLATE.md
  const codeToTemplateChecks: Array<{ varName: string; codeSet: Set<string>; sourceLabel: string }> = [
    { varName: 'GOOGLE_CLIENT_ID', codeSet: googleStartVars, sourceLabel: 'google/start' },
    { varName: 'GOOGLE_CLIENT_SECRET', codeSet: googleStartVars, sourceLabel: 'google/start' },
    { varName: 'GOOGLE_CLIENT_ID', codeSet: googleCbVars, sourceLabel: 'google/callback' },
    { varName: 'GOOGLE_CLIENT_SECRET', codeSet: googleCbVars, sourceLabel: 'google/callback' },
    { varName: 'GOOGLE_CLIENT_ID', codeSet: googleProviderVars, sourceLabel: 'auth/providers' },
    { varName: 'GOOGLE_CLIENT_SECRET', codeSet: googleProviderVars, sourceLabel: 'auth/providers' },
    { varName: 'RESEND_API_KEY', codeSet: resendVars, sourceLabel: 'email-resend.server.ts' },
    { varName: 'WORDNEST_EMAIL_FROM', codeSet: resendVars, sourceLabel: 'email-resend.server.ts' },
    { varName: 'PAYOS_CLIENT_ID', codeSet: payosVars, sourceLabel: 'payos.server.ts' },
    { varName: 'PAYOS_API_KEY', codeSet: payosVars, sourceLabel: 'payos.server.ts' },
    { varName: 'PAYOS_CHECKSUM_KEY', codeSet: payosVars, sourceLabel: 'payos.server.ts' },
    { varName: 'WORDNEST_ENABLE_2K_TEST_SKU', codeSet: payosVars, sourceLabel: 'payos.server.ts' },
    { varName: 'WORDNEST_AUTH_MODE', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'WORDNEST_D1_WORKER_URL', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'WORDNEST_D1_API_SECRET', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'WORDNEST_SESSION_SECRET', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'WORDNEST_SECRETS_ENC_KEY', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'WORDNEST_ADMIN_PASSWORD', codeSet: authDbVars, sourceLabel: 'auth-db.server.ts' },
    { varName: 'GEMINI_API_KEY', codeSet: keyPoolVars, sourceLabel: 'gemini-key-pool.server.ts' },
    { varName: 'GEMINI_API_KEYS', codeSet: keyPoolVars, sourceLabel: 'gemini-key-pool.server.ts' },
    { varName: 'TRUSTED_PROXY_HEADER', codeSet: serverCacheVars, sourceLabel: 'server-cache.ts' },
    { varName: 'WORDNEST_CRON_SECRET', codeSet: reconcileVars, sourceLabel: 'billing/reconcile' },
  ];

  for (const item of codeToTemplateChecks) {
    assert.ok(
      item.codeSet.has(item.varName),
      `Expected ${item.varName} to be read by ${item.sourceLabel}`
    );
    assert.ok(
      envTemplate.includes(`${item.varName}=`),
      `ENV_PRODUCTION_TEMPLATE.md must declare ${item.varName}=`
    );
    assert.ok(
      envExample.includes(`${item.varName}=`),
      `.env.example must declare ${item.varName}=`
    );
  }

  // 2. Assert ZERO stale/misnamed env vars in templates & handbook
  const forbiddenNames = [
    'GOOGLE_OAUTH_CLIENT_ID',
    'GOOGLE_OAUTH_CLIENT_SECRET',
    'RESEND_FROM_EMAIL',
    'wordnest-d1-worker.',
  ];
  for (const stale of forbiddenNames) {
    assert.equal(
      envTemplate.includes(stale),
      false,
      `ENV_PRODUCTION_TEMPLATE.md must NOT contain stale identifier "${stale}"`
    );
    assert.equal(
      handbook.includes(stale),
      false,
      `FOUNDER_LAUNCH_HANDBOOK.md must NOT contain stale identifier "${stale}"`
    );
    assert.equal(
      envExample.includes(stale),
      false,
      `.env.example must NOT contain stale identifier "${stale}"`
    );
  }

  // 3. Verify Worker name in wrangler.toml matches sample URL in ENV_PRODUCTION_TEMPLATE & Handbook
  const workerNameMatch = wranglerToml.match(/^name\s*=\s*"([^"]+)"/m);
  assert.ok(workerNameMatch, 'wrangler.toml must declare worker name');
  const workerName = workerNameMatch[1];
  assert.equal(workerName, 'wordnest-d1-api');
  assert.ok(
    envTemplate.includes(`https://${workerName}.<ten-tai-khoan>.workers.dev`),
    `ENV_PRODUCTION_TEMPLATE.md worker URL must match wrangler name "${workerName}"`
  );
  assert.ok(
    handbook.includes(`https://${workerName}.<ten-tai-khoan>.workers.dev`),
    `FOUNDER_LAUNCH_HANDBOOK.md worker URL must match wrangler name "${workerName}"`
  );

  // 4. Verify Founder Launch Handbook covers D1 database_id & Wrangler secrets for Cron
  for (const requiredSnippet of [
    'database_id',
    'wrangler secret put WORKER_SECRET',
    'wrangler secret put CRON_SECRET',
    'wrangler secret put APP_RECONCILE_URL',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'WORDNEST_EMAIL_FROM',
    'WORDNEST_ENABLE_2K_TEST_SKU',
  ]) {
    assert.ok(
      handbook.includes(requiredSnippet),
      `FOUNDER_LAUNCH_HANDBOOK.md missing required operational step: ${requiredSnippet}`
    );
  }
});

test('T10-14: D1 Worker configures 5-minute Cron Trigger & scheduled() handler reconciles PayOS safely', async () => {
  const wranglerToml = readRepoFile('cloudflare/d1-worker/wrangler.toml');
  assert.match(
    wranglerToml,
    /\[triggers\][\s\S]*crons\s*=\s*\[\s*"\*\/5 \* \* \* \*"\s*\]/,
    'wrangler.toml must configure [triggers] with crons = ["*/5 * * * *"]'
  );
  assert.equal(typeof worker.scheduled, 'function', 'D1 Worker must export scheduled() handler');

  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method?: string; headers: Record<string, string> }> = [];
  const dummyDb = {} as Parameters<typeof worker.scheduled>[1]['DB'];

  try {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const hdrs = new Headers(init?.headers);
      const headerMap: Record<string, string> = {};
      hdrs.forEach((v, k) => {
        headerMap[k.toLowerCase()] = v;
      });
      calls.push({ url, method: init?.method, headers: headerMap });
      return new Response(JSON.stringify({ ok: true, checked: 2, rescued: 1, expired: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    // Case 1: Unconfigured env -> safe no-op (zero outbound requests)
    await worker.scheduled({ cron: '*/5 * * * *' }, { DB: dummyDb, WORKER_SECRET: 'test-worker-secret' });
    assert.equal(calls.length, 0, 'scheduled() must no-op when CRON_SECRET / reconcile URL are missing');

    // Case 2: APP_RECONCILE_URL + CRON_SECRET -> POST with X-WordNest-Cron-Secret
    await worker.scheduled(
      { cron: '*/5 * * * *' },
      {
        DB: dummyDb,
        WORKER_SECRET: 'test-worker-secret',
        APP_RECONCILE_URL: 'https://app.wordnest.vn/api/billing/reconcile',
        CRON_SECRET: 'cron-secret-123456',
      }
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://app.wordnest.vn/api/billing/reconcile');
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].headers['x-wordnest-cron-secret'], 'cron-secret-123456');

    // Case 3: APP_ORIGIN fallback -> appends /api/billing/reconcile cleanly
    await worker.scheduled(
      { cron: '*/5 * * * *' },
      {
        DB: dummyDb,
        WORKER_SECRET: 'test-worker-secret',
        APP_ORIGIN: 'https://app.wordnest.vn/',
        CRON_SECRET: 'cron-secret-origin',
      }
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, 'https://app.wordnest.vn/api/billing/reconcile');
    assert.equal(calls[1].method, 'POST');
    assert.equal(calls[1].headers['x-wordnest-cron-secret'], 'cron-secret-origin');

    // Case 4: Upstream network failure -> handled gracefully without throwing
    globalThis.fetch = (async () => {
      throw new Error('simulated transient network error');
    }) as typeof fetch;
    await assert.doesNotReject(async () => {
      await worker.scheduled(
        { cron: '*/5 * * * *' },
        {
          DB: dummyDb,
          WORKER_SECRET: 'test-worker-secret',
          APP_RECONCILE_URL: 'https://app.wordnest.vn/api/billing/reconcile',
          CRON_SECRET: 'cron-secret-123456',
        }
      );
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('T10-03: scripts/e2e-verify.mjs is updated for v3.0.0 TOEIC-First commercial flow', () => {
  const e2eScript = readRepoFile('scripts/e2e-verify.mjs');

  // Obsolete v2 assertions must be gone
  assert.equal(
    e2eScript.includes('Login gate must NOT expose any public Sign-Up button'),
    false,
    'e2e-verify.mjs must no longer forbid public Sign-Up on LoginGate'
  );
  assert.equal(
    e2eScript.includes('ETS TOEIC 2024 — Reading'),
    false,
    'e2e-verify.mjs must no longer open third-party ETS TOEIC 2024 exams'
  );
  assert.equal(
    e2eScript.includes('Kèm 1-1 IELTS Speaking & Writing'),
    false,
    'e2e-verify.mjs must no longer assert IELTS Speaking studio when IELTS track is hidden by default'
  );

  // Required v3.0.0 commercial & TOEIC-First checks must be present
  for (const expected of [
    '/gioi-thieu',
    '/bang-gia',
    '/chinh-sach-bao-mat',
    '/dieu-khoan',
    '/chinh-sach-hoan-tien',
    '/sitemap.xml',
    '/robots.txt',
    '/api/drive-media',
    '/api/billing/sandbox-confirm',
    'auth-tab-register',
    'WordNest TOEIC 450',
  ]) {
    assert.ok(
      e2eScript.includes(expected),
      `scripts/e2e-verify.mjs missing required v3.0.0 check: ${expected}`
    );
  }
});
