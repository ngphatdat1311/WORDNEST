import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import {
  assembleCustomExamPaper,
  CUSTOM_QUESTION_BANK,
  CUSTOM_QUESTION_FORMATS,
  VOCAB_TOPICS,
} from '../src/lib/custom-question-bank.ts';
import { resolveExamWarmupBundle } from '../src/lib/exam-warmup-data.ts';
import { generateLatexFromExamPaper, parseLatexExamDocument } from '../src/lib/latex-exam.ts';
import type { ExamPaper } from '../src/types/exam.ts';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public');

test('UX-501: All 10 TOEIC exams achieve >=90% Warmup-to-Exam vocabulary match with appearsInQuestions & Active Recall Mini-Quiz UI', () => {
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    let corpus = fs.readFileSync(path.join(PUBLIC, spec.latexUrl.replace(/^\//, '')), 'utf8').toLowerCase();
    if (spec.transcriptSegmentsUrl) {
      corpus +=
        ' ' +
        fs
          .readFileSync(path.join(PUBLIC, spec.transcriptSegmentsUrl.replace(/^\//, '')), 'utf8')
          .toLowerCase();
    }
    const stubExam = {
      id: spec.id,
      track: 'toeic_lr',
      skill: spec.skill,
      vocabHighlights: [],
    } as unknown as ExamPaper;
    const bundle = resolveExamWarmupBundle(stubExam);
    assert.ok(bundle.vocabHighlights.length >= 12, `${spec.id} needs >= 12 warmup vocab items`);

    let hits = 0;
    let taggedCount = 0;
    for (const v of bundle.vocabHighlights) {
      const w = v.word.toLowerCase().trim();
      const stem = w.length > 5 ? w.slice(0, -1) : w;
      if (corpus.includes(w) || corpus.includes(stem)) hits += 1;
      if (Array.isArray(v.appearsInQuestions) && v.appearsInQuestions.length > 0) taggedCount += 1;
    }
    const ratio = hits / bundle.vocabHighlights.length;
    assert.ok(
      ratio >= 0.9,
      `${spec.id} warmup vocab alignment too low: ${hits}/${bundle.vocabHighlights.length} (${Math.round(ratio * 100)}%)`
    );
    assert.ok(
      taggedCount >= Math.floor(bundle.vocabHighlights.length * 0.85),
      `${spec.id} missing appearsInQuestions metadata (${taggedCount}/${bundle.vocabHighlights.length})`
    );
  }

  const warmupModalSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'exam', 'ExamWarmupModal.tsx'),
    'utf8'
  );
  assert.ok(warmupModalSrc.includes('warmup-mini-quiz-tab'), 'ExamWarmupModal must include Mini-Quiz 60s tab');
  assert.ok(warmupModalSrc.includes('warmup-mini-quiz-panel'), 'ExamWarmupModal must render Active Recall quiz panel');
  assert.ok(warmupModalSrc.includes('warmup-in-book-badge-'), 'ExamWarmupModal must show green in-book badge');
});

test('UX-502: 600-t2-rc Part 7 balanced with 600-t1-rc, clean LaTeX escapes across all 10 .tex, standardized 600-t2-lc speaker tags', () => {
  const countVisiblePart7Words = (texPath: string): number => {
    const tex = fs.readFileSync(texPath, 'utf8');
    const p7 = tex.slice(tex.indexOf('PART 7'));
    const visible = p7
      .replace(/\\(?:begin|end)\{[^}]+\}/g, ' ')
      .replace(/\\item\[\d+\.\]/g, ' ')
      .replace(/\\(?:textbf|textit|section\*|subsection\*|quad|hline|blank\[\d+\])/g, ' ')
      .replace(/\\\\(?:\[\d+pt\])?/g, ' ')
      .replace(/[{}[\]\\]/g, ' ');
    return visible.trim().split(/\s+/).filter(Boolean).length;
  };

  const t1Words = countVisiblePart7Words(path.join(PUBLIC, 'exams-latex', 'toeic-ai-600-t1-rc.tex'));
  const t2Words = countVisiblePart7Words(path.join(PUBLIC, 'exams-latex', 'toeic-ai-600-t2-rc.tex'));
  const t750Words = countVisiblePart7Words(path.join(PUBLIC, 'exams-latex', 'toeic-ai-750-t1-rc.tex'));
  assert.ok(
    t2Words <= t1Words && t2Words < t750Words && t2Words >= 3600,
    `600-t2-rc Part 7 (${t2Words}w) must be balanced with 600-t1-rc (${t1Words}w) and lighter than 750 (${t750Words}w)`
  );

  const t2Tex = fs.readFileSync(path.join(PUBLIC, 'exams-latex', 'toeic-ai-600-t2-rc.tex'), 'utf8');
  assert.equal((t2Tex.match(/\\quad/g) || []).length, 0, '600-t2-rc Part 5 must not use horizontal \\quad layout');

  // Verify zero unescaped $ and zero unescaped & outside tabular across all 10 .tex files
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    const tex = fs.readFileSync(path.join(PUBLIC, spec.latexUrl.replace(/^\//, '')), 'utf8');
    let inTabular = false;
    for (const line of tex.split('\n')) {
      if (line.includes('\\begin{tabular}')) inTabular = true;
      assert.ok(!/(?<!\\)\$/.test(line), `${spec.id} contains unescaped $ in: ${line.slice(0, 80)}`);
      if (!inTabular) {
        assert.ok(!/(?<!\\)&/.test(line), `${spec.id} contains unescaped & outside tabular in: ${line.slice(0, 80)}`);
      }
      if (line.includes('\\end{tabular}')) inTabular = false;
    }
  }

  // Verify 600-t2-lc speaker tags standardized to [speaker1/2/3 · XX]
  const t2lc = JSON.parse(
    fs.readFileSync(path.join(PUBLIC, 'exams-transcripts', 'toeic-ai-600-t2-lc.json'), 'utf8')
  ) as { segments: Array<{ part: string; text: string }> };
  const allTags = t2lc.segments.flatMap((s) => s.text.match(/\[[^\]]+\]/g) || []);
  assert.ok(allTags.length >= 100, '600-t2-lc should have speaker tags');
  for (const tag of allTags) {
    assert.match(tag, /^\[speaker[123]\s*·\s*(?:US|UK|AU|CA)\]$/, `Non-standard speaker tag in 600-t2-lc: ${tag}`);
  }
  assert.ok(allTags.some((t) => t.startsWith('[speaker3')), '600-t2-lc must include speaker3 conversation');
});

test('UX-503: All 1,000 static explanations satisfy 4-layer pedagogy standard & QuickExplanationCard supports vocab save + evidence highlight', () => {
  let total = 0;
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    const expPath = path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${spec.id}.json`);
    const data = JSON.parse(fs.readFileSync(expPath, 'utf8')) as {
      questions: Record<
        string,
        {
          answer: string;
          explanationVi: string;
          translationVi?: string;
          distractorAnalysisVi?: string;
          evidenceQuote?: string;
          trapNoteVi?: string;
          theoryTitle?: string;
          theoryFormula?: string;
          vocabItems?: Array<{ word: string; meaning: string }>;
        }
      >;
    };
    for (const [qStr, q] of Object.entries(data.questions)) {
      total += 1;
      assert.ok(q.explanationVi.trim().length >= 90, `${spec.id} Q${qStr} explanationVi < 90 chars`);
      assert.ok((q.translationVi || '').trim().length >= 15, `${spec.id} Q${qStr} missing Layer 1 translationVi`);
      assert.ok(
        /\([A-D]\)[\s\S]*\([A-D]\)/.test(q.distractorAnalysisVi || ''),
        `${spec.id} Q${qStr} missing Layer 3 distractor elimination (>=2 options)`
      );
      assert.ok((q.theoryTitle || '').trim().length >= 5, `${spec.id} Q${qStr} missing Layer 4 theoryTitle`);
      assert.ok((q.theoryFormula || '').trim().length >= 5, `${spec.id} Q${qStr} missing Layer 4 theoryFormula`);
      assert.ok(Array.isArray(q.vocabItems) && q.vocabItems.length >= 2, `${spec.id} Q${qStr} needs >=2 vocabItems`);
      assert.ok(!/\*\*[^*]+\*\*/.test(JSON.stringify(q)), `${spec.id} Q${qStr} leaks raw markdown **`);
    }
  }
  assert.equal(total, AI_GENERATED_EXAM_SPECS.length * 100);

  const cardSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'exam', 'studio', 'QuickExplanationCard.tsx'),
    'utf8'
  );
  assert.ok(cardSrc.includes('tier1-translation'), 'QuickExplanationCard must render Layer 1 translation');
  assert.ok(cardSrc.includes('tier1-distractors'), 'QuickExplanationCard must render Layer 3 distractors');
  assert.ok(cardSrc.includes('tier1-vocab-save-row'), 'QuickExplanationCard must render 1-click FSRS vocab save row');
  assert.ok(cardSrc.includes('btn-highlight-evidence-on-paper'), 'QuickExplanationCard must wire evidence highlight button');
});

test('UX-504: Custom Bank expanded with 36 Mini-Part 7 Qs (12 passages × 6 topics) & 50 Mini-Listening Qs with studio MP3s on disk', () => {
  assert.ok(
    CUSTOM_QUESTION_FORMATS.some((f) => f.id === 'part7_mini'),
    'CUSTOM_QUESTION_FORMATS must expose part7_mini'
  );

  const mp7 = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'part7_mini');
  assert.equal(mp7.length, 36, 'Must have exactly 36 Mini-Part 7 questions');
  const mp7Passages = new Set(mp7.map((q) => q.passageId).filter(Boolean));
  assert.equal(mp7Passages.size, 12, 'Must have 12 distinct Mini-Part 7 passages');
  for (const topic of VOCAB_TOPICS) {
    const count = mp7.filter((q) => q.topic === topic.id).length;
    assert.equal(count, 6, `Topic ${topic.id} must have 6 Mini-Part 7 questions`);
  }

  // Assemble a Mini-Part 7 paper and verify passages + LaTeX parse cleanly
  const p7Paper = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'part7_mini',
    questionCount: 12,
    seed: 504,
  });
  assert.equal(p7Paper.questions.length, 12);
  assert.ok(p7Paper.passages.length >= 4, 'Assembled Mini-Part 7 paper must include ExamPassage objects');
  const p7Tex = generateLatexFromExamPaper(p7Paper);
  assert.ok(p7Tex.includes('\\begin{exambox}'), 'Generated Mini-Part 7 LaTeX must render exambox passages');
  assert.ok(parseLatexExamDocument(p7Tex).length >= 6);

  // Verify 50 Mini-Listening questions + 50 real MP3 files on disk
  const miniLc = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening');
  assert.equal(miniLc.length, 50, 'Must have exactly 50 Mini-Listening questions');
  for (const q of miniLc) {
    assert.ok(q.audioUrl && q.audioUrl.startsWith('/audio/mini-lc-'), `Missing audioUrl on ${q.id}`);
    const mp3Path = path.join(PUBLIC, q.audioUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(mp3Path), `Missing Mini-Listening MP3 on disk: ${q.audioUrl}`);
    assert.ok(fs.statSync(mp3Path).size >= 2000, `Tiny Mini-Listening MP3: ${q.audioUrl}`);
  }

  // Verify assembled Mini-Listening hides raw spoken text in prompt & passes audioUrl
  const lcPaper = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'mini_listening',
    questionCount: 15,
    seed: 505,
  });
  assert.equal(lcPaper.questions.length, 15);
  assert.ok(lcPaper.questions.every((q) => Boolean(q.audioUrl) && Boolean(q.audioScript)));
  assert.ok(lcPaper.questions.every((q) => !q.prompt.includes(q.audioScript!)));

  assert.ok(
    fs.existsSync(path.join(ROOT, 'docs', 'ux-research-300', 'OTA_EXPANSION_PLAN.md')),
    'OTA_EXPANSION_PLAN.md must exist for Wave 2 OTA sets'
  );
});
