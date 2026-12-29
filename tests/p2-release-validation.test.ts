/**
 * Prompt 2 — Independent Release Validation & Production Hardening Regression Suite
 *
 * Covers:
 * - VAL-SEC-01: Admin password-change refreshed token preserves `did` and caps TTL at 24h (`ADMIN_SESSION_MAX_TTL_SEC`)
 * - VAL-SEC-02: Logout clears `wn_device_id` cookie alongside `wn_session`
 * - VAL-SEC-03: Register OTP route uses distributed rate limiter (`checkAndRecordOtpSendRateDistributed`)
 * - VAL-SEC-04: `exam-knowledge.server.ts` forwards `X-WordNest-User-Plan` on `/api/assets/*`
 * - VAL-PAY-01: Cross-plan switch (`pro -> self_study`, `self_study -> pro`, `pro -> club` redeem) returns 409 and succeeds on `confirmPlanSwitch: true`
 * - VAL-PAY-02: Coupon per-user redemption enforced during `fulfillPaidOrderOnce` (`existing.userId`)
 * - VAL-PAY-03: Worker `GET /public/ai/aoede-turn-active` reports active/inactive multi-clause Aoede turnIds
 * - VAL-PAY-04: Worker `PUT/GET /api/teacher/classes/:id` preserves `grantedClubEntitlement` & `grantedByClassId`
 * - Full PayOS E2E lifecycle: create order -> valid HMAC -> duplicate webhook -> 10x concurrent webhooks -> invalid signature -> wrong amount -> expired order
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import workerModule from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';
import { ADMIN_SESSION_MAX_TTL_SEC } from '../src/lib/auth/auth-storage.server.ts';
import {
  dbCreateUser,
  dbUpdateUser,
  verifySessionToken,
} from '../src/lib/auth-db.server.ts';
import {
  commercialCreateCoupon,
  commercialCreateOrder,
  commercialGetOrderByCode,
  commercialGrantSubscription,
  commercialListUserSubscriptions,
  commercialUpdateOrderStatus,
} from '../src/lib/commercial-db.server.ts';
import {
  computePayosDataSignature,
  createVietQrCheckout,
  fulfillPaidOrderOnce,
  redeemClubActivationCode,
  verifyPayosWebhookSignature,
} from '../src/lib/payos.server.ts';
import { createSessionTokenWithSecret, toPublicUser } from '../src/lib/auth/auth-crypto.server.ts';

function createSqliteD1Mock(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const stmtObj = {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>() {
        const s = sqlite.prepare(sql);
        const row = s.get(...(bound as never[])) as T | undefined;
        return row ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const s = sqlite.prepare(sql);
        const rows = s.all(...(bound as never[])) as T[];
        return { results: rows };
      },
      async run() {
        const s = sqlite.prepare(sql);
        const info = s.run(...(bound as never[]));
        return { success: true, meta: { changes: Number(info.changes ?? 0) } };
      },
      _sql: sql,
      _bound: bound,
    };
    return stmtObj;
  };

  const db: D1Database = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
    async batch<T = unknown>(stmts: ReturnType<D1Database['prepare']>[]) {
      const results: T[] = [];
      for (const st of stmts) {
        const r = await st.run();
        results.push(r as unknown as T);
      }
      return results;
    },
  };

  return { db, sqlite };
}

describe('Prompt 2 — Independent Security, Payment & Worker Validation', () => {
  let tmpDir = '';
  const prevEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'WORDNEST_DATA_DIR',
    'WORDNEST_AUTH_MODE',
    'WORDNEST_D1_WORKER_URL',
    'WORDNEST_D1_API_SECRET',
    'WORDNEST_CLOUD_URL',
    'WORDNEST_SESSION_SECRET',
    'WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS',
  ];

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-p2-val-'));
    for (const k of ENV_KEYS) prevEnv[k] = process.env[k];
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_D1_WORKER_URL = '';
    process.env.WORDNEST_D1_API_SECRET = '';
    process.env.WORDNEST_CLOUD_URL = '';
    process.env.WORDNEST_SESSION_SECRET = 'p2_validation_secret_key_for_isolated_tests_64chars_0123456789ab';
    process.env.WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS = '1';
  });

  after(() => {
    for (const k of ENV_KEYS) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('VAL-SEC-01: Admin password change preserves deviceId (did) and caps refreshed session token at 24h', async () => {
    const admin = await dbCreateUser({
      username: 'p2_admin_sec',
      displayName: 'P2 Admin',
      password: 'OldPassword123!',
      role: 'admin',
      actor: 'test',
    });

    const updated = await dbUpdateUser({
      userId: admin.id,
      newPassword: 'NewPassword456!',
      actor: admin.username,
      actorId: admin.id,
      deviceId: 'dev_admin_test_01',
    });

    assert.ok(updated._refreshedSessionToken, 'Expected _refreshedSessionToken after password change');
    const payload = verifySessionToken(updated._refreshedSessionToken!);
    assert.ok(payload, 'Refreshed session token must verify cleanly');
    assert.equal(payload.did, 'dev_admin_test_01', 'Refreshed token must preserve deviceId (did)');
    const ttl = payload.exp - Math.floor(Date.now() / 1000);
    assert.ok(
      ttl > 0 && ttl <= ADMIN_SESSION_MAX_TTL_SEC + 5,
      `Admin refreshed token TTL (${ttl}s) must be capped at ${ADMIN_SESSION_MAX_TTL_SEC}s`
    );
  });

  it('VAL-SEC-02 / VAL-SEC-03 / VAL-SEC-04: Static verification of logout device cookie clearing, distributed OTP rate limit, and R2 plan header', () => {
    const logoutSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/auth/logout/route.ts'),
      'utf8'
    );
    assert.match(logoutSrc, /DEVICE_COOKIE_NAME/, 'logout route must clear DEVICE_COOKIE_NAME');

    const otpSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/auth/register/request-otp/route.ts'),
      'utf8'
    );
    assert.match(
      otpSrc,
      /checkAndRecordOtpSendRateDistributed/,
      'register/request-otp must use checkAndRecordOtpSendRateDistributed'
    );

    const knowledgeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/exam-knowledge.server.ts'),
      'utf8'
    );
    assert.match(
      knowledgeSrc,
      /X-WordNest-User-Plan/,
      'exam-knowledge.server.ts must forward X-WordNest-User-Plan header to Worker /api/assets/*'
    );
  });

  it('PayOS E2E: HMAC verification, valid fulfillment, duplicate idempotency, 10x concurrent webhooks, wrong amount & expired order', async () => {
    const learner = await dbCreateUser({
      username: 'p2_payos_learner',
      displayName: 'PayOS Learner',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });

    // 1. HMAC signature verification (valid vs tampered)
    const checksumKey = 'test_payos_checksum_key_2027';
    const webhookData = {
      orderCode: 9012345678,
      amount: 69000,
      description: 'WORDNEST 9012345678',
      reference: 'FT263630001',
    };
    const validSig = computePayosDataSignature(webhookData, checksumKey);
    assert.equal(verifyPayosWebhookSignature(webhookData, validSig, checksumKey), true);
    assert.equal(
      verifyPayosWebhookSignature({ ...webhookData, amount: 68999 }, validSig, checksumKey),
      false,
      'Tampered amount must fail HMAC verification'
    );
    assert.equal(
      verifyPayosWebhookSignature(webhookData, '0'.repeat(64), checksumKey),
      false,
      'Invalid signature must fail HMAC verification'
    );

    // 2. Create order + test insufficient amount rejection
    const ord = await commercialCreateOrder({
      orderCode: '9012345678',
      userId: learner.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 69000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });
    const underpaid = await fulfillPaidOrderOnce({
      orderCode: ord.orderCode,
      paidAmountVnd: 50000,
      providerTxId: 'tx_underpaid',
    });
    assert.equal(underpaid.ok, false, 'Underpaid webhook must be rejected');

    // 3. 10x concurrent webhooks -> exactly 1 fulfills, 9 see alreadyPaid, exactly 1 subscription granted
    const concurrentResults = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        fulfillPaidOrderOnce({
          orderCode: ord.orderCode,
          paidAmountVnd: 69000,
          providerTxId: `tx_conc_${idx}`,
        })
      )
    );
    const newlyFulfilled = concurrentResults.filter((r) => r.ok && r.alreadyPaid === false);
    const dupFulfilled = concurrentResults.filter((r) => r.ok && r.alreadyPaid === true);
    assert.equal(newlyFulfilled.length, 1, 'Exactly 1 concurrent webhook may fulfill the order');
    assert.equal(dupFulfilled.length, 9, 'Remaining 9 concurrent webhooks must be idempotent alreadyPaid');

    const subs = await commercialListUserSubscriptions(learner.id);
    assert.equal(subs.length, 1, 'Exactly 1 subscription record must be created (zero double-stacking)');

    // 4. Duplicate delayed webhook after settlement
    const delayedDup = await fulfillPaidOrderOnce({
      orderCode: ord.orderCode,
      paidAmountVnd: 69000,
      providerTxId: 'tx_delayed',
    });
    assert.equal(delayedDup.ok, true);
    assert.equal(delayedDup.alreadyPaid, true);

    // 5. Expired order cannot be fulfilled
    const expOrd = await commercialCreateOrder({
      orderCode: '9012345679',
      userId: learner.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 69000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });
    await commercialUpdateOrderStatus({
      orderCode: expOrd.orderCode,
      status: 'expired',
      onlyIfStatus: 'pending',
    });
    const expRes = await fulfillPaidOrderOnce({
      orderCode: expOrd.orderCode,
      paidAmountVnd: 69000,
      providerTxId: 'tx_expired',
    });
    assert.equal(expRes.ok, false, 'Expired order must not be fulfilled');
    const expReloaded = await commercialGetOrderByCode(expOrd.orderCode);
    assert.equal(expReloaded?.status, 'expired');
  });

  it('VAL-PAY-01 & VAL-PAY-02: Cross-plan switch 409 guard + confirmation, and per-user coupon enforcement on paid order', async () => {
    const proUser = await dbCreateUser({
      username: 'p2_pro_switcher',
      displayName: 'Pro Switcher',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });

    const futureIso = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString();
    await commercialGrantSubscription({
      userId: proUser.id,
      planTier: 'pro',
      expiresAt: futureIso,
      actor: 'test',
      actorId: 'test',
    });

    const proUserWithPlan = {
      ...toPublicUser(proUser),
      planTier: 'pro' as const,
      planExpiresAt: futureIso,
    };

    // Downgrade Pro -> Self-Study without confirmPlanSwitch MUST return 409 PLAN_SWITCH_CONFIRMATION_REQUIRED
    const blockedDowngrade = await createVietQrCheckout({
      user: proUserWithPlan,
      skuId: 'self_study_year',
      appOrigin: 'https://wordnest.io.vn',
    });
    assert.equal(blockedDowngrade.ok, false);
    assert.equal(blockedDowngrade.httpStatus, 409);
    assert.equal(blockedDowngrade.code, 'PLAN_SWITCH_CONFIRMATION_REQUIRED');
    assert.equal(blockedDowngrade.isDowngrade, true);

    // With confirmPlanSwitch: true, checkout proceeds
    const confirmedDowngrade = await createVietQrCheckout({
      user: proUserWithPlan,
      skuId: 'self_study_year',
      appOrigin: 'https://wordnest.io.vn',
      confirmPlanSwitch: true,
    });
    assert.equal(confirmedDowngrade.ok, true);
    assert.ok(confirmedDowngrade.order?.orderCode);

    // Club activation code from active Pro without confirmPlanSwitch MUST return 409
    await commercialCreateCoupon({
      code: 'P2CLUBSWITCH',
      kind: 'club_activation',
      discountValue: 100,
      grantPlanTier: 'club',
      grantDurationDays: 30,
      clubName: 'CLB Validation',
      maxUses: 5,
      createdBy: 'admin',
    });
    const blockedClub = await redeemClubActivationCode({
      user: proUserWithPlan,
      code: 'P2CLUBSWITCH',
    });
    assert.equal(blockedClub.ok, false);
    assert.equal(blockedClub.httpStatus, 409);
    assert.equal(blockedClub.code, 'PLAN_SWITCH_CONFIRMATION_REQUIRED');

    const confirmedClub = await redeemClubActivationCode({
      user: proUserWithPlan,
      code: 'P2CLUBSWITCH',
      confirmPlanSwitch: true,
    });
    assert.equal(confirmedClub.ok, true);
    assert.equal(confirmedClub.planTier, 'club');

    // VAL-PAY-02: Paid order coupon redemption binds to existing.userId (prevents same-user reuse)
    await commercialCreateCoupon({
      code: 'P2SINGLEUSER',
      kind: 'percent',
      discountValue: 10,
      maxUses: 10,
      createdBy: 'admin',
    });
    const ord1 = await commercialCreateOrder({
      orderCode: '9022345601',
      userId: proUser.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 69000,
      discountVnd: 6900,
      couponCode: 'P2SINGLEUSER',
      paymentProvider: 'payos',
    });
    const ful1 = await fulfillPaidOrderOnce({
      orderCode: ord1.orderCode,
      paidAmountVnd: 62100,
      providerTxId: 'tx_c1',
    });
    assert.equal(ful1.ok, true);

    // Same user trying to redeem the same coupon again directly MUST fail
    const { commercialRedeemCoupon } = await import('../src/lib/commercial-db.server.ts');
    const reuseRes = await commercialRedeemCoupon('P2SINGLEUSER', proUser.id);
    assert.equal(reuseRes.ok, false, 'Same user must not reuse coupon already redeemed via paid order');
  });

  it('VAL-PAY-03 & VAL-PAY-04: Worker GET /public/ai/aoede-turn-active, teacher member club fields, and cross-account order IDOR block', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env: Env = {
      DB: db,
      WORKER_SECRET: 'p2_worker_secret_1234567890',
      SESSION_SECRET: 'p2_worker_session_secret_1234567890',
    };
    const ctx = { waitUntil: () => {} };
    const now = new Date().toISOString();

    // Seed two learners (A and B)
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, plan_tier, created_at, updated_at)
         VALUES ('usr_a', 'usera', 'User A', 'learner', 'h', 'pro', ?, ?),
                ('usr_b', 'userb', 'User B', 'learner', 'h', 'pro', ?, ?)`
      )
      .run(now, now, now, now);

    const tokenA = createSessionTokenWithSecret(
      { id: 'usr_a', username: 'usera', role: 'learner', passwordHash: 'h' } as never,
      env.SESSION_SECRET!,
      3600
    );
    const tokenB = createSessionTokenWithSecret(
      { id: 'usr_b', username: 'userb', role: 'learner', passwordHash: 'h' } as never,
      env.SESSION_SECRET!,
      3600
    );

    // 1. Seed an active turnId in quota_turn_dedup for usr_a
    sqlite
      .prepare(
        `INSERT INTO quota_turn_dedup (user_id, period_key, metric, turn_id, clause_count, first_req_id, created_at)
         VALUES ('usr_a', '2026-12', 'aoede_turns', 'turn_abc_123', 2, 'req_p2_1', ?)`
      )
      .run(now);

    const activeRes = await workerModule.fetch(
      new Request(
        'https://worker.test/public/ai/aoede-turn-active?periodKey=2026-12&turnId=turn_abc_123',
        { headers: { Authorization: `Bearer ${tokenA}` } }
      ),
      env,
      ctx
    );
    assert.equal(activeRes.status, 200);
    const activeJson = (await activeRes.json()) as { ok: boolean; active: boolean };
    assert.equal(activeJson.ok, true);
    assert.equal(activeJson.active, true);

    // User B querying User A's turnId must get active: false (strict user isolation)
    const otherUserRes = await workerModule.fetch(
      new Request(
        'https://worker.test/public/ai/aoede-turn-active?periodKey=2026-12&turnId=turn_abc_123',
        { headers: { Authorization: `Bearer ${tokenB}` } }
      ),
      env,
      ctx
    );
    assert.equal(otherUserRes.status, 200);
    const otherUserJson = (await otherUserRes.json()) as { ok: boolean; active: boolean };
    assert.equal(otherUserJson.active, false);

    // 2. Teacher classroom PUT/GET preserves grantedClubEntitlement & grantedByClassId
    const clsPayload = {
      classroom: {
        id: 'cls_p2_1',
        ownerUserId: 'usr_a',
        ownerName: 'Teacher A',
        name: 'TOEIC 650',
        clubName: 'CLB P2',
        joinCode: 'P2JOIN01',
        seatLimit: 30,
        createdAt: now,
        updatedAt: now,
        assignments: [],
        members: [
          {
            id: 'mem_p2_1',
            studentCode: 'SV001',
            displayName: 'Student B',
            email: 'studentb@example.com',
            userId: 'usr_b',
            status: 'active',
            seatAssignedAt: now,
            predictedToeicScore: 620,
            weeklyFsrsCards: 10,
            weeklyAssignmentsDone: 2,
            streakDays: 5,
            grantedClubEntitlement: true,
            grantedByClassId: 'cls_p2_1',
          },
        ],
      },
    };
    const putCls = await workerModule.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_p2_1', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-wordnest-worker-secret': env.WORKER_SECRET!,
        },
        body: JSON.stringify(clsPayload),
      }),
      env,
      ctx
    );
    assert.equal(putCls.status, 200, `PUT failed: ${await putCls.clone().text()}`);

    const getCls = await workerModule.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_p2_1', {
        headers: { 'x-wordnest-worker-secret': env.WORKER_SECRET! },
      }),
      env,
      ctx
    );
    assert.equal(getCls.status, 200);
    const clsData = (await getCls.json()) as {
      classroom: { members: Array<{ grantedClubEntitlement?: boolean; grantedByClassId?: string }> };
    };
    assert.equal(clsData.classroom.members[0]?.grantedClubEntitlement, true);
    assert.equal(clsData.classroom.members[0]?.grantedByClassId, 'cls_p2_1');

    // 3. Cross-account order IDOR check: User B cannot inspect User A's order
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_idor_1', '9099887766', 'usr_a', 'pro', 30, 69000, 0, 69000, 'pending', 'payos', ?, ?)`
      )
      .run(now, now);

    const idorRes = await workerModule.fetch(
      new Request('https://worker.test/public/billing/orders/9099887766', {
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
      env,
      ctx
    );
    const idorJson = (await idorRes.json()) as { order?: unknown; paid?: boolean };
    assert.equal(idorJson.order ?? null, null, 'Cross-account order read must NEVER return order data');
    assert.equal(Boolean(idorJson.paid), false, 'Cross-account order read must report paid=false');

    sqlite.close();
  });
});
