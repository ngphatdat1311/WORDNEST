import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AI_EXAM_LEVELS } from '../src/lib/ai-exam-levels.ts';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams-meta.ts';
import { FREE_CUSTOM_BUILDER_MAX_QUESTIONS } from '../src/lib/custom-question-bank-meta.ts';
import {
  assembleCustomExamPaper,
  CUSTOM_QUESTION_BANK,
  previewCustomExam,
} from '../src/lib/custom-question-bank.server.ts';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import {
  applyJourneyBossResult,
  applyJourneyNodeCompletion,
  applySetActiveJourneyStage,
  BOSS_PASS_PERCENT,
  BOSS_STAR_UPGRADE_XP,
  computeBossStars,
  computeBossXpEarned,
  computeJourneySummary,
  computeMinimumXpFromStages,
  EMPTY_JOURNEY_PROGRESS,
  GAME_JOURNEY_STAGES,
  getJourneyRankTitleVi,
  getJourneyStageStatus,
  getRecommendedStartStageId,
  getRecommendedStartStageOrder,
  isJourneyStageUnlocked,
  JOURNEY_STAGE_STATUS_LABELS_VI,
  mergeJourneyProgress,
  resolveJourneyEntryOrder,
  sanitizeJourneyProgress,
} from '../src/lib/game-journey.ts';
import { evaluateTrackMilestoneStatus } from '../src/lib/knowledge-links.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import { TOEIC_AUDIO_DICTATION_LESSONS } from '../src/lib/toeic-audio-dictation-lessons.ts';
import { ALL_VOCAB_DECKS } from '../src/lib/vocab-deck-catalog.ts';
import type { ExamAttemptSummary, ExamMistakeRecord } from '../src/types/exam.ts';
import type { JourneyProgressState, PlacementProfile, WordNestBackupV1 } from '../src/types/wordnest.ts';

const PAID_MINI_LISTENING_IDS = CUSTOM_QUESTION_BANK.filter(
  (q) => q.format === 'mini_listening'
).map((q) => q.id);

test('All 6 Game Journey stages reference real decks (on disk), real audio dictation (on disk), real standard TOEIC exams (100 keys), and only the 4 real exam levels', () => {
  assert.equal(GAME_JOURNEY_STAGES.length, 6);
  const validLevels = new Set(AI_EXAM_LEVELS.map((l) => l.id));
  assert.equal(validLevels.size, 4, 'Must stay strictly on the 4 real TOEIC levels');
  const validExamIds = new Set(AI_GENERATED_EXAM_SPECS.map((e) => e.id));
  const deckMap = new Map(ALL_VOCAB_DECKS.map((d) => [d.id, d]));
  const dictMap = new Map(TOEIC_AUDIO_DICTATION_LESSONS.map((l) => [l.id, l]));

  for (const stage of GAME_JOURNEY_STAGES) {
    assert.ok(validLevels.has(stage.targetExamLevel), `Invalid level on ${stage.id}`);
    assert.ok(validExamIds.has(stage.standardExamId), `Unknown standardExamId ${stage.standardExamId}`);
    const examKeys = AI_EXAM_ANSWER_KEYS[stage.standardExamId];
    assert.ok(
      examKeys && Object.keys(examKeys).length === 100,
      `Standard exam ${stage.standardExamId} must have 100 real answer keys`
    );

    const deck = deckMap.get(stage.vocabDeckId);
    assert.ok(deck, `Unknown vocabDeckId ${stage.vocabDeckId}`);
    if (deck.jsonUrl) {
      const deckAbs = path.join(process.cwd(), 'public', deck.jsonUrl.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(deckAbs), `Vocab deck JSON missing on disk: ${deckAbs}`);
      const rawDeck = JSON.parse(fs.readFileSync(deckAbs, 'utf8'));
      const wordList = Array.isArray(rawDeck) ? rawDeck : rawDeck.words || [];
      assert.ok(wordList.length >= 40, `Vocab deck ${deck.id} must contain real words`);
    }

    const dict = dictMap.get(stage.dictationLessonId);
    assert.ok(dict, `Unknown dictationLessonId ${stage.dictationLessonId}`);
    assert.ok(dict.audioUrl, `Dictation lesson ${dict.id} must have audioUrl`);
    const audioAbs = path.join(process.cwd(), 'public', dict.audioUrl.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(audioAbs), `Dictation MP3 missing on disk: ${audioAbs}`);
    assert.ok(dict.segments.length >= 5, `Dictation ${dict.id} must have timed segments`);
    assert.ok(
      dict.segments.every((seg) => seg.text.trim().length > 5 && Boolean(seg.vi?.trim())),
      `Dictation ${dict.id} segments must have real text & Vietnamese translations`
    );

    assert.ok(stage.lessonPoints.length >= 2, `${stage.id} must have >= 2 real micro-lesson points`);
    assert.equal(stage.practicePreset.journeyStageId, stage.id);
    assert.ok(
      stage.boss.questionCount <= FREE_CUSTOM_BUILDER_MAX_QUESTIONS,
      `${stage.id} boss questionCount must stay within free-tier safe cap (${FREE_CUSTOM_BUILDER_MAX_QUESTIONS})`
    );
    assert.notEqual(
      stage.boss.formatFilter,
      'mini_listening',
      `${stage.id} boss must not require paid-only mini_listening format`
    );
  }
});

