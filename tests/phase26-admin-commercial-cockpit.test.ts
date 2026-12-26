import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-phase26-'));
process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_DATA_DIR = tmpDir;
process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'wordnest-auth-db.json');

import { dbCreateUser, dbFindUserById, toPublicUser } from '../src/lib/auth-db.server.ts';
import {
  commercialAddWaitlistEntry,
  commercialCreateOrder,
  commercialCreateQuestionFeedback,
} from '../src/lib/commercial-db.server.ts';
import {
  adminGenerateClubCodeBatch,
  adminManualGrantPlan,
  adminResolveQuestionFeedback,
  buildAdminCommercialDashboard,
  buildWaitlistCsv,
} from '../src/lib/admin-commercial.server.ts';
import { fulfillPaidOrderOnce, redeemClubActivationCode } from '../src/lib/payos.server.ts';

test.after(() => {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure
  }
});

test('Phase 26: buildAdminCommercialDashboard computes revenue KPIs, AI margin, hotspots & waitlist', async () => {
  const learnerA = await dbCreateUser({
    username: 'p26_learner_a',
    displayName: 'Nguyễn Văn A',
    password: 'password123',
    role: 'learner',
    email: 'a@example.com',
    actor: 'test',
  });
  const learnerB = await dbCreateUser({
    username: 'p26_learner_b',
    displayName: 'Trần Thị B',
    password: 'password123',
    role: 'learner',
    email: 'b@example.com',
    actor: 'test',
  });

  // Create one paid order & one pending order
  const orderPaid = await commercialCreateOrder({
    orderCode: '260000001',
    userId: learnerA.id,
    planTier: 'pro',
    durationDays: 90,
    amountVnd: 199000,
    discountVnd: 20000,
    couponCode: 'FOUNDER',
    paymentProvider: 'payos',
  });
  await fulfillPaidOrderOnce({
    orderCode: orderPaid.orderCode,
    actor: 'payos:test',
  });

  await commercialCreateOrder({
    orderCode: '260000002',
    userId: learnerB.id,
    planTier: 'self_study',
    durationDays: 30,
    amountVnd: 39000,
    discountVnd: 0,
    paymentProvider: 'payos',
  });

  // Submit 2 open reports for Q105 and 1 open report for Q12
  const fb1 = await commercialCreateQuestionFeedback({
    userId: learnerA.id,
    username: learnerA.username,
    examId: 'wn-toeic-600-t1-rc',
    examTitle: 'WordNest TOEIC 600–700 · Bộ 1 (RC)',
    questionNumber: 105,
    reason: 'wrong_answer',
    note: 'Câu này đáp án B cũng có vẻ hợp lý',
  });
  await commercialCreateQuestionFeedback({
    userId: learnerB.id,
    username: learnerB.username,
    examId: 'wn-toeic-600-t1-rc',
    examTitle: 'WordNest TOEIC 600–700 · Bộ 1 (RC)',
    questionNumber: 105,
    reason: 'wrong_answer',
    note: 'Báo lại câu 105',
  });
  await commercialCreateQuestionFeedback({
    userId: learnerA.id,
    username: learnerA.username,
    examId: 'wn-toeic-600-t1-lc',
    examTitle: 'WordNest TOEIC 600–700 · Bộ 1 (LC)',
    questionNumber: 12,
    reason: 'audio_image_mismatch',
    note: 'Âm thanh hơi nhỏ',
  });

  // Add waitlist entry
  await commercialAddWaitlistEntry({
    email: 'waitlist1@example.com',
    fullName: 'Lê Hoàng, SV Năm 3',
    targetTrack: 'TOEIC 750+',
    source: 'landing_page',
  });

  const dashboard = await buildAdminCommercialDashboard();
  assert.equal(dashboard.revenue.paidOrdersCount, 1);
  assert.equal(dashboard.revenue.pendingOrdersCount, 1);
  assert.equal(dashboard.revenue.todayVnd, 179000);
  assert.equal(dashboard.revenue.last7dVnd, 179000);
  assert.equal(dashboard.revenue.last30dVnd, 179000);
  assert.equal(dashboard.revenue.allTimeVnd, 179000);
  assert.ok(dashboard.subscribers.proCount >= 1);
  assert.equal(
    dashboard.revenue.estimatedNetMargin30dVnd,
    dashboard.revenue.last30dVnd - dashboard.revenue.estimatedMonthlyAiCostVnd
  );

  // Hotspot #1 must be Q105 with 2 open reports
  assert.equal(dashboard.feedbackHotspots[0].questionNumber, 105);
  assert.equal(dashboard.feedbackHotspots[0].openCount, 2);

  // Resolve fb1 -> open count drops to 1
  const resolved = await adminResolveQuestionFeedback({
    id: fb1.id,
    status: 'resolved',
    resolvedBy: 'admin',
  });
  assert.equal(resolved, true);

  const dashboardAfter = await buildAdminCommercialDashboard();
  const q105 = dashboardAfter.feedbackHotspots.find((h) => h.questionNumber === 105);
  assert.equal(q105?.openCount, 1);
  assert.equal(q105?.totalCount, 2);

  // Waitlist CSV escapes comma inside quotes and includes UTF-8 BOM
  const csv = buildWaitlistCsv(dashboardAfter.waitlist);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"waitlist1@example.com"'));
  assert.ok(csv.includes('"Lê Hoàng, SV Năm 3"'));
});

