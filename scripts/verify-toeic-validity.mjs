#!/usr/bin/env node
/**
 * WordNest TOEIC Statistical QA Calibration & Content Validity Verifier (MR-17)
 *
 * IMPORTANT METHODOLOGY DISCLAIMER:
 * All thresholds (`H1..H4`, `W1..W4`) implemented in this script are
 * **WordNest internal PROVISIONAL QA guardrails** (pending owner decision `D8`) —
 * they are NOT official ETS psychometric standards or published ETS rules.
 *
 * Reproducible Calibration Specification (Section 5.5A–C):
 * - PRNG: 32-bit LCG `seed = (seed * 1664525 + 1013904223) >>> 0; rand() = seed / 4294967296`,
 *   initialized once with `seed = 20261227`.
 * - Fisher-Yates shuffle from `i = length - 1` down to `1` (`j = Math.floor(rand() * (i + 1))`).
 * - 6 Control Datasets (ETS N=28, Publisher N=49, MC Balanced-Shuffle RC/LC N=5000 each,
 *   MC i.i.d. Uniform RC/LC N=5000 each) + 24 WordNest Current Exams.
 * - Verifies `evidenceQuote` English verbatim compliance (0 Vietnamese chars + source match)
 *   across all 24 WordNest explanation JSONs.
 * - Verifies Listening audio durations (`ffprobe <= 2640s`, `|ffprobe - transcript| <= 2s`,
 *   `Q100.endSec <= 2640s`) across all 12 WordNest LC exams.
 *
 * Usage:
 *   node scripts/verify-toeic-validity.mjs            # Full report (exit 0 in report mode)
 *   node scripts/verify-toeic-validity.mjs --strict   # Exit 1 if WordNest fails any check (hard-fails Free + Gen-2 Gold Standard)
 *   node scripts/verify-toeic-validity.mjs --gold     # Exit 1 if ANY exam (including Gen-1 pending Phase 4) fails Gold Standard
 *   node scripts/verify-toeic-validity.mjs --json     # Machine-readable JSON output
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OFFICIAL_EXAM_ANSWER_KEYS, AI_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import {
  MAX_LISTENING_AUDIO_DURATION_SEC,
  MAX_AUDIO_TRANSCRIPT_DRIFT_SEC,
  validateBuiltToeicAudioDuration,
} from './build-toeic-audio.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..');

export const CALIBRATION_SEED = 20261227;
export const MONTE_CARLO_TRIALS = 5000;

export const PROVISIONAL_QA_DISCLAIMER =
  'PROVISIONAL WordNest internal QA guardrails (pending D8 approval) — NOT official ETS standards.';

export const PROVISIONAL_THRESHOLDS = Object.freeze({
  status: 'PROVISIONAL',
  disclaimer: PROVISIONAL_QA_DISCLAIMER,
  hardFailures: {
    H1: { rcMaxZl: 42, lcMaxZl: 44, label: 'zl > (isLC ? 44 : 42)' },
    H2: { minAdj: 10, label: 'adj < 10' },
    H3: { maxLag4: 42, minMaxRun: 12, label: 'l4 > 42 || maxRun >= 12' },
    H4: {
      minPct: 15,
      maxPct: 35,
      p2Min: 4,
      p2Max: 13,
      label: 'minPct < 15 || maxPct > 35 || (isLC && (p2Min < 4 || p2Max > 13))',
    },
  },
  warnings: {
    W1: { minMaxStreak: 4, label: 'maxStreak >= 4' },
    W2: {
      minPct: 21,
      maxPct: 29,
      p2Min: 6,
      p2Max: 11,
      label: 'minPct < 21 || maxPct > 29 || (isLC && (p2Min < 6 || p2Max > 11))',
    },
    W3: { minAdj: 14, maxAdj: 34, label: 'adj < 14 || adj > 34' },
    W4: {
      rcBorderlineLow: 38,
      rcBorderlineHigh: 42,
      lcBorderlineLow: 40,
      lcBorderlineHigh: 44,
      corpusMeanLow: 24,
      corpusMeanHigh: 32,
      label:
        'per-exam borderline zl (LC 40..44, RC 38..42) + corpus mean zl outside 24%..32%',
    },
  },
});

// Vietnamese diacritic character detector (covers all Vietnamese vowels & đ/Đ)
export const VIETNAMESE_CHAR_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

export function createLcgRng(initialSeed = CALIBRATION_SEED) {
  let seed = initialSeed >>> 0;
  return function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function fisherYatesShuffle(arr, rand) {
  const out = [...arr];
  for (let i = out.length - 1; i >= 1; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Exact Section 5.5A `isLC` classification rule covering all `-lc` exams plus the 12 LC
 * control exams lacking `-lc` (`toeic-ets-2020-p1..p10`, `toeic-sinagong-850`, `toeic-sinagong-950-p1`).
 */
export function isListeningKeyMap(id, keyMap) {
  const qNums = Object.keys(keyMap)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  const minQ = qNums[0];
  const maxQ = qNums[qNums.length - 1];
  return (
    id.includes('-lc') ||
    id.endsWith('lc') ||
    (minQ === 1 &&
      maxQ === 100 &&
      !id.includes('rc') &&
      !qNums.slice(6, 31).some((q) => keyMap[q] === 'D'))
  );
}

export function keyMapToOrderedArray(keyMap) {
  const qNums = Object.keys(keyMap)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  return qNums.map((q) => String(keyMap[q] || '').trim().toUpperCase());
}

