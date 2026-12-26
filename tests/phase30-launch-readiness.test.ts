import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

test('Phase 30 Launch Readiness: package.json is v3.0.0 with commercial scripts and CHANGELOG updated', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
    scripts: Record<string, string>;
  };
  assert.equal(pkg.version, '3.0.0');
  assert.ok(pkg.scripts['verify:commercial']);
  assert.ok(pkg.scripts['upload:r2']);
  assert.ok(pkg.scripts['build:commercial']);

  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  assert.ok(changelog.includes('## [3.0.0]'));
});

test('Phase 30 Launch Readiness: ENV_PRODUCTION_TEMPLATE.md and Founder Launch Handbook are complete', () => {
  const envEx = fs.readFileSync(
    path.join(ROOT, 'docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md'),
    'utf8'
  );
  for (const key of [
    'COMMERCIAL_BUILD=true',
    'NEXT_PUBLIC_COMMERCIAL_BUILD=true',
    'NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn',
    'WORDNEST_D1_WORKER_URL',
    'RESEND_API_KEY',
    'GOOGLE_OAUTH_CLIENT_ID',
    'PAYOS_CLIENT_ID',
    'PAYOS_CHECKSUM_KEY',
    'NEXT_PUBLIC_SENTRY_DSN',
    'NEXT_PUBLIC_POSTHOG_KEY',
  ]) {
    assert.ok(envEx.includes(key), `Missing ${key} in .env.production.example`);
  }

  const handbook = fs.readFileSync(
    path.join(ROOT, 'docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md'),
    'utf8'
  );
  assert.ok(handbook.includes('wordnest.vn'));
  assert.ok(handbook.includes('media.wordnest.vn'));
  assert.ok(handbook.includes('2.000đ'));
  assert.ok(handbook.includes('COMMERCIAL_BUILD=true'));
  assert.ok(handbook.includes('upload:r2'));
});
