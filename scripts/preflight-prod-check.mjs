#!/usr/bin/env node
/**
 * WordNest Production Preflight Self-Check (100% Read-Only & Local-Safe)
 *
 * Verifies:
 *  1. Complete Cloudflare D1 migration chain (`schema.sql` fresh + legacy pre-0002 -> `0002`..`0017`)
 *     on an isolated in-memory SQLite DB with sample users, orders, and user_progress rows
 *     (ensuring ZERO row loss from `0005_expand_user_roles.sql` and clean additive `0009`..`0017`).
 *  2. `.vercelignore` excludes third-party copyrighted publisher assets under `public/`.
 *  3. `cloudflare/d1-worker/wrangler.toml` staging & production checklist (reports placeholders clearly).
 *  4. Placement Test free audio clips (`placement-l1..3.mp3`) and 10 TOEIC Office Dictation MP3s exist.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const errors = [];
const warnings = [];

function check(label, fn) {
  try {
    fn();
    console.log(`PASS: ${label}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errors.push(`${label}: ${msg}`);
    console.error(`FAIL: ${label} -> ${msg}`);
  }
}

// 1. Fresh schema.sql bootstrap
check('D1 schema.sql loads cleanly on empty SQLite DB', () => {
  const db = new DatabaseSync(':memory:');
  const sql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  db.exec(sql);
  const cols = db.prepare('PRAGMA table_info(users)').all().map((r) => String(r.name));
  assert.ok(cols.includes('admin_scopes'), 'users.admin_scopes missing in schema.sql');
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((r) => String(r.name));
  for (const required of [
    'users',
    'orders',
    'subscriptions',
    'teacher_classes',
    'chat_conversations',
    'chat_friendships',
    'admin_idempotency_keys',
    'used_totp_codes',
    'rate_limit_counters',
  ]) {
    assert.ok(tables.includes(required), `Missing table ${required} in schema.sql`);
  }
  const waitlistCols = db.prepare('PRAGMA table_info(waitlist)').all().map((r) => String(r.name));
  assert.ok(waitlistCols.includes('note'), 'waitlist.note missing in schema.sql');
  const classCols = db.prepare('PRAGMA table_info(teacher_classes)').all().map((r) => String(r.name));
  assert.ok(classCols.includes('expires_at'), 'teacher_classes.expires_at missing in schema.sql');
  assert.ok(classCols.includes('status'), 'teacher_classes.status missing in schema.sql');
  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type='index'")
    .all()
    .map((r) => String(r.name));
  for (const reqIdx of [
    'idx_email_otps_created_at',
    'idx_user_devices_revoked_at',
    'idx_user_devices_last_active',
    'idx_chat_friend_req_status_updated',
    'idx_exam_ai_cache_updated',
    'idx_orders_status_provider_updated',
    'idx_orders_paid_at',
    'idx_teacher_members_lower_email',
  ]) {
    assert.ok(indexes.includes(reqIdx), `Missing operational index ${reqIdx} in schema.sql`);
  }
  // Verify 0011, 0012, 0014, 0015, 0016 forward migrations are idempotent on top of fresh schema.sql
  for (const idempotentMig of [
    '0011_operational_indexes.sql',
    '0012_hardening_parity.sql',
    '0014_parity_indexes.sql',
    '0015_query_indexes.sql',
    '0016_chat_image_reply_refs.sql',
    '0018_data_moat_psychometrics.sql',
  ]) {
    db.exec(
      fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/migrations', idempotentMig), 'utf8')
    );
  }
  db.close();
});

// 2. Legacy upgrade chain 0002 -> 0017 with sample data preservation
check('D1 migration chain 0002 -> 0017 upgrades legacy DB cleanly without losing user/order/progress rows', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'learner')),
      password_hash TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      totp_secret TEXT,
      totp_recovery_hashes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );
    CREATE TABLE user_progress (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      payload_json TEXT NOT NULL,
      words_count INTEGER NOT NULL DEFAULT 0,
      exams_count INTEGER NOT NULL DEFAULT 0,
      lessons_count INTEGER NOT NULL DEFAULT 0,
      streak_count INTEGER NOT NULL DEFAULT 0,
      payload_bytes INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);
  const now = '2026-12-28T00:00:00.000Z';
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
     VALUES ('usr_owner', 'admin', 'Owner', 'admin', 'hash', ?, ?),
            ('usr_lrn', 'student1', 'Student 1', 'learner', 'hash', ?, ?)`
  ).run(now, now, now, now);
  db.prepare(
    `INSERT INTO user_progress (user_id, payload_json, words_count, updated_at)
     VALUES ('usr_lrn', '{}', 42, ?)`
  ).run(now);

  // Add legacy columns from 0002 if missing, then run 0002 -> 0010 in order
  const migDir = path.join(ROOT, 'cloudflare/d1-worker/migrations');
  const migFiles = fs
    .readdirSync(migDir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort();
  assert.ok(migFiles.includes('0009_admin_scopes.sql'), '0009_admin_scopes.sql missing');
  assert.ok(migFiles.includes('0010_admin_idempotency.sql'), '0010_admin_idempotency.sql missing');
  assert.ok(migFiles.includes('0011_operational_indexes.sql'), '0011_operational_indexes.sql missing');
  assert.ok(migFiles.includes('0012_hardening_parity.sql'), '0012_hardening_parity.sql missing');
  assert.ok(migFiles.includes('0013_waitlist_note.sql'), '0013_waitlist_note.sql missing');
  assert.ok(migFiles.includes('0014_parity_indexes.sql'), '0014_parity_indexes.sql missing');
  assert.ok(migFiles.includes('0015_query_indexes.sql'), '0015_query_indexes.sql missing');
  assert.ok(migFiles.includes('0016_chat_image_reply_refs.sql'), '0016_chat_image_reply_refs.sql missing');
  assert.ok(migFiles.includes('0017_sre_indexes_and_class_lifecycle.sql'), '0017_sre_indexes_and_class_lifecycle.sql missing');

  // Seed legacy pre-0002 columns on users before 0002/0005 if needed
  const userColsBefore = new Set(db.prepare('PRAGMA table_info(users)').all().map((r) => String(r.name)));
  for (const [col, def] of [
    ['email', 'TEXT'],
    ['email_verified', 'INTEGER NOT NULL DEFAULT 0'],
    ['google_sub', 'TEXT'],
    ['plan_tier', "TEXT NOT NULL DEFAULT 'free'"],
    ['plan_expires_at', 'TEXT'],
    ['club_name', 'TEXT'],
  ]) {
    if (!userColsBefore.has(col)) {
      try {
        db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def};`);
      } catch {
        // Already added
      }
    }
  }

  for (const file of migFiles) {
    const raw = fs.readFileSync(path.join(migDir, file), 'utf8');
    // Skip duplicate ALTERs in 0002 that we seeded above so 0002 runs cleanly on simulated v1 DB
    if (file === '0002_commercial_v3.sql') {
      const cleaned = raw
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s && !/^ALTER TABLE users ADD COLUMN/i.test(s))
        .join(';\n');
      db.exec(`${cleaned};`);
      db.prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_1', '100001', 'usr_lrn', 'pro', 30, 59000, 0, 59000, 'paid', 'payos', ?, ?)`
      ).run(now, now);
    } else {
      db.exec(raw);
    }
  }

  const usersCount = Number(db.prepare('SELECT COUNT(*) AS c FROM users').get().c);
  const progressCount = Number(db.prepare('SELECT COUNT(*) AS c FROM user_progress').get().c);
  const ordersCount = Number(db.prepare('SELECT COUNT(*) AS c FROM orders').get().c);
  assert.equal(usersCount, 2, 'Users row count must stay intact after 0002->0017');
  assert.equal(progressCount, 1, 'user_progress row must NOT be cascaded/lost by 0005');
  assert.equal(ordersCount, 1, 'orders row must NOT be cascaded/lost by 0005');

  const finalUserCols = db.prepare('PRAGMA table_info(users)').all().map((r) => String(r.name));
  assert.ok(finalUserCols.includes('admin_scopes'), 'admin_scopes column missing after 0009');
  const finalWaitlistCols = db.prepare('PRAGMA table_info(waitlist)').all().map((r) => String(r.name));
  assert.ok(finalWaitlistCols.includes('note'), 'waitlist.note column missing after 0013');
  const finalClassCols = db.prepare('PRAGMA table_info(teacher_classes)').all().map((r) => String(r.name));
  assert.ok(finalClassCols.includes('expires_at'), 'teacher_classes.expires_at column missing after 0017');
  assert.ok(finalClassCols.includes('status'), 'teacher_classes.status column missing after 0017');
  const finalTables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((r) => String(r.name));
  assert.ok(finalTables.includes('used_totp_codes'), 'used_totp_codes table missing after 0012');
  assert.ok(finalTables.includes('rate_limit_counters'), 'rate_limit_counters table missing after 0012');

  // Verify 0010, 0011, 0012, 0014, 0015, 0016 are safe to re-run (idempotent)
  db.exec(fs.readFileSync(path.join(migDir, '0010_admin_idempotency.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0011_operational_indexes.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0012_hardening_parity.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0014_parity_indexes.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0015_query_indexes.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0016_chat_image_reply_refs.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(migDir, '0018_data_moat_psychometrics.sql'), 'utf8'));
  const finalIndexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type='index'")
    .all()
    .map((r) => String(r.name));
  for (const reqIdx of [
    'idx_email_otps_created_at',
    'idx_user_devices_revoked_at',
    'idx_user_devices_last_active',
    'idx_chat_friend_req_status_updated',
    'idx_exam_ai_cache_updated',
    'idx_orders_status_provider_updated',
    'idx_orders_paid_at',
    'idx_teacher_members_lower_email',
    'idx_users_created_at',
    'idx_orders_created_at',
    'idx_teacher_classes_created',
    'idx_chat_messages_conv_created',
  ]) {
    assert.ok(finalIndexes.includes(reqIdx), `Missing operational index ${reqIdx} after 0017`);
  }
  db.close();
});

// 2b. Verify out-of-order hazards on SQLite:
// (a) 0009, 0013 & 0017 fail with duplicate column if already applied (e.g. schema.sql or Worker cold-start)
// (b) 0005 run AFTER admin_scopes exists STILL drops admin_scopes (known open hazard on legacy DBs)
check('D1 out-of-order migration hazards verified (0009/0013/0017 duplicate + 0005-after-admin_scopes drop)', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
  for (const oneShotMig of ['0009_admin_scopes.sql', '0013_waitlist_note.sql', '0017_sre_indexes_and_class_lifecycle.sql']) {
    let duplicateFailed = false;
    try {
      db.exec(
        fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/migrations', oneShotMig), 'utf8')
      );
    } catch (err) {
      duplicateFailed = /duplicate column/i.test(String(err));
    }
    assert.ok(
      duplicateFailed,
      `${oneShotMig} is one-shot and must fail with duplicate column when already applied`
    );
  }

  // Prove 0005 run after admin_scopes drops admin_scopes (reminding operators to NEVER run 0005 after 0009/Worker deploy)
  const colsBefore = db.prepare('PRAGMA table_info(users)').all().map((r) => String(r.name));
  assert.ok(colsBefore.includes('admin_scopes'), 'schema.sql must include admin_scopes');
  db.exec(fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/migrations/0005_expand_user_roles.sql'), 'utf8'));
  const colsAfter = db.prepare('PRAGMA table_info(users)').all().map((r) => String(r.name));
  assert.ok(
    !colsAfter.includes('admin_scopes'),
    'Expected 0005_expand_user_roles.sql to omit admin_scopes when run out of order'
  );
  warnings.push(
    'MIGRATION HAZARD (DB cũ nâng cấp): Chưa có bảng theo dõi migration (d1_migrations). Phải chạy đúng thứ tự 0002 -> 0005 -> ... -> 0009 -> 0010 -> 0011 -> 0012 -> 0013 -> 0014 -> 0015 -> 0016 -> 0017 TRƯỚC khi deploy Worker, và TUYỆT ĐỐI không chạy lại 0005 sau khi cột admin_scopes đã tồn tại. (DB cài mới hoàn toàn chỉ chạy duy nhất schema.sql.)'
  );
  db.close();
});

// 3. .vercelignore excludes third-party publisher assets
check('.vercelignore excludes all third-party publisher prefixes in public/', () => {
  const ignorePath = path.join(ROOT, '.vercelignore');
  assert.ok(fs.existsSync(ignorePath), 'Missing .vercelignore');
  const content = fs.readFileSync(ignorePath, 'utf8');
  for (const pattern of [
    '.env*',
    '!.env.example',
    '/src/server-data/exam-assets/',
    'public/exams-manifest.json',
    'public/exams-latex/toeic-ets-*',
    'public/exams-latex/toeic-hackers-*',
    'public/exams-latex/ielts-*',
    'public/exam-images/toeic-ets-*',
    '.wordnest-data/',
  ]) {
    assert.ok(content.includes(pattern), `Missing pattern in .vercelignore: ${pattern}`);
  }
});

// 4. Core audio files exist on disk
check('Placement audio (3 files) and TOEIC Office Dictation audio (10 files) exist in public/audio/', () => {
  for (let i = 1; i <= 3; i++) {
    const p = path.join(ROOT, 'public/audio', `placement-l${i}.mp3`);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1024, `Missing placement audio: ${p}`);
  }
  for (let i = 1; i <= 10; i++) {
    const num = String(i).padStart(2, '0');
    const p = path.join(ROOT, 'public/audio', `dictation-toeic-${num}.mp3`);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1024, `Missing TOEIC dictation audio: ${p}`);
  }
});

// 5. wrangler.toml readiness reminders (warnings in default mode; hard errors in --strict mode)
const strictPreflight = process.argv.includes('--strict');
const wranglerText = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/wrangler.toml'), 'utf8');
if (wranglerText.includes('<YOUR_CLOUDFLARE_D1_DATABASE_ID>')) {
  const msg = 'wrangler.toml: chưa điền `database_id` thật cho production (bắt buộc điền cục bộ trước khi `wrangler deploy`).';
  if (strictPreflight) errors.push(msg);
  else warnings.push(msg);
}
if (wranglerText.includes('# binding = "EXAM_ASSETS"')) {
  const msg = 'wrangler.toml: `EXAM_ASSETS` (Private R2) đang comment — nhớ bỏ dấu `#` trước khi mở bán đề trả phí.';
  if (strictPreflight) errors.push(msg);
  else warnings.push(msg);
}
if (!wranglerText.includes('[env.staging]')) {
  errors.push('wrangler.toml: thiếu cấu hình `[env.staging]`.');
} else {
  const stagingBlock = wranglerText.slice(wranglerText.indexOf('[env.staging]'));
  const prodBlock = wranglerText.slice(0, wranglerText.indexOf('[env.staging]'));
  const prodDbId = prodBlock.match(/database_id\s*=\s*"([^"]+)"/)?.[1];
  const stagingDbId = stagingBlock.match(/database_id\s*=\s*"([^"]+)"/)?.[1];
  if (
    prodDbId &&
    stagingDbId &&
    !prodDbId.startsWith('<') &&
    !stagingDbId.startsWith('<') &&
    prodDbId === stagingDbId
  ) {
    errors.push('wrangler.toml: [env.staging] KHÔNG ĐƯỢC dùng chung database_id với production!');
  }
  if (stagingBlock.includes('database_name = "wordnest-db"')) {
    errors.push('wrangler.toml: [env.staging] KHÔNG ĐƯỢC trỏ vào database_name production "wordnest-db"!');
  }
  if (
    stagingBlock.includes('bucket_name = "wordnest-exam-assets-private"') ||
    stagingBlock.includes('bucket_name = "wordnest-media"')
  ) {
    errors.push('wrangler.toml: [env.staging] KHÔNG ĐƯỢC trỏ vào R2 bucket production!');
  }
  if (
    /APP_ORIGIN\s*=\s*"https:\/\/wordnest\.io\.vn"/.test(stagingBlock) ||
    /PAYOS_RETURN_BASE_URL\s*=\s*"https:\/\/wordnest\.io\.vn"/.test(stagingBlock) ||
    /APP_RECONCILE_URL\s*=\s*"https:\/\/wordnest\.io\.vn\//.test(stagingBlock)
  ) {
    errors.push('wrangler.toml: [env.staging.vars] KHÔNG ĐƯỢC trỏ về URL Production https://wordnest.io.vn!');
  }
  if (!stagingBlock.includes('binding = "DB"') || !stagingBlock.includes('binding = "EXAM_ASSETS"')) {
    errors.push('wrangler.toml: [env.staging] thiếu binding bắt buộc DB hoặc EXAM_ASSETS!');
  }
}

console.log('\n=== PREFLIGHT SUMMARY ===');
if (warnings.length) {
  console.log('Deployment Reminders:');
  for (const w of warnings) console.log(`  - [REMINDER] ${w}`);
}
if (errors.length) {
  console.error(`PREFLIGHT FAILED (${errors.length} error(s)).`);
  process.exit(1);
}
console.log('PREFLIGHT PASSED (0 errors).');
