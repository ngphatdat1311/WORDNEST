import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SpeechFirstStreamParser } from '../src/lib/tutor-stream-parser.ts';
import {
  clearGroundingCacheForTests,
  findStaticVocabItem,
  hydrateExamWithOfficialGrounding,
  loadTrustedGroundingPacket,
} from '../src/lib/exam-tutor/grounding-loader.server.ts';
import {
  buildTier0StaticPayload,
  classifyTutorTurnIntent,
  shouldIncludePersonalDb,
} from '../src/lib/exam-tutor/intent-router.server.ts';
import {
  buildVerifiedReplacementReply,
  checkAnswerGuard,
  extractClaimedAnswerLetter,
} from '../src/lib/exam-tutor/answer-guard.server.ts';
import type { ExamPaper, ExamQuestion } from '../src/types/exam.ts';

function createBlindMetaExam(examId = 'toeic-ai-600-t1-rc', questionNumber = 101): ExamPaper {
  const q: ExamQuestion = {
    id: `q${questionNumber}`,
    number: questionNumber,
    partLabel: 'Part 5 · Incomplete Sentences',
    type: 'mcq',
    prompt: 'All department heads must review the quarterly budget proposal before submitting ___ to the finance committee.',
    options: [
      { id: 'A', label: 'A', text: 'their' },
      { id: 'B', label: 'B', text: 'its' },
      { id: 'C', label: 'C', text: 'they' },
      { id: 'D', label: 'D', text: 'it' },
    ],
    correctAnswer: '',
    hasAnswerKey: false,
    skillTags: ['Part 5'],
    socraticHintVi: '',
    explanationVi: '',
  };
  return {
    id: examId,
    track: 'toeic_lr',
    skill: 'reading',
    title: 'WordNest TOEIC 600-700 · Bộ 1 (RC)',
    subtitle: 'Reading 100 câu · 75 phút',
    badge: 'WORDNEST · 600-700 RC',
    durationMin: 75,
    levelLabel: '600-700',
    description: '',
    passages: [],
    questions: [q],
    vocabHighlights: [],
  };
}

describe('Cô My v2 — Trusted Grounding Loader (P0 Fix)', () => {
  it('loads official answer key + 4-layer static explanation and hydrates blind meta exam without mutating input', () => {
    clearGroundingCacheForTests();
    const rawExam = createBlindMetaExam('toeic-ai-600-t1-rc', 101);
    assert.equal(rawExam.questions[0].correctAnswer, '');
    assert.equal(rawExam.questions[0].hasAnswerKey, false);

    const hydrated = hydrateExamWithOfficialGrounding(rawExam, 'toeic-ai-600-t1-rc', 101);
    assert.ok(hydrated.grounding);
    assert.equal(hydrated.grounding.officialAnswer, 'D');
    assert.equal(hydrated.grounding.hasOfficialAnswer, true);
    assert.equal(hydrated.grounding.source, 'server_answer_key_and_explanation');
    assert.ok(hydrated.grounding.staticExplanation?.explanationVi?.includes('it'));

    // Hydrated question has official answer & explanation, original input stays unmutated
    assert.equal(hydrated.question?.correctAnswer, 'D');
    assert.equal(hydrated.question?.hasAnswerKey, true);
    assert.ok((hydrated.question?.explanationVi || '').length > 20);
    assert.equal(rawExam.questions[0].correctAnswer, '');
    assert.equal(rawExam.questions[0].hasAnswerKey, false);

    // LRU cache second read hits immediately and matches static vocab
    const secondRead = loadTrustedGroundingPacket({
      examId: 'toeic-ai-600-t1-rc',
      questionNumber: 101,
    });
    assert.equal(secondRead?.officialAnswer, 'D');
    const vocabHit = findStaticVocabItem(secondRead, 'proposals');
    assert.equal(vocabHit?.word, 'proposal');
  });

  it('rejects path-traversal examIds safely and returns null', () => {
    const packet = loadTrustedGroundingPacket({
      examId: '../../../package',
      questionNumber: 1,
    });
    assert.equal(packet, null);
  });
});

