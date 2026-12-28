import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { AI_GENERATED_EXAMS } from '../src/lib/ai-generated-exams.ts';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/ai-exam-answer-keys.ts';
import { isQuestionAnswerCorrect } from '../src/lib/exam-catalog.ts';
import {
  clearExamDraft,
  isEphemeralDraftExamId,
  listExamDrafts,
  loadExamDraft,
  saveExamDraft,
} from '../src/lib/exam-draft-storage.ts';
import {
  extractPlainTextFromLatex,
  parseLatexExamDocument,
  type LatexBlockNode,
  type LatexInlineNode,
  type LatexTableCell,
} from '../src/lib/latex-exam.ts';
import { examAssetPath } from './helpers/exam-asset-path.ts';
import { HIGHLIGHT_FILL, STUDENT_BRUSH_COLORS } from '../src/components/exam/pdf/pdf-types.ts';
import {
  classifyBookTier,
  computeExamDurationSec,
  computeRemainingSecondsFromDeadline,
  findBestAnnotationOffset,
  formatQuestionNavLabel,
  sanitizeQuestionsForMockMode,
} from '../src/components/exam/studio/studio-helpers.ts';
import type { ExamQuestion, StudentPdfHighlight, WordPaperAnnotation } from '../src/types/exam.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx', '/index.ts']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/store/') || url.includes('/src/lib/') || url.includes('/src/types/'))
    ) {
      const filePath = fileURLToPath(url);
      const raw = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(raw, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const storeMod = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'store/useWordNestStore.ts')).href
)) as {
  useWordNestStore: {
    getState: () => {
      words: Array<{ id: string; word: string; folderIds: string[]; level: string }>;
      folders: Array<{ id: string; name: string }>;
      createFolder: (name: string) => { id: string; name: string } | null;
      bulkAddWords: (
        items: Array<{
          word: string;
          phonetic: string;
          meaning: string;
          example: string;
          type: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase';
          level?: 'easy' | 'medium' | 'hard';
        }>,
        folderId?: string
      ) => { added: number; skipped: number };
    };
    setState: (partial: Record<string, unknown>) => void;
  };
};

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    raw: map,
  };
}

function collectInlineText(nodes: LatexInlineNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.kind === 'text') out.push(n.value);
    else if (n.kind === 'bold' || n.kind === 'italic' || n.kind === 'underline') {
      collectInlineText(n.children, out);
    } else if (n.kind === 'math') {
      out.push(n.value);
    }
  }
  return out;
}

