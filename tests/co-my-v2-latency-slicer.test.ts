import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  getOrParseExamLatexAst,
  parseExamLatexAst,
  resetLatexAstCacheForTests,
  sliceExamContextFromAst,
  TutorTimingTracker,
} from '../src/lib/exam-latex-slicer.server.ts';
import { buildLearnerDatabaseBriefing } from '../src/lib/exam-knowledge.server.ts';
import type { ExamPaper } from '../src/types/exam.ts';

function makeStubExam(id: string, skill: 'reading' | 'listening'): ExamPaper {
  return {
    id,
    title: `WordNest TOEIC 450 · ${skill.toUpperCase()}`,
    subtitle: 'Test 1',
    badge: 'WORDNEST',
    track: 'toeic_lr',
    skill,
    durationMin: skill === 'reading' ? 75 : 45,
    levelLabel: '450-550',
    vocabHighlights: [],
    description: 'Stub exam for AST slicer test',
    passages: [],
    questions: [
      {
        id: 'q101',
        number: 101,
        type: 'mcq',
        partLabel: 'Part 5',
        prompt: '',
        correctAnswer: 'B',
        hasAnswerKey: true,
        explanationVi: '',
        skillTags: [],
        socraticHintVi: '',
      },
      {
        id: 'q195',
        number: 195,
        type: 'mcq',
        partLabel: 'Part 7',
        prompt: '',
        correctAnswer: 'C',
        hasAnswerKey: true,
        explanationVi: '',
        skillTags: [],
        socraticHintVi: '',
      },
      {
        id: 'q200',
        number: 200,
        type: 'mcq',
        partLabel: 'Part 7',
        prompt: '',
        correctAnswer: 'A',
        hasAnswerKey: true,
        explanationVi: '',
        skillTags: [],
        socraticHintVi: '',
      },
      {
        id: 'q97',
        number: 97,
        type: 'mcq',
        partLabel: 'Part 4',
        prompt: '',
        correctAnswer: 'D',
        hasAnswerKey: true,
        explanationVi: '',
        skillTags: [],
        socraticHintVi: '',
      },
    ],
  };
}

