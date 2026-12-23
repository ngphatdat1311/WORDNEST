import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeUnifiedTimeline,
  extractTestNumberFromTrackTitle,
  formatAudioClock,
  groupTracksIntoUnifiedTests,
  resolveGlobalSeek,
} from '../src/lib/unified-exam-audio.ts';

describe('Unified Single-Timeline Exam Audio Engine', () => {
  it('merges ETS 2026 54 split tracks into 1 single unified Test 01 stream', () => {
    const tracks = Array.from({ length: 54 }, (_, i) => ({
      id: `t-${i + 1}`,
      title: `T01 · ${i + 1}/54 (E26-T01-${String(i + 1).padStart(2, '0')})`,
      url: `/api/drive-media?id=e26_${i + 1}`,
    }));
    const unified = groupTracksIntoUnifiedTests(tracks);
    assert.equal(unified.length, 1);
    assert.equal(unified[0].label, 'Test 01');
    assert.equal(unified[0].segments.length, 54);
  });

  it('groups ETS 2019 & YBM Vol 3 split-per-part tracks into 1 unified stream per Test', () => {
    const ybmTracks = [
      { id: '1', title: 'Test 01_Part01', url: '/a1' },
      { id: '2', title: 'Test 01_Part02', url: '/a2' },
      { id: '3', title: 'Test 01_Part03', url: '/a3' },
      { id: '4', title: 'Test 01_Part04', url: '/a4' },
      { id: '5', title: 'Test 02_Part01', url: '/b1' },
      { id: '6', title: 'Test 02_Part02', url: '/b2' },
      { id: '7', title: 'Test 02_Part03', url: '/b3' },
      { id: '8', title: 'Test 02_Part04', url: '/b4' },
    ];
    const unified = groupTracksIntoUnifiedTests(ybmTracks);
    assert.equal(unified.length, 2);
    assert.equal(unified[0].label, 'Test 01');
    assert.equal(unified[0].segments.length, 4);
    assert.equal(unified[1].label, 'Test 02');
    assert.equal(unified[1].segments.length, 4);
  });

  it('merges non-numbered IELTS Mindset clips into 1 single Full Audio stream', () => {
    const mindsetTracks = [
      { id: 'm1', title: 'Mindset_L1_02', url: '/m1' },
      { id: 'm2', title: 'Mindset_L1_03', url: '/m2' },
      { id: 'm3', title: 'Mindset_L1_04', url: '/m3' },
    ];
    const unified = groupTracksIntoUnifiedTests(mindsetTracks);
    assert.equal(unified.length, 1);
    assert.equal(unified[0].label, 'Full Audio');
    assert.equal(unified[0].segments.length, 3);
  });

  it('computes unified timeline offsets and maps global seek to exact segment + local second', () => {
    assert.equal(extractTestNumberFromTrackTitle('Test-03-Part-4-89-91'), 3);
    const tl = computeUnifiedTimeline({ 0: 30, 1: 60 }, 6, 45);
    // Generic 6-segment book: avg of known durations (30, 60) is 45 -> [30, 60, 45, 45, 45, 45]
    assert.deepEqual(tl.offsets, [0, 30, 90, 135, 180, 225]);
    assert.equal(tl.totalSec, 270);

    const pos = resolveGlobalSeek(102, tl.offsets, tl.durations);
    assert.equal(pos.segIdx, 2);
    assert.equal(pos.localSec, 12);
    assert.equal(formatAudioClock(102), '01:42');

    // Smart TOEIC 54-track duration model must NOT collapse to 23m when Track 1 (26s) loads!
    const ets26Tl = computeUnifiedTimeline({ 0: 26 }, 54, 48);
    assert.ok(
      ets26Tl.totalSec >= 2400 && ets26Tl.totalSec <= 2700,
      `Expected ~41m total, got ${ets26Tl.totalSec}s`
    );
  });
});
