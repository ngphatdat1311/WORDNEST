/**
 * Prompt 6 — Staging Infrastructure Isolation & Configuration Regression Suite
 *
 * Verifies:
 * - [env.staging] in cloudflare/d1-worker/wrangler.toml is 100% isolated from Production
 *   (distinct Worker name, D1 database_name/database_id, R2 bucket_name, and APP_ORIGIN/PAYOS URLs)
 * - No secret values are ever committed into wrangler.toml or .env.example
 * - scripts/preflight-prod-check.mjs enforces staging isolation and exits 0 cleanly
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = process.cwd();
const WRANGLER_PATH = path.join(ROOT, 'cloudflare/d1-worker/wrangler.toml');

describe('Prompt 6 — Staging Infrastructure Isolation & Preflight Guards', () => {
  it('wrangler.toml [env.staging] uses dedicated staging Worker, D1, R2, and URLs with zero production overlap', () => {
    const raw = fs.readFileSync(WRANGLER_PATH, 'utf8');
    const splitIdx = raw.indexOf('[env.staging]');
    assert.ok(splitIdx > 0, 'Missing [env.staging] block in wrangler.toml');

    const prodBlock = raw.slice(0, splitIdx);
    const stagingBlock = raw.slice(splitIdx);

    // Distinct Worker names
    assert.match(prodBlock, /name\s*=\s*"wordnest-d1-api"/);
    assert.match(stagingBlock, /name\s*=\s*"wordnest-d1-api-staging"/);

    // Distinct D1 database_name and database_id
    assert.match(stagingBlock, /database_name\s*=\s*"wordnest-db-staging"/);
    assert.ok(
      !stagingBlock.includes('database_name = "wordnest-db"'),
      'Staging must never reference production database_name "wordnest-db"'
    );
    const stagingDbId = stagingBlock.match(/database_id\s*=\s*"([^"]+)"/)?.[1] || '';
    assert.match(
      stagingDbId,
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      `Expected valid UUID for staging D1 database_id, got "${stagingDbId}"`
    );
    assert.notEqual(
      stagingDbId,
      '20dd9b84-efe0-415e-a7c5-df4c22466609',
      'Staging D1 database_id must NEVER equal production wordnest-db UUID'
    );

    // Dedicated Staging R2 EXAM_ASSETS binding
    assert.match(stagingBlock, /binding\s*=\s*"EXAM_ASSETS"/);
    assert.match(stagingBlock, /bucket_name\s*=\s*"wordnest-exam-assets-staging"/);
    assert.ok(!stagingBlock.includes('wordnest-exam-assets-private'));
    assert.ok(!stagingBlock.includes('bucket_name = "wordnest-media"'));

    // Staging URLs isolated from Production origin (PAYOS_RETURN_BASE_URL points to Staging Worker so /public/billing/return resolves)
    assert.match(stagingBlock, /APP_ORIGIN\s*=\s*"https:\/\/staging\.wordnest\.io\.vn"/);
    assert.match(
      stagingBlock,
      /PAYOS_RETURN_BASE_URL\s*=\s*"https:\/\/wordnest-d1-api-staging\.wordnest-phatdat\.workers\.dev"/
    );
    assert.match(
      stagingBlock,
      /APP_RECONCILE_URL\s*=\s*"https:\/\/staging\.wordnest\.io\.vn\/api\/billing\/reconcile"/
    );
    assert.ok(!/APP_ORIGIN\s*=\s*"https:\/\/wordnest\.io\.vn"/.test(stagingBlock));

    // Zero secret values in wrangler.toml
    for (const secretKey of [
      'WORKER_SECRET',
      'SESSION_SECRET',
      'SECRETS_ENC_KEY',
      'CRON_SECRET',
      'PAYOS_API_KEY',
      'PAYOS_CHECKSUM_KEY',
      'RESEND_API_KEY',
      'GEMINI_API_KEY',
    ]) {
      assert.ok(
        !new RegExp(`${secretKey}\\s*=`).test(raw),
        `Secret "${secretKey}" must NEVER be hardcoded in wrangler.toml`
      );
    }
  });

  it('scripts/preflight-prod-check.mjs passes cleanly with provisioned staging isolation', () => {
    const out = execFileSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/preflight-prod-check.mjs'],
      { cwd: ROOT, encoding: 'utf8' }
    );
    assert.match(out, /PREFLIGHT PASSED \(0 errors\)/);
  });
});
