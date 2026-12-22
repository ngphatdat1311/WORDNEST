import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfflineTeachingActions,
  convertRatioToIeltsBand,
  convertRatioToToeicScaled,
  EXAM_CATALOG,
  gradeExamAttempt,
} from '../src/lib/exam-catalog.ts';
import {
  normalizeTextForNaturalSpeech,
  parseBilingualSegments,
  planSpeechChunks,
  stripSpeechMarkup,
} from '../src/lib/bilingual-speech.ts';
import {
  buildCustomPdfExamPaper,
  parseAnswerKeyText,
} from '../src/lib/pdf-exam-storage.ts';
import {
  extractPlainTextFromLatex,
  generateLatexFromExamPaper,
  parseLatexExamDocument,
} from '../src/lib/latex-exam.ts';
import {
  EXAM_RESOURCE_LIBRARY,
  TOEIC_STUDY_ROADMAP,
} from '../src/lib/exam-resource-library.ts';

describe('WordNest Exam Studio Engine (IELTS & TOEIC)', () => {
  it('provides parallel IELTS Academic and TOEIC LR sample exams with anchored sentences', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic');
    const toeic = EXAM_CATALOG.find((e) => e.track === 'toeic_lr');
    assert.ok(ielts, 'IELTS sample exam must exist');
    assert.ok(toeic, 'TOEIC sample exam must exist');
    assert.ok(ielts.questions.length >= 10);
    assert.ok(toeic.questions.length >= 12);
    assert.ok(ielts.passages[0].paragraphs[0].sentences[0].anchorId.length > 0);
    assert.ok(toeic.vocabHighlights.length >= 5);
  });

  it('accurately converts score ratios to IELTS Bands and TOEIC scaled scores', () => {
    assert.equal(convertRatioToIeltsBand(1.0), 9.0);
    assert.equal(convertRatioToIeltsBand(0.75), 7.0);
    assert.equal(convertRatioToIeltsBand(0), 0);
    assert.equal(convertRatioToToeicScaled(1.0), 990);
    assert.equal(convertRatioToToeicScaled(0), 10);
    assert.equal(convertRatioToToeicScaled(0.5) % 5, 0);
  });

  it('grades IELTS gap-fill, TFNG, and MCQ answers and generates skill breakdowns & mistakes', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const answers: Record<string, string> = {};
    for (const q of ielts.questions) {
      answers[q.id] = q.correctAnswer;
    }
    // Intentionally miss Q2 and use uppercase on gap-fill Q8
    answers['ielts-q2'] = 'TRUE';
    answers['ielts-q8'] = '  PARTICULATE ';

    const res = gradeExamAttempt({
      exam: ielts,
      answers,
      mode: 'mock',
      durationSec: 420,
    });
    assert.equal(res.summary.correctCount, ielts.questions.length - 1);
    assert.equal(res.perQuestionCorrect['ielts-q8'], true);
    assert.equal(res.perQuestionCorrect['ielts-q2'], false);
    assert.equal(res.mistakes.length, 1);
    assert.equal(res.mistakes[0].questionId, 'ielts-q2');
    assert.ok(res.summary.scoreLabel.startsWith('Band '));
  });

  it('splits Vietnamese and English speech markup cleanly for bilingual neural TTS', () => {
    const segs = parseBilingualSegments(
      'Đáp án là <en>FALSE</en> vì cụm <en>more than 92 percent thriving</en> trái ngược với câu hỏi!'
    );
    assert.deepEqual(segs, [
      { lang: 'vi', text: 'Đáp án là' },
      { lang: 'en', text: 'FALSE' },
      { lang: 'vi', text: 'vì cụm' },
      { lang: 'en', text: 'more than 92 percent thriving' },
      { lang: 'vi', text: 'trái ngược với câu hỏi!' },
    ]);
    assert.equal(
      stripSpeechMarkup('Chú ý từ <en>However</en> nhé'),
      'Chú ý từ However nhé'
    );
  });

  it('respects Socratic pedagogy (hints without leaking answer) and emits rich on-paper actions in Review mode', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const q2 = ielts.questions.find((q) => q.id === 'ielts-q2')!;

    const socratic = buildOfflineTeachingActions({
      question: q2,
      pedagogy: 'socratic',
      trigger: 'student_ask',
      studentMessage: 'Gợi ý giúp em, đừng nói đáp án!',
      personaId: 'mai',
    });
    assert.ok(socratic.actions.some((a) => a.type === 'highlight'));
    assert.ok(socratic.actions.some((a) => a.type === 'underline'));
    assert.equal(
      socratic.actions.some((a) => a.type === 'circle'),
      false,
      'Socratic hint must NOT circle the final answer'
    );

    const direct = buildOfflineTeachingActions({
      question: q2,
      pedagogy: 'direct',
      trigger: 'review',
      userAnswer: 'TRUE',
      personaId: 'minh',
    });
    assert.ok(direct.actions.some((a) => a.type === 'highlight'));
    assert.ok(direct.actions.some((a) => a.type === 'strikethrough'));
    assert.ok(direct.actions.some((a) => a.type === 'circle'));
    assert.ok(direct.actions.some((a) => a.type === 'theory_card'));
    assert.ok(direct.actions.some((a) => a.type === 'speak'));
  });
});