test('Phase 26: adminManualGrantPlan grants and revokes plan cleanly', async () => {
  const learner = await dbCreateUser({
    username: 'p26_manual_grant',
    displayName: 'Phạm Minh C',
    password: 'password123',
    role: 'learner',
    actor: 'test',
  });

  const grant1 = await adminManualGrantPlan({
    userId: learner.id,
    planTier: 'self_study',
    durationDays: 30,
    actor: 'admin',
    actorId: 'admin-root',
  });
  assert.ok(grant1.expiresAt);
  const u1 = await dbFindUserById(learner.id);
  assert.equal(u1?.planTier, 'self_study');

  // Revoke back to free
  const revoke = await adminManualGrantPlan({
    userId: learner.id,
    planTier: 'free',
    durationDays: 0,
    actor: 'admin',
    actorId: 'admin-root',
  });
  assert.equal(revoke.expiresAt, null);
  const u2 = await dbFindUserById(learner.id);
  assert.equal(u2?.planTier, 'free');
});

test('Phase 26: adminGenerateClubCodeBatch generates 10 unique single-use codes immediately redeemable by learners', async () => {
  const batch = await adminGenerateClubCodeBatch({
    prefix: 'CLBBK',
    count: 10,
    clubName: 'CLB Tiếng Anh Bách Khoa',
    durationDays: 90,
    createdBy: 'admin',
  });

  assert.equal(batch.length, 10);
  const uniqueCodes = new Set(batch.map((c) => c.code));
  assert.equal(uniqueCodes.size, 10);
  for (const c of batch) {
    assert.ok(c.code.startsWith('CLBBK-'));
    assert.equal(c.kind, 'club_activation');
    assert.equal(c.maxUses, 1);
    assert.equal(c.grantPlanTier, 'club');
    assert.equal(c.grantDurationDays, 90);
    assert.equal(c.clubName, 'CLB Tiếng Anh Bách Khoa');
  }

  // Learner redeems first generated code
  const studentRec = await dbCreateUser({
    username: 'p26_club_student',
    displayName: 'Sinh viên Bách Khoa',
    password: 'password123',
    role: 'learner',
    actor: 'test',
  });
  const studentPublic = toPublicUser(studentRec);

  const firstCode = batch[0].code;
  const redeemed = await redeemClubActivationCode({
    user: studentPublic,
    code: firstCode,
  });
  assert.equal(redeemed.ok, true);
  assert.equal(redeemed.planTier, 'club');
  assert.equal(redeemed.clubName, 'CLB Tiếng Anh Bách Khoa');

  // Re-using the same single-use code must fail
  const secondTry = await redeemClubActivationCode({
    user: studentPublic,
    code: firstCode,
  });
  assert.equal(secondTry.ok, false);
  assert.match(secondTry.error || '', /hết lượt/i);
});