describe('Cô My v2 — 3-Tier Intent Router (0ms Heuristic)', () => {
  const grounding101 = loadTrustedGroundingPacket({
    examId: 'toeic-ai-600-t1-rc',
    questionNumber: 101,
  });
  const baseQuestion = createBlindMetaExam('toeic-ai-600-t1-rc', 101).questions[0];

  it('routes proactive nudges, offline mode, exact static vocab lookup, and basic 1-click explain (no voice) to Tier 0 (0 quota)', () => {
    const proactive = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'proactive_enter',
      questionNumber: 101,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(proactive.tier, 'tier0_instant');
    assert.equal(proactive.maxOutputTokens, 0);

    const vocabTurn = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'proposal nghĩa là gì?',
      questionNumber: 101,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(vocabTurn.tier, 'tier0_instant');
    assert.equal(vocabTurn.intent, 'instant_static_vocab');
    assert.equal(vocabTurn.matchedVocabItem?.word, 'proposal');
    assert.ok(grounding101);
    const vocabPayload = buildTier0StaticPayload({
      decision: vocabTurn,
      question: baseQuestion,
      grounding: grounding101,
      startedAt: Date.now(),
    });
    assert.equal(vocabPayload?.provider, 'tier0-static-vocab');
    assert.ok(vocabPayload?.summaryText.includes('đề xuất'));

    const basicExplain = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Giải thích câu này',
      questionNumber: 101,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(basicExplain.tier, 'tier0_instant');
    assert.equal(basicExplain.intent, 'instant_static_explain');
    const explainPayload = buildTier0StaticPayload({
      decision: basicExplain,
      question: baseQuestion,
      grounding: grounding101,
      startedAt: Date.now(),
    });
    assert.equal(explainPayload?.provider, 'tier0-static-explain');
    assert.ok(explainPayload?.summaryText.includes('(D)'));

    // Security invariant: never reveal answer at Tier 0 when Socratic suppressAnswerReveal is true!
    const socraticBlocked = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Giải thích câu này',
      questionNumber: 101,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: true,
      grounding: grounding101,
    });
    assert.equal(socraticBlocked.tier, 'tier1_flash_lite');
  });

  it('routes grounded wrong-answer diagnosis & follow-ups to Tier 1 Flash Lite with enableThinking=false', () => {
    const wrongAns = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Tại sao mình chọn A lại sai?',
      userAnswer: 'A',
      questionNumber: 101,
      partLabel: 'Part 5',
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: true,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(wrongAns.tier, 'tier1_flash_lite');
    assert.equal(wrongAns.intent, 'diagnose_wrong_answer');
    assert.equal(wrongAns.enableThinking, false);
    assert.ok(wrongAns.maxOutputTokens >= 520 && wrongAns.maxOutputTokens <= 950);
    assert.equal(wrongAns.includePersonalDb, false);

    const followUp = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Cho mình thêm 1 ví dụ ngắn nhé',
      questionNumber: 101,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: true,
      isFollowUpTurn: true,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(followUp.tier, 'tier1_flash_lite');
    assert.equal(followUp.intent, 'followup_chat');
    assert.equal(followUp.enableThinking, false);
    assert.equal(followUp.maxOutputTokens, 520);

    assert.equal(shouldIncludePersonalDb('Trong kho từ của mình có bao nhiêu từ?'), true);
    assert.equal(shouldIncludePersonalDb('Giải thích câu 101 giúp mình'), false);
  });

  it('routes deep profile, audio clip, missing answer key, Part 7 Double/Triple (Q176-200), and deep grammar contrast to Tier 2', () => {
    const part7Double = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Giải thích dẫn chứng chéo câu 185',
      questionNumber: 185,
      partLabel: 'Part 7 · Double Passage',
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: true,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(part7Double.tier, 'tier2_deep_reasoning');
    assert.equal(part7Double.enableThinking, true);
    assert.ok(part7Double.maxOutputTokens >= 1500 && part7Double.maxOutputTokens <= 1800);

    const noKey = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Giải câu này',
      questionNumber: 101,
      isCustomPdf: true,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: false,
      isFollowUpTurn: false,
      suppressAnswerReveal: false,
      grounding: null,
    });
    assert.equal(noKey.tier, 'tier2_deep_reasoning');
    assert.equal(noKey.enableThinking, true);

    const deepContrast = classifyTutorTurnIntent({
      backendMode: 'auto',
      speedProfile: 'fast',
      trigger: 'student_ask',
      studentMessage: 'Phân biệt Despite với Although khác nhau ở điểm nào?',
      questionNumber: 103,
      isCustomPdf: false,
      hasAudioClip: false,
      wantsVoice: false,
      hasReadStaticExplanation: true,
      isFollowUpTurn: true,
      suppressAnswerReveal: false,
      grounding: grounding101,
    });
    assert.equal(deepContrast.tier, 'tier2_deep_reasoning');
    assert.equal(deepContrast.intent, 'deep_contrast');
    assert.equal(deepContrast.enableThinking, true);
  });
});

