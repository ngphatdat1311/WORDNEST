import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  listOrderedMigrations,
  validateMigrationArgs,
} from '../scripts/d1-safe-migrate.mjs';
import { verifySqlDumpInDisposableSqlite } from '../scripts/d1-backup-verify.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('P8: d1-safe-migrate enforces explicit env, matching UUID, and production confirmation lock', () => {
  assert.throws(
    () => validateMigrationArgs(['--env', 'staging']),
    /Missing or invalid --database-id/i
  );
  assert.throws(
    () =>
      validateMigrationArgs([
        '--env',
        'staging',
        '--database-id',
        '20dd9b84-efe0-415e-a7c5-df4c22466609',
      ]),
    /does not match wrangler\.toml \[staging\]/i
  );
  assert.throws(
    () =>
      validateMigrationArgs([
        '--env',
        'production',
        '--database-id',
        '20dd9b84-efe0-415e-a7c5-df4c22466609',
      ]),
    /requires explicit --confirm-production-migration/i
  );
  // Production with matching UUID AND explicit --confirm-production-migration passes dry-run validation
  const validProd = validateMigrationArgs([
    '--env',
    'production',
    '--database-id',
    '20dd9b84-efe0-415e-a7c5-df4c22466609',
    '--confirm-production-migration',
  ]);
  assert.equal(validProd.envName, 'production');
  assert.equal(validProd.dbName, 'wordnest-db');
  assert.equal(validProd.apply, false);

  const validStaging = validateMigrationArgs([
    '--env',
    'staging',
    '--database-id',
    'db1873b6-8fab-49bc-9717-81c20d449872',
  ]);
  assert.equal(validStaging.envName, 'staging');
  assert.equal(validStaging.dbName, 'wordnest-db-staging');
  assert.equal(validStaging.apply, false);

  const ordered = listOrderedMigrations();
  assert.equal(ordered[0].filename, '0002_commercial_v3.sql');
  assert.equal(ordered[ordered.length - 1].filename, '0017_sre_indexes_and_class_lifecycle.sql');
  assert.ok(ordered.length >= 16);
});

test('P8: d1-backup-verify restores schema.sql into disposable SQLite with integrity=ok & 0 FK violations', () => {
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  const report = verifySqlDumpInDisposableSqlite(schemaSql);
  assert.equal(report.ok, true);
  assert.ok(report.tableCount >= 30, `Expected >= 30 tables, got ${report.tableCount}`);
  assert.ok(report.indexCount >= 40, `Expected >= 40 indexes, got ${report.indexCount}`);
  assert.equal(report.mr15RequiresTimeTravelRestore, false);
  assert.equal((report.rowCounts as Record<string, number>).users, 0);
});

test('P8: Worker and Next.js health/observability propagate X-Request-Id and expose testSkuEnabled in internal-health', () => {
  const workerIndex = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/src/index.ts'), 'utf8');
  assert.ok(workerIndex.includes("headers.set('X-Request-Id', requestId)"));
  assert.ok(workerIndex.includes('dispatchWorkerRequest('));

  const adminRoutes = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/src/admin-routes.ts'), 'utf8');
  assert.ok(adminRoutes.includes('testSkuEnabled:'));

  const healthRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/health/route.ts'), 'utf8');
  assert.ok(healthRoute.includes("'X-Request-Id': requestId"));
});

test('P8: CI/CD enforces main-branch ancestry on v* release tags and sets timeout-minutes', () => {
  const buildYml = fs.readFileSync(path.join(ROOT, '.github/workflows/build.yml'), 'utf8');
  assert.ok(
    buildYml.includes('git merge-base --is-ancestor HEAD refs/remotes/origin/main'),
    'build.yml must reject v* tags created off unmerged branches'
  );
  assert.ok(buildYml.includes('timeout-minutes:'));

  const ciYml = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciYml.includes('timeout-minutes:'));
});
