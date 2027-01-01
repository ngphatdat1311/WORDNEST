#!/usr/bin/env node
/**
 * WordNest Knowledge Graph (WKG) Offline Compiler.
 *
 * Usage:
 *   node --experimental-strip-types scripts/compile-wkg.mjs
 *
 * Reads:
 *   - 28 static explanation files in src/server-data/exam-explanations/toeic-ai-*.json (2,800 Qs)
 *   - CUSTOM_QUESTION_BANK in src/lib/custom-question-bank.server.ts (373 Qs)
 *
 * Writes:
 *   - Server-only artifact: src/server-data/knowledge-graph/wkg-core.json
 *     (NEVER written to public/)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { CUSTOM_QUESTION_BANK } from '../src/lib/custom-question-bank.server.ts';
import {
  classifyDetailedTrapCode,
  DETAILED_TRAP_CODES,
  getParentTrapCode,
} from '../src/lib/wkg/wkg-taxonomy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const EXPLANATIONS_DIR = path.join(ROOT_DIR, 'src', 'server-data', 'exam-explanations');
const OUTPUT_DIR = path.join(ROOT_DIR, 'src', 'server-data', 'knowledge-graph');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'wkg-core.json');

const OPTION_LETTERS_4 = ['A', 'B', 'C', 'D'];
const OPTION_LETTERS_3 = ['A', 'B', 'C'];

function bandToMidpoint(band) {
  if (band === '450-550') return 500;
  if (band === '600-700') return 650;
  if (band === '750-850') return 800;
  return 920;
}

function inferBandFromExamId(examId) {
  if (examId.includes('-450-')) return '450-550';
  if (examId.includes('-600-')) return '600-700';
  if (examId.includes('-750-')) return '750-850';
  return '850-990';
}

function inferPartFromExamAndNum(examId, qNum) {
  if (examId.endsWith('-lc')) {
    if (qNum <= 6) return 1;
    if (qNum <= 31) return 2;
    if (qNum <= 70) return 3;
    return 4;
  }
  if (qNum <= 130) return 5;
  if (qNum <= 146) return 6;
  return 7;
}

function inferPartFromCustomFormat(format) {
  if (format === 'mini_listening') return 2;
  if (format === 'part6_cloze') return 6;
  if (format === 'part7_mini') return 7;
  return 5;
}

function cleanText(s, maxLen = 220) {
  const normalized = String(s || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`;
}

function normalizeLexemeId(rawWord) {
  const cleaned = String(rawWord || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.replace(/[\s-]+/g, '_');
}

function normalizeIpa(rawIpa) {
  const trimmed = String(rawIpa || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && trimmed.endsWith('/')) return trimmed;
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}/`;
}

/**
 * Splits a Vietnamese `distractorAnalysisVi` paragraph into per-option reasons (A/B/C/D).
 */
function parseDistractorReasons(distractorAnalysisVi, correctOption, part, fallbackTrapNote) {
  const allowedOptions = part === 2 ? OPTION_LETTERS_3 : OPTION_LETTERS_4;
  const raw = String(distractorAnalysisVi || '').replace(/\s+/g, ' ').trim();
  const reasonByOpt = new Map();

  if (raw) {
    // Pattern 1: segment by "(A)", "(B)", "(C)", "(D)" mentions
    const regex = /(?:[Ll]oại\s+)?\(([A-D])\)/g;
    const hits = [];
    let m;
    while ((m = regex.exec(raw)) !== null) {
      hits.push({ opt: m[1], index: m.index, end: m.index + m[0].length });
    }

    for (let i = 0; i < hits.length; i++) {
      const cur = hits[i];
      if (cur.opt === correctOption) continue;
      if (!allowedOptions.includes(cur.opt)) continue;
      const nextStart = i + 1 < hits.length ? hits[i + 1].index : raw.length;
      let snippet = raw.slice(cur.index, nextStart).trim();
      snippet = snippet.replace(/[;,.·\s]+$/g, '').replace(/\s+và\s*$/i, '').trim();
      if (snippet.length >= 8 && !reasonByOpt.has(cur.opt)) {
        reasonByOpt.set(cur.opt, cleanText(snippet, 190));
      }
    }
  }

  const fallback = cleanText(
    fallbackTrapNote || raw || `Phương án nhiễu không khớp ngữ cảnh câu hỏi (đáp án đúng là ${correctOption}).`,
    170
  );

  const result = {};
  for (const opt of allowedOptions) {
    if (opt === correctOption) continue;
    result[opt] = reasonByOpt.get(opt) || fallback;
  }
  return result;
}

