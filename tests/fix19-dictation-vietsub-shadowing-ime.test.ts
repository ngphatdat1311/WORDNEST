import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  combineAbortSignals,
  createTimeoutAbortSignal,
} from '../src/lib/abort-signal.ts';
import {
  extractImeKeyFromKeyboardEvent,
  recoverEnglishFromVietnameseIme,
} from '../src/lib/vietnamese-ime-guard.ts';
import {
  isVietsubIdbUnavailable,
  loadLessonVietsubCache,
  resetVietsubCacheStateForTest,
  saveLessonVietsubCache,
  segmentTextSignature,
  type VietsubEntry,
} from '../src/lib/vietsub-cache.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

interface StoredMockRecord {
  lessonId: string;
  updatedAt: number;
  entries: Record<string, VietsubEntry>;
}

function withMockWindowIndexedDb<T>(
  mockIndexedDb: unknown,
  fn: () => Promise<T>
): Promise<T> {
  const globalObj = globalThis as unknown as { window?: { indexedDB?: unknown } };
  const hadWindow = 'window' in globalObj;
  const prevWindow = globalObj.window;
  globalObj.window = { indexedDB: mockIndexedDb };
  return fn().finally(() => {
    resetVietsubCacheStateForTest();
    if (hadWindow) {
      globalObj.window = prevWindow;
    } else {
      delete globalObj.window;
    }
  });
}

function createMockQuotaIndexedDb(options: {
  initialRecords: StoredMockRecord[];
  failQuotaCount: number;
}) {
  const storeMap = new Map<string, StoredMockRecord>();
  for (const r of options.initialRecords) {
    storeMap.set(r.lessonId, r);
  }
  let openCalls = 0;
  let putAttempts = 0;
  let remainingQuotaFails = options.failQuotaCount;
  const deletedKeys: string[] = [];

  const mockDb = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => ({}),
    close: () => {},
    onclose: null as (() => void) | null,
    onversionchange: null as (() => void) | null,
    transaction: () => {
      let hasPutInTx = false;
      const tx: {
        error: DOMException | Error | null;
        oncomplete: (() => void) | null;
        onerror: (() => void) | null;
        onabort: (() => void) | null;
        objectStore: () => unknown;
      } = {
        error: null,
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore: () => ({
          get: (key: string) => {
            const req: { result?: unknown; onsuccess: (() => void) | null; onerror: (() => void) | null } = {
              result: storeMap.get(key),
              onsuccess: null,
              onerror: null,
            };
            queueMicrotask(() => {
              req.onsuccess?.();
              tx.oncomplete?.();
            });
            return req;
          },
          getAll: () => {
            const req: { result?: unknown; onsuccess: (() => void) | null; onerror: (() => void) | null } = {
              result: Array.from(storeMap.values()),
              onsuccess: null,
              onerror: null,
            };
            queueMicrotask(() => {
              req.onsuccess?.();
              if (!hasPutInTx) {
                tx.oncomplete?.();
              }
            });
            return req;
          },
          delete: (key: string) => {
            deletedKeys.push(key);
            storeMap.delete(key);
            return {};
          },
          put: (record: StoredMockRecord) => {
            hasPutInTx = true;
            putAttempts += 1;
            const req: { error: DOMException | Error | null; onerror: (() => void) | null } = {
              error: null,
              onerror: null,
            };
            if (remainingQuotaFails > 0) {
              remainingQuotaFails -= 1;
              const quotaErr = Object.assign(new Error('Storage quota exceeded'), {
                name: 'QuotaExceededError',
                code: 22,
              });
              req.error = quotaErr;
              tx.error = quotaErr;
              queueMicrotask(() => {
                req.onerror?.();
                tx.onerror?.();
              });
            } else {
              storeMap.set(record.lessonId, record);
              queueMicrotask(() => {
                tx.oncomplete?.();
              });
            }
            return req;
          },
        }),
      };
      return tx;
    },
  };

  const indexedDB = {
    open: () => {
      openCalls += 1;
      const req: {
        result: typeof mockDb;
        onupgradeneeded: (() => void) | null;
        onsuccess: (() => void) | null;
        onerror: (() => void) | null;
        onblocked: (() => void) | null;
      } = {
        result: mockDb,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        req.onsuccess?.();
      });
      return req;
    },
  };

  return {
    indexedDB,
    storeMap,
    deletedKeys,
    getOpenCalls: () => openCalls,
    getPutAttempts: () => putAttempts,
  };
}

