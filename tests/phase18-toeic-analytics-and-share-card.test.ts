import assert from 'node:assert/strict';
import test from 'node:test';
import { gradeExamAttempt } from '../src/lib/exam-catalog.ts';
import { assembleCustomExamPaper } from '../src/lib/custom-question-bank.ts';
import {
  buildToeicAnalyticsReport,
  resolveToeicPartId,
  targetScoreForTrack,
  TOEIC_PARTS_META,
} from '../src/lib/toeic-analytics.ts';
import type { ExamAttemptSummary, ExamPaper } from '../src/types/exam.ts';

test('Phase 18 — resolveToeicPartId maps all 7 TOEIC Parts accurately by tag, label, and question number', () => {
  assert.equal(TOEIC_PARTS_META.length, 7);
  assert.equal(resolveToeicPartId({ number: 1 }), 'part1');
  assert.equal(resolveToeicPartId({ number: 6 }), 'part1');
  assert.equal(resolveToeicPartId({ number: 7 }), 'part2');
  assert.equal(resolveToeicPartId({ number: 31 }), 'part2');
  assert.equal(resolveToeicPartId({ number: 32 }), 'part3');
  assert.equal(resolveToeicPartId({ number: 70 }), 'part3');
  assert.equal(resolveToeicPartId({ number: 71 }), 'part4');
  assert.equal(resolveToeicPartId({ number: 100 }), 'part4');
  assert.equal(resolveToeicPartId({ number: 101 }), 'part5');
  assert.equal(resolveToeicPartId({ number: 130 }), 'part5');
  assert.equal(resolveToeicPartId({ number: 131 }), 'part6');
  assert.equal(resolveToeicPartId({ number: 146 }), 'part6');
  assert.equal(resolveToeicPartId({ number: 147 }), 'part7');
  assert.equal(resolveToeicPartId({ number: 200 }), 'part7');

  assert.equal(resolveToeicPartId({ partLabel: 'Mini-Listening · Ăn uống' }), 'part2');
  assert.equal(resolveToeicPartId({ partLabel: 'Part 6 · Đoạn ngắn · Văn phòng' }), 'part6');
  assert.equal(resolveToeicPartId({ examId: 'wn-custom-market-abc', number: 3 }), 'part5');
});

test('Phase 18 — gradeExamAttempt automatically records toeic_part1..7 in skillBreakdown', () => {
  const custom = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'part6_cloze',
    questionCount: 10,
    seed: 123,
  });

  const answers: Record<string, string> = {};
  custom.questions.forEach((q, idx) => {
    answers[q.id] = idx < 7 ? q.correctAnswer : q.correctAnswer === 'A' ? 'B' : 'A';
  });

  const graded = gradeExamAttempt({
    exam: custom,
    answers,
    mode: 'mock',
    durationSec: 420,
  });

  // MR-21: Atomic 4-blank Part 6 passages fit 2 complete passages (8 questions) within requested questionCount=10
  assert.equal(graded.summary.correctCount, 7);
  assert.deepEqual(graded.summary.skillBreakdown.toeic_part6, { correct: 7, total: 8 });

  // Also check full LC exam numbering Q1..100 records Part 1, 2, 3, 4
  const mockLc: ExamPaper = {
    ...custom,
    id: 'toeic-ai-600-t2-lc',
    skill: 'listening',
    questions: [
      { ...custom.questions[0], id: 'q1', number: 1, partLabel: 'Part 1', skillTags: ['detail_comprehension'], correctAnswer: 'A' },
      { ...custom.questions[0], id: 'q10', number: 10, partLabel: 'Part 2', skillTags: ['detail_comprehension'], correctAnswer: 'B' },
      { ...custom.questions[0], id: 'q40', number: 40, partLabel: 'Part 3', skillTags: ['detail_comprehension'], correctAnswer: 'C' },
      { ...custom.questions[0], id: 'q80', number: 80, partLabel: 'Part 4', skillTags: ['detail_comprehension'], correctAnswer: 'D' },
    ],
  };
  const gradedLc = gradeExamAttempt({
    exam: mockLc,
    answers: { q1: 'A', q10: 'A', q40: 'C', q80: 'D' },
    mode: 'mock',
    durationSec: 600,
  });
  assert.deepEqual(gradedLc.summary.skillBreakdown.toeic_part1, { correct: 1, total: 1 });
  assert.deepEqual(gradedLc.summary.skillBreakdown.toeic_part2, { correct: 0, total: 1 });
  assert.deepEqual(gradedLc.summary.skillBreakdown.toeic_part3, { correct: 1, total: 1 });
  assert.deepEqual(gradedLc.summary.skillBreakdown.toeic_part4, { correct: 1, total: 1 });
});

test('Phase 18 — buildToeicAnalyticsReport identifies weakest Part, predicts 990 score & builds trend', () => {
  assert.equal(targetScoreForTrack('toeic_550'), 550);
  assert.equal(targetScoreForTrack('toeic_750'), 750);
  assert.equal(targetScoreForTrack('toeic_900'), 900);

  const history: ExamAttemptSummary[] = [
    {
      id: 'a2',
      examId: 'toeic-ai-600-t2-rc',
      examTitle: 'WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)',
      track: 'toeic_lr',
      mode: 'mock',
      correctCount: 78,
      totalCount: 100,
      scoreLabel: 'TOEIC Reading ~385/495',
      numericScore: 385,
      durationSec: 4100,
      skillBreakdown: {
        toeic_part5: { correct: 25, total: 30 }, // 83%
        toeic_part6: { correct: 12, total: 16 }, // 75%
        toeic_part7: { correct: 41, total: 54 }, // 76%
      },
      completedAt: '2026-12-26T10:00:00.000Z',
    },
    {
      id: 'a1',
      examId: 'toeic-ai-600-t2-lc',
      examTitle: 'WordNest TOEIC 600–700 · Bộ 2 — Listening (LC)',
      track: 'toeic_lr',
      mode: 'mock',
      correctCount: 72,
      totalCount: 100,
      scoreLabel: 'TOEIC Listening ~360/495',
      numericScore: 360,
      durationSec: 2600,
      skillBreakdown: {
        toeic_part1: { correct: 5, total: 6 },   // 83%
        toeic_part2: { correct: 13, total: 25 }, // 52% <-- WEAKEST!
        toeic_part3: { correct: 31, total: 39 }, // 79%
        toeic_part4: { correct: 23, total: 30 }, // 77%
      },
      completedAt: '2026-12-25T10:00:00.000Z',
    },
  ];

  const report = buildToeicAnalyticsReport({
    examHistory: history,
    examMistakes: [],
    studyGoalTrack: 'toeic_750',
  });

  assert.equal(report.testedPartCount, 7);
  assert.equal(report.weakestPart?.meta.id, 'part2');
  assert.equal(report.weakestPart?.accuracyPct, 52);
  assert.equal(report.weakestPart?.status, 'weak');
  assert.equal(report.predictedListening, 360);
  assert.equal(report.predictedReading, 385);
  assert.equal(report.predictedTotal, 745);
  assert.equal(report.targetScore, 750);
  assert.equal(report.gapToTarget, 5);
  assert.equal(report.trendPoints.length, 2);
  // Chronological order: a1 (Dec 25) before a2 (Dec 26)
  assert.equal(report.trendPoints[0].attemptId, 'a1');
  assert.equal(report.trendPoints[1].attemptId, 'a2');
});
