export interface ExamAudioTrackRef {
  id: string;
  title: string;
  url: string;
}

export interface UnifiedAudioTest {
  id: string;
  label: string;
  segments: ExamAudioTrackRef[];
}

/**
 * Extract a canonical Test number from track titles such as:
 * - "T01 · 1/54 (E26-T01-01)" -> 1
 * - "Test-01-Part-1-01" -> 1
 * - "Test 02_Part03" -> 2
 * - "Test_05" / "TEST 5" / "Actualtest03" / "ACTUAL_TEST_04" / "YBM VOL 1 Test 3" -> 5 / 3 / 4 / 3
 */
export function extractTestNumberFromTrackTitle(title: string): number | null {
  const s = String(title || '').trim();
  const patterns = [
    /^T0*(\d{1,2})(?![0-9])/i,
    /(?:^|[^a-z])(?:actual[_\s-]?test|test)[_\s-]*0*(\d{1,2})(?![0-9])/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 30) return n;
    }
  }
  return null;
}

/**
 * Normalizes any exam's raw Drive audio tracks into clean 1-file-per-test unified streams:
 * - Split-per-question / split-per-part tests (ETS 2026 54 tracks, ETS 2019 162 tracks,
 *   YBM Vol 3 24 tracks) are automatically grouped by Test number into 1 continuous stream per Test.
 * - Split non-numbered tracks (e.g., IELTS Mindset 20–75 clips) are merged into 1 single Full Audio stream.
 * - Single-file-per-test books (ETS 2024, ETS 2020, YBM 550/650/750, Hackers, Sinagong) keep 1 stream per Test.
 */
export function groupTracksIntoUnifiedTests(
  tracks: ExamAudioTrackRef[],
  fallbackLabel = 'Full Audio'
): UnifiedAudioTest[] {
  if (!Array.isArray(tracks) || tracks.length === 0) return [];
  if (tracks.length === 1) {
    return [{ id: tracks[0].id, label: tracks[0].title || fallbackLabel, segments: [tracks[0]] }];
  }

  const byTest = new Map<number, ExamAudioTrackRef[]>();
  const testOrder: number[] = [];
  let matchedCount = 0;

  for (const t of tracks) {
    const num = extractTestNumberFromTrackTitle(t.title);
    if (num !== null) {
      matchedCount++;
      if (!byTest.has(num)) {
        byTest.set(num, []);
        testOrder.push(num);
      }
      byTest.get(num)!.push(t);
    }
  }

  // If >= 75% of tracks belong to numbered Tests, group cleanly by Test number (1 unified timeline per Test)
  if (matchedCount >= Math.ceil(tracks.length * 0.75) && testOrder.length > 0) {
    // Attach any stray unmatched track (e.g. intro/outro) to the first test so nothing is dropped
    if (matchedCount < tracks.length) {
      const firstBucket = byTest.get(testOrder[0])!;
      for (const t of tracks) {
        if (extractTestNumberFromTrackTitle(t.title) === null) {
          firstBucket.push(t);
        }
      }
    }
    return testOrder.map((num) => {
      const segs = byTest.get(num)!;
      const padded = String(num).padStart(2, '0');
      return {
        id: `unified-test-${padded}`,
        label: `Test ${padded}`,
        segments: segs,
      };
    });
  }

  // Otherwise (e.g. IELTS Mindset split clips without Test numbers), merge all clips into 1 unified stream
  return [
    {
      id: 'unified-full-audio',
      label: fallbackLabel,
      segments: tracks,
    },
  ];
}

/**
 * Smart per-segment duration estimation for TOEIC split-track audio exams so the unified
 * timeline stays rock-steady (~41-44 min) instead of collapsing when a short 26s Part 1 track loads.
 */
function estimateUnloadedSegmentSec(index: number, segmentCount: number, fallbackSec: number): number {
  if (segmentCount >= 48 && segmentCount <= 58) {
    // Standard 54-track TOEIC split: 6 Part 1 (~27s), 25 Part 2 (~22s), 13 Part 3 (~72s), 10 Part 4 (~84s)
    if (index < 6) return 27;
    if (index < 31) return 22;
    if (index < 44) return 72;
    return 84;
  }
  if (segmentCount === 4) {
    // 4-part TOEIC split (e.g. YBM Vol 3 Part01..Part04)
    const partSec = [300, 560, 900, 840];
    return partSec[index] ?? 650;
  }
  return fallbackSec;
}

/**
 * Computes cumulative start offsets & total estimated duration for a unified multi-segment audio stream.
 * Uses real loaded durations for buffered segments and smart per-part defaults for unloaded segments
 * so the single seek bar stays smooth and accurate across the entire exam.
 */
export function computeUnifiedTimeline(
  knownDurations: Record<number, number>,
  segmentCount: number,
  defaultSegmentSec = 48
): { offsets: number[]; durations: number[]; totalSec: number } {
  const useSmartPartModel = (segmentCount >= 48 && segmentCount <= 58) || segmentCount === 4;
  const validKnown = Object.values(knownDurations).filter((d) => Number.isFinite(d) && d > 0);
  const avgSec =
    !useSmartPartModel && validKnown.length > 0
      ? validKnown.reduce((sum, v) => sum + v, 0) / validKnown.length
      : defaultSegmentSec;

  const offsets: number[] = [];
  const durations: number[] = [];
  let acc = 0;
  for (let i = 0; i < segmentCount; i++) {
    offsets.push(acc);
    const d =
      Number.isFinite(knownDurations[i]) && knownDurations[i] > 0
        ? knownDurations[i]
        : useSmartPartModel
          ? estimateUnloadedSegmentSec(i, segmentCount, defaultSegmentSec)
          : avgSec;
    durations.push(d);
    acc += d;
  }
  return { offsets, durations, totalSec: acc };
}

/**
 * Maps a global timeline timestamp (0 .. totalSec) to the exact segment index and local offset inside it.
 */
export function resolveGlobalSeek(
  globalSec: number,
  offsets: number[],
  durations: number[]
): { segIdx: number; localSec: number } {
  if (offsets.length === 0) return { segIdx: 0, localSec: 0 };
  const clamped = Math.max(0, globalSec);
  for (let i = 0; i < offsets.length; i++) {
    const start = offsets[i];
    const end = start + (durations[i] || 0);
    if (clamped < end || i === offsets.length - 1) {
      return {
        segIdx: i,
        localSec: Math.max(0, Math.min(Math.max(0, (durations[i] || 0) - 0.1), clamped - start)),
      };
    }
  }
  return { segIdx: 0, localSec: 0 };
}

export function formatAudioClock(rawSec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(rawSec) ? rawSec : 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
