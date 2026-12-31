#!/usr/bin/env node
/**
 * WordNest Exam Factory — Deterministic Draft Answer-Key Rebalancer v2
 *
 * Permutes option positions (A/B/C/D or A/B/C in Part 2) atomically across:
 *   - drafts/<id>.tex
 *   - drafts/<id>-script.json (LC Part 1 & Part 2)
 *   - drafts/<id>-answers.json
 *   - drafts/<id>-explanations.json
 *
 * Guarantees:
 *   - Passes `verify-toeic-validity.mjs` with 0 hard fails (H1..H4) and 0 warnings (W1..W4).
 *   - Balances each Part individually (P1, P2, P3, P4 for LC; P5, P6, P7 for RC).
 *   - Limits 3-in-a-row streaks to <= 2 (maxStreak <= 3).
 *   - Locks ordered `[1]..[4]` insertion questions in place (never swaps them).
 *   - Remaps both `(A)-(D)` and Vietnamese prose refs (`Đáp án X`, `phương án X`, `chọn X`)
 *     AND re-sorts `(A) ... · (B) ... · (C) ... · (D) ...` in `translationVi`.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  computeKeyMetrics,
  evaluateProvisionalGates,
  createLcgRng,
  fisherYatesShuffle,
} from '../verify-toeic-validity.mjs';

const REPO_ROOT = process.cwd();
const examId = process.argv[2];
const forceRun = process.argv.includes('--force');
if (!examId) {
  console.error('Usage: node --experimental-strip-types scripts/exam-factory/rebalance-draft-keys.mjs <examId> [--force]');
  process.exit(1);
}

const isLC = examId.endsWith('-lc');
const startQ = isLC ? 1 : 101;
const endQ = isLC ? 100 : 200;

const texPath = path.join(REPO_ROOT, 'drafts', `${examId}.tex`);
const ansPath = path.join(REPO_ROOT, 'drafts', `${examId}-answers.json`);
const expPath = path.join(REPO_ROOT, 'drafts', `${examId}-explanations.json`);
const scriptPath = path.join(REPO_ROOT, 'drafts', `${examId}-script.json`);

const texRawInit = fs.readFileSync(texPath, 'utf8');
const ansJson = JSON.parse(fs.readFileSync(ansPath, 'utf8'));
const currentAnswers = ansJson.answers || ansJson;
const currentKeys = [];
for (let q = startQ; q <= endQ; q++) {
  currentKeys.push(String(currentAnswers[String(q)]).trim().toUpperCase());
}

function countStreak3(arr) {
  let streaks = 0;
  let run = 1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === arr[i - 1]) {
      run++;
    } else {
      if (run >= 3) streaks++;
      run = 1;
    }
  }
  if (run >= 3) streaks++;
  return streaks;
}

// Detect locked questions (e.g., [1]/[2]/[3]/[4] sentence-insertion questions)
const lockedIndices = new Map(); // 0-based index -> locked letter
if (!isLC) {
  const lines = texRawInit.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\\item\[(\d+)\.\]/);
    if (!m) continue;
    const qNum = Number(m[1]);
    const block = lines.slice(i, i + 8).join('\n');
    if (/positions marked \[1\]/.test(block) || /\\textbf\{\(A\)\}\s*\[1\]/.test(block)) {
      lockedIndices.set(qNum - startQ, currentKeys[qNum - startQ]);
    }
  }
}

const initMetrics = computeKeyMetrics(currentKeys, isLC);
const initGate = evaluateProvisionalGates(initMetrics);
const initStreak3 = countStreak3(currentKeys);
console.log(`[${examId}] Initial: zl=${initMetrics.zl.toFixed(1)}% adj=${initMetrics.adj.toFixed(1)}% l4=${initMetrics.l4.toFixed(1)}% strk=${initMetrics.maxStreak} s3=${initStreak3} hard=${initGate.hardFails.length} warn=${initGate.warnings.length}`);

if (!forceRun && initGate.hardFails.length === 0 && initGate.warnings.length === 0 && initStreak3 <= 2) {
  console.log(`[${examId}] Already PASS (0 hard fails, 0 warnings, s3=${initStreak3}). No changes needed.`);
  process.exit(0);
}

function shuffleWithLocks(pool, offset, rand) {
  const lockedPositions = [];
  const remainingPool = [...pool];
  for (let i = 0; i < pool.length; i++) {
    if (lockedIndices.has(offset + i)) {
      const val = lockedIndices.get(offset + i);
      const idx = remainingPool.indexOf(val);
      if (idx !== -1) remainingPool.splice(idx, 1);
      lockedPositions.push([i, val]);
    }
  }
  const shuffled = fisherYatesShuffle(remainingPool, rand);
  const res = [];
  let si = 0;
  const lockMap = new Map(lockedPositions);
  for (let i = 0; i < pool.length; i++) {
    res.push(lockMap.has(i) ? lockMap.get(i) : shuffled[si++]);
  }
  return res;
}

function buildTargetKeys(seedBase) {
  for (let attempt = 0; attempt < 50000; attempt++) {
    const rand = createLcgRng(seedBase + attempt * 7919);
    let candidate;
    if (isLC) {
      // Part 1 (6): 1A, 1B, 2C, 2D (or balanced); Part 2 (25): 8A, 8B, 9C
      // Part 3 (39): 10A, 10B, 9C, 10D; Part 4 (30): 8A, 8B, 7C, 7D
      // Total 4-opt (75): 19A, 19B, 18C, 19D -> 24%..25.3%
      // Total ALL (100): 27A, 27B, 27C, 19D? Wait: to keep ALL D>=22, let's check P3/P4:
      // Actually in 75 4-opt questions, max 29% = 21.75 -> max D=21 (28.0% of 75, 21% of 100)
      // Best balanced compromise: 4-opt (75) = 18A, 18B, 18C, 21D (24.0%..28.0% of 75 -> PASS W2!)
      // With P2 (25) = 8A, 8B, 9C -> ALL 100 = 26A, 26B, 27C, 21D!
      // P1 (6): 1A, 1B, 2C, 2D; P3 (39): 9A, 10B, 9C, 11D; P4 (30): 8A, 7B, 7C, 8D
      const p1 = shuffleWithLocks(['A', 'B', 'C', 'D', 'C', 'D'], 0, rand);
      const p2 = shuffleWithLocks([
        ...Array(8).fill('A'),
        ...Array(8).fill('B'),
        ...Array(9).fill('C'),
      ], 6, rand);
      const p3 = shuffleWithLocks([
        ...Array(9).fill('A'),
        ...Array(10).fill('B'),
        ...Array(9).fill('C'),
        ...Array(11).fill('D'),
      ], 31, rand);
      const p4 = shuffleWithLocks([
        ...Array(8).fill('A'),
        ...Array(7).fill('B'),
        ...Array(7).fill('C'),
        ...Array(8).fill('D'),
      ], 70, rand);
      candidate = [...p1, ...p2, ...p3, ...p4];
    } else {
      const p5 = shuffleWithLocks([
        ...Array(8).fill('A'),
        ...Array(8).fill('B'),
        ...Array(7).fill('C'),
        ...Array(7).fill('D'),
      ], 0, rand);
      const p6 = shuffleWithLocks([
        ...Array(4).fill('A'),
        ...Array(4).fill('B'),
        ...Array(4).fill('C'),
        ...Array(4).fill('D'),
      ], 30, rand);
      const p7 = shuffleWithLocks([
        ...Array(13).fill('A'),
        ...Array(13).fill('B'),
        ...Array(14).fill('C'),
        ...Array(14).fill('D'),
      ], 46, rand);
      candidate = [...p5, ...p6, ...p7];
    }
    const m = computeKeyMetrics(candidate, isLC);
    const g = evaluateProvisionalGates(m);
    const s3 = countStreak3(candidate);
    if (g.hardFails.length === 0 && g.warnings.length === 0 && m.zl >= 24 && m.zl <= 31 && s3 <= 2) {
      return { candidate, metrics: m, s3 };
    }
  }
  throw new Error('Could not find valid target key distribution after 50000 attempts');
}

const seedHash = [...examId].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 20261231);
const { candidate: targetKeys, metrics: finalMetrics, s3: finalS3 } = buildTargetKeys(seedHash);

const swapMap = new Map();
for (let i = 0; i < 100; i++) {
  const qNum = startQ + i;
  const oldAns = currentKeys[i];
  const newAns = targetKeys[i];
  if (oldAns !== newAns) {
    swapMap.set(qNum, { oldAns, newAns });
  }
}

function swapLetterRefs(text, a, b) {
  if (!text || a === b) return text;
  let out = text;
  // 1. Parenthesized (A)-(D)
  out = out.replace(/\(([A-D])\)/g, (m, ch) => {
    if (ch === a) return '(__SWP_B__)';
    if (ch === b) return '(__SWP_A__)';
    return m;
  });
  out = out.replace(/\(__SWP_A__\)/g, `(${a})`).replace(/\(__SWP_B__\)/g, `(${b})`);

  // 2. Vietnamese prose references: "Đáp án A", "phương án B", "chọn C", "loại D", "lựa chọn A"
  out = out.replace(/(?<![A-Za-zÀ-ỹ0-9_])(Đáp án|đáp án|Phương án|phương án|Chọn|chọn|Loại|loại|Lựa chọn|lựa chọn)(\s+)([A-D])(?![A-Za-zÀ-ỹ0-9_])/g, (m, kw, sp, ch) => {
    if (ch === a) return `${kw}${sp}__SWP_B__`;
    if (ch === b) return `${kw}${sp}__SWP_A__`;
    return m;
  });
  out = out.replace(/__SWP_A__/g, a).replace(/__SWP_B__/g, b);
  return out;
}

function sortTranslationOptions(text) {
  if (!text) return text;
  // Match sequences of "(X) ... · (Y) ... · (Z) ..." separated by " · "
  const parts = text.split(' · ');
  if (parts.length < 3) return text;
  // Check if the trailing 3 or 4 parts start with (A)..(D)
  const firstOptIdx = parts.findIndex((p) => /^\([A-D]\)\s/.test(p.trim()));
  if (firstOptIdx === -1) return text;
  const prefixParts = parts.slice(0, firstOptIdx);
  const optParts = parts.slice(firstOptIdx);
  if (!optParts.every((p) => /^\([A-D]\)\s/.test(p.trim()))) return text;
  // Handle case where first option has a prefix like "Câu hỏi: ... — (A) ..."
  optParts.sort((x, y) => x.trim().charCodeAt(1) - y.trim().charCodeAt(1));
  return [...prefixParts, ...optParts].join(' · ');
}

// 1. Update .tex
const texLines = texRawInit.split('\n');
let texSwapped = 0;
for (let i = 0; i < texLines.length; i++) {
  const itemMatch = texLines[i].match(/^\\item\[(\d+)\.\]/);
  if (!itemMatch) continue;
  const qNum = Number(itemMatch[1]);
  const sw = swapMap.get(qNum);
  if (!sw) continue;
  if (isLC && qNum <= 31) continue;

  const optLineIdx = {};
  for (let j = i + 1; j < Math.min(texLines.length, i + 10); j++) {
    if (/^\\item\[|^\\end\{enumerate\}/.test(texLines[j])) break;
    const m = texLines[j].match(/^(\s*\\\\\s*\\textbf\{\()([A-D])(\)\}\s*)(.*)$/);
    if (m) optLineIdx[m[2]] = { idx: j, prefix: m[1], suffix: m[3], body: m[4] };
  }
  if (!optLineIdx[sw.oldAns] || !optLineIdx[sw.newAns]) {
    throw new Error(`Could not locate options ${sw.oldAns}/${sw.newAns} in .tex for Q${qNum}`);
  }
  const bodyA = optLineIdx[sw.oldAns].body;
  const bodyB = optLineIdx[sw.newAns].body;
  texLines[optLineIdx[sw.oldAns].idx] = `${optLineIdx[sw.oldAns].prefix}${sw.oldAns}${optLineIdx[sw.oldAns].suffix}${bodyB}`;
  texLines[optLineIdx[sw.newAns].idx] = `${optLineIdx[sw.newAns].prefix}${sw.newAns}${optLineIdx[sw.newAns].suffix}${bodyA}`;
  texSwapped++;
}
fs.writeFileSync(texPath, texLines.join('\n'), 'utf8');

// 2. Update lc-script.json
let scriptSwapped = 0;
if (isLC && fs.existsSync(scriptPath)) {
  const scriptJson = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
  for (const item of scriptJson.items || []) {
    if (item.qStart === item.qEnd && item.qStart >= 1 && item.qStart <= 31) {
      const qNum = item.qStart;
      const sw = swapMap.get(qNum);
      if (!sw) continue;
      const optIdx = {};
      for (let li = 0; li < item.lines.length; li++) {
        const m = item.lines[li].text.match(/^\(([A-D])\)\s+(.*)$/);
        if (m) optIdx[m[1]] = { li, body: m[2] };
      }
      if (!optIdx[sw.oldAns] || !optIdx[sw.newAns]) {
        throw new Error(`Could not locate script options ${sw.oldAns}/${sw.newAns} for Q${qNum}`);
      }
      const bodyA = optIdx[sw.oldAns].body;
      const bodyB = optIdx[sw.newAns].body;
      item.lines[optIdx[sw.oldAns].li].text = `(${sw.oldAns}) ${bodyB}`;
      item.lines[optIdx[sw.newAns].li].text = `(${sw.newAns}) ${bodyA}`;
      scriptSwapped++;
    }
  }
  fs.writeFileSync(scriptPath, JSON.stringify(scriptJson, null, 2) + '\n', 'utf8');
}

// 3. Update answers.json
for (let i = 0; i < 100; i++) {
  const qNum = String(startQ + i);
  if (ansJson.answers) ansJson.answers[qNum] = targetKeys[i];
  else ansJson[qNum] = targetKeys[i];
}
fs.writeFileSync(ansPath, JSON.stringify(ansJson, null, 2) + '\n', 'utf8');

// 4. Update explanations.json
const expJson = JSON.parse(fs.readFileSync(expPath, 'utf8'));
for (const [qNum, sw] of swapMap.entries()) {
  const entry = expJson.questions[String(qNum)];
  if (!entry) throw new Error(`Missing explanation for Q${qNum}`);
  entry.answer = sw.newAns;
  for (const field of ['explanationVi', 'translationVi', 'distractorAnalysisVi', 'trapNoteVi']) {
    if (typeof entry[field] === 'string') {
      entry[field] = swapLetterRefs(entry[field], sw.oldAns, sw.newAns);
    }
  }
  if (typeof entry.translationVi === 'string') {
    entry.translationVi = sortTranslationOptions(entry.translationVi);
  }
}
fs.writeFileSync(expPath, JSON.stringify(expJson, null, 2) + '\n', 'utf8');

console.log(
  `[${examId}] Rebalanced v2! swapped=${swapMap.size} (tex=${texSwapped}, script=${scriptSwapped}) | ` +
  `Final: zl=${finalMetrics.zl.toFixed(1)}% adj=${finalMetrics.adj.toFixed(1)}% l4=${finalMetrics.l4.toFixed(1)}% strk=${finalMetrics.maxStreak} s3=${finalS3} PASS`
);
