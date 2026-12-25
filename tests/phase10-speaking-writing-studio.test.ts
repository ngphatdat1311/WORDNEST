import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
} from '../src/lib/speaking-writing-prompts.ts';

const VALID_TYPES = new Set(['noun', 'verb', 'adj', 'adv', 'phrase', 'other']);
const VALID_LEVELS = new Set(['easy', 'medium', 'hard']);

test('Phase 10: 12 IELTS Speaking prompts cover Part 1/2/3 equally with outlines, 8 Band 7.5+ vocab items & sample answers', () => {
  assert.equal(SPEAKING_PROMPTS.length, 12);
  assert.equal(SPEAKING_PROMPTS.filter((p) => p.partType === 'part1').length, 4);
  assert.equal(SPEAKING_PROMPTS.filter((p) => p.partType === 'part2').length, 4);
  assert.equal(SPEAKING_PROMPTS.filter((p) => p.partType === 'part3').length, 4);

  const ids = new Set<string>();
  for (const p of SPEAKING_PROMPTS) {
    assert.equal(ids.has(p.id), false, `Duplicate Speaking prompt id ${p.id}`);
    ids.add(p.id);

    if (p.partType === 'part2') {
      assert.ok(Array.isArray(p.cuePoints) && p.cuePoints.length >= 4, `Part 2 ${p.id} must have >=4 cuePoints`);
    }
    assert.ok(p.outlineVi.length >= 3, `${p.id} must have >=3 outline steps`);
    assert.equal(p.bandVocab.length, 8, `${p.id} must have 8 Band 7.5+ vocab items`);
    assert.ok(p.sampleAnswer.trim().length >= 250, `${p.id} sampleAnswer too short`);

    for (const v of p.bandVocab) {
      assert.ok(v.word.trim().length >= 2);
      assert.match(v.phonetic, /^\/.+\/$/, `Invalid IPA for "${v.word}" in ${p.id}`);
      assert.ok(v.meaning.trim().length >= 2);
      assert.ok(v.example.trim().length >= 10);
      assert.equal(VALID_TYPES.has(v.type), true);
      assert.equal(VALID_LEVELS.has(v.level), true);
    }
  }
});

test('Phase 10: 12 IELTS Writing prompts cover Task 1 (4) and all 4 Task 2 essay types (8) with outlines, vocab & sample answers', () => {
  assert.equal(WRITING_PROMPTS.length, 12);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskGroup === 'task1').length, 4);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskGroup === 'task2').length, 8);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskType === 'task2_opinion').length, 2);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskType === 'task2_discussion').length, 2);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskType === 'task2_adv_disadv').length, 2);
  assert.equal(WRITING_PROMPTS.filter((p) => p.taskType === 'task2_problem_solution').length, 2);

  const ids = new Set<string>();
  for (const p of WRITING_PROMPTS) {
    assert.equal(ids.has(p.id), false, `Duplicate Writing prompt id ${p.id}`);
    ids.add(p.id);

    assert.ok(p.outlineVi.length >= 4, `${p.id} must have >=4 outline steps`);
    assert.equal(p.bandVocab.length, 8, `${p.id} must have 8 Band 7.5+ vocab items`);
    assert.ok(p.sampleAnswer.trim().length >= 400, `${p.id} sampleAnswer too short`);

    for (const v of p.bandVocab) {
      assert.ok(v.word.trim().length >= 2);
      assert.match(v.phonetic, /^\/.+\/$/, `Invalid IPA for "${v.word}" in ${p.id}`);
      assert.ok(v.meaning.trim().length >= 2);
      assert.ok(v.example.trim().length >= 10);
      assert.equal(VALID_TYPES.has(v.type), true);
      assert.equal(VALID_LEVELS.has(v.level), true);
    }
  }
});
