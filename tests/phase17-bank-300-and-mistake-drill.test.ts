import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
  CUSTOM_QUESTION_BANK,
  extractBankQuestionId,
  GRAMMAR_PATTERNS,
  previewCustomExam,
  VOCAB_TOPICS,
} from '../src/lib/custom-question-bank.ts';
import { generateLatexFromExamPaper, parseLatexExamDocument } from '../src/lib/latex-exam.ts';
import type { ExamMistakeRecord } from '../src/types/exam.ts';

test('Phase 17 — Expanded question matrix covers >=50/topic × 6, >=60/grammar × 5, 4 levels & 4 formats with 0 duplicates', () => {
  assert.ok(CUSTOM_QUESTION_BANK.length >= 360, `Expected >= 360 bank questions, got ${CUSTOM_QUESTION_BANK.length}`);

  const ids = new Set<string>();
  const prompts = new Set<string>();
  const byTopic: Record<string, number> = {};
  const byGrammar: Record<string, number> = {};
  const byLevel: Record<string, number> = {};
  const byFormat: Record<string, number> = {};
  const byAns: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };

  for (const q of CUSTOM_QUESTION_BANK) {
    assert.ok(!ids.has(q.id), `Duplicate ID: ${q.id}`);
    ids.add(q.id);

    const normPrompt = q.prompt.trim().toLowerCase();
    assert.ok(!prompts.has(normPrompt), `Duplicate prompt in ${q.id}`);
    prompts.add(normPrompt);

    assert.ok(!`${q.explanationVi}${q.trapNoteVi}${q.socraticHintVi}`.includes('**'), `Raw ** in ${q.id}`);
    const m = q.explanationVi.match(/chọn\s+(?:giới từ|liên từ|trạng từ|tính từ|danh từ|ngay)?\s*([A-D])\b/i);
    if (m) {
      assert.equal(m[1].toUpperCase(), q.correctAnswer, `Explanation letter mismatch in ${q.id}`);
    }

    byTopic[q.topic] = (byTopic[q.topic] || 0) + 1;
    byGrammar[q.grammar] = (byGrammar[q.grammar] || 0) + 1;
    byLevel[q.level] = (byLevel[q.level] || 0) + 1;
    byFormat[q.format || 'part5'] = (byFormat[q.format || 'part5'] || 0) + 1;
    byAns[q.correctAnswer]++;
  }

  for (const t of VOCAB_TOPICS) {
    assert.ok((byTopic[t.id] || 0) >= 50, `Topic ${t.id} should have >= 50 questions`);
  }
  for (const g of GRAMMAR_PATTERNS) {
    assert.ok((byGrammar[g.id] || 0) >= 60, `Grammar ${g.id} should have >= 60 questions`);
  }
  for (const lv of ['450-550', '600-700', '750-850', '850-990']) {
    assert.ok((byLevel[lv] || 0) >= 40, `Level ${lv} should have >= 40 questions`);
  }
  assert.ok((byFormat.part5 || 0) >= 200);
  assert.ok((byFormat.part6_cloze || 0) >= 40);
  assert.ok((byFormat.part7_mini || 0) >= 36);
  assert.ok((byFormat.mini_listening || 0) >= 50);
  for (const letter of ['A', 'B', 'C', 'D']) {
    assert.ok(byAns[letter] >= 65 && byAns[letter] <= 120, `Answer ${letter} skewed: ${byAns[letter]}`);
  }
});

test('Phase 17 — 5 consecutive runs on the same topic produce 50 unique questions with ZERO repeats', () => {
  const seenSoFar: string[] = [];
  const allPicked = new Set<string>();

  for (let run = 0; run < 5; run++) {
    const preview = previewCustomExam({
      mode: 'market',
      topics: ['dining_food'],
      grammars: [],
      levelFilter: 'all',
      questionCount: 10,
      seed: 20270130 + run * 137,
      excludeIds: [...seenSoFar],
    });

    assert.equal(preview.totalSelected, 10);
    assert.equal(preview.unseenCount, 10, `Run ${run + 1} should have 10/10 fresh unseen questions`);
    for (const q of preview.selectedQuestions) {
      assert.equal(q.topic, 'dining_food');
      assert.ok(!allPicked.has(q.id), `Repeated question ${q.id} on run ${run + 1}`);
      allPicked.add(q.id);
      seenSoFar.push(q.id);
    }
  }

  assert.equal(allPicked.size, 50, '5 runs × 10 Qs must cover all 50 unique dining_food questions');
});

