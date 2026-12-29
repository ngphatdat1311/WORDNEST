#!/usr/bin/env node
/**
 * WordNest D1 Backup Export & Disposable Restore Drill Verifier (`npm run db:backup:verify`)
 *
 * 1. Exports target D1 database (defaults to `--env staging`; `--env production` requires
 *    `--confirm-production-export` and is strictly READ-ONLY export).
 * 2. Computes SHA-256 checksum & scans every SQL statement against MR-15 100 KB SQLITE_TOOBIG limit.
 * 3. Restores the SQL dump into a brand-new disposable in-memory SQLite database (`node:sqlite`),
 *    runs `PRAGMA integrity_check` + `PRAGMA foreign_key_check`, and prints verified table/index/row counts.
 * 4. NEVER overwrites or modifies any live remote D1 database.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BACKUPS_DIR = path.join(ROOT, '.backups');

export const MR15_WARN_BYTES = 85 * 1024;
export const MR15_FAIL_BYTES = 95 * 1024;

export function verifySqlDumpInDisposableSqlite(sqlText) {
  const sha256 = crypto.createHash('sha256').update(sqlText, 'utf8').digest('hex');
  const totalBytes = Buffer.byteLength(sqlText, 'utf8');

  // Scan statements for MR-15 100 KB D1 import statement ceiling
  let maxStatementBytes = 0;
  let oversizeCount = 0;
  for (const line of sqlText.split(/\r?\n/)) {
    const lineBytes = Buffer.byteLength(line, 'utf8');
    if (lineBytes > maxStatementBytes) maxStatementBytes = lineBytes;
    if (lineBytes > MR15_FAIL_BYTES) oversizeCount++;
  }

  const db = new DatabaseSync(':memory:');
  try {
    // wrangler d1 export emits tables in sqlite_master order (child tables can precede rebuilt parent tables);
    // disable FK enforcement during dump load, then re-enable and run full PRAGMA foreign_key_check afterward.
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(sqlText);
    db.exec('PRAGMA foreign_keys = ON;');
    const integrityRow = db.prepare('PRAGMA integrity_check;').get();
    const integrity = String(integrityRow?.integrity_check || '');
    assert.equal(integrity.toLowerCase(), 'ok', `Restored SQLite integrity_check failed: ${integrity}`);

    const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
    assert.equal(fkViolations.length, 0, `Restored SQLite has ${fkViolations.length} foreign key violation(s)`);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => String(r.name));
    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_autoindex_%'")
      .all()
      .map((r) => String(r.name));

    const coreTables = [
      'users',
      'orders',
      'subscriptions',
      'user_progress',
      'teacher_classes',
      'chat_conversations',
      'admin_idempotency_keys',
    ];
    const rowCounts = {};
    for (const t of coreTables) {
      if (tables.includes(t)) {
        rowCounts[t] = Number(db.prepare(`SELECT COUNT(*) AS c FROM "${t}"`).get()?.c ?? 0);
      }
    }

    return {
      ok: true,
      sha256,
      totalBytes,
      maxStatementBytes,
      mr15Warn: maxStatementBytes > MR15_WARN_BYTES,
      mr15RequiresTimeTravelRestore: oversizeCount > 0,
      tableCount: tables.length,
      indexCount: indexes.length,
      rowCounts,
    };
  } finally {
    db.close();
  }
}

function findWranglerBin() {
  const cached = '/home/nguyendat/.npm/_npx/32026684e21afda6/node_modules/.bin/wrangler';
  if (fs.existsSync(cached)) return cached;
  return 'npx';
}

async function main() {
  const argv = process.argv.slice(2);
  const envIdx = argv.indexOf('--env');
  const envName = envIdx >= 0 && argv[envIdx + 1] ? argv[envIdx + 1].trim() : 'staging';
  if (envName !== 'staging' && envName !== 'production') {
    throw new Error('Invalid --env: must be staging or production.');
  }
  if (envName === 'production' && !argv.includes('--confirm-production-export')) {
    throw new Error('REFUSED: --env production requires --confirm-production-export (read-only export).');
  }

  const dbName = envName === 'staging' ? 'wordnest-db-staging' : 'wordnest-db';
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputFile = path.join(BACKUPS_DIR, `d1-${envName}-${stamp}.sql`);

  const bin = findWranglerBin();
  const baseArgs = [
    'd1',
    'export',
    dbName,
    '--remote',
    ...(envName === 'staging' ? ['--env', 'staging'] : []),
    '-c',
    'cloudflare/d1-worker/wrangler.toml',
    '--output',
    outputFile,
  ];
  const finalArgs = bin === 'npx' ? ['wrangler', ...baseArgs] : baseArgs;
  console.log(`Exporting D1 (${envName}: ${dbName}) to ${path.relative(ROOT, outputFile)}...`);
  execFileSync(bin, finalArgs, { cwd: ROOT, stdio: 'inherit' });

  const sqlText = fs.readFileSync(outputFile, 'utf8');
  const report = verifySqlDumpInDisposableSqlite(sqlText);
  console.log('\n=== D1 BACKUP & DISPOSABLE RESTORE DRILL REPORT ===');
  console.log(JSON.stringify({ env: envName, dbName, backupFile: path.basename(outputFile), ...report }, null, 2));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