describe('PDF exam booklet & custom PDF import helpers', () => {
  it('attaches authentic PDF URLs and page mappings to bundled sample exams', () => {
    const pdfExams = EXAM_CATALOG.filter((e) => Boolean(e.pdfUrl));
    assert.ok(pdfExams.length >= 2);
    for (const exam of pdfExams) {
      assert.ok(exam.pdfUrl?.startsWith('/exams/') && exam.pdfUrl.endsWith('.pdf'));
      assert.equal(exam.pdfPageCount, 2);
      for (const q of exam.questions) {
        assert.ok(q.questionPage && q.questionPage >= 1);
        assert.ok(q.evidencePage && q.evidencePage >= 1);
      }
    }
  });

  it('parses numbered, line-by-line, and compact TOEIC answer keys accurately', () => {
    const numbered = parseAnswerKeyText(
      '1. TRUE  2: FALSE  3) NOT GIVEN  4-B  5. particulate',
      10
    );
    assert.equal(numbered[1], 'TRUE');
    assert.equal(numbered[2], 'FALSE');
    assert.equal(numbered[3], 'NOT GIVEN');
    assert.equal(numbered[4], 'B');
    assert.equal(numbered[5], 'particulate');

    const compact = parseAnswerKeyText('ABCD BCDA', 8);
    assert.equal(compact[1], 'A');
    assert.equal(compact[4], 'D');
    assert.equal(compact[5], 'B');
    assert.equal(compact[8], 'A');

    const lines = parseAnswerKeyText('T\nF\nNG\narborists', 4);
    assert.equal(lines[1], 'TRUE');
    assert.equal(lines[2], 'FALSE');
    assert.equal(lines[3], 'NOT GIVEN');
    assert.equal(lines[4], 'arborists');
  });

  it('builds custom PDF exam papers with auto-detected question types and handles unkeyed grading cleanly', () => {
    const paper = buildCustomPdfExamPaper({
      storageId: 'blob_test_1',
      title: 'Cambridge 18 Test 1',
      track: 'ielts_academic',
      durationMin: 20,
      totalQuestions: 4,
      preset: 'auto_from_key',
      answerKeyRaw: '1. TRUE\n2. B\n3. particulate',
      pageCount: 3,
      isScanned: true,
      fileName: 'cam18_t1_scan.pdf',
    });

    assert.equal(paper.isCustomPdf, true);
    assert.equal(paper.pdfIsScanned, true);
    assert.equal(paper.questions[0].type, 'tfng');
    assert.equal(paper.questions[1].type, 'mcq');
    assert.equal(paper.questions[2].type, 'gap_fill');
    assert.equal(paper.questions[3].hasAnswerKey, false);

    // Unkeyed custom PDF should grade cleanly without false mistakes
    const unkeyed = buildCustomPdfExamPaper({
      storageId: 'blob_test_2',
      title: 'TOEIC Scan No Key',
      track: 'toeic_lr',
      durationMin: 30,
      totalQuestions: 3,
      preset: 'mcq_abcd',
      pageCount: 2,
      isScanned: true,
      fileName: 'toeic_scan.pdf',
    });
    const res = gradeExamAttempt({
      exam: unkeyed,
      answers: { [unkeyed.questions[0].id]: 'A', [unkeyed.questions[1].id]: 'C' },
      mode: 'tutor',
      durationSec: 120,
    });
    assert.equal(res.mistakes.length, 0);
    assert.ok(res.summary.scoreLabel.includes('2/3'));
  });

  it('generates and parses structured LaTeX exam papers cleanly for Word-style editing', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const tex = generateLatexFromExamPaper(ielts);
    assert.ok(tex.includes('\\title{'));
    assert.ok(tex.includes('\\paragraph{A}'));
    assert.ok(tex.includes('\\begin{enumerate}'));

    const blocks = parseLatexExamDocument(tex);
    assert.ok(blocks.some((b) => b.kind === 'title'));
    assert.ok(blocks.some((b) => b.kind === 'box'));
    assert.ok(blocks.some((b) => b.kind === 'paragraph' && b.label === 'A'));
    assert.ok(blocks.some((b) => b.kind === 'list' && b.ordered));

    const plain = extractPlainTextFromLatex(tex);
    assert.ok(plain.includes('soaring land prices'));
  });

  it('provides a complete, valid HTTPS curated TOEIC & IELTS resource library with zero duplicate IDs', () => {
    assert.ok(EXAM_RESOURCE_LIBRARY.length >= 55);
    assert.ok(TOEIC_STUDY_ROADMAP.length >= 4);
    const seen = new Set<string>();
    for (const item of EXAM_RESOURCE_LIBRARY) {
      assert.equal(seen.has(item.id), false, `Duplicate resource id: ${item.id}`);
      seen.add(item.id);
      assert.ok(item.url.startsWith('https://'), `Invalid URL: ${item.url}`);
      assert.ok(item.title.trim().length > 2);
    }
    assert.ok(EXAM_RESOURCE_LIBRARY.some((r) => r.id === 'toeic-ets-2026'));
    assert.ok(EXAM_RESOURCE_LIBRARY.some((r) => r.category === 'ielts'));
  });

  it('handles 3-word answer keys, unkeyed after_answer discussion, Reading-only TOEIC 495 scale, and backslash LaTeX escaping', () => {
    const keys = parseAnswerKeyText('1. solar power plants  2. B  3. NOT GIVEN', 5);
    assert.equal(keys[1], 'solar power plants');
    assert.equal(keys[2], 'B');
    assert.equal(keys[3], 'NOT GIVEN');

    const unkeyed = buildCustomPdfExamPaper({
      storageId: 'blob_test_unkeyed',
      title: 'Unkeyed PDF',
      track: 'ielts_academic',
      durationMin: 20,
      totalQuestions: 2,
      preset: 'mcq_abcd',
      pageCount: 1,
      isScanned: false,
      fileName: 'unkeyed.pdf',
    });
    const afterUnkeyed = buildOfflineTeachingActions({
      question: unkeyed.questions[0],
      pedagogy: 'socratic',
      trigger: 'after_answer',
      userAnswer: 'B',
      personaId: 'minh',
    });
    assert.equal(
      afterUnkeyed.actions.some((a) => a.type === 'strikethrough'),
      false,
      'Unkeyed PDF answer must NOT be falsely crossed out as wrong'
    );

    const toeic = EXAM_CATALOG.find((e) => e.track === 'toeic_lr')!;
    const toeicAnswers: Record<string, string> = {};
    for (const q of toeic.questions) toeicAnswers[q.id] = q.correctAnswer;
    const toeicRes = gradeExamAttempt({
      exam: toeic,
      answers: toeicAnswers,
      mode: 'mock',
      durationSec: 300,
    });
    assert.equal(toeicRes.summary.numericScore, 495);
    assert.ok(toeicRes.summary.scoreLabel.includes('/495'));

    const texWithBackslash = generateLatexFromExamPaper({
      ...unkeyed,
      title: 'Cost \\ 50% & Tax',
    });
    assert.ok(texWithBackslash.includes('\\textbackslash{}'));
    assert.equal(texWithBackslash.includes('\\textbackslash\\{\\}'), false);
  });

  it('normalizes TTS punctuation & plans compact fast-start bilingual speech chunks', () => {
    const norm = normalizeTextForNaturalSpeech(
      'Rồi nè — nhìn cụm a ______ breakdown (bảng phân tích chi tiết): **TFNG** Q1 có dễ dính bẫy không?'
    );
    assert.equal(norm.includes('______'), false);
    assert.ok(norm.includes('chỗ trống'));
    assert.equal(norm.includes('**'), false);
    assert.ok(norm.includes('Câu 1'));
    assert.ok(norm.includes('True, False, Not Given'));

    const planned = planSpeechChunks(
      'Rồi nè, mình khoanh vùng trên đề cho bạn rồi đó — Nhìn cụm soaring land prices ở đoạn A coi. <en>mitigate</en> là động từ nhé!'
    );
    assert.ok(planned.length >= 4);
    assert.equal(planned[0].lang, 'vi');
    assert.ok(planned[0].text.length <= 95, `First chunk should stay compact for fast audio start: ${planned[0].text.length}`);
    assert.ok(
      planned.some((c) => c.lang === 'en' && c.text.toLowerCase().includes('soaring land prices')),
      'Untagged inline English phrase should switch cleanly to native English voice'
    );
    assert.ok(
      planned.some((c) => c.lang === 'en' && c.text.toLowerCase().includes('mitigate')),
      'Single-word <en> tag should switch cleanly to native English voice'
    );
    assert.ok(
      planned.some((c) => c.lang === 'vi' && c.text.includes('đoạn A')),
      'Vietnamese phrase with single letter label ("đoạn A") must remain Vietnamese'
    );

    // Ensure unaccented Vietnamese words like "Khoan khoan" are NEVER misclassified as English!
    const vnCheck = planSpeechChunks('Khoan khoan, bình tĩnh nha bạn! Chọn TRUE là dính bẫy nhẹ.');
    assert.equal(vnCheck[0].lang, 'vi', '"Khoan khoan" must stay Vietnamese');
  });

  it('produces distinct context-aware offline mentor answers for different questions without repeating', () => {
    const ielts = EXAM_CATALOG.find((e) => e.track === 'ielts_academic')!;
    const q1 = ielts.questions[0];
    const replies = [
      buildOfflineTeachingActions({
        question: q1,
        pedagogy: 'socratic',
        trigger: 'student_ask',
        studentMessage: 'Chào thầy ơi!',
        vocabHighlights: ielts.vocabHighlights,
      }).summaryText,
      buildOfflineTeachingActions({
        question: q1,
        pedagogy: 'socratic',
        trigger: 'student_ask',
        studentMessage: 'Từ resilience nghĩa là gì vậy thầy?',
        vocabHighlights: ielts.vocabHighlights,
        translatedTerm: { term: 'resilience', vi: 'khả năng phục hồi' },
      }).summaryText,
      buildOfflineTeachingActions({
        question: q1,
        pedagogy: 'socratic',
        trigger: 'student_ask',
        studentMessage: 'Dịch câu này giúp em với',
        translatedPromptVi: 'Rừng thẳng đứng giúp giải quyết giá đất cao.',
      }).summaryText,
      buildOfflineTeachingActions({
        question: q1,
        pedagogy: 'socratic',
        trigger: 'student_ask',
        studentMessage: 'Cho em công thức ngữ pháp câu này',
      }).summaryText,
      buildOfflineTeachingActions({
        question: q1,
        pedagogy: 'socratic',
        trigger: 'student_ask',
        studentMessage: 'Chốt đáp án luôn đi thầy',
      }).summaryText,
    ];
    assert.equal(new Set(replies).size, 5, 'All 5 distinct student questions must get 5 distinct replies');
  });

  it('rejects protocol-relative //evil.com image URLs in LaTeX parser (H8-img)', async () => {
    const { parseLatexExamDocument } = await import('../src/lib/latex-exam.ts');
    const blocks = parseLatexExamDocument(
      '\\documentclass{article}\n\\begin{document}\n\\includegraphics{//evil.com/tracker.png}\n\\includegraphics{/exam-images/ok.jpg}\nText \\includegraphics{//evil.com/inline.png} end.\n\\end{document}'
    );
    const imgBlocks = blocks.filter((b) => b.kind === 'image');
    assert.equal(imgBlocks.length, 1);
    assert.equal(imgBlocks[0].src, '/exam-images/ok.jpg');
    const paraBlock = blocks.find((b) => b.kind === 'paragraph');
    assert.ok(paraBlock && paraBlock.kind === 'paragraph');
    assert.equal(
      paraBlock.inlines.some((n) => n.kind === 'image'),
      false,
      'Inline protocol-relative //evil.com image must be dropped'
    );
  });

  it('grades unkeyed library exams honestly without false 0/100 score (C2)', () => {
    const ielts = EXAM_CATALOG[0];
    const unkeyedExam = {
      ...ielts,
      questions: ielts.questions.map((q) => ({ ...q, correctAnswer: '', hasAnswerKey: false })),
    };
    const res = gradeExamAttempt({
      exam: unkeyedExam,
      answers: { [unkeyedExam.questions[0].id]: 'A' },
      mode: 'tutor',
      durationSec: 90,
    });
    assert.equal(res.summary.unkeyed, true);
    assert.equal(res.summary.answeredCount, 1);
    assert.ok(res.summary.scoreLabel.includes('Chưa có key tự chấm'));
  });

  it('scores TOEIC Listening-only on /495, separates IELTS Listening vs Reading bands, and trims punctuation (H6)', async () => {
    const {
      convertRatioToIeltsBand,
      convertRatioToToeicListeningScaled,
      normalizeExamAnswer,
    } = await import('../src/lib/exam-catalog.ts');
    assert.equal(normalizeExamAnswer('  TRUE.  '), 'true');
    assert.equal(convertRatioToIeltsBand(32 / 40, 'listening'), 7.5);
    assert.equal(convertRatioToIeltsBand(32 / 40, 'reading'), 7.0);
    // ETS Listening curve: 93+/100 reaches 495
    assert.equal(convertRatioToToeicListeningScaled(0.95), 495);

    const toeicSample = EXAM_CATALOG.find((e) => e.track === 'toeic_lr')!;
    const lcOnlyExam = {
      ...toeicSample,
      skill: 'listening' as const,
      questions: toeicSample.questions.slice(0, 4).map((q, idx) => ({
        ...q,
        partLabel: `Part 1 · Listening`,
        correctAnswer: 'A',
        hasAnswerKey: true,
        id: `lc_q_${idx}`,
      })),
    };
    const lcRes = gradeExamAttempt({
      exam: lcOnlyExam,
      answers: { lc_q_0: 'A', lc_q_1: 'A', lc_q_2: 'A', lc_q_3: 'B' },
      mode: 'mock',
      durationSec: 120,
    });
    assert.ok(
      lcRes.summary.scoreLabel.includes('TOEIC Listening') && lcRes.summary.scoreLabel.includes('/495'),
      `Expected TOEIC Listening /495 label, got: ${lcRes.summary.scoreLabel}`
    );
    assert.ok(lcRes.summary.numericScore <= 495);
  });

  it('keeps currency "$50 to $75" as plain text and supports nested lists inside exambox (H8)', async () => {
    const { parseLatexExamDocument } = await import('../src/lib/latex-exam.ts');
    const blocks = parseLatexExamDocument(`
\\documentclass{article}
\\begin{document}
Tickets cost $50 to $75 per person.
\\begin{exambox}[Notice]
Please bring:
\\begin{itemize}
\\item Valid ID
\\item Receipt
\\end{itemize}
\\end{exambox}
\\end{document}
`);
    const para = blocks.find((b) => b.kind === 'paragraph');
    assert.ok(para && para.kind === 'paragraph');
    assert.equal(
      para.inlines.some((n) => n.kind === 'math'),
      false,
      'Currency "$50 to $75" must not be parsed as inline math'
    );
    const box = blocks.find((b) => b.kind === 'box');
    assert.ok(box && box.kind === 'box');
    const nestedList = box.body.find((b) => b.kind === 'list');
    assert.ok(nestedList && nestedList.kind === 'list' && nestedList.items.length === 2);
  });

  it('centers LaTeX AI context window around Q195 and never shreds Vietnamese queries into gibberish (A1)', async () => {
    const { extractQuestionWindowFromLatex } = await import('../src/lib/latex-exam.ts');
    const { extractQueriedEnglishTerm } = await import('../src/lib/exam-catalog.ts');
    const bigTex = `${'A'.repeat(12000)}\n\\item[195.] What is the main purpose of the email?\n\\textbf{(A)} To request a refund\n${'B'.repeat(4000)}`;
    const win = extractQuestionWindowFromLatex(bigTex, 195, 2000);
    assert.ok(win.includes('What is the main purpose of the email?'), 'Window must contain Q195');
    assert.ok(win.includes('To request a refund'), 'Window must contain Q195 options');
    assert.equal(
      extractQueriedEnglishTerm('Đáp án đúng là gì? Nói thẳng ra đi'),
      null,
      'Pure Vietnamese question must NOT be shredded into ASCII consonant gibberish'
    );
    assert.equal(extractQueriedEnglishTerm('Từ "resilience" nghĩa là gì vậy thầy?'), 'resilience');
  });

  it('answers exam overview & time-allocation questions accurately in offline mode without false highlight claims', () => {
    const toeic = EXAM_CATALOG.find((e) => e.track === 'toeic_lr')!;
    const res = buildOfflineTeachingActions({
      question: { ...toeic.questions[0], evidenceQuote: undefined, trapQuote: undefined, partLabel: 'Part 1 · Listening' },
      pedagogy: 'socratic',
      trigger: 'student_ask',
      studentMessage: 'trước khi làm bài thầy giới thiệu với em về đề thi đi, các phần và cách phân bổ thời gian đi thầy',
      examMeta: { title: 'ETS TOEIC 2026 — Listening (LC)', track: 'toeic_lr', skill: 'listening', durationMin: 45, totalQuestions: 100 },
    });
    assert.ok(res.summaryText.includes('Part 1') && res.summaryText.includes('Part 4'), 'Must explain Part 1–4 structure');
    assert.ok(res.summaryText.includes('45 phút'), 'Must include 45-minute pacing');
    assert.equal(res.summaryText.includes('2 vị trí thầy vừa gạch'), false, 'Must not claim nonexistent marks');
  });
});