test('Every Boss & Practice preset across all 6 stages assembles 10 unique real questions with verified answers & explanations (both Free and Paid)', () => {
  for (const stage of GAME_JOURNEY_STAGES) {
    // Free-tier Boss (excluding paid mini_listening)
    const freeBossCfg = {
      mode: 'market' as const,
      topics: stage.boss.topics,
      grammars: stage.boss.grammars,
      levelFilter: stage.boss.levelFilter,
      formatFilter: stage.boss.formatFilter,
      questionCount: stage.boss.questionCount,
      seed: stage.boss.seedBase,
      excludeIds: PAID_MINI_LISTENING_IDS,
    };
    const freePrev = previewCustomExam(freeBossCfg);
    const freePaper = assembleCustomExamPaper(freeBossCfg);
    assert.equal(freePaper.questions.length, 10, `${stage.id} free boss must produce 10 questions`);
    assert.equal(
      new Set(freePaper.questions.map((q) => q.id)).size,
      10,
      `${stage.id} free boss must not duplicate questions`
    );
    assert.equal(
      freePrev.exactMatchCount,
      10,
      `${stage.id} free boss should hit 10/10 exact matches in bank`
    );
    for (const q of freePaper.questions) {
      assert.ok(q.correctAnswer && q.correctAnswer.trim().length > 0, `Missing answer on ${q.id}`);
      assert.ok(q.explanationVi && q.explanationVi.trim().length > 10, `Missing explanation on ${q.id}`);
      assert.ok(Array.isArray(q.options) && q.options.length >= 3, `Missing options on ${q.id}`);
    }

    // Paid-tier Boss (may include mini_listening — every such question must have audioUrl + audioScript)
    const paidBossCfg = {
      ...freeBossCfg,
      excludeIds: undefined,
    };
    const paidPaper = assembleCustomExamPaper(paidBossCfg);
    assert.equal(paidPaper.questions.length, 10, `${stage.id} paid boss must produce 10 questions`);
    for (const q of paidPaper.questions) {
      assert.ok(q.correctAnswer && q.correctAnswer.trim().length > 0);
      assert.ok(q.explanationVi && q.explanationVi.trim().length > 10);
      if ((q.partLabel || '').toLowerCase().includes('mini-listening')) {
        assert.ok(q.audioUrl && q.audioScript, `Mini-listening Boss question ${q.id} must carry audioUrl + audioScript`);
      }
    }

    // Stage Practice preset (Node 3)
    const pracPaper = assembleCustomExamPaper({
      mode: stage.practicePreset.mode,
      topics: stage.practicePreset.topics || [],
      grammars: stage.practicePreset.grammars || [],
      levelFilter: stage.practicePreset.levelFilter || 'all',
      formatFilter: stage.practicePreset.formatFilter || 'all',
      questionCount: stage.practicePreset.questionCount || 10,
      seed: stage.boss.seedBase + 1,
      excludeIds: PAID_MINI_LISTENING_IDS,
    });
    assert.equal(
      pracPaper.questions.length,
      10,
      `${stage.id} practice preset must assemble 10 real questions`
    );
    assert.equal(new Set(pracPaper.questions.map((q) => q.id)).size, 10);
  }
});

