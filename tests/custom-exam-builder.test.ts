import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleCustomExamPaper,
  CUSTOM_QUESTION_BANK,
  GRAMMAR_PATTERNS,
  previewCustomExam,
  VOCAB_TOPICS,
} from '../src/lib/custom-question-bank.ts';
import { resolveExamWarmupBundle } from '../src/lib/exam-warmup-data.ts';
import { generateLatexFromExamPaper, parseLatexExamDocument } from '../src/lib/latex-exam.ts';

describe('Custom Exam Bank & Đi Chợ Builder', () => {
  it('has 300+ valid pre-authored questions covering all 6 topics and 5 grammar patterns', () => {
    assert.ok(CUSTOM_QUESTION_BANK.length >= 300, `Expected >= 300 questions, got ${CUSTOM_QUESTION_BANK.length}`);

    const seenIds = new Set<string>();
    const topicSet = new Set<string>();
    const grammarSet = new Set<string>();

    for (const q of CUSTOM_QUESTION_BANK) {
      assert.ok(!seenIds.has(q.id), `Duplicate question id: ${q.id}`);
      seenIds.add(q.id);
      topicSet.add(q.topic);
      grammarSet.add(q.grammar);

      const isMiniListening = q.format === 'mini_listening';
      const expectedOptionCount = isMiniListening ? 3 : 4;
      const validAnswers = isMiniListening ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
      assert.equal(
        q.options.length,
        expectedOptionCount,
        `${q.id} must have ${expectedOptionCount} options`
      );
      assert.ok(
        validAnswers.includes(q.correctAnswer),
        `${q.id} invalid correctAnswer: ${q.correctAnswer}`
      );
      if (isMiniListening) {
        assert.ok(
          typeof q.audioScript === 'string' && q.audioScript.trim().length > 10,
          `${q.id} mini_listening must include non-empty audioScript`
        );
      }
      if (q.format === 'part7_mini') {
        assert.ok(q.passageId && q.passageParagraphs?.length, `${q.id} part7_mini must include passage`);
      } else {
        assert.ok(q.prompt.includes('______'), `${q.id} must contain blank placeholder`);
      }
      assert.ok(q.explanationVi.trim().length > 15, `${q.id} needs Vietnamese explanation`);
      assert.ok(q.trapNoteVi.trim().length > 10, `${q.id} needs trap note`);
      assert.ok(q.vocabItems.length >= 1, `${q.id} needs at least 1 vocab item`);
    }

    assert.equal(topicSet.size, VOCAB_TOPICS.length);
    assert.equal(grammarSet.size, GRAMMAR_PATTERNS.length);
  });

  it('prioritizes exact matches in Đi chợ (market) mode and bundles matching vocab + structures', () => {
    const preview = previewCustomExam({
      mode: 'market',
      topics: ['dining_food', 'construction_tech'],
      grammars: ['tenses', 'word_form'],
      levelFilter: 'all',
      questionCount: 10,
      seed: 12345,
    });

    assert.equal(preview.totalSelected, 10);
    assert.ok(preview.exactMatchCount >= 6, `Expected >= 6 exact matches, got ${preview.exactMatchCount}`);
    assert.ok(preview.vocabHighlights.length >= 6);
    assert.ok(preview.preExamStructures.length >= 2);

    const paper = assembleCustomExamPaper({
      mode: 'market',
      topics: ['dining_food', 'construction_tech'],
      grammars: ['tenses', 'word_form'],
      levelFilter: 'all',
      questionCount: 10,
      seed: 12345,
    });

    assert.equal(paper.questions.length, 10);
    assert.equal(paper.badge, 'ĐI CHỢ · TỰ LẮP ĐỀ');
    assert.ok(paper.vocabHighlights.length >= 6);

    const tex = generateLatexFromExamPaper(paper);
    assert.ok(tex.includes('\\item[1.]'));
    assert.ok(tex.includes('\\item[10.]'));
    const blocks = parseLatexExamDocument(tex);
    assert.ok(blocks.length >= 3);
  });

  it('builds balanced random exam papers like a real test and resolves warm-up bundles', () => {
    const paper = assembleCustomExamPaper({
      mode: 'random',
      topics: [],
      grammars: [],
      levelFilter: 'all',
      questionCount: 15,
      seed: 999,
    });

    assert.equal(paper.questions.length, 15);
    assert.equal(paper.badge, 'NGẪU NHIÊN · THI THẬT');

    const bundle = resolveExamWarmupBundle(paper);
    assert.equal(bundle.vocabHighlights.length, paper.vocabHighlights.length);
    assert.ok(bundle.preExamStructures.length >= 3);
  });
});
