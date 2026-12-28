import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../src/lib/exam-catalog-version.ts';
import { EXAMS_WITH_STATIC_EXPLANATIONS } from '../src/lib/exam-static-explanations.ts';
import {
  TOEIC_850_T1_LC_WARMUP,
  TOEIC_850_T1_RC_WARMUP,
} from '../src/lib/exam-warmup-data.ts';
import { examAssetPath } from './helpers/exam-asset-path.ts';

const ROOT = process.cwd();

test('Phase 15: WordNest TOEIC 850-990 Set 1 completes all 4 TOEIC levels with clean branding and manifest alignment', () => {
  const lcSpec = AI_GENERATED_EXAM_SPECS.find((s) => s.id === 'toeic-ai-850-t1-lc');
  const rcSpec = AI_GENERATED_EXAM_SPECS.find((s) => s.id === 'toeic-ai-850-t1-rc');
  assert.ok(lcSpec, 'Missing toeic-ai-850-t1-lc spec');
  assert.ok(rcSpec, 'Missing toeic-ai-850-t1-rc spec');

  assert.equal(lcSpec.bookGroup, 'WordNest TOEIC 850–990 · Bộ 1');
  assert.equal(rcSpec.bookGroup, 'WordNest TOEIC 850–990 · Bộ 1');
  assert.equal(lcSpec.targetLevel, '850-990');
  assert.equal(rcSpec.targetLevel, '850-990');

  // All 4 TOEIC tiers (450, 600, 750, 850) must now be present!
  const levelsPresent = new Set(AI_GENERATED_EXAM_SPECS.map((s) => s.targetLevel));
  for (const lvl of ['450-550', '600-700', '750-850', '850-990'] as const) {
    assert.ok(levelsPresent.has(lvl), `Missing TOEIC level ${lvl}`);
  }

  for (const spec of [lcSpec, rcSpec]) {
    assert.equal(/\bAI\b/.test(spec.title), false, `AI leak in title: ${spec.title}`);
    assert.equal(/\bAI\b/.test(spec.badge), false, `AI leak in badge: ${spec.badge}`);
    assert.equal(/\bAI\b/.test(spec.description), false, `AI leak in description: ${spec.description}`);
    assert.equal(EXAMS_WITH_STATIC_EXPLANATIONS.has(spec.id), true);
  }

  const manifestJson = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public', 'exams-manifest.json'), 'utf8')
  ) as { catalogVersion: string; totalExams: number };
  assert.equal(manifestJson.catalogVersion, LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion);
  assert.equal(manifestJson.totalExams, LOCAL_EXAM_CATALOG_MANIFEST.totalExams);
});

test('Phase 15: LaTeX papers have exact Q1-100 & Q101-200 items, zero AI leaks, and balanced keys', () => {
  const specs = [
    { id: 'toeic-ai-850-t1-lc', start: 1, end: 100 },
    { id: 'toeic-ai-850-t1-rc', start: 101, end: 200 },
  ];

  for (const { id, start, end } of specs) {
    const texPath = examAssetPath(ROOT, `exams-latex/${id}.tex`);
    assert.ok(fs.existsSync(texPath), `Missing ${texPath}`);
    const tex = fs.readFileSync(texPath, 'utf8');

    const badgeLine = tex.match(/\\badge\{[^}]+\}/)?.[0] || '';
    const titleLine = tex.match(/\\title\{[^}]+\}/)?.[0] || '';
    assert.equal(/\bAI\b/.test(badgeLine), false, `AI leak in ${id} badge`);
    assert.equal(/\bAI\b/.test(titleLine), false, `AI leak in ${id} title`);
    assert.equal(tex.includes('\0'), false, `Null byte in ${id}.tex`);

    const itemMatches = Array.from(tex.matchAll(/\\item\[(\d+)\.\]/g)).map((m) => Number(m[1]));
    assert.equal(itemMatches.length, 100, `Expected 100 items in ${id}.tex, got ${itemMatches.length}`);
    for (let q = start; q <= end; q++) {
      assert.equal(itemMatches[q - start], q, `Out-of-order or missing Q${q} in ${id}.tex`);
    }

    const keys = OFFICIAL_EXAM_ANSWER_KEYS[id];
    assert.ok(keys, `Missing answer keys for ${id}`);
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (let q = start; q <= end; q++) {
      const k = keys[q];
      assert.ok(k && ['A', 'B', 'C', 'D'].includes(k), `Invalid key at ${id} Q${q}`);
      counts[k]++;
    }
    if (id.endsWith('-rc')) {
      for (const letter of ['A', 'B', 'C', 'D']) {
        assert.ok(counts[letter] >= 22 && counts[letter] <= 28, `Unbalanced RC key ${letter}=${counts[letter]}`);
      }
    }
  }
});

