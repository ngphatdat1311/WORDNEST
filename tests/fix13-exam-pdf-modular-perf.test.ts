import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  clamp01,
  extractPageTextTokens,
  findQuoteRectsInTokens,
  mergeLineRects,
  normalizeSearchStr,
  resolveTeacherMarksOnPages,
} from '../src/components/exam/pdf/pdf-text-extraction.ts';
import type { IndexedTextToken, PageMeta, PdfTeacherFocus } from '../src/components/exam/pdf/pdf-types.ts';
import {
  buildQuestionAudioMap,
  extractTeachingStateUpdate,
  formatClock,
  phrasesOverlap,
} from '../src/components/exam/studio/studio-helpers.ts';
import type { ExamPaper, ExamQuestion, TeachingAction } from '../src/types/exam.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
}

function lineCount(relPath: string): number {
  return readSrc(relPath).split('\n').length;
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. T1-03: Modularization of ExamStudio.tsx & PdfExamViewer.tsx
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 13 (T1-03): ExamStudio.tsx is modularized under 1,600 lines with studio/ components & hooks', () => {
  const studioLines = lineCount('components/exam/ExamStudio.tsx');
  assert.ok(
    studioLines < 1600,
    `ExamStudio.tsx must be < 1,600 lines after modular split (got ${studioLines})`
  );

  const expectedStudioFiles = [
    'components/exam/studio/ExamCountdownTimer.tsx',
    'components/exam/studio/EducatorPortraitCard.tsx',
    'components/exam/studio/TutorChatInputBar.tsx',
    'components/exam/studio/ExamHeaderBar.tsx',
    'components/exam/studio/QuickExplanationCard.tsx',
    'components/exam/studio/ExamResultSummaryBanner.tsx',
    'components/exam/studio/TutorChatMessagesList.tsx',
    'components/exam/studio/TutorDrawerPanel.tsx',
    'components/exam/studio/studio-helpers.ts',
    'components/exam/studio/useExamDraft.ts',
    'components/exam/studio/useTutorVoice.ts',
    'components/exam/studio/useExamAnnotations.ts',
    'components/exam/studio/useExamPaperResources.ts',
    'components/exam/studio/useExamTutorTurn.ts',
  ];

  for (const rel of expectedStudioFiles) {
    assert.equal(
      fs.existsSync(path.join(SRC_ROOT, rel)),
      true,
      `Expected modular studio file to exist: ${rel}`
    );
  }

  // Verify critical voice & tutor invariants remain intact inside extracted hooks
  const voiceHookSrc = readSrc('components/exam/studio/useTutorVoice.ts');
  assert.equal(voiceHookSrc.includes('turnId'), true, 'useTutorVoice must preserve turnId dedupe');
  assert.equal(voiceHookSrc.includes('x-gemini-key'), true, 'useTutorVoice must preserve x-gemini-key header');
  assert.equal(voiceHookSrc.includes('claimAudioChannel'), true);
  assert.equal(voiceHookSrc.includes('releaseAudioChannel'), true);

  const tutorTurnSrc = readSrc('components/exam/studio/useExamTutorTurn.ts');
  assert.equal(
    tutorTurnSrc.includes('customExamContext'),
    true,
    'useExamTutorTurn must preserve customExamContext for custom/market exams'
  );
  assert.equal(tutorTurnSrc.includes('x-gemini-key'), true);
});

