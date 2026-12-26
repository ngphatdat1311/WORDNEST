import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import { CUSTOM_QUESTION_BANK } from '../src/lib/custom-question-bank.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public');

function extractItemBlocks(tex: string): Map<number, string> {
  const blocks = new Map<number, string>();
  const re = /\\item\[(\d+)\.\]([\s\S]*?)(?=\\item\[\d+\.\]|\\end\{enumerate\}|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tex)) !== null) {
    blocks.set(Number(m[1]), m[2]);
  }
  return blocks;
}

test('Phase 27 QA: All exclusive TOEIC sets pass Layer 1C integrity, keys, options & branding', () => {
  assert.ok(AI_GENERATED_EXAM_SPECS.length >= 10 && AI_GENERATED_EXAM_SPECS.length % 2 === 0, 'Expected >= 5 TOEIC sets (even number of LC+RC papers)');

  let totalQuestions = 0;
  let totalPart1Images = 0;

  for (const spec of AI_GENERATED_EXAM_SPECS) {
    const isLC = spec.skill === 'listening';
    const start = spec.qSpec.startNum;
    const end = start + spec.qSpec.count - 1;
    assert.equal(spec.qSpec.count, 100, `${spec.id} must have 100 questions`);
    totalQuestions += spec.qSpec.count;

    // Zero "AI" branding leak in public titles/badges/bookGroup
    assert.ok(!/\bAI\b/.test(spec.title), `Forbidden AI word in title: ${spec.title}`);
    assert.ok(!/\bAI\b/.test(spec.badge), `Forbidden AI word in badge: ${spec.badge}`);
    assert.ok(!/\bAI\b/.test(spec.bookGroup), `Forbidden AI word in bookGroup: ${spec.bookGroup}`);

    // Cover image exists & non-empty
    if (spec.coverImageUrl) {
      const covPath = path.join(PUBLIC, spec.coverImageUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(covPath), `Missing cover image: ${spec.coverImageUrl}`);
      assert.ok(fs.statSync(covPath).size >= 2000, `Tiny cover image: ${spec.coverImageUrl}`);
    }

    // LaTeX file checks
    const texPath = path.join(PUBLIC, spec.latexUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(texPath), `Missing LaTeX file: ${spec.latexUrl}`);
    const tex = fs.readFileSync(texPath, 'utf8');
    assert.ok(!tex.includes('\\0'), `${spec.id} contains \\0 escape artifact`);
    assert.ok(!/Answer Key|Đáp án đúng|Key:\s*[A-D]/i.test(tex), `${spec.id} leaks answer key in .tex`);

    const itemMatches = [...tex.matchAll(/\\item\[(\d+)\.\]/g)].map((m) => Number(m[1]));
    assert.equal(itemMatches.length, 100, `${spec.id} must have exactly 100 \\item[N.] markers`);
    const blocks = extractItemBlocks(tex);

    const keyMap = OFFICIAL_EXAM_ANSWER_KEYS[spec.id];
    assert.ok(keyMap, `Missing OFFICIAL_EXAM_ANSWER_KEYS for ${spec.id}`);

    const expPath = path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${spec.id}.json`);
    assert.ok(fs.existsSync(expPath), `Missing static explanations JSON: ${expPath}`);
    const expData = JSON.parse(fs.readFileSync(expPath, 'utf8')) as {
      questions?: Record<string, { answer?: string; explanationVi?: string; trapNoteVi?: string }>;
    };
    const expMap = expData.questions || {};

    let maxStreak = 0;
    let curStreak = 0;
    let prevAns = '';

    for (let q = start; q <= end; q++) {
      assert.ok(blocks.has(q), `${spec.id} missing \\item[${q}.]`);
      const ans = keyMap[q];
      assert.ok(ans && ['A', 'B', 'C', 'D'].includes(ans), `${spec.id} Q${q} invalid answer key`);
      if (isLC && q >= 7 && q <= 31) {
        assert.notEqual(ans, 'D', `${spec.id} Part 2 Q${q} cannot have answer D`);
      }

      curStreak = ans === prevAns ? curStreak + 1 : 1;
      prevAns = ans;
      if (curStreak > maxStreak) maxStreak = curStreak;

      // Option uniqueness & completeness for non-Part 1/2 questions
      if (!(isLC && q <= 31)) {
        const blk = blocks.get(q) || '';
        const optMatches = [...blk.matchAll(/\\textbf\{\(([A-D])\)\}\s*([\s\S]*?)(?=\\textbf\{\([A-D]\)\}|$)/g)];
        assert.equal(
          optMatches.map((m) => m[1]).join(''),
          'ABCD',
          `${spec.id} Q${q} must have options A, B, C, D`
        );
        const normTexts = optMatches.map((m) => m[2].replace(/\\\\/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase());
        assert.equal(new Set(normTexts).size, 4, `${spec.id} Q${q} has duplicate option text`);
      }

      // Static explanation alignment & zero raw markdown
      const exp = expMap[String(q)];
      assert.ok(exp, `${spec.id} missing static explanation for Q${q}`);
      assert.equal(
        String(exp.answer || '').toUpperCase(),
        ans,
        `${spec.id} Q${q} static explanation answer mismatch`
      );
      assert.ok(
        String(exp.explanationVi || '').trim().length >= 20,
        `${spec.id} Q${q} explanationVi too short`
      );
      assert.ok(!/\*\*[^*]+\*\*/.test(JSON.stringify(exp)), `${spec.id} Q${q} contains raw markdown **`);
    }

    assert.ok(maxStreak <= 3, `${spec.id} consecutive identical answer streak too high: ${maxStreak}`);

    // Listening-specific checks: 6 Part 1 images, MP3 file, 59 monotonic transcript segments covering Q1..Q100
    if (isLC) {
      const imgRefs = [...tex.matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g)].map((m) => m[1]);
      assert.equal(imgRefs.length, 6, `${spec.id} must have 6 Part 1 images`);
      totalPart1Images += imgRefs.length;
      for (const ref of imgRefs) {
        const imgPath = path.join(PUBLIC, ref.replace(/^\//, ''));
        assert.ok(fs.existsSync(imgPath), `${spec.id} missing Part 1 image ${ref}`);
        assert.ok(fs.statSync(imgPath).size >= 10_000, `${spec.id} Part 1 image too small: ${ref}`);
      }

      const mp3Path = path.join(PUBLIC, (spec.audioUrl || '').replace(/^\//, ''));
      assert.ok(fs.existsSync(mp3Path), `${spec.id} missing MP3 audio`);
      assert.ok(fs.statSync(mp3Path).size >= 5_000_000, `${spec.id} MP3 audio unexpectedly small`);

      const trPath = path.join(PUBLIC, (spec.transcriptSegmentsUrl || '').replace(/^\//, ''));
      assert.ok(fs.existsSync(trPath), `${spec.id} missing transcript JSON`);
      const tr = JSON.parse(fs.readFileSync(trPath, 'utf8')) as {
        totalDurationSec?: number;
        segments?: Array<{ qStart: number; qEnd: number; startSec: number; endSec: number; text: string }>;
      };
      const segs = tr.segments || [];
      assert.ok(segs.length >= 55, `${spec.id} transcript has too few segments: ${segs.length}`);
      const covered = new Set<number>();
      let prevEnd = -1;
      for (const s of segs) {
        assert.ok(s.startSec >= 0 && s.endSec > s.startSec, `${spec.id} invalid timestamp ${s.startSec}..${s.endSec}`);
        assert.ok(s.startSec >= prevEnd - 0.5, `${spec.id} overlapping transcript segment`);
        prevEnd = s.endSec;
        for (let q = s.qStart; q <= s.qEnd; q++) covered.add(q);
      }
      for (let q = 1; q <= 100; q++) {
        assert.ok(covered.has(q), `${spec.id} transcript missing Q${q}`);
      }
    }
  }

  assert.equal(totalQuestions, AI_GENERATED_EXAM_SPECS.length * 100);
  const lcCount = AI_GENERATED_EXAM_SPECS.filter((s) => s.skill === 'listening').length;
  assert.equal(totalPart1Images, lcCount * 6);
});

test('Phase 27 QA: Custom Question Bank (300 Qs) has zero duplicates, zero raw markdown, and valid options', () => {
  assert.ok(CUSTOM_QUESTION_BANK.length >= 300);
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  for (const q of CUSTOM_QUESTION_BANK) {
    assert.ok(!seenIds.has(q.id), `Duplicate custom bank ID: ${q.id}`);
    seenIds.add(q.id);
    const normPrompt = q.prompt.trim().toLowerCase();
    assert.ok(!seenPrompts.has(normPrompt), `Duplicate custom bank prompt: ${q.id}`);
    seenPrompts.add(normPrompt);
    const isMiniListening = q.format === 'mini_listening';
    const expectedOptionCount = isMiniListening ? 3 : 4;
    const allowedAnswers = isMiniListening ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
    assert.ok(allowedAnswers.includes(q.correctAnswer), `Invalid answer in ${q.id}`);
    assert.equal(
      new Set(q.options.map((o) => o.text.trim().toLowerCase())).size,
      expectedOptionCount,
      `Duplicate or invalid option count in ${q.id}`
    );
    assert.ok(!/\*\*[^*]+\*\*/.test(q.explanationVi), `Raw markdown in ${q.id} explanationVi`);
  }
});