test('Phase 15: Full 200/200 static Vietnamese explanations match official keys 100% + Part 5 C1 grammar rules', () => {
  const specs = [
    { id: 'toeic-ai-850-t1-lc', start: 1, end: 100 },
    { id: 'toeic-ai-850-t1-rc', start: 101, end: 200 },
  ];

  let total = 0;
  for (const { id, start, end } of specs) {
    const filePath = path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${id}.json`);
    assert.ok(fs.existsSync(filePath), `Missing ${filePath}`);
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      examId: string;
      count: number;
      questions: Record<
        string,
        {
          answer: string;
          explanationVi: string;
          evidenceQuote: string;
          trapNoteVi: string;
          theoryTitle?: string;
          theoryFormula?: string;
        }
      >;
    };
    assert.equal(json.examId, id);
    assert.equal(json.count, 100);

    const officialKeys = OFFICIAL_EXAM_ANSWER_KEYS[id];
    for (let q = start; q <= end; q++) {
      const entry = json.questions[String(q)];
      assert.ok(entry, `Missing explanation at ${id} Q${q}`);
      assert.equal(entry.answer, officialKeys[q], `Key mismatch at ${id} Q${q}`);
      assert.ok(entry.explanationVi.trim().length >= 25, `Short explanation at ${id} Q${q}`);
      assert.ok(entry.evidenceQuote.trim().length >= 8, `Short evidence at ${id} Q${q}`);
      assert.ok(entry.trapNoteVi.trim().length >= 15, `Short trapNote at ${id} Q${q}`);
      assert.equal(entry.explanationVi.includes('**'), false, `Raw markdown ** at ${id} Q${q}`);
      assert.equal(entry.trapNoteVi.includes('**'), false, `Raw markdown ** in trap at ${id} Q${q}`);
      if (id.endsWith('-rc') && q <= 130) {
        assert.ok((entry.theoryTitle || '').trim().length >= 5, `Missing theoryTitle Q${q}`);
        assert.ok((entry.theoryFormula || '').trim().length >= 5, `Missing theoryFormula Q${q}`);
      }
      total++;
    }
  }
  assert.equal(total, 200);
});

test('Phase 15: Warmup bundles, 6 Part 1 photos, cover (<25KB), 4-accent MP3, and timed transcript are complete', () => {
  for (const [label, bundle] of [
    ['LC', TOEIC_850_T1_LC_WARMUP],
    ['RC', TOEIC_850_T1_RC_WARMUP],
  ] as const) {
    assert.ok(bundle.vocabHighlights.length >= 12, `${label} warmup needs >= 12 vocab items`);
    assert.ok(bundle.preExamStructures.length >= 3, `${label} warmup needs >= 3 structures`);
    for (const v of bundle.vocabHighlights) {
      assert.ok(v.word && v.phonetic && v.meaning && v.example, `Incomplete warmup vocab in ${label}`);
    }
  }

  for (let i = 1; i <= 6; i++) {
    const imgPath = examAssetPath(ROOT, `exam-images/toeic-ai-850-t1-lc-q${i}.jpg`);
    assert.ok(fs.existsSync(imgPath) && fs.statSync(imgPath).size > 10_000, `Missing Part 1 photo q${i}`);
  }

  const coverPath = examAssetPath(ROOT, 'exam-covers/toeic-ai-850-t1.jpg');
  assert.ok(fs.existsSync(coverPath), 'Missing cover image');
  const coverSize = fs.statSync(coverPath).size;
  assert.ok(coverSize > 5_000 && coverSize < 25_000, `Cover must be 5KB..25KB, got ${coverSize}`);

  const audioPath = examAssetPath(ROOT, 'exam-audio/toeic-ai-850-t1-lc.mp3');
  assert.ok(fs.existsSync(audioPath) && fs.statSync(audioPath).size > 1_000_000, 'Missing LC MP3 audio');

  const transcriptPath = examAssetPath(ROOT, 'exams-transcripts/toeic-ai-850-t1-lc.json');
  assert.ok(fs.existsSync(transcriptPath), 'Missing timed transcript JSON');
  const tr = JSON.parse(fs.readFileSync(transcriptPath, 'utf8')) as {
    examId: string;
    totalDurationSec: number;
    segments: Array<{ qStart: number; qEnd: number; startSec: number; endSec: number; text: string }>;
  };
  assert.equal(tr.examId, 'toeic-ai-850-t1-lc');
  assert.ok(tr.totalDurationSec > 900, `Expected full LC duration > 15 min, got ${tr.totalDurationSec}s`);
  assert.ok(tr.segments.length >= 45, `Expected >= 45 transcript segments, got ${tr.segments.length}`);
  assert.ok(tr.segments.some((s) => s.qStart === 1), 'Transcript missing Q1');
  assert.ok(tr.segments.some((s) => s.qEnd === 100), 'Transcript missing Q100');
});