test('Beginner flow, Boss fail/win rules, anti-cheat locked-stage guard, and honest anti-farming XP', () => {
  // 1. Brand-new beginner (toeic_550, empty journey)
  let journey: JourneyProgressState = EMPTY_JOURNEY_PROGRESS;
  assert.equal(resolveJourneyEntryOrder(journey, 'toeic_550'), 1);
  assert.equal(isJourneyStageUnlocked(1, journey, 'toeic_550'), true);
  for (let order = 2; order <= 6; order++) {
    assert.equal(isJourneyStageUnlocked(order, journey, 'toeic_550'), false);
  }
  assert.equal(getJourneyStageStatus('stage-1-office-basics', journey, 'toeic_550'), 'unlocked');
  assert.equal(getJourneyStageStatus('stage-2-word-form', journey, 'toeic_550'), 'locked');

  // 2. Direct attempts to bypass locks on Stage 2 MUST be rejected cleanly
  assert.equal(applySetActiveJourneyStage(journey, 'stage-2-word-form', 'toeic_550'), null);
  const cheatNode = applyJourneyNodeCompletion(journey, 'stage-2-word-form', 'lesson', 'toeic_550');
  assert.equal(cheatNode.updated, false);
  assert.equal(cheatNode.xpEarned, 0);
  const cheatBoss = applyJourneyBossResult(journey, 'stage-2-word-form', 10, 10, 'toeic_550');
  assert.equal(cheatBoss.accepted, false);
  assert.equal(cheatBoss.outcome.cleared, false);
  assert.equal(cheatBoss.outcome.xpEarned, 0);
  assert.equal(cheatBoss.next.xp, 0);
  assert.equal(cheatBoss.next.stages['stage-2-word-form'], undefined);

  // Invalid total/NaN rejected safely
  const badBoss = applyJourneyBossResult(journey, 'stage-1-office-basics', 5, 0, 'toeic_550');
  assert.equal(badBoss.accepted, false);
  assert.equal(badBoss.outcome.xpEarned, 0);

  // 3. Complete Node 1 once (+20 XP); duplicate completion gives 0 XP
  const n1 = applyJourneyNodeCompletion(journey, 'stage-1-office-basics', 'lesson', 'toeic_550');
  assert.equal(n1.updated, true);
  assert.equal(n1.xpEarned, 20);
  journey = n1.next;
  const n1Dup = applyJourneyNodeCompletion(journey, 'stage-1-office-basics', 'lesson', 'toeic_550');
  assert.equal(n1Dup.updated, false);
  assert.equal(n1Dup.xpEarned, 0);

  // 4. Beginner fails Stage 1 Boss (6/10 = 60% < 70%) -> Stage 2 stays locked, 0 XP, 0 stars, attempts = 1
  const fail1 = applyJourneyBossResult(journey, 'stage-1-office-basics', 6, 10, 'toeic_550');
  assert.equal(fail1.accepted, true);
  assert.equal(fail1.outcome.cleared, false);
  assert.equal(fail1.outcome.pct, 60);
  assert.equal(fail1.outcome.stars, 0);
  assert.equal(fail1.outcome.xpEarned, 0, 'Failing Boss must NOT award farmable XP');
  journey = fail1.next;
  assert.equal(journey.xp, 20);
  assert.equal(journey.stages['stage-1-office-basics']?.bossAttempts, 1);
  assert.equal(journey.stages['stage-1-office-basics']?.bossBestPct, 60);
  assert.equal(journey.stages['stage-1-office-basics']?.bossStars, undefined);
  assert.equal(isJourneyStageUnlocked(2, journey, 'toeic_550'), false);
  assert.equal(getJourneyStageStatus('stage-2-word-form', journey, 'toeic_550'), 'locked');

  // 5. Beginner beats Stage 1 Boss at 7/10 (70% -> 1★) -> Stage 2 unlocks, Stages 3-6 stay locked
  const pass1 = applyJourneyBossResult(journey, 'stage-1-office-basics', 7, 10, 'toeic_550');
  assert.equal(pass1.accepted, true);
  assert.equal(pass1.outcome.cleared, true);
  assert.equal(pass1.outcome.stars, 1);
  assert.equal(pass1.outcome.xpEarned, GAME_JOURNEY_STAGES[0].xpReward);
  journey = pass1.next;
  assert.equal(journey.xp, 20 + GAME_JOURNEY_STAGES[0].xpReward);
  assert.equal(journey.activeStageId, 'stage-2-word-form');
  assert.equal(getJourneyStageStatus('stage-1-office-basics', journey, 'toeic_550'), 'cleared');
  assert.equal(isJourneyStageUnlocked(2, journey, 'toeic_550'), true);
  assert.equal(getJourneyStageStatus('stage-2-word-form', journey, 'toeic_550'), 'unlocked');
  assert.equal(isJourneyStageUnlocked(3, journey, 'toeic_550'), false);

  // 6. Replaying Stage 1 Boss at 70% again (no star upgrade) -> 0 fake XP!
  const replaySame = applyJourneyBossResult(journey, 'stage-1-office-basics', 7, 10, 'toeic_550');
  assert.equal(replaySame.outcome.cleared, true);
  assert.equal(replaySame.outcome.xpEarned, 0, 'Replaying cleared Boss without improving stars gives 0 XP');
  journey = replaySame.next;
  assert.equal(journey.xp, 20 + GAME_JOURNEY_STAGES[0].xpReward);

  // 7. Replaying Stage 1 Boss at 9/10 (90% -> 3★, +2 star delta) -> awards ONLY delta XP (+40 XP)
  const replayUpgrade = applyJourneyBossResult(journey, 'stage-1-office-basics', 9, 10, 'toeic_550');
  assert.equal(replayUpgrade.outcome.stars, 3);
  assert.equal(replayUpgrade.outcome.xpEarned, 2 * BOSS_STAR_UPGRADE_XP);
  journey = replayUpgrade.next;
  assert.equal(journey.stages['stage-1-office-basics']?.bossStars, 3);
  assert.equal(journey.stages['stage-1-office-basics']?.bossBestPct, 90);
  assert.equal(journey.xp, 20 + GAME_JOURNEY_STAGES[0].xpReward + 2 * BOSS_STAR_UPGRADE_XP);

  // Rank cannot jump to "Huyền thoại 900+" without clearing all 6 stages
  assert.notEqual(getJourneyRankTitleVi(1000, 1), 'Huyền thoại 900+');
  assert.equal(getJourneyRankTitleVi(900, 6), 'Huyền thoại 900+');
});