test('Fix 13 (T1-03): PdfExamViewer.tsx is modularized under 1,200 lines and re-exports public types', () => {
  const pdfLines = lineCount('components/exam/PdfExamViewer.tsx');
  assert.ok(
    pdfLines < 1200,
    `PdfExamViewer.tsx must be < 1,200 lines after modular split (got ${pdfLines})`
  );

  const expectedPdfFiles = [
    'components/exam/pdf/pdf-types.ts',
    'components/exam/pdf/pdf-text-extraction.ts',
    'components/exam/pdf/PdfToolbar.tsx',
    'components/exam/pdf/PdfPageOverlayLayer.tsx',
    'components/exam/pdf/usePdfViewportControls.ts',
  ];

  for (const rel of expectedPdfFiles) {
    assert.equal(
      fs.existsSync(path.join(SRC_ROOT, rel)),
      true,
      `Expected modular pdf file to exist: ${rel}`
    );
  }

  const pdfViewerSrc = readSrc('components/exam/PdfExamViewer.tsx');
  for (const publicType of ['PdfExamViewerHandle', 'PdfExtractedInfo', 'PdfTeacherFocus']) {
    assert.equal(
      pdfViewerSrc.includes(publicType),
      true,
      `PdfExamViewer.tsx must re-export public type ${publicType}`
    );
  }
  assert.match(pdfViewerSrc, /export\s+type\s*\{[\s\S]*PdfExamViewerHandle[\s\S]*\}\s*from\s*['"]\.\/pdf\/pdf-types['"]/);
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. T9-04: Re-render isolation & React.memo restoration
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 13 (T9-04): blinking timer and chatInput state are removed from root ExamStudio.tsx and isolated in leaf components', () => {
  const studioSrc = readSrc('components/exam/ExamStudio.tsx');
  const studioCodeOnly = studioSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(
    /\bblinking\b|\bsetBlinking\b/.test(studioCodeOnly),
    false,
    'Root ExamStudio.tsx must NOT own blinking state or blink timer'
  );
  assert.equal(
    /\bchatInput\b|\bsetChatInput\b/.test(studioCodeOnly),
    false,
    'Root ExamStudio.tsx must NOT own chatInput state'
  );

  // Confirm isolation in leaf components
  const portraitSrc = readSrc('components/exam/studio/EducatorPortraitCard.tsx');
  assert.equal(portraitSrc.includes('React.memo'), true);
  assert.equal(portraitSrc.includes('setBlinking'), true);

  const inputBarSrc = readSrc('components/exam/studio/TutorChatInputBar.tsx');
  assert.equal(inputBarSrc.includes('React.memo'), true);
  assert.equal(inputBarSrc.includes('setChatInput'), true);

  // Confirm WordPaperEditor & PdfExamViewer JSX blocks in ExamStudio.tsx contain ZERO inline arrow props
  const wordEditorMatch = studioSrc.match(/<WordPaperEditor\s([\s\S]*?)\/>/);
  assert.ok(wordEditorMatch, 'ExamStudio.tsx must render <WordPaperEditor />');
  assert.equal(
    /=>/.test(wordEditorMatch[1]),
    false,
    'WordPaperEditor props must not pass inline arrow functions that defeat React.memo'
  );

  const pdfViewerMatch = studioSrc.match(/<PdfExamViewer\s([\s\S]*?)\/>/);
  assert.ok(pdfViewerMatch, 'ExamStudio.tsx must render <PdfExamViewer />');
  assert.equal(
    /=>/.test(pdfViewerMatch[1]),
    false,
    'PdfExamViewer props must not pass inline arrow functions that defeat React.memo'
  );
});

test('Fix 13 (T9-04): InlineQuestionAnswerControls is wrapped in React.memo with per-question comparator', () => {
  const dockSrc = readSrc('components/exam/InlineAnswerDock.tsx');
  assert.match(
    dockSrc,
    /export\s+const\s+InlineQuestionAnswerControls\s*=\s*React\.memo\(/,
    'InlineQuestionAnswerControls must be wrapped in React.memo'
  );
  assert.equal(
    dockSrc.includes('areInlineQuestionControlsEqual'),
    true,
    'InlineQuestionAnswerControls should use per-question comparator so answering 1 question does not re-render 100-200 siblings'
  );
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. T9-09: PdfExamViewer canvas render effect decoupled from pagesMeta state
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 13 (T9-09): PdfExamViewer renderVisiblePages effect reads pagesMetaRef and excludes pagesMeta from deps', () => {
  const pdfSrc = readSrc('components/exam/PdfExamViewer.tsx');
  assert.equal(pdfSrc.includes('pagesMetaRef'), true, 'PdfExamViewer must maintain pagesMetaRef');

  const renderEffectMatch = pdfSrc.match(
    /async function renderVisiblePages\(\)[\s\S]*?\}, \[([^\]]+)\]\);/
  );
  assert.ok(renderEffectMatch, 'Could not locate renderVisiblePages useEffect dependency array');
  const depsList = renderEffectMatch[1].split(',').map((d) => d.trim());

  assert.equal(
    depsList.includes('pagesMeta'),
    false,
    `renderVisiblePages useEffect MUST NOT depend on pagesMeta directly (found deps: [${depsList.join(', ')}])`
  );
  assert.equal(depsList.includes('pagesCount'), true);
  assert.equal(depsList.includes('docVersion'), true);
  assert.equal(depsList.includes('containerWidth'), true);
  assert.equal(depsList.includes('settledZoom'), true);
  assert.equal(depsList.includes('currentPage'), true);
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. Unit tests for pure functions in pdf-text-extraction.ts & studio-helpers.ts
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 13 Unit: pdf-text-extraction clamp01, normalizeSearchStr, mergeLineRects work accurately', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(1.8), 1);

  assert.equal(
    normalizeSearchStr('  “It’s   a   GREAT—day!”  '),
    "it's a great day"
  );
  assert.equal(normalizeSearchStr(''), '');

  // Merge two adjacent rects on the same line, keep a second line separate
  const merged = mergeLineRects([
    { x: 0.30, y: 0.10, w: 0.12, h: 0.02 },
    { x: 0.10, y: 0.101, w: 0.19, h: 0.02 },
    { x: 0.10, y: 0.25, w: 0.20, h: 0.02 },
  ]);
  assert.equal(merged.length, 2);
  assert.ok(Math.abs(merged[0].x - 0.10) < 1e-6);
  assert.ok(Math.abs(merged[0].w - 0.32) < 1e-6);
  assert.ok(Math.abs(merged[1].y - 0.25) < 1e-6);
});

