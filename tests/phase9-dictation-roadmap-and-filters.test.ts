import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CURATED_LESSONS_META } from '../src/lib/curated-lessons-meta.ts';
import {
  DICTATION_CATEGORY_LABELS,
  filterAndSortDictationLessons,
  getRecommendedDictationLessons,
  matchesDurationBucket,
} from '../src/lib/dictation-recommendations.ts';
import { EMPTY_ROADMAP_PROGRESS } from '../src/lib/study-roadmaps.ts';

const ROOT = process.cwd();

test('Phase 9: all 18 curated dictation lessons have intact lazy JSON transcript files & clean study-first categories', () => {
  assert.equal(CURATED_LESSONS_META.length, 18);

  const labelBlob = Object.values(DICTATION_CATEGORY_LABELS).join(' ').toLowerCase();
  assert.equal(labelBlob.includes('mrbeast'), false, 'Category labels must not include entertainment creator names');
  assert.equal(labelBlob.includes('viral'), false, 'Category labels must not include viral/view-bait copy');

  for (const lesson of CURATED_LESSONS_META) {
    const filePath = path.join(ROOT, 'public', 'lessons', `${lesson.id}.json`);
    assert.equal(fs.existsSync(filePath), true, `Missing lesson transcript JSON: ${filePath}`);
    const segs = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Array<{ id: string; text: string }>;
    assert.ok(Array.isArray(segs) && segs.length > 0, `Empty transcript for ${lesson.id}`);
    assert.equal(segs.length, lesson.segmentCount, `Segment count mismatch for ${lesson.id}`);
  }
});

test('Phase 9: study duration buckets (<=5m / 5-10m / >10m), level filters & roadmap recommendations work cleanly', () => {
  assert.equal(matchesDurationBucket(192, 'short'), true);
  assert.equal(matchesDurationBucket(300, 'short'), true);
  assert.equal(matchesDurationBucket(301, 'short'), false);
  assert.equal(matchesDurationBucket(450, 'medium'), true);
  assert.equal(matchesDurationBucket(700, 'long'), true);

  const shortLessons = filterAndSortDictationLessons({
    lessons: CURATED_LESSONS_META,
    category: 'all',
    level: 'all',
    duration: 'short',
    query: '',
    sortBy: 'duration_asc',
  });
  assert.ok(shortLessons.length >= 3, 'Short (<=5m) bucket should contain multiple lessons');
  assert.ok(shortLessons.every((l) => l.durationSec <= 300));

  const medLessons = filterAndSortDictationLessons({
    lessons: CURATED_LESSONS_META,
    category: 'all',
    level: 'all',
    duration: 'medium',
    query: '',
    sortBy: 'duration_asc',
  });
  assert.ok(medLessons.length >= 3, 'Medium (5-10m) bucket should contain multiple lessons');

  const foundationRec = getRecommendedDictationLessons(
    CURATED_LESSONS_META,
    'foundation',
    EMPTY_ROADMAP_PROGRESS
  );
  assert.equal(foundationRec.lessons.length, 3);
  assert.equal(foundationRec.currentWeek.dictationLevel, 'easy');
  assert.ok(
    foundationRec.lessons.every((l) => l.level === 'easy'),
    'Foundation week 1 recommendations should prioritize easy A2 lessons'
  );

  const ieltsRec = getRecommendedDictationLessons(
    CURATED_LESSONS_META,
    'ielts_65',
    EMPTY_ROADMAP_PROGRESS
  );
  assert.equal(ieltsRec.lessons.length, 3);
  assert.ok(
    ieltsRec.lessons.every((l) => l.category === 'ted' || l.category === 'ielts'),
    'IELTS Academic recommendations should prioritize TED/academic speeches'
  );
});
