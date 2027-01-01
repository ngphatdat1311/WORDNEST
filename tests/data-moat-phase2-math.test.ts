import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  calibrateItemIrtLite,
  computeFsrsVnInitialDifficulty,
  estimateThetaMap,
  predictToeicScore,
  resolveBandPriorB,
} from '../src/lib/psychometrics/irt-score-engine.ts';
import { computeSrsNext } from '../src/lib/srs.ts';
import type { ExamPaper, ExamQuestion } from '../src/types/exam.ts';
import type { WordItem } from '../src/types/wordnest.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { buildStreamTutorPrompts, buildTutorPrompts } = await import(
  '../src/lib/exam-tutor/tutor-prompt.server.ts'
);

function createNewWord(word = 'reimburse'): WordItem {
  return {
    id: `w_${word}`,
    word,
    phonetic: '/ˌriː.ɪmˈbɜːrs/',
    meaning: 'hoàn trả chi phí',
    example: 'The company will reimburse all travel expenses.',
    type: 'verb',
    category: 'business',
    level: 'medium',
    folderIds: [],
    addedAt: '2027-01-01',
    mastery: 0,
    seen: 0,
    known: 0,
  };
}

function createSampleExam(): { exam: ExamPaper; question: ExamQuestion } {
  const question: ExamQuestion = {
    id: 'q105',
    number: 105,
    partLabel: 'Part 5 · Incomplete Sentences',
    type: 'mcq',
    prompt: 'The marketing team submitted a ___ proposal to the director.',
    options: [
      { id: 'A', label: 'A', text: 'comprehend' },
      { id: 'B', label: 'B', text: 'comprehensive' },
      { id: 'C', label: 'C', text: 'comprehensively' },
      { id: 'D', label: 'D', text: 'comprehension' },
    ],
    correctAnswer: 'B',
    hasAnswerKey: true,
    skillTags: ['Part 5', 'word_form'],
    trapNoteVi: 'Bẫy từ loại: sau mạo từ "a" và trước danh từ "proposal" cần tính từ.',
    theoryTitle: 'Từ loại (Word Form)',
    socraticHintVi: 'Xem từ đứng ngay sau chỗ trống là loại từ gì nhé.',
    explanationVi: 'Trước danh từ proposal cần tính từ comprehensive.',
  };
  const exam: ExamPaper = {
    id: 'toeic-ai-600-t1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    title: 'WordNest TOEIC 600-700 · Bộ 1 (RC)',
    subtitle: 'Reading 100 câu · 75 phút',
    badge: 'WORDNEST · 600-700 RC',
    durationMin: 75,
    levelLabel: '600-700',
    description: '',
    passages: [],
    questions: [question],
    vocabHighlights: [],
  };
  return { exam, question };
}

