import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  API_RATE_LIMITS,
  checkApiRateLimit,
  resetApiRateLimitStoreForTests,
} from '../src/lib/api-rate-limit.server.ts';
import {
  buildAccountPlanSummary,
  createSessionToken,
  dbFindUserByUsername,
  dbIsDeviceActive,
  dbTouchUserDevice,
  toPublicUser,
  verifySessionToken,
} from '../src/lib/auth-db.server.ts';
import {
  canAccessExam,
  canAddCustomLesson,
  canAddFsrsWord,
  canViewStaticExplanation,
  getPlanEntitlements,
  resolveEffectivePlanTier,
} from '../src/lib/plan-entitlements.ts';

test('Phase 23: 4-tier commercial entitlements engine & automatic expiration fallback', () => {
  // Free (Trải Nghiệm)
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-lc').allowed, true);
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-rc').allowed, true);
  assert.equal(canAccessExam('free', 'toeic-ai-600-t2-lc').allowed, false);

  assert.equal(canViewStaticExplanation('free', 1).allowed, true);
  assert.equal(canViewStaticExplanation('free', 15).allowed, true);
  assert.equal(canViewStaticExplanation('free', 16).allowed, false);
  assert.equal(canViewStaticExplanation('free', 100).allowed, false);

  assert.equal(canAddFsrsWord('free', 99).allowed, true);
  assert.equal(canAddFsrsWord('free', 100).allowed, false);
  assert.equal(canAddCustomLesson('free', 4).allowed, true);
  assert.equal(canAddCustomLesson('free', 5).allowed, false);

  const freeSpec = getPlanEntitlements('free');
  assert.equal(freeSpec.tutorQuotaLimit, 3);
  assert.equal(freeSpec.tutorQuotaPeriod, 'ngày');
  assert.equal(freeSpec.canUsePersonalGeminiKey, false);

  // Tự Học (self_study)
  assert.equal(canAccessExam('self_study', 'toeic-ai-600-t2-lc').allowed, true);
  assert.equal(canAccessExam('self_study', 'toeic-ai-850-t1-rc').allowed, true);
  assert.equal(canViewStaticExplanation('self_study', 100).allowed, true);
  assert.equal(canAddFsrsWord('self_study', 5000).allowed, true);
  assert.equal(canAddCustomLesson('self_study', 200).allowed, true);
  assert.equal(getPlanEntitlements('self_study').canUsePersonalGeminiKey, true);

  // Gia Sư Pro & CLB (Phương án 1)
  const proSpec = getPlanEntitlements('pro');
  assert.equal(proSpec.tutorQuotaLimit, 300);
  assert.equal(proSpec.aoedeQuotaLimit, 80);
  assert.equal(proSpec.swGradeLimit, 10);
  assert.equal(proSpec.tutorQuotaPeriod, 'tháng');

  const clubSpec = getPlanEntitlements('club');
  assert.equal(clubSpec.tutorQuotaLimit, 150);
  assert.equal(clubSpec.aoedeQuotaLimit, 30);
  assert.equal(clubSpec.swGradeLimit, 5);
  assert.equal(clubSpec.clubCertificateBadge, true);

  // Expired Pro subscription automatically falls back to Free
  const expiredTier = resolveEffectivePlanTier({
    role: 'learner',
    planTier: 'pro',
    planExpiresAt: '2025-01-01T00:00:00.000Z',
  });
  assert.equal(expiredTier, 'free');

  const activeTier = resolveEffectivePlanTier({
    role: 'learner',
    planTier: 'pro',
    planExpiresAt: '2099-01-01T00:00:00.000Z',
  });
  assert.equal(activeTier, 'pro');
});

test('Phase 23: Device concurrent cap (2 for Free, 3 for Paid) embeds deviceId & evicts oldest device on overflow', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase23-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const hv1 = await dbFindUserByUsername('hocvien1');
    const hv2 = await dbFindUserByUsername('hocvien2');
    const hv3 = await dbFindUserByUsername('hocvien3');
    assert.ok(hv1 && hv2 && hv3);

    // Seeded learners represent Pro (3 devices), Self-Study (3 devices), and Free (2 devices)
    assert.equal(buildAccountPlanSummary(toPublicUser(hv1)).tier, 'pro');
    assert.equal(buildAccountPlanSummary(toPublicUser(hv2)).tier, 'self_study');
    assert.equal(buildAccountPlanSummary(toPublicUser(hv3)).tier, 'free');

    // Free user (hocvien3): 2-device cap evicts device #1 on 3rd login
    await dbTouchUserDevice({ userId: hv3.id, deviceId: 'free_laptop_1', userAgent: 'Chrome Windows' });
    await new Promise((r) => setTimeout(r, 15));
    await dbTouchUserDevice({ userId: hv3.id, deviceId: 'free_phone_2', userAgent: 'Safari iPhone' });
    await new Promise((r) => setTimeout(r, 15));
    const freeTouch3 = await dbTouchUserDevice({
      userId: hv3.id,
      deviceId: 'free_tablet_3',
      userAgent: 'Safari iPad',
    });
    assert.equal(freeTouch3.evictedDevice?.id, 'free_laptop_1');
    assert.equal(await dbIsDeviceActive(hv3.id, 'free_laptop_1'), false);

    // Pro user (hocvien1): 3-device cap keeps Laptop + Phone + iPad active, evicts #1 on 4th login (UX-304)
    await dbTouchUserDevice({ userId: hv1.id, deviceId: 'dev_laptop_1', userAgent: 'Chrome Windows' });
    const tok1 = createSessionToken(hv1, 3600, 'dev_laptop_1');
    assert.equal(verifySessionToken(tok1)?.did, 'dev_laptop_1');
    await new Promise((r) => setTimeout(r, 15));

    await dbTouchUserDevice({ userId: hv1.id, deviceId: 'dev_phone_2', userAgent: 'Safari iPhone' });
    await new Promise((r) => setTimeout(r, 15));
    const touch3 = await dbTouchUserDevice({
      userId: hv1.id,
      deviceId: 'dev_tablet_3',
      userAgent: 'Safari iPad',
    });
    assert.equal(touch3.evictedDevice, undefined);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_laptop_1'), true);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_phone_2'), true);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_tablet_3'), true);
    await new Promise((r) => setTimeout(r, 15));

    // Login Device #4 -> Device #1 MUST be evicted immediately!
    const touch4 = await dbTouchUserDevice({
      userId: hv1.id,
      deviceId: 'dev_office_4',
      userAgent: 'Edge Office',
    });
    assert.equal(touch4.evictedDevice?.id, 'dev_laptop_1');
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_laptop_1'), false);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_phone_2'), true);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_tablet_3'), true);
    assert.equal(await dbIsDeviceActive(hv1.id, 'dev_office_4'), true);
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 23: Sliding-window API rate limiter blocks spam bursts & resets after window', () => {
  resetApiRateLimitStoreForTests();
  const baseTime = 1_700_000_000_000;
  for (let i = 0; i < API_RATE_LIMITS.authOtp.maxRequests; i++) {
    const res = checkApiRateLimit(API_RATE_LIMITS.authOtp, 'spammer@test.vn', baseTime + i * 100);
    assert.equal(res.allowed, true);
  }
  const blocked = checkApiRateLimit(API_RATE_LIMITS.authOtp, 'spammer@test.vn', baseTime + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);

  // Resets after window expires
  const afterWindow = checkApiRateLimit(
    API_RATE_LIMITS.authOtp,
    'spammer@test.vn',
    baseTime + API_RATE_LIMITS.authOtp.windowMs + 1000
  );
  assert.equal(afterWindow.allowed, true);
});
