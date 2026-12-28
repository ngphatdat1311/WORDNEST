#!/usr/bin/env node
/**
 * WordNest TOEIC Deterministic ETS-Grade Answer Key Reshuffler (Wave 2B)
 *
 * Atomically reshuffles all 24 WordNest TOEIC exams (12 LC + 12 RC) using a
 * deterministic seeded PRNG until every exam passes ALL provisional QA gates
 * (0 hard fails, 0 warnings) and corpus mean ZL sits cleanly in 25%–30%.
 *
 * Applies the exact per-question bijective option permutation across ALL 4 sources:
 *   1. `.tex` files (public/exams-latex/ for 450-t1, src/server-data/exam-assets/exams-latex/ for 22 paid)
 *   2. `drafts/<examId>-script.json` (Part 1 Q1–6 & Part 2 Q7–31 spoken option lines)
 *   3. `src/lib/ai-exam-answer-keys.ts` & `src/lib/generated-exams-registry.ts`
 *   4. `src/server-data/exam-explanations/<examId>.json` (preserving `evidenceQuote` verbatim)
 *
 * Part 7 sentence-insertion questions whose `.tex` options are `[1]`, `[2]`, `[3]`, `[4]`
 * are PINNED (identity permutation) so `[1]..[4]` stay untouched.
 *
 * Usage:
 *   node --experimental-strip-types scripts/reshuffle-toeic-exams.mjs --dry-run
 *   node --experimental-strip-types scripts/reshuffle-toeic-exams.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/ai-exam-answer-keys.ts';
import {
  createLcgRng,
  fisherYatesShuffle,
  computeKeyMetrics,
  evaluateProvisionalGates,
  verifyEvidenceQuotes,
} from './verify-toeic-validity.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const RESHUFFLE_SEED = 20261228;
const ABCD = ['A', 'B', 'C', 'D'];
const ABC = ['A', 'B', 'C'];

const HARDCODED_EXAM_IDS = new Set([
  'toeic-ai-450-t1-lc',
  'toeic-ai-450-t1-rc',
  'toeic-ai-600-t1-lc',
  'toeic-ai-600-t1-rc',
  'toeic-ai-750-t1-lc',
  'toeic-ai-750-t1-rc',
  'toeic-ai-850-t1-lc',
  'toeic-ai-850-t1-rc',
  'toeic-ai-600-t2-lc',
  'toeic-ai-600-t2-rc',
]);

function resolveTexPath(examId) {
  const paidPath = path.join(REPO_ROOT, 'src/server-data/exam-assets/exams-latex', `${examId}.tex`);
  if (fs.existsSync(paidPath)) return paidPath;
  const pubPath = path.join(REPO_ROOT, 'public/exams-latex', `${examId}.tex`);
  if (fs.existsSync(pubPath)) return pubPath;
  throw new Error(`Missing .tex file for ${examId}`);
}

/**
 * Parses a single `\item[q.]` block in a `.tex` file and returns exact byte offsets + option slices.
 */
function parseTexQuestionOptions(tex, q) {
  const re = new RegExp(
    `(\\\\item\\[${q}\\.\\])([\\s\\S]*?)(?=\\\\item\\[\\d+\\.\\]|\\\\end\\{enumerate\\})`
  );
  const m = re.exec(tex);
  if (!m) {
    throw new Error(`Could not find \\item[${q}.] in .tex`);
  }
  const itemStart = m.index;
  const itemEnd = m.index + m[0].length;
  const header = m[1];
  const body = m[2];

  const markers = ABCD.map((L) => `\\textbf{(${L})}`);
  const idxs = markers.map((mk) => {
    const first = body.indexOf(mk);
    const last = body.lastIndexOf(mk);
    if (first < 0 || first !== last) {
      throw new Error(`Q${q}: expected unique ${mk}, got first=${first}, last=${last}`);
    }
    return first;
  });
  if (!(idxs[0] < idxs[1] && idxs[1] < idxs[2] && idxs[2] < idxs[3])) {
    throw new Error(`Q${q}: option markers not in ascending A,B,C,D order`);
  }

  const beforeOpts = body.slice(0, idxs[0]);
  const slots = {};
  for (let i = 0; i < 4; i++) {
    const L = ABCD[i];
    const start = idxs[i] + markers[i].length;
    const end = i < 3 ? idxs[i + 1] : body.length;
    const rawSeg = body.slice(start, end);
    const leadMatch = rawSeg.match(/^[ \t]*/);
    const leadWs = leadMatch ? leadMatch[0] : '';
    const afterLead = rawSeg.slice(leadWs.length);
    const tailMatch = afterLead.match(/([ \t]*(?:\n[ \t]*)?\\\\[ \t]*(?:\n[ \t]*)?|\s+)$/);
    const tailSep = tailMatch ? tailMatch[1] : '';
    const core = afterLead.slice(0, afterLead.length - tailSep.length).trim();
    if (!core) {
      throw new Error(`Q${q} (${L}): empty option body`);
    }
    slots[L] = { leadWs, core, tailSep };
  }

  return { itemStart, itemEnd, header, beforeOpts, slots };
}

function isSentenceInsertionQuestion(slots) {
  const sorted = ABCD.map((L) => slots[L].core).sort();
  return sorted.join(',') === '[1],[2],[3],[4]';
}

function extractAllPrintedTexOptions(tex, isLC) {
  const startQ = isLC ? 32 : 101;
  const endQ = isLC ? 100 : 200;
  const map = new Map();
  for (let q = startQ; q <= endQ; q++) {
    const parsed = parseTexQuestionOptions(tex, q);
    map.set(q, {
      A: parsed.slots.A.core,
      B: parsed.slots.B.core,
      C: parsed.slots.C.core,
      D: parsed.slots.D.core,
    });
  }
  return map;
}