test('Advanced learner via placement test or goal starts at higher stage with skipped stages clearly labeled "Chưa học", zero fake stars/XP, and can revisit earlier stages', () => {
  assert.equal(JOURNEY_STAGE_STATUS_LABELS_VI.skipped_entry, 'Chưa học');
  assert.equal(JOURNEY_STAGE_STATUS_LABELS_VI.locked, 'Đã khóa');
  assert.equal(JOURNEY_STAGE_STATUS_LABELS_VI.cleared, 'Đã vượt');

  assert.equal(getRecommendedStartStageOrder('foundation'), 1);
  assert.equal(getRecommendedStartStageOrder('toeic_550'), 1);
  assert.equal(getRecommendedStartStageOrder('toeic_750'), 3);
  assert.equal(getRecommendedStartStageOrder('toeic_900'), 5);
  assert.equal(getRecommendedStartStageId('toeic_750'), 'stage-3-prepositions-conj');
  assert.equal(getRecommendedStartStageId('toeic_900'), 'stage-5-passive-conditionals');

  const highPlacement: PlacementProfile = {
    score: 9,
    total: 10,
    listeningCorrect: 3,
    listeningTotal: 3,
    vocabCorrect: 3,
    vocabTotal: 4,
    grammarCorrect: 3,
    grammarTotal: 3,
    estimatedCefr: 'B2+',
    estimatedBandLabel: 'TOEIC 750+',
    recommendedTrack: 'toeic_750',
    adviceVi: 'Sẵn sàng vào chặng trung-cao cấp',
    takenAt: new Date().toISOString(),
  };

  // Entry = Stage 3; Stages 1-2 are skipped_entry ("Chưa học"), Stage 3 unlocked, Stages 4-6 locked
  const summary = computeJourneySummary(undefined, 'toeic_550', highPlacement);
  assert.equal(summary.entryOrder, 3);
  assert.equal(summary.activeStage.id, 'stage-3-prepositions-conj');
  assert.equal(summary.clearedCount, 0, 'Jumping to Stage 3 must NOT count earlier stages as cleared');
  assert.equal(summary.totalStars, 0, 'Jumping to Stage 3 must NOT grant fake stars');
  assert.equal(summary.xp, 0, 'Jumping to Stage 3 must NOT grant fake XP');

  assert.equal(
    getJourneyStageStatus('stage-1-office-basics', undefined, 'toeic_550', highPlacement),
    'skipped_entry'
  );
  assert.equal(
    getJourneyStageStatus('stage-2-word-form', undefined, 'toeic_550', highPlacement),
    'skipped_entry'
  );
  assert.equal(
    getJourneyStageStatus('stage-3-prepositions-conj', undefined, 'toeic_550', highPlacement),
    'unlocked'
  );
  assert.equal(
    getJourneyStageStatus('stage-4-relative-part6', undefined, 'toeic_550', highPlacement),
    'locked'
  );

  // Advanced learner CAN go back to Stage 1 ("Chưa học") and beat Boss Stage 1 honestly
  const entryJourney: JourneyProgressState = {
    stages: {},
    xp: 0,
    entryStageOrder: 3,
    activeStageId: 'stage-3-prepositions-conj',
  };
  const revisitSelect = applySetActiveJourneyStage(
    entryJourney,
    'stage-1-office-basics',
    'toeic_750',
    highPlacement
  );
  assert.ok(revisitSelect);
  assert.equal(revisitSelect.activeStageId, 'stage-1-office-basics');

  const revisitWin = applyJourneyBossResult(
    revisitSelect,
    'stage-1-office-basics',
    8,
    10,
    'toeic_750',
    highPlacement
  );
  assert.equal(revisitWin.accepted, true);
  assert.equal(revisitWin.outcome.cleared, true);
  assert.equal(revisitWin.outcome.stars, 2);
  assert.equal(
    getJourneyStageStatus('stage-1-office-basics', revisitWin.next, 'toeic_750', highPlacement),
    'cleared'
  );
  // Stage 2 still remains "Chưa học" (skipped_entry) — never auto-cleared!
  assert.equal(
    getJourneyStageStatus('stage-2-word-form', revisitWin.next, 'toeic_750', highPlacement),
    'skipped_entry'
  );
  assert.equal(
    getJourneyStageStatus('stage-4-relative-part6', revisitWin.next, 'toeic_750', highPlacement),
    'locked',
    'Clearing revisited Stage 1 must NOT unlock Stage 4'
  );
});