/**
 * Computes exact Section 5.5A statistical predictability & balance metrics
 * on a 0-based 100-question answer key array `keys`.
 */
export function computeKeyMetrics(keys, isLC) {
  if (!Array.isArray(keys) || keys.length !== 100) {
    throw new Error(`Expected 100-element key array, got length ${keys?.length}`);
  }

  // 1) zl (t = 4..99, n = 96)
  let zlHits = 0;
  for (let t = 4; t < 100; t++) {
    let pred;
    if (isLC && t >= 6 && t <= 30) {
      const s = new Set([keys[t - 1], keys[t - 2]]);
      if (s.size === 2 && !s.has('D')) {
        pred = ['A', 'B', 'C'].find((l) => !s.has(l));
      } else {
        pred = keys[t - 3];
      }
    } else {
      const s = new Set([keys[t - 1], keys[t - 2], keys[t - 3]]);
      if (s.size === 3) {
        pred = ['A', 'B', 'C', 'D'].find((l) => !s.has(l));
      } else {
        pred = keys[t - 4];
      }
    }
    if (pred === keys[t]) zlHits++;
  }
  const zl = (zlHits / 96) * 100;

  // 2) adj (i = 1..99, n = 99)
  let adjHits = 0;
  for (let i = 1; i < 100; i++) {
    if (keys[i] === keys[i - 1]) adjHits++;
  }
  const adj = (adjHits / 99) * 100;

  // 3) lag-4 (i = 4..99, excluding Part 2 idx 6..30 for both i and i-4 when isLC)
  let l4Hits = 0;
  let l4Total = 0;
  for (let i = 4; i < 100; i++) {
    if (isLC && ((i >= 6 && i <= 30) || (i - 4 >= 6 && i - 4 <= 30))) continue;
    l4Total++;
    if (keys[i] === keys[i - 4]) l4Hits++;
  }
  const l4 = l4Total > 0 ? (l4Hits / l4Total) * 100 : 0;

  // 4) maxRun for p in [2, 3, 4]
  let maxRun = 0;
  for (const p of [2, 3, 4]) {
    let run = p;
    for (let i = p; i < 100; i++) {
      if (keys[i] === keys[i - p]) {
        run++;
        if (run > maxRun) maxRun = run;
      } else {
        run = p;
      }
    }
  }

  // 5) maxStreak (longest consecutive run of identical answers)
  let maxStreak = 1;
  let curStreak = 1;
  for (let i = 1; i < 100; i++) {
    if (keys[i] === keys[i - 1]) {
      curStreak++;
      if (curStreak > maxStreak) maxStreak = curStreak;
    } else {
      curStreak = 1;
    }
  }

  // 6) Option balance: 4-choice subset (100 RC / 75 LC) + Part 2 3-choice subset (25 LC)
  const counts4 = { A: 0, B: 0, C: 0, D: 0 };
  const countsP2 = { A: 0, B: 0, C: 0 };
  let total4 = 0;
  for (let i = 0; i < 100; i++) {
    const ch = keys[i];
    if (isLC && i >= 6 && i <= 30) {
      if (ch in countsP2) countsP2[ch]++;
    } else {
      total4++;
      if (ch in counts4) counts4[ch]++;
    }
  }
  const pcts4 = ['A', 'B', 'C', 'D'].map((l) => (counts4[l] / total4) * 100);
  const minPct = Math.min(...pcts4);
  const maxPct = Math.max(...pcts4);

  const p2Vals = isLC ? ['A', 'B', 'C'].map((l) => countsP2[l]) : null;
  const p2Min = p2Vals ? Math.min(...p2Vals) : null;
  const p2Max = p2Vals ? Math.max(...p2Vals) : null;

  return {
    isLC,
    zl,
    adj,
    l4,
    l4Total,
    maxRun,
    maxStreak,
    minPct,
    maxPct,
    p2Min,
    p2Max,
    counts4,
    countsP2: isLC ? countsP2 : null,
  };
}

/**
 * Evaluates PROVISIONAL WordNest internal QA guardrails (H1..H4, W1..W4)
 * on a single exam's computed metrics.
 */
export function evaluateProvisionalGates(metrics) {
  const { isLC, zl, adj, l4, maxRun, maxStreak, minPct, maxPct, p2Min, p2Max } = metrics;

  const H1 = zl > (isLC ? 44 : 42);
  const H2 = adj < 10;
  const H3 = l4 > 42 || maxRun >= 12;
  const H4 = minPct < 15 || maxPct > 35 || (isLC && (p2Min < 4 || p2Max > 13));

  const W1 = maxStreak >= 4;
  const W2 = minPct < 21 || maxPct > 29 || (isLC && (p2Min < 6 || p2Max > 11));
  const W3 = adj < 14 || adj > 34;
  const W4 = isLC ? zl >= 40 && zl <= 44 : zl >= 38 && zl <= 42;

  const hardFails = [];
  if (H1) hardFails.push('H1');
  if (H2) hardFails.push('H2');
  if (H3) hardFails.push('H3');
  if (H4) hardFails.push('H4');

  const warnings = [];
  if (W1) warnings.push('W1');
  if (W2) warnings.push('W2');
  if (W3) warnings.push('W3');
  if (W4) warnings.push('W4');

  return {
    H1,
    H2,
    H3,
    H4,
    W1,
    W2,
    W3,
    W4,
    hardFails,
    warnings,
    anyHardFail: hardFails.length > 0,
    anyWarn: warnings.length > 0,
  };
}

