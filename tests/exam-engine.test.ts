import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfflineTeachingActions,
  convertRatioToIeltsBand,
  convertRatioToToeicScaled,
  EXAM_CATALOG,
  gradeExamAttempt,
} from '../src/lib/exam-catalog.ts';
import { parseBilingualSegments, stripSpeechMarkup } from '../src/lib/bilingual-speech.ts';

describe('WordNest Exam Studio Engine (IELTS & TOEIC)', () => {
  it('provides parallel IELTS Academic and TOEIC LR sample exams with anchored sentences', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic');
    const toeic = EXAM_CATALOG.find((e) => e.track === 'toeic_lr');
    assert.ok(ielts, 'IELTS sample exam must exist');
    assert.ok(toeic, 'TOEIC sample exam must exist');
    assert.ok(ielts.questions.length >= 10);
    assert.ok(toeic.questions.length >= 12);
    assert.ok(ielts.passages[0].paragraphs[0].sentences[0].anchorId.length > 0);
    assert.ok(toeic.vocabHighlights.length >= 5);
  });

  it('accurately converts score ratios to IELTS Bands and TOEIC scaled scores', () => {
    assert.equal(convertRatioToIeltsBand(1.0), 9.0);
    assert.equal(convertRatioToIeltsBand(0.75), 7.0);
    assert.equal(convertRatioToIeltsBand(0), 0);
    assert.equal(convertRatioToToeicScaled(1.0), 990);
    assert.equal(convertRatioToToeicScaled(0), 10);
    assert.equal(convertRatioToToeicScaled(0.5) % 5, 0);
  });

  it('grades IELTS gap-fill, TFNG, and MCQ answers and generates skill breakdowns & mistakes', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const answers: Record<string, string> = {};
    for (const q of ielts.questions) {
      answers[q.id] = q.correctAnswer;
    }
    // Intentionally miss Q2 and use uppercase on gap-fill Q8
    answers['ielts-q2'] = 'TRUE';
    answers['ielts-q8'] = '  PARTICULATE ';

    const res = gradeExamAttempt({
      exam: ielts,
      answers,
      mode: 'mock',
      durationSec: 420,
    });
    assert.equal(res.summary.correctCount, ielts.questions.length - 1);
    assert.equal(res.perQuestionCorrect['ielts-q8'], true);
    assert.equal(res.perQuestionCorrect['ielts-q2'], false);
    assert.equal(res.mistakes.length, 1);
    assert.equal(res.mistakes[0].questionId, 'ielts-q2');
    assert.ok(res.summary.scoreLabel.startsWith('Band '));
  });

  it('splits Vietnamese and English speech markup cleanly for bilingual neural TTS', () => {
    const segs = parseBilingualSegments(
      'Đáp án là <en>FALSE</en> vì cụm <en>more than 92 percent thriving</en> trái ngược với câu hỏi!'
    );
    assert.deepEqual(segs, [
      { lang: 'vi', text: 'Đáp án là' },
      { lang: 'en', text: 'FALSE' },
      { lang: 'vi', text: 'vì cụm' },
      { lang: 'en', text: 'more than 92 percent thriving' },
      { lang: 'vi', text: 'trái ngược với câu hỏi!' },
    ]);
    assert.equal(
      stripSpeechMarkup('Chú ý từ <en>However</en> nhé'),
      'Chú ý từ However nhé'
    );
  });

  it('respects Socratic pedagogy (hints without leaking answer) and emits rich on-paper actions in Review mode', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const q2 = ielts.questions.find((q) => q.id === 'ielts-q2')!;

    const socratic = buildOfflineTeachingActions({
      question: q2,
      pedagogy: 'socratic',
      trigger: 'student_ask',
      studentMessage: 'Gợi ý giúp em, đừng nói đáp án!',
      personaId: 'mai',
    });
    assert.ok(socratic.actions.some((a) => a.type === 'highlight'));
    assert.ok(socratic.actions.some((a) => a.type === 'underline'));
    assert.equal(
      socratic.actions.some((a) => a.type === 'circle'),
      false,
      'Socratic hint must NOT circle the final answer'
    );

    const direct = buildOfflineTeachingActions({
      question: q2,
      pedagogy: 'direct',
      trigger: 'review',
      userAnswer: 'TRUE',
      personaId: 'minh',
    });
    assert.ok(direct.actions.some((a) => a.type === 'highlight'));
    assert.ok(direct.actions.some((a) => a.type === 'strikethrough'));
    assert.ok(direct.actions.some((a) => a.type === 'circle'));
    assert.ok(direct.actions.some((a) => a.type === 'theory_card'));
    assert.ok(direct.actions.some((a) => a.type === 'speak'));
  });
});
