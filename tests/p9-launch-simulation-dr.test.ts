import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  listOrderedMigrations,
  validateMigrationArgs,
} from '../scripts/d1-safe-migrate.mjs';
import { verifySqlDumpInDisposableSqlite } from '../scripts/d1-backup-verify.mjs';
import {
  resolveEffectivePlanTierCore,
} from '../src/lib/shared-entitlements-core.ts';
import {
  computePayosDataSignatureWeb,
  getSharedBillingSku,
  SHARED_BILLING_SKUS,
  verifyPayosWebhookSignatureWeb,
} from '../src/lib/shared-payos-core.ts';

const ROOT = process.cwd();

test('REL-001: d1-safe-migrate classifies 100% of migrations (0002..0016) and enforces fail-closed production guards', () => {
  const ordered = listOrderedMigrations();
  assert.ok(ordered.length >= 15, `Expected >= 15 ordered migrations, got ${ordered.length}`);
  const unknown = ordered.filter((m) => m.kind === 'unknown');
  assert.equal(unknown.length, 0, `Unclassified migrations found: ${unknown.map((m) => m.filename).join(', ')}`);

  const mig15 = ordered.find((m) => m.filename === '0015_query_indexes.sql');
  assert.ok(mig15, '0015_query_indexes.sql must be registered');
  assert.equal(mig15.kind, 'index');
  assert.equal(mig15.idempotent, true);
  assert.equal(mig15.hazard, 'none');

  const mig16 = ordered.find((m) => m.filename === '0016_chat_image_reply_refs.sql');
  assert.ok(mig16, '0016_chat_image_reply_refs.sql must be registered');
  assert.equal(mig16.kind, 'table-rebuild');
  assert.equal(mig16.hazard, 'table-rebuild-chat_messages');

  const mig17 = ordered.find((m) => m.filename === '0017_sre_indexes_and_class_lifecycle.sql');
  assert.ok(mig17, '0017_sre_indexes_and_class_lifecycle.sql must be registered');
  assert.equal(mig17.kind, 'alter-add-column');
  assert.equal(mig17.hazard, 'one-shot');

  const mig18 = ordered.find((m) => m.filename === '0018_data_moat_psychometrics.sql');
  assert.ok(mig18, '0018_data_moat_psychometrics.sql must be registered');
  assert.equal(mig18.kind, 'additive');
  assert.equal(mig18.idempotent, true);
  assert.equal(mig18.hazard, 'none');

  // Production guard refuses without --confirm-production-migration
  assert.throws(
    () =>
      validateMigrationArgs([
        '--env',
        'production',
        '--database-id',
        '20dd9b84-efe0-415e-a7c5-df4c22466609',
      ]),
    /--confirm-production-migration/
  );

  // Mismatched UUID is refused
  assert.throws(
    () =>
      validateMigrationArgs([
        '--env',
        'production',
        '--database-id',
        '00000000-0000-4000-8000-000000000000',
        '--confirm-production-migration',
      ]),
    /does not match wrangler\.toml/
  );

  // Valid dry-run plan for staging succeeds without executing DDL
  const stagingPlan = validateMigrationArgs([
    '--env',
    'staging',
    '--database-id',
    'db1873b6-8fab-49bc-9717-81c20d449872',
  ]);
  assert.equal(stagingPlan.envName, 'staging');
  assert.equal(stagingPlan.apply, false);
});

test('REL-002: Local DR backup/restore simulation passes integrity_check, foreign_key_check & MR-15 statement cap', () => {
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  const mig15Sql = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/migrations/0015_query_indexes.sql'),
    'utf8'
  );
  const now = '2026-12-30T08:00:00.000Z';
  const seedSql = `
INSERT INTO users (id, username, display_name, password_hash, role, plan_tier, plan_expires_at, disabled, created_at, updated_at)
VALUES ('u_dr_1', 'drlearner', 'DR Learner', 'hash_dr_1', 'learner', 'self_study', '2027-12-30T08:00:00.000Z', 0, '${now}', '${now}');
INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, created_at, updated_at)
VALUES ('ord_dr_1', '900001', 'u_dr_1', 'self_study', 365, 149000, 0, 149000, 'paid', '${now}', '${now}');
INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
VALUES ('sub_dr_1', 'u_dr_1', 'self_study', 'active', '${now}', '2027-12-30T08:00:00.000Z', 'ord_dr_1', '${now}', '${now}');
INSERT INTO user_progress (user_id, payload_json, updated_at, words_count, exams_count, lessons_count, payload_bytes)
VALUES ('u_dr_1', '{"words":[]}', '${now}', 0, 0, 0, 12);
`;

  const simulatedDump = `${schemaSql}\n${mig15Sql}\n${seedSql}`;
  const drill = verifySqlDumpInDisposableSqlite(simulatedDump);
  assert.equal(drill.ok, true);
  assert.equal(drill.mr15RequiresTimeTravelRestore, false, 'Dump must have 0 statements exceeding MR-15 95KB cap');
  const rowCounts = drill.rowCounts as Record<string, number>;
  assert.equal(rowCounts.users, 1);
  assert.equal(rowCounts.orders, 1);
  assert.equal(rowCounts.subscriptions, 1);
  assert.equal(rowCounts.user_progress, 1);
  assert.ok(drill.indexCount >= 50, `Expected >= 50 indexes in restored schema, got ${drill.indexCount}`);
});