test('computeBossStars & computeBossXpEarned award exact stars and delta XP at thresholds', () => {
  assert.equal(computeBossStars(0), 0);
  assert.equal(computeBossStars(69), 0);
  assert.equal(computeBossStars(BOSS_PASS_PERCENT), 1);
  assert.equal(computeBossStars(80), 2);
  assert.equal(computeBossStars(90), 3);
  assert.equal(computeBossStars(100), 3);

  const stage1 = GAME_JOURNEY_STAGES[0];
  assert.equal(computeBossXpEarned(stage1, {}, 65), 0);
  assert.equal(computeBossXpEarned(stage1, {}, 70), stage1.xpReward);
  assert.equal(computeBossXpEarned(stage1, {}, 90), stage1.xpReward + 2 * BOSS_STAR_UPGRADE_XP);
  assert.equal(computeBossXpEarned(stage1, { bossCleared: true, bossStars: 2 }, 80), 0);
  assert.equal(
    computeBossXpEarned(stage1, { bossCleared: true, bossStars: 2 }, 95),
    BOSS_STAR_UPGRADE_XP
  );
});

test('Reload (sanitize) & cross-device sync preserve real progress across devices without fake stars/XP on skipped stages', () => {
  // Corrupted/dirty rehydrate check: strips unknown stage, strips fake stars on failed stage, reconciles passed stage
  const dirty = sanitizeJourneyProgress({
    xp: 120,
    entryStageOrder: 3,
    activeStageId: 'invalid-stage-id',
    stages: {
      'stage-1-office-basics': { bossCleared: false, bossBestPct: 50, bossStars: 3, bossAttempts: 1 },
      'stage-2-word-form': {}, // empty ghost object should be omitted
      'stage-3-prepositions-conj': { lessonDone: true, bossBestPct: 85, bossAttempts: 2 },
      'stage-99-fake': { bossCleared: true, bossStars: 3 },
    },
  });
  assert.ok(dirty);
  assert.equal(dirty.entryStageOrder, 3);
  assert.equal(dirty.activeStageId, undefined);
  assert.equal(dirty.stages['stage-99-fake'], undefined);
  assert.equal(dirty.stages['stage-2-word-form'], undefined, 'Empty ghost stage record must be omitted');
  assert.equal(dirty.stages['stage-1-office-basics']?.bossCleared, undefined);
  assert.equal(dirty.stages['stage-1-office-basics']?.bossStars, undefined, 'Failed stage must NEVER keep fake stars');
  assert.equal(dirty.stages['stage-3-prepositions-conj']?.bossCleared, true);
  assert.equal(dirty.stages['stage-3-prepositions-conj']?.bossStars, 2);

  // Cross-device merge: Device A has entryStageOrder=3 and clears Stage 3; Device B clears Stage 1 offline
  // After merge: BOTH Stage 1 & Stage 3 are preserved, XP reflects both real clears, Stage 2 stays unlearned!
  const devA: JourneyProgressState = {
    xp: 160, // Stage 3 cleared at 2★ (140 + 20)
    entryStageOrder: 3,
    activeStageId: 'stage-4-relative-part6',
    stages: {
      'stage-3-prepositions-conj': {
        bossCleared: true,
        bossBestPct: 80,
        bossStars: 2,
        bossAttempts: 1,
        clearedAt: '2026-12-28T08:00:00.000Z',
      },
    },
  };
  const devB: JourneyProgressState = {
    xp: 120, // Stage 1 lesson (20) + Boss 1★ (100)
    entryStageOrder: 1,
    activeStageId: 'stage-2-word-form',
    stages: {
      'stage-1-office-basics': {
        lessonDone: true,
        bossCleared: true,
        bossBestPct: 70,
        bossStars: 1,
        bossAttempts: 1,
        clearedAt: '2026-12-28T07:30:00.000Z',
      },
    },
  };
  const mergedAB = mergeJourneyProgress(devA, devB);
  assert.ok(mergedAB);
  assert.equal(mergedAB.entryStageOrder, 3, 'Higher entryStageOrder preserved across devices');
  assert.equal(mergedAB.stages['stage-1-office-basics']?.bossCleared, true);
  assert.equal(mergedAB.stages['stage-1-office-basics']?.bossStars, 1);
  assert.equal(mergedAB.stages['stage-3-prepositions-conj']?.bossCleared, true);
  assert.equal(mergedAB.stages['stage-3-prepositions-conj']?.bossStars, 2);
  assert.equal(
    mergedAB.stages['stage-2-word-form'],
    undefined,
    'Skipped Stage 2 MUST remain unlearned with zero fake progress after cross-device merge'
  );
  assert.equal(
    getJourneyStageStatus('stage-2-word-form', mergedAB, 'toeic_750'),
    'skipped_entry'
  );
  // Deterministic XP equals sum of real progress across Stage 1 (120) + Stage 3 (160) = 280
  assert.equal(computeMinimumXpFromStages(mergedAB.stages), 280);
  assert.equal(mergedAB.xp, 280);

  // Full backup sync via mergeWordNestBackups
  const deviceA: WordNestBackupV1 = {
    words: [],
    roadmapProgress: {
      currentWeekByTrack: { toeic_750: 1 },
      completedWeeksByTrack: {},
      dailyCompletedByDate: {},
      journey: devA,
    },
  };
  const deviceB: WordNestBackupV1 = {
    words: [],
    roadmapProgress: {
      currentWeekByTrack: { toeic_750: 2 },
      completedWeeksByTrack: {},
      dailyCompletedByDate: {},
      journey: devB,
    },
  };
  const synced = mergeWordNestBackups(deviceA, deviceB);
  assert.equal(synced.roadmapProgress?.journey?.xp, 280);
  assert.equal(synced.roadmapProgress?.journey?.entryStageOrder, 3);
  assert.equal(synced.roadmapProgress?.journey?.stages['stage-1-office-basics']?.bossCleared, true);
  assert.equal(synced.roadmapProgress?.journey?.stages['stage-3-prepositions-conj']?.bossCleared, true);
  assert.equal(synced.roadmapProgress?.journey?.stages['stage-2-word-form'], undefined);
});

