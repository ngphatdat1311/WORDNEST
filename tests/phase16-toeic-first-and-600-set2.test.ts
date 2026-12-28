import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../src/lib/exam-catalog-version.ts';
import { EXAMS_WITH_STATIC_EXPLANATIONS } from '../src/lib/exam-static-explanations.ts';
import {
  TOEIC_600_T2_LC_WARMUP,
  TOEIC_600_T2_RC_WARMUP,
} from '../src/lib/exam-warmup-data.ts';
import { SHOW_IELTS_TRACK } from '../src/lib/feature-flags.ts';
import { examAssetPath } from './helpers/exam-asset-path.ts';

const ROOT = process.cwd();

test('Phase 16 — TOEIC-First launch flag defaults to hiding IELTS track until Wave 2', () => {
  assert.equal(
    SHOW_IELTS_TRACK,
    false,
    'SHOW_IELTS_TRACK must default to false for Wave 1 TOEIC-First launch'
  );
  // All bundled WordNest exclusive exams (>= 5 full sets) are TOEIC L&R
  assert.ok(AI_GENERATED_EXAM_SPECS.length >= 10 && AI_GENERATED_EXAM_SPECS.length % 2 === 0);
  assert.ok(AI_GENERATED_EXAM_SPECS.every((s) => s.track === 'toeic_lr'));
});

test('Phase 16 — WordNest TOEIC 600–700 · Bộ 2 registered with clean branding & catalog v2026.12.26-4', () => {
  const lc = AI_GENERATED_EXAM_SPECS.find((s) => s.id === 'toeic-ai-600-t2-lc');
  const rc = AI_GENERATED_EXAM_SPECS.find((s) => s.id === 'toeic-ai-600-t2-rc');
  assert.ok(lc, 'toeic-ai-600-t2-lc spec must exist');
  assert.ok(rc, 'toeic-ai-600-t2-rc spec must exist');

  assert.equal(lc.targetLevel, '600-700');
  assert.equal(rc.targetLevel, '600-700');
  assert.equal(lc.bookGroup, 'WordNest TOEIC 600–700 · Bộ 2');
  assert.equal(rc.bookGroup, 'WordNest TOEIC 600–700 · Bộ 2');
  assert.equal(lc.testNumber, 2);
  assert.equal(rc.testNumber, 2);

  // Zero "AI" in user-facing titles/badges/descriptions
  for (const spec of [lc, rc]) {
    const visible = `${spec.title} ${spec.subtitle} ${spec.badge} ${spec.description}`;
    assert.ok(!/\bAI\b/.test(visible), `Must not leak "AI" into user-facing metadata for ${spec.id}`);
  }

  // Cover image < 25KB
  const coverPath = path.join(ROOT, 'public/exam-covers/toeic-ai-600-t2.jpg');
  assert.ok(fs.existsSync(coverPath), 'Cover image must exist');
  const coverBytes = fs.statSync(coverPath).size;
  assert.ok(coverBytes > 3000 && coverBytes < 25_000, `Cover should be <25KB, got ${coverBytes}`);

  // 6 Part 1 images exist
  for (let i = 1; i <= 6; i++) {
    const imgPath = examAssetPath(ROOT, `exam-images/toeic-ai-600-t2-lc-q${i}.jpg`);
    assert.ok(fs.existsSync(imgPath), `Missing Part 1 image q${i}`);
    assert.ok(fs.statSync(imgPath).size > 5000, `Part 1 image q${i} looks empty`);
  }

  // Catalog version sync (>= v2026.12.26-4 as new Teacher-Approved sets are published)
  assert.ok(LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion >= '2026.12.26-4');
  assert.ok(LOCAL_EXAM_CATALOG_MANIFEST.totalExams >= 69);
  const manifestJson = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/exams-manifest.json'), 'utf8')
  );
  assert.equal(manifestJson.catalogVersion, LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion);
  assert.equal(manifestJson.totalExams, LOCAL_EXAM_CATALOG_MANIFEST.totalExams);
});

