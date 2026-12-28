import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams-meta.ts';
import {
  clearExamDraft,
  listExamDrafts,
  loadExamDraft,
  saveExamDraft,
} from '../src/lib/exam-draft-storage.ts';
import {
  clearPendingBuilderPreset,
  clearReturnToDraftExam,
  consumePendingBuilderPreset,
  evaluateTrackMilestoneStatus,
  getRoadmapWeekKnowledgeLink,
  getVocabDeckExamBenefitVi,
  inferPracticePresetFromQuestion,
  isNonStandardExamId,
  loadReturnToDraftExam,
  savePendingBuilderPreset,
  saveReturnToDraftExam,
} from '../src/lib/knowledge-links.ts';
import { getRoadmapForTrack } from '../src/lib/study-roadmaps.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import { ALL_VOCAB_DECKS } from '../src/lib/vocab-deck-catalog.ts';
import type { ExamAttemptSummary } from '../src/types/exam.ts';
import type { StudyGoalTrack } from '../src/types/wordnest.ts';

const VISIBLE_TRACKS: StudyGoalTrack[] = ['foundation', 'toeic_550', 'toeic_750', 'toeic_900'];

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

test('Every roadmap week across visible tracks maps to a real standard TOEIC exam ID', () => {
  const validExamIds = new Set(AI_GENERATED_EXAM_SPECS.map((s) => s.id));
  for (const track of VISIBLE_TRACKS) {
    const roadmap = getRoadmapForTrack(track);
    for (const week of roadmap.weeks) {
      const link = getRoadmapWeekKnowledgeLink(track, week.week);
      assert.ok(
        validExamIds.has(link.milestoneExamId),
        `Track ${track} week ${week.week} points to unknown examId ${link.milestoneExamId}`
      );
      assert.ok(link.partHintVi.trim().length > 5, 'partHintVi must be descriptive');
      assert.ok(link.builderPreset.reasonLabelVi.trim().length > 5, 'reasonLabelVi must be non-empty');
      assert.ok(
        (link.builderPreset.questionCount || 0) >= 10,
        'builderPreset should generate at least 10 questions'
      );
    }
  }
});

test('inferPracticePresetFromQuestion routes Listening, Grammar, Part 6, Part 7, and preserves targetLevel', () => {
  const listeningPreset = inferPracticePresetFromQuestion({
    partLabel: 'Part 2 - Question-Response',
    explanationVi: 'Nghe bẫy đồng âm ở câu hỏi Wh-',
    targetLevel: '600-700',
  });
  assert.equal(listeningPreset.formatFilter, 'mini_listening');
  assert.equal(listeningPreset.levelFilter, '600-700');

  const wordFormPreset = inferPracticePresetFromQuestion({
    partLabel: 'Part 5',
    theoryTitle: 'Từ loại (Word Form) đứng sau tính từ sở hữu',
    targetLevel: '450-550',
  });
  assert.equal(wordFormPreset.formatFilter, 'part5');
  assert.equal(wordFormPreset.levelFilter, '450-550');
  assert.deepEqual(wordFormPreset.grammars, ['word_form']);

  const prepPreset = inferPracticePresetFromQuestion({
    partLabel: 'Part 5',
    explanationVi: 'Phân biệt liên từ although và giới từ despite',
  });
  assert.deepEqual(prepPreset.grammars, ['prepositions_conj']);

  const relPreset = inferPracticePresetFromQuestion({
    partLabel: 'Part 5',
    explanationVi: 'Mệnh đề quan hệ rút gọn dùng V-ed',
  });
  assert.deepEqual(relPreset.grammars, ['relative_clauses']);

  const part6Preset = inferPracticePresetFromQuestion({
    partLabel: 'Part 6 - Text Completion',
    explanationVi: 'Chèn câu phù hợp mạch văn đoạn email',
  });
  assert.equal(part6Preset.formatFilter, 'part6_cloze');

  const part7Preset = inferPracticePresetFromQuestion({
    partLabel: 'Part 7 - Single Passage',
    explanationVi: 'Đọc hiểu tìm thông tin suy luận',
    targetLevel: '850-990',
  });
  assert.equal(part7Preset.formatFilter, 'part7_mini');
  assert.equal(part7Preset.levelFilter, '850-990');
});

