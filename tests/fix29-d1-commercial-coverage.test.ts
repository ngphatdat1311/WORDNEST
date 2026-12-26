import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import worker, {
  ensureSchema,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';
import * as authDb from '../src/lib/auth-db.server.ts';
import * as commercialDb from '../src/lib/commercial-db.server.ts';
import * as adminCommercial from '../src/lib/admin-commercial.server.ts';
import * as payosLib from '../src/lib/payos.server.ts';

function createSqliteD1Adapter(): { sqlite: DatabaseSync; db: D1Database } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      totp_secret TEXT,
      totp_recovery_hashes TEXT,
      email TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      google_sub TEXT,
      plan_tier TEXT NOT NULL DEFAULT 'free',
      plan_expires_at TEXT,
      club_name TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );
    CREATE TABLE IF NOT EXISTS user_progress (
      user_id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      words_count INTEGER NOT NULL DEFAULT 0,
      exams_count INTEGER NOT NULL DEFAULT 0,
      lessons_count INTEGER NOT NULL DEFAULT 0,
      streak_count INTEGER NOT NULL DEFAULT 0,
      payload_bytes INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const execRun = () => {
      const res = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes || 0) } };
    };
    const execAll = <T = Record<string, unknown>>() => {
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows };
    };
    const execFirst = <T = Record<string, unknown>>() => {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    };
    return {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>() {
        return execFirst<T>();
      },
      async all<T = Record<string, unknown>>() {
        return execAll<T>();
      },
      async run() {
        return execRun();
      },
    };
  };

  const db: D1Database = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch<T = unknown>(statements: Array<{ run: () => Promise<unknown> }>) {
      const out: unknown[] = [];
      for (const s of statements) {
        out.push(await s.run());
      }
      return out as T[];
    },
  };

  return { sqlite, db };
}

