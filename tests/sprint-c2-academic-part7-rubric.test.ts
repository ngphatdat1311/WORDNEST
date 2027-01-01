import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
  buildAtomicSelectionUnits,
  CUSTOM_QUESTION_BANK,
  previewCustomExam,
  type TaggedBankQuestion,
} from '../src/lib/custom-question-bank.server.ts';
import { evaluateWritingLocally } from '../src/lib/tutor-companion/offline-graders.ts';
import type { SpeakingPromptItem, WritingPromptItem } from '../src/lib/sw-prompt-types.ts';

describe('Sprint C2 — Academic Upgrades (Part 7 Mini Atomic, TOEIC Writing Q1-5 Rubric, SW ImageUrl)', () => {
  describe('1. Atomic grouping for part7_mini & part6_cloze in Custom Question Bank', () => {
    const expectedPart7SizeByPassage = new Map<string, number>();
    for (const q of CUSTOM_QUESTION_BANK) {
      if (q.format === 'part7_mini' && q.passageId) {
        expectedPart7SizeByPassage.set(
          q.passageId,
          (expectedPart7SizeByPassage.get(q.passageId) || 0) + 1
        );
      }
    }

    it('keeps every part7_mini passage atomic when assembling part7_mini exams (including non-multiple counts)', () => {
      for (const questionCount of [6, 9, 10, 12, 15]) {
        const paper = assembleCustomExamPaper({
          mode: 'market',
          topics: ['dining_food', 'office_hr'],
          grammars: ['tenses'],
          levelFilter: 'all',
          formatFilter: 'part7_mini',
          questionCount,
          seed: 20270 + questionCount,
        });

        assert.ok(paper.questions.length > 0, `Expected non-empty paper for count=${questionCount}`);
        assert.ok(
          paper.questions.length <= questionCount,
          `Must never exceed requested count=${questionCount}, got ${paper.questions.length}`
        );

        const countsByPassage = new Map<string, number>();
        for (const q of paper.questions) {
          assert.ok(q.passageId, `Part 7 mini question ${q.id} must have passageId`);
          countsByPassage.set(q.passageId, (countsByPassage.get(q.passageId) || 0) + 1);
        }

        for (const [pid, actualCount] of countsByPassage.entries()) {
          const expectedCount = expectedPart7SizeByPassage.get(pid);
          assert.equal(
            actualCount,
            expectedCount,
            `Part 7 mini passage ${pid} was split (${actualCount}/${expectedCount}) for questionCount=${questionCount}`
          );
        }
      }
    });

    it('never splits part7_mini or part6_cloze passages in mixed-format Đi chợ & random modes across multiple seeds', () => {
      for (const seed of [11, 42, 101, 504, 20270130]) {
        const preview = previewCustomExam({
          mode: seed % 2 === 0 ? 'market' : 'random',
          topics: ['dining_food', 'travel_hotel'],
          grammars: ['tenses', 'prepositions_conj'],
          levelFilter: 'all',
          formatFilter: 'all',
          questionCount: 15,
          seed,
        });

        const p7Counts = new Map<string, number>();
        const p6Counts = new Map<string, number>();
        for (const q of preview.selectedQuestions) {
          if (q.format === 'part7_mini' && q.passageId) {
            p7Counts.set(q.passageId, (p7Counts.get(q.passageId) || 0) + 1);
          }
          if (q.format === 'part6_cloze' && q.passageId) {
            p6Counts.set(q.passageId, (p6Counts.get(q.passageId) || 0) + 1);
          }
        }

        for (const [pid, cnt] of p7Counts.entries()) {
          assert.equal(
            cnt,
            expectedPart7SizeByPassage.get(pid),
            `Mixed seed=${seed} split Part 7 mini passage ${pid} into ${cnt} questions`
          );
        }
        for (const [pid, cnt] of p6Counts.entries()) {
          assert.equal(cnt, 4, `Mixed seed=${seed} split Part 6 passage ${pid} into ${cnt} blanks`);
        }
      }
    });

    it('groups part7_mini questions by identical passageParagraphs text even when passageId is absent', () => {
      const sample = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'part7_mini').slice(0, 3);
      assert.equal(sample.length, 3);
      const withoutIds: TaggedBankQuestion[] = sample.map((q) => ({
        ...q,
        passageId: undefined,
      }));
      const units = buildAtomicSelectionUnits(withoutIds);
      assert.equal(units.length, 1, 'Questions sharing identical passageParagraphs must stay in 1 atomic unit');
      assert.equal(units[0].length, 3);
    });

    it('pulls all sibling questions of a part7_mini passage atomically in assembleMistakeDrillPaper', () => {
      const sampleP7 = CUSTOM_QUESTION_BANK.find((q) => q.format === 'part7_mini' && q.passageId);
      assert.ok(sampleP7 && sampleP7.passageId);

      const drill = assembleMistakeDrillPaper(
        [
          {
            id: 'm-p7-1',
            examId: 'wn-custom-p7',
            examTitle: 'Custom Part 7',
            track: 'toeic_lr',
            questionId: `wn-custom-p7__${sampleP7.id}`,
            questionNumber: 1,
            prompt: sampleP7.prompt,
            userAnswer: 'A',
            correctAnswer: sampleP7.correctAnswer,
            skillTags: [sampleP7.topic, sampleP7.grammar],
            explanationVi: sampleP7.explanationVi,
            createdAt: new Date().toISOString(),
          },
        ],
        { maxQuestions: 12, seed: 88 }
      );

      assert.ok(drill);
      const matched = drill.questions.filter((q) => q.passageId === sampleP7.passageId);
      assert.equal(
        matched.length,
        expectedPart7SizeByPassage.get(sampleP7.passageId),
        'Mistake drill must include the full part7_mini passage atomically'
      );
    });
  });

  describe('2. TOEIC Writing Q1–Q5 local rubric in offline-graders.ts', () => {
    it('grades a grammatical 12–18 word TOEIC Writing Q1–Q5 sentence fairly without IELTS 150-word penalties', () => {
      const sentence =
        'A smiling office worker is placing a mug of hot coffee beside his laptop on the desk.';
      const wc = sentence.split(/\s+/).filter(Boolean).length;
      assert.ok(wc >= 12 && wc <= 18, `Expected 12–18 words, got ${wc}`);

      const result = evaluateWritingLocally(
        'TOEIC Writing Q1 · Picture Sentence',
        sentence,
        wc
      );

      assert.equal(result.provider, 'offline-local-coach');
      assert.equal(result.wordCount, wc);
      assert.ok(
        result.estimatedBand >= 6.5,
        `Well-formed TOEIC Q1 sentence should score >= 6.5, got ${result.estimatedBand}`
      );
      assert.ok(
        result.criteria.taskResponse >= 6.5,
        `Task response should not be penalized for being < 150 words, got ${result.criteria.taskResponse}`
      );
      assert.doesNotMatch(
        result.mentorReplyVi,
        /150|250|IELTS Academic/i,
        'TOEIC Q1-5 mentor reply must NOT reference IELTS 150/250 word targets'
      );
      assert.match(result.mentorReplyVi, /TOEIC Writing Q1–Q5|8–35 từ/i);
      for (const fix of result.fixes) {
        assert.doesNotMatch(
          fix.reasonVi,
          /IELTS Academic|very good/i,
          'TOEIC Q1-5 fixes must NOT emit IELTS Academic critiques'
        );
      }
    });

    it('never emits IELTS "very good" critique on TOEIC Q1-5 even when detected via taskType/prompt options', () => {
      const sentence = 'The technician is doing a very good job inspecting the machine in the factory.';
      const wc = sentence.split(/\s+/).filter(Boolean).length;

      const result = evaluateWritingLocally('Writing Practice', sentence, wc, {
        taskType: 'picture_sentence',
        prompt: 'Write ONE complete sentence based on the picture using "technician" and "inspect".',
        targetWords: 14,
      });

      assert.ok(result.estimatedBand >= 6.5);
      assert.doesNotMatch(result.mentorReplyVi, /IELTS|150|250/i);
      for (const fix of result.fixes) {
        assert.doesNotMatch(fix.reasonVi, /IELTS Academic/i);
      }
    });

    it('flags multi-sentence answers on TOEIC Writing Q1–Q5 with Vietnamese TOEIC guidance', () => {
      const twoSentences = 'A man is sitting at the desk. He is drinking coffee.';
      const wc = twoSentences.split(/\s+/).filter(Boolean).length;

      const result = evaluateWritingLocally(
        'TOEIC Writing Q2 · Picture Sentence',
        twoSentences,
        wc
      );

      assert.ok(
        result.fixes.some((f) => /DUY NHẤT 1 câu/i.test(f.reasonVi)),
        'Should remind learner that TOEIC Q1-5 requires ONE single sentence'
      );
      assert.doesNotMatch(result.mentorReplyVi, /150|250|IELTS/i);
    });

    it('preserves IELTS Academic rubric for IELTS Task 2 essays (no regression)', () => {
      const shortIelts = 'Remote work is very good for employees because it saves commuting time.';
      const wc = shortIelts.split(/\s+/).filter(Boolean).length;

      const result = evaluateWritingLocally('IELTS Writing Task 2 · Opinion', shortIelts, wc);

      assert.match(result.mentorReplyVi, /250 từ/i);
      assert.ok(
        result.fixes.some((f) => /IELTS Academic/i.test(f.reasonVi)),
        'IELTS Task 2 should still suggest upgrading "very good" for IELTS Academic'
      );
    });
  });

  describe('3. Optional imageUrl & imageAltVi fields on SpeakingPromptItem & WritingPromptItem', () => {
    it('supports imageUrl and imageAltVi on both SpeakingPromptItem and WritingPromptItem', () => {
      const speakingPrompt: SpeakingPromptItem = {
        id: 'toeic-sp-q3-img-test',
        partType: 'part2',
        partLabel: 'TOEIC Speaking Q3 · Describe a Picture',
        topic: 'Office meeting',
        question: 'Describe the picture in as much detail as you can.',
        imageUrl: '/exam-images/toeic-sw/sp-q3-office.jpg',
        imageAltVi: 'Nhân viên văn phòng đang trao đổi tài liệu quanh bàn họp',
        targetSec: 45,
        outlineVi: ['Tổng quan bối cảnh', 'Hành động nhân vật chính'],
        bandVocab: [],
        sampleAnswer: 'In this photo, three colleagues are discussing a report around a conference table.',
      };

      const writingPrompt: WritingPromptItem = {
        id: 'toeic-wr-q1-img-test',
        taskType: 'task1',
        taskGroup: 'task1',
        taskLabel: 'TOEIC Writing Q1 · Picture Sentence',
        topic: 'coffee / desk',
        prompt: 'Write ONE complete sentence using "coffee" and "desk".',
        imageUrl: '/exam-images/toeic-sw/wr-q1-coffee-desk.jpg',
        imageAltVi: 'Người đàn ông đặt cốc cà phê cạnh laptop trên bàn làm việc',
        targetWords: 12,
        outlineVi: ['Dùng đủ 2 từ khóa coffee và desk'],
        bandVocab: [],
        sampleAnswer: 'A smiling man is placing a cup of coffee beside his laptop on the desk.',
      };

      assert.equal(speakingPrompt.imageUrl, '/exam-images/toeic-sw/sp-q3-office.jpg');
      assert.equal(speakingPrompt.imageAltVi, 'Nhân viên văn phòng đang trao đổi tài liệu quanh bàn họp');
      assert.equal(writingPrompt.imageUrl, '/exam-images/toeic-sw/wr-q1-coffee-desk.jpg');
      assert.equal(writingPrompt.imageAltVi, 'Người đàn ông đặt cốc cà phê cạnh laptop trên bàn làm việc');
    });
  });
});