describe('Cô My v2 — Two-Layer Answer Guard', () => {
  it('extracts explicit answer claims accurately and avoids false positives on distractor explanations', () => {
    assert.equal(extractClaimedAnswerLetter('### Đáp án\n- **Đáp án: (D)**'), 'D');
    assert.equal(extractClaimedAnswerLetter('Câu 101 đáp án đúng là B nhé.'), 'B');
    assert.equal(extractClaimedAnswerLetter('**Vì sao chọn (C):** vì sau giới từ cần V-ing.'), 'C');
    assert.equal(extractClaimedAnswerLetter('Mình chốt ngay phương án (A).'), 'A');
    assert.equal(
      extractClaimedAnswerLetter('Bạn chọn (A) nhưng đáp án chuẩn là (D).'),
      'D'
    );

    // Must NOT false-positive on distractor/negation explanations
    assert.equal(
      extractClaimedAnswerLetter('Tại sao không chọn (A)? Vì "their" là tính từ sở hữu.'),
      null
    );
    assert.equal(
      extractClaimedAnswerLetter('Loại ngay (B) và tránh chọn (C) do sai chủ ngữ.'),
      null
    );
    assert.equal(
      extractClaimedAnswerLetter('Bạn đã chọn (A) vì nhìn nhầm danh từ số nhiều đầu câu.'),
      null
    );
  });

  it('detects answer mismatch only when officialAnswer is valid and !suppressAnswerReveal, and builds verified replacement', () => {
    const mismatch = checkAnswerGuard({
      text: 'Câu này đáp án đúng là (A) nhé.',
      officialAnswer: 'D',
      suppressAnswerReveal: false,
    });
    assert.equal(mismatch.checked, true);
    assert.equal(mismatch.mismatch, true);
    assert.equal(mismatch.claimedAnswer, 'A');

    const suppressed = checkAnswerGuard({
      text: 'Câu này đáp án đúng là (A) nhé.',
      officialAnswer: 'D',
      suppressAnswerReveal: true,
    });
    assert.equal(suppressed.checked, false);
    assert.equal(suppressed.mismatch, false);

    const grounding101 = loadTrustedGroundingPacket({
      examId: 'toeic-ai-600-t1-rc',
      questionNumber: 101,
    });
    assert.ok(grounding101);
    const verified = buildVerifiedReplacementReply({
      questionNumber: 101,
      grounding: grounding101,
      userAnswer: 'A',
      wantsVoice: true,
    });
    assert.equal(verified.officialAnswer, 'D');
    assert.ok(verified.summaryText.includes('(D)'));
    assert.ok(verified.voiceScript.includes('phương án D'));
  });
});

describe('Cô My v2 — SpeechFirstStreamParser (<hook> -> <reply> -> <voice_tail>, wantsVoice=false, V1 compat)', () => {
  it('supports V2 <hook> -> <reply> -> <voice_tail> order cleanly when wantsVoice=true', () => {
    const parser = new SpeechFirstStreamParser({ wantsVoice: true });
    const chunks = [
      '<hook>Câu này chọn phương án D vì <en>proposal</en> là danh từ số ít nhé.</hook>',
      '<reply>### Đáp án\n- **Đáp án: (D)**\n- Cần tân ngữ số ít `it`.</reply>',
      '<voice_tail>Bạn nhớ đừng nhìn nhầm sang <en>department heads</en> ở đầu câu nhé.</voice_tail>',
      '<actions>[{"type":"highlight","anchorId":"q_q101","quote":"budget proposal","color":"gold"}]</actions>',
      '<chips>["Cho mình 1 câu tương tự"]</chips>',
    ];

    const deltas: string[] = [];
    const clauses: string[] = [];
    for (const chunk of chunks) {
      const ev = parser.push(chunk);
      deltas.push(...ev.deltas);
      clauses.push(...ev.clauses);
    }
    const fin = parser.finalize();
    clauses.push(...fin.remainingClauses);

    assert.equal(deltas.join(''), '### Đáp án\n- **Đáp án: (D)**\n- Cần tân ngữ số ít `it`.');
    assert.equal(clauses.length, 2);
    assert.ok(clauses[0].includes('<en>proposal</en>'));
    assert.ok(clauses[1].includes('<en>department heads</en>'));
    assert.ok(fin.voiceScript.includes('<en>proposal</en>'));
    assert.ok(fin.voiceScript.includes('<en>department heads</en>'));
    assert.ok(Array.isArray(fin.actionsRaw) && fin.actionsRaw.length === 1);
    assert.deepEqual(fin.chipsRaw, ['Cho mình 1 câu tương tự']);
  });

  it('streams <reply> immediately with 0 voice clauses when wantsVoice=false', () => {
    const parser = new SpeechFirstStreamParser({ wantsVoice: false });
    const ev1 = parser.push('<reply>### Đáp án: (D)\n');
    const ev2 = parser.push('Dùng tân ngữ số ít it.</reply><actions>[]</actions><chips>["Hỏi tiếp"]</chips>');
    const fin = parser.finalize();

    assert.equal(ev1.deltas.join(''), '### Đáp án: (D)\n');
    assert.equal(ev2.deltas.join(''), 'Dùng tân ngữ số ít it.');
    assert.deepEqual(ev1.clauses, []);
    assert.deepEqual(ev2.clauses, []);
    assert.deepEqual(fin.remainingClauses, []);
    assert.equal(fin.voiceScript, '');
    assert.equal(fin.replyText, '### Đáp án: (D)\nDùng tân ngữ số ít it.');
  });

  it('preserves 100% backwards compatibility with V1 <voice>...</voice><reply>...</reply>', () => {
    const parser = new SpeechFirstStreamParser();
    const ev = parser.push(
      '<voice>Đáp án là D vì <en>proposal</en> là số ít.</voice><reply>### Đáp án: (D)</reply>'
    );
    const fin = parser.finalize();
    const allClauses = [...ev.clauses, ...fin.remainingClauses];

    assert.equal(ev.deltas.join(''), '### Đáp án: (D)');
    assert.equal(allClauses.length, 1);
    assert.ok(allClauses[0].includes('<en>proposal</en>'));
    assert.ok(fin.voiceScript.includes('<en>proposal</en>'));
  });
});
