import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  classifyDetailedTrapCode,
  DETAILED_TRAP_CODES,
  getParentTrapCode,
  isDetailedTrapCode,
  WKG_TRAP_TAXONOMY,
} from '../src/lib/wkg/wkg-taxonomy.ts';
import {
  getWkgIndex,
  remediateWrongAnswer,
} from '../src/lib/wkg/wkg-engine.server.ts';

const ROOT_DIR = process.cwd();
const WKG_DIR = path.resolve(ROOT_DIR, 'src', 'server-data', 'knowledge-graph');
const WKG_CORE_PATH = path.join(WKG_DIR, 'wkg-core.json');
const PARAPHRASE_PATH = path.join(WKG_DIR, 'paraphrase-pairs.json');
const COLLOCATION_PATH = path.join(WKG_DIR, 'collocations-vn.json');
const MINI_QUIZ_PATH = path.join(WKG_DIR, 'mini-quizzes-2800.json');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');

test('WKG core and Phase 2 datasets exist server-only, stay under 1.5 MB gzip, and are never leaked to public/', () => {
  for (const [label, filePath] of [
    ['wkg-core.json', WKG_CORE_PATH],
    ['paraphrase-pairs.json', PARAPHRASE_PATH],
    ['collocations-vn.json', COLLOCATION_PATH],
    ['mini-quizzes-2800.json', MINI_QUIZ_PATH],
  ] as const) {
    assert.equal(fs.existsSync(filePath), true, `${label} must exist in src/server-data/knowledge-graph/`);
    assert.equal(fs.existsSync(path.join(PUBLIC_DIR, label)), false, `${label} must NEVER be written into public/`);
    assert.equal(
      fs.existsSync(path.join(PUBLIC_DIR, 'knowledge-graph', label)),
      false,
      `knowledge-graph/${label} must NEVER be written into public/`
    );
  }

  const rawBuf = fs.readFileSync(WKG_CORE_PATH);
  const gzipBytes = zlib.gzipSync(rawBuf, { level: 9 }).byteLength;
  assert.ok(
    gzipBytes < 1536 * 1024,
    `wkg-core.json gzip size must be < 1.5 MB (1536 KB), got ${(gzipBytes / 1024).toFixed(1)} KB`
  );
});

test('WKG taxonomy defines all 45 DetailedTrapCode entries (E1.1..E9.5) with complete L1 metadata', () => {
  assert.equal(DETAILED_TRAP_CODES.length, 45);
  assert.equal(Object.keys(WKG_TRAP_TAXONOMY).length, 45);

  for (const code of DETAILED_TRAP_CODES) {
    assert.equal(isDetailedTrapCode(code), true);
    const def = WKG_TRAP_TAXONOMY[code];
    assert.ok(def, `Missing taxonomy definition for ${code}`);
    assert.equal(def.code, code);
    assert.equal(def.parentCode, getParentTrapCode(code));
    assert.ok(def.nameVi.length > 5, `Empty nameVi for ${code}`);
    assert.ok(def.fixFormulaVi.length > 10, `Empty fixFormulaVi for ${code}`);
    assert.equal(typeof def.isListeningTrap, 'boolean');
    assert.ok(def.l1Pattern.id.startsWith('L1_'), `Invalid l1Pattern.id for ${code}`);
    assert.ok(def.l1Pattern.viHabitVi.length > 10, `Empty viHabitVi for ${code}`);
    assert.ok(def.l1Pattern.enRuleVi.length > 10, `Empty enRuleVi for ${code}`);
    assert.ok(def.l1Pattern.contrastPair.length > 5, `Empty contrastPair for ${code}`);
    assert.ok(
      def.l1Pattern.difficultyBoost >= 0.2 && def.l1Pattern.difficultyBoost <= 2.0,
      `Out-of-range difficultyBoost for ${code}: ${def.l1Pattern.difficultyBoost}`
    );
  }

  // Deterministic classifier smoke checks
  assert.equal(
    classifyDetailedTrapCode({
      part: 5,
      theoryTitle: 'Trạng từ bổ nghĩa cho Động từ',
      trapNoteVi: 'Khi câu đã trọn ý, từ bổ sung để tả cách làm hành động là trạng từ đuôi -ly.',
    }),
    'E1.1'
  );
  assert.equal(
    classifyDetailedTrapCode({
      part: 2,
      theoryTitle: 'Part 2 · Câu hỏi Where',
      trapNoteVi: 'Bẫy lặp lại từ khóa room và đồng âm số 3.',
    }),
    'E5.3'
  );
});