test('REL-003: Commercial Plan 1 pricing SSOT, PayOS HMAC-SHA256 verification & subscription expiration boundaries', async () => {
  // Verify locked Plan 1 pricing SSOT has not drifted
  assert.equal(SHARED_BILLING_SKUS.self_study_year.amountVnd, 149_000);
  assert.equal(SHARED_BILLING_SKUS.self_study_year.durationDays, 365);
  assert.equal(SHARED_BILLING_SKUS.pro_month.amountVnd, 69_000);
  assert.equal(SHARED_BILLING_SKUS.pro_month.durationDays, 30);
  assert.equal(SHARED_BILLING_SKUS.pro_quarter.amountVnd, 179_000);
  assert.equal(SHARED_BILLING_SKUS.pro_quarter.durationDays, 90);
  // Test-only 2k SKU must stay blocked by default in production
  assert.equal(getSharedBillingSku('pro_test_2k'), null);
  assert.equal(getSharedBillingSku('pro_test_2k', { allowTestSku: true })?.amountVnd, 2_000);

  // Verify PayOS canonical signature round-trip & tamper rejection
  const checksumKey = 'sandbox-checksum-key-never-prod';
  const webhookData = {
    orderCode: 900001,
    amount: 149000,
    description: 'WN900001',
    code: '00',
    desc: 'success',
  };
  const validSig = await computePayosDataSignatureWeb(webhookData, checksumKey);
  assert.equal(await verifyPayosWebhookSignatureWeb(webhookData, validSig, checksumKey), true);
  assert.equal(
    await verifyPayosWebhookSignatureWeb({ ...webhookData, amount: 1000 }, validSig, checksumKey),
    false,
    'Amount tampering must fail PayOS HMAC verification'
  );
  assert.equal(
    await verifyPayosWebhookSignatureWeb(webhookData, 'deadbeef'.repeat(8), checksumKey),
    false,
    'Invalid signature must fail PayOS HMAC verification'
  );

  // Verify entitlement expiration and fail-closed invalid date handling
  const nowMs = Date.parse('2026-12-30T12:00:00.000Z');
  assert.equal(
    resolveEffectivePlanTierCore({ role: 'learner', planTier: 'self_study', planExpiresAt: '2027-01-01T00:00:00.000Z' }, nowMs),
    'self_study'
  );
  assert.equal(
    resolveEffectivePlanTierCore({ role: 'learner', planTier: 'self_study', planExpiresAt: '2026-12-29T23:59:59.000Z' }, nowMs),
    'free'
  );
  assert.equal(
    resolveEffectivePlanTierCore({ role: 'learner', planTier: 'pro', planExpiresAt: 'invalid-date' }, nowMs),
    'free'
  );
});

test('REL-004: Local SQLite migration sequence check confirms 0015_query_indexes.sql is purely additive and non-destructive', () => {
  const mig15Sql = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/migrations/0015_query_indexes.sql'),
    'utf8'
  );
  assert.doesNotMatch(mig15Sql, /\b(DROP|DELETE|TRUNCATE|ALTER\s+TABLE)\b/i);
  assert.match(mig15Sql, /CREATE INDEX IF NOT EXISTS/i);

  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
  sqlite.exec(mig15Sql);
  const idxRows = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name IN ('idx_admin_idempotency_expires', 'idx_teacher_classes_created')")
    .all() as Array<{ name: string }>;
  assert.equal(idxRows.length, 2);
  sqlite.close();
});
