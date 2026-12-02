import type { DictationLesson, TranscriptSegment } from '@/types/wordnest';

const segmentCache = new Map<string, TranscriptSegment[]>();
const inflightMap = new Map<string, Promise<TranscriptSegment[]>>();

/**
 * Returns the displayed sentence count for a lesson without requiring
 * its full transcript segments to be loaded into memory.
 */
export function getLessonSegmentCount(lesson: DictationLesson): number {
  const segs = Array.isArray(lesson?.segments) ? lesson.segments : [];
  if (segs.length > 0) return segs.length;
  return lesson?.segmentCount ?? 0;
}

/**
 * Lazy-loads full transcript segments for a curated lesson from /lessons/<id>.json
 * with in-memory caching and concurrent-request deduplication.
 */
export async function loadCuratedLessonSegments(
  lessonId: string
): Promise<TranscriptSegment[]> {
  const cached = segmentCache.get(lessonId);
  if (cached) return cached.map((s) => ({ ...s }));

  const existing = inflightMap.get(lessonId);
  if (existing) return existing.then((list) => list.map((s) => ({ ...s })));

  const req = fetch(`/lessons/${encodeURIComponent(lessonId)}.json`, {
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
  })
    .then(async (res) => {
      if (!res.ok) return [];
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data)) return [];
      const valid = data.filter(
        (s): s is TranscriptSegment =>
          Boolean(s) &&
          typeof s === 'object' &&
          typeof (s as TranscriptSegment).id === 'string' &&
          typeof (s as TranscriptSegment).text === 'string' &&
          typeof (s as TranscriptSegment).start === 'number' &&
          Number.isFinite((s as TranscriptSegment).start) &&
          typeof (s as TranscriptSegment).end === 'number' &&
          Number.isFinite((s as TranscriptSegment).end)
      );
      if (valid.length > 0) {
        segmentCache.set(lessonId, valid);
        return valid.map((s) => ({ ...s }));
      }
      return [];
    })
    .catch(() => [])
    .finally(() => {
      inflightMap.delete(lessonId);
    });

  inflightMap.set(lessonId, req);
  return req;
}

export function getCachedLessonSegments(lessonId: string): TranscriptSegment[] | undefined {
  const cached = segmentCache.get(lessonId);
  return cached ? cached.map((s) => ({ ...s })) : undefined;
}
