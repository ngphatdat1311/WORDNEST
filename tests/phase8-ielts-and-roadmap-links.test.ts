import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_VOCAB_DECKS,
  CURATED_DAILY_DECKS,
  CURATED_IELTS_DECKS,
  CURATED_PHRASAL_DECKS,
  CURATED_TOEIC_DECKS,
  getVocabDeckById,
  getWarmupVocabReadiness,
  TOTAL_CURATED_VOCAB_WORDS,
  type VocabDeckCatalogItem,
} from '../src/lib/vocab-deck-catalog.ts';
import {
  getRoadmapWeeksForDeck,
  STUDY_ROADMAPS,
} from '../src/lib/study-roadmaps.ts';
import type { StudyGoalTrack } from '../src/types/wordnest.ts';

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
  assert.equal(fs.existsSync(filePath), true, `Missing JSON file: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as DeckJsonFile;
}

test('Phase 8: 8 IELTS Academic decks ship 400 unique Band 6.5–8.5 entries and all 40 JSON decks total 2,000 strictly unique words', () => {
  assert.equal(CURATED_IELTS_DECKS.length, 8);

  const seenGlobal = new Map<string, string>();
  const allJsonDecks = [
    ...CURATED_DAILY_DECKS,
    ...CURATED_TOEIC_DECKS,
    ...CURATED_PHRASAL_DECKS,
    ...CURATED_IELTS_DECKS,
  ];
  assert.equal(allJsonDecks.length, 40);

  let ieltsCount = 0;

  for (const deck of allJsonDecks) {
    const parsed = loadDeckJson(deck);
    assert.equal(parsed.id, deck.id);
    assert.equal(parsed.words.length, 50, `Deck ${deck.id} must have 50 words`);
    assert.equal(deck.wordCount, 50);

    const localWords = new Set<string>();
    for (const w of parsed.words) {
      const norm = w.word.trim().toLowerCase();
      assert.ok(norm.length >= 2);
      assert.equal(localWords.has(norm), false, `Duplicate "${norm}" inside ${deck.id}`);
      localWords.add(norm);

      const prevDeck = seenGlobal.get(norm);
      assert.equal(
        prevDeck,
        undefined,
        `Cross-deck duplicate "${norm}" in ${prevDeck} and ${deck.id}`
      );
      seenGlobal.set(norm, deck.id);

      assert.match(w.phonetic, /^\/.+\/$/, `Invalid IPA for "${w.word}": ${w.phonetic}`);
      assert.ok(w.meaning.trim().length >= 2);
      assert.ok(w.example.trim().length >= 10);
      assert.equal(VALID_TYPES.has(w.type), true);
      assert.equal(VALID_LEVELS.has(w.level), true);
    }

    for (const preview of deck.previewWords) {
      assert.equal(
        localWords.has(preview.trim().toLowerCase()),
        true,
        `Preview "${preview}" missing in ${deck.id}`
      );
    }

    if (deck.shelf === 'ielts') ieltsCount += parsed.words.length;
  }

  assert.equal(ieltsCount, 400);
  assert.equal(seenGlobal.size, 2000);
  assert.ok(ALL_VOCAB_DECKS.length >= 44);
  assert.ok(TOTAL_CURATED_VOCAB_WORDS >= 2075);
});

test('Phase 8: all 34 weeks across 5 roadmaps link 2-way to real curated JSON decks & ExamWarmup readiness classifies mastered/in_book/new', () => {
  const tracks: StudyGoalTrack[] = [
    'foundation',
    'toeic_550',
    'toeic_750',
    'toeic_900',
    'ielts_65',
  ];

  let totalWeeksChecked = 0;
  for (const track of tracks) {
    const spec = STUDY_ROADMAPS[track];
    for (const week of spec.weeks) {
      totalWeeksChecked += 1;
      const deck = getVocabDeckById(week.vocabPackId);
      assert.ok(deck, `Track ${track} week ${week.week} references unknown deck ${week.vocabPackId}`);
      assert.ok(deck.jsonUrl, `Track ${track} week ${week.week} should link to a full 50-word curated JSON deck`);

      const reverseLinks = getRoadmapWeeksForDeck(track, deck.id);
      assert.equal(
        reverseLinks.some((w) => w.week === week.week),
        true,
        `Reverse lookup failed for ${track} week ${week.week} (${deck.id})`
      );
    }
  }
  assert.equal(totalWeeksChecked, 34);

  const summary = getWarmupVocabReadiness(
    [{ word: 'memo' }, { word: 'supervisor' }, { word: 'allocate' }, { word: 'pedagogy' }],
    [
      { word: 'Memo', mastery: 3 },
      { word: 'supervisor', mastery: 1, fsrs: { state: 2, stability: 18 } },
      { word: 'allocate', mastery: 1, fsrs: { state: 1, stability: 2 } },
    ]
  );

  assert.equal(summary.total, 4);
  assert.equal(summary.inBookCount, 3);
  assert.equal(summary.masteredCount, 2);
  assert.equal(summary.statusByWord.memo, 'mastered');
  assert.equal(summary.statusByWord.supervisor, 'mastered');
  assert.equal(summary.statusByWord.allocate, 'in_book');
  assert.equal(summary.statusByWord.pedagogy, 'new');
});