function applyPermutationsToTex(tex, isLC, permsByQ) {
  const startQ = isLC ? 32 : 101;
  const endQ = isLC ? 100 : 200;

  // Collect all edits with exact offsets, then apply from end to start so offsets stay exact
  const edits = [];
  for (let q = startQ; q <= endQ; q++) {
    const parsed = parseTexQuestionOptions(tex, q);
    const { invPerm } = permsByQ.get(q);
    let rebuiltOpts = '';
    for (const L of ABCD) {
      const srcL = invPerm[L];
      rebuiltOpts += `\\textbf{(${L})}${parsed.slots[L].leadWs}${parsed.slots[srcL].core}${parsed.slots[L].tailSep}`;
    }
    const replacement = parsed.header + parsed.beforeOpts + rebuiltOpts;
    edits.push({ start: parsed.itemStart, end: parsed.itemEnd, replacement });
  }

  edits.sort((a, b) => b.start - a.start);
  let out = tex;
  for (const e of edits) {
    out = out.slice(0, e.start) + e.replacement + out.slice(e.end);
  }
  return out;
}

/**
 * Extracts spoken option bodies for Part 1 (Q1–6) and Part 2 (Q7–31) from an LC script JSON.
 */
function extractSpokenOptionsFromScript(spec) {
  const map = new Map();
  for (const item of spec.items || []) {
    if (typeof item.qStart !== 'number' || item.qStart !== item.qEnd) continue;
    const q = item.qStart;
    if (q < 1 || q > 31) continue;
    const expectedLetters = q <= 6 ? ABCD : ABC;
    const optLines = (item.lines || []).filter((l) =>
      /^\([A-D]\)\s+/.test(String(l.text || '').trim())
    );
    if (optLines.length !== expectedLetters.length) {
      throw new Error(`Script ${spec.examId} Q${q}: expected ${expectedLetters.length} option lines, got ${optLines.length}`);
    }
    const entry = {};
    for (let i = 0; i < expectedLetters.length; i++) {
      const m = String(optLines[i].text).trim().match(/^\(([A-D])\)\s+([\s\S]+)$/);
      if (!m || m[1] !== expectedLetters[i]) {
        throw new Error(`Script ${spec.examId} Q${q}: unexpected option line "${optLines[i].text}"`);
      }
      entry[m[1]] = m[2].trim();
    }
    map.set(q, entry);
  }
  if (map.size !== 31) {
    throw new Error(`Script ${spec.examId}: expected 31 spoken-option questions (Q1–31), got ${map.size}`);
  }
  return map;
}

function applyPermutationsToLcScript(spec, permsByQ) {
  const cloned = JSON.parse(JSON.stringify(spec));
  for (const item of cloned.items || []) {
    if (typeof item.qStart !== 'number' || item.qStart !== item.qEnd) continue;
    const q = item.qStart;
    if (q < 1 || q > 31) continue;
    const expectedLetters = q <= 6 ? ABCD : ABC;
    const { invPerm } = permsByQ.get(q);

    const optIndices = [];
    const oldBodies = {};
    for (let i = 0; i < (item.lines || []).length; i++) {
      const m = String(item.lines[i].text || '').trim().match(/^\(([A-D])\)\s+([\s\S]+)$/);
      if (m) {
        optIndices.push(i);
        oldBodies[m[1]] = m[2].trim();
      }
    }
    if (optIndices.length !== expectedLetters.length) {
      throw new Error(`Script ${cloned.examId} Q${q}: option line mismatch`);
    }
    for (let k = 0; k < expectedLetters.length; k++) {
      const newL = expectedLetters[k];
      const srcL = invPerm[newL];
      const lineIdx = optIndices[k];
      item.lines[lineIdx].text = `(${newL}) ${oldBodies[srcL]}`;
    }
  }
  return cloned;
}

/**
 * Generates a natural balanced-shuffle 100-question key array satisfying ALL provisional
 * and strict Wave 2B targets, while respecting any pinned RC sentence-insertion questions.
 */
function generateNaturalBalancedKeys({ isLC, pinnedByIdx, rand }) {
  const rcCountTemplates = [
    [25, 25, 25, 25],
    [24, 25, 25, 26],
    [24, 24, 26, 26],
    [23, 25, 26, 26],
  ];
  const lc4CountTemplates = [
    [19, 19, 19, 18],
    [20, 19, 18, 18],
    [20, 19, 19, 17],
  ];
  const lcP2CountTemplates = [
    [9, 8, 8],
    [9, 9, 7],
  ];

  for (let attempt = 0; attempt < 50000; attempt++) {
    let keys;
    if (!isLC) {
      const tpl = rcCountTemplates[Math.floor(rand() * rcCountTemplates.length)];
      const letterOrder = fisherYatesShuffle(ABCD, rand);
      const targetCounts = {};
      for (let i = 0; i < 4; i++) targetCounts[letterOrder[i]] = tpl[i];

      const remCounts = { ...targetCounts };
      let feasible = true;
      for (const pinnedLetter of pinnedByIdx.values()) {
        remCounts[pinnedLetter]--;
        if (remCounts[pinnedLetter] < 0) feasible = false;
      }
      if (!feasible) continue;

      const pool = [];
      for (const L of ABCD) {
        for (let c = 0; c < remCounts[L]; c++) pool.push(L);
      }
      const shuffled = fisherYatesShuffle(pool, rand);
      keys = new Array(100);
      let sIdx = 0;
      for (let i = 0; i < 100; i++) {
        if (pinnedByIdx.has(i)) {
          keys[i] = pinnedByIdx.get(i);
        } else {
          keys[i] = shuffled[sIdx++];
        }
      }
    } else {
      const tpl4 = lc4CountTemplates[Math.floor(rand() * lc4CountTemplates.length)];
      const order4 = fisherYatesShuffle(ABCD, rand);
      const pool4 = [];
      for (let i = 0; i < 4; i++) {
        for (let c = 0; c < tpl4[i]; c++) pool4.push(order4[i]);
      }
      const p4 = fisherYatesShuffle(pool4, rand);

      const tpl2 = lcP2CountTemplates[Math.floor(rand() * lcP2CountTemplates.length)];
      const order2 = fisherYatesShuffle(ABC, rand);
      const pool2 = [];
      for (let i = 0; i < 3; i++) {
        for (let c = 0; c < tpl2[i]; c++) pool2.push(order2[i]);
      }
      const p2 = fisherYatesShuffle(pool2, rand);
      keys = [...p4.slice(0, 6), ...p2, ...p4.slice(6)];
    }

    const metrics = computeKeyMetrics(keys, isLC);
    const gates = evaluateProvisionalGates(metrics);
    if (gates.anyHardFail || gates.anyWarn) continue;
    if (metrics.zl < 22 || metrics.zl > 34) continue;
    if (metrics.adj < 16 || metrics.adj > 32) continue;
    if (metrics.l4 > 36) continue;
    if (metrics.maxRun >= 10) continue;
    if (metrics.maxStreak > 3) continue;
    if (metrics.minPct < 22 || metrics.maxPct > 28) continue;
    if (isLC && (metrics.p2Min < 7 || metrics.p2Max > 10)) continue;

    return { keys, metrics, gates };
  }

  throw new Error(`Failed to find natural balanced key sequence (isLC=${isLC})`);
}

