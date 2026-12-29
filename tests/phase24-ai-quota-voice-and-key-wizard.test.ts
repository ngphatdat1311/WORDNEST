import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkAndConsumeTutorQuota,
  evaluateAndConsumeAoedePolicy,
  getQuotaPeriodKeys,
  getUserLiveTutorQuotaSummary,
} from '../src/lib/ai-quota-guard.server.ts';
import {
  dbFindUserByUsername,
  toPublicUser,
} from '../src/lib/auth-db.server.ts';
import { commercialIncrementQuota } from '../src/lib/commercial-db.server.ts';

test('Phase 24: Free daily 3-turn cap, Pro 80 Aoede -> Hoài My voice rotation, 300-turn cap & personal key bypass', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase24-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const freeRecord = await dbFindUserByUsername('hocvien3');
    const proRecord = await dbFindUserByUsername('hocvien1');
    assert.ok(freeRecord && proRecord);
    const freeUser = toPublicUser(freeRecord);
    const proUser = toPublicUser(proRecord);

    const day1 = new Date('2026-12-26T10:00:00.000Z');
    const day2 = new Date('2026-12-27T10:00:00.000Z');
    const { monthKey } = getQuotaPeriodKeys(day1);

    // 1. Free tier: 3 turns/day allowed, 4th blocked, next day resets cleanly
    for (let i = 1; i <= 3; i++) {
      const r = await checkAndConsumeTutorQuota(freeUser, { now: day1 });
      assert.equal(r.allowed, true);
      assert.equal(r.used, i);
      assert.equal(r.remaining, 3 - i);
    }
    const freeBlocked = await checkAndConsumeTutorQuota(freeUser, { now: day1 });
    assert.equal(freeBlocked.allowed, false);
    assert.match(freeBlocked.reasonVi || '', /3 lượt/);

    const freeNextDay = await checkAndConsumeTutorQuota(freeUser, { now: day2 });
    assert.equal(freeNextDay.allowed, true);
    assert.equal(freeNextDay.used, 1);

    // 2. Pro tier: simulate 79 Aoede turns -> turn 80 still gets Aoede, turn 81 smoothly routes to Hoài My 0đ
    await commercialIncrementQuota({
      userId: proUser.id,
      periodKey: monthKey,
      metric: 'aoede_turns',
      delta: 79,
    });
    const turn80Voice = await evaluateAndConsumeAoedePolicy(proUser, { now: day1 });
    assert.equal(turn80Voice.allowAoede, true);
    assert.equal(turn80Voice.aoedeUsed, 80);
    assert.equal(turn80Voice.voicePolicyHeader, 'aoede_quota_ok');

    const turn81Voice = await evaluateAndConsumeAoedePolicy(proUser, { now: day1 });
    assert.equal(turn81Voice.allowAoede, false);
    assert.equal(turn81Voice.voicePolicyHeader, 'pro_hoaimy_eco');

    // 3. Pro tier: simulate 299 tutor turns -> turn 300 allowed, turn 301 suggests personal Gemini key
    await commercialIncrementQuota({
      userId: proUser.id,
      periodKey: monthKey,
      metric: 'tutor_turns',
      delta: 299,
    });
    const turn300 = await checkAndConsumeTutorQuota(proUser, { now: day1 });
    assert.equal(turn300.allowed, true);
    assert.equal(turn300.used, 300);
    assert.equal(turn300.remaining, 0);

    const turn301 = await checkAndConsumeTutorQuota(proUser, { now: day1 });
    assert.equal(turn301.allowed, false);
    assert.equal(turn301.canUsePersonalKey, true);
    assert.match(turn301.reasonVi || '', /300 lượt/);
    assert.match(turn301.reasonVi || '', /60 giây/);

    // 4. Personal Gemini key bypasses both 300-turn cap and 80-turn Aoede cap!
    const withPersonalKey = await checkAndConsumeTutorQuota(proUser, {
      hasPersonalKey: true,
      now: day1,
    });
    assert.equal(withPersonalKey.allowed, true);
    assert.equal(withPersonalKey.bypassedByPersonalKey, true);

    const voiceWithPersonalKey = await evaluateAndConsumeAoedePolicy(proUser, {
      hasPersonalKey: true,
      now: day1,
    });
    assert.equal(voiceWithPersonalKey.allowAoede, true);
    assert.equal(voiceWithPersonalKey.voicePolicyHeader, 'personal_key');

    // 5. Live summary reflects exact counts
    const summary = await getUserLiveTutorQuotaSummary(proUser, day1);
    assert.equal(summary.used, 300);
    assert.equal(summary.remaining, 0);
    assert.equal(summary.aoedeUsed, 80);
    assert.equal(summary.aoedeLimit, 80);
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
