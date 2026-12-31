import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  GET as getHealth,
  dynamic as healthDynamic,
  runtime as healthRuntime,
} from '../src/app/api/health/route.ts';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('PROD-07: GET /api/health returns HTTP 200 liveness JSON with no-store and zero env secret leaks', async () => {
  assert.equal(healthDynamic, 'force-dynamic');
  assert.equal(healthRuntime, 'nodejs');

  const prevEnv = {
    COMMERCIAL_BUILD: process.env.COMMERCIAL_BUILD,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    PAYOS_CHECKSUM_KEY: process.env.PAYOS_CHECKSUM_KEY,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
  };

  const sentinelSecrets = [
    'SENTINEL_GEMINI_KEY_XYZ_987654',
    'SENTINEL_PAYOS_CHECKSUM_ABC_123456',
    'SENTINEL_D1_SECRET_DEF_654321',
    'SENTINEL_RESEND_KEY_GHI_111222',
    'SENTINEL_SESSION_SECRET_JKL_333444',
  ];

  try {
    process.env.COMMERCIAL_BUILD = 'true';
    process.env.GEMINI_API_KEY = sentinelSecrets[0];
    process.env.PAYOS_CHECKSUM_KEY = sentinelSecrets[1];
    process.env.WORDNEST_D1_API_SECRET = sentinelSecrets[2];
    process.env.RESEND_API_KEY = sentinelSecrets[3];
    process.env.WORDNEST_SESSION_SECRET = sentinelSecrets[4];

    const res = await getHealth(new Request('http://localhost/api/health'));
    assert.equal(res.status, 200);

    const cacheControl = res.headers.get('cache-control') || '';
    assert.ok(cacheControl.includes('no-store'), `Expected no-store Cache-Control, got: ${cacheControl}`);
    assert.ok(cacheControl.includes('max-age=0'), `Expected max-age=0 Cache-Control, got: ${cacheControl}`);

    const rawText = await res.text();
    for (const secret of sentinelSecrets) {
      assert.equal(rawText.includes(secret), false, 'Health response MUST NEVER leak env secrets');
    }

    const body = JSON.parse(rawText) as Record<string, unknown>;
    assert.deepEqual(
      Object.keys(body).sort(),
      ['commercialBuild', 'ok', 'service', 'status', 'timestamp', 'version'],
      'Health response must only expose minimal whitelisted liveness fields'
    );
    assert.equal(body.ok, true);
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'wordnest-web');
    assert.equal(body.version, '3.5.3');
    assert.equal(body.commercialBuild, true);
    assert.equal(typeof body.timestamp, 'string');
    assert.ok(Number.isFinite(Date.parse(body.timestamp as string)), 'timestamp must be a valid ISO string');

    // Also verify commercialBuild reflects false when COMMERCIAL_BUILD !== 'true'
    process.env.COMMERCIAL_BUILD = 'false';
    const devRes = await getHealth(new Request('http://localhost/api/health'));
    assert.equal(devRes.status, 200);
    const devBody = (await devRes.json()) as { commercialBuild: boolean };
    assert.equal(devBody.commercialBuild, false);
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
  }
});