describe('Đợt Fix 29 — T10-09: Production cloudflare_d1 Commercial DB Full Branch Coverage', () => {
  const WORKER_URL = 'https://d1-worker-test.wordnest.local';
  const WORKER_SECRET = 'fix29-d1-worker-secret-abcdef0123456789';
  const SESSION_SECRET = 'fix29-d1-session-secret-0123456789abcdef';

  const savedEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_AUTH_MODE',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_SESSION_SECRET',
    'RESEND_API_KEY',
  ];

  let prevFetch: typeof globalThis.fetch;
  let sqlite: DatabaseSync;
  let workerEnv: Env;
  let workerRequestCount = 0;
  let learner: Awaited<ReturnType<typeof authDb.dbCreateUser>>;
  let learner2: Awaited<ReturnType<typeof authDb.dbCreateUser>>;

  before(async () => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
    prevFetch = globalThis.fetch;

    const adapter = createSqliteD1Adapter();
    sqlite = adapter.sqlite;
    workerEnv = {
      DB: adapter.db,
      WORKER_SECRET,
      SESSION_SECRET,
    };
    resetInMemorySecurityCaches();
    await ensureSchema(workerEnv.DB);

    const ctx = {
      waitUntil(p: Promise<unknown>) {
        void p;
      },
    };

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (urlStr.startsWith(WORKER_URL)) {
        workerRequestCount += 1;
        const req = input instanceof Request ? input : new Request(urlStr, init);
        return worker.fetch(req, workerEnv, ctx);
      }
      return prevFetch(input, init);
    }) as typeof fetch;

    process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
    process.env.WORDNEST_D1_WORKER_URL = WORKER_URL;
    process.env.WORDNEST_D1_API_SECRET = WORKER_SECRET;
    process.env.WORDNEST_SESSION_SECRET = SESSION_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
    delete process.env.RESEND_API_KEY;

    authDb.invalidateD1UsersCache();
    assert.equal(authDb.getStorageMode(), 'cloudflare_d1');

    learner = await authDb.dbCreateUser({
      username: 'd1_learner_a',
      displayName: 'D1 Learner A',
      password: 'D1Password123!',
      role: 'learner',
      actor: 'test',
    });
    learner2 = await authDb.dbCreateUser({
      username: 'd1_learner_b',
      displayName: 'D1 Learner B',
      password: 'D1Password123!',
      role: 'learner',
      actor: 'test',
    });
  });

  after(() => {
    globalThis.fetch = prevFetch;
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    authDb.invalidateD1UsersCache();
    resetInMemorySecurityCaches();
    sqlite.close();
  });

  it('D1 Subscriptions: grant, list, upgrade/extend via adminManualGrantPlan, and downgrade to free', async () => {
    const exp90 = new Date(Date.now() + 90 * 86_400_000).toISOString();
    const granted = await commercialDb.commercialGrantSubscription({
      userId: learner.id,
      planTier: 'pro',
      expiresAt: exp90,
      clubName: 'CLB BK TOEIC',
      actor: 'admin',
      actorId: 'admin_1',
    });
    assert.equal(granted.planTier, 'pro');
    assert.equal(granted.clubName, 'CLB BK TOEIC');

    const subs = await commercialDb.commercialListUserSubscriptions(learner.id);
    assert.ok(subs.length >= 1);
    assert.equal(subs[0].planTier, 'pro');
    assert.equal(subs[0].clubName, 'CLB BK TOEIC');

    const freshUser = await authDb.dbFindUserById(learner.id);
    assert.equal(freshUser?.planTier, 'pro');
    assert.equal(freshUser?.planExpiresAt, exp90);

    // Extend / grant days via adminManualGrantPlan
    const extended = await adminCommercial.adminManualGrantPlan({
      userId: learner.id,
      planTier: 'pro',
      durationDays: 30,
      actor: 'admin',
      actorId: 'admin_1',
    });
    assert.ok(extended.expiresAt);
    assert.ok(Date.parse(extended.expiresAt) > Date.parse(exp90));

    // Downgrade to free
    const downgraded = await adminCommercial.adminManualGrantPlan({
      userId: learner2.id,
      planTier: 'free',
      durationDays: 0,
      actor: 'admin',
      actorId: 'admin_1',
    });
    assert.equal(downgraded.expiresAt, null);
    const fresh2 = await authDb.dbFindUserById(learner2.id);
    assert.equal(fresh2?.planTier, 'free');
    assert.equal(fresh2?.planExpiresAt, null);
  });

  it('D1 Orders: create, get, listByUser, listAll pagination, updateStatus, atomic transition to paid, and stats', async () => {
    const o1 = await commercialDb.commercialCreateOrder({
      orderCode: 'D1ORD1001',
      userId: learner.id,
      planTier: 'pro',
      durationDays: 90,
      amountVnd: 149000,
      discountVnd: 20000,
      couponCode: 'PROMO20K',
      paymentProvider: 'payos',
    });
    assert.equal(o1.finalAmountVnd, 129000);

    const o2 = await commercialDb.commercialCreateOrder({
      orderCode: 'D1ORD1002',
      userId: learner2.id,
      planTier: 'self_study',
      durationDays: 90,
      amountVnd: 89000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });

    const o3 = await commercialDb.commercialCreateOrder({
      orderCode: 'D1ORD1003',
      userId: learner.id,
      planTier: 'pro',
      durationDays: 180,
      amountVnd: 249000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });

    // Get by code
    const fetched = await commercialDb.commercialGetOrderByCode('D1ORD1001');
    assert.equal(fetched?.orderCode, 'D1ORD1001');
    assert.equal(fetched?.finalAmountVnd, 129000);
    assert.equal(await commercialDb.commercialGetOrderByCode('DOES_NOT_EXIST'), null);

    // List by user
    const user1Orders = await commercialDb.commercialListUserOrders(learner.id);
    assert.equal(user1Orders.length, 2);

    // List all with limit/offset
    const page1 = await commercialDb.commercialListAllOrders({ limit: 2, offset: 0 });
    assert.equal(page1.length, 2);
    const page2 = await commercialDb.commercialListAllOrders({ limit: 2, offset: 2 });
    assert.equal(page2.length, 1);

    // Atomic transition pending -> paid
    const firstPaid = await commercialDb.commercialTransitionOrderToPaidAtomic({
      orderCode: o1.orderCode,
      providerTxId: 'TX_D1_1001',
    });
    assert.equal(firstPaid.transitioned, true);
    assert.equal(firstPaid.order?.status, 'paid');

    // Second atomic transition must fail idempotently with already_paid
    const secondPaid = await commercialDb.commercialTransitionOrderToPaidAtomic({
      orderCode: o1.orderCode,
      providerTxId: 'TX_D1_1001_DUP',
    });
    assert.equal(secondPaid.transitioned, false);
    assert.equal(secondPaid.reason, 'already_paid');

    // Update status pending -> cancelled
    const cancelled = await commercialDb.commercialUpdateOrderStatus({
      orderCode: o2.orderCode,
      status: 'cancelled',
      onlyIfStatus: 'pending',
    });
    assert.equal(cancelled?.status, 'cancelled');

    // Attempting atomic paid on cancelled order returns invalid_status
    const paidCancelled = await commercialDb.commercialTransitionOrderToPaidAtomic({
      orderCode: o2.orderCode,
    });
    assert.equal(paidCancelled.transitioned, false);
    assert.equal(paidCancelled.reason, 'invalid_status');

    // Non-existent order returns not_found
    const missing = await commercialDb.commercialTransitionOrderToPaidAtomic({
      orderCode: 'NO_SUCH_ORDER',
    });
    assert.equal(missing.transitioned, false);
    assert.equal(missing.reason, 'not_found');

    // SQL aggregate stats via D1 worker /api/commercial/orders/stats
    const stats = await commercialDb.commercialGetOrdersStats();
    assert.equal(stats.totalOrdersCount, 3);
    assert.equal(stats.paidOrdersCount, 1);
    assert.equal(stats.pendingOrdersCount, 1);
    assert.equal(stats.cancelledOrdersCount, 1);
    assert.equal(stats.allTimeVnd, 129000);
    assert.equal(stats.todayVnd, 129000);
    assert.equal(o3.status, 'pending');
  });

  it('D1 Coupons & Club Codes: create, list, find, atomic redeem, and redeemClubActivationCode', async () => {
    await commercialDb.commercialCreateCoupon({
      code: 'D1SALE30',
      kind: 'percent',
      discountValue: 30,
      maxUses: 1,
      createdBy: 'admin',
    });
    await commercialDb.commercialCreateCoupon({
      code: 'D1CLUBVIP',
      kind: 'club_activation',
      discountValue: 100,
      grantPlanTier: 'club',
      grantDurationDays: 60,
      clubName: 'CLB D1 Test',
      maxUses: 1,
      createdBy: 'admin',
    });

    const list = await commercialDb.commercialListCoupons();
    assert.ok(list.some((c) => c.code === 'D1SALE30'));
    assert.ok(list.some((c) => c.code === 'D1CLUBVIP'));

    const found = await commercialDb.commercialFindCoupon('d1sale30');
    assert.equal(found?.code, 'D1SALE30');
    assert.equal(found?.discountValue, 30);
    assert.equal(await commercialDb.commercialFindCoupon('NONEXISTENT_CODE'), null);

    // Atomic coupon redeem: 1st succeeds, 2nd fails (maxUses = 1)
    const r1 = await commercialDb.commercialRedeemCoupon('D1SALE30');
    assert.equal(r1.ok, true);
    assert.equal(r1.coupon?.usedCount, 1);
    const r2 = await commercialDb.commercialRedeemCoupon('D1SALE30');
    assert.equal(r2.ok, false);

    // Club activation code full flow on D1
    const clubRes = await payosLib.redeemClubActivationCode({
      user: authDb.toPublicUser(learner2),
      code: 'D1CLUBVIP',
    });
    assert.equal(clubRes.ok, true);
    assert.equal(clubRes.planTier, 'club');
    assert.equal(clubRes.clubName, 'CLB D1 Test');
    const updatedLearner2 = await authDb.dbFindUserById(learner2.id);
    assert.equal(updatedLearner2?.planTier, 'club');
    assert.equal(updatedLearner2?.clubName, 'CLB D1 Test');

    // Second redeem of maxUses=1 club code fails
    const clubRes2 = await payosLib.redeemClubActivationCode({
      user: authDb.toPublicUser(learner),
      code: 'D1CLUBVIP',
    });
    assert.equal(clubRes2.ok, false);
  });

  it('D1 OTPs: save, reject invalid code with attemptsRemaining, verify once, and block replay', async () => {
    const email = 'd1.otp.user@example.com';
    const created = await commercialDb.commercialCreateOtp({
      email,
      purpose: 'register',
      code: '482910',
      ttlMinutes: 10,
    });
    assert.equal(created.email, email);

    const wrong = await commercialDb.commercialVerifyOtp({
      email,
      purpose: 'register',
      code: '111111',
      maxAttempts: 5,
    });
    assert.equal(wrong.ok, false);
    assert.equal(wrong.reason, 'invalid_code');
    assert.equal(wrong.attemptsRemaining, 4);

    const right = await commercialDb.commercialVerifyOtp({
      email,
      purpose: 'register',
      code: '482910',
      maxAttempts: 5,
    });
    assert.equal(right.ok, true);

    const replay = await commercialDb.commercialVerifyOtp({
      email,
      purpose: 'register',
      code: '482910',
      maxAttempts: 5,
    });
    assert.equal(replay.ok, false);
    assert.equal(replay.reason, 'not_found');
  });

  it('D1 Quota counters: get, increment, and atomic check-and-increment below limit', async () => {
    const periodKey = '2026-12-26';
    const initCount = await commercialDb.commercialGetQuotaCount({
      userId: learner.id,
      periodKey,
      metric: 'tutor_turns',
    });
    assert.equal(initCount, 0);

    const afterInc = await commercialDb.commercialIncrementQuota({
      userId: learner.id,
      periodKey,
      metric: 'tutor_turns',
      delta: 2,
    });
    assert.equal(afterInc, 2);

    const third = await commercialDb.commercialConsumeQuotaIfBelowLimit({
      userId: learner.id,
      periodKey,
      metric: 'tutor_turns',
      maxLimit: 3,
      delta: 1,
    });
    assert.equal(third.consumed, true);
    assert.equal(third.usedCount, 3);

    const fourth = await commercialDb.commercialConsumeQuotaIfBelowLimit({
      userId: learner.id,
      periodKey,
      metric: 'tutor_turns',
      maxLimit: 3,
      delta: 1,
    });
    assert.equal(fourth.consumed, false);
    assert.equal(fourth.usedCount, 3);
  });

  it('D1 Waitlist, Question Feedback, Schema Health & Admin Commercial Dashboard Revenue Summary', async () => {
    // Waitlist (create + idempotent duplicate)
    const w1 = await commercialDb.commercialAddWaitlistEntry({
      email: 'waitlist.d1@example.com',
      fullName: 'Nguyen Van A',
      targetTrack: 'toeic_750',
      source: 'pricing',
    });
    assert.equal(w1.alreadyRegistered, false);

    const w2 = await commercialDb.commercialAddWaitlistEntry({
      email: 'waitlist.d1@example.com',
      fullName: 'Nguyen Van A Updated',
      targetTrack: 'toeic_850',
      source: 'pricing',
    });
    assert.equal(w2.alreadyRegistered, true);

    const waitlist = await commercialDb.commercialListWaitlist();
    assert.equal(waitlist.length, 1);
    assert.equal(waitlist[0].email, 'waitlist.d1@example.com');

    // Question feedback (create, list open, update resolved, list resolved)
    const fb = await commercialDb.commercialCreateQuestionFeedback({
      userId: learner.id,
      username: learner.username,
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'WordNest TOEIC 450 · Bộ 1',
      questionId: 'q105',
      questionNumber: 105,
      reason: 'typo_display',
      note: 'Typo nhỏ ở đáp án C',
    });
    assert.equal(fb.status, 'open');

    const openFb = await commercialDb.commercialListQuestionFeedback('open');
    assert.equal(openFb.length, 1);
    assert.equal(openFb[0].id, fb.id);

    const resolvedOk = await commercialDb.commercialUpdateQuestionFeedback({
      id: fb.id,
      status: 'resolved',
      resolvedBy: 'admin',
    });
    assert.equal(resolvedOk, true);

    const resolvedFb = await commercialDb.commercialListQuestionFeedback('resolved');
    assert.equal(resolvedFb.length, 1);
    assert.equal(resolvedFb[0].status, 'resolved');

    // Schema health summary on D1
    const schemaSummary = await commercialDb.commercialGetSchemaSummary();
    assert.equal(schemaSummary.storageMode, 'cloudflare_d1');
    assert.ok(schemaSummary.tables.orders >= 3);
    assert.ok(schemaSummary.tables.coupons >= 2);
    assert.ok(schemaSummary.tables.waitlist >= 1);
    assert.ok(schemaSummary.tables.question_feedback >= 1);

    // Revenue & Commercial Dashboard summary on D1
    const dashboard = await adminCommercial.buildAdminCommercialDashboard();
    assert.equal(dashboard.revenue.allTimeVnd, 129000);
    assert.equal(dashboard.revenue.paidOrdersCount, 1);
    assert.equal(dashboard.revenue.pendingOrdersCount, 1);
    assert.ok(dashboard.subscribers.totalUsers >= 2);
    assert.equal(
      dashboard.subscribers.freeCount +
        dashboard.subscribers.selfStudyCount +
        dashboard.subscribers.proCount +
        dashboard.subscribers.clubCount,
      dashboard.subscribers.totalUsers
    );
    assert.ok(dashboard.subscribers.proCount >= 1);
    assert.ok(dashboard.subscribers.clubCount >= 1);
    assert.equal(dashboard.waitlist.length, 1);
    assert.equal(dashboard.feedback.length, 1);
    assert.ok(workerRequestCount > 20, `Expected real D1 worker fetch calls, got ${workerRequestCount}`);
  });
});
