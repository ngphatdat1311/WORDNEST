import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyMinutesToWordGoal,
  evaluatePlacementResult,
  PLACEMENT_TEST_QUESTIONS,
  STUDY_GOAL_TRACKS,
} from '../src/lib/placement-test.ts';

test('Phase 3: placement test ships 10 well-formed questions across 3 skills (3L + 4V + 3G)', () => {
  assert.equal(PLACEMENT_TEST_QUESTIONS.length, 10);

  const ids = new Set<string>();
  const skillCounts = { listening: 0, vocabulary: 0, grammar: 0 };

  for (const q of PLACEMENT_TEST_QUESTIONS) {
    assert.equal(ids.has(q.id), false, `Duplicate question id: ${q.id}`);
    ids.add(q.id);
    skillCounts[q.skill]++;
    assert.equal(q.options.length, 4, `Question ${q.id} must have 4 options`);
    const optIds = q.options.map((o) => o.id);
    assert.deepEqual(optIds, ['A', 'B', 'C', 'D']);
    assert.equal(
      optIds.includes(q.correctAnswer),
      true,
      `Question ${q.id} correctAnswer must be in A..D`
    );
    assert.ok(q.explanationVi.trim().length > 10);
    if (q.skill === 'listening') {
      assert.ok(q.audioScript && q.audioScript.trim().length > 10);
    } else {
      assert.ok(q.promptEn && q.promptEn.trim().length > 10);
    }
  }

  assert.deepEqual(skillCounts, { listening: 3, vocabulary: 4, grammar: 3 });
  assert.equal(STUDY_GOAL_TRACKS.length, 5);
});

test('Phase 3: evaluatePlacementResult maps low, mid, and high scores to accurate CEFR & tracks', () => {
  // 0/10 -> foundation (A1-A2)
  const low = evaluatePlacementResult({});
  assert.equal(low.score, 0);
  assert.equal(low.total, 10);
  assert.equal(low.recommendedTrack, 'foundation');
  assert.match(low.estimatedCefr, /A1/);

  // 4/10 -> toeic_550 (A2+-B1)
  const midAnswers: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
  for (const q of PLACEMENT_TEST_QUESTIONS.slice(0, 4)) {
    midAnswers[q.id] = q.correctAnswer;
  }
  const mid = evaluatePlacementResult(midAnswers, 'toeic_550');
  assert.equal(mid.score, 4);
  assert.equal(mid.recommendedTrack, 'toeic_550');
  assert.equal(mid.listeningCorrect, 3);
  assert.equal(mid.vocabCorrect, 1);

  // 10/10 -> high band, respects toeic_900 or ielts_65 preference
  const allRight: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
  for (const q of PLACEMENT_TEST_QUESTIONS) {
    allRight[q.id] = q.correctAnswer;
  }
  const highIelts = evaluatePlacementResult(allRight, 'ielts_65');
  assert.equal(highIelts.score, 10);
  assert.equal(highIelts.recommendedTrack, 'ielts_65');
  assert.match(highIelts.estimatedCefr, /C1/);

  const highToeic = evaluatePlacementResult(allRight, 'toeic_900');
  assert.equal(highToeic.recommendedTrack, 'toeic_900');

  assert.equal(dailyMinutesToWordGoal(15), 10);
  assert.equal(dailyMinutesToWordGoal(30), 15);
  assert.equal(dailyMinutesToWordGoal(45), 25);
});
