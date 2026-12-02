import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CURATED_LESSONS_META } from '../src/lib/curated-lessons-meta.ts';
import { getLessonSegmentCount } from '../src/lib/lesson-loader.ts';
import type { TranscriptSegment } from '../src/types/wordnest.ts';

describe('Curated Lessons Lazy-Load Integrity', () => {
  it('ships lightweight metadata without inline segments and matching clean public/lessons JSON files', () => {
    assert.ok(CURATED_LESSONS_META.length >= 17, 'Expected at least 17 English curated lessons');

    const lessonsDir = path.resolve(import.meta.dirname, '..', 'public', 'lessons');
    let totalSegments = 0;

    for (const meta of CURATED_LESSONS_META) {
      assert.equal(meta.segments.length, 0, `Lesson ${meta.id} should not inline segments in JS bundle`);
      assert.ok((meta.segmentCount ?? 0) > 0, `Lesson ${meta.id} should declare positive segmentCount`);

      const jsonPath = path.join(lessonsDir, `${meta.id}.json`);
      assert.ok(fs.existsSync(jsonPath), `Missing lazy JSON file for ${meta.id}`);

      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as TranscriptSegment[];
      assert.equal(
        parsed.length,
        meta.segmentCount,
        `Segment count mismatch for ${meta.id}: meta=${meta.segmentCount}, json=${parsed.length}`
      );
      assert.equal(getLessonSegmentCount(meta), parsed.length);

      let prevEnd = -1;
      for (const seg of parsed) {
        assert.ok(seg.text.trim().length > 0, `Empty segment text in ${meta.id}/${seg.id}`);
        assert.ok(!/[\u200B-\u200D\uFEFF]/.test(seg.text), `Zero-width char in ${meta.id}/${seg.id}`);
        assert.ok(!/[♪♫]/.test(seg.text), `Music symbol in ${meta.id}/${seg.id}`);
        assert.ok(!/^\s*\[(music|applause|laughter|singing)\]\s*$/i.test(seg.text), `Noise tag in ${meta.id}/${seg.id}`);
        assert.ok(seg.end > seg.start, `Non-positive duration in ${meta.id}/${seg.id}`);
        assert.ok(seg.start >= prevEnd - 0.01, `Overlapping timestamps in ${meta.id}/${seg.id}`);
        prevEnd = seg.end;
      }

      totalSegments += parsed.length;
    }

    assert.ok(totalSegments > 2400, `Expected >2400 total segments across library, got ${totalSegments}`);
  });
});
