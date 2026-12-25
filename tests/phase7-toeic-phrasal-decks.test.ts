import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_VOCAB_DECKS,
  CURATED_DAILY_DECKS,
  CURATED_PHRASAL_DECKS,
  CURATED_TOEIC_DECKS,
  TOTAL_CURATED_VOCAB_WORDS,
  type VocabDeckCatalogItem,
} from '../src/lib/vocab-deck-catalog.ts';

const ROOT = process.cwd();
const VALID_TYPES = new Set(['noun', 'verb', 'adj', 'adv', 'phrase', 'other']);
const VALID_LEVELS = new Set(['easy', 'medium', 'hard']);

interface DeckJsonFile {
  id: string;
  words: Array<{
    word: string;
    phonetic: string;
    meaning: string;
    example: string;
    type: string;
    level: string;
  }>;
}

function loadDeckJson(deck: VocabDeckCatalogItem): DeckJsonFile {
  assert.ok(deck.jsonUrl, `Deck ${deck.id} must define jsonUrl`);
  const filePath = path.join(ROOT, 'public', deck.jsonUrl.replace(/^\//, ''));
  assert.equal(fs.existsSync(filePath), true, `Missing JSON file for ${deck.id}: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as DeckJsonFile;
}

test('Phase 7: 14 TOEIC Core decks ship 700 unique well-formed words & 6 Phrasal/Collocation decks ship 300 unique phrases', () => {
  assert.equal(CURATED_TOEIC_DECKS.length, 14);
  assert.equal(CURATED_PHRASAL_DECKS.length, 6);

  let toeicCount = 0;
  let phrasalCount = 0;

  for (const deck of [...CURATED_TOEIC_DECKS, ...CURATED_PHRASAL_DECKS]) {
    const parsed = loadDeckJson(deck);
    assert.equal(parsed.id, deck.id);
    assert.equal(parsed.words.length, 50, `Deck ${deck.id} must contain 50 entries`);
    assert.equal(deck.wordCount, 50);

    const localWords = new Set<string>();
    for (const w of parsed.words) {
      const norm = w.word.trim().toLowerCase();
      assert.ok(norm.length >= 2, `Empty word in ${deck.id}`);
      assert.equal(localWords.has(norm), false, `Duplicate word "${norm}" inside ${deck.id}`);
      localWords.add(norm);
      assert.match(w.phonetic, /^\/.+\/$/, `Invalid IPA for "${w.word}" in ${deck.id}: ${w.phonetic}`);
      assert.ok(w.meaning.trim().length >= 2, `Missing meaning for "${w.word}" in ${deck.id}`);
      assert.ok(w.example.trim().length >= 10, `Missing example for "${w.word}" in ${deck.id}`);
      assert.equal(VALID_TYPES.has(w.type), true, `Invalid type for "${w.word}": ${w.type}`);
      assert.equal(VALID_LEVELS.has(w.level), true, `Invalid level for "${w.word}": ${w.level}`);
    }

    for (const preview of deck.previewWords) {
      assert.equal(
        localWords.has(preview.trim().toLowerCase()),
        true,
        `Preview word "${preview}" not found in ${deck.id}`
      );
    }

    if (deck.shelf === 'toeic') toeicCount += parsed.words.length;
    if (deck.shelf === 'phrasal') phrasalCount += parsed.words.length;
  }

  assert.equal(toeicCount, 700);
  assert.equal(phrasalCount, 300);
});

test('Phase 7: all 32 curated JSON decks (Daily + TOEIC + Phrasal) total 1,600 strictly unique entries with 0 cross-deck duplicates', () => {
  const allJsonDecks = [...CURATED_DAILY_DECKS, ...CURATED_TOEIC_DECKS, ...CURATED_PHRASAL_DECKS];
  assert.equal(allJsonDecks.length, 32);

  const seenGlobal = new Map<string, string>();
  for (const deck of allJsonDecks) {
    const parsed = loadDeckJson(deck);
    for (const w of parsed.words) {
      const norm = w.word.trim().toLowerCase();
      const existing = seenGlobal.get(norm);
      assert.equal(
        existing,
        undefined,
        `Cross-deck duplicate "${norm}" found in both ${existing} and ${deck.id}`
      );
      seenGlobal.set(norm, deck.id);
    }
  }

  assert.equal(seenGlobal.size, 1600);
  assert.ok(ALL_VOCAB_DECKS.length >= 36);
  assert.ok(TOTAL_CURATED_VOCAB_WORDS >= 1675);
});