describe('Đợt Fix 19 — Dictation Studio, Vietsub IndexedDB, Shadowing iOS & Vietnamese IME', () => {
  describe('T6-07: vietsub-cache.ts incognito idbUnavailable & QuotaExceededError LRU eviction', () => {
    it('sets idbUnavailable=true on SecurityError and never retries indexedDB.open()', async () => {
      resetVietsubCacheStateForTest();
      let openCount = 0;
      const throwingIdb = {
        open: () => {
          openCount += 1;
          const err = new Error('The operation is insecure.');
          err.name = 'SecurityError';
          throw err;
        },
      };

      await withMockWindowIndexedDb(throwingIdb, async () => {
        const entry: VietsubEntry = {
          vi: 'Xin chào thế giới',
          source: 'ai',
          textSig: segmentTextSignature('Hello world'),
        };

        await saveLessonVietsubCache('lesson_incognito', { seg1: entry });
        assert.equal(isVietsubIdbUnavailable(), true);
        assert.equal(openCount, 1);

        // Subsequent reads/writes must NOT retry indexedDB.open() and must fall back cleanly to memory
        const loaded = await loadLessonVietsubCache('lesson_incognito');
        assert.deepEqual(loaded.seg1, entry);
        await saveLessonVietsubCache('lesson_incognito_2', { seg2: entry });
        const loaded2 = await loadLessonVietsubCache('lesson_incognito_2');
        assert.deepEqual(loaded2.seg2, entry);

        assert.equal(openCount, 1, 'indexedDB.open() must only be attempted once after failure');
      });
    });

    it('sets idbUnavailable=true when indexedDB.open() fires onerror', async () => {
      resetVietsubCacheStateForTest();
      let openCount = 0;
      const failingIdb = {
        open: () => {
          openCount += 1;
          const req: {
            onupgradeneeded: (() => void) | null;
            onsuccess: (() => void) | null;
            onerror: (() => void) | null;
            onblocked: (() => void) | null;
          } = {
            onupgradeneeded: null,
            onsuccess: null,
            onerror: null,
            onblocked: null,
          };
          queueMicrotask(() => req.onerror?.());
          return req;
        },
      };

      await withMockWindowIndexedDb(failingIdb, async () => {
        const initial = await loadLessonVietsubCache('lesson_err');
        assert.deepEqual(initial, {});
        assert.equal(isVietsubIdbUnavailable(), true);
        assert.equal(openCount, 1);

        await loadLessonVietsubCache('lesson_err');
        await saveLessonVietsubCache('lesson_err', {});
        assert.equal(openCount, 1);
      });
    });

    it('evicts oldest 50% records on QuotaExceededError and retries write once successfully', async () => {
      resetVietsubCacheStateForTest();
      const baseEntry: VietsubEntry = {
        vi: 'Bản dịch mẫu',
        source: 'google',
        textSig: segmentTextSignature('Sample text'),
      };
      const initialRecords: StoredMockRecord[] = [
        { lessonId: 'old_1', updatedAt: 1000, entries: { s1: baseEntry } },
        { lessonId: 'old_2', updatedAt: 2000, entries: { s1: baseEntry } },
        { lessonId: 'old_3', updatedAt: 3000, entries: { s1: baseEntry } },
        { lessonId: 'new_4', updatedAt: 4000, entries: { s1: baseEntry } },
        { lessonId: 'new_5', updatedAt: 5000, entries: { s1: baseEntry } },
        { lessonId: 'new_6', updatedAt: 6000, entries: { s1: baseEntry } },
      ];

      const mock = createMockQuotaIndexedDb({ initialRecords, failQuotaCount: 1 });

      await withMockWindowIndexedDb(mock.indexedDB, async () => {
        const freshEntry: VietsubEntry = {
          vi: 'Câu mới sau khi dọn 50%',
          source: 'ai',
          textSig: segmentTextSignature('Fresh sentence'),
        };

        await saveLessonVietsubCache('fresh_lesson', { seg_new: freshEntry });

        assert.equal(mock.getPutAttempts(), 2, 'Should retry put exactly once after QuotaExceededError');
        assert.deepEqual(
          mock.deletedKeys,
          ['old_1', 'old_2', 'old_3'],
          'Must evict oldest 50% lessons sorted by updatedAt'
        );
        assert.ok(mock.storeMap.has('fresh_lesson'), 'Fresh lesson must be persisted on retry');
        assert.ok(mock.storeMap.has('new_4') && mock.storeMap.has('new_5') && mock.storeMap.has('new_6'));

        const loaded = await loadLessonVietsubCache('fresh_lesson');
        assert.deepEqual(loaded.seg_new, freshEntry);
      });
    });

    it('falls back safely to in-memory cache without throwing if retry still hits QuotaExceededError', async () => {
      resetVietsubCacheStateForTest();
      const mock = createMockQuotaIndexedDb({
        initialRecords: [
          { lessonId: 'old_only', updatedAt: 1000, entries: {} },
        ],
        failQuotaCount: 5,
      });

      await withMockWindowIndexedDb(mock.indexedDB, async () => {
        const entry: VietsubEntry = {
          vi: 'Lưu tạm trong RAM',
          source: 'manual',
          textSig: segmentTextSignature('Memory fallback'),
        };
        await assert.doesNotReject(() => saveLessonVietsubCache('ram_lesson', { s1: entry }));
        assert.equal(mock.getPutAttempts(), 2, 'Should stop after 1 retry on persistent QuotaExceededError');
        const loaded = await loadLessonVietsubCache('ram_lesson');
        assert.deepEqual(loaded.s1, entry);
      });
    });
  });

  describe('T6-03: YouTube Player onError handling & fallback UI', () => {
    it('registers onError in YT.Player and classifies error codes 2, 5, 100, 101, 150, 153', () => {
      const playerHook = readRepoFile('src/components/dictation/studio/useYouTubeDictationPlayer.ts');
      const windowTypes = readRepoFile('src/types/window.d.ts');
      const headerBar = readRepoFile('src/components/dictation/studio/DictationHeaderBar.tsx');
      const studio = readRepoFile('src/components/dictation/DictationPlayerStudio.tsx');

      assert.match(windowTypes, /onError\?:/);
      assert.match(playerHook, /onError:\s*\(e\)\s*=>/);
      assert.match(playerHook, /case\s+2:/);
      assert.match(playerHook, /case\s+5:/);
      assert.match(playerHook, /case\s+100:/);
      assert.match(playerHook, /case\s+101:/);
      assert.match(playerHook, /case\s+150:/);
      assert.match(playerHook, /case\s+153:/);
      assert.match(playerHook, /https:\/\/www\.youtube\.com\/watch\?v=/);
      assert.match(playerHook, /retryLoadPlayer/);

      assert.match(headerBar, /data-testid="youtube-player-error"/);
      assert.match(headerBar, /Mở trực tiếp trên YouTube/);
      assert.match(headerBar, /rel="noopener noreferrer"/);
      assert.match(headerBar, /Thử tải lại/);
      assert.match(headerBar, /Nghe bằng giọng đọc TTS/);

      assert.match(studio, /playerError=\{player\.playerError\}/);
      assert.match(studio, /onRetryLoadPlayer=\{player\.retryLoadPlayer\}/);
      assert.match(studio, /onSpeakCurrentSegmentTts=/);
    });
  });

  describe('T6-07: useVietsubPipeline activeViAbortsRef & transcriptVersionRef race guard', () => {
    it('aborts all active Vietsub requests on transcript change/unmount and drops stale versions', () => {
      const pipeline = readRepoFile('src/components/dictation/studio/useVietsubPipeline.ts');

      assert.match(pipeline, /activeViAbortsRef\s*=\s*useRef<Set<AbortController>>/);
      assert.match(pipeline, /transcriptVersionRef\s*=\s*useRef\(0\)/);
      assert.match(pipeline, /transcriptSignature\s*=\s*useMemo/);
      assert.match(pipeline, /abortActiveViRequests/);
      assert.match(pipeline, /transcriptVersionRef\.current\s*\+=\s*1/);
      assert.match(pipeline, /for\s*\(const ctrl of activeViAbortsRef\.current\)\s*\{\s*ctrl\.abort\(\);/);
      assert.match(pipeline, /transcriptVersionRef\.current\s*!==\s*requestVersion/);
      assert.match(pipeline, /\[lesson\.id,\s*transcriptSignature,\s*abortActiveViRequests\]/);
    });
  });

  describe('T6-08: ShadowingPanel iOS/Safari < 17.4 AbortSignal fallback & MediaRecorder onstop mic cleanup', () => {
    it('combineAbortSignals works cleanly when AbortSignal.any is unavailable (iOS/Safari < 17.4)', () => {
      const originalAny = AbortSignal.any;
      try {
        // Simulate Safari < 17.4 where AbortSignal.any is undefined
        Object.defineProperty(AbortSignal, 'any', {
          value: undefined,
          configurable: true,
          writable: true,
        });

        const c1 = new AbortController();
        const c2 = new AbortController();
        const { signal, cleanup } = combineAbortSignals([c1.signal, c2.signal]);
        assert.equal(signal.aborted, false);

        c2.abort('ios-timeout');
        assert.equal(signal.aborted, true);
        assert.equal(signal.reason, 'ios-timeout');
        cleanup();

        // Verify cleanup prevents future aborts from leaking or throwing
        const c3 = new AbortController();
        const c4 = new AbortController();
        const combined2 = combineAbortSignals([c3.signal, c4.signal]);
        combined2.cleanup();
        c3.abort('after-cleanup');
        assert.equal(combined2.signal.aborted, false);
      } finally {
        Object.defineProperty(AbortSignal, 'any', {
          value: originalAny,
          configurable: true,
          writable: true,
        });
      }
    });

    it('createTimeoutAbortSignal aborts with TimeoutError and supports clean cancellation', async () => {
      const fast = createTimeoutAbortSignal(25);
      assert.equal(fast.signal.aborted, false);
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(fast.signal.aborted, true);
      assert.equal((fast.signal.reason as { name?: string })?.name, 'TimeoutError');
      fast.cleanup();

      const cancelled = createTimeoutAbortSignal(25);
      cancelled.cleanup();
      await new Promise((r) => setTimeout(r, 45));
      assert.equal(cancelled.signal.aborted, false);
    });

    it('ShadowingPanel avoids raw AbortSignal.any and stops mic tracks inside recorder.onstop', () => {
      const shadowing = readRepoFile('src/components/ShadowingPanel.tsx');

      assert.equal(
        /AbortSignal\.any\s*\(/.test(shadowing),
        false,
        'ShadowingPanel.tsx must not call raw AbortSignal.any(...)'
      );
      assert.match(shadowing, /combineAbortSignals\(/);
      assert.match(shadowing, /createTimeoutAbortSignal\(/);
      assert.match(shadowing, /combinedAbort\.cleanup\(\)/);

      // Mic tracks must be released inside recorder.onstop and recorder.onerror, NOT immediately after recorder.stop()
      const onstopIdx = shadowing.indexOf('recorder.onstop = () => {');
      assert.ok(onstopIdx !== -1, 'Missing recorder.onstop handler');
      const onstopSlice = shadowing.slice(onstopIdx, onstopIdx + 500);
      assert.match(
        onstopSlice,
        /releaseMediaStream\(stream\)/,
        'recorder.onstop must release microphone tracks after flush'
      );

      const onerrorIdx = shadowing.indexOf('recorder.onerror = () => {');
      assert.ok(onerrorIdx !== -1, 'Missing recorder.onerror handler');
      const onerrorSlice = shadowing.slice(onerrorIdx, onerrorIdx + 450);
      assert.match(onerrorSlice, /releaseMediaStream\(stream\)/);

      const stopHwStart = shadowing.indexOf('const stopRecordingHardware = useCallback(');
      const stopHwEnd = shadowing.indexOf('[cleanupMeter, releaseMediaStream]', stopHwStart);
      assert.ok(stopHwStart !== -1 && stopHwEnd !== -1);
      const stopHwBody = shadowing.slice(stopHwStart, stopHwEnd);
      assert.equal(
        /mediaStreamRef\.current\.getTracks\(\)\.forEach/.test(stopHwBody),
        false,
        'stopRecordingHardware must not stop tracks eagerly before MediaRecorder finishes flushing'
      );
    });
  });

  describe('T6-11: Vietnamese IME VNI digit preservation & cursorOffsetDelta caret positioning', () => {
    it('preserves English digits under VNI (top1 must not become tops) while keeping Telex intact', () => {
      // VNI keystroke: typing '1' after 'top' turns 'top' -> 'tóp' in OS IME
      const top1 = recoverEnglishFromVietnameseIme('top', 'tóp', 3, { lastKey: '1' });
      assert.equal(top1.value, 'top1');
      assert.equal(top1.cursorOffsetDelta, 1);

      const part2 = recoverEnglishFromVietnameseIme('part', 'pàrt', 4, { lastKey: '2' });
      assert.equal(part2.value, 'part2');
      assert.equal(part2.cursorOffsetDelta, 1);

      // Explicit VNI mode recovers 1..9 accurately
      assert.equal(recoverEnglishFromVietnameseIme('top', 'tóp', 3, { imeMode: 'vni' }).value, 'top1');
      assert.equal(recoverEnglishFromVietnameseIme('level', 'lẻvel', 5, { imeMode: 'vni' }).value, 'level3');
      assert.equal(recoverEnglishFromVietnameseIme('test', 'têst', 4, { imeMode: 'vni' }).value, 'test6');
      assert.equal(recoverEnglishFromVietnameseIme('a', 'ă', 1, { imeMode: 'vni' }).value, 'a8');
      assert.equal(recoverEnglishFromVietnameseIme('d', 'đ', 1, { imeMode: 'vni' }).value, 'd9');

      // Pure alphanumeric & digit strings stay intact
      assert.equal(recoverEnglishFromVietnameseIme('v', 'v3', 2, { lastKey: '3' }).value, 'v3');
      assert.equal(recoverEnglishFromVietnameseIme('mp', 'mp3', 3, { lastKey: '3' }).value, 'mp3');
      assert.equal(recoverEnglishFromVietnameseIme('202', '2026', 4, { lastKey: '6' }).value, '2026');

      // Alphanumeric tokens with lingering VNI marks never become bogus Telex letters
      assert.equal(recoverEnglishFromVietnameseIme('', 'tóp2').value, 'top2');
      assert.equal(recoverEnglishFromVietnameseIme('', 'pàrt2').value, 'part2');

      // Mid-sentence editing computes accurate cursorOffsetDelta
      const midVni = recoverEnglishFromVietnameseIme('top end', 'tóp end', 3, { lastKey: '1' });
      assert.equal(midVni.value, 'top1 end');
      assert.equal(3 + midVni.cursorOffsetDelta, 4);

      // Standard Telex behavior remains 100% backward compatible
      assert.equal(recoverEnglishFromVietnameseIme('thi', 'thí', 3).value, 'this');
      assert.equal(recoverEnglishFromVietnameseIme('fre', 'frê', 3).value, 'free');
      assert.equal(recoverEnglishFromVietnameseIme('ad', 'ađ', 2).value, 'add');
      assert.equal(recoverEnglishFromVietnameseIme('', 'café').value, 'café');

      // KeyboardEvent digit extraction works even when OS IME reports e.key === 'Process'
      assert.equal(extractImeKeyFromKeyboardEvent({ key: 'Process', code: 'Digit1' }), '1');
      assert.equal(extractImeKeyFromKeyboardEvent({ key: 'Process', code: 'Numpad2' }), '2');
      assert.equal(extractImeKeyFromKeyboardEvent({ key: '1', code: 'Digit1' }), '1');
      assert.equal(extractImeKeyFromKeyboardEvent({ key: 'a', ctrlKey: true }), null);
    });

    it('applies cursorOffsetDelta with setSelectionRange in DictationPlayerStudio & AddWordView', () => {
      const studio = readRepoFile('src/components/dictation/DictationPlayerStudio.tsx');
      const typingArea = readRepoFile('src/components/dictation/studio/DictationTypingArea.tsx');
      const addWord = readRepoFile('src/components/AddWordView.tsx');

      assert.match(typingArea, /extractImeKeyFromKeyboardEvent/);
      assert.match(typingArea, /consumeRecentImeKey\(\)/);

      assert.match(studio, /imeRes\.cursorOffsetDelta/);
      assert.match(studio, /el\.setSelectionRange\(nextPos,\s*nextPos\)/);

      assert.match(addWord, /extractImeKeyFromKeyboardEvent/);
      assert.match(addWord, /rec\.cursorOffsetDelta/);
      assert.match(addWord, /el\.setSelectionRange\(nextPos,\s*nextPos\)/);
    });
  });

  describe('T6-12: Dictation onEnded timer cleanup & Shared Key Pool direct AI transcribe', () => {
    it('tracks onAudioEnded timeout in autoAdvanceTimerRef and clears it on pause/segment/unmount', () => {
      const studio = readRepoFile('src/components/dictation/DictationPlayerStudio.tsx');

      assert.match(studio, /const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> \| null>\(null\)/);
      assert.match(studio, /const clearAutoAdvanceTimer = useCallback/);

      const onAudioEndedIdx = studio.indexOf('onAudioEnded={() => {');
      assert.ok(onAudioEndedIdx !== -1);
      const onAudioEndedSlice = studio.slice(onAudioEndedIdx, onAudioEndedIdx + 420);
      assert.match(onAudioEndedSlice, /clearAutoAdvanceTimer\(\)/);
      assert.match(onAudioEndedSlice, /autoAdvanceTimerRef\.current\s*=\s*setTimeout\(/);

      const onAudioPauseIdx = studio.indexOf('onAudioPause={() => {');
      assert.ok(onAudioPauseIdx !== -1);
      const onAudioPauseSlice = studio.slice(onAudioPauseIdx, onAudioPauseIdx + 220);
      assert.match(onAudioPauseSlice, /clearAutoAdvanceTimer\(\)/);
    });

    it('calls handleAiTranscribeVideo (Shared Key Pool) directly without forcing BYOK modal upfront', () => {
      const studio = readRepoFile('src/components/dictation/DictationPlayerStudio.tsx');
      const triggerIdx = studio.indexOf('const handleTriggerAiTranscribe = () => {');
      assert.ok(triggerIdx !== -1);
      const triggerSlice = studio.slice(triggerIdx, triggerIdx + 200);

      assert.match(triggerSlice, /void handleAiTranscribeVideo\(\);/);
      assert.equal(
        /setShowManualModal\(true\)/.test(triggerSlice),
        false,
        'handleTriggerAiTranscribe must NOT block logged-in users with BYOK modal before calling Shared Key Pool'
      );
      assert.match(studio, /\/api\/youtube\/transcript\?url=\$\{encodeURIComponent\(lesson\.youtubeId\)\}&forceAi=1/);
    });
  });

  describe('Code quality hygiene across all modified Fix 19 files', () => {
    it('has zero explicit `any` and zero `@ts-ignore` / `@ts-nocheck`', () => {
      const touchedFiles = [
        'src/lib/abort-signal.ts',
        'src/lib/vietsub-cache.ts',
        'src/lib/vietnamese-ime-guard.ts',
        'src/components/ShadowingPanel.tsx',
        'src/components/AddWordView.tsx',
        'src/components/dictation/DictationPlayerStudio.tsx',
        'src/components/dictation/studio/useYouTubeDictationPlayer.ts',
        'src/components/dictation/studio/useVietsubPipeline.ts',
        'src/components/dictation/studio/DictationHeaderBar.tsx',
        'src/components/dictation/studio/DictationTypingArea.tsx',
        'src/components/dictation/studio/dictation-studio-types.ts',
      ];
      const forbiddenAny = /(?::\s*any\b|\bas\s+any\b|<any>)/;
      const forbiddenIgnore = /@ts-(?:ignore|nocheck)/;

      for (const rel of touchedFiles) {
        const content = readRepoFile(rel);
        assert.equal(forbiddenAny.test(content), false, `Explicit any found in ${rel}`);
        assert.equal(forbiddenIgnore.test(content), false, `@ts-ignore found in ${rel}`);
      }
    });
  });
});