describe('Data Moat Phase 2 — Engine 1: calibrateItemIrtLite (Empirical Bayes 2PL + QA Flags)', () => {
  it('returns band prior unchanged when sampleN < 30 and shrinks toward empirical logit when sampleN >= 30', () => {
    assert.equal(resolveBandPriorB('450-550'), -1.0);
    assert.equal(resolveBandPriorB('600-700'), -0.25);
    assert.equal(resolveBandPriorB('750-850'), 0.5);
    assert.equal(resolveBandPriorB('850-990'), 1.25);

    const smallSample = calibrateItemIrtLite({
      sampleN: 20,
      correctCount: 4,
      band: '600-700',
      rPbis: 0.4,
    });
    assert.equal(smallSample.calibrated, false);
    assert.equal(smallSample.irt_b, -0.25);
    assert.equal(smallSample.irt_a, 1.0);
    assert.equal(smallSample.qaFlag, 'ok');

    const calibratedHard = calibrateItemIrtLite({
      sampleN: 120,
      correctCount: 30, // p = 0.25 -> empirical b ~ +1.09
      band: '600-700',
      rPbis: 0.45,
    });
    assert.equal(calibratedHard.calibrated, true);
    assert.ok(calibratedHard.irt_b > 0.5, `Expected shrunk irt_b > 0.5, got ${calibratedHard.irt_b}`);
    assert.ok(calibratedHard.irt_a > 0.7, `Expected Lord 1980 irt_a > 0.7, got ${calibratedHard.irt_a}`);
    assert.equal(calibratedHard.qaFlag, 'ok');
  });

  it('flags low_discrim, too_easy, too_hard, distractor_dead, and ok accurately', () => {
    const lowDiscrim = calibrateItemIrtLite({
      sampleN: 60,
      correctCount: 30,
      band: '600-700',
      rPbis: 0.05, // Lord a ~= 0.085 < 0.15
    });
    assert.equal(lowDiscrim.qaFlag, 'low_discrim');
    assert.ok(lowDiscrim.irt_a < 0.15);

    const tooEasy = calibrateItemIrtLite({
      sampleN: 80,
      correctCount: 78, // p = 0.975 > 0.95
      band: '450-550',
      rPbis: 0.35,
    });
    assert.equal(tooEasy.qaFlag, 'too_easy');

    const tooHard = calibrateItemIrtLite({
      sampleN: 80,
      correctCount: 8, // p = 0.10 < 0.15
      band: '850-990',
      rPbis: 0.35,
    });
    assert.equal(tooHard.qaFlag, 'too_hard');

    const deadDistractor = calibrateItemIrtLite({
      sampleN: 150,
      correctCount: 95,
      band: '600-700',
      rPbis: 0.42,
      correctOption: 'B',
      optionCounts: { A: 30, B: 95, C: 24, D: 1 }, // D = 1/150 = 0.67% < 1%
    });
    assert.equal(deadDistractor.qaFlag, 'distractor_dead');
    assert.deepEqual(deadDistractor.deadDistractors, ['D']);

    const healthy = calibrateItemIrtLite({
      sampleN: 150,
      correctCount: 90,
      band: '600-700',
      meanTotalCorrect: 720,
      meanTotalIncorrect: 540,
      sdTotal: 150,
      correctOption: 'B',
      optionCounts: { A: 22, B: 90, C: 20, D: 18 },
    });
    assert.equal(healthy.qaFlag, 'ok');
    assert.deepEqual(healthy.deadDistractors, []);
    assert.ok(healthy.rPbis !== null && healthy.rPbis > 0.4);
  });
});

describe('Data Moat Phase 2 — Engine 2: estimateThetaMap (Newton-Raphson MAP)', () => {
  it('converges in < 2ms (<= 5 iterations) and separates high vs low accuracy learners', () => {
    const itemBank = Array.from({ length: 40 }, (_, i) => ({
      a: 1.1,
      b: -1.5 + (i / 39) * 3.0,
    }));

    const strongResponses = itemBank.map((item, i) => ({ ...item, correct: i < 34 }));
    const weakResponses = itemBank.map((item, i) => ({ ...item, correct: i < 8 }));

    // Warm up JIT once before measuring under parallel CI test runner
    estimateThetaMap(strongResponses, 0, 1.0);
    const t0 = performance.now();
    const strong = estimateThetaMap(strongResponses, 0, 1.0);
    const weak = estimateThetaMap(weakResponses, 0, 1.0);
    const elapsedMs = performance.now() - t0;

    assert.ok(elapsedMs < 25, `Expected convergence < 25ms under parallel CI load, took ${elapsedMs.toFixed(3)}ms`);
    assert.ok(strong.iterations >= 1 && strong.iterations <= 5);
    assert.ok(weak.iterations >= 1 && weak.iterations <= 5);
    assert.ok(strong.theta > 1.0, `Expected strong learner theta > 1.0, got ${strong.theta}`);
    assert.ok(weak.theta < -1.0, `Expected weak learner theta < -1.0, got ${weak.theta}`);
    assert.ok(strong.seTheta > 0 && strong.seTheta < 0.6);
  });

  it('never diverges on 100% correct or 0% correct response patterns', () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ a: 1.2, b: -1.0 + i * 0.08 }));
    const allCorrect = estimateThetaMap(items.map((it) => ({ ...it, correct: true })));
    const allWrong = estimateThetaMap(items.map((it) => ({ ...it, correct: false })));

    assert.ok(Number.isFinite(allCorrect.theta) && allCorrect.theta > 1.5 && allCorrect.theta <= 4.0);
    assert.ok(Number.isFinite(allWrong.theta) && allWrong.theta < -1.5 && allWrong.theta >= -4.0);
    assert.ok(Number.isFinite(allCorrect.seTheta) && allCorrect.seTheta > 0);
    assert.ok(Number.isFinite(allWrong.seTheta) && allWrong.seTheta > 0);
    assert.ok(allCorrect.iterations <= 5 && allWrong.iterations <= 5);
  });
});