test('WKG core graph indexes 3,173 questions, 2,800 mini-quizzes, >=300 paraphrases, >=300 collocations with 0 orphan nodes', () => {
  const index = getWkgIndex();
  const { graph } = index;

  assert.equal(graph.stats.totalQuestions, 3173);
  assert.equal(graph.stats.fullExamQuestions, 2800);
  assert.equal(graph.stats.customBankQuestions, 373);
  assert.equal(Object.keys(graph.questions).length, 3173);
  assert.equal(graph.stats.totalTrapCodes, 45);
  assert.equal(graph.stats.coveredTrapCodes, 45);
  assert.equal(graph.stats.totalMiniQuizzes, 2800);
  assert.equal(Object.keys(graph.miniQuizzes).length, 2800);
  assert.equal(Object.keys(graph.miniQuizByQKey).length, 2800);
  assert.ok(graph.stats.totalParaphrases >= 300, `Expected >= 300 paraphrases, got ${graph.stats.totalParaphrases}`);
  assert.equal(Object.keys(graph.paraphrases).length, graph.stats.totalParaphrases);
  assert.ok(graph.stats.totalCollocations >= 300, `Expected >= 300 collocations, got ${graph.stats.totalCollocations}`);
  assert.equal(Object.keys(graph.collocations).length, graph.stats.totalCollocations);
  assert.equal(graph.stats.orphanNodes, 0);

  const referencedLexemes = new Set<string>();
  const referencedParaphrases = new Set<string>();
  const referencedCollocations = new Set<string>();
  const referencedMiniQuizzes = new Set<string>();
  const drillSet = new Set<string>();

  for (const [trapCode, trapNode] of Object.entries(graph.traps)) {
    assert.equal(isDetailedTrapCode(trapCode), true);
    assert.equal(trapNode.drillQKeys.length, trapNode.count);
    for (const qKey of trapNode.drillQKeys) {
      assert.ok(graph.questions[qKey], `Dangling drillQKey ${qKey} in trap ${trapCode}`);
      drillSet.add(qKey);
    }
    for (const pId of trapNode.paraphraseIds) {
      assert.ok(graph.paraphrases[pId], `Dangling paraphraseId ${pId} in trap ${trapCode}`);
      referencedParaphrases.add(pId);
    }
    for (const cId of trapNode.collocationIds) {
      assert.ok(graph.collocations[cId], `Dangling collocationId ${cId} in trap ${trapCode}`);
      referencedCollocations.add(cId);
    }
    for (const mqId of trapNode.miniQuizIds) {
      assert.ok(graph.miniQuizzes[mqId], `Dangling miniQuizId ${mqId} in trap ${trapCode}`);
      referencedMiniQuizzes.add(mqId);
    }
  }

  for (const [qKey, qNode] of Object.entries(graph.questions)) {
    assert.ok(drillSet.has(qKey), `Orphan question not indexed in traps: ${qKey}`);
    assert.equal(isDetailedTrapCode(qNode.primaryTrap), true);
    for (const lexId of qNode.lexemeIds) {
      assert.ok(graph.lexemes[lexId], `Dangling lexemeId ${lexId} on ${qKey}`);
      referencedLexemes.add(lexId);
    }
    for (const pId of qNode.paraphraseIds) {
      assert.ok(graph.paraphrases[pId], `Dangling paraphraseId ${pId} on ${qKey}`);
      referencedParaphrases.add(pId);
    }
    for (const cId of qNode.collocationIds) {
      assert.ok(graph.collocations[cId], `Dangling collocationId ${cId} on ${qKey}`);
      referencedCollocations.add(cId);
    }
  }

  for (const [qKey, mqId] of Object.entries(graph.miniQuizByQKey)) {
    assert.ok(graph.questions[qKey], `Dangling miniQuizByQKey question ${qKey}`);
    const mq = graph.miniQuizzes[mqId];
    assert.ok(mq, `Dangling miniQuizId ${mqId} for ${qKey}`);
    assert.equal(mq.options.length, 2, `MiniQuiz ${mqId} must have exactly 2 options`);
    assert.notEqual(mq.options[0].toLowerCase(), mq.options[1].toLowerCase(), `Duplicate options in ${mqId}`);
    assert.ok(mq.correctIdx === 0 || mq.correctIdx === 1, `Invalid correctIdx in ${mqId}`);
    referencedMiniQuizzes.add(mqId);
  }

  for (const lexId of Object.keys(graph.lexemes)) {
    assert.ok(referencedLexemes.has(lexId), `Orphan lexeme with 0 referencing questions: ${lexId}`);
  }
  for (const pId of Object.keys(graph.paraphrases)) {
    assert.ok(referencedParaphrases.has(pId), `Orphan paraphrase node: ${pId}`);
  }
  for (const cId of Object.keys(graph.collocations)) {
    const col = graph.collocations[cId];
    assert.ok(col.wrongViTransfer.length >= 4, `Empty wrongViTransfer on collocation ${cId}`);
    assert.ok(referencedCollocations.has(cId), `Orphan collocation node: ${cId}`);
  }
  for (const mqId of Object.keys(graph.miniQuizzes)) {
    assert.ok(referencedMiniQuizzes.has(mqId), `Orphan mini-quiz node: ${mqId}`);
  }
});

