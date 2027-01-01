import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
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
const WKG_CORE_PATH = path.resolve(ROOT_DIR, 'src', 'server-data', 'knowledge-graph', 'wkg-core.json');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');

test('WKG core artifact exists server-only and is never leaked to public/', () => {
  assert.equal(fs.existsSync(WKG_CORE_PATH), true, 'wkg-core.json must exist in src/server-data/knowledge-graph/');
  assert.equal(
    fs.existsSync(path.join(PUBLIC_DIR, 'wkg-core.json')),
    false,
    'wkg-core.json must NEVER be written into public/'
  );
  assert.equal(
    fs.existsSync(path.join(PUBLIC_DIR, 'knowledge-graph', 'wkg-core.json')),
    false,
    'knowledge-graph/wkg-core.json must NEVER be written into public/'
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

test('WKG core graph indexes exactly 3,173 questions (2,800 full + 373 custom bank) with 0 orphan nodes', () => {
  const index = getWkgIndex();
  const { graph } = index;

  assert.equal(graph.stats.totalQuestions, 3173);
  assert.equal(graph.stats.fullExamQuestions, 2800);
  assert.equal(graph.stats.customBankQuestions, 373);
  assert.equal(Object.keys(graph.questions).length, 3173);
  assert.equal(graph.stats.totalTrapCodes, 45);
  assert.equal(graph.stats.coveredTrapCodes, 45);
  assert.equal(graph.stats.orphanNodes, 0);

  const referencedLexemes = new Set<string>();
  const drillSet = new Set<string>();

  for (const [trapCode, trapNode] of Object.entries(graph.traps)) {
    assert.equal(isDetailedTrapCode(trapCode), true);
    assert.equal(trapNode.drillQKeys.length, trapNode.count);
    for (const qKey of trapNode.drillQKeys) {
      assert.ok(graph.questions[qKey], `Dangling drillQKey ${qKey} in trap ${trapCode}`);
      drillSet.add(qKey);
    }
  }

  for (const [qKey, qNode] of Object.entries(graph.questions)) {
    assert.ok(drillSet.has(qKey), `Orphan question not indexed in traps: ${qKey}`);
    assert.equal(isDetailedTrapCode(qNode.primaryTrap), true);
    for (const lexId of qNode.lexemeIds) {
      assert.ok(graph.lexemes[lexId], `Dangling lexemeId ${lexId} on ${qKey}`);
      referencedLexemes.add(lexId);
    }
  }

  for (const lexId of Object.keys(graph.lexemes)) {
    assert.ok(referencedLexemes.has(lexId), `Orphan lexeme with 0 referencing questions: ${lexId}`);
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

    // Verify seenQKeys exclusion and repeat trap difficulty bump
    const seen = first.isomorphicDrills.map((d) => d.qKey);
    const second = remediateWrongAnswer({
      examId: c.examId,
      qNum: c.qNum,
      chosenOption: c.chosenOption,
      estToeicScore: 550,
      seenQKeys: seen,
      trapCounts14d: { [first.diagnosis.trapCode]: 4 },
    });

    assert.ok(second);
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
    latenciesMs.push(elapsed);
  }

  latenciesMs.sort((a, b) => a - b);
  const p50 = latenciesMs[Math.floor(latenciesMs.length * 0.5)];
  const p95 = latenciesMs[Math.floor(latenciesMs.length * 0.95)];
  const p99 = latenciesMs[Math.floor(latenciesMs.length * 0.99)];

  console.log(
    `[WKG Perf 200 runs] P50=${p50.toFixed(3)}ms | P95=${p95.toFixed(3)}ms | P99=${p99.toFixed(3)}ms`
  );
  assert.ok(p99 < 5.0, `Expected P99 latency < 5ms, got ${p99.toFixed(3)}ms`);
});
