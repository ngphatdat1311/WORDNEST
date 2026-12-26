import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  dbCreateUser,
  dbFindUserByEmail,
  dbFindUserByGoogleSub,
  dbGetUserProgress,
  dbListUserDevices,
  dbSaveUserProgress,
  dbTouchUserDevice,
  type AuthUserRecord,
} from '../src/lib/auth-db.server.ts';
import {
  COMMERCIAL_TABLE_NAMES,
  commercialAddWaitlistEntry,
  commercialCreateCoupon,
  commercialCreateOrder,
  commercialCreateOtp,
  commercialCreateQuestionFeedback,
  commercialGetOrderByCode,
  commercialGetQuotaCount,
  commercialGetSchemaSummary,
  commercialGrantSubscription,
  commercialIncrementQuota,
  commercialListQuestionFeedback,
  commercialListUserOrders,
  commercialListUserSubscriptions,
  commercialListWaitlist,
  commercialRedeemCoupon,
  commercialUpdateOrderStatus,
  commercialVerifyOtp,
  generateSixDigitOtp,
} from '../src/lib/commercial-db.server.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL_PATH = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql');
const MIGRATION_SQL_PATH = path.join(
  REPO_ROOT,
  'cloudflare',
  'd1-worker',
  'migrations',
  '0002_commercial_v3.sql'
);

test('Phase 21: Cloudflare D1 schema.sql compiles cleanly in SQLite with all 8 commercial tables & user columns', () => {
  const sql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(sql);

    const tables = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>
    ).map((r) => r.name);

    for (const requiredTable of COMMERCIAL_TABLE_NAMES) {
      assert.ok(tables.includes(requiredTable), `Missing commercial table: ${requiredTable}`);
    }

    const userCols = (
      db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>
    ).map((r) => r.name);

    for (const col of ['email', 'email_verified', 'google_sub', 'plan_tier', 'plan_expires_at', 'club_name']) {
      assert.ok(userCols.includes(col), `Missing users column: ${col}`);
    }

    // Verify UNIQUE partial index on email & CHECK constraint on plan_tier
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
       VALUES ('u1', 'alpha', 'Alpha', 'learner', 'scrypt$a$b', 'alpha@wordnest.vn', 'free', ?, ?)`
    ).run(now, now);

    assert.throws(
      () =>
        db
          .prepare(
            `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
             VALUES ('u2', 'beta', 'Beta', 'learner', 'scrypt$a$b', 'alpha@wordnest.vn', 'free', ?, ?)`
          )
          .run(now, now),
      /UNIQUE constraint failed/
    );

    assert.throws(
      () =>
        db
          .prepare(
            `INSERT INTO users (id, username, display_name, role, password_hash, plan_tier, created_at, updated_at)
             VALUES ('u3', 'gamma', 'Gamma', 'learner', 'scrypt$a$b', 'invalid_tier', ?, ?)`
          )
          .run(now, now),
      /CHECK constraint failed/
    );
  } finally {
    db.close();
  }
});

test('Phase 21: Non-destructive v2 -> v3 migration preserves 100% of legacy users & progress', () => {
  const migrationSql = fs.readFileSync(MIGRATION_SQL_PATH, 'utf8');
  const db = new DatabaseSync(':memory:');
  try {
    // Seed legacy v2 schema
    db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        disabled INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 0,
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
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
       VALUES ('legacy_1', 'legacyuser', 'Học viên cũ', 'learner', 'scrypt$x$y', ?, ?)`
    ).run(now, now);
    db.prepare(
      `INSERT INTO user_progress (user_id, payload_json, words_count, updated_at)
       VALUES ('legacy_1', '{"words":[{"word":"resilient"}]}', 1, ?)`
    ).run(now);

    // Apply safe column additions (same order as Worker ensureUsers2faColumns) + 0002 migration
    db.exec(`
      ALTER TABLE users ADD COLUMN email TEXT;
      ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN google_sub TEXT;
      ALTER TABLE users ADD COLUMN plan_tier TEXT NOT NULL DEFAULT 'free';
      ALTER TABLE users ADD COLUMN plan_expires_at TEXT;
      ALTER TABLE users ADD COLUMN club_name TEXT;
    `);
    db.exec(migrationSql);

    const legacyUser = db
      .prepare('SELECT id, username, display_name, plan_tier FROM users WHERE id = ?')
      .get('legacy_1') as { id: string; username: string; display_name: string; plan_tier: string };
    assert.equal(legacyUser.username, 'legacyuser');
    assert.equal(legacyUser.display_name, 'Học viên cũ');
    assert.equal(legacyUser.plan_tier, 'free');

    const legacyProg = db
      .prepare('SELECT words_count FROM user_progress WHERE user_id = ?')
      .get('legacy_1') as { words_count: number };
    assert.equal(legacyProg.words_count, 1);
  } finally {
    db.close();
  }
});

