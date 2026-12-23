import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ARCADE_GAMES_META,
  buildWordBombMask,
  computeArcadeRank,
  computeGameStars,
  computeSessionXp,
  createEmptyDaily,
  CURATED_ARCADE_WORDS,
  evaluateWordleGuess,
  getDailyQuestItems,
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

  it('never picks distractors sharing the same Vietnamese meaning as the target word', () => {
    const target = {
      ...CURATED_ARCADE_WORDS[0],
      id: 'w_fast',
      word: 'fast',
      meaning: 'nhanh chóng',
    };
    const synonym = {
      ...CURATED_ARCADE_WORDS[1],
      id: 'w_quick',
      word: 'quick',
      meaning: 'Nhanh Chóng',
    };
    const distractors = pickDistractorWords(target, [target, synonym], 3);
    assert.equal(distractors.length, 3);
    assert.ok(
      distractors.every((d) => d.meaning.trim().toLowerCase() !== 'nhanh chóng'),
      'Expected no distractor with duplicate Vietnamese meaning'
    );
    const uniqueMeanings = new Set([
      target.meaning.trim().toLowerCase(),
      ...distractors.map((d) => d.meaning.trim().toLowerCase()),
    ]);
    assert.equal(uniqueMeanings.size, 4);
  });

  it('computes 3-star ratings, XP ranks, and daily quest progress accurately', () => {
    assert.equal(computeGameStars('wordle', 0), 0);
    assert.equal(computeGameStars('wordle', 150), 1);
    assert.equal(computeGameStars('wordle', 400), 2);
    assert.equal(computeGameStars('wordle', 800), 3);

    assert.ok(computeSessionXp(320, 5) >= 40);
    const r0 = computeArcadeRank(0);
    assert.equal(r0.level, 1);
    const rHigh = computeArcadeRank(900);
    assert.ok(rHigh.level >= 5);

    const daily = createEmptyDaily('2026-12-24');
    daily.gamesPlayed = 2;
    daily.maxCombo = 6;
    daily.correctWords = 10;
    const quests = getDailyQuestItems(daily);
    assert.equal(quests.length, 3);
    assert.equal(quests.filter((q) => q.done).length, 2);
  });
});