function summarizeDataset(name, records) {
  const n = records.length;
  let lcCount = 0;
  let rcCount = 0;
  let anyHardFail = 0;
  let anyWarn = 0;
  const hCounts = { H1: 0, H2: 0, H3: 0, H4: 0 };
  const wCounts = { W1: 0, W2: 0, W3: 0, W4: 0 };
  let sumZl = 0;
  let sumAdj = 0;
  let sumL4 = 0;
  let maxZl = -Infinity;
  let minAdj = Infinity;
  let maxL4 = -Infinity;
  let maxRunObs = 0;
  let maxStreakObs = 0;

  for (const r of records) {
    if (r.metrics.isLC) lcCount++;
    else rcCount++;
    if (r.gates.anyHardFail) anyHardFail++;
    if (r.gates.anyWarn) anyWarn++;
    if (r.gates.H1) hCounts.H1++;
    if (r.gates.H2) hCounts.H2++;
    if (r.gates.H3) hCounts.H3++;
    if (r.gates.H4) hCounts.H4++;
    if (r.gates.W1) wCounts.W1++;
    if (r.gates.W2) wCounts.W2++;
    if (r.gates.W3) wCounts.W3++;
    if (r.gates.W4) wCounts.W4++;
    sumZl += r.metrics.zl;
    sumAdj += r.metrics.adj;
    sumL4 += r.metrics.l4;
    if (r.metrics.zl > maxZl) maxZl = r.metrics.zl;
    if (r.metrics.adj < minAdj) minAdj = r.metrics.adj;
    if (r.metrics.l4 > maxL4) maxL4 = r.metrics.l4;
    if (r.metrics.maxRun > maxRunObs) maxRunObs = r.metrics.maxRun;
    if (r.metrics.maxStreak > maxStreakObs) maxStreakObs = r.metrics.maxStreak;
  }

  const meanZl = n > 0 ? sumZl / n : 0;
  const corpusMeanZlWarning = meanZl < 24 || meanZl > 32;

  return {
    name,
    n,
    lcCount,
    rcCount,
    hardFailCount: anyHardFail,
    hardFailRatePct: n > 0 ? (anyHardFail / n) * 100 : 0,
    anyWarnCount: anyWarn,
    anyWarnRatePct: n > 0 ? (anyWarn / n) * 100 : 0,
    hCounts,
    wCounts,
    meanZl,
    corpusMeanZlWarning,
    meanAdj: n > 0 ? sumAdj / n : 0,
    meanL4: n > 0 ? sumL4 / n : 0,
    maxZl,
    minAdj,
    maxL4,
    maxRunObs,
    maxStreakObs,
  };
}

export function generateMonteCarloDatasets(
  trials = MONTE_CARLO_TRIALS,
  initialSeed = CALIBRATION_SEED
) {
  const rand = createLcgRng(initialSeed);
  const ABCD = ['A', 'B', 'C', 'D'];
  const ABC = ['A', 'B', 'C'];

  // 1) MC Balanced-Shuffle RC (5000)
  const baseBalancedRc = [
    ...Array(25).fill('A'),
    ...Array(25).fill('B'),
    ...Array(25).fill('C'),
    ...Array(25).fill('D'),
  ];
  const mcBalancedRc = [];
  for (let k = 0; k < trials; k++) {
    const keys = fisherYatesShuffle(baseBalancedRc, rand);
    const metrics = computeKeyMetrics(keys, false);
    mcBalancedRc.push({ id: `mc-bal-rc-${k + 1}`, metrics, gates: evaluateProvisionalGates(metrics) });
  }

  // 2) MC Balanced-Shuffle LC (5000)
  const baseP4 = [
    ...Array(19).fill('A'),
    ...Array(19).fill('B'),
    ...Array(19).fill('C'),
    ...Array(18).fill('D'),
  ];
  const baseP2 = [...Array(9).fill('A'), ...Array(8).fill('B'), ...Array(8).fill('C')];
  const mcBalancedLc = [];
  for (let k = 0; k < trials; k++) {
    const p4 = fisherYatesShuffle(baseP4, rand);
    const p2 = fisherYatesShuffle(baseP2, rand);
    const keys = [...p4.slice(0, 6), ...p2, ...p4.slice(6)];
    const metrics = computeKeyMetrics(keys, true);
    mcBalancedLc.push({ id: `mc-bal-lc-${k + 1}`, metrics, gates: evaluateProvisionalGates(metrics) });
  }

  // 3) MC i.i.d. Uniform RC (5000)
  const mcIidRc = [];
  for (let k = 0; k < trials; k++) {
    const keys = new Array(100);
    for (let i = 0; i < 100; i++) {
      keys[i] = ABCD[Math.floor(rand() * 4)];
    }
    const metrics = computeKeyMetrics(keys, false);
    mcIidRc.push({ id: `mc-iid-rc-${k + 1}`, metrics, gates: evaluateProvisionalGates(metrics) });
  }

  // 4) MC i.i.d. Uniform LC (5000)
  const mcIidLc = [];
  for (let k = 0; k < trials; k++) {
    const keys = new Array(100);
    for (let i = 0; i < 100; i++) {
      if (i >= 6 && i <= 30) {
        keys[i] = ABC[Math.floor(rand() * 3)];
      } else {
        keys[i] = ABCD[Math.floor(rand() * 4)];
      }
    }
    const metrics = computeKeyMetrics(keys, true);
    mcIidLc.push({ id: `mc-iid-lc-${k + 1}`, metrics, gates: evaluateProvisionalGates(metrics) });
  }

  return { mcBalancedRc, mcBalancedLc, mcIidRc, mcIidLc };
}