function collectAllTables(blocks: LatexBlockNode[]): Array<Extract<LatexBlockNode, { kind: 'table' }>> {
  const out: Array<Extract<LatexBlockNode, { kind: 'table' }>> = [];
  for (const b of blocks) {
    if (b.kind === 'table') out.push(b);
    else if (b.kind === 'box') out.push(...collectAllTables(b.body));
  }
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. T4-02 (P0): Wall-Clock Date.now() Deadline Countdown & visibilitychange
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-02): ExamCountdownTimer computes remaining seconds from wall-clock Date.now() deadline & handles visibilitychange', () => {
  const t0 = 1_750_000_000_000;
  const deadline = t0 + 45 * 60 * 1000; // 45:00

  // Exact initial value
  assert.equal(computeRemainingSecondsFromDeadline(deadline, t0), 2700);
  // 250ms elapsed -> ceil preserves 2700 until full second ticks down cleanly
  assert.equal(computeRemainingSecondsFromDeadline(deadline, t0 + 250), 2700);
  // After 20 minutes of OS sleep / background throttling -> snaps immediately to 25:00
  assert.equal(computeRemainingSecondsFromDeadline(deadline, t0 + 20 * 60 * 1000), 1500);
  // 100ms before deadline -> 1s left
  assert.equal(computeRemainingSecondsFromDeadline(deadline, deadline - 100), 1);
  // At or past deadline -> clamped strictly to 0
  assert.equal(computeRemainingSecondsFromDeadline(deadline, deadline), 0);
  assert.equal(computeRemainingSecondsFromDeadline(deadline, deadline + 90_000), 0);

  // Verify ExamCountdownTimer component source uses wall-clock deadline + visibilitychange + single-fire onTimeUp
  const timerSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/studio/ExamCountdownTimer.tsx'),
    'utf8'
  );
  assert.equal(timerSrc.includes('Date.now()'), true);
  assert.equal(timerSrc.includes('computeRemainingSecondsFromDeadline'), true);
  assert.equal(timerSrc.includes("addEventListener('visibilitychange'"), true);
  assert.equal(timerSrc.includes('timeUpFiredRef'), true);
  assert.equal(timerSrc.includes('prev - 1'), false, 'Must not rely on naive setInterval prev - 1');
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. T4-06 (P1): LaTeX \multicolumn Parser across all 4 exclusive LC exams
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-06): parses \\multicolumn with colSpan, alignment, and inline formatting across all 4 exclusive LC .tex files with 0 raw \\multicolumn left', () => {
  const targetFiles = [
    { file: 'toeic-ai-600-t1-lc.tex', expectedSpan: 3, expectedText: 'Main Corridor' },
    { file: 'toeic-ai-600-t2-lc.tex', expectedSpan: 3, expectedText: 'Main Visitor Walkway', expectItalic: true },
    { file: 'toeic-ai-750-t1-lc.tex', expectedSpan: 2, expectedText: 'Central Atrium & Information Desk' },
    { file: 'toeic-ai-850-t1-lc.tex', expectedSpan: 3, expectedText: 'East–West Shuttle Promenade' },
  ];

  for (const item of targetFiles) {
    const texPath = examAssetPath(REPO_ROOT, `exams-latex/${item.file}`);
    const tex = fs.readFileSync(texPath, 'utf8');
    const blocks = parseLatexExamDocument(tex);
    const tables = collectAllTables(blocks);
    assert.ok(tables.length > 0, `${item.file} should contain at least one parsed table`);

    const allCells: LatexTableCell[] = [];
    for (const tbl of tables) {
      assert.ok(tbl.tableRows && tbl.tableRows.length > 0, `${item.file} table should include tableRows`);
      for (const row of tbl.tableRows) {
        allCells.push(...row);
      }
      // Also ensure legacy `rows` contains 0 raw \multicolumn
      for (const row of tbl.rows) {
        for (const cellInlines of row) {
          const txt = collectInlineText(cellInlines).join('');
          assert.equal(txt.includes('\\multicolumn'), false, `${item.file} leaked raw \\multicolumn in rows`);
        }
      }
    }

    const spanned = allCells.find((c) => (c.colSpan || 1) === item.expectedSpan);
    assert.ok(spanned, `${item.file} should have a table cell with colSpan=${item.expectedSpan}`);
    assert.equal(spanned.align, 'center', `${item.file} \\multicolumn cell should align center`);

    const spannedText = collectInlineText(spanned.inlines).join('').trim();
    assert.equal(spannedText, item.expectedText, `${item.file} \\multicolumn text mismatch`);
    if (item.expectItalic) {
      assert.equal(
        spanned.inlines.some((n) => n.kind === 'italic'),
        true,
        `${item.file} should preserve \\textit inside \\multicolumn`
      );
    }

    // Plain text extraction must also have 0 raw \multicolumn
    const plain = extractPlainTextFromLatex(tex);
    assert.equal(
      plain.includes('\\multicolumn'),
      false,
      `${item.file} leaked raw \\multicolumn in extractPlainTextFromLatex`
    );
    assert.equal(plain.includes(item.expectedText), true, `${item.file} plain text should include cell content`);
  }

  // Verify WordPaperEditor renders colSpan from tableRows
  const editorSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/WordPaperEditor.tsx'),
    'utf8'
  );
  assert.equal(editorSrc.includes('block.tableRows'), true);
  assert.equal(editorSrc.includes('colSpan={cell.colSpan'), true);
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. T4-09 (P1): gap_fill grading & bulkAddWords folderId propagation
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-09): gap_fill uses isQuestionAnswerCorrect consistently & bulkAddWords attaches folderId', () => {
  const gapQ: ExamQuestion = {
    id: 'q_gap_1',
    number: 1,
    partLabel: 'Summary Completion',
    type: 'gap_fill',
    prompt: 'The workshop lasts ______ minutes.',
    correctAnswer: 'thirty',
    acceptedAnswers: ['30', 'thirty'],
    hasAnswerKey: true,
    skillTags: ['ielts_gap_fill'],
    socraticHintVi: 'Hint',
    explanationVi: 'Expl',
  };

  assert.equal(isQuestionAnswerCorrect(gapQ, '  THIRTY. '), true);
  assert.equal(isQuestionAnswerCorrect(gapQ, '30'), true);
  assert.equal(isQuestionAnswerCorrect(gapQ, 'forty'), false);

  // Even when acceptedAnswers omits correctAnswer itself, both remain accepted
  const gapQ2: ExamQuestion = {
    ...gapQ,
    correctAnswer: 'colour',
    acceptedAnswers: ['color'],
  };
  assert.equal(isQuestionAnswerCorrect(gapQ2, 'colour'), true);
  assert.equal(isQuestionAnswerCorrect(gapQ2, 'COLOR'), true);

  // QuickExplanationCard must use isQuestionAnswerCorrect (not raw ===)
  const quickCardSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/studio/QuickExplanationCard.tsx'),
    'utf8'
  );
  assert.equal(quickCardSrc.includes('isQuestionAnswerCorrect(question, trimmedChoice)'), true);

  // Store bulkAddWords must assign words to the target folderId
  const store = storeMod.useWordNestStore;
  store.setState({
    activePlanTier: 'pro',
    words: [],
    folders: [],
  });
  const folder = store.getState().createFolder('TOEIC · Ôn trước khi thi');
  assert.ok(folder);

  const res = store.getState().bulkAddWords(
    [
      {
        word: 'itinerary',
        phonetic: '/aɪˈtɪnəreri/',
        meaning: 'lịch trình chuyến đi',
        example: 'Please review the travel itinerary.',
        type: 'noun',
        level: 'medium',
      },
      {
        word: 'reimburse',
        phonetic: '/ˌriːɪmˈbɜːrs/',
        meaning: 'hoàn trả chi phí',
        example: 'The firm will reimburse your expenses.',
        type: 'verb',
        level: 'hard',
      },
    ],
    folder.id
  );
  assert.equal(res.added, 2);
  const addedWords = store.getState().words;
  assert.equal(addedWords.length, 2);
  assert.equal(
    addedWords.every((w) => w.folderIds.includes(folder.id)),
    true,
    'Every word added via bulkAddWords(items, folderId) must be inside the created folder'
  );

  // Verify ExamWarmupModal and ExamStudio both pass folder?.id as 2nd argument
  const warmupSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/ExamWarmupModal.tsx'),
    'utf8'
  );
  const studioSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/ExamStudio.tsx'),
    'utf8'
  );
  assert.match(warmupSrc, /bulkAddWords\([\s\S]*?,\s*folder\?\.id\s*\)/);
  assert.match(studioSrc, /bulkAddWords\([\s\S]*?,\s*folder\?\.id\s*\)/);
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. T4-10 (P1): Full Auto-Save Drafts (Marks + Backward Compat + No Ephemeral)
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-10): ExamDraftRecord persists wordAnnotations, studentHighlights, userStruckOpts, stays backward-compatible, and skips ephemeral exams', () => {
  const mem = createMemoryStorage();

  const wordAnns: WordPaperAnnotation[] = [
    {
      id: 'wf_1',
      kind: 'note',
      color: 'blue',
      text: 'quarterly audit',
      note: 'chú ý mốc thời gian Q4',
      createdAt: new Date().toISOString(),
      anchorOffset: 120,
      contextBefore: 'before the',
      contextAfter: 'begins next week',
    },
  ];
  const pdfHls: StudentPdfHighlight[] = [
    {
      id: 'sh_1',
      page: 2,
      rects: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.04 }],
      text: 'mandatory safety briefing',
      note: 'dẫn chứng câu 148',
      color: 'blue',
      createdAt: new Date().toISOString(),
    },
  ];
  const struck = { 'toeic-ai-600-t1-rc_q101_B': true, 'toeic-ai-600-t1-rc_q101_D': true };

  saveExamDraft(
    {
      examId: 'toeic-ai-600-t1-rc',
      examTitle: 'WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)',
      mode: 'mock',
      answers: { 'toeic-ai-600-t1-rc_q101': 'C' },
      flagged: { 'toeic-ai-600-t1-rc_q101': true },
      userStruckOpts: struck,
      wordAnnotations: wordAnns,
      studentHighlights: pdfHls,
      qIndex: 0,
      remainingSec: 3420,
      totalQuestions: 100,
    },
    mem
  );

  const loaded = loadExamDraft('toeic-ai-600-t1-rc', mem);
  assert.ok(loaded);
  assert.deepEqual(loaded.wordAnnotations, wordAnns);
  assert.deepEqual(loaded.studentHighlights, pdfHls);
  assert.deepEqual(loaded.userStruckOpts, struck);
  assert.equal(loaded.remainingSec, 3420);

  // Backward compatibility with legacy v1 drafts missing new fields
  const legacyMem = createMemoryStorage();
  legacyMem.setItem(
    'wordnest_exam_drafts_v1',
    JSON.stringify({
      'toeic-ai-450-t1-lc': {
        examId: 'toeic-ai-450-t1-lc',
        examTitle: 'Legacy Draft',
        mode: 'tutor',
        answers: { q1: 'B' },
        flagged: {},
        qIndex: 0,
        remainingSec: 2000,
        answeredCount: 1,
        totalQuestions: 100,
        updatedAt: new Date().toISOString(),
      },
    })
  );
  const legacyLoaded = loadExamDraft('toeic-ai-450-t1-lc', legacyMem);
  assert.ok(legacyLoaded);
  assert.deepEqual(legacyLoaded.wordAnnotations, []);
  assert.deepEqual(legacyLoaded.studentHighlights, []);
  assert.deepEqual(legacyLoaded.userStruckOpts, {});

  // Ephemeral custom & mistake-drill exams must NEVER be persisted or listed
  assert.equal(isEphemeralDraftExamId('wn-custom-part5-abc123'), true);
  assert.equal(isEphemeralDraftExamId('wn-mistake-drill-xyz789'), true);
  assert.equal(isEphemeralDraftExamId('toeic-ai-600-t1-rc'), false);

  const epMem = createMemoryStorage();
  saveExamDraft(
    {
      examId: 'wn-custom-part5-abc123',
      examTitle: 'Đề tự lắp tạm thời',
      mode: 'tutor',
      answers: { q1: 'A' },
      flagged: {},
      qIndex: 0,
      remainingSec: 600,
      totalQuestions: 15,
    },
    epMem
  );
  saveExamDraft(
    {
      examId: 'wn-mistake-drill-xyz789',
      examTitle: 'Luyện lỗi sai',
      mode: 'tutor',
      answers: { q1: 'B' },
      flagged: {},
      qIndex: 0,
      remainingSec: 600,
      totalQuestions: 10,
    },
    epMem
  );
  assert.equal(loadExamDraft('wn-custom-part5-abc123', epMem), null);
  assert.equal(loadExamDraft('wn-mistake-drill-xyz789', epMem), null);
  assert.equal(listExamDrafts(epMem).length, 0);

  clearExamDraft('toeic-ai-600-t1-rc', mem);
  assert.equal(loadExamDraft('toeic-ai-600-t1-rc', mem), null);

  // Verify pagehide & visibilitychange synchronous flush in useExamDraft.ts
  const draftHookSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/studio/useExamDraft.ts'),
    'utf8'
  );
  assert.equal(draftHookSrc.includes("addEventListener('pagehide'"), true);
  assert.equal(draftHookSrc.includes("addEventListener('visibilitychange'"), true);
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. T4-12 (P2): Disambiguated Annotation Replay, Mobile Touch & Image Fallback
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-12): findBestAnnotationOffset resolves exact repeated occurrence & WordPaperEditor handles touch, empty notes, and image fallback', () => {
  const passage =
    'The first meeting starts at 9 AM. Later, the budget meeting reviews costs. Finally, the client meeting confirms the contract.';
  const firstIdx = passage.indexOf('meeting');
  const secondIdx = passage.indexOf('meeting', firstIdx + 1);
  const thirdIdx = passage.indexOf('meeting', secondIdx + 1);

  assert.equal(
    findBestAnnotationOffset(passage, 'meeting', {
      contextBefore: 'the budget',
      contextAfter: 'reviews costs',
      anchorOffset: secondIdx,
    }),
    secondIdx
  );
  assert.equal(
    findBestAnnotationOffset(passage, 'meeting', {
      contextBefore: 'the client',
      contextAfter: 'confirms the',
      anchorOffset: thirdIdx,
    }),
    thirdIdx
  );
  // Nearest anchorOffset disambiguates even without context snippets
  assert.equal(
    findBestAnnotationOffset(passage, 'meeting', { anchorOffset: thirdIdx + 2 }),
    thirdIdx
  );

  const editorSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/WordPaperEditor.tsx'),
    'utf8'
  );
  assert.equal(editorSrc.includes('onTouchEnd={handlePaperTouchEnd}'), true);
  assert.equal(editorSrc.includes("addEventListener('selectionchange'"), true);
  assert.equal(editorSrc.includes('disabled={!noteInput.trim()}'), true);
  assert.equal(editorSrc.includes('data-testid="exam-image-fallback"'), true);
  assert.equal(editorSrc.includes('Thử tải lại ảnh'), true);
});