test('Boss runs never pollute Standard TOEIC examHistory or unlock Standard TOEIC milestones', () => {
  // Simulate Boss mistakes synced in backup while examHistory stays completely empty
  const bossMistake: ExamMistakeRecord = {
    id: 'boss-stage-1-office-basics-q1-1',
    examId: 'custom-boss-stage-1-office-basics',
    examTitle: 'Chặng 1 · Boss Chặng 1 · Thử Thách Thời Gian Văn Phòng',
    track: 'toeic_lr',
    questionId: 'bank-q1',
    questionNumber: 1,
    prompt: 'By the time the director arrives, the team ______ the slides.',
    userAnswer: 'A',
    correctAnswer: 'C',
    skillTags: ['tenses', 'office_hr'],
    explanationVi: 'Cụm By the time + Hiện tại đơn -> Tương lai hoàn thành.',
    createdAt: new Date().toISOString(),
  };
  const mergedWithBossMistake = mergeWordNestBackups(
    { words: [], examHistory: [], examMistakes: [bossMistake] },
    { words: [], examHistory: [], examMistakes: [] }
  );
  assert.equal(mergedWithBossMistake.examHistory?.length, 0, 'Boss mistakes must NEVER create examHistory entries');
  assert.equal(mergedWithBossMistake.examMistakes?.length, 1);

  // Even if a Boss or Custom Market drill somehow existed in examHistory at 100% score, milestone MUST reject it
  const nonStandardAttempts: ExamAttemptSummary[] = [
    {
      id: 'boss-run-1',
      examId: 'custom-boss-stage-1-office-basics',
      examTitle: 'Boss Chặng 1',
      track: 'toeic_lr',
      mode: 'tutor',
      correctCount: 10,
      totalCount: 10,
      scoreLabel: '10/10',
      numericScore: 100,
      durationSec: 180,
      skillBreakdown: {},
      completedAt: new Date().toISOString(),
    },
    {
      id: 'market-run-20',
      examId: 'wn-custom-market-abcd1234',
      examTitle: 'Luyện 20 câu Chủ đề',
      track: 'toeic_lr',
      mode: 'tutor',
      correctCount: 20,
      totalCount: 20,
      scoreLabel: '20/20',
      numericScore: 100,
      durationSec: 600,
      skillBreakdown: {},
      completedAt: new Date().toISOString(),
    },
  ];
  const milestone = evaluateTrackMilestoneStatus('toeic_550', nonStandardAttempts, 1);
  assert.equal(milestone.achieved, false);
  assert.equal(milestone.attemptsCount, 0);

  // And Standard TOEIC exams never fake Boss clears
  const stdSummary = computeJourneySummary(undefined, 'toeic_550');
  assert.equal(stdSummary.clearedCount, 0);
  assert.equal(isJourneyStageUnlocked(2, undefined, 'toeic_550'), false);
});
