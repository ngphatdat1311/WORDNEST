import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CALIBRATION_SEED,
  PROVISIONAL_QA_DISCLAIMER,
  PROVISIONAL_THRESHOLDS,
  VIETNAMESE_CHAR_RE,
  computeKeyMetrics,
  createLcgRng,
  evaluateProvisionalGates,
  isListeningKeyMap,
  runCalibrationReport,
  verifyEvidenceQuotes,
  verifyListeningAudioDurations,
} from '../scripts/verify-toeic-validity.mjs';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

describe('MR-17: TOEIC Statistical QA Calibration & Reproducible Verifier', () => {
  it('labels all thresholds strictly as PROVISIONAL WordNest internal QA guardrails (not ETS standards)', () => {
    assert.equal(PROVISIONAL_THRESHOLDS.status, 'PROVISIONAL');
    assert.match(PROVISIONAL_QA_DISCLAIMER, /PROVISIONAL/i);
    assert.match(PROVISIONAL_QA_DISCLAIMER, /NOT official ETS/i);
    // Guard against silent threshold tampering on H1..H4 and W1..W4
    assert.deepEqual(PROVISIONAL_THRESHOLDS.hardFailures.H1, {
      rcMaxZl: 42,
      lcMaxZl: 44,
      label: 'zl > (isLC ? 44 : 42)',
    });
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H2.minAdj, 10);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H3.maxLag4, 42);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H3.minMaxRun, 12);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H4.minPct, 15);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H4.maxPct, 35);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H4.p2Min, 4);
    assert.equal(PROVISIONAL_THRESHOLDS.hardFailures.H4.p2Max, 13);
    assert.equal(PROVISIONAL_THRESHOLDS.warnings.W1.minMaxStreak, 4);
  });

  it('classifies all 12 LC control exams lacking -lc suffix accurately via isListeningKeyMap', () => {
    const twelveSpecialLcIds = [
      'toeic-ets-2020-p1',
      'toeic-ets-2020-p2',
      'toeic-ets-2020-p3',
      'toeic-ets-2020-p4',
      'toeic-ets-2020-p5',
      'toeic-ets-2020-p6',
      'toeic-ets-2020-p7',
      'toeic-ets-2020-p8',
      'toeic-ets-2020-p9',
      'toeic-ets-2020-p10',
      'toeic-sinagong-850',
      'toeic-sinagong-950-p1',
    ];
    for (const id of twelveSpecialLcIds) {
      assert.ok(OFFICIAL_EXAM_ANSWER_KEYS[id], `Missing key for ${id}`);
      assert.equal(
        isListeningKeyMap(id, OFFICIAL_EXAM_ANSWER_KEYS[id]),
        true,
        `${id} must be classified as LC`
      );
    }
    assert.equal(
      isListeningKeyMap('toeic-sinagong-950-p2', OFFICIAL_EXAM_ANSWER_KEYS['toeic-sinagong-950-p2']),
      false,
      'toeic-sinagong-950-p2 (Q101-200) must be RC'
    );
    assert.equal(
      isListeningKeyMap('toeic-ets-2020-rc', OFFICIAL_EXAM_ANSWER_KEYS['toeic-ets-2020-rc']),
      false,
      'toeic-ets-2020-rc must be RC'
    );
  });

  it('uses deterministic 32-bit LCG PRNG with seed 20261227 and reproduces exact calibration counts across all 7 datasets', () => {
    const r1 = createLcgRng(CALIBRATION_SEED);
    const r2 = createLcgRng(CALIBRATION_SEED);
    for (let i = 0; i < 10; i++) {
      assert.equal(r1(), r2());
    }

    const report = runCalibrationReport();
    const byName = new Map(report.datasets.map((d) => [d.name, d]));

    const ets = byName.get('ETS Control');
    assert.ok(ets);
    assert.equal(ets.n, 28);
    assert.equal(ets.lcCount, 14);
    assert.equal(ets.rcCount, 14);
    assert.equal(ets.hardFailCount, 1);
    assert.deepEqual(ets.hCounts, { H1: 1, H2: 0, H3: 0, H4: 0 });
    assert.equal(ets.anyWarnCount, 16);

    const pub = byName.get('Publisher Control');
    assert.ok(pub);
    assert.equal(pub.n, 49);
    assert.equal(pub.lcCount, 24);
    assert.equal(pub.rcCount, 25);
    assert.equal(pub.hardFailCount, 7);
    assert.deepEqual(pub.hCounts, { H1: 1, H2: 0, H3: 1, H4: 5 });
    assert.equal(pub.anyWarnCount, 35);

    const wn = byName.get('WordNest Current');
    assert.ok(wn);
    assert.equal(wn.n, 24);
    assert.equal(wn.lcCount, 12);
    assert.equal(wn.rcCount, 12);
    assert.equal(wn.hardFailCount, 24);
    assert.deepEqual(wn.hCounts, { H1: 24, H2: 24, H3: 22, H4: 0 });
    assert.equal(wn.anyWarnCount, 24);

    const mcBalRc = byName.get('MC Balanced-Shuffle RC');
    assert.ok(mcBalRc);
    assert.equal(mcBalRc.n, 5000);
    assert.equal(mcBalRc.hardFailCount, 14);
    assert.equal(mcBalRc.anyWarnCount, 3159);

    const mcBalLc = byName.get('MC Balanced-Shuffle LC');
    assert.ok(mcBalLc);
    assert.equal(mcBalLc.n, 5000);
    assert.equal(mcBalLc.hardFailCount, 14);
    assert.equal(mcBalLc.anyWarnCount, 3398);

    const mcIidRc = byName.get('MC i.i.d. Uniform RC');
    assert.ok(mcIidRc);
    assert.equal(mcIidRc.n, 5000);
    assert.equal(mcIidRc.hardFailCount, 295);
    assert.equal(mcIidRc.anyWarnCount, 4474);

    const mcIidLc = byName.get('MC i.i.d. Uniform LC');
    assert.ok(mcIidLc);
    assert.equal(mcIidLc.n, 5000);
    assert.equal(mcIidLc.hardFailCount, 1121);
    assert.equal(mcIidLc.anyWarnCount, 4857);
  });

  it('computes exact metric edge cases (cyclic ABCD triggers H1/H2/H3, lag-4 excludes LC Part 2)', () => {
    const cyclicRc = Array.from({ length: 100 }, (_, i) => ['A', 'B', 'C', 'D'][i % 4]);
    const m = computeKeyMetrics(cyclicRc, false);
    assert.equal(m.zl, 100);
    assert.equal(m.adj, 0);
    assert.equal(m.l4, 100);
    assert.equal(m.l4Total, 96);
    assert.equal(m.maxRun, 100);
    assert.equal(m.maxStreak, 1);
    const g = evaluateProvisionalGates(m);
    assert.equal(g.H1, true);
    assert.equal(g.H2, true);
    assert.equal(g.H3, true);
    assert.equal(g.H4, false);

    // LC lag-4 must have exact denominator 67 (excluding i in 6..30 or i-4 in 6..30)
    const sampleLc = Array.from({ length: 100 }, (_, i) =>
      i >= 6 && i <= 30 ? ['A', 'B', 'C'][i % 3] : ['A', 'B', 'C', 'D'][i % 4]
    );
    const mLc = computeKeyMetrics(sampleLc, true);
    assert.equal(mLc.l4Total, 67);
  });
});

