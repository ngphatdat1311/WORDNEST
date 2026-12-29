#!/usr/bin/env node
/**
 * WordNest Reusable Staging Smoke & Isolation Verification Script
 *
 * 100% read-only / non-destructive by default. Never exposes secret values.
 *
 * Usage:
 *   npm run smoke:staging
 *   STAGING_WEB_URL=https://staging.wordnest.io.vn npm run smoke:staging
 */
import assert from 'node:assert/strict';

const DEFAULT_STAGING_WORKER_URL = 'https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev';
const WORKER_URL = (process.env.STAGING_WORKER_URL || DEFAULT_STAGING_WORKER_URL).replace(/\/+$/, '');
const WEB_URL = (process.env.STAGING_WEB_URL || '').trim().replace(/\/+$/, '');

// Hard safety guard: refuse to target Production endpoints
if (
  /^https:\/\/(www\.)?wordnest\.io\.vn$/i.test(WEB_URL) ||
  /^https:\/\/api\.wordnest\.io\.vn$/i.test(WORKER_URL) ||
  /^https:\/\/wordnest-d1-api\.wordnest-phatdat\.workers\.dev$/i.test(WORKER_URL)
) {
  console.error('REFUSED: smoke:staging must NEVER target Production endpoints.');
  process.exit(1);
}

let passed = 0;
let failed = 0;

async function runCheck(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`FAIL: ${name} -> ${msg}`);
  }
}

async function main() {
  console.log(`=== WordNest Staging Smoke Verification ===`);
  console.log(`Worker Target: ${WORKER_URL}`);
  console.log(`Web Target:    ${WEB_URL || '(not set — running Worker-only checks)'}\n`);

  // 1. Staging Worker /health
  await runCheck('Staging Worker GET /health returns 200 with D1 + R2 bound', async () => {
    const res = await fetch(`${WORKER_URL}/health`, { signal: AbortSignal.timeout(10_000) });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const body = await res.json();
    assert.equal(body.ok, true, 'health.ok must be true');
    assert.equal(body.db, 'ok', 'health.db must be ok');
    assert.equal(body.r2Bound, true, 'health.r2Bound must be true');
    assert.equal(body.cloudGateway, true, 'health.cloudGateway must be true');
  });

  // 2. Staging Worker PayOS return page exists (not 404)
  await runCheck('Staging Worker GET /public/billing/return returns 200 HTML (no 404)', async () => {
    const res = await fetch(`${WORKER_URL}/public/billing/return?status=PAID&orderCode=0`, {
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const ct = res.headers.get('content-type') || '';
    assert.ok(ct.includes('text/html'), `Expected text/html, got ${ct}`);
  });

  // 3. Staging Worker rejects unauthenticated internal API & private R2 access
  await runCheck('Staging Worker rejects unauthenticated POST /api/commercial/quota with 401', async () => {
    const res = await fetch(`${WORKER_URL}/api/commercial/quota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'smoke', periodKey: '2026-12-29', metric: 'tutor_turns' }),
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(res.status, 401, `Expected 401, got ${res.status}`);
  });

  await runCheck('Staging Worker rejects unauthenticated Private R2 asset request with 401', async () => {
    const res = await fetch(`${WORKER_URL}/api/assets/exams-latex/toeic-ai-450-t2-rc.tex`, {
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(res.status, 401, `Expected 401, got ${res.status}`);
  });

  // 4. Optional Staging Web Frontend checks (when STAGING_WEB_URL is deployed & provided)
  if (WEB_URL) {
    await runCheck('Staging Web GET /api/health returns 200 commercialBuild=true', async () => {
      const res = await fetch(`${WEB_URL}/api/health`, { signal: AbortSignal.timeout(10_000) });
      assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
      const body = await res.json();
      assert.equal(body.ok, true);
      assert.equal(body.commercialBuild, true);
    });

    await runCheck('Staging Web /robots.txt disallows search engine indexing', async () => {
      const res = await fetch(`${WEB_URL}/robots.txt`, { signal: AbortSignal.timeout(10_000) });
      assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
      const text = await res.text();
      assert.ok(/Disallow:\s*\//i.test(text), `robots.txt must disallow indexing on staging: ${text}`);
    });

    await runCheck('Staging Web blocks third-party copyrighted asset URL with 404', async () => {
      const res = await fetch(`${WEB_URL}/exams-latex/toeic-ets-2024-rc-t1.tex`, {
        signal: AbortSignal.timeout(10_000),
      });
      assert.equal(res.status, 404, `Expected 404 for third-party asset, got ${res.status}`);
    });

    await runCheck('Staging Web /api/auth/providers points webAuthUrl to Staging origin', async () => {
      const res = await fetch(`${WEB_URL}/api/auth/providers`, { signal: AbortSignal.timeout(10_000) });
      assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
      const body = await res.json();
      assert.equal(body.cloudGatewayMode, false, 'Web Staging must NOT be in cloudGatewayMode');
      assert.ok(
        String(body.webAuthUrl || '').startsWith(WEB_URL),
        `webAuthUrl (${body.webAuthUrl}) must start with ${WEB_URL}`
      );
    });

    await runCheck('Staging Web rejects unauthenticated /api/exam-pack-asset with 401', async () => {
      const res = await fetch(
        `${WEB_URL}/api/exam-pack-asset?path=${encodeURIComponent('exams-latex/toeic-ai-450-t2-lc.tex')}`,
        { signal: AbortSignal.timeout(10_000) }
      );
      assert.equal(res.status, 401, `Expected 401, got ${res.status}`);
    });
  }

  console.log(`\n=== STAGING SMOKE SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
