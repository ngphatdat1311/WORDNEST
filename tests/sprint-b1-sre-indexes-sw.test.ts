import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditChunkPerfBudget } from '../scripts/verify-perf-budget.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('B1-1: D1 migration 0017, schema.sql, and src/schema.ts define all 3 SRE indexes & teacher_classes lifecycle columns', () => {
  const mig17 = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/migrations/0017_sre_indexes_and_class_lifecycle.sql'),
    'utf8'
  );
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  const schemaTs = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/src/schema.ts'), 'utf8');

  const requiredIndexes = [
    'idx_user_devices_last_active',
    'idx_chat_friend_req_status_updated',
    'idx_exam_ai_cache_updated',
  ];

  for (const idx of requiredIndexes) {
    assert.ok(mig17.includes(idx), `0017 migration must define ${idx}`);
    assert.ok(schemaSql.includes(idx), `schema.sql must define ${idx}`);
    assert.ok(schemaTs.includes(idx), `src/schema.ts must define ${idx}`);
  }

  assert.match(mig17, /ALTER TABLE teacher_classes ADD COLUMN expires_at TEXT/i);
  assert.match(mig17, /ALTER TABLE teacher_classes ADD COLUMN status TEXT NOT NULL DEFAULT 'active'/i);

  // Verify live SQLite bootstrap via schema.sql creates all 3 indexes and both columns
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(schemaSql);
    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index'")
      .all()
      .map((r) => String(r.name));
    for (const idx of requiredIndexes) {
      assert.ok(indexes.includes(idx), `SQLite schema.sql missing index ${idx}`);
    }
    const cols = db
      .prepare('PRAGMA table_info(teacher_classes)')
      .all()
      .map((r) => String(r.name));
    assert.ok(cols.includes('expires_at'), 'teacher_classes.expires_at missing');
    assert.ok(cols.includes('status'), 'teacher_classes.status missing');
  } finally {
    db.close();
  }
});

test('B1-2: Worker cron prunes exam_ai_cache (30-day TTL) and index.ts guards ensureAppSettingsTable with module flag', () => {
  const cronTs = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/src/cron.ts'), 'utf8');
  assert.match(cronTs, /DELETE FROM exam_ai_cache WHERE updated_at <= \?/);
  assert.match(cronTs, /30 \* 24 \* 60 \* 60 \* 1000/);

  const indexTs = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/src/index.ts'), 'utf8');
  assert.match(indexTs, /let appSettingsTableEnsured = false;/);
  assert.match(indexTs, /if \(!appSettingsTableEnsured\)/);
});

test('B1-3: Service Worker v4 uses non-blocking event.waitUntil on navigation and preserves private/no-store security', () => {
  const swJs = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert.match(swJs, /const CACHE_NAME = 'wordnest-v3-offline-v4';/);
  assert.doesNotMatch(
    swJs,
    /return putInCache\(navCacheKey, copy\)\.then\(\(\) => res\);/,
    'Navigation handler must NOT block HTML response waiting for putInCache'
  );
  assert.match(
    swJs,
    /event\.waitUntil\(networkFetch\.then\(\(\) => cacheWritePromise\)\.catch\(\(\) => \{\}\)\);/,
    'Navigation handler must offload cache write via event.waitUntil'
  );
  assert.ok(swJs.includes("cc.includes('no-store') || cc.includes('private')"));
  assert.ok(swJs.includes("url.pathname.startsWith('/exams/')"));
  assert.ok(swJs.includes("url.pathname.startsWith('/exam-audio/')"));
});

test('B1-4: ExamStudio.tsx lazy-loads canvas-confetti and stays under 1,600 lines', () => {
  const studioTsx = fs.readFileSync(
    path.join(ROOT, 'src/components/exam/ExamStudio.tsx'),
    'utf8'
  );
  assert.doesNotMatch(
    studioTsx,
    /^import\s+confetti\s+from\s+['"]canvas-confetti['"]/m,
    'ExamStudio.tsx must not statically import canvas-confetti'
  );
  assert.match(
    studioTsx,
    /const\s+\{\s*default:\s*confetti\s*\}\s*=\s*await\s+import\(['"]canvas-confetti['"]\)/,
    'ExamStudio.tsx must dynamically import canvas-confetti on submit'
  );
  const lineCount = studioTsx.split(/\r?\n/).length;
  assert.ok(lineCount < 1600, `ExamStudio.tsx line count (${lineCount}) must stay < 1600`);
});

test('B1-5: CI security audit, Dependabot, perf budget gate, and portable Wrangler invocations', () => {
  const buildYml = fs.readFileSync(path.join(ROOT, '.github/workflows/build.yml'), 'utf8');
  assert.ok(
    buildYml.includes('npm audit --omit=dev --audit-level=high'),
    'build.yml must run npm audit --omit=dev --audit-level=high'
  );

  const ciYml = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.ok(
    ciYml.includes('scripts/verify-perf-budget.mjs'),
    'ci.yml must invoke scripts/verify-perf-budget.mjs after build'
  );

  const dependabotYml = fs.readFileSync(path.join(ROOT, '.github/dependabot.yml'), 'utf8');
  assert.match(dependabotYml, /package-ecosystem:\s*["']?npm["']?/);
  assert.match(dependabotYml, /package-ecosystem:\s*["']?github-actions["']?/);
  assert.match(dependabotYml, /interval:\s*["']?weekly["']?/);

  const backupVerify = fs.readFileSync(path.join(ROOT, 'scripts/d1-backup-verify.mjs'), 'utf8');
  assert.equal(
    backupVerify.includes('/home/nguyendat'),
    false,
    'd1-backup-verify.mjs must not hardcode /home/nguyendat'
  );
  const safeMigrate = fs.readFileSync(path.join(ROOT, 'scripts/d1-safe-migrate.mjs'), 'utf8');
  assert.equal(
    safeMigrate.includes('/home/nguyendat'),
    false,
    'd1-safe-migrate.mjs must not hardcode /home/nguyendat'
  );

  // Verify auditChunkPerfBudget pass & violation behavior on isolated temp directory
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-perf-budget-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'ok-chunk.js'), Buffer.alloc(120 * 1024, 'a'));
    const passReport = auditChunkPerfBudget({ chunksDir: tmpDir, maxKb: 450 });
    assert.equal(passReport.ok, true);
    assert.equal(passReport.violations.length, 0);

    fs.writeFileSync(path.join(tmpDir, 'oversize-chunk.js'), Buffer.alloc(460 * 1024, 'b'));
    const failReport = auditChunkPerfBudget({ chunksDir: tmpDir, maxKb: 450 });
    assert.equal(failReport.ok, false);
    assert.equal(failReport.violations.length, 1);
    assert.equal(failReport.violations[0].file, 'oversize-chunk.js');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