test('PROD-04 / PROD-05 / PROD-07: ENV_PRODUCTION_TEMPLATE.md & FOUNDER_LAUNCH_HANDBOOK.md match wordnest.io.vn, Worker types, Monitoring & DR', () => {
  const envTemplate = readRepoFile('docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md');
  const handbook = readRepoFile('docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md');

  for (const snippet of [
    'wordnest.io.vn',
    'media.wordnest.io.vn',
    'api.wordnest.io.vn',
    'no-reply@wordnest.io.vn',
    'support@wordnest.io.vn',
    '/api/health',
    'WORKER_SECRET',
    'SESSION_SECRET',
    'SECRETS_ENC_KEY',
    'CRON_SECRET',
    'APP_ORIGIN',
    'APP_RECONCILE_URL',
    'PAYOS_CLIENT_ID',
    'PAYOS_API_KEY',
    'PAYOS_CHECKSUM_KEY',
    'PAYOS_RETURN_BASE_URL',
    'RESEND_API_KEY',
    'WORDNEST_EMAIL_FROM',
    'GEMINI_API_KEY',
    'STRICT_PROGRESS_CAS',
    'MAX_PROGRESS_BYTES',
  ]) {
    assert.ok(envTemplate.includes(snippet), `ENV_PRODUCTION_TEMPLATE.md missing: ${snippet}`);
    assert.ok(handbook.includes(snippet), `FOUNDER_LAUNCH_HANDBOOK.md missing: ${snippet}`);
  }

  for (const drSnippet of [
    'wrangler d1 export',
    'wrangler d1 time-travel',
    '/api/admin/export-all',
    'Sentry',
    'PostHog',
    'SPF',
    'DKIM',
    'DMARC',
    '01/01/2027',
    'P0-1',
    'P0-2',
    'P0-3',
  ]) {
    assert.ok(handbook.includes(drSnippet), `FOUNDER_LAUNCH_HANDBOOK.md missing DR/monitoring item: ${drSnippet}`);
  }
});

test('PROD-04 / PROD-08: MASTER_AI_BRIEF, LAUNCH_COMPLETION_TRACKER, PRICING_STRATEGY_REVIEW & README synced to v3.4.0 + Plan 1 SSOT', () => {
  const brief = readRepoFile('docs/launch-playbook/MASTER_AI_BRIEF.md');
  for (const expected of [
    'v3.4.0',
    'wordnest.io.vn',
    'support@wordnest.io.vn',
    'no-reply@wordnest.io.vn',
    'media.wordnest.io.vn',
    'api.wordnest.io.vn',
    '149.000đ/năm',
    '69.000đ/tháng',
    '179.000đ/3 tháng',
    '39.000đ/HV/tháng',
    '149.000đ/4 tháng',
    '300 lượt hỏi sâu 1-1 Cô My/tháng',
    '80 lượt giọng Aoede',
    '10 lượt chấm',
    '150 lượt hỏi Cô My/tháng',
    '30 lượt giọng Aoede/tháng',
    '5 lượt chấm',
    'Chủ dự án xác nhận',
  ]) {
    assert.ok(brief.includes(expected), `MASTER_AI_BRIEF.md missing synced SSOT text: ${expected}`);
  }

  const tracker = readRepoFile('docs/launch-playbook/LAUNCH_COMPLETION_TRACKER.md');
  assert.ok(tracker.includes('v3.4.0'));
  assert.ok(tracker.includes('wordnest.io.vn'));
  assert.ok(tracker.includes('/api/health'));
  assert.ok(tracker.includes('OWNER_ACTION'));

  const pricingReview = readRepoFile('docs/launch-playbook/PRICING_STRATEGY_REVIEW.md');
  assert.ok(
    pricingReview.includes('Mốc lịch sử đối chiếu trước 29/12/2026 (trước khi áp dụng Phương án 1)'),
    'PRICING_STRATEGY_REVIEW.md must clearly label historical Section 1A'
  );
  assert.ok(
    pricingReview.includes('Bảng Tóm Tắt SSOT Hiện Hành — Phương Án 1 Đã Áp Dụng Trong Mã Nguồn (v3.4.0)'),
    'PRICING_STRATEGY_REVIEW.md must include current applied Plan 1 SSOT summary at top'
  );

  const readme = readRepoFile('README.md');
  assert.ok(readme.includes('v3.4.0'), 'README.md must reference v3.4.0');
  assert.equal(readme.includes('v3.2.0'), false, 'README.md must not retain stale v3.2.0 header');
  assert.ok(readme.includes('wordnest.io.vn'), 'README.md must reference canonical domain wordnest.io.vn');
  assert.ok(readme.includes('/api/health'), 'README.md must document /api/health endpoint');
});