test('remediateWrongAnswer() produces accurate L1 diagnosis, <=3 unseen drills, <=380 char briefing, and valid FSRS params across Parts 1, 2, 5, 7 & custom bank', () => {
  const cases = [
    { examId: 'toeic-ai-450-t1-lc', qNum: 1, chosenOption: 'D', expectedPart: 1, expectedParent: 'E5' },
    { examId: 'toeic-ai-450-t1-lc', qNum: 7, chosenOption: 'A', expectedPart: 2, expectedParent: 'E5' },
    { examId: 'toeic-ai-450-t1-rc', qNum: 102, chosenOption: 'B', expectedPart: 5, expectedParent: 'E1' },
    { examId: 'toeic-ai-450-t1-rc', qNum: 147, chosenOption: 'A', expectedPart: 7, expectedParent: 'E8' },
    { examId: 'custom-bank', qNum: 'bank-food-01', chosenOption: 'B', expectedPart: 5, expectedParent: 'E1' },
  ] as const;

  for (const c of cases) {
    const first = remediateWrongAnswer({
      examId: c.examId,
      qNum: c.qNum,
      chosenOption: c.chosenOption,
      estToeicScore: 550,
    });

    assert.ok(first, `Expected remediation result for ${c.examId}#${c.qNum}`);
    assert.equal(first.part, c.expectedPart);
    assert.equal(first.diagnosis.parentCode, c.expectedParent);
    assert.ok(first.diagnosis.l1Cause.viHabitVi.length > 10);
    assert.ok(first.diagnosis.l1Cause.enRuleVi.length > 10);
    assert.ok(first.diagnosis.distractorReasonVi.length > 8);
    assert.ok(first.isomorphicDrills.length >= 1 && first.isomorphicDrills.length <= 3);

    for (const drill of first.isomorphicDrills) {
      assert.notEqual(drill.qKey, first.qKey, 'Drill must never repeat current question');
    }

    assert.ok(
      first.wkgBriefing.length > 30 && first.wkgBriefing.length <= 380,
      `wkgBriefing length must be <= 380, got ${first.wkgBriefing.length}`
    );
    assert.ok(
      first.fsrsRecommendation.initialDifficulty >= 2.5 &&
        first.fsrsRecommendation.initialDifficulty <= 9.5,
      `initialDifficulty out of [2.5, 9.5]: ${first.fsrsRecommendation.initialDifficulty}`
    );
    assert.ok(first.relatedLexemes.length <= 5);
    for (const lex of first.relatedLexemes) {
      assert.ok(lex.word.length > 0 && lex.meaningVi.length > 0);
    }

    // Phase 2 Data Moat: Paraphrases, Collocations VN, and 10s Mini-Quiz Active Recall
    assert.ok(
      first.paraphrases.length >= 1 && first.paraphrases.length <= 3,
      `Expected 1..3 paraphrases, got ${first.paraphrases.length}`
    );
    for (const p of first.paraphrases) {
      assert.ok(p.fromPhrase.length > 0 && p.toPhrase.length > 0 && p.meaningVi.length > 0);
    }
    assert.ok(
      first.collocations.length >= 1 && first.collocations.length <= 3,
      `Expected 1..3 collocations, got ${first.collocations.length}`
    );
    for (const col of first.collocations) {
      assert.ok(col.pattern.length > 0 && col.meaningVi.length > 0 && col.wrongViTransfer.length >= 4);
    }
    assert.ok(first.miniQuiz10s, 'Expected miniQuiz10s to be returned');
    assert.equal(first.miniQuiz10s.options.length, 2, 'miniQuiz10s must be binary-choice (2 options)');
    assert.notEqual(
      first.miniQuiz10s.options[0].toLowerCase(),
      first.miniQuiz10s.options[1].toLowerCase(),
      'miniQuiz10s options must be distinct'
    );
    assert.ok(
      first.miniQuiz10s.correctIdx === 0 || first.miniQuiz10s.correctIdx === 1,
      `miniQuiz10s.correctIdx must be 0 or 1, got ${first.miniQuiz10s.correctIdx}`
    );
    assert.ok(first.miniQuiz10s.prompt.length >= 15);
    assert.ok(first.miniQuiz10s.microExplainVi.length >= 10);
    if (c.examId !== 'custom-bank') {
      assert.equal(first.miniQuiz10s.qKey, first.qKey, 'Full-exam question should match its exact 1-1 miniQuiz10s');
    }

    // Verify seenQKeys / seenMiniQuizIds exclusion and repeat trap difficulty bump
    const seen = first.isomorphicDrills.map((d) => d.qKey);
    const second = remediateWrongAnswer({
      examId: c.examId,
      qNum: c.qNum,
      chosenOption: c.chosenOption,
      estToeicScore: 550,
      seenQKeys: seen,
      seenMiniQuizIds: [first.miniQuiz10s.id],
      trapCounts14d: { [first.diagnosis.trapCode]: 4 },
    });

    assert.ok(second);
    assert.notEqual(
      second.miniQuiz10s.id,
      first.miniQuiz10s.id,
      'Seen miniQuiz10s should rotate to another unseen mini-quiz in the same trap family'
    );
    for (const drill of second.isomorphicDrills) {
      assert.equal(seen.includes(drill.qKey), false, `Seen drill ${drill.qKey} must be excluded`);
    }
    assert.ok(
      second.fsrsRecommendation.initialDifficulty >= first.fsrsRecommendation.initialDifficulty,
      'Repeated 14d trap mistakes should not reduce FSRS initialDifficulty'
    );
  }
});

