#!/usr/bin/env node
/**
 * WordNest Dual-Session Exam Factory — Atomic Teacher-Approved Exam Registrar
 *
 * Enforces the 2-session separation rule: refuses to publish any exam set unless BOTH
 * Session 1 Teacher Review reports (`drafts/<baseId>-lc-teacher-review.md` and
 * `drafts/<baseId>-rc-teacher-review.md`) explicitly declare `APPROVED` without unresolved
 * `CHANGES_REQUESTED`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/register-approved-exam.mjs <baseId>
 *   Example: node --experimental-strip-types scripts/register-approved-exam.mjs toeic-ai-750-t2
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GENERATED_EXAM_REGISTRY } from '../src/lib/generated-exams-registry.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DRAFTS = path.join(ROOT, 'drafts');
const PUBLIC = path.join(ROOT, 'public');
const REGISTRY_PATH = path.join(ROOT, 'src', 'lib', 'generated-exams-registry.ts');

const LEVEL_META = {
  '450-550': {
    label: 'Nền tảng',
    shortLabel: '450–550',
    lcDesc:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    rcDesc:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
  },
  '600-700': {
    label: 'Trung cấp',
    shortLabel: '600–700',
    lcDesc:
      'Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    rcDesc:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
  },
  '750-850': {
    label: 'Khá–Giỏi',
    shortLabel: '750–850',
    lcDesc:
      'Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    rcDesc:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
  },
  '850-990': {
    label: 'Xuất sắc C1',
    shortLabel: '850–990',
    lcDesc:
      'Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    rcDesc:
      'Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
  },
};

function parseBaseId(baseId) {
  const m = /^toeic-ai-(450|600|750|850)-t(\d+)$/.exec(baseId);
  if (!m) {
    throw new Error(`Invalid baseId "${baseId}". Expected format: toeic-ai-(450|600|750|850)-t<N>`);
  }
  const lvlPrefix = m[1];
  const testNumber = Number(m[2]);
  const targetLevel =
    lvlPrefix === '450'
      ? '450-550'
      : lvlPrefix === '600'
        ? '600-700'
        : lvlPrefix === '750'
          ? '750-850'
          : '850-990';
  return { targetLevel, testNumber };
}

function assertTeacherApproved(reviewPath, label) {
  if (!fs.existsSync(reviewPath)) {
    throw new Error(`[GATE BLOCKED] Missing Session 1 Teacher Review report: ${reviewPath}`);
  }
  const txt = fs.readFileSync(reviewPath, 'utf8');
  // Look at final verdict section or last occurrence of APPROVED vs CHANGES_REQUESTED
  const lastApproved = txt.lastIndexOf('APPROVED');
  const lastChanges = txt.lastIndexOf('CHANGES_REQUESTED');
  if (lastApproved < 0) {
    throw new Error(`[GATE BLOCKED] ${label} Teacher Review does not contain APPROVED!`);
  }
  // Allow historical mention of CHANGES_REQUESTED in round 1 if round 2 ends with APPROVED
  if (lastChanges > lastApproved && !/Phán quyết cuối cùng[^\n]*APPROVED/i.test(txt)) {
    throw new Error(`[GATE BLOCKED] ${label} Teacher Review final verdict is still CHANGES_REQUESTED!`);
  }
}

function toCompactKey(answersJson, startNum, count) {
  const map = answersJson.answers || answersJson;
  let out = '';
  for (let i = 0; i < count; i++) {
    const k = String(map[String(startNum + i)] || map[startNum + i] || '').trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(k)) {
      throw new Error(`Invalid or missing answer at Q${startNum + i}: "${k}"`);
    }
    out += k;
  }
  return out;
}

function normalizeWarmup(raw) {
  const bundle = raw.warmup || raw;
  if (!Array.isArray(bundle.vocabHighlights) || bundle.vocabHighlights.length < 12) {
    throw new Error(`Warmup must have >= 12 vocabHighlights (got ${bundle.vocabHighlights?.length})`);
  }
  return {
    topicTags: Array.isArray(bundle.topicTags) && bundle.topicTags.length > 0 ? bundle.topicTags : ['Công sở & Kinh doanh'],
    grammarTags: Array.isArray(bundle.grammarTags) && bundle.grammarTags.length > 0 ? bundle.grammarTags : ['Trọng tâm TOEIC'],
    vocabHighlights: bundle.vocabHighlights,
    preExamStructures: Array.isArray(bundle.preExamStructures) ? bundle.preExamStructures : [],
  };
}

function normalizeExplanations(raw, examId, compactKey, startNum) {
  const qs = raw.questions || raw;
  const out = {};
  for (let i = 0; i < 100; i++) {
    const qNum = startNum + i;
    const item = qs[String(qNum)] || qs[qNum];
    if (!item) throw new Error(`${examId} missing static explanation for Q${qNum}`);
    const expected = compactKey[i];
    if (String(item.answer || expected).toUpperCase() !== expected) {
      throw new Error(`${examId} Q${qNum} explanation answer "${item.answer}" != key "${expected}"`);
    }
    out[String(qNum)] = { ...item, answer: expected };
  }
  return { examId, count: 100, questions: out };
}

function main() {
  const baseId = process.argv[2];
  if (!baseId) {
    console.error('Usage: node --experimental-strip-types scripts/register-approved-exam.mjs <baseId>');
    process.exit(1);
  }

  const { targetLevel, testNumber } = parseBaseId(baseId);
  const meta = LEVEL_META[targetLevel];
  const lcId = `${baseId}-lc`;
  const rcId = `${baseId}-rc`;

  // 1. Enforce Dual-Session Teacher Gate
  assertTeacherApproved(path.join(DRAFTS, `${lcId}-teacher-review.md`), lcId);
  assertTeacherApproved(path.join(DRAFTS, `${rcId}-teacher-review.md`), rcId);
  console.log(`[OK] Session 1 Teacher Gate APPROVED for both ${lcId} & ${rcId}`);

  // 2. Verify cover + 6 Part 1 images (normalize filenames to `${lcId}-q1..6.jpg`)
  const coverRel = `exam-covers/${baseId}.jpg`;
  const coverPath = path.join(PUBLIC, coverRel);
  if (!fs.existsSync(coverPath) || fs.statSync(coverPath).size < 2000) {
    throw new Error(`Missing or invalid cover image: public/${coverRel}`);
  }

  for (let q = 1; q <= 6; q++) {
    const canonical = path.join(PUBLIC, 'exam-images', `${lcId}-q${q}.jpg`);
    const alt = path.join(PUBLIC, 'exam-images', `${baseId}-q${q}.jpg`);
    if (!fs.existsSync(canonical)) {
      if (fs.existsSync(alt)) {
        fs.copyFileSync(alt, canonical);
      } else {
        throw new Error(`Missing Part 1 image: ${canonical}`);
      }
    }
    if (fs.statSync(canonical).size < 10_000) {
      throw new Error(`Part 1 image unexpectedly small: ${canonical}`);
    }
  }

  // 3. Copy & normalize LC + RC LaTeX, Transcript, MP3, Explanations
  let lcTex = fs.readFileSync(path.join(DRAFTS, `${lcId}.tex`), 'utf8');
  // Ensure \includegraphics references canonical `/exam-images/<lcId>-qN.jpg`
  for (let q = 1; q <= 6; q++) {
    lcTex = lcTex.replaceAll(`/exam-images/${baseId}-q${q}.jpg`, `/exam-images/${lcId}-q${q}.jpg`);
  }
  const rcTex = fs.readFileSync(path.join(DRAFTS, `${rcId}.tex`), 'utf8');

  const lcMp3Src = path.join(DRAFTS, `${lcId}.mp3`);
  const lcTrSrc = path.join(DRAFTS, `${lcId}-transcript.json`);
  if (!fs.existsSync(lcMp3Src) || fs.statSync(lcMp3Src).size < 5_000_000) {
    throw new Error(`Missing or too-small LC MP3 audio: ${lcMp3Src}`);
  }
  if (!fs.existsSync(lcTrSrc)) {
    throw new Error(`Missing LC transcript JSON: ${lcTrSrc}`);
  }

  const lcAnswers = JSON.parse(fs.readFileSync(path.join(DRAFTS, `${lcId}-answers.json`), 'utf8'));
  const rcAnswers = JSON.parse(fs.readFileSync(path.join(DRAFTS, `${rcId}-answers.json`), 'utf8'));
  const lcKey = toCompactKey(lcAnswers, 1, 100);
  const rcKey = toCompactKey(rcAnswers, 101, 100);

  const lcExp = normalizeExplanations(
    JSON.parse(fs.readFileSync(path.join(DRAFTS, `${lcId}-explanations.json`), 'utf8')),
    lcId,
    lcKey,
    1
  );
  const rcExp = normalizeExplanations(
    JSON.parse(fs.readFileSync(path.join(DRAFTS, `${rcId}-explanations.json`), 'utf8')),
    rcId,
    rcKey,
    101
  );

  const lcWarmup = normalizeWarmup(JSON.parse(fs.readFileSync(path.join(DRAFTS, `${lcId}-warmup.json`), 'utf8')));
  const rcWarmup = normalizeWarmup(JSON.parse(fs.readFileSync(path.join(DRAFTS, `${rcId}-warmup.json`), 'utf8')));

  fs.mkdirSync(path.join(PUBLIC, 'exams-latex'), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC, 'exams-transcripts'), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC, 'exam-audio'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'src', 'server-data', 'exam-explanations'), { recursive: true });

  fs.writeFileSync(path.join(PUBLIC, 'exams-latex', `${lcId}.tex`), lcTex, 'utf8');
  fs.writeFileSync(path.join(PUBLIC, 'exams-latex', `${rcId}.tex`), rcTex, 'utf8');
  fs.copyFileSync(lcTrSrc, path.join(PUBLIC, 'exams-transcripts', `${lcId}.json`));
  fs.copyFileSync(lcMp3Src, path.join(PUBLIC, 'exam-audio', `${lcId}.mp3`));
  fs.writeFileSync(
    path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${lcId}.json`),
    JSON.stringify(lcExp, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${rcId}.json`),
    JSON.stringify(rcExp, null, 2),
    'utf8'
  );

  // 4. Update src/lib/generated-exams-registry.ts atomically (idempotent upsert)
  const bookGroup = `WordNest TOEIC ${meta.shortLabel} · Bộ ${testNumber}`;
  const lcSpec = {
    id: lcId,
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel,
    bookGroup,
    testNumber,
    title: `${bookGroup} — Listening (LC)`,
    subtitle: `Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level ${meta.shortLabel} ${meta.label} (100 câu · 45 phút)`,
    badge: `WORDNEST · ${meta.shortLabel} LC`,
    durationMin: 45,
    description: meta.lcDesc,
    latexUrl: `/exams-latex/${lcId}.tex`,
    coverImageUrl: `/exam-covers/${baseId}.jpg`,
    audioUrl: `/exam-audio/${lcId}.mp3`,
    transcriptSegmentsUrl: `/exams-transcripts/${lcId}.json`,
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  };
  const rcSpec = {
    id: rcId,
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel,
    bookGroup,
    testNumber,
    title: `${bookGroup} — Reading (RC)`,
    subtitle: `Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level ${meta.shortLabel} ${meta.label} (100 câu · 75 phút)`,
    badge: `WORDNEST · ${meta.shortLabel} RC`,
    durationMin: 75,
    description: meta.rcDesc,
    latexUrl: `/exams-latex/${rcId}.tex`,
    coverImageUrl: `/exam-covers/${baseId}.jpg`,
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  };

  const nextSpecs = GENERATED_EXAM_REGISTRY.specs.filter((s) => s.id !== lcId && s.id !== rcId);
  nextSpecs.push(lcSpec, rcSpec);
  const nextKeys = { ...GENERATED_EXAM_REGISTRY.answerKeys, [lcId]: lcKey, [rcId]: rcKey };
  const nextWarmups = { ...GENERATED_EXAM_REGISTRY.warmups, [lcId]: lcWarmup, [rcId]: rcWarmup };

  const registryFileContent = `import type { AiGeneratedExamSpec } from './ai-generated-exams.ts';
import type { ExamWarmupBundle } from './exam-warmup-data.ts';

/**
 * Auto-managed registry of Teacher-Approved WordNest Exclusive TOEIC Exam Sets (Set #6 → #53+).
 *
 * Every entry here has passed BOTH independent sessions of the Dual-Session Exam Factory:
 * - Session 2 (\`toeic-exam-author\` + \`image-generator\` + \`build-toeic-audio.mjs\`)
 * - Session 1 (\`toeic-master-reviewer\` — Senior TOEIC Teacher Panel \`APPROVED\`)
 *
 * Managed atomically by \`scripts/register-approved-exam.mjs\`.
 */
export interface GeneratedExamRegistryData {
  specs: AiGeneratedExamSpec[];
  answerKeys: Record<string, string>;
  warmups: Record<string, ExamWarmupBundle>;
}

export const GENERATED_EXAM_REGISTRY: GeneratedExamRegistryData = ${JSON.stringify(
    { specs: nextSpecs, answerKeys: nextKeys, warmups: nextWarmups },
    null,
    2
  )};
`;

  fs.writeFileSync(REGISTRY_PATH, registryFileContent, 'utf8');
  const totalSets = 5 + nextSpecs.length / 2;
  console.log(
    `[SUCCESS] Registered ${bookGroup} (${lcId} + ${rcId}). Total exclusive WordNest TOEIC sets now: ${totalSets} (${totalSets * 200} Qs)!`
  );
}

main();
