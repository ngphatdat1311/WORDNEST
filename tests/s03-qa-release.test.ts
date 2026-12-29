import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('S03 QA & Release Engineering Hardening', () => {
  it('QA-01: verify-toeic-validity.mjs fails closed without ffprobe in --strict mode, removes hardcoded user path, and CI installs ffmpeg', () => {
    const toeicScript = fs.readFileSync(
      path.join(REPO_ROOT, 'scripts/verify-toeic-validity.mjs'),
      'utf8'
    );
    assert.equal(
      toeicScript.includes('/home/nguyendat/'),
      false,
      'Must not hardcode developer home path in verify-toeic-validity.mjs'
    );
    assert.match(toeicScript, /ffprobeDurationSec === null && strictMode/);

    const ciYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
    assert.match(ciYml, /apt-get install -y -qq ffmpeg/);
    assert.match(ciYml, /npx tsc -p cloudflare\/d1-worker\/tsconfig\.json --noEmit/);
    assert.match(ciYml, /npm run preflight:prod/);
    assert.match(ciYml, /npm run build:commercial/);

    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    assert.match(pkg.scripts['verify:toeic'], /--experimental-strip-types/);
    assert.match(pkg.scripts['build:commercial'], /^node -e /);
  });

  it('QA-02: .vercelignore excludes .env*, private exam assets & internal exams-manifest.json; vercel.json enforces build:commercial', () => {
    const vercelIgnore = fs.readFileSync(path.join(REPO_ROOT, '.vercelignore'), 'utf8');
    for (const pattern of [
      '.env*',
      '!.env.example',
      '/src/server-data/exam-assets/',
      'public/exams-manifest.json',
      '/.wrangler/',
      '/.next/',
      '/node_modules/',
    ]) {
      assert.ok(vercelIgnore.includes(pattern), `Missing .vercelignore pattern: ${pattern}`);
    }

    const vercelJson = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8')
    ) as { buildCommand?: string };
    assert.equal(vercelJson.buildCommand, 'npm run build:commercial');
  });

  it('QA-03: build.yml publish-release verifies Windows, Linux & macOS installers exist before un-drafting', () => {
    const buildYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/build.yml'), 'utf8');
    assert.match(buildYml, /gh release view "\$TAG_NAME".*--json assets/);
    assert.match(buildYml, /Missing Windows \.exe installer/);
    assert.match(buildYml, /Missing Linux installer/);
    assert.match(buildYml, /Missing macOS \.dmg\/\.zip installer/);
  });

  it('QA-08 & QA-10: electron/main.js guards optional electron-updater & publish-exam-pack fails closed on missing assets', () => {
    const mainJs = fs.readFileSync(path.join(REPO_ROOT, 'electron/main.js'), 'utf8');
    assert.match(mainJs, /try\s*\{\s*\(\{\s*autoUpdater\s*\}\s*=\s*require\('electron-updater'\)\)/);

    const publishScript = fs.readFileSync(
      path.join(REPO_ROOT, 'scripts/publish-exam-pack.mjs'),
      'utf8'
    );
    assert.match(publishScript, /Refusing to publish OTA pack with/);
  });
});