test('Phase 16 — LaTeX, Official Answer Keys, A/B/C/D balance & zero overlap with Set 1', () => {
  const lcTex = fs.readFileSync(examAssetPath(ROOT, 'exams-latex/toeic-ai-600-t2-lc.tex'), 'utf8');
  const rcTex = fs.readFileSync(examAssetPath(ROOT, 'exams-latex/toeic-ai-600-t2-rc.tex'), 'utf8');
  const t1RcTex = fs.readFileSync(examAssetPath(ROOT, 'exams-latex/toeic-ai-600-t1-rc.tex'), 'utf8');

  assert.ok(!/\bAI\b/.test(lcTex.slice(0, 300)), 'LC LaTeX header must not mention AI');
  assert.ok(!/\bAI\b/.test(rcTex.slice(0, 300)), 'RC LaTeX header must not mention AI');
  assert.notEqual(rcTex, t1RcTex);

  // Verify all 100 items in LC (1..100) and RC (101..200)
  for (let q = 1; q <= 100; q++) {
    assert.ok(lcTex.includes(`\\item[${q}.]`), `Missing \\item[${q}.] in LC LaTeX`);
  }
  for (let q = 101; q <= 200; q++) {
    assert.ok(rcTex.includes(`\\item[${q}.]`), `Missing \\item[${q}.] in RC LaTeX`);
  }

  // Check official keys + authentic balanced distribution (accounting for 3-choice Part 2 on LC)
  for (const [id, start, isLC] of [
    ['toeic-ai-600-t2-lc', 1, true],
    ['toeic-ai-600-t2-rc', 101, false],
  ] as const) {
    const keys = OFFICIAL_EXAM_ANSWER_KEYS[id];
    assert.ok(keys, `Missing OFFICIAL_EXAM_ANSWER_KEYS for ${id}`);
    const counts4: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    const countsP2: Record<string, number> = { A: 0, B: 0, C: 0 };
    let total4 = 0;
    for (let i = 0; i < 100; i++) {
      const q = start + i;
      const a = keys[q];
      if (isLC && q >= 7 && q <= 31) {
        assert.ok(['A', 'B', 'C'].includes(a), `Invalid Part 2 key for ${id} Q${q}: ${a}`);
        countsP2[a]++;
      } else {
        assert.ok(['A', 'B', 'C', 'D'].includes(a), `Invalid key for ${id} Q${q}: ${a}`);
        counts4[a]++;
        total4++;
      }
    }
    for (const letter of ['A', 'B', 'C', 'D']) {
      const pct = (counts4[letter] / total4) * 100;
      assert.ok(
        pct >= 21 && pct <= 29,
        `${id} 4-choice answer ${letter} out of 21–29% range: ${counts4[letter]}/${total4} (${pct.toFixed(1)}%)`
      );
    }
    if (isLC) {
      for (const letter of ['A', 'B', 'C']) {
        assert.ok(
          countsP2[letter] >= 6 && countsP2[letter] <= 11,
          `${id} Part 2 answer ${letter} out of 6–11 range: ${countsP2[letter]}`
        );
      }
    }
  }
});

test('Phase 16 — Full 200/200 Static Vietnamese Explanations (0 raw **, 30/30 Part 5 formulas) & Warmup', () => {
  assert.ok(EXAMS_WITH_STATIC_EXPLANATIONS.has('toeic-ai-600-t2-lc'));
  assert.ok(EXAMS_WITH_STATIC_EXPLANATIONS.has('toeic-ai-600-t2-rc'));

  for (const [id, start] of [
    ['toeic-ai-600-t2-lc', 1],
    ['toeic-ai-600-t2-rc', 101],
  ] as const) {
    const raw = JSON.parse(
      fs.readFileSync(path.join(ROOT, `src/server-data/exam-explanations/${id}.json`), 'utf8')
    );
    assert.equal(raw.examId, id);
    assert.equal(raw.count, 100);
    const official = OFFICIAL_EXAM_ANSWER_KEYS[id];
    for (let i = 0; i < 100; i++) {
      const qNum = start + i;
      const entry = raw.questions[String(qNum)];
      assert.ok(entry, `Missing explanation for ${id} Q${qNum}`);
      assert.equal(entry.answer, official[qNum], `Answer mismatch in explanation ${id} Q${qNum}`);
      assert.ok(entry.explanationVi.length >= 25, `Explanation too short for ${id} Q${qNum}`);
      assert.ok(!entry.explanationVi.includes('**'), `Raw ** markdown in ${id} Q${qNum}`);
      assert.ok(!(entry.trapNoteVi || '').includes('**'), `Raw ** markdown in trapNoteVi ${id} Q${qNum}`);
      if (id === 'toeic-ai-600-t2-rc' && qNum <= 130) {
        assert.ok(entry.theoryTitle && entry.theoryTitle.length > 4, `Missing theoryTitle on Part 5 Q${qNum}`);
        assert.ok(entry.theoryFormula && entry.theoryFormula.length > 4, `Missing theoryFormula on Part 5 Q${qNum}`);
      }
    }
  }

  // Warmup bundles
  assert.ok(TOEIC_600_T2_LC_WARMUP.vocabHighlights.length >= 14);
  assert.ok(TOEIC_600_T2_RC_WARMUP.vocabHighlights.length >= 14);
  assert.equal(TOEIC_600_T2_LC_WARMUP.preExamStructures.length, 3);
  assert.equal(TOEIC_600_T2_RC_WARMUP.preExamStructures.length, 3);
});

test('Phase 16 — Full 4-Accent Audio MP3 & 59-Segment Timed Transcript exist and are valid', () => {
  const mp3Path = examAssetPath(ROOT, 'exam-audio/toeic-ai-600-t2-lc.mp3');
  assert.ok(fs.existsSync(mp3Path), 'MP3 audio file must exist');
  const mp3Size = fs.statSync(mp3Path).size;
  assert.ok(mp3Size > 5_000_000, `MP3 looks too small (${mp3Size} bytes)`);

  const trPath = examAssetPath(ROOT, 'exams-transcripts/toeic-ai-600-t2-lc.json');
  assert.ok(fs.existsSync(trPath), 'Timed transcript JSON must exist');
  const tr = JSON.parse(fs.readFileSync(trPath, 'utf8'));
  assert.equal(tr.examId, 'toeic-ai-600-t2-lc');
  assert.equal(tr.segments.length, 59);
  assert.ok(tr.totalDurationSec >= 1800, `Expected >=30min audio, got ${tr.totalDurationSec}s`);
});