test('Fix 13 Unit: extractPageTextTokens normalizes PDF coordinates and skips non-text marked items', () => {
  // Standard PDF viewport transform flipping Y axis for 500x1000 page: [1, 0, 0, -1, 0, 1000]
  const viewport = { width: 500, height: 1000, transform: [1, 0, 0, -1, 0, 1000] };
  const rawItems = [
    { type: 'beginMarkedContent' }, // PDF.js TextMarkedContent item without str/transform
    { str: '   ', transform: [12, 0, 0, 12, 50, 900], width: 10, height: 12 }, // whitespace-only skipped
    { str: 'Quarterly', transform: [12, 0, 0, 12, 50, 900], width: 60, height: 12 },
    { str: 'Revenue', transform: [12, 0, 0, 12, 118, 900], width: 55, height: 12 },
  ];

  const { tokens, fullText } = extractPageTextTokens(rawItems, viewport);
  assert.equal(fullText, 'Quarterly Revenue');
  assert.equal(tokens.length, 2);
  assert.equal(tokens[0].str, 'Quarterly');
  assert.equal(tokens[0].norm, 'quarterly');
  assert.ok(tokens[0].x >= 0 && tokens[0].x <= 1);
  assert.ok(tokens[0].y >= 0 && tokens[0].y <= 1);
  assert.ok(Math.abs(tokens[0].x - 0.10) < 1e-6);
  assert.ok(tokens[1].x > tokens[0].x);
});

test('Fix 13 Unit: findQuoteRectsInTokens handles exact quotes, fill-in-the-blank gaps, short word boundaries & fallbacks', () => {
  const tokens: IndexedTextToken[] = [
    { str: 'The', norm: 'the', x: 0.10, y: 0.20, w: 0.04, h: 0.02 },
    { str: 'notice', norm: 'notice', x: 0.15, y: 0.20, w: 0.06, h: 0.02 },
    { str: 'was', norm: 'was', x: 0.22, y: 0.20, w: 0.04, h: 0.02 },
    { str: 'not', norm: 'not', x: 0.27, y: 0.20, w: 0.04, h: 0.02 },
    { str: 'submitted', norm: 'submitted', x: 0.32, y: 0.20, w: 0.10, h: 0.02 },
    { str: 'for', norm: 'for', x: 0.10, y: 0.30, w: 0.04, h: 0.02 },
    { str: 'a', norm: 'a', x: 0.15, y: 0.30, w: 0.02, h: 0.02 },
    { str: '101', norm: '101', x: 0.18, y: 0.30, w: 0.04, h: 0.02 },
    { str: 'breakdown', norm: 'breakdown', x: 0.23, y: 0.30, w: 0.11, h: 0.02 },
  ];

  // 1. Exact phrase across multiple tokens -> merged into 1 rect
  const exact = findQuoteRectsInTokens(tokens, 'was not submitted');
  assert.equal(exact.length, 1);
  assert.ok(Math.abs(exact[0].x - 0.22) < 1e-6);
  assert.ok(Math.abs(exact[0].w - 0.20) < 1e-6);

  // 2. Short word "not" matches token "not" (x=0.27), NOT substring inside "notice" (x=0.15)
  const shortWord = findQuoteRectsInTokens(tokens, 'not');
  assert.equal(shortWord.length, 1);
  assert.ok(Math.abs(shortWord[0].x - 0.27) < 1e-6);

  // 3. Gap-bridging fill-in-the-blank ("a _____ breakdown" matches "a 101 breakdown")
  const bridged = findQuoteRectsInTokens(tokens, 'a _____ breakdown');
  assert.equal(bridged.length, 1);
  assert.ok(Math.abs(bridged[0].x - 0.15) < 1e-6);
  assert.ok(Math.abs(bridged[0].w - 0.19) < 1e-6);

  // 4. Unmatched returns empty array
  assert.deepEqual(findQuoteRectsInTokens(tokens, 'completely unrelated text'), []);
});