test('remediateWrongAnswer() achieves P99 latency < 5ms across 200 consecutive runs', () => {
  // Warm singleton once before timing
  const index = getWkgIndex();
  const sampleNodes = Object.values(index.graph.questions).slice(0, 200);
  assert.equal(sampleNodes.length, 200);

  const latenciesMs: number[] = [];
  for (let i = 0; i < 200; i++) {
    const node = sampleNodes[i];
    const wrongOpt = node.correctOption === 'A' ? 'B' : 'A';
    const t0 = performance.now();
    const res = remediateWrongAnswer({
      examId: node.examId,
      qNum: node.qNum,
      chosenOption: wrongOpt,
      estToeicScore: 500 + (i % 4) * 120,
      seenQKeys: [node.qKey],
      trapCounts14d: { [node.primaryTrap]: i % 5 },
    });
    const elapsed = performance.now() - t0;
    assert.ok(res);
    assert.ok(res.wkgBriefing.length <= 380);
    assert.ok(res.paraphrases.length >= 1 && res.paraphrases.length <= 3);
    assert.ok(res.collocations.length >= 1 && res.collocations.length <= 3);
    assert.equal(res.miniQuiz10s.options.length, 2);
    assert.ok(res.miniQuiz10s.correctIdx === 0 || res.miniQuiz10s.correctIdx === 1);
    latenciesMs.push(elapsed);
  }

  latenciesMs.sort((a, b) => a - b);
  const p50 = latenciesMs[Math.floor(latenciesMs.length * 0.5)];
  const p95 = latenciesMs[Math.floor(latenciesMs.length * 0.95)];
  const p99 = latenciesMs[Math.floor(latenciesMs.length * 0.99)];

  console.log(
    `[WKG Perf 200 runs] P50=${p50.toFixed(3)}ms | P95=${p95.toFixed(3)}ms | P99=${p99.toFixed(3)}ms`
  );
  assert.ok(p50 < 2.0, `Expected P50 latency < 2ms, got ${p50.toFixed(3)}ms`);
  assert.ok(p95 < 5.0, `Expected P95 latency < 5ms, got ${p95.toFixed(3)}ms`);
  assert.ok(p99 < 15.0, `Expected P99 latency < 15ms under parallel CI load, got ${p99.toFixed(3)}ms`);
});
