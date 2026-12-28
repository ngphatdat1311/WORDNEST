import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  scanChunkContent,
  scanClientImportGraph,
} from '../scripts/verify-client-bundle-clean.mjs';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/ai-exam-answer-keys.ts';

function makeTempProject(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-bundle-scan-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return root;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FALSE-POSITIVE FIXTURES (FP-1 .. FP-4) — MUST PASS
// ═══════════════════════════════════════════════════════════════════════════════

test('FP-1: API route importing ai-exam-answer-keys.server.ts MUST PASS Layer 1', () => {
  const root = makeTempProject({
    'src/lib/ai-exam-answer-keys.server.ts': 'export const AI_EXAM_ANSWER_KEYS = {};\n',
    'src/app/api/exams/[id]/grade/route.ts':
      "import { AI_EXAM_ANSWER_KEYS } from '@/lib/ai-exam-answer-keys.server';\nexport async function POST() { return Response.json(AI_EXAM_ANSWER_KEYS); }\n",
  });
  try {
    const res = scanClientImportGraph(root);
    assert.equal(res.ok, true);
    assert.equal(res.violations.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('FP-2: use-client module using `import type` from custom-question-bank.server.ts MUST PASS Layer 1', () => {
  const root = makeTempProject({
    'src/lib/custom-question-bank.server.ts': 'export interface BankItem { id: string; }\nexport const CUSTOM_QUESTION_BANK = [];\n',
    'src/components/Panel.tsx':
      "'use client';\nimport type { BankItem } from '@/lib/custom-question-bank.server';\nexport function Panel(x: BankItem) { return x.id; }\n",
  });
  try {
    const res = scanClientImportGraph(root);
    assert.equal(res.ok, true);
    assert.equal(res.violations.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('FP-3: App Router Server Component (no use-client) importing server helper MUST PASS Layer 1', () => {
  const root = makeTempProject({
    'src/lib/ai-exam-answer-keys.server.ts': 'export const keys = {};\n',
    'src/app/sample/page.tsx':
      "import { keys } from '@/lib/ai-exam-answer-keys.server';\nexport default function Page() { return String(Object.keys(keys).length); }\n",
  });
  try {
    const res = scanClientImportGraph(root);
    assert.equal(res.ok, true);
    assert.equal(res.violations.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('FP-4: Clean production client chunk with free metadata (`correctAnswer:""`) MUST PASS Layer 2', () => {
  const cleanChunk =
    'export const spec={id:"toeic-ai-450-t1-lc",title:"WordNest TOEIC 450",correctAnswer:"",hasAnswerKey:false};';
  const violations = scanChunkContent(cleanChunk, 'clean-app.js');
  assert.equal(violations.length, 0);
});

test('FP-5: Known public placement diagnostic items (`pt-*` from placement-test.ts) MUST PASS Layer 2', () => {
  const placementChunk =
    'const P=[{id:"pt-l1",skill:"listening",difficulty:"A2",audioUrl:"/audio/placement-l1.mp3",options:[{id:"A",text:"Two blocks down."},{id:"B",text:"Yes, Monday."},{id:"C",text:"Three dollars."},{id:"D",text:"At seven."}],correctAnswer:"A",explanationVi:\'Câu hỏi "Where..." → A.\'},{id:"pt-g3",skill:"grammar",difficulty:"B2",options:[{id:"A",text:"Although"},{id:"B",text:"Despite"}],correctAnswer:"B",explanationVi:"Despite + N"}];';
  const violations = scanChunkContent(placementChunk, 'placement-chunk.js');
  assert.equal(violations.length, 0);
});

// ═══════════════════════════════════════════════════════════════════════════════
// FALSE-NEGATIVE & ADVERSARIAL FIXTURES (FN-1..2, ADV-1..6) — MUST FAIL
// ═══════════════════════════════════════════════════════════════════════════════

test('FN-1: use-client -> neutral helper -> custom-question-bank.server.ts MUST FAIL Layer 1', () => {
  const root = makeTempProject({
    'src/lib/custom-question-bank.server.ts': 'export const CUSTOM_QUESTION_BANK = [];\n',
    'src/lib/neutral-helper.ts': "export { CUSTOM_QUESTION_BANK } from './custom-question-bank.server';\n",
    'src/components/Leaky.tsx':
      "'use client';\nimport { CUSTOM_QUESTION_BANK } from '@/lib/neutral-helper';\nexport const n = CUSTOM_QUESTION_BANK.length;\n",
  });
  try {
    const res = scanClientImportGraph(root);
    assert.equal(res.ok, false);
    assert.ok(res.violations.some((v) => v.target === 'src/lib/custom-question-bank.server.ts'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('FN-2: use-client dynamic import(@/lib/ai-exam-answer-keys.server) MUST FAIL Layer 1', () => {
  const root = makeTempProject({
    'src/lib/ai-exam-answer-keys.server.ts': 'export const AI_EXAM_ANSWER_KEYS = {};\n',
    'src/components/DynamicLeak.tsx':
      "'use client';\nexport async function load() { return import('@/lib/ai-exam-answer-keys.server'); }\n",
  });
  try {
    const res = scanClientImportGraph(root);
    assert.equal(res.ok, false);
    assert.ok(res.violations.some((v) => v.target === 'src/lib/ai-exam-answer-keys.server.ts'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('ADV-1: Minified LC numeric answer map {1:"B",2:"D",3:"A",4:"C",5:"B"} MUST FAIL Layer 2', () => {
  const violations = scanChunkContent('const k={1:"B",2:"D",3:"A",4:"C",5:"B"};', 'adv1.js');
  assert.ok(violations.some((v) => v.rule === 'NUMERIC_ANSWER_MAP_LEAK'));
});

test("ADV-2: Minified RC numeric answer map {101:'C',102:'A',103:'D',104:'B'} MUST FAIL Layer 2", () => {
  const violations = scanChunkContent("const k={101:'C',102:'A',103:'D',104:'B'};", 'adv2.js');
  assert.ok(violations.some((v) => v.rule === 'NUMERIC_ANSWER_MAP_LEAK'));
});

test('ADV-3: Split letter array ["C","A","D","B","A","C","D","B"].join("") MUST FAIL Layer 2', () => {
  const violations = scanChunkContent(
    'const s=["C","A","D","B","A","C","D","B"].join("");',
    'adv3.js'
  );
  assert.ok(violations.some((v) => v.rule === 'SPLIT_LETTER_ARRAY_LEAK'));
});

function getPaidKeyPrefix(examId: string, startQ: number, len = 12): string {
  const map = AI_EXAM_ANSWER_KEYS[examId];
  let out = '';
  for (let i = 0; i < len; i++) out += map[startQ + i];
  return out;
}

test('ADV-4: Concatenated paid LC key prefix MUST FAIL Layer 2', () => {
  const prefix = getPaidKeyPrefix('toeic-ai-600-t1-lc', 1, 12);
  const violations = scanChunkContent(
    `const s="${prefix.slice(0, 6)}"+"${prefix.slice(6, 12)}";`,
    'adv4.js'
  );
  assert.ok(violations.some((v) => v.rule === 'COMPACT_PAID_KEY_WINDOW_LEAK'));
});

test('ADV-5: atob(...) base64 paid key prefix MUST FAIL Layer 2', () => {
  const b64 = Buffer.from(getPaidKeyPrefix('toeic-ai-600-t1-lc', 1, 12)).toString('base64');
  const violations = scanChunkContent(`const s=atob("${b64}");`, 'adv5.js');
  assert.ok(violations.some((v) => v.rule === 'BASE64_PAID_KEY_LEAK'));
});

test('ADV-6: Single Custom Bank item {id:"bank-food-01",correctAnswer:"B"} MUST FAIL Layer 2', () => {
  const violations = scanChunkContent(
    'const item={id:"bank-food-01",correctAnswer:"B"};',
    'adv6.js'
  );
  assert.ok(violations.some((v) => v.rule === 'CUSTOM_BANK_ITEM_LEAK'));
  assert.ok(violations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));
});

test('ADV-7: Paid exam item {id:"toeic-ai-600-t1-rc",correctAnswer:"C"} MUST FAIL Layer 2', () => {
  const violations = scanChunkContent(
    'const paid={id:"toeic-ai-600-t1-rc",question:101,correctAnswer:"C"};',
    'adv7.js'
  );
  assert.ok(violations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));
});

test('ADV-8: Generic/unclassified non-empty answer and unknown pt-* ID MUST FAIL Layer 2', () => {
  const genericViolations = scanChunkContent(
    'const q={question:42,correctAnswer:"D"};',
    'adv8-generic.js'
  );
  assert.ok(genericViolations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));

  const unknownPtViolations = scanChunkContent(
    'const fake={id:"pt-fake-99",correctAnswer:"A"};',
    'adv8-unknown-pt.js'
  );
  assert.ok(unknownPtViolations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));

  const mismatchedPtViolations = scanChunkContent(
    'const tampered={id:"pt-l1",correctAnswer:"D"};',
    'adv8-tampered-pt.js'
  );
  assert.ok(mismatchedPtViolations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));
});

test('ADV-9: Mixed chunk containing known placement item + paid exam answer MUST FAIL Layer 2', () => {
  const mixedChunk =
    'const P=[{id:"pt-l1",skill:"listening",options:[{id:"A",text:"Ok"}],correctAnswer:"A",explanationVi:"Where"}];' +
    'const leaked={id:"toeic-ai-600-t1-lc",correctAnswer:"B"};';
  const violations = scanChunkContent(mixedChunk, 'adv9-mixed.js');
  assert.ok(violations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));

  const adjacentGenericMixed =
    'const P=[{id:"pt-l1",skill:"listening",correctAnswer:"A"},{q:101,correctAnswer:"C"}];';
  const adjacentViolations = scanChunkContent(adjacentGenericMixed, 'adv9-adjacent.js');
  assert.ok(adjacentViolations.some((v) => v.rule === 'NON_EMPTY_CORRECT_ANSWER'));
});
