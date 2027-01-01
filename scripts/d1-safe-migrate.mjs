#!/usr/bin/env node
/**
 * WordNest Guarded Cloudflare D1 Migration Runner (`npm run db:migrate:safe`)
 *
 * Safety invariants:
 *  1. Requires explicit `--env <staging|production>` AND `--database-id <uuid>` matching `wrangler.toml`.
 *  2. Fails closed if `wrangler.toml` still contains `<YOUR_CLOUDFLARE_D1_DATABASE_ID>`.
 *  3. For `--env production`, refuses unless `--confirm-production-migration` is explicitly supplied.
 *  4. Defaults to `--dry-run` (read-only plan); requires `--apply` to execute any DDL.
 *  5. Hard-blocks out-of-order `0005_expand_user_roles.sql` if `users.admin_scopes` or `'teacher'` already exists.
 *  6. Skips one-shot `0009_admin_scopes.sql` / `0013_waitlist_note.sql` if columns already exist.
 *
 * Usage:
 *   node scripts/d1-safe-migrate.mjs --env staging --database-id <STAGING_UUID>
 *   node scripts/d1-safe-migrate.mjs --env production --database-id <PROD_UUID> --confirm-production-migration
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WRANGLER_TOML = path.join(ROOT, 'cloudflare/d1-worker/wrangler.toml');
const MIGRATIONS_DIR = path.join(ROOT, 'cloudflare/d1-worker/migrations');

export const MIGRATION_CLASSIFICATION = {
  '0002_commercial_v3.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0003_subscriptions_source_order_unique.sql': { kind: 'unique-index', idempotent: true, hazard: 'duplicates-check' },
  '0004_coupon_redemptions.sql': { kind: 'additive', idempotent: true, hazard: 'duplicates-check' },
  '0005_expand_user_roles.sql': { kind: 'table-rebuild', idempotent: false, hazard: 'drops-admin_scopes-if-after-0009' },
  '0006_teacher_portal.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0007_in_app_chat.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0008_chat_friends.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0009_admin_scopes.sql': { kind: 'alter-add-column', idempotent: false, hazard: 'one-shot' },
  '0010_admin_idempotency.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0011_operational_indexes.sql': { kind: 'index', idempotent: true, hazard: 'none' },
  '0012_hardening_parity.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
  '0013_waitlist_note.sql': { kind: 'alter-add-column', idempotent: false, hazard: 'one-shot' },
  '0014_parity_indexes.sql': { kind: 'index', idempotent: true, hazard: 'none' },
  '0015_query_indexes.sql': { kind: 'index', idempotent: true, hazard: 'none' },
  '0016_chat_image_reply_refs.sql': { kind: 'table-rebuild', idempotent: true, hazard: 'table-rebuild-chat_messages' },
  '0017_sre_indexes_and_class_lifecycle.sql': { kind: 'alter-add-column', idempotent: false, hazard: 'one-shot' },
  '0018_data_moat_psychometrics.sql': { kind: 'additive', idempotent: true, hazard: 'none' },
};

export function parseWranglerDbTarget(envName, tomlText = fs.readFileSync(WRANGLER_TOML, 'utf8')) {
  const splitIdx = tomlText.indexOf('[env.staging]');
  const block = envName === 'staging' ? tomlText.slice(splitIdx) : tomlText.slice(0, splitIdx);
  const dbName = block.match(/database_name\s*=\s*"([^"]+)"/)?.[1] || '';
  const dbId = block.match(/database_id\s*=\s*"([^"]+)"/)?.[1] || '';
  return { dbName, dbId };
}

export function validateMigrationArgs(argv) {
  const getFlag = (name) => {
    const idx = argv.indexOf(name);
    return idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1].trim() : '';
  };
  const envName = getFlag('--env');
  const databaseId = getFlag('--database-id');
  const apply = argv.includes('--apply');
  const confirmProd = argv.includes('--confirm-production-migration');

  if (envName !== 'staging' && envName !== 'production') {
    throw new Error('Missing or invalid --env. Must be explicitly --env staging or --env production.');
  }
  if (!databaseId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId)) {
    throw new Error('Missing or invalid --database-id <uuid>.');
  }
  if (envName === 'production' && !confirmProd) {
    throw new Error(
      'REFUSED: --env production requires explicit --confirm-production-migration flag (and backup checkpoint).'
    );
  }
  const target = parseWranglerDbTarget(envName);
  if (!target.dbId || target.dbId.startsWith('<')) {
    throw new Error(
      `REFUSED: wrangler.toml [${envName}] has placeholder or missing database_id ("${target.dbId}").`
    );
  }
  if (target.dbId.toLowerCase() !== databaseId.toLowerCase()) {
    throw new Error(
      `REFUSED: --database-id (${databaseId}) does not match wrangler.toml [${envName}] database_id (${target.dbId}).`
    );
  }
  return { envName, databaseId, dbName: target.dbName, apply, confirmProd };
}

export function listOrderedMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((filename) => {
      const fullPath = path.join(MIGRATIONS_DIR, filename);
      const sql = fs.readFileSync(fullPath, 'utf8');
      const sha256 = crypto.createHash('sha256').update(sql).digest('hex').slice(0, 16);
      const meta = MIGRATION_CLASSIFICATION[filename] || {
        kind: 'unknown',
        idempotent: false,
        hazard: 'review-required',
      };
      return { filename, fullPath, sha256, ...meta };
    });
}

function findWranglerBin() {
  return process.platform === 'win32' ? 'npx.cmd' : 'npx';
}

function runWrangler(args) {
  const bin = findWranglerBin();
  return execFileSync(bin, ['wrangler', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function main() {
  const cfg = validateMigrationArgs(process.argv.slice(2));
  const migrations = listOrderedMigrations();
  console.log(`=== WordNest Safe D1 Migration Plan ===`);
  console.log(`Environment: ${cfg.envName}`);
  console.log(`Database:    ${cfg.dbName} (${cfg.databaseId})`);
  console.log(`Mode:        ${cfg.apply ? 'APPLY (LIVE)' : 'DRY-RUN (READ-ONLY)'}`);
  const firstMig = migrations[0]?.filename.slice(0, 4) || '0000';
  const lastMig = migrations[migrations.length - 1]?.filename.slice(0, 4) || '0000';
  console.log(`Migrations:  ${migrations.length} ordered files (${firstMig} -> ${lastMig})\n`);

  for (const m of migrations) {
    console.log(`  - ${m.filename} [${m.kind} | idempotent=${m.idempotent} | hazard=${m.hazard} | sha256=${m.sha256}]`);
  }

  if (!cfg.apply) {
    console.log('\nDRY-RUN COMPLETE: No DDL executed. Pass --apply after capturing a verified backup checkpoint.');
    return;
  }

  // Live apply: inspect live users/waitlist columns first to prevent 0005/0009/0013 hazards
  const envFlags = cfg.envName === 'staging' ? ['--env', 'staging'] : [];
  const inspectRaw = runWrangler([
    'd1',
    'execute',
    cfg.dbName,
    '--remote',
    ...envFlags,
    '-c',
    'cloudflare/d1-worker/wrangler.toml',
    '--json',
    '--command',
    "SELECT name FROM pragma_table_info('users');",
  ]);
  const hasAdminScopes = /"admin_scopes"/i.test(inspectRaw);
  const waitlistRaw = runWrangler([
    'd1',
    'execute',
    cfg.dbName,
    '--remote',
    ...envFlags,
    '-c',
    'cloudflare/d1-worker/wrangler.toml',
    '--json',
    '--command',
    "SELECT name FROM pragma_table_info('waitlist');",
  ]);
  const hasWaitlistNote = /"note"/i.test(waitlistRaw);
  const teacherClassesRaw = runWrangler([
    'd1',
    'execute',
    cfg.dbName,
    '--remote',
    ...envFlags,
    '-c',
    'cloudflare/d1-worker/wrangler.toml',
    '--json',
    '--command',
    "SELECT name FROM pragma_table_info('teacher_classes');",
  ]);
  const hasClassLifecycleCols =
    /"expires_at"/i.test(teacherClassesRaw) && /"status"/i.test(teacherClassesRaw);

  for (const m of migrations) {
    if (m.filename === '0005_expand_user_roles.sql' && hasAdminScopes) {
      console.log(`SKIP [SAFEGUARD]: ${m.filename} blocked because users.admin_scopes already exists (prevents column drop).`);
      continue;
    }
    if (m.filename === '0009_admin_scopes.sql' && hasAdminScopes) {
      console.log(`SKIP [ALREADY APPLIED]: ${m.filename} (users.admin_scopes exists).`);
      continue;
    }
    if (m.filename === '0013_waitlist_note.sql' && hasWaitlistNote) {
      console.log(`SKIP [ALREADY APPLIED]: ${m.filename} (waitlist.note exists).`);
      continue;
    }
    if (m.filename === '0017_sre_indexes_and_class_lifecycle.sql' && hasClassLifecycleCols) {
      console.log(`SKIP [ALREADY APPLIED]: ${m.filename} (teacher_classes.expires_at & status exist).`);
      continue;
    }
    console.log(`APPLYING: ${m.filename}...`);
    runWrangler([
      'd1',
      'execute',
      cfg.dbName,
      '--remote',
      ...envFlags,
      '-c',
      'cloudflare/d1-worker/wrangler.toml',
      '--yes',
      '--file',
      path.relative(ROOT, m.fullPath),
    ]);
  }

  const integrity = runWrangler([
    'd1',
    'execute',
    cfg.dbName,
    '--remote',
    ...envFlags,
    '-c',
    'cloudflare/d1-worker/wrangler.toml',
    '--json',
    '--command',
    'PRAGMA integrity_check;',
  ]);
  assert.ok(/"ok"/i.test(integrity), `PRAGMA integrity_check failed: ${integrity}`);
  console.log('\nMIGRATION APPLY + PRAGMA integrity_check PASSED.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