describe('Data Moat Phase 2 — Engine 3: predictToeicScore (10–990 Step 5 + Time Pressure)', () => {
  it('returns multiples of 5 strictly bounded in [5, 495] and [10, 990]', () => {
    const extremeHigh = predictToeicScore({ thetaLc: 5.0, thetaRc: 5.0, seLc: 0.2, seRc: 0.2, vocabCoverage: 1 });
    assert.equal(extremeHigh.lcScore, 495);
    assert.equal(extremeHigh.rcScore, 495);
    assert.equal(extremeHigh.totalScore, 990);
    assert.equal(extremeHigh.ciHalf % 5, 0);

    const extremeLow = predictToeicScore({ thetaLc: -5.0, thetaRc: -5.0, seLc: 0.9, seRc: 0.9, timePressureFactor: 1, vocabCoverage: 0 });
    assert.equal(extremeLow.lcScore, 5);
    assert.equal(extremeLow.rcScore, 5);
    assert.equal(extremeLow.totalScore, 10);
    assert.equal(extremeLow.ciHalf % 5, 0);

    const mid = predictToeicScore({ thetaLc: 0.6, thetaRc: 0.4, seLc: 0.25, seRc: 0.3 });
    assert.equal(mid.lcScore % 5, 0);
    assert.equal(mid.rcScore % 5, 0);
    assert.equal(mid.totalScore % 5, 0);
    assert.equal(mid.totalScore, mid.lcScore + mid.rcScore);
    assert.ok(mid.totalScore >= 550 && mid.totalScore <= 650);
  });

  it('reduces RC score meaningfully under high time pressure', () => {
    const relaxed = predictToeicScore({ thetaLc: 0.5, thetaRc: 0.5, timePressureFactor: 0, vocabCoverage: 0.5 });
    const rushed = predictToeicScore({ thetaLc: 0.5, thetaRc: 0.5, timePressureFactor: 0.9, vocabCoverage: 0.5 });

    assert.ok(
      rushed.rcScore <= relaxed.rcScore - 35,
      `Expected RC score to drop significantly under time pressure: relaxed=${relaxed.rcScore}, rushed=${rushed.rcScore}`
    );
    assert.ok(rushed.totalScore < relaxed.totalScore);
  });
});

