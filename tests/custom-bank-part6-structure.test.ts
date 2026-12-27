import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM_QUESTION_BANK,
  VOCAB_TOPICS,
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
  previewCustomExam,
} from '../src/lib/custom-question-bank.ts';
import { generateLatexFromExamPaper } from '../src/lib/latex-exam.ts';
import { VIETNAMESE_CHAR_RE } from '../scripts/verify-toeic-validity.mjs';
import type { AiExamTargetLevel } from '../src/types/exam.ts';

const ALL_LEVELS: readonly AiExamTargetLevel[] = [
  '450-550',
  '600-700',
  '750-850',
  '850-990',
];

describe('MR-21: Custom Bank Part 6 Stage 1 Structural Remediation', () => {
  it('structures 100% of part6_cloze items into coherent atomic 4-blank multi-sentence workplace passages', () => {
    const p6Items = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'part6_cloze');
    assert.ok(p6Items.length >= 44, `Expected >= 44 Part 6 items, got ${p6Items.length}`);
    assert.equal(p6Items.length % 4, 0, 'Total Part 6 items must be an exact multiple of 4');

    const byPassage = new Map<string, typeof p6Items>();
    for (const q of p6Items) {
      assert.ok(q.passageId, `${q.id} must have a passageId`);
      assert.ok(
        Array.isArray(q.passageParagraphs) && q.passageParagraphs.length >= 2,
        `${q.id} must have multi-paragraph passageParagraphs`
      );
      assert.ok(q.passageTitle && q.passageTitle.trim().length > 5, `${q.id} needs passageTitle`);
      assert.ok(q.evidenceQuote && q.evidenceQuote.trim().length > 10, `${q.id} needs evidenceQuote`);
      assert.equal(
        VIETNAMESE_CHAR_RE.test(q.evidenceQuote || ''),
        false,
        `${q.id} evidenceQuote must be verbatim English without Vietnamese chars`
      );
      const list = byPassage.get(q.passageId) || [];
      list.push(q);
      byPassage.set(q.passageId, list);
    }

    assert.equal(byPassage.size, 12, 'Expected 12 atomic 4-blank Part 6 passages');

    for (const [passageId, blanks] of byPassage.entries()) {
      assert.equal(blanks.length, 4, `${passageId} must have exactly 4 linked blanks`);
      const fullText = (blanks[0].passageParagraphs || []).join(' ');
      // Every passage must contain connected workplace prose (3–5+ sentences) and all 4 blank markers [1]..[4]
      for (const n of [1, 2, 3, 4]) {
        assert.ok(
          fullText.includes(`[${n}] ______`),
          `${passageId} passage text must contain blank marker [${n}] ______`
        );
      }
      const sentenceCount = fullText
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 12).length;
      assert.ok(
        sentenceCount >= 4,
        `${passageId} must contain multi-sentence workplace prose (>= 4 sentences), got ${sentenceCount}`
      );
      // All 4 blanks in a passage share identical level, topic, and passageParagraphs
      for (const b of blanks) {
        assert.equal(b.level, blanks[0].level);
        assert.equal(b.topic, blanks[0].topic);
        assert.deepEqual(b.passageParagraphs, blanks[0].passageParagraphs);
      }
    }
  });

  it('covers all 4 proficiency levels (2-3 passages / 8-12 Qs each) and all 6 vocabulary topics', () => {
    const p6Items = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'part6_cloze');
    const levelPassages = new Map<string, Set<string>>();
    const topicPassages = new Map<string, Set<string>>();

    for (const q of p6Items) {
      if (!levelPassages.has(q.level)) levelPassages.set(q.level, new Set());
      levelPassages.get(q.level)!.add(q.passageId!);
      if (!topicPassages.has(q.topic)) topicPassages.set(q.topic, new Set());
      topicPassages.get(q.topic)!.add(q.passageId!);
    }

    for (const lvl of ALL_LEVELS) {
      const count = levelPassages.get(lvl)?.size || 0;
      assert.ok(
        count >= 2 && count <= 3,
        `Level ${lvl} must have 2-3 Part 6 passages (8-12 Qs), got ${count}`
      );
    }

    for (const topic of VOCAB_TOPICS) {
      const count = topicPassages.get(topic.id)?.size || 0;
      assert.ok(count >= 2, `Topic ${topic.id} must have >= 2 Part 6 passages, got ${count}`);
    }
  });

  it('selects Part 6 passages atomically (never splitting a blank) and respects levelFilter without silent drop', () => {
    for (const lvl of ALL_LEVELS) {
      for (const reqCount of [8, 12]) {
        const preview = previewCustomExam({
          mode: 'random',
          topics: [],
          grammars: [],
          levelFilter: lvl,
          formatFilter: 'part6_cloze',
          questionCount: reqCount,
          seed: 20261227,
        });
        assert.equal(
          preview.totalSelected,
          reqCount,
          `Part 6 level=${lvl} count=${reqCount} should select exact ${reqCount} Qs`
        );
        // Every question must strictly match the requested levelFilter (no silent filter drop!)
        for (const q of preview.selectedQuestions) {
          assert.equal(q.level, lvl, `Level filter ${lvl} was silently dropped for ${q.id}`);
          assert.equal(q.format, 'part6_cloze');
        }
        // Every passage present must have ALL 4 blanks intact
        const countsByPid = new Map<string, number>();
        for (const q of preview.selectedQuestions) {
          countsByPid.set(q.passageId!, (countsByPid.get(q.passageId!) || 0) + 1);
        }
        for (const [pid, cnt] of countsByPid.entries()) {
          assert.equal(cnt, 4, `Passage ${pid} was split (only ${cnt} blanks selected)`);
        }
      }
    }

    // Mixed mode ('all') with arbitrary counts (10, 15) must also NEVER split a Part 6 passage
    for (const seed of [101, 202, 303, 404, 505]) {
      const mixed = previewCustomExam({
        mode: 'random',
        topics: [],
        grammars: [],
        levelFilter: 'all',
        formatFilter: 'all',
        questionCount: 15,
        seed,
      });
      assert.equal(mixed.totalSelected, 15);
      const p6Counts = new Map<string, number>();
      for (const q of mixed.selectedQuestions) {
        if (q.format === 'part6_cloze' && q.passageId) {
          p6Counts.set(q.passageId, (p6Counts.get(q.passageId) || 0) + 1);
        }
      }
      for (const [pid, cnt] of p6Counts.entries()) {
        assert.equal(cnt, 4, `Mixed mode seed=${seed} split Part 6 passage ${pid} into ${cnt} blanks`);
      }
    }
  });

  it('renders dynamic "Part 6" vs "Part 7" passage labels in assembled papers and LaTeX output', () => {
    const p6Paper = assembleCustomExamPaper({
      mode: 'market',
      topics: ['dining_food', 'office_hr'],
      grammars: [],
      levelFilter: 'all',
      formatFilter: 'part6_cloze',
      questionCount: 8,
      seed: 42,
    });
    assert.equal(p6Paper.passages.length, 2);
    assert.equal(p6Paper.questions.length, 8);
    for (const p of p6Paper.passages) {
      assert.match(p.label, /· Part 6$/, `Part 6 passage must render "Part 6", got ${p.label}`);
      assert.doesNotMatch(p.label, /Part 7/, 'Part 6 passage must never hardcode "Part 7"');
    }
    const tex6 = generateLatexFromExamPaper(p6Paper);
    assert.ok(tex6.includes('ĐOẠN 1 · PART 6'));

    const p7Paper = assembleCustomExamPaper({
      mode: 'random',
      topics: [],
      grammars: [],
      levelFilter: 'all',
      formatFilter: 'part7_mini',
      questionCount: 6,
      seed: 42,
    });
    assert.ok(p7Paper.passages.length >= 1);
    for (const p of p7Paper.passages) {
      assert.match(p.label, /· Part 7$/, `Part 7 passage must render "Part 7", got ${p.label}`);
    }
  });

  it('keeps Part 6 passages atomic even when triggered via assembleMistakeDrillPaper', () => {
    const drill = assembleMistakeDrillPaper(
      [
        {
          id: 'm1',
          examId: 'wn-custom-1',
          examTitle: 'Custom',
          track: 'toeic_lr',
          questionId: 'wn-custom-1__bank-p6-food-01',
          questionNumber: 1,
          prompt: 'Blank [1]',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['word_form', 'dining_food'],
          explanationVi: 'Cần trạng từ bổ nghĩa cho động từ record.',
          createdAt: new Date().toISOString(),
        },
      ],
      { maxQuestions: 12, seed: 77 }
    );
    assert.ok(drill);
    const p6Counts = new Map<string, number>();
    for (const q of drill.questions) {
      if (q.passageId && q.partLabel.includes('Part 6')) {
        p6Counts.set(q.passageId, (p6Counts.get(q.passageId) || 0) + 1);
      }
    }
    assert.equal(p6Counts.get('p6-food-1'), 4, 'Mistake drill must pull all 4 blanks of p6-food-1 atomically');
    for (const [pid, cnt] of p6Counts.entries()) {
      assert.equal(cnt, 4, `Mistake drill split Part 6 passage ${pid} into ${cnt} blanks`);
    }
  });

  it('R3-HIGH-1: balances Part 6 answer keys to exact 12 A / 12 B / 12 C / 12 D without sequential ABCD runs and remaps all letter refs', () => {
    const p6Items = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'part6_cloze');
    const byAns: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    const byPassage = new Map<string, string[]>();

    for (const q of p6Items) {
      byAns[q.correctAnswer]++;
      const seq = byPassage.get(q.passageId!) || [];
      seq.push(q.correctAnswer);
      byPassage.set(q.passageId!, seq);

      // Verify explanation letter matches rotated correctAnswer
      const m = q.explanationVi.match(/chọn\s+(?:giới từ|liên từ|trạng từ|tính từ|danh từ|ngay)?\s*([A-D])\b/i);
      if (m) {
        assert.equal(
          m[1].toUpperCase(),
          q.correctAnswer,
          `${q.id} explanation letter ${m[1]} must match correctAnswer ${q.correctAnswer}`
        );
      }
    }

    assert.deepEqual(byAns, { A: 12, B: 12, C: 12, D: 12 });
    for (const [pid, seq] of byPassage.entries()) {
      assert.equal(new Set(seq).size, 4, `${pid} should contain all 4 letters A/B/C/D`);
      assert.notEqual(seq.join(''), 'ABCD', `${pid} must avoid sequential ABCD pattern`);
    }
  });

  it('R3-HIGH-2: never returns more questions than requested for Part 6-only and mixed-format selections', () => {
    const part6Cases: Array<[number, number]> = [
      [15, 12],
      [10, 8],
      [8, 8],
      [3, 0],
      [2, 0],
      [1, 0],
    ];
    for (const [reqCount, expectedCount] of part6Cases) {
      const preview = previewCustomExam({
        mode: 'random',
        topics: [],
        grammars: [],
        levelFilter: 'all',
        formatFilter: 'part6_cloze',
        questionCount: reqCount,
        seed: 20261227,
      });
      assert.equal(
        preview.totalSelected,
        expectedCount,
        `part6_cloze questionCount=${reqCount} must return ${expectedCount} (never exceed requested count)`
      );
      assert.ok(preview.totalSelected <= reqCount);
      assert.equal(preview.totalSelected % 4, 0, 'Part 6 count must always be a multiple of 4');

      const p6Counts = new Map<string, number>();
      for (const q of preview.selectedQuestions) {
        assert.equal(q.format, 'part6_cloze');
        p6Counts.set(q.passageId!, (p6Counts.get(q.passageId!) || 0) + 1);
      }
      for (const [pid, cnt] of p6Counts.entries()) {
        assert.equal(cnt, 4, `part6_cloze count=${reqCount} split passage ${pid} into ${cnt} blanks`);
      }

      const paper = assembleCustomExamPaper({
        mode: 'random',
        topics: [],
        grammars: [],
        levelFilter: 'all',
        formatFilter: 'part6_cloze',
        questionCount: reqCount,
        seed: 20261227,
      });
      assert.equal(paper.questions.length, expectedCount);
      assert.equal(paper.passages.length, expectedCount / 4);
    }

    // Mixed-format ('all') must also NEVER exceed questionCount and NEVER split Part 6 passages
    for (const reqCount of [15, 10, 8, 3, 2, 1]) {
      for (const seed of [11, 22, 33]) {
        const mixed = previewCustomExam({
          mode: 'random',
          topics: [],
          grammars: [],
          levelFilter: 'all',
          formatFilter: 'all',
          questionCount: reqCount,
          seed,
        });
        assert.ok(
          mixed.totalSelected <= reqCount,
          `Mixed format count=${reqCount} seed=${seed} exceeded requested count (${mixed.totalSelected})`
        );
        const p6Counts = new Map<string, number>();
        for (const q of mixed.selectedQuestions) {
          if (q.format === 'part6_cloze' && q.passageId) {
            p6Counts.set(q.passageId, (p6Counts.get(q.passageId) || 0) + 1);
          }
        }
        for (const [pid, cnt] of p6Counts.entries()) {
          assert.equal(cnt, 4, `Mixed format count=${reqCount} seed=${seed} split Part 6 passage ${pid}`);
        }
      }
    }
  });
});