test('evaluateTrackMilestoneStatus strictly counts only standard TOEIC exams (rejecting wn-custom, wn-mistake, custom-boss)', () => {
  assert.equal(isNonStandardExamId('wn-custom-market-xyz'), true);
  assert.equal(isNonStandardExamId('wn-mistake-drill-123'), true);
  assert.equal(isNonStandardExamId('custom-boss-stage-1-office-basics'), true);
  assert.equal(isNonStandardExamId('toeic-custom-12345'), true);
  assert.equal(isNonStandardExamId('toeic-ai-450-t1-rc'), false);
  assert.equal(isNonStandardExamId('toeic-ai-850-t1-lc'), false);

  // Empty history -> not achieved, coaching advice
  const empty = evaluateTrackMilestoneStatus('toeic_550', [], 1);
  assert.equal(empty.achieved, false);
  assert.equal(empty.attemptsCount, 0);
  assert.equal(empty.bestEstimated990, null);
  assert.match(empty.adviceVi, /450|550/);

  // Custom practice exams (even 20-30 questions at 100% score!) must NOT unlock the standard milestone!
  const customOnlyHistory: ExamAttemptSummary[] = [
    {
      id: 'att-custom-1',
      examId: 'toeic-custom-12345',
      examTitle: 'Bài luyện ngắn 10 câu',
      track: 'toeic_lr',
      mode: 'tutor',
      completedAt: new Date().toISOString(),
      answeredCount: 10,
      totalCount: 10,
      correctCount: 10,
      scoreLabel: '10/10',
      numericScore: 100,
      durationSec: 240,
      skillBreakdown: {},
    },
    {
      id: 'att-custom-2',
      examId: 'wn-custom-market-99999',
      examTitle: 'Đi chợ Tự lắp 20 câu',
      track: 'toeic_lr',
      mode: 'mock',
      completedAt: new Date().toISOString(),
      answeredCount: 20,
      totalCount: 20,
      correctCount: 20,
      scoreLabel: '20/20',
      numericScore: 100,
      durationSec: 500,
      skillBreakdown: {},
    },
    {
      id: 'att-mistake-drill',
      examId: 'wn-mistake-drill-777',
      examTitle: 'Ôn lỗi sai 20 câu',
      track: 'toeic_lr',
      mode: 'tutor',
      completedAt: new Date().toISOString(),
      answeredCount: 20,
      totalCount: 20,
      correctCount: 20,
      scoreLabel: '20/20',
      numericScore: 100,
      durationSec: 400,
      skillBreakdown: {},
    },
  ];
  const afterCustom = evaluateTrackMilestoneStatus('toeic_550', customOnlyHistory, 1);
  assert.equal(afterCustom.achieved, false, 'Custom/mistake drills must NOT count as standard TOEIC milestone');
  assert.equal(afterCustom.attemptsCount, 0);

  // Standard TOEIC exam below target -> not achieved, gives gap coaching
  const belowHistory: ExamAttemptSummary[] = [
    {
      id: 'att-std-low',
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'WordNest TOEIC 450-550 · Bộ 1 (RC)',
      track: 'toeic_lr',
      mode: 'mock',
      completedAt: new Date().toISOString(),
      answeredCount: 100,
      totalCount: 100,
      correctCount: 45,
      scoreLabel: 'TOEIC ~445',
      numericScore: 445,
      durationSec: 4200,
      skillBreakdown: {},
    },
  ];
  const below = evaluateTrackMilestoneStatus('toeic_550', belowHistory, 4);
  assert.equal(below.achieved, false);
  assert.equal(below.attemptsCount, 1);
  assert.ok((below.bestEstimated990 || 0) < 550);
  assert.match(below.adviceVi, /còn cách mốc/);

  // Standard TOEIC exam meeting target -> achieved!
  const passHistory: ExamAttemptSummary[] = [
    ...belowHistory,
    {
      id: 'att-std-pass',
      examId: 'toeic-ai-450-t1-lc',
      examTitle: 'WordNest TOEIC 450-550 · Bộ 1 (LC)',
      track: 'toeic_lr',
      mode: 'mock',
      completedAt: new Date().toISOString(),
      answeredCount: 100,
      totalCount: 100,
      correctCount: 70,
      scoreLabel: 'TOEIC ~695',
      numericScore: 695,
      durationSec: 2700,
      skillBreakdown: {},
    },
  ];
  const passed = evaluateTrackMilestoneStatus('toeic_550', passHistory, 4);
  assert.equal(passed.achieved, true);
  assert.equal(passed.attemptsCount, 2);
  assert.ok((passed.bestEstimated990 || 0) >= 550);
});