describe('Cô My V2 — AST LaTeX Slicer & Pre-LLM Latency Optimization', () => {
  const rcPath = path.join(process.cwd(), 'public/exams-latex/toeic-ai-450-t1-rc.tex');
  const lcPath = path.join(process.cwd(), 'public/exams-latex/toeic-ai-450-t1-lc.tex');
  const rcTex = fs.readFileSync(rcPath, 'utf8');
  const lcTex = fs.readFileSync(lcPath, 'utf8');

  it('Part 5 (Q101) slices strictly 1 question < 450 chars, preserves \\blank[101], zero neighbor bleed', () => {
    const ast = parseExamLatexAst(rcTex, 'toeic_lr');
    const exam = makeStubExam('toeic-ai-450-t1-rc', 'reading');
    const res = sliceExamContextFromAst(ast, [101], exam);

    assert.equal(res.usedAst, true);
    assert.ok(
      res.examTextExcerpt.length < 450,
      `Expected Part 5 Q101 excerpt < 450 chars, got ${res.examTextExcerpt.length}`
    );
    assert.ok(res.examTextExcerpt.includes('\\blank[101]'), 'Must preserve \\blank[101]');
    assert.ok(
      res.examTextExcerpt.includes('travel expense receipts'),
      'Must contain Q101 prompt text'
    );
    assert.ok(
      !res.examTextExcerpt.includes('Câu 102') && !res.examTextExcerpt.includes('safety handbook'),
      'Must NOT bleed into neighbor Q102'
    );
  });

  it('Part 7 Triple Passages (Q195 & Q200) retain 100% of Document 1 + Document 2 + Document 3', () => {
    const ast = parseExamLatexAst(rcTex, 'toeic_lr');
    const exam = makeStubExam('toeic-ai-450-t1-rc', 'reading');

    // Triple Passage Q191-195 asked at final question Q195
    const res195 = sliceExamContextFromAst(ast, [195], exam);
    assert.equal(res195.usedAst, true);
    assert.equal(res195.charBudget, 6800);
    assert.ok(
      res195.examTextExcerpt.includes('Questions 191--195'),
      'Q195 must include Document 1 header (Questions 191--195)'
    );
    assert.ok(
      res195.examTextExcerpt.includes('Document 2 — Meeting Room Rate Chart'),
      'Q195 must include 100% of Document 2'
    );
    assert.ok(
      res195.examTextExcerpt.includes('Document 3 — E-mail'),
      'Q195 must include 100% of Document 3'
    );
    assert.ok(res195.examTextExcerpt.includes('[CÂU 195]:'), 'Must include target question Q195');

    // Triple Passage Q196-200 asked at final question Q200
    const res200 = sliceExamContextFromAst(ast, [200], exam);
    assert.equal(res200.usedAst, true);
    assert.equal(res200.charBudget, 6800);
    assert.ok(
      res200.examTextExcerpt.includes('Questions 196--200'),
      'Q200 must include Document 1 header (Questions 196--200)'
    );
    assert.ok(
      res200.examTextExcerpt.includes('Document 2 — Live Cooking Demonstration Schedule'),
      'Q200 must include 100% of Document 2'
    );
    assert.ok(
      res200.examTextExcerpt.includes('Document 3 — Online Visitor Review'),
      'Q200 must include 100% of Document 3'
    );
    assert.ok(res200.examTextExcerpt.includes('[CÂU 200]:'), 'Must include target question Q200');
  });

  it('Part 6 & Part 7 preserve \\blank[N] and sentence-insertion markers —[1]—..—[4]—', () => {
    const ast = parseExamLatexAst(rcTex, 'toeic_lr');
    const exam = makeStubExam('toeic-ai-450-t1-rc', 'reading');

    const res131 = sliceExamContextFromAst(ast, [131], exam);
    assert.equal(res131.usedAst, true);
    assert.ok(res131.examTextExcerpt.includes('\\blank[131]'), 'Part 6 must preserve \\blank[131]');
    assert.ok(res131.examTextExcerpt.includes('\\blank[134]'), 'Part 6 must preserve \\blank[134]');

    // Find a Part 7 question whose group contains —[1]—
    const insertionGroup = ast.groups.find((g) =>
      g.passages.some((p) => p.readableText.includes('—[1]—'))
    );
    assert.ok(insertionGroup, 'Real RC .tex should contain at least one —[1]— passage');
    const resIns = sliceExamContextFromAst(ast, [insertionGroup.qEnd], exam);
    assert.ok(resIns.examTextExcerpt.includes('—[1]—'), 'Must preserve —[1]—');
    assert.ok(resIns.examTextExcerpt.includes('—[4]—'), 'Must preserve —[4]—');
  });

  it('LC Part 1, Part 2 (exact single item + image) & Part 4 chart cluster Q95–97 under \\subsection*', () => {
    const ast = parseExamLatexAst(lcTex, 'toeic_lr');
    const exam = makeStubExam('toeic-ai-450-t1-lc', 'listening');

    // Part 1 Q1
    const resQ1 = sliceExamContextFromAst(ast, [1], exam);
    assert.equal(resQ1.usedAst, true);
    assert.deepEqual(resQ1.questionImagePaths, ['/exam-images/toeic-ai-450-t1-lc-q1.jpg']);
    assert.ok(!resQ1.examTextExcerpt.includes('Câu 2'), 'Part 1 Q1 must not bleed into Q2');

    // Part 2 Q7
    const resQ7 = sliceExamContextFromAst(ast, [7], exam);
    assert.equal(resQ7.usedAst, true);
    assert.ok(resQ7.examTextExcerpt.includes('Câu 7.'));
    assert.ok(!resQ7.examTextExcerpt.includes('Câu 8'), 'Part 2 Q7 must not bleed into Q8');

    // Part 4 Q95-97 with exambox table right below \subsection*{Questions 95--97...}
    const resQ97 = sliceExamContextFromAst(ast, [97], exam);
    assert.equal(resQ97.usedAst, true);
    assert.ok(
      resQ97.examTextExcerpt.includes('SUNNY KITCHEN STUDIO — WEEKEND COOKING CLASSES'),
      'Part 4 Q95-97 must attach the exambox schedule table below \\subsection*'
    );
    assert.ok(resQ97.examTextExcerpt.includes('Câu 95.'), 'Must include full cluster Q95');
    assert.ok(resQ97.examTextExcerpt.includes('Câu 96.'), 'Must include full cluster Q96');
    assert.ok(resQ97.examTextExcerpt.includes('Câu 97.'), 'Must include full cluster Q97');
  });

  it('Falls back safely (usedAst: false) on unstructured .tex and caches parsed AST in RAM LRU', () => {
    resetLatexAstCacheForTests();
    const unstructuredAst = parseExamLatexAst('Plain text exam without any item tags.', 'toeic_lr');
    const exam = makeStubExam('legacy-exam', 'reading');
    const fallbackRes = sliceExamContextFromAst(unstructuredAst, [1], exam);
    assert.equal(fallbackRes.usedAst, false);

    const ast1 = getOrParseExamLatexAst('toeic-ai-450-t1-rc', rcTex, 'toeic_lr');
    const ast2 = getOrParseExamLatexAst('toeic-ai-450-t1-rc', rcTex, 'toeic_lr');
    assert.strictEqual(ast1, ast2, 'Repeated AST lookup must hit in-memory LRU cache');
  });

  it('buildLearnerDatabaseBriefing skips D1 completely (0 fetch calls) when !wantsPersonalDb', async () => {
    const prevUrl = process.env.WORDNEST_D1_WORKER_URL;
    const prevSecret = process.env.WORDNEST_D1_API_SECRET;
    const prevMode = process.env.WORDNEST_AUTH_MODE;
    const origFetch = globalThis.fetch;

    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ payloadJson: '{}' }), { status: 200 });
    }) as typeof fetch;

    try {
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = 'https://d1-worker.test';
      process.env.WORDNEST_D1_API_SECRET = 'test-secret-value-123456';

      const briefing = await buildLearnerDatabaseBriefing({
        userId: 'usr_fast_path_01',
        displayName: 'Minh Anh',
        studentMessage: 'Giải thích giúp mình câu 101 vì sao chọn B?',
      });

      assert.equal(fetchCalls, 0, 'MUST NOT call D1 when student does not ask about personal DB');
      assert.ok(briefing.includes('Minh Anh'));
    } finally {
      globalThis.fetch = origFetch;
      if (prevUrl === undefined) delete process.env.WORDNEST_D1_WORKER_URL;
      else process.env.WORDNEST_D1_WORKER_URL = prevUrl;
      if (prevSecret === undefined) delete process.env.WORDNEST_D1_API_SECRET;
      else process.env.WORDNEST_D1_API_SECRET = prevSecret;
      if (prevMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
      else process.env.WORDNEST_AUTH_MODE = prevMode;
    }
  });

  it('TutorTimingTracker emits valid Server-Timing header and snapshot fields', () => {
    const tracker = new TutorTimingTracker();
    const t0 = performance.now();
    tracker.record('auth', t0);
    tracker.record('config', t0);
    tracker.record('quota', t0);
    tracker.record('knowledge', t0);

    const snap = tracker.snapshot();
    assert.equal(typeof snap.t_auth, 'number');
    assert.equal(typeof snap.t_config, 'number');
    assert.equal(typeof snap.t_quota, 'number');
    assert.equal(typeof snap.t_knowledge, 'number');
    assert.equal(typeof snap.t_pre_llm, 'number');

    const header = tracker.toServerTimingHeader();
    assert.match(header, /auth;dur=[\d.]+/);
    assert.match(header, /config;dur=[\d.]+/);
    assert.match(header, /quota;dur=[\d.]+/);
    assert.match(header, /knowledge;dur=[\d.]+/);
    assert.match(header, /pre_llm;dur=[\d.]+/);
  });
});