function buildCustomBankDistractorReasons(q, part) {
  const allowedOptions = part === 2 ? OPTION_LETTERS_3 : OPTION_LETTERS_4;
  const correctOpt = q.correctAnswer;
  const optTextById = new Map((q.options || []).map((o) => [o.id, o.text]));
  const result = {};
  for (const opt of allowedOptions) {
    if (opt === correctOpt) continue;
    const optText = optTextById.get(opt) || '';
    const baseTrap = cleanText(q.trapNoteVi || q.explanationVi || '', 145);
    result[opt] = optText
      ? cleanText(`Loại (${opt}) "${optText}" — ${baseTrap}`, 190)
      : cleanText(`Loại (${opt}) — ${baseTrap}`, 190);
  }
  return result;
}

async function compileWkg() {
  const t0 = performance.now();

  const explanationFiles = (await fs.readdir(EXPLANATIONS_DIR))
    .filter((f) => /^toeic-ai-.*\.json$/i.test(f))
    .sort();

  /** @type {Record<string, any>} */
  const questions = {};
  /** @type {Record<string, any>} */
  const lexemes = {};
  /** @type {Record<string, { code: string; parentCode: string; count: number; drillQKeys: string[] }>} */
  const traps = {};

  for (const code of DETAILED_TRAP_CODES) {
    traps[code] = {
      code,
      parentCode: getParentTrapCode(code),
      count: 0,
      drillQKeys: [],
    };
  }

  function registerVocabItems(vocabItems) {
    const ids = [];
    const seenLocal = new Set();
    if (!Array.isArray(vocabItems)) return ids;

    for (const item of vocabItems) {
      if (!item || typeof item !== 'object') continue;
      const word = cleanText(item.word, 60);
      const meaningVi = cleanText(item.meaning, 120);
      if (!word || !meaningVi) continue;
      const id = normalizeLexemeId(word);
      if (!id || seenLocal.has(id)) continue;
      seenLocal.add(id);

      const ipa = normalizeIpa(item.phonetic);
      const pos = item.type ? cleanText(item.type, 24) : undefined;

      if (!lexemes[id]) {
        lexemes[id] = {
          id,
          word,
          ipa,
          meaningVi,
          ...(pos ? { pos } : {}),
          qCount: 1,
        };
      } else {
        lexemes[id].qCount += 1;
        if (!lexemes[id].ipa && ipa) lexemes[id].ipa = ipa;
        if (lexemes[id].meaningVi.length < meaningVi.length && meaningVi.length <= 100) {
          lexemes[id].meaningVi = meaningVi;
        }
        if (!lexemes[id].pos && pos) lexemes[id].pos = pos;
      }

      ids.push(id);
    }
    return ids;
  }

  let fullExamCount = 0;
  for (const fileName of explanationFiles) {
    const fullPath = path.join(EXPLANATIONS_DIR, fileName);
    const raw = JSON.parse(await fs.readFile(fullPath, 'utf8'));
    const examId = String(raw.examId || fileName.replace(/\.json$/i, ''));
    const band = inferBandFromExamId(examId);
    const bandMidpoint = bandToMidpoint(band);
    const rawQuestions = raw.questions && typeof raw.questions === 'object' ? raw.questions : {};

    const sortedNums = Object.keys(rawQuestions)
      .map((k) => Number(k))
      .filter((n) => Number.isInteger(n) && n > 0)
      .sort((a, b) => a - b);

    for (const qNum of sortedNums) {
      const entry = rawQuestions[String(qNum)];
      if (!entry || typeof entry !== 'object') continue;
      const part = inferPartFromExamAndNum(examId, qNum);
      const correctOption = ['A', 'B', 'C', 'D'].includes(String(entry.answer || '').toUpperCase())
        ? String(entry.answer).toUpperCase()
        : 'A';

      const primaryTrap = classifyDetailedTrapCode({
        part,
        partLabel: `Part ${part}`,
        theoryTitle: entry.theoryTitle,
        theoryFormula: entry.theoryFormula,
        trapNoteVi: entry.trapNoteVi,
        explanationVi: entry.explanationVi,
        evidenceQuote: entry.evidenceQuote,
      });

      const distractorReasons = parseDistractorReasons(
        entry.distractorAnalysisVi,
        correctOption,
        part,
        entry.trapNoteVi
      );

      const distractors = {};
      for (const [opt, reasonVi] of Object.entries(distractorReasons)) {
        const dTrap = classifyDetailedTrapCode({
          part,
          partLabel: `Part ${part}`,
          theoryTitle: entry.theoryTitle,
          trapNoteVi: entry.trapNoteVi,
          distractorReasonVi: reasonVi,
          explanationVi: entry.explanationVi,
          preferredParent: getParentTrapCode(primaryTrap),
        });
        distractors[opt] = {
          reasonVi,
          trapCode: dTrap,
        };
      }

      const lexemeIds = registerVocabItems(entry.vocabItems);
      const qKey = `${examId}#${qNum}`;

      questions[qKey] = {
        qKey,
        examId,
        qNum,
        source: 'full_exam',
        part,
        band,
        bandMidpoint,
        correctOption,
        primaryTrap,
        theoryTitle: cleanText(entry.theoryTitle || `Part ${part} · Câu ${qNum}`, 90),
        distractors,
        lexemeIds,
      };

      traps[primaryTrap].count += 1;
      traps[primaryTrap].drillQKeys.push(qKey);
      fullExamCount += 1;
    }
  }

  let customBankCount = 0;
  for (let i = 0; i < CUSTOM_QUESTION_BANK.length; i++) {
    const q = CUSTOM_QUESTION_BANK[i];
    const qNum = i + 1;
    const examId = 'custom-bank';
    const part = inferPartFromCustomFormat(q.format);
    const band = q.level || '600-700';
    const bandMidpoint = bandToMidpoint(band);
    const correctOption = q.correctAnswer;

    const primaryTrap = classifyDetailedTrapCode({
      part,
      partLabel: `Part ${part}`,
      grammar: q.grammar,
      topic: q.topic,
      theoryTitle: q.theoryTitle,
      theoryFormula: q.theoryFormula,
      trapNoteVi: q.trapNoteVi,
      explanationVi: q.explanationVi,
      prompt: q.prompt,
      evidenceQuote: q.evidenceQuote,
    });

    const distractorReasons = buildCustomBankDistractorReasons(q, part);
    const distractors = {};
    for (const [opt, reasonVi] of Object.entries(distractorReasons)) {
      distractors[opt] = {
        reasonVi,
        trapCode: primaryTrap,
      };
    }

    const lexemeIds = registerVocabItems(q.vocabItems);
    const qKey = `${examId}#${q.id}`;

    questions[qKey] = {
      qKey,
      examId,
      qNum,
      bankId: q.id,
      source: 'custom_bank',
      part,
      band,
      bandMidpoint,
      correctOption,
      primaryTrap,
      theoryTitle: cleanText(q.theoryTitle || `Part ${part} · ${q.id}`, 90),
      distractors,
      lexemeIds,
    };

    traps[primaryTrap].count += 1;
    traps[primaryTrap].drillQKeys.push(qKey);
    customBankCount += 1;
  }

  // Pre-sort drillQKeys by bandMidpoint ascending, prioritizing standalone custom_bank drills on ties
  for (const code of DETAILED_TRAP_CODES) {
    traps[code].drillQKeys.sort((aKey, bKey) => {
      const a = questions[aKey];
      const b = questions[bKey];
      if (a.bandMidpoint !== b.bandMidpoint) return a.bandMidpoint - b.bandMidpoint;
      if (a.source !== b.source) return a.source === 'custom_bank' ? -1 : 1;
      if (a.part !== b.part) return a.part - b.part;
      return aKey.localeCompare(bKey);
    });
  }

  // Integrity & 0-orphan verification
  const referencedLexemes = new Set();
  const referencedDrills = new Set();
  let orphanQuestions = 0;
  let danglingLexemeRefs = 0;
  let danglingDrillRefs = 0;

  for (const node of Object.values(questions)) {
    if (!traps[node.primaryTrap] || !traps[node.primaryTrap].drillQKeys.includes(node.qKey)) {
      orphanQuestions += 1;
    }
    for (const lexId of node.lexemeIds) {
      if (!lexemes[lexId]) {
        danglingLexemeRefs += 1;
      } else {
        referencedLexemes.add(lexId);
      }
    }
  }

  for (const trap of Object.values(traps)) {
    for (const qKey of trap.drillQKeys) {
      if (!questions[qKey]) danglingDrillRefs += 1;
      referencedDrills.add(qKey);
    }
  }

  const orphanLexemes = Object.keys(lexemes).filter((id) => !referencedLexemes.has(id)).length;
  const unindexedQuestions = Object.keys(questions).filter((k) => !referencedDrills.has(k)).length;
  const totalOrphans = orphanQuestions + orphanLexemes + danglingLexemeRefs + danglingDrillRefs + unindexedQuestions;

  if (totalOrphans > 0) {
    throw new Error(
      `WKG integrity violation: orphanQuestions=${orphanQuestions}, orphanLexemes=${orphanLexemes}, danglingLexemeRefs=${danglingLexemeRefs}, danglingDrillRefs=${danglingDrillRefs}, unindexedQuestions=${unindexedQuestions}`
    );
  }

  const totalQuestions = fullExamCount + customBankCount;
  const coveredTrapCodes = DETAILED_TRAP_CODES.filter((c) => traps[c].count > 0).length;
  const totalLexemes = Object.keys(lexemes).length;

  const payload = {
    version: '1.0.0',
    compiledAt: new Date().toISOString(),
    stats: {
      totalQuestions,
      fullExamQuestions: fullExamCount,
      customBankQuestions: customBankCount,
      totalTrapCodes: DETAILED_TRAP_CODES.length,
      coveredTrapCodes,
      totalLexemes,
      orphanNodes: 0,
    },
    traps,
    lexemes,
    questions,
  };

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const serialized = JSON.stringify(payload);
  await fs.writeFile(OUTPUT_FILE, serialized, 'utf8');

  const rawBytes = Buffer.byteLength(serialized, 'utf8');
  const gzipBytes = zlib.gzipSync(serialized, { level: 9 }).byteLength;
  const elapsedMs = (performance.now() - t0).toFixed(1);

  console.log('=== WordNest Knowledge Graph (WKG) Compiler ===');
  console.log(`Output (server-only): ${path.relative(ROOT_DIR, OUTPUT_FILE)}`);
  console.log(`Total Questions Indexed: ${totalQuestions} (${fullExamCount} full exams + ${customBankCount} custom bank)`);
  console.log(`Trap Codes Covered: ${coveredTrapCodes}/${DETAILED_TRAP_CODES.length}`);
  console.log(`Deduped Lexemes: ${totalLexemes}`);
  console.log(`Raw Size: ${(rawBytes / 1024).toFixed(1)} KB | Gzip Size: ${(gzipBytes / 1024).toFixed(1)} KB`);
  console.log(`Orphan Nodes: 0 (orphanQ=0, orphanLex=0, danglingRefs=0)`);
  console.log(`Compile Time: ${elapsedMs} ms`);
}

compileWkg().catch((err) => {
  console.error('[compile-wkg] FAILED:', err);
  process.exit(1);
});