describe('MR-20 & MR-17 Verifier: Verbatim English evidenceQuote & Audio Audit', () => {
  it('has 0 Vietnamese characters in evidenceQuote across ALL 24 WordNest explanation JSONs (2400 Qs)', () => {
    const quoteReport = verifyEvidenceQuotes(REPO_ROOT);
    assert.equal(quoteReport.examCount, 24);
    assert.equal(quoteReport.totalQuestions, 2400);
    assert.equal(quoteReport.totalEmpty, 0);
    assert.equal(
      quoteReport.totalVietnamese,
      0,
      `Expected 0 Vietnamese evidenceQuote entries, found ${quoteReport.totalVietnamese}`
    );

    // All 12 S3-remediated explanation JSONs must be 100/100 verbatim English (0 empty, 0 Vietnamese, 0 non-verbatim)
    const ownedRemediatedIds = [
      'toeic-ai-450-t1-lc',
      'toeic-ai-450-t1-rc',
      'toeic-ai-600-t1-lc',
      'toeic-ai-600-t1-rc',
      'toeic-ai-600-t2-lc',
      'toeic-ai-600-t2-rc',
      'toeic-ai-600-t3-rc',
      'toeic-ai-600-t4-rc',
      'toeic-ai-750-t1-lc',
      'toeic-ai-750-t2-lc',
      'toeic-ai-750-t3-rc',
      'toeic-ai-850-t1-lc',
    ];
    for (const targetId of ownedRemediatedIds) {
      const ex = quoteReport.perExam.find((e) => e.examId === targetId);
      assert.ok(ex, `Missing ${targetId}`);
      assert.equal(ex.questionCount, 100);
      assert.equal(ex.emptyCount, 0, `${targetId} has empty evidenceQuotes`);
      assert.equal(ex.vietnameseCount, 0, `${targetId} has Vietnamese evidenceQuotes`);
      assert.equal(ex.nonVerbatimCount, 0, `${targetId} has non-verbatim evidenceQuotes`);
    }
  });

  it('preserves Vietnamese explanations (explanationVi, trapNoteVi) intact across all 12 remediated JSONs', () => {
    const remediatedIds = [
      'toeic-ai-600-t2-lc',
      'toeic-ai-600-t2-rc',
      'toeic-ai-450-t1-lc',
      'toeic-ai-450-t1-rc',
      'toeic-ai-600-t1-lc',
      'toeic-ai-600-t1-rc',
      'toeic-ai-600-t3-rc',
      'toeic-ai-600-t4-rc',
      'toeic-ai-750-t1-lc',
      'toeic-ai-750-t2-lc',
      'toeic-ai-750-t3-rc',
      'toeic-ai-850-t1-lc',
    ];
    for (const id of remediatedIds) {
      const data = JSON.parse(
        fs.readFileSync(
          path.join(REPO_ROOT, 'src/server-data/exam-explanations', `${id}.json`),
          'utf8'
        )
      ) as { questions: Record<string, { explanationVi?: string; trapNoteVi?: string; evidenceQuote?: string }> };
      const entries = Object.values(data.questions);
      assert.equal(entries.length, 100, `${id} must have 100 questions`);
      const viExpCount = entries.filter((e) => VIETNAMESE_CHAR_RE.test(e.explanationVi || '')).length;
      const nonEmptyTrapCount = entries.filter((e) => String(e.trapNoteVi || '').trim().length > 5).length;
      const viTrapCount = entries.filter((e) => VIETNAMESE_CHAR_RE.test(e.trapNoteVi || '')).length;
      assert.equal(viExpCount, 100, `${id}: all 100 explanationVi must remain in Vietnamese`);
      assert.equal(nonEmptyTrapCount, 100, `${id}: all 100 trapNoteVi must remain populated`);
      assert.ok(viTrapCount >= 80, `${id}: trapNoteVi must remain in Vietnamese (got ${viTrapCount})`);
      for (const e of entries) {
        assert.equal(
          VIETNAMESE_CHAR_RE.test(e.evidenceQuote || ''),
          false,
          `${id} evidenceQuote must contain zero Vietnamese chars: ${e.evidenceQuote}`
        );
      }
    }
  });

  it('audits all 12 WordNest LC MP3 durations and transcripts honestly against the 2640s cap', () => {
    const audioReport = verifyListeningAudioDurations(REPO_ROOT);
    assert.equal(audioReport.examCount, 12);
    assert.equal(audioReport.maxDurationSec, 2640);
    assert.equal(audioReport.passCount, 4);
    assert.equal(audioReport.failCount, 8);
    // All 12 existing MP3s must exist and stay within 2s ffprobe/transcript sync
    for (const ex of audioReport.exams) {
      assert.equal(ex.mp3Exists, true, `${ex.examId} MP3 must exist`);
      assert.ok(ex.driftSec !== null && ex.driftSec <= 2, `${ex.examId} drift ${ex.driftSec}s > 2s`);
    }
  });
});