test('Fix 13 Unit: resolveTeacherMarksOnPages resolves matched quotes and produces callouts for unmatched scanned pages', () => {
  const pages: PageMeta[] = [
    {
      pageNumber: 1,
      width: 595,
      height: 842,
      fullText: 'The conference starts on Monday morning.',
      tokens: [
        { str: 'The', norm: 'the', x: 0.1, y: 0.1, w: 0.05, h: 0.02 },
        { str: 'conference', norm: 'conference', x: 0.16, y: 0.1, w: 0.12, h: 0.02 },
        { str: 'starts', norm: 'starts', x: 0.29, y: 0.1, w: 0.08, h: 0.02 },
        { str: 'on', norm: 'on', x: 0.38, y: 0.1, w: 0.03, h: 0.02 },
        { str: 'Monday', norm: 'monday', x: 0.42, y: 0.1, w: 0.09, h: 0.02 },
      ],
    },
    {
      pageNumber: 2,
      width: 595,
      height: 842,
      fullText: '',
      tokens: [],
    },
  ];

  const marks: PdfTeacherFocus[] = [
    { id: 'm1', page: 1, quote: 'conference starts on Monday', color: 'gold', label: 'Dẫn chứng Q1' },
    { id: 'm2', page: 2, quote: 'Scanned handwritten note', color: 'red', kind: 'underline', label: 'Bẫy Q2' },
  ];

  const resolved = resolveTeacherMarksOnPages(marks, pages, 1);
  assert.equal(resolved.highlights.length, 1);
  assert.equal(resolved.highlights[0].page, 1);
  assert.equal(resolved.highlights[0].focusId, 'm1');
  assert.equal(resolved.highlights[0].isFirstOfFocus, true);

  assert.equal(resolved.unmatched.length, 1);
  assert.equal(resolved.unmatched[0].focus.id, 'm2');
  assert.equal(resolved.unmatched[0].page, 2);

  assert.equal(resolved.summary.length, 2);
  assert.equal(resolved.summary[0].matched, true);
  assert.equal(resolved.summary[1].matched, false);
});

test('Fix 13 Unit: studio-helpers formatClock, phrasesOverlap, extractTeachingStateUpdate & buildQuestionAudioMap', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(125), '02:05');
  assert.equal(formatClock(-10), '00:00');

  assert.equal(phrasesOverlap('annual budget review', 'The annual budget review begins soon'), true);
  assert.equal(phrasesOverlap('cat', 'dog'), false);

  const sampleQ: ExamQuestion = {
    id: 'q101',
    number: 101,
    partLabel: 'Part 5',
    type: 'mcq',
    prompt: 'Sample',
    correctAnswer: 'A',
    skillTags: ['grammar'],
    socraticHintVi: 'Hint',
    explanationVi: 'Expl',
    evidencePage: 2,
  };
  const actions: TeachingAction[] = [
    { type: 'move_avatar', anchorId: 'p1', emotion: 'explaining' },
    { type: 'highlight', anchorId: 'p_q101_ev', quote: 'before the deadline', color: 'gold', label: 'Key' },
    { type: 'highlight', anchorId: 'p_q101_ev2', quote: 'before the deadline', color: 'gold', label: 'Dup' },
    { type: 'theory_card', anchorId: 'p1', title: 'Tenses', formula: 'S + V2' },
    { type: 'speak', text: 'Chọn A nhé.' },
  ];
  const update = extractTeachingStateUpdate(actions, true, sampleQ);
  assert.equal(update.nextAnns.length, 2);
  assert.equal(update.focusMarks.length, 1, 'Duplicate quote focus marks should be deduped');
  assert.equal(update.focusMarks[0].page, 2);
  assert.equal(update.nextEmotion, 'explaining');
  assert.equal(update.nextTheory?.title, 'Tenses');
  assert.equal(update.fullSpeech, 'Chọn A nhé.');

  const mockListeningExam: ExamPaper = {
    id: 'toeic-test-lc',
    title: 'Listening Test',
    subtitle: 'LC',
    track: 'toeic_lr',
    skill: 'listening',
    badge: 'WORDNEST',
    durationMin: 45,
    levelLabel: 'TOEIC',
    description: 'Test',
    audioUrl: '/audio/test.mp3',
    passages: [],
    questions: [
      { ...sampleQ, id: 'q1', number: 1, partLabel: 'Part 1' },
      { ...sampleQ, id: 'q2', number: 2, partLabel: 'Part 1' },
    ],
    vocabHighlights: [],
  };
  const audioMap = buildQuestionAudioMap(
    [
      { qStart: 1, qEnd: 6, startSec: 0, endSec: 250 }, // Broad directions block (span=5 -> ignored)
      { qStart: 1, qEnd: 1, startSec: 40, endSec: 70 }, // Exact Q1 cue
    ],
    mockListeningExam,
    2700
  );
  assert.equal(audioMap[1].startSec, 40);
  assert.equal(audioMap[1].estimated, false);
  assert.equal(audioMap[2].estimated, true, 'Missing Q2 cue falls back to ETS standard pacing estimate');
});