export function runCalibrationReport(options = {}) {
  const trials = options.trials ?? MONTE_CARLO_TRIALS;
  const seed = options.seed ?? CALIBRATION_SEED;

  const publisherRecords = [];
  const etsRecords = [];
  for (const [id, keyMap] of Object.entries(OFFICIAL_EXAM_ANSWER_KEYS)) {
    if (id.startsWith('toeic-ai-')) continue;
    const keys = keyMapToOrderedArray(keyMap);
    if (keys.length !== 100) continue;
    const isLC = isListeningKeyMap(id, keyMap);
    const metrics = computeKeyMetrics(keys, isLC);
    const gates = evaluateProvisionalGates(metrics);
    const rec = { id, metrics, gates };
    publisherRecords.push(rec);
    if (id.includes('ets')) {
      etsRecords.push(rec);
    }
  }

  const wordNestRecords = [];
  for (const [id, keyMap] of Object.entries(AI_EXAM_ANSWER_KEYS)) {
    const keys = keyMapToOrderedArray(keyMap);
    if (keys.length !== 100) continue;
    const isLC = isListeningKeyMap(id, keyMap);
    const metrics = computeKeyMetrics(keys, isLC);
    const gates = evaluateProvisionalGates(metrics);
    wordNestRecords.push({ id, metrics, gates });
  }

  const { mcBalancedRc, mcBalancedLc, mcIidRc, mcIidLc } = generateMonteCarloDatasets(trials, seed);

  const datasets = [
    summarizeDataset('ETS Control', etsRecords),
    summarizeDataset('Publisher Control', publisherRecords),
    summarizeDataset('MC Balanced-Shuffle RC', mcBalancedRc),
    summarizeDataset('MC Balanced-Shuffle LC', mcBalancedLc),
    summarizeDataset('MC i.i.d. Uniform RC', mcIidRc),
    summarizeDataset('MC i.i.d. Uniform LC', mcIidLc),
    summarizeDataset('WordNest Current', wordNestRecords),
  ];

  return {
    disclaimer: PROVISIONAL_QA_DISCLAIMER,
    seed,
    trials,
    thresholds: PROVISIONAL_THRESHOLDS,
    datasets,
    wordNestExams: wordNestRecords,
    etsControlExams: etsRecords,
    publisherControlExams: publisherRecords,
  };
}

/**
 * Normalizes LaTeX / transcript / evidenceQuote text for verbatim source matching.
 */
