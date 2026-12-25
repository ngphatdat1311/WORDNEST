import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyMissions,
  EMPTY_ROADMAP_PROGRESS,
  getCurrentWeekNumber,
  getRoadmapForTrack,
  STUDY_ROADMAPS,
} from '../src/lib/study-roadmaps.ts';
import type { StudyGoalTrack } from '../src/types/wordnest.ts';

test('Phase 5: all 5 study roadmaps define sequential complete weekly plans', () => {
  const tracks: StudyGoalTrack[] = [
    'foundation',
    'toeic_550',
    'toeic_750',
    'toeic_900',
    'ielts_65',
  ];

  for (const track of tracks) {
    const spec = STUDY_ROADMAPS[track];
    assert.ok(spec, `Missing roadmap for ${track}`);
    assert.equal(spec.weeks.length, spec.totalWeeks);
    assert.ok(spec.totalWeeks >= 4 && spec.totalWeeks <= 8);

    spec.weeks.forEach((w, idx) => {
      assert.equal(w.week, idx + 1, `${track} week numbering must be 1..N`);
      assert.ok(w.title.trim().length > 5);
      assert.ok(w.vocabFocusLabel.trim().length > 5);
      assert.ok(w.examFocusLabel.trim().length > 5);
      assert.ok(w.dictationFocusLabel.trim().length > 5);
      assert.ok(w.milestoneVi.trim().length > 10);
    });
  }
});

test('Phase 5: buildDailyMissions produces 3 timed steps and reflects daily completion & week advancement', () => {
  const plan0 = buildDailyMissions({
    track: 'toeic_550',
    dailyMinutes: 30,
    progress: EMPTY_ROADMAP_PROGRESS,
    todayKey: '2026-12-26',
    wordsCount: 0,
    dueCount: 0,
  });

  assert.equal(plan0.currentWeek.week, 1);
  assert.equal(plan0.missions.length, 3);
  assert.equal(plan0.completedCount, 0);
  assert.equal(plan0.missions[0].openVocabDecks, true);

  const planDone = buildDailyMissions({
    track: 'toeic_550',
    dailyMinutes: 45,
    progress: {
      currentWeekByTrack: { toeic_550: 3 },
      completedWeeksByTrack: { toeic_550: [1, 2] },
      dailyCompletedByDate: { '2026-12-26': ['vocab', 'exam', 'listening'] },
    },
    todayKey: '2026-12-26',
    wordsCount: 40,
    dueCount: 12,
  });

  assert.equal(planDone.currentWeek.week, 3);
  assert.equal(planDone.completedCount, 3);
  assert.equal(planDone.missions[0].openVocabDecks, false);
  assert.equal(
    getCurrentWeekNumber('toeic_550', {
      currentWeekByTrack: {},
      completedWeeksByTrack: { toeic_550: [1, 2] },
      dailyCompletedByDate: {},
    }),
    3
  );
  assert.equal(getRoadmapForTrack('ielts_65').totalWeeks, 8);
});