// ═════════════════════════════════════════════════════════════════════════════
// 6. T4-13 (P2): Mock Mode Key/Explanation Isolation & Clean WordNest Copy (0 "ETS")
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-13): sanitizeQuestionsForMockMode hides keys/explanations, WordNest specs contain 0 "ETS", and 750/850 keys align 100% with static explanations', () => {
  const sampleQ = AI_GENERATED_EXAMS[0].questions[0];
  const sanitized = sanitizeQuestionsForMockMode([
    {
      ...sampleQ,
      correctAnswer: 'B',
      explanationVi: 'Secret explanation',
      evidenceQuote: 'Secret quote',
      trapNoteVi: 'Secret trap',
      theoryFormula: 'S + V',
    },
  ])[0];

  assert.equal(sanitized.correctAnswer, '');
  assert.equal(sanitized.hasAnswerKey, false);
  assert.equal(sanitized.explanationVi, '');
  assert.equal(sanitized.evidenceQuote, undefined);
  assert.equal(sanitized.trapNoteVi, undefined);
  assert.equal(sanitized.theoryFormula, undefined);

  // Commercial WordNest exam specs & levels must have 0 occurrences of "ETS"
  const aiExamsSrc = fs.readFileSync(path.join(SRC_ROOT, 'lib/ai-generated-exams.ts'), 'utf8');
  const aiLevelsSrc = fs.readFileSync(path.join(SRC_ROOT, 'lib/ai-exam-levels.ts'), 'utf8');
  assert.equal(/\bETS\b/.test(aiExamsSrc), false, 'src/lib/ai-generated-exams.ts must not contain "ETS"');
  assert.equal(/\bETS\b/.test(aiLevelsSrc), false, 'src/lib/ai-exam-levels.ts must not contain "ETS"');

  // Verify ExamStudio and useExamPaperResources skip answer/explanation/transcript fetches during mock mode
  const studioSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/exam/ExamStudio.tsx'), 'utf8');
  const resSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/studio/useExamPaperResources.ts'),
    'utf8'
  );
  assert.equal(studioSrc.includes("mode === 'mock' ? sanitizeQuestionsForMockMode"), true);
  assert.equal(studioSrc.includes("if (!examAccess.allowed || mode === 'mock') return;"), true);
  assert.equal(resSrc.includes("if (mode === 'mock')"), true);

  // Audit check: verify all 750 & 850 answer keys match 100% with server-data explanations
  for (const examId of [
    'toeic-ai-750-t1-lc',
    'toeic-ai-750-t1-rc',
    'toeic-ai-850-t1-lc',
    'toeic-ai-850-t1-rc',
  ]) {
    const explJson = JSON.parse(
      fs.readFileSync(path.join(SRC_ROOT, 'server-data/exam-explanations', `${examId}.json`), 'utf8')
    ) as { questions: Record<string, { answer?: string }> };
    const keys = AI_EXAM_ANSWER_KEYS[examId];
    assert.ok(keys, `Missing answer keys for ${examId}`);
    for (const [qNum, ans] of Object.entries(keys)) {
      const explAns = explJson.questions[qNum]?.answer;
      assert.equal(
        explAns?.trim().toUpperCase(),
        ans.trim().toUpperCase(),
        `Answer key mismatch for ${examId} Q${qNum}`
      );
    }
  }
});