test('Phase 21: Strict multi-tenant data isolation across 5 independent learner accounts & all 8 commercial tables', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase21-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    // Create 5 isolated learner accounts with distinct emails & google_sub
    const learners: AuthUserRecord[] = [];
    for (let i = 1; i <= 5; i++) {
      const user = await dbCreateUser({
        username: `tenant_${i}`,
        displayName: `Học viên Tenant ${i}`,
        password: `PassWord#${i}23`,
        role: 'learner',
        actor: 'system',
        email: `tenant${i}@wordnest.vn`,
        emailVerified: true,
        googleSub: `google_sub_${i}`,
        planTier: i % 2 === 0 ? 'pro' : 'free',
      });
      learners.push(user);
    }

    // Lookup by email & googleSub
    const foundByEmail = await dbFindUserByEmail('TENANT3@wordnest.vn');
    assert.equal(foundByEmail?.username, 'tenant_3');
    const foundByGoogle = await dbFindUserByGoogleSub('google_sub_4');
    assert.equal(foundByGoogle?.username, 'tenant_4');

    // Concurrent writes across all 5 learners (progress, devices, orders, subscriptions, quotas)
    await Promise.all(
      learners.map(async (u, idx) => {
        const n = idx + 1;
        await dbSaveUserProgress({
          userId: u.id,
          actor: u.username,
          payload: {
            words: Array.from({ length: n }, (_, k) => ({
              id: `w_${n}_${k}`,
              word: `word_${n}_${k}`,
            })),
            examHistory: [],
            customLessons: [],
            streak: { count: n },
          },
        });
        await dbTouchUserDevice({
          userId: u.id,
          deviceId: `dev_tenant_${n}`,
          userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0',
        });
        const order = await commercialCreateOrder({
          orderCode: `WN2026${n}001`,
          userId: u.id,
          planTier: n % 2 === 0 ? 'pro' : 'self_study',
          durationDays: n % 2 === 0 ? 30 : 365,
          amountVnd: n % 2 === 0 ? 59000 : 149000,
          discountVnd: 10000,
        });
        await commercialUpdateOrderStatus({
          orderCode: order.orderCode,
          status: 'paid',
          providerTxId: `payos_tx_${n}`,
        });
        await commercialGrantSubscription({
          userId: u.id,
          planTier: n % 2 === 0 ? 'pro' : 'self_study',
          expiresAt: '2027-12-31T00:00:00.000Z',
          sourceOrderId: order.id,
          actor: 'payos_webhook',
          actorId: 'system',
        });
        await commercialIncrementQuota({
          userId: u.id,
          periodKey: '2026-12',
          metric: 'tutor_turns',
          delta: n * 10,
        });
      })
    );

    // Assert zero cross-tenant leakage for every single learner
    for (let idx = 0; idx < learners.length; idx++) {
      const u = learners[idx];
      const n = idx + 1;

      const prog = await dbGetUserProgress(u.id);
      assert.equal(prog?.wordsCount, n, `Tenant ${n} wordsCount isolated`);
      assert.equal(prog?.streakCount, n, `Tenant ${n} streakCount isolated`);

      const devices = await dbListUserDevices(u.id);
      assert.deepEqual(
        devices.map((d) => d.id),
        [`dev_tenant_${n}`],
        `Tenant ${n} devices isolated`
      );

      const subs = await commercialListUserSubscriptions(u.id);
      assert.equal(subs.length, 1);
      assert.equal(subs[0].userId, u.id);

      const orders = await commercialListUserOrders(u.id);
      assert.equal(orders.length, 1);
      assert.equal(orders[0].orderCode, `WN2026${n}001`);
      assert.equal(orders[0].status, 'paid');
      assert.equal(orders[0].finalAmountVnd, (n % 2 === 0 ? 59000 : 149000) - 10000);

      const lookedUpOrder = await commercialGetOrderByCode(`WN2026${n}001`);
      assert.equal(lookedUpOrder?.providerTxId, `payos_tx_${n}`);

      const quota = await commercialGetQuotaCount({
        userId: u.id,
        periodKey: '2026-12',
        metric: 'tutor_turns',
      });
      assert.equal(quota, n * 10, `Tenant ${n} quota isolated`);
    }

    // OTP single-use & wrong-code attempt protection
    const otpCode = generateSixDigitOtp();
    assert.match(otpCode, /^\d{6}$/);
    await commercialCreateOtp({ email: 'newuser@wordnest.vn', purpose: 'register', code: otpCode });
    const badVerify = await commercialVerifyOtp({
      email: 'newuser@wordnest.vn',
      purpose: 'register',
      code: '000000',
    });
    if (otpCode !== '000000') {
      assert.equal(badVerify.ok, false);
      assert.equal(badVerify.reason, 'invalid_code');
    }
    const okVerify = await commercialVerifyOtp({
      email: 'newuser@wordnest.vn',
      purpose: 'register',
      code: otpCode,
    });
    assert.equal(okVerify.ok, true);
    const replayVerify = await commercialVerifyOtp({
      email: 'newuser@wordnest.vn',
      purpose: 'register',
      code: otpCode,
    });
    assert.equal(replayVerify.ok, false);

    // Coupon redemption cap enforcement
    await commercialCreateCoupon({
      code: 'FOUNDERS2027',
      kind: 'percent',
      discountValue: 20,
      maxUses: 1,
      createdBy: 'admin',
    });
    const firstRedeem = await commercialRedeemCoupon('founders2027');
    assert.equal(firstRedeem.ok, true);
    assert.equal(firstRedeem.coupon?.usedCount, 1);
    const secondRedeem = await commercialRedeemCoupon('FOUNDERS2027');
    assert.equal(secondRedeem.ok, false);

    // Question feedback & Waitlist dedupe
    await commercialCreateQuestionFeedback({
      userId: learners[0].id,
      username: learners[0].username,
      examId: 'toeic-ai-600-t2-rc',
      questionNumber: 112,
      reason: 'typo_display',
      note: 'Kiểm tra dấu câu',
    });
    const openFeedback = await commercialListQuestionFeedback('open');
    assert.equal(openFeedback.length, 1);

    const w1 = await commercialAddWaitlistEntry({ email: 'early@wordnest.vn', fullName: 'An' });
    assert.equal(w1.alreadyRegistered, false);
    const w2 = await commercialAddWaitlistEntry({ email: 'EARLY@wordnest.vn', fullName: 'An Nguyễn' });
    assert.equal(w2.alreadyRegistered, true);
    const allWaitlist = await commercialListWaitlist();
    assert.equal(allWaitlist.length, 1);
    assert.equal(allWaitlist[0].fullName, 'An Nguyễn');

    // Schema summary reports all 8 commercial tables cleanly
    const summary = await commercialGetSchemaSummary(learners[0].id);
    assert.equal(summary.schemaVersion, 'v3.0-commercial');
    assert.equal(Object.keys(summary.tables).length, 8);
    assert.equal(summary.tables.orders, 5);
    assert.equal(summary.tables.subscriptions, 5);
    assert.equal(summary.tables.coupons, 1);
    assert.equal(summary.tables.question_feedback, 1);
    assert.equal(summary.tables.waitlist, 1);
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