function buildQuestionPermutation({ oldCorrect, newCorrect, letters, pinned, rand }) {
  if (pinned) {
    const id = { A: 'A', B: 'B', C: 'C', D: 'D' };
    return { perm: { ...id }, invPerm: { ...id } };
  }
  const perm = {};
  perm[oldCorrect] = newCorrect;
  const oldOthers = letters.filter((l) => l !== oldCorrect);
  const newOthers = fisherYatesShuffle(
    letters.filter((l) => l !== newCorrect),
    rand
  );
  for (let i = 0; i < oldOthers.length; i++) {
    perm[oldOthers[i]] = newOthers[i];
  }
  if (!perm.D) perm.D = 'D';

  const invPerm = {};
  for (const l of letters) {
    invPerm[perm[l]] = l;
  }
  if (!invPerm.D) invPerm.D = 'D';
  return { perm, invPerm };
}

/**
 * Safely remaps option letters (A)-(D) and verified unparenthesized Vietnamese option
 * mentions outside quoted English text and real-world entity/placeholder tokens.
 */
function remapViOptionLetters(rawText, perm) {
  let s = String(rawText ?? '');
  if (!s) return s;

  const saved = [];
  const protect = (re) => {
    s = s.replace(re, (match) => {
      const idx = saved.length;
      saved.push(match);
      return `__WNPROT_${idx}__`;
    });
  };

  // 1) Protect quoted strings (English/Vietnamese citations) and real-world/grammatical A/B/C/D tokens
  protect(/"[^"]*"/g);
  protect(/“[^”]*”/g);
  // Single-quoted English snippets (bounded by whitespace/paren/punct so contractions like coworker's aren't matched)
  s = s.replace(/(^|[\s(])('[^']{4,}')(?=[\s).,;:!?]|$)/g, (_, pre, quoted) => {
    const idx = saved.length;
    saved.push(quoted);
    return `${pre}__WNPROT_${idx}__`;
  });

  // Algebraic/grammatical placeholder phrases & non-option domain entities audited across all 24 JSONs
  const nonOptionPatterns = [
    /\bA\s+(?:or|hay)\s+B\b/gi,
    /\bbetween\s+A\s+and\s+B\b/gi,
    /\breconcile\s+A\s+with\s+B\b/gi,
    /\bA\s+instead\s+of\s+B\b/gi,
    /\bA,\s*B,\s*and\s+C\b/g,
    /\btransform\s+A\s+into\s+B\b/gi,
    /\brepurpose\s+A\s+into\s+B\b/gi,
    /\bFollowing\s+A,\s*\[B\]\s+before\s+\[C\]/gi,
    /\bWhile\s+A\s+remained\s+flat,\s*B\s+reported\b/gi,
    /\bdo\s+A\s+first,\s*and\s+then\s+do\s+B\b/gi,
    /\bchứng từ A khớp với chứng từ B\b/gi,
    /\bđối chiếu\/đối soát A với B\b/gi,
    /\bhạng mục A khỏi B\b/gi,
    /\btrao đổi A lấy B\b/gi,
    /\bbỏ A để thay bằng B\b/gi,
    /\bbiến đổi A thành B\b/gi,
    /\btái sử dụng công năng A thành B\b/gi,
    /\bđối tượng A\b/gi,
    /\bchữ A\b/gi,
    /\btừ loại của A và B để khóa chặt từ loại của C\b/gi,
    /\bvới A là tính từ\b/gi,
    /\bchọn\s+A\s+thay\s+vì\s+B\b/gi,
    /\bchọn\s+A,\s*KHÔNG\s+làm\s+B\b/gi,
    /\bHoặc\s+A\s+hoặc\s+B\b/gi,
    /\bkhông\s+A\s+cũng\s+không\s+B\b/gi,
    /\bcả\s+A\s+lẫn\s+B\b/gi,
    /\bA\/B\/C(?:\/D)?\b/g,
    /\bM&A\b/g,
    /\b[AP]\.M\./g,
    /(?:độ|-\d+)\s+C\b/gi,
    /°\s*C\b/g,
    /\b[A-D]-\d+\b/g,
    /\b(?:Class|Grade|Tier|Level|Zone|Phase|Plan|Part|Section|Block|Unit|Room|Gate|Bay|Dock|Lot|Line|Route|Track|Hall|Wing|Tower|Suite|Annex|Building|Terminal|Studio|Stage|Floor|Bank|Plaza|Beginner|Document|Appendix|Exhibit|Type|Group|Shift|Cluster|Model|Series|Boardroom|Booth|Span|Pavilion|Phòng họp|Phòng Điều hành|Phòng đào tạo|Phòng thu|Phòng tập|Phòng|Tòa nhà|Thang máy|Thang|Buồng thu|Lối ra|Phụ lục|phụ lục|Cổng|Tuyến|Khu vực|Khu|Lô|Hạng|Sân ga|Cụm|Xưởng|Kho|Trạm|Quầy|Hội trường|Đội|Gói|Bãi|Bản vẽ|Gian hàng)\s+[A-D](?:\s*(?:&|và|or|hay)\s*[A-D])?\b/gi,
  ];
  for (const re of nonOptionPatterns) protect(re);

  // 2) Replace parenthesized option letters (A)..(D) with sentinels
  s = s.replace(/\(([A-D])\)/g, (_, L) => `__WNPAR_${L}__`);

  // 3) Replace audited standalone unparenthesized Vietnamese option-letter references with sentinels
  const mapList = (list) => list.replace(/[A-D]/g, (L) => `__WNRAW_${L}__`);

  // Rule 1: Explicit Vietnamese option trigger + 1 or more option letters (e.g. "Đáp án B", "Loại A, B và C", "chọn ngay B", "Các động từ B", "2 ý A và C")
  s = s.replace(
    /((?:Đáp án|đáp án|Phương án|phương án|Lựa chọn|lựa chọn|Chọn ngay|chọn ngay|Chọn|chọn|chọn nhầm|Loại ngay|loại ngay|Loại thẳng|loại thẳng|Loại sạch|loại sạch|Loại|loại|Bẫy|bẫy|bởi|nhầm với|nhầm|gạch bỏ|gạch chéo|câu chèn|câu|Câu|bằng|giới từ|Các động từ|Các từ|liên từ|trạng từ bổ sung|Chỉ có|2 ý)\s+)([A-D](?:\s*(?:,|và|hay|hoặc)\s*[A-D])*)(?![A-Za-zÀ-ỹ0-9_&\-\/])/g,
    (_, pre, list) => pre + mapList(list)
  );

  // Rule 2: "ở A/B/C/D" (including comma lists like "ở A, B, C" or "ở C sai" / "ở A —")
  s = s.replace(
    /(ở\s+)([A-D](?:\s*(?:,|và|hay|hoặc)\s*[A-D])*)(?=(?:\s*(?:\)|\.|,|;|!|\?|:|—|\(|$|và\b|hay\b|hoặc\b|sai\b|đúng\b)))/g,
    (_, pre, list) => pre + mapList(list)
  );

  // Rule 3: Arrow "→ A" or "-> A"
  s = s.replace(
    /((?:→|->)\s*)([A-D])(?![A-Za-zÀ-ỹ0-9_&\-\/])/g,
    (_, pre, L) => `${pre}__WNRAW_${L}__`
  );

  // Rule 4: "(D — ...)" or "(A, C, D)"
  s = s.replace(/(\()([A-D])(\s*—)/g, (_, a, L, b) => `${a}__WNRAW_${L}__${b}`);
  s = s.replace(/(\()([A-D](?:\s*,\s*[A-D])+)\)/g, (_, a, list) => `${a}${mapList(list)})`);

  // Rule 5: Clause start or separator followed by option letter + Vietnamese predicate / paren / colon / quoted mask
  s = s.replace(
    /(^|[:;,!?.]\s+|\(\s*|(?:và|hay|hoặc|như|còn)\s+)([A-D])(?=\s*(?:\(|:|__WNPROT_\d+__|bẫy|gài|lặp|đáp|nêu|chỉ|nói|trả|sai|đúng|là|không|bị|chọn|loại|có|đưa|xác|đính|tổng|kết|tương|giải|vì|bắt|mô|tả|nhắc|rất|chốt|vẫn|dùng|lệch|cũng|lại|nghe|thuộc|mới|thì|mà|gợi|đồng|phản|tán|cập|từ|hưởng|và\s+[A-D]|hay\s+[A-D]|,\s*[A-D]|\)))/g,
    (_, pre, L) => `${pre}__WNRAW_${L}__`
  );

  // Rule 6: "là B:" / "là B ("
  s = s.replace(/(là\s+)([A-D])(?=\s*(?::|\(|\.|,|!|—|$))/g, (_, pre, L) => `${pre}__WNRAW_${L}__`);

  // 4) Substitute option sentinels using `perm`
  s = s.replace(/__WNPAR_([A-D])__/g, (_, L) => `(${perm[L] || L})`);
  s = s.replace(/__WNRAW_([A-D])__/g, (_, L) => perm[L] || L);

  // 5) Restore protected spans in reverse order
  for (let i = saved.length - 1; i >= 0; i--) {
    s = s.replace(`__WNPROT_${i}__`, () => saved[i]);
  }
  return s;
}

/**
 * Reorders distractorAnalysisVi clauses into ascending (A) -> (B) -> (C) -> (D) order.
 */
function reorderDistractorAnalysisVi(text) {
  let s = String(text ?? '');
  if (!s) return s;

  // Sort inline prose lists like "Loại (D), (A) và (C)" or "Loại (C) và (A)"
  s = s.replace(
    /\b(Loại|loại)\s+\(([A-D])\),\s*\(([A-D])\)\s+và\s+\(([A-D])\)/g,
    (_, verb, a, b, c) => {
      const sorted = [a, b, c].sort();
      return `${verb} (${sorted[0]}), (${sorted[1]}) và (${sorted[2]})`;
    }
  );
  s = s.replace(/\b(Loại|loại)\s+\(([A-D])\)\s+và\s+\(([A-D])\)/g, (_, verb, a, b) => {
    const sorted = [a, b].sort();
    return `${verb} (${sorted[0]}) và (${sorted[1]})`;
  });

  // Case 1: "Loại phương án nhiễu: (X) ...; (Y) ...; (Z) ...."
  const mPrefix = s.match(/^(Loại phương án nhiễu:\s*)([\s\S]+)$/);
  if (mPrefix) {
    const prefix = mPrefix[1];
    const rest = mPrefix[2].trim();
    const hadDot = rest.endsWith('.');
    const body = hadDot ? rest.slice(0, -1) : rest;
    const clauses = body.split(/;\s*/);
    if (clauses.length >= 2 && clauses.every((c) => /^\([A-D]\)/.test(c))) {
      clauses.sort((a, b) => a[1].localeCompare(b[1]));
      return `${prefix}${clauses.join('; ')}${hadDot ? '.' : ''}`;
    }
  }

  // Case 2: "Loại (X) ...; loại (Y) ...; loại (Z) ...."
  if (s.includes(';')) {
    const trimmed = s.trim();
    const hadDot = trimmed.endsWith('.');
    const body = hadDot ? trimmed.slice(0, -1) : trimmed;
    const clauses = body.split(/;\s*/);
    if (
      clauses.length >= 2 &&
      /^Loại\s+\([A-D]\)/.test(clauses[0]) &&
      clauses.slice(1).every((c) => /^loại\s+\([A-D]\)/.test(c))
    ) {
      const stripped = clauses.map((c) => c.replace(/^[Ll]oại\s+/, ''));
      stripped.sort((a, b) => a[1].localeCompare(b[1]));
      const rebuilt = stripped.map((c, idx) => (idx === 0 ? `Loại ${c}` : `loại ${c}`));
      return `${rebuilt.join('; ')}${hadDot ? '.' : ''}`;
    }
  }

  // Case 3: "Loại (X) ..., loại (Y) ... và loại (Z) ...; <summary>"
  const mTriple = s.match(
    /^Loại\s+(\([A-D]\)[^,;]+),\s*loại\s+(\([A-D]\)[^,;]+)\s+và\s+loại\s+(\([A-D]\)[^;]+)(;[\s\S]+)$/
  );
  if (mTriple) {
    const items = [mTriple[1], mTriple[2], mTriple[3]].sort((a, b) => a[1].localeCompare(b[1]));
    return `Loại ${items[0]}, loại ${items[1]} và loại ${items[2]}${mTriple[4]}`;
  }

  return s;
}

/**
 * Permutes and reorders Part 1 & Part 2 translationVi option list:
 * `<header>(A) ... · (B) ... · (C) ... [· (D) ...]` -> ascending (A) -> (B) -> (C) [-> (D)].
 */
function permutePart12TranslationVi(tr, q, perm) {
  const idxA = tr.indexOf('(A)');
  if (idxA < 0) {
    throw new Error(`Part 1/2 Q${q} translationVi missing (A): ${tr}`);
  }
  const header = tr.slice(0, idxA);
  const rest = tr.slice(idxA);
  const chunks = rest.split(' · ');
  const expected = q <= 6 ? 4 : 3;
  if (chunks.length !== expected) {
    throw new Error(`Part 1/2 Q${q} translationVi expected ${expected} chunks, got ${chunks.length}`);
  }
  const mapped = chunks.map((chunk) => {
    const m = chunk.match(/^\(([A-D])\)([\s\S]+)$/);
    if (!m) throw new Error(`Part 1/2 Q${q} translationVi bad chunk: ${chunk}`);
    const newL = perm[m[1]];
    return { newL, text: `(${newL})${m[2]}` };
  });
  mapped.sort((a, b) => a.newL.localeCompare(b.newL));
  return header + mapped.map((x) => x.text).join(' · ');
}

function applyPermutationsToExplanations(explJson, isLC, permsByQ, newKeyByQ) {
  const cloned = JSON.parse(JSON.stringify(explJson));
  const questions = cloned.questions || {};
  for (const [qStr, entry] of Object.entries(questions)) {
    const q = Number(qStr);
    const { perm, pinned } = permsByQ.get(q);
    const newCorrect = newKeyByQ.get(q);
    entry.answer = newCorrect;
    if (pinned) continue;

    if (typeof entry.explanationVi === 'string') {
      entry.explanationVi = remapViOptionLetters(entry.explanationVi, perm);
    }
    if (typeof entry.trapNoteVi === 'string') {
      entry.trapNoteVi = remapViOptionLetters(entry.trapNoteVi, perm);
    }
    if (typeof entry.distractorAnalysisVi === 'string') {
      const remappedDa = remapViOptionLetters(entry.distractorAnalysisVi, perm);
      entry.distractorAnalysisVi = reorderDistractorAnalysisVi(remappedDa);
    }
    if (typeof entry.translationVi === 'string') {
      if (isLC && q <= 31) {
        entry.translationVi = permutePart12TranslationVi(entry.translationVi, q, perm);
      } else {
        entry.translationVi = remapViOptionLetters(entry.translationVi, perm);
      }
    }
    // entry.evidenceQuote is intentionally preserved 100% verbatim untouched!
  }
  return cloned;
}

function updateAnswerKeysTs(fileContent, newCompactKeysByExam) {
  let out = fileContent;
  for (const examId of HARDCODED_EXAM_IDS) {
    const newCompact = newCompactKeysByExam.get(examId);
    const re = new RegExp(
      `('${examId}':\\s*expandAnswerKeyString\\(\\s*\\d+,\\s*')([A-D]{100})('\\s*\\))`
    );
    if (!re.test(out)) {
      throw new Error(`Could not locate hardcoded key for ${examId} in ai-exam-answer-keys.ts`);
    }
    out = out.replace(re, `$1${newCompact}$3`);
  }
  return out;
}

function updateGeneratedRegistryTs(fileContent, newCompactKeysByExam) {
  let out = fileContent;
  for (const [examId, newCompact] of newCompactKeysByExam.entries()) {
    if (HARDCODED_EXAM_IDS.has(examId)) continue;
    const re = new RegExp(`("${examId}":\\s*")([A-D]{100})(")`);
    if (!re.test(out)) {
      throw new Error(`Could not locate registry key for ${examId} in generated-exams-registry.ts`);
    }
    out = out.replace(re, `$1${newCompact}$3`);
  }
  return out;
}

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const examIds = Object.keys(AI_EXAM_ANSWER_KEYS);
  if (examIds.length !== 24) {
    throw new Error(`Expected 24 WordNest exams in AI_EXAM_ANSWER_KEYS, got ${examIds.length}`);
  }

  // Phase 1: Load all original data & detect pinned RC Part 7 insertion questions
  const examData = new Map();
  let totalPinned = 0;

  for (const examId of examIds) {
    const isLC = examId.endsWith('-lc');
    const startQ = isLC ? 1 : 101;
    const oldKeyMap = AI_EXAM_ANSWER_KEYS[examId];
    const texPath = resolveTexPath(examId);
    const texRaw = fs.readFileSync(texPath, 'utf8');
    const oldPrintedOpts = extractAllPrintedTexOptions(texRaw, isLC);

    const pinnedByIdx = new Map();
    if (!isLC) {
      for (let q = 101; q <= 200; q++) {
        const parsed = parseTexQuestionOptions(texRaw, q);
        if (isSentenceInsertionQuestion(parsed.slots)) {
          pinnedByIdx.set(q - 101, oldKeyMap[q]);
          totalPinned++;
        }
      }
    }

    let scriptPath = null;
    let scriptJson = null;
    let oldSpokenOpts = null;
    if (isLC) {
      scriptPath = path.join(REPO_ROOT, 'drafts', `${examId}-script.json`);
      scriptJson = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
      oldSpokenOpts = extractSpokenOptionsFromScript(scriptJson);
    }

    const explPath = path.join(REPO_ROOT, 'src/server-data/exam-explanations', `${examId}.json`);
    const explJson = JSON.parse(fs.readFileSync(explPath, 'utf8'));

    // Sanity check original explanation answers match AI_EXAM_ANSWER_KEYS before reshuffling
    for (let i = 0; i < 100; i++) {
      const q = startQ + i;
      if (explJson.questions[String(q)]?.answer !== oldKeyMap[q]) {
        throw new Error(
          `Pre-check mismatch: ${examId} Q${q} expl=${explJson.questions[String(q)]?.answer} key=${oldKeyMap[q]}`
        );
      }
    }

    examData.set(examId, {
      examId,
      isLC,
      startQ,
      oldKeyMap,
      texPath,
      texRaw,
      oldPrintedOpts,
      pinnedByIdx,
      scriptPath,
      scriptJson,
      oldSpokenOpts,
      explPath,
      explJson,
    });
  }

  // Phase 2: Deterministic natural key generation across all 24 exams with corpus mean ZL in [25, 30]
  let selectedPlan = null;
  let chosenSeed = RESHUFFLE_SEED;

  for (let seedOffset = 0; seedOffset < 50; seedOffset++) {
    const seed = RESHUFFLE_SEED + seedOffset;
    const rand = createLcgRng(seed);
    const plan = new Map();
    let sumZl = 0;

    for (const examId of examIds) {
      const info = examData.get(examId);
      const { keys, metrics, gates } = generateNaturalBalancedKeys({
        isLC: info.isLC,
        pinnedByIdx: info.pinnedByIdx,
        rand,
      });

      const permsByQ = new Map();
      const newKeyByQ = new Map();
      for (let i = 0; i < 100; i++) {
        const q = info.startQ + i;
        const oldCorrect = info.oldKeyMap[q];
        const newCorrect = keys[i];
        const pinned = info.pinnedByIdx.has(i);
        const letters = info.isLC && q >= 7 && q <= 31 ? ABC : ABCD;
        const { perm, invPerm } = buildQuestionPermutation({
          oldCorrect,
          newCorrect,
          letters,
          pinned,
          rand,
        });
        permsByQ.set(q, { perm, invPerm, pinned });
        newKeyByQ.set(q, newCorrect);
      }

      plan.set(examId, {
        compactKeys: keys.join(''),
        keys,
        metrics,
        gates,
        permsByQ,
        newKeyByQ,
      });
      sumZl += metrics.zl;
    }

    const meanZl = sumZl / examIds.length;
    if (meanZl >= 25.0 && meanZl <= 30.0) {
      selectedPlan = plan;
      chosenSeed = seed;
      break;
    }
  }

  if (!selectedPlan) {
    throw new Error('Could not find 24-exam plan with corpus mean ZL in [25%, 30%]');
  }

  // Phase 3: Build all mutated outputs in memory first (atomic pre-validation!)
  const newCompactKeysByExam = new Map();
  const stagedOutputs = new Map();

  for (const examId of examIds) {
    const info = examData.get(examId);
    const p = selectedPlan.get(examId);
    newCompactKeysByExam.set(examId, p.compactKeys);

    const newTex = applyPermutationsToTex(info.texRaw, info.isLC, p.permsByQ);
    const newExpl = applyPermutationsToExplanations(
      info.explJson,
      info.isLC,
      p.permsByQ,
      p.newKeyByQ
    );
    const newScript = info.isLC
      ? applyPermutationsToLcScript(info.scriptJson, p.permsByQ)
      : null;

    // Immediate in-memory option-body parity checks BEFORE writing anything to disk
    const newPrintedOpts = extractAllPrintedTexOptions(newTex, info.isLC);
    const printedStart = info.isLC ? 32 : 101;
    const printedEnd = info.isLC ? 100 : 200;
    for (let q = printedStart; q <= printedEnd; q++) {
      const oldAns = info.oldKeyMap[q];
      const newAns = p.newKeyByQ.get(q);
      const oldCorrectBody = info.oldPrintedOpts.get(q)[oldAns];
      const newCorrectBody = newPrintedOpts.get(q)[newAns];
      if (oldCorrectBody !== newCorrectBody) {
        throw new Error(
          `Printed option parity FAIL on ${examId} Q${q}: old(${oldAns})="${oldCorrectBody}" vs new(${newAns})="${newCorrectBody}"`
        );
      }
      // Verify all 4 options are an exact bijection
      const oldSet = ABCD.map((L) => info.oldPrintedOpts.get(q)[L]).sort().join('\x00');
      const newSet = ABCD.map((L) => newPrintedOpts.get(q)[L]).sort().join('\x00');
      if (oldSet !== newSet) {
        throw new Error(`Printed option bijection FAIL on ${examId} Q${q}`);
      }
    }

    if (info.isLC) {
      const newSpokenOpts = extractSpokenOptionsFromScript(newScript);
      for (let q = 1; q <= 31; q++) {
        const oldAns = info.oldKeyMap[q];
        const newAns = p.newKeyByQ.get(q);
        const oldCorrectSpoken = info.oldSpokenOpts.get(q)[oldAns];
        const newCorrectSpoken = newSpokenOpts.get(q)[newAns];
        if (oldCorrectSpoken !== newCorrectSpoken) {
          throw new Error(
            `Spoken option parity FAIL on ${examId} Q${q}: old(${oldAns})="${oldCorrectSpoken}" vs new(${newAns})="${newCorrectSpoken}"`
          );
        }
        const letters = q <= 6 ? ABCD : ABC;
        const oldSet = letters.map((L) => info.oldSpokenOpts.get(q)[L]).sort().join('\x00');
        const newSet = letters.map((L) => newSpokenOpts.get(q)[L]).sort().join('\x00');
        if (oldSet !== newSet) {
          throw new Error(`Spoken option bijection FAIL on ${examId} Q${q}`);
        }
      }
    }

    // Verify all 100 explanation answers match new keys & evidenceQuote is 100% untouched
    for (let i = 0; i < 100; i++) {
      const q = info.startQ + i;
      const oldEntry = info.explJson.questions[String(q)];
      const newEntry = newExpl.questions[String(q)];
      if (newEntry.answer !== p.newKeyByQ.get(q)) {
        throw new Error(`Explanation answer mismatch on ${examId} Q${q}`);
      }
      if (newEntry.evidenceQuote !== oldEntry.evidenceQuote) {
        throw new Error(`evidenceQuote mutated on ${examId} Q${q}`);
      }
    }

    stagedOutputs.set(examId, { newTex, newExpl, newScript });
  }

  const aiKeysPath = path.join(REPO_ROOT, 'src/lib/ai-exam-answer-keys.ts');
  const regPath = path.join(REPO_ROOT, 'src/lib/generated-exams-registry.ts');
  const newAiKeysTs = updateAnswerKeysTs(fs.readFileSync(aiKeysPath, 'utf8'), newCompactKeysByExam);
  const newRegTs = updateGeneratedRegistryTs(fs.readFileSync(regPath, 'utf8'), newCompactKeysByExam);

  // Print summary table
  console.log(`=== WordNest TOEIC Reshuffle Plan (seed=${chosenSeed}, dryRun=${dryRun}, pinned=${totalPinned}) ===`);
  let sumZl = 0;
  let sumAdj = 0;
  let sumL4 = 0;
  for (const examId of examIds) {
    const { metrics } = selectedPlan.get(examId);
    sumZl += metrics.zl;
    sumAdj += metrics.adj;
    sumL4 += metrics.l4;
    const p2Str = metrics.isLC ? ` p2=${metrics.p2Min}/${metrics.p2Max}` : '        ';
    console.log(
      `  ${examId.padEnd(20)} ${metrics.isLC ? 'LC' : 'RC'} | zl=${metrics.zl.toFixed(1).padStart(4)}% adj=${metrics.adj.toFixed(1).padStart(4)}% l4=${metrics.l4.toFixed(1).padStart(4)}% run=${String(metrics.maxRun).padStart(2)} strk=${metrics.maxStreak} min/max=${metrics.minPct.toFixed(0)}/${metrics.maxPct.toFixed(0)}%${p2Str}`
    );
  }
  console.log(
    `Corpus Mean: zl=${(sumZl / examIds.length).toFixed(2)}% | adj=${(sumAdj / examIds.length).toFixed(2)}% | l4=${(sumL4 / examIds.length).toFixed(2)}%`
  );

  if (dryRun) {
    console.log('\n[DRY-RUN] All in-memory parity & gate checks PASSED. No files written.');
    return;
  }

  // Phase 4: Write all mutated files to disk
  for (const examId of examIds) {
    const info = examData.get(examId);
    const { newTex, newExpl, newScript } = stagedOutputs.get(examId);
    fs.writeFileSync(info.texPath, newTex, 'utf8');
    fs.writeFileSync(info.explPath, JSON.stringify(newExpl, null, 2) + '\n', 'utf8');
    if (info.isLC && newScript) {
      fs.writeFileSync(info.scriptPath, JSON.stringify(newScript, null, 2) + '\n', 'utf8');
    }
  }
  fs.writeFileSync(aiKeysPath, newAiKeysTs, 'utf8');
  fs.writeFileSync(regPath, newRegTs, 'utf8');

  // Phase 5: Strict post-write disk self-verification (fresh imports via subprocess + direct disk reads)
  let verifiedPrinted = 0;
  let verifiedSpoken = 0;
  let verifiedExpl = 0;

  for (const examId of examIds) {
    const info = examData.get(examId);
    const p = selectedPlan.get(examId);
    const diskTex = fs.readFileSync(info.texPath, 'utf8');
    const diskPrinted = extractAllPrintedTexOptions(diskTex, info.isLC);
    const printedStart = info.isLC ? 32 : 101;
    const printedEnd = info.isLC ? 100 : 200;
    for (let q = printedStart; q <= printedEnd; q++) {
      const oldAns = info.oldKeyMap[q];
      const newAns = p.newKeyByQ.get(q);
      if (diskPrinted.get(q)[newAns] !== info.oldPrintedOpts.get(q)[oldAns]) {
        throw new Error(`Post-write .tex parity FAIL on ${examId} Q${q}`);
      }
      verifiedPrinted++;
    }

    if (info.isLC) {
      const diskScript = JSON.parse(fs.readFileSync(info.scriptPath, 'utf8'));
      const diskSpoken = extractSpokenOptionsFromScript(diskScript);
      for (let q = 1; q <= 31; q++) {
        const oldAns = info.oldKeyMap[q];
        const newAns = p.newKeyByQ.get(q);
        if (diskSpoken.get(q)[newAns] !== info.oldSpokenOpts.get(q)[oldAns]) {
          throw new Error(`Post-write script parity FAIL on ${examId} Q${q}`);
        }
        verifiedSpoken++;
      }
    }

    const diskExpl = JSON.parse(fs.readFileSync(info.explPath, 'utf8'));
    for (let i = 0; i < 100; i++) {
      const q = info.startQ + i;
      if (diskExpl.questions[String(q)]?.answer !== p.newKeyByQ.get(q)) {
        throw new Error(`Post-write explanation answer FAIL on ${examId} Q${q}`);
      }
      verifiedExpl++;
    }
  }

  // Fresh subprocess verification of runCalibrationReport() + verifyEvidenceQuotes() + fresh AI_EXAM_ANSWER_KEYS match
  const verifyOut = execFileSync(
    process.execPath,
    ['--experimental-strip-types', path.join(REPO_ROOT, 'scripts/verify-toeic-validity.mjs'), '--json'],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
  );
  const report = JSON.parse(verifyOut);
  const wnDataset = report.calibration.datasets.find((d) => d.name === 'WordNest Current');
  if (!wnDataset) throw new Error('Missing WordNest Current dataset in calibration report');
  if (wnDataset.hardFailCount !== 0) {
    throw new Error(`Calibration FAIL: hardFailCount=${wnDataset.hardFailCount}`);
  }
  if (wnDataset.anyWarnCount !== 0) {
    throw new Error(`Calibration FAIL: anyWarnCount=${wnDataset.anyWarnCount}`);
  }
  if (wnDataset.corpusMeanZlWarning) {
    throw new Error(`Calibration FAIL: corpusMeanZlWarning=true (meanZl=${wnDataset.meanZl})`);
  }
  if (!report.quotes.ok) {
    throw new Error(
      `EvidenceQuote FAIL: empty=${report.quotes.totalEmpty}, vi=${report.quotes.totalVietnamese}, nonVerbatim=${report.quotes.totalNonVerbatim}`
    );
  }

  // Also verify fresh AI_EXAM_ANSWER_KEYS loaded by Node matches every explanation.answer on disk
  const freshCheckScript = `
    import fs from 'node:fs';
    import path from 'node:path';
    import { AI_EXAM_ANSWER_KEYS } from './src/lib/ai-exam-answer-keys.ts';
    let checked = 0;
    for (const [id, keyMap] of Object.entries(AI_EXAM_ANSWER_KEYS)) {
      const expl = JSON.parse(fs.readFileSync(path.join('src/server-data/exam-explanations', id + '.json'), 'utf8'));
      for (const [q, ans] of Object.entries(keyMap)) {
        if (expl.questions[q]?.answer !== ans) {
          throw new Error('Fresh key mismatch ' + id + ' Q' + q);
        }
        checked++;
      }
    }
    console.log('FRESH_KEY_CHECK_OK:' + checked);
  `;
  const freshOut = execFileSync(
    process.execPath,
    ['--experimental-strip-types', '-e', freshCheckScript],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  ).trim();
  if (!freshOut.includes('FRESH_KEY_CHECK_OK:2400')) {
    throw new Error(`Fresh key check failed: ${freshOut}`);
  }

  const directQuotes = verifyEvidenceQuotes(REPO_ROOT);
  if (!directQuotes.ok) {
    throw new Error('Direct verifyEvidenceQuotes() returned ok=false');
  }

  console.log('\n=== STRICT SELF-VERIFICATION PASSED ===');
  console.log(`  Printed .tex option parity:   ${verifiedPrinted}/2028 (100%)`);
  console.log(`  Spoken LC script parity:      ${verifiedSpoken}/372  (100%)`);
  console.log(`  Explanation answer parity:    ${verifiedExpl}/2400 (100%)`);
  console.log(`  Evidence quotes verbatim:     ${report.quotes.totalQuestions}/2400 (empty=${report.quotes.totalEmpty}, vi=${report.quotes.totalVietnamese}, nonVerbatim=${report.quotes.totalNonVerbatim})`);
  console.log(`  Calibration WordNest Current: hardFail=${wnDataset.hardFailCount}/24, anyWarn=${wnDataset.anyWarnCount}/24, meanZl=${wnDataset.meanZl.toFixed(2)}% (corpusWarn=${wnDataset.corpusMeanZlWarning})`);
}

main();