// ═════════════════════════════════════════════════════════════════════════════
// 7. T4-14 (P2): Reading Nav Labels, Draft Duration, Review No-Auto-AI, Audio Stop, Roadmap Stage 4
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-14): Reading question labels, resumed draft duration, review no-auto-AI, submit audio stop, and all 4 Roadmap stages work cleanly', () => {
  // Reading 101..200 must never display "Câu 101 / 100"
  assert.equal(formatQuestionNavLabel(101, 0, 100, 200), 'Câu 101 (1/100)');
  assert.equal(formatQuestionNavLabel(200, 99, 100, 200), 'Câu 200 (100/100)');
  // Listening 1..100 keeps clean "Câu 1 / 100"
  assert.equal(formatQuestionNavLabel(1, 0, 100, 100), 'Câu 1 / 100');
  assert.equal(formatQuestionNavLabel(100, 99, 100, 100), 'Câu 100 / 100');

  // Resumed draft duration preserves prior elapsed seconds
  assert.equal(computeExamDurationSec({ priorElapsedSec: 1500, sessionElapsedSec: 12 }), 1512);
  assert.equal(computeExamDurationSec({ priorElapsedSec: 0, sessionElapsedSec: 0 }), 1);

  // ExamRoadmapMindMap must classify WordNest TOEIC books across ALL 4 stages (including Stage 4: 850→950+)
  const grouped = new Map<string, typeof AI_GENERATED_EXAMS>();
  for (const paper of AI_GENERATED_EXAMS) {
    const key = paper.bookGroup || paper.id;
    const arr = grouped.get(key) || [];
    arr.push(paper);
    grouped.set(key, arr);
  }
  const tiersHit = new Set<string>();
  for (const [groupName, tests] of grouped.entries()) {
    const tier = classifyBookTier({ groupName, tests });
    tiersHit.add(tier);
    if (tests[0].id.includes('850')) {
      assert.equal(tier, 'toeic-4', `${groupName} (${tests[0].id}) must map to Stage 4 (toeic-4)`);
    }
    if (tests[0].id.includes('750')) {
      assert.equal(tier, 'toeic-3', `${groupName} (${tests[0].id}) must map to Stage 3 (toeic-3)`);
    }
  }
  assert.deepEqual(
    Array.from(tiersHit).sort(),
    ['toeic-1', 'toeic-2', 'toeic-3', 'toeic-4'],
    'All 4 TOEIC roadmap stages must be populated'
  );

  // ExamStudio stops all audio on submit and does NOT auto-trigger AI on bare review click
  const studioSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/exam/ExamStudio.tsx'), 'utf8');
  assert.equal(studioSrc.includes('stopAllAudioChannels()'), true);
  assert.equal(studioSrc.includes('stopQuestionAudio()'), true);
  assert.equal(studioSrc.includes('stopTutorVoice()'), true);
  assert.equal(
    /selectQuestionRow[\s\S]*?if \(mode === 'review' && !exam\.isCustomPdf\)[\s\S]*?requestTeacherTurn/.test(
      studioSrc
    ),
    false,
    'Clicking a question in review mode must NOT auto-call requestTeacherTurn'
  );
});

// ═════════════════════════════════════════════════════════════════════════════
// 8. T4-15 (P3): PDF 4th Brush Color `blue` & Dead Code `showLatexModal` Removed
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 16 (T4-15): PDF supports 4th brush color `blue` and WordPaperEditor has 0 dead `showLatexModal` code', () => {
  assert.deepEqual(Array.from(STUDENT_BRUSH_COLORS), ['gold', 'green', 'red', 'blue']);
  assert.ok(HIGHLIGHT_FILL.blue);

  const editorSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/WordPaperEditor.tsx'),
    'utf8'
  );
  assert.equal(
    editorSrc.includes('showLatexModal'),
    false,
    'Dead code showLatexModal must be completely removed from WordPaperEditor.tsx'
  );
});
