import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_VOCAB_DECKS,
  CURATED_DAILY_DECKS,
  TOTAL_CURATED_VOCAB_WORDS,
} from '../src/lib/vocab-deck-catalog.ts';

const ROOT = process.cwd();
const VALID_TYPES = new Set(['noun', 'verb', 'adj', 'adv', 'phrase', 'other']);
const VALID_LEVELS = new Set(['easy', 'medium', 'hard']);

test('Phase 6: 12 curated daily foundation decks ship exactly 600 unique, well-formed words', () => {
  assert.equal(CURATED_DAILY_DECKS.length, 12);

  const seenGlobal = new Set<string>();
  let totalDailyWords = 0;

  for (const deck of CURATED_DAILY_DECKS) {
    assert.ok(deck.jsonUrl, `Deck ${deck.id} must define jsonUrl`);
    const filePath = path.join(ROOT, 'public', deck.jsonUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing JSON file for ${deck.id}: ${filePath}`);

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      id: string;
      words: Array<{
        word: string;
        phonetic: string;
        meaning: string;
        example: string;
        type: string;
        level: string;
      }>;
    };

    assert.equal(parsed.id, deck.id);
    assert.equal(parsed.words.length, 50, `Deck ${deck.id} must contain exactly 50 words`);
    assert.equal(deck.wordCount, 50);

    for (const w of parsed.words) {
      const norm = w.word.trim().toLowerCase();
      assert.ok(norm.length >= 2, `Empty word in ${deck.id}`);
      assert.equal(seenGlobal.has(norm), false, `Duplicate word "${norm}" across daily decks`);
      seenGlobal.add(norm);
      assert.match(w.phonetic, /^\/.+\/$/, `Invalid IPA phonetic for "${w.word}": ${w.phonetic}`);
      assert.ok(w.meaning.trim().length >= 2, `Missing meaning for "${w.word}"`);
      assert.ok(w.example.trim().length >= 10, `Missing example for "${w.word}"`);
      assert.equal(VALID_TYPES.has(w.type), true, `Invalid type for "${w.word}": ${w.type}`);
      assert.equal(VALID_LEVELS.has(w.level), true, `Invalid level for "${w.word}": ${w.level}`);
    }

    totalDailyWords += parsed.words.length;
  }

  assert.equal(totalDailyWords, 600);
  assert.equal(seenGlobal.size, 600);
  assert.ok(ALL_VOCAB_DECKS.length >= 16);
  assert.ok(TOTAL_CURATED_VOCAB_WORDS >= 675);
});