export function normalizeSourceTextForQuoteMatch(raw) {
  let s = String(raw || '');
  // Convert LaTeX blanks & formatting commands to plain rendered equivalents
  s = s.replace(/\\blank\[\d+\]/g, '___');
  s = s.replace(/\\(?:textbf|textit|emph|underline|texttt)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\(?:textbf|textit|emph|underline|texttt)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\([$&%#_])/g, '$1');
  s = s.replace(/\\(?:item\[\d+\.\]|\\\[[^\]]*\]|\\|hline|toprule|midrule|bottomrule|quad|qquad|hfill|smallskip|medskip|bigskip)/g, ' ');
  s = s.replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?(?:\{[^}]*\})?/g, ' ');
  s = s.replace(/\\multicolumn\{\d+\}\{[^}]*\}\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\badge\{[^}]*\}|\\title\{[^}]*\}|\\subtitle\{[^}]*\}|\\section\*?\{[^}]*\}/g, ' ');
  s = s.replace(/_{2,}/g, '___');
  s = s.replace(/[’‘`]/g, "'");
  s = s.replace(/[“”]/g, '"');
  s = s.replace(/[–—]/g, '-');
  s = s.replace(/--+/g, '-');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export function normalizeLooseForQuoteMatch(raw) {
  return normalizeSourceTextForQuoteMatch(raw)
    .toLowerCase()
    .replace(/[^a-z0-9'_$%\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Verifies every `evidenceQuote` in all 24 WordNest explanation JSONs:
 * 1. Non-empty
 * 2. Zero Vietnamese diacritic characters
 * 3. Verbatim English match against the corresponding `.tex` or transcript `.json` source
 */
function resolveExamAssetFile(repoRoot, subDir, fileName) {
  const serverPath = path.join(repoRoot, 'src', 'server-data', 'exam-assets', subDir, fileName);
  if (fs.existsSync(serverPath)) return serverPath;
  return path.join(repoRoot, 'public', subDir, fileName);
}

function listExamAssetFiles(repoRoot, subDir, filterFn) {
  const names = new Set();
  for (const base of [
    path.join(repoRoot, 'src', 'server-data', 'exam-assets', subDir),
    path.join(repoRoot, 'public', subDir),
  ]) {
    if (!fs.existsSync(base)) continue;
    for (const f of fs.readdirSync(base)) {
      if (filterFn(f)) names.add(f);
    }
  }
  return Array.from(names).sort();
}

export function verifyEvidenceQuotes(repoRoot = REPO_ROOT) {
  const explDir = path.join(repoRoot, 'src/server-data/exam-explanations');

  const files = fs
    .readdirSync(explDir)
    .filter((f) => f.startsWith('toeic-ai-') && f.endsWith('.json'))
    .sort();

  const perExam = [];
  let totalQuestions = 0;
  let totalEmpty = 0;
  let totalVietnamese = 0;
  let totalNonVerbatim = 0;

  for (const file of files) {
    const examId = file.replace(/\.json$/, '');
    const data = JSON.parse(fs.readFileSync(path.join(explDir, file), 'utf8'));
    const questions = data.questions || {};

    const texPath = resolveExamAssetFile(repoRoot, 'exams-latex', `${examId}.tex`);
    const trPath = resolveExamAssetFile(repoRoot, 'exams-transcripts', `${examId}.json`);
    const texRaw = fs.existsSync(texPath) ? fs.readFileSync(texPath, 'utf8') : '';
    let trRaw = '';
    if (fs.existsSync(trPath)) {
      const trJson = JSON.parse(fs.readFileSync(trPath, 'utf8'));
      trRaw = (trJson.segments || []).map((s) => s.text || '').join('\n');
    }

    const combinedStrict = normalizeSourceTextForQuoteMatch(`${texRaw}\n${trRaw}`).toLowerCase();
    const combinedLoose = normalizeLooseForQuoteMatch(`${texRaw}\n${trRaw}`);

    const emptyQs = [];
    const viQs = [];
    const nonVerbatimQs = [];

    const qNums = Object.keys(questions)
      .map(Number)
      .sort((a, b) => a - b);

    for (const qNum of qNums) {
      totalQuestions++;
      const entry = questions[String(qNum)] || {};
      const quote = String(entry.evidenceQuote || '').trim();
      if (!quote) {
        totalEmpty++;
        emptyQs.push(qNum);
        continue;
      }
      // Strip standard English loanwords with French acute accents (e.g. café, résumé, entrée)
      // before checking for stray Vietnamese diacritic characters in English evidenceQuotes.
      // Note: Do not use trailing `\b` because JS `\b` is ASCII-only and fails after `é`.
      const quoteWithoutLoanwords = quote.replace(
        /(?<![\p{L}\p{N}_])(?:cafés?|résumés?|entrées?|fiancés?|attachés?|clichés?|exposés?)(?![\p{L}\p{N}_])/giu,
        ''
      );
      if (VIETNAMESE_CHAR_RE.test(quoteWithoutLoanwords)) {
        totalVietnamese++;
        viQs.push({ qNum, quote });
      }

      // Split on ellipsis ("..." or "…"), pipe (" | "), or em-dash separator (" — ") when combining two verbatim clauses
      const parts = quote
        .split(/\s*(?:\.{3}|…|\||—)\s*/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 6);

      const candidates = parts.length > 0 ? parts : [quote];
      const allMatched = candidates.every((seg) => {
        const strictSeg = normalizeSourceTextForQuoteMatch(seg).toLowerCase();
        if (strictSeg.length >= 4 && combinedStrict.includes(strictSeg)) return true;
        const looseSeg = normalizeLooseForQuoteMatch(seg);
        return looseSeg.length >= 4 && combinedLoose.includes(looseSeg);
      });

      if (!allMatched) {
        totalNonVerbatim++;
        nonVerbatimQs.push({ qNum, quote });
      }
    }

    perExam.push({
      examId,
      questionCount: qNums.length,
      emptyCount: emptyQs.length,
      vietnameseCount: viQs.length,
      nonVerbatimCount: nonVerbatimQs.length,
      emptyQs,
      viQs,
      nonVerbatimQs,
    });
  }

  return {
    examCount: files.length,
    totalQuestions,
    totalEmpty,
    totalVietnamese,
    totalNonVerbatim,
    ok: totalEmpty === 0 && totalVietnamese === 0 && totalNonVerbatim === 0,
    perExam,
  };
}

function findFfprobe() {
  for (const bin of [
    process.env.FFPROBE_PATH,
    path.join(os.homedir(), '.local/bin/ffprobe'),
    '/usr/bin/ffprobe',
    '/usr/local/bin/ffprobe',
  ].filter(Boolean)) {
    if (fs.existsSync(bin)) return bin;
  }
  return 'ffprobe';
}

function probeMp3DurationSec(ffprobeBin, mp3Path) {
  try {
    const out = execFileSync(
      ffprobeBin,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        mp3Path,
      ],
      { encoding: 'utf8' }
    ).trim();
    const n = Number(out);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/**
 * Verifies audio duration & transcript sync across all 12 WordNest Listening exams
 * against MR-18 guardrails (`<= 2640s`, drift `<= 2s`, `Q100.endSec <= 2640s`).
 */
export function verifyListeningAudioDurations(repoRoot = REPO_ROOT) {
  const ffprobeBin = findFfprobe();

  const files = listExamAssetFiles(
    repoRoot,
    'exams-transcripts',
    (f) => f.startsWith('toeic-ai-') && f.endsWith('-lc.json')
  );

  const exams = [];
  let passCount = 0;
  let failCount = 0;

  for (const file of files) {
    const examId = file.replace(/\.json$/, '');
    const trPath = resolveExamAssetFile(repoRoot, 'exams-transcripts', file);
    const transcript = JSON.parse(fs.readFileSync(trPath, 'utf8'));
    const mp3Path = resolveExamAssetFile(repoRoot, 'exam-audio', `${examId}.mp3`);
    const mp3Exists = fs.existsSync(mp3Path);
    const ffprobeDurationSec = mp3Exists ? probeMp3DurationSec(ffprobeBin, mp3Path) : null;

    const validation = validateBuiltToeicAudioDuration({
      examId,
      ffprobeDurationSec: ffprobeDurationSec ?? transcript.totalDurationSec,
      transcript,
      maxDurationSec: MAX_LISTENING_AUDIO_DURATION_SEC,
      maxDriftSec: MAX_AUDIO_TRANSCRIPT_DRIFT_SEC,
    });

    const strictMode = process.argv.includes('--strict');
    if (mp3Exists && ffprobeDurationSec === null && strictMode) {
      validation.ok = false;
      validation.errors.unshift(
        `[MR-18 / QA-01] ${examId}: ffprobe unavailable or failed to probe ${mp3Path} in --strict mode (refusing silent drift=0 fallback).`
      );
    }

    if (!mp3Exists) {
      validation.ok = false;
      validation.errors.unshift(`[MR-18] ${examId}: missing MP3 file at ${mp3Path}`);
    }

    if (validation.ok) passCount++;
    else failCount++;

    exams.push({
      examId,
      mp3Exists,
      ffprobeDurationSec,
      transcriptTotalDurationSec: transcript.totalDurationSec,
      driftSec:
        ffprobeDurationSec !== null && Number.isFinite(transcript.totalDurationSec)
          ? Math.abs(ffprobeDurationSec - transcript.totalDurationSec)
          : null,
      q100EndSec: validation.q100EndSec,
      ok: validation.ok,
      errors: validation.errors,
    });
  }

  return {
    maxDurationSec: MAX_LISTENING_AUDIO_DURATION_SEC,
    maxDriftSec: MAX_AUDIO_TRANSCRIPT_DRIFT_SEC,
    examCount: exams.length,
    passCount,
    failCount,
    ok: failCount === 0,
    exams,
  };
}

// All 28 WordNest exams (10 Gen-1 upgraded in Phases 3–4 + 18 Gen-2) are now ENFORCED 100% in --strict.
export const GEN1_PENDING_PHASE4_EXAMS = Object.freeze(new Set([]));

export const BANNED_DISTRACTOR_PATTERNS = Object.freeze([
  'sai từ loại, cấu trúc hoặc không hợp nghĩa ngữ cảnh',
  'sai hành động/chi tiết trong tranh',
  'lệch trọng tâm câu hỏi hoặc dính bẫy lặp từ',
  'không khớp thông tin trong bài nghe',
  'sai lệch dữ kiện hoặc không được văn bản nêu ra',
]);

export const MECHANICAL_TAIL_PATTERN = 'là khớp chính xác nhất với dẫn chứng trong bài';

export const ENGLISH_PASTED_TRANSLATION_RE =
  /^(?:4 phương án nghe được:|Câu hoàn chỉnh \([A-D]\):|Chỗ trống \[\d+\] chọn|Câu hỏi gốc: "|Câu hỏi: "[A-Z])/;

/**
 * Verifies WordNest 10 Golden Standards on explanation JSONs:
 * 1. Zero banned industrial distractor templates
 * 2. Zero mechanical explanation tail ("là khớp chính xác nhất với dẫn chứng trong bài")
 * 3. Zero English-pasted `translationVi` (must be Vietnamese)
 * 4. 100% answer key alignment against `AI_EXAM_ANSWER_KEYS`
 *
 * Enforced (hard-fail in `--strict`): Free exams (`450-t1-lc/rc`), all 18 Gen-2 exams, and any new exams.
 * Pending Phase 4 (`GEN1_PENDING_PHASE4_EXAMS`): reported as warnings in `--strict`, hard-fail with `--gold`.
 */
export function verifyExplanationGoldStandard(repoRoot = REPO_ROOT) {
  const explDir = path.join(repoRoot, 'src/server-data/exam-explanations');
  const files = fs
    .readdirSync(explDir)
    .filter((f) => f.startsWith('toeic-ai-') && f.endsWith('.json'))
    .sort();

  const perExam = [];
  let enforcedExamCount = 0;
  let enforcedFailCount = 0;
  let pendingExamCount = 0;
  let pendingFailCount = 0;

  for (const file of files) {
    const examId = file.replace(/\.json$/, '');
    const isPending = GEN1_PENDING_PHASE4_EXAMS.has(examId);
    const data = JSON.parse(fs.readFileSync(path.join(explDir, file), 'utf8'));
    const questions = data.questions || {};
    const keys = AI_EXAM_ANSWER_KEYS[examId] || {};

    const bannedQs = [];
    const tailQs = [];
    const engTransQs = [];
    const keyMismatchQs = [];

    const qNums = Object.keys(questions)
      .map(Number)
      .sort((a, b) => a - b);

    for (const qNum of qNums) {
      const entry = questions[String(qNum)] || {};
      const distractor = String(entry.distractorAnalysisVi || '');
      const expl = String(entry.explanationVi || '');
      const trans = String(entry.translationVi || '').trim();

      if (BANNED_DISTRACTOR_PATTERNS.some((pat) => distractor.includes(pat))) {
        bannedQs.push(qNum);
      }
      if (expl.includes(MECHANICAL_TAIL_PATTERN)) {
        tailQs.push(qNum);
      }
      if (!trans || ENGLISH_PASTED_TRANSLATION_RE.test(trans) || !VIETNAMESE_CHAR_RE.test(trans)) {
        engTransQs.push(qNum);
      }
      const expectedKey = keys[qNum];
      if (expectedKey && entry.answer !== expectedKey) {
        keyMismatchQs.push({ qNum, expected: expectedKey, got: entry.answer });
      }
    }

    const totalIssues =
      bannedQs.length + tailQs.length + engTransQs.length + keyMismatchQs.length;
    const examOk = totalIssues === 0;

    if (isPending) {
      pendingExamCount++;
      if (!examOk) pendingFailCount++;
    } else {
      enforcedExamCount++;
      if (!examOk) enforcedFailCount++;
    }

    perExam.push({
      examId,
      tier: isPending ? 'PENDING_PHASE4' : 'ENFORCED',
      questionCount: qNums.length,
      bannedCount: bannedQs.length,
      tailCount: tailQs.length,
      engTransCount: engTransQs.length,
      keyMismatchCount: keyMismatchQs.length,
      ok: examOk,
      bannedQs: bannedQs.slice(0, 5),
      tailQs: tailQs.slice(0, 5),
      engTransQs: engTransQs.slice(0, 5),
      keyMismatchQs: keyMismatchQs.slice(0, 5),
    });
  }

  return {
    examCount: files.length,
    enforcedExamCount,
    enforcedFailCount,
    pendingExamCount,
    pendingFailCount,
    ok: enforcedFailCount === 0,
    strictGoldOk: enforcedFailCount === 0 && pendingFailCount === 0,
    perExam,
  };
}

function fmtPct(v) {
  return `${v.toFixed(2)}%`;
}

function printReport(calibration, quotes, audio, gold, strictMode, goldMode) {
  console.log('================================================================================');
  console.log('WordNest TOEIC Statistical QA Calibration & Content Validity Report (MR-17)');
  console.log(`Mode: ${strictMode ? 'STRICT GATE' : 'REPORT / CALIBRATION (pass --strict to exit non-zero)'}`);
  console.log(`Disclaimer: ${calibration.disclaimer}`);
  console.log(`PRNG: 32-bit LCG (1664525, 1013904223) | Seed: ${calibration.seed} | MC N=${calibration.trials}`);
  console.log('================================================================================\n');

  console.log('--- 1. PROVISIONAL THRESHOLD DEFINITIONS (WordNest Internal QA Guardrails — NOT ETS Standards) ---');
  console.log('  HARD FAILURES (PROVISIONAL, pending D8):');
  console.log(`    H1: ${calibration.thresholds.hardFailures.H1.label}`);
  console.log(`    H2: ${calibration.thresholds.hardFailures.H2.label}`);
  console.log(`    H3: ${calibration.thresholds.hardFailures.H3.label}`);
  console.log(`    H4: ${calibration.thresholds.hardFailures.H4.label}`);
  console.log('  WARNINGS (PROVISIONAL, pending D8):');
  console.log(`    W1: ${calibration.thresholds.warnings.W1.label}`);
  console.log(`    W2: ${calibration.thresholds.warnings.W2.label}`);
  console.log(`    W3: ${calibration.thresholds.warnings.W3.label}`);
  console.log(`    W4: ${calibration.thresholds.warnings.W4.label}\n`);

  console.log('--- 2. CALIBRATION TABLE ACROSS 6 CONTROL DATASETS + 24 WORDNEST EXAMS ---');
  console.log(
    [
      'Dataset'.padEnd(25),
      'N (LC/RC)'.padEnd(13),
      'HardFail'.padEnd(18),
      'H1/H2/H3/H4'.padEnd(18),
      'AnyWarn'.padEnd(18),
      'W1/W2/W3/W4'.padEnd(22),
      'MeanZL'.padEnd(9),
    ].join(' | ')
  );
  console.log('-'.repeat(138));

  for (const ds of calibration.datasets) {
    const nStr = `${ds.n} (${ds.lcCount}/${ds.rcCount})`;
    const hfStr = `${ds.hardFailCount}/${ds.n} (${fmtPct(ds.hardFailRatePct)})`;
    const hBreak = `${ds.hCounts.H1}/${ds.hCounts.H2}/${ds.hCounts.H3}/${ds.hCounts.H4}`;
    const wStr = `${ds.anyWarnCount}/${ds.n} (${fmtPct(ds.anyWarnRatePct)})`;
    const wBreak = `${ds.wCounts.W1}/${ds.wCounts.W2}/${ds.wCounts.W3}/${ds.wCounts.W4}`;
    const zlStr = `${ds.meanZl.toFixed(2)}%${ds.corpusMeanZlWarning ? '*' : ''}`;
    console.log(
      [
        ds.name.padEnd(25),
        nStr.padEnd(13),
        hfStr.padEnd(18),
        hBreak.padEnd(18),
        wStr.padEnd(18),
        wBreak.padEnd(22),
        zlStr.padEnd(9),
      ].join(' | ')
    );
  }
  console.log('* Corpus mean zl outside 24%–32% provisional guardrail.\n');

  console.log('--- 3. WORDNEST 24-EXAM PER-EXAM KEY DIAGNOSTICS ---');
  for (const rec of calibration.wordNestExams) {
    const m = rec.metrics;
    const g = rec.gates;
    const tag = g.anyHardFail ? `FAIL[${g.hardFails.join(',')}]` : 'PASS';
    const warnTag = g.anyWarn ? `WARN[${g.warnings.join(',')}]` : 'ok';
    console.log(
      `  ${rec.id.padEnd(21)} ${m.isLC ? 'LC' : 'RC'} | zl=${m.zl.toFixed(1).padStart(5)}% adj=${m.adj
        .toFixed(1)
        .padStart(4)}% l4=${m.l4.toFixed(1).padStart(5)}% run=${String(m.maxRun).padStart(
        2
      )} strk=${m.maxStreak} min/max=${m.minPct.toFixed(0)}/${m.maxPct.toFixed(0)}%${
        m.isLC ? ` p2=${m.p2Min}/${m.p2Max}` : '        '
      } | ${tag.padEnd(18)} ${warnTag}`
    );
  }

  console.log('\n--- 4. EVIDENCE QUOTE VERBATIM ENGLISH CHECK (24 WordNest Explanation JSONs) ---');
  console.log(
    `  Exams checked: ${quotes.examCount} | Questions: ${quotes.totalQuestions} | Empty: ${quotes.totalEmpty} | Vietnamese chars: ${quotes.totalVietnamese} | Non-verbatim: ${quotes.totalNonVerbatim} | Status: ${
      quotes.ok ? 'PASS' : 'FAIL'
    }`
  );
  for (const ex of quotes.perExam) {
    if (ex.emptyCount > 0 || ex.vietnameseCount > 0 || ex.nonVerbatimCount > 0) {
      console.log(
        `  [ISSUE] ${ex.examId}: empty=${ex.emptyCount}, viChars=${ex.vietnameseCount}, nonVerbatim=${ex.nonVerbatimCount}`
      );
      for (const item of ex.viQs.slice(0, 5)) {
        console.log(`     VI Q${item.qNum}: ${JSON.stringify(item.quote)}`);
      }
      for (const item of ex.nonVerbatimQs.slice(0, 5)) {
        console.log(`     NV Q${item.qNum}: ${JSON.stringify(item.quote)}`);
      }
    }
  }

  console.log('\n--- 5. LISTENING AUDIO DURATION & SYNC CHECK (12 WordNest LC Exams, Cap <= 2640s / 44:00) ---');
  console.log(
    `  Pass: ${audio.passCount}/${audio.examCount} | Fail: ${audio.failCount}/${audio.examCount} (${
      audio.failCount === 0
        ? 'all LC exams within 44:00 cap'
        : 'Wave 2B audio rebuild pending for oversized exams'
    })`
  );
  for (const ex of audio.exams) {
    const probeStr = ex.ffprobeDurationSec !== null ? `${ex.ffprobeDurationSec.toFixed(1)}s` : 'N/A';
    const driftStr = ex.driftSec !== null ? `${ex.driftSec.toFixed(2)}s` : 'N/A';
    console.log(
      `  ${ex.examId.padEnd(21)} | ffprobe=${probeStr.padStart(7)} | tr=${String(
        ex.transcriptTotalDurationSec
      ).padStart(4)}s | drift=${driftStr.padStart(5)} | Q100.end=${String(
        ex.q100EndSec ?? 'N/A'
      ).padStart(4)}s | ${ex.ok ? 'PASS' : 'OVER_CAP'}`
    );
  }

  console.log('\n--- 6. EXPLANATION GOLD STANDARD GATE (Free 450-t1 + 18 Gen-2 Enforced; 8 Gen-1 Pending Phase 4) ---');
  console.log(
    `  Enforced Pass: ${gold.enforcedExamCount - gold.enforcedFailCount}/${gold.enforcedExamCount} | Pending Phase 4: ${gold.pendingFailCount}/${gold.pendingExamCount} | Gate: ${
      goldMode
        ? gold.strictGoldOk
          ? 'PASS (--gold)'
          : 'FAIL (--gold)'
        : gold.ok
          ? 'PASS (Enforced 100%)'
          : 'FAIL (Enforced)'
    }`
  );
  for (const ex of gold.perExam) {
    if (!ex.ok) {
      const tag = ex.tier === 'ENFORCED' ? '[FAIL-ENFORCED]' : '[WARN-PHASE4]  ';
      console.log(
        `  ${tag} ${ex.examId.padEnd(21)} | banned=${String(ex.bannedCount).padStart(3)} | tail=${String(
          ex.tailCount
        ).padStart(3)} | engTrans=${String(ex.engTransCount).padStart(3)} | keyMis=${ex.keyMismatchCount}`
      );
    }
  }
}

const isDirectRun =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const args = new Set(process.argv.slice(2));
  const strictMode = args.has('--strict');
  const goldMode = args.has('--gold');
  const jsonMode = args.has('--json');

  const calibration = runCalibrationReport();
  const quotes = verifyEvidenceQuotes();
  const audio = verifyListeningAudioDurations();
  const gold = verifyExplanationGoldStandard();

  if (jsonMode) {
    console.log(JSON.stringify({ calibration, quotes, audio, gold }, null, 2));
  } else {
    printReport(calibration, quotes, audio, gold, strictMode, goldMode);
  }

  if (strictMode || goldMode) {
    const wnSummary = calibration.datasets.find((d) => d.name === 'WordNest Current');
    const goldPass = goldMode ? gold.strictGoldOk : gold.ok;
    const allPass =
      (wnSummary?.hardFailCount ?? 1) === 0 && quotes.ok && audio.ok && goldPass;
    if (!allPass) {
      process.exit(1);
    }
  }
}
