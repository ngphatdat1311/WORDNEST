import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ARCADE_GAMES_META,
  buildWordBombMask,
  CURATED_ARCADE_WORDS,
  evaluateWordleGuess,
  isSingleAlphaWord,
  maskWordInExample,
  pickDistractorWords,
  scrambleWordLetters,
} from '../src/lib/vocab-arcade.ts';

describe('WordNest Vocab Arcade (6 Hot-Trend Vocabulary Games Engine)', () => {
  it('registers all 6 distinct games and provides 60 valid curated fallback words', () => {
    assert.equal(ARCADE_GAMES_META.length, 6);
    const ids = new Set(ARCADE_GAMES_META.map((g) => g.id));
    assert.equal(ids.size, 6);
    assert.ok(CURATED_ARCADE_WORDS.length >= 60);
    for (const w of CURATED_ARCADE_WORDS) {
      assert.ok(w.word.trim().length >= 2);
      assert.ok(w.meaning.trim().length >= 2);
      assert.ok(w.id.startsWith('arcade_'));
    }
  });

  it('evaluates Wordle guesses with exact duplicate-letter handling (NYT rules)', () => {
    // Target: "SPEED" (2 E's). Guess: "ERASE" (2 E's, neither at index 2/3 -> both present!)
    assert.deepEqual(evaluateWordleGuess('ERASE', 'SPEED'), [
      'present',
      'absent',
      'absent',
      'present',
      'present',
    ]);
    // Target: "APPLE" (2 P's). Guess: "PUPPY" (3 P's: idx 2 is exact, idx 0 is present, idx 3 must be absent!)
    assert.deepEqual(evaluateWordleGuess('PUPPY', 'APPLE'), [
      'present',
      'absent',
      'correct',
      'absent',
      'absent',
    ]);
    // Exact win
    assert.deepEqual(evaluateWordleGuess('viable', 'VIABLE'), [
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
  });

  it('scrambles letters deterministically without returning the exact unscrambled word', () => {
    const scrambled = scrambleWordLetters('foster', 19);
    assert.equal(scrambled.length, 6);
    assert.notEqual(scrambled.join(''), 'FOSTER');
    assert.equal(scrambled.slice().sort().join(''), 'EFORST');
  });

  it('builds clean Word Bomb masks, smart non-duplicate distractors, and cloze examples', () => {
    assert.equal(buildWordBombMask('mitigate', true), 'M _ _ _ _ _ _ e');
    assert.equal(isSingleAlphaWord('resilient', 4, 9), true);
    assert.equal(isSingleAlphaWord('catch up', 4, 9), false);

    const target = CURATED_ARCADE_WORDS[0];
    const distractors = pickDistractorWords(target, CURATED_ARCADE_WORDS, 3);
    assert.equal(distractors.length, 3);
    const uniqueWords = new Set([target.word.toLowerCase(), ...distractors.map((d) => d.word.toLowerCase())]);
    assert.equal(uniqueWords.size, 4);

    const masked = maskWordInExample('Green spaces help mitigate urban heat waves.', 'mitigate');
    assert.equal(masked, 'Green spaces help ________ urban heat waves.');
  });
});