test('Wrong question -> Knowledge/Practice drill -> Return to unfinished Standard Exam preserves 100% of examDrafts', () => {
  const localMem = createMemoryStorage();
  const sessionMem = createMemoryStorage();

  // 1. Learner is halfway through a Standard TOEIC exam (draft auto-saved)
  saveExamDraft(
    {
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'WordNest TOEIC 450–550 · Bộ 1 — Reading (RC)',
      mode: 'tutor',
      answers: {
        'toeic-ai-450-t1-rc_q101': 'B',
        'toeic-ai-450-t1-rc_q102': 'A',
        'toeic-ai-450-t1-rc_q103': 'D',
      },
      flagged: { 'toeic-ai-450-t1-rc_q102': true },
      qIndex: 2,
      remainingSec: 3920,
      totalQuestions: 100,
    },
    localMem
  );

  // 2. Learner clicks "Luyện thêm 10 câu cùng dạng" from Q103 explanation
  const preset = inferPracticePresetFromQuestion({
    questionNumber: 103,
    partLabel: 'Part 5 · Incomplete Sentences',
    theoryTitle: 'Từ loại (Word Form)',
    explanationVi: 'Cần tính từ đứng trước danh từ',
    targetLevel: '450-550',
  });
  savePendingBuilderPreset(preset, sessionMem);
  saveReturnToDraftExam(
    {
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'WordNest TOEIC 450–550 · Bộ 1 — Reading (RC)',
      mode: 'tutor',
      questionId: 'toeic-ai-450-t1-rc_q103',
      questionNumber: 103,
    },
    sessionMem
  );

  const consumedPreset = consumePendingBuilderPreset(sessionMem);
  assert.ok(consumedPreset);
  assert.deepEqual(consumedPreset.grammars, ['word_form']);
  assert.equal(consumedPreset.levelFilter, '450-550');

  // 3. Learner takes & submits a 10-question custom practice drill (`wn-custom-market-*`)
  saveExamDraft(
    {
      examId: 'wn-custom-market-drill-1',
      examTitle: 'Bài luyện 10 câu Từ loại',
      mode: 'tutor',
      answers: { q1: 'A' },
      flagged: {},
      qIndex: 0,
      remainingSec: 500,
      totalQuestions: 10,
    },
    localMem
  );
  clearExamDraft('wn-custom-market-drill-1', localMem);

  // 4. Return pointer and Standard Exam draft MUST still be 100% intact!
  const returnCtx = loadReturnToDraftExam(sessionMem);
  assert.ok(returnCtx);
  assert.equal(returnCtx.examId, 'toeic-ai-450-t1-rc');
  assert.equal(returnCtx.questionId, 'toeic-ai-450-t1-rc_q103');

  const restoredDraft = loadExamDraft(returnCtx.examId, localMem);
  assert.ok(restoredDraft, 'Standard exam draft must NOT be overwritten or cleared by practice drill');
  assert.equal(restoredDraft.answeredCount, 3);
  assert.equal(restoredDraft.answers['toeic-ai-450-t1-rc_q103'], 'D');
  assert.equal(restoredDraft.flagged['toeic-ai-450-t1-rc_q102'], true);
  assert.equal(restoredDraft.qIndex, 2);
  assert.equal(restoredDraft.remainingSec, 3920);
  assert.equal(restoredDraft.mode, 'tutor');
  assert.equal(listExamDrafts(localMem).length, 1);

  // Ephemeral custom exam IDs are never stored as return-to-draft targets
  clearReturnToDraftExam(sessionMem);
  clearPendingBuilderPreset(sessionMem);
  saveReturnToDraftExam(
    { examId: 'wn-custom-market-1', examTitle: 'Fake', mode: 'tutor' },
    sessionMem
  );
  assert.equal(loadReturnToDraftExam(sessionMem), null);

  // Cross-device sync also preserves unfinished mock exam drafts alongside journey progress
  const mockDraft = saveExamDraft(
    {
      examId: 'toeic-ai-450-t1-lc',
      examTitle: 'WordNest TOEIC 450–550 · Bộ 1 — Listening (LC)',
      mode: 'mock',
      answers: { 'toeic-ai-450-t1-lc_q1': 'C' },
      flagged: {},
      qIndex: 0,
      remainingSec: 2500,
      totalQuestions: 100,
      audioCurrentSec: 42,
    },
    localMem
  );
  const synced = mergeWordNestBackups(
    { words: [], examDrafts: { [mockDraft.examId]: mockDraft } },
    { words: [], examDrafts: {} }
  );
  const syncedDraft = synced.examDrafts?.[mockDraft.examId] as { mode?: string; audioCurrentSec?: number } | undefined;
  assert.ok(syncedDraft);
  assert.equal(syncedDraft.mode, 'mock');
  assert.equal(syncedDraft.audioCurrentSec, 42);
});

test('getVocabDeckExamBenefitVi provides plain Vietnamese TOEIC benefit for every deck', () => {
  for (const deck of ALL_VOCAB_DECKS) {
    const hint = getVocabDeckExamBenefitVi(deck.id, deck.shelf);
    assert.ok(hint.trim().length > 8, `Deck ${deck.id} must have a clear TOEIC benefit hint`);
  }
});
