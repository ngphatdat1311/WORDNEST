import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUIDED_TOURS,
  QUICK_HELP_ITEMS,
  resolveTourIdForTab,
} from '../src/lib/guided-tour.ts';

test('Phase 4: guided tours cover all 4 core study spaces with clear steps & fallback selectors', () => {
  const tourIds = ['home', 'vocab', 'exam', 'dictation'] as const;
  for (const id of tourIds) {
    const tour = GUIDED_TOURS[id];
    assert.ok(tour, `Missing tour ${id}`);
    assert.ok(tour.steps.length >= 2, `Tour ${id} should have at least 2 steps`);
    for (const step of tour.steps) {
      assert.ok(step.title.trim().length > 5);
      assert.ok(step.description.trim().length > 15);
      assert.ok(step.selectors.length >= 1);
    }
  }
  assert.ok(QUICK_HELP_ITEMS.length >= 4);
});

test('Phase 4: resolveTourIdForTab maps all 10 legacy/active NavTabs cleanly to 4 tour contexts', () => {
  assert.equal(resolveTourIdForTab('home'), 'home');
  assert.equal(resolveTourIdForTab('progress'), 'home');
  assert.equal(resolveTourIdForTab('exam'), 'exam');
  assert.equal(resolveTourIdForTab('dictation'), 'dictation');
  for (const vocabTab of ['flashcard', 'wordlist', 'quiz', 'spelling', 'game', 'add']) {
    assert.equal(resolveTourIdForTab(vocabTab), 'vocab');
  }
});