test('Phase 17 — Format filter & priorityIds work accurately', () => {
  const part6 = previewCustomExam({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'part6_cloze',
    questionCount: 15,
    seed: 777,
  });
  // MR-21: Part 6 passages are atomic 4-blank groups; requesting 15 returns 12 (3 complete passages, <= requested)
  assert.equal(part6.totalSelected, 12);
  assert.ok(part6.selectedQuestions.every((q) => q.format === 'part6_cloze'));

  const miniL = previewCustomExam({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'mini_listening',
    questionCount: 10,
    seed: 888,
  });
  assert.equal(miniL.totalSelected, 10);
  assert.ok(miniL.selectedQuestions.every((q) => q.format === 'mini_listening'));

  // priorityIds appear at the very front
  const prioritized = previewCustomExam({
    mode: 'market',
    topics: ['finance_shopping'],
    grammars: [],
    levelFilter: 'all',
    questionCount: 10,
    priorityIds: ['bank-fin-14', 'bank-fin-31'],
    excludeIds: ['bank-fin-14', 'bank-fin-31'],
  });
  const topTwo = new Set(prioritized.selectedQuestions.slice(0, 2).map((q) => q.id));
  assert.ok(topTwo.has('bank-fin-14') && topTwo.has('bank-fin-31'), 'Priority missed questions must lead');
});

test('Phase 17 — One-click Mistake Drill builds personalized paper from both bank and full-exam mistakes', () => {
  assert.equal(assembleMistakeDrillPaper([]), null);

  // Embedded bank ID extraction works cleanly
  const samplePaper = assembleCustomExamPaper({
    mode: 'market',
    topics: ['office_hr'],
    grammars: ['word_form'],
    levelFilter: 'all',
    questionCount: 10,
    seed: 42,
  });
  const firstQ = samplePaper.questions[0];
  const extracted = extractBankQuestionId(firstQ.id);
  assert.ok(extracted && extracted.startsWith('bank-'), `Expected embedded bank ID in ${firstQ.id}`);

  const mistakes: ExamMistakeRecord[] = [
    {
      id: 'm1',
      examId: samplePaper.id,
      examTitle: samplePaper.title,
      track: 'toeic_lr',
      questionId: firstQ.id,
      questionNumber: 1,
      prompt: firstQ.prompt,
      userAnswer: 'A',
      correctAnswer: firstQ.correctAnswer,
      skillTags: firstQ.skillTags,
      explanationVi: firstQ.explanationVi || '',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'm2',
      examId: 'toeic-ai-600-t2-rc',
      examTitle: 'WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)',
      track: 'toeic_lr',
      questionId: 'toeic-ai-600-t2-rc_q105',
      questionNumber: 105,
      prompt: 'By the time the courier arrived...',
      userAnswer: 'A',
      correctAnswer: 'C',
      skillTags: ['toeic_part5_tenses', 'conditionals_passive'],
      explanationVi: 'Quá khứ hoàn thành',
      createdAt: new Date().toISOString(),
    },
  ];

  const drill = assembleMistakeDrillPaper(mistakes, { maxQuestions: 12, seed: 99 });
  assert.ok(drill, 'Drill paper must be generated');
  assert.equal(drill.badge, 'ÔN LỖI SAI · CÁ NHÂN HÓA');
  assert.ok(drill.questions.length >= 10 && drill.questions.length <= 12);
  // First question must directly contain the missed bank question
  assert.equal(extractBankQuestionId(drill.questions[0].id), extracted);

  // Generates valid LaTeX cleanly
  const tex = generateLatexFromExamPaper(drill);
  const blocks = parseLatexExamDocument(tex);
  assert.ok(blocks.length >= 3);
});
