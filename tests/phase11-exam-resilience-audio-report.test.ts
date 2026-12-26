import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearExamDraft,
  listExamDrafts,
  loadExamDraft,
  saveExamDraft,
} from '../src/lib/exam-draft-storage.ts';
import {
  claimAudioChannel,
  releaseAudioChannel,
  stopAllAudioChannels,
} from '../src/lib/audio-coordinator.ts';
import {
  getStaticQuestionExplanation,
  STATIC_EXAM_EXPLANATIONS,
} from '../src/lib/exam-static-explanations.ts';
import type { ExamQuestion } from '../src/types/exam.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

test('Phase 11: exam auto-draft storage saves, reloads, lists, and clears unfinished drafts reliably', () => {
  const mem = createMemoryStorage();

  const saved = saveExamDraft(
    {
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'WordNest TOEIC 450–550 · Bộ 1 — Reading',
      mode: 'mock',
      answers: { q101: 'A', q102: 'C', q103: 'B' },
      flagged: { q102: true },
      qIndex: 2,
      remainingSec: 3600,
      totalQuestions: 100,
    },
    mem
  );

  assert.equal(saved.answeredCount, 3);

  const loaded = loadExamDraft('toeic-ai-450-t1-rc', mem);
  assert.ok(loaded);
  assert.equal(loaded.answeredCount, 3);
  assert.equal(loaded.qIndex, 2);
  assert.equal(loaded.answers.q102, 'C');
  assert.equal(loaded.flagged.q102, true);
  assert.equal(listExamDrafts(mem).length, 1);

  clearExamDraft('toeic-ai-450-t1-rc', mem);
  assert.equal(loadExamDraft('toeic-ai-450-t1-rc', mem), null);
  assert.equal(listExamDrafts(mem).length, 0);
});

test('Phase 11: audio channel coordinator prevents exam audio & Cô My voice from ever overlapping', () => {
  stopAllAudioChannels();
  let examPaused = 0;
  let tutorStopped = 0;

  claimAudioChannel('exam_audio', () => {
    examPaused += 1;
  });
  assert.equal(examPaused, 0);

  // Starting Cô My voice must automatically pause exam audio
  claimAudioChannel('tutor_voice', () => {
    tutorStopped += 1;
  });
  assert.equal(examPaused, 1);
  assert.equal(tutorStopped, 0);

  // Resuming exam audio must automatically stop Cô My voice
  claimAudioChannel('exam_audio', () => {
    examPaused += 1;
  });
  assert.equal(tutorStopped, 1);

  releaseAudioChannel('exam_audio');
  stopAllAudioChannels();
});

test('Phase 11: 2-tier static explanation resolver returns instant 0đ explanations from embedded fields & static bank', () => {
  const sampleQ: ExamQuestion = {
    id: 'q101',
    number: 101,
    partLabel: 'Part 5',
    type: 'mcq',
    prompt: 'The manager _____ the schedule yesterday.',
    options: [
      { id: 'A', label: 'A', text: 'approved' },
      { id: 'B', label: 'B', text: 'approves' },
    ],
    correctAnswer: 'A',
    skillTags: ['grammar_tense'],
    socraticHintVi: 'Nhìn trạng từ chỉ thời gian ở cuối câu nhé.',
    explanationVi: 'Có trạng từ "yesterday" nên chia quá khứ đơn: approved.',
    trapNoteVi: 'Đừng chọn B (hiện tại đơn) vì câu đã có mốc thời gian quá khứ rõ ràng.',
    evidenceQuote: 'yesterday',
  };

  const embedded = getStaticQuestionExplanation('custom-exam-1', sampleQ);
  assert.ok(embedded);
  assert.equal(embedded.source, 'question_embedded');
  assert.ok(embedded.explanationVi.includes('quá khứ đơn'));
  assert.ok(embedded.trapNoteVi?.includes('Đừng chọn B'));

  // Banked explanation takes priority when present
  STATIC_EXAM_EXPLANATIONS['__test_bank_exam__'] = {
    101: {
      explanationVi: 'Lời giải tĩnh chuẩn hóa từ kho đề WordNest.',
      evidenceQuote: 'yesterday',
      trapNoteVi: 'Cẩn thận bẫy thì hiện tại.',
    },
  };
  try {
    const banked = getStaticQuestionExplanation('__test_bank_exam__', sampleQ);
    assert.ok(banked);
    assert.equal(banked.source, 'static_bank');
    assert.equal(banked.explanationVi, 'Lời giải tĩnh chuẩn hóa từ kho đề WordNest.');
  } finally {
    delete STATIC_EXAM_EXPLANATIONS['__test_bank_exam__'];
  }
});