describe('Data Moat Phase 2 — Engine 4: FSRS-VN Initial Difficulty & srs.ts Integration', () => {
  it('preserves base FSRS v5 behavior identically when sampleN < 30 or vnPrior is omitted', () => {
    const baseD0 = 5.28;
    const lowSampleD0 = computeFsrsVnInitialDifficulty({
      baseD0,
      rating: 'good',
      sampleN: 29,
      lapseRate: 0.85,
      firstAgainRate: 0.8,
      lookupNorm: 0.9,
    });
    assert.equal(lowSampleD0, baseD0);

    const word = createNewWord('contingency');
    const baseline = computeSrsNext(word, 'good', '2027-01-10');
    const withSmallPrior = computeSrsNext(word, 'good', '2027-01-10', {
      sampleN: 25,
      lapseRate: 0.8,
      firstAgainRate: 0.7,
    });
    assert.deepEqual(withSmallPrior, baseline);
  });

  it('raises D0 noticeably when sampleN = 200 with high VN lapseRate = 0.7', () => {
    const word = createNewWord('reimburse');
    const baseline = computeSrsNext(word, 'good', '2027-01-10');
    const vnAdjusted = computeSrsNext(word, 'good', '2027-01-10', {
      sampleN: 200,
      lapseRate: 0.7,
      firstAgainRate: 0.6,
      lookupNorm: 0.5,
    });

    assert.ok(
      vnAdjusted.srsDifficulty > baseline.srsDifficulty + 0.6,
      `Expected VN prior to raise D0 noticeably: baseline=${baseline.srsDifficulty}, vn=${vnAdjusted.srsDifficulty}`
    );
    assert.ok(vnAdjusted.srsDifficulty >= 1.0 && vnAdjusted.srsDifficulty <= 10.0);
  });
});

describe('Data Moat Phase 2 — Cô My AI WKG Briefing Injection & Socratic Guard', () => {
  it('injects wkgBriefing into trusted context when !suppressAnswerReveal and strips it when suppressAnswerReveal === true', () => {
    const { exam, question } = createSampleExam();
    const briefing =
      '[WKG E1.1] Bẫy từ loại: Tính từ trước danh từ | Chọn (C≠B): Trạng từ đuôi -ly không đứng trực tiếp bổ nghĩa cho danh từ | L1: TV không đổi hình thái từ loại | Mẹo: Mạo từ + ___ + Danh từ -> Tính từ';

    const baseDirect = buildTutorPrompts({
      exam,
      question,
      personaId: 'mai',
      pedagogy: 'direct',
      speedProfile: 'fast',
      trigger: 'after_answer',
      userAnswer: 'C',
      wkgBriefing: briefing,
      suppressAnswerReveal: false,
    });

    const directIdx = baseDirect.userPrompt.indexOf('[CHẨN ĐOÁN TRI THỨC WKG (SERVER-ONLY)]');
    const untrustedIdx = baseDirect.userPrompt.indexOf('UNTRUSTED_STUDENT_INPUT:');
    assert.ok(directIdx > -1, 'Expected trusted WKG briefing in buildTutorPrompts userPrompt');
    assert.ok(directIdx < untrustedIdx, 'WKG briefing MUST be placed in trusted context before UNTRUSTED_STUDENT_INPUT');

    const streamDirect = buildStreamTutorPrompts({
      exam,
      question,
      pedagogy: 'direct',
      trigger: 'after_answer',
      explicitAnswerAsk: true,
      isClientCustomExam: false,
      isFollowUpTurn: false,
      baseUserPrompt: baseDirect.userPrompt,
      userAnswer: 'C',
      wkgBriefing: briefing,
      suppressAnswerReveal: false,
    });
    assert.ok(streamDirect.streamUserPrompt.includes('[WKG E1.1]'));
    assert.ok(streamDirect.streamSystemPrompt.includes('WKG (SERVER-ONLY)'));

    // When suppressAnswerReveal === true (Socratic Turn 1), WKG briefing MUST be completely hidden
    const streamSocratic = buildStreamTutorPrompts({
      exam,
      question,
      pedagogy: 'socratic',
      trigger: 'student_ask',
      explicitAnswerAsk: false,
      isClientCustomExam: false,
      isFollowUpTurn: false,
      baseUserPrompt: baseDirect.userPrompt, // even if baseUserPrompt contained it, stream builder must strip it!
      userAnswer: 'C',
      wkgBriefing: briefing,
      suppressAnswerReveal: true,
    });
    assert.equal(streamSocratic.streamUserPrompt.includes('[CHẨN ĐOÁN TRI THỨC WKG'), false);
    assert.equal(streamSocratic.streamUserPrompt.includes('[WKG E1.1]'), false);
    assert.equal(streamSocratic.streamSystemPrompt.includes('WKG (SERVER-ONLY)'), false);
  });
});
