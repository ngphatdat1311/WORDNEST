import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  addDaysToDateKey,
  computeRetrievability,
  computeSrsNext,
  computeUpdatedStreak,
  getEffectiveStreakCount,
  localDateKey,
  resolveFsrsState,
} from '../src/lib/srs.ts';
import {
  buildAutoCollapsedXMindMap,
  computeSafePngExportDimensions,
  computeXMindLayout,
  countXMindNodes,
  XMIND_AUTO_COLLAPSE_THRESHOLD,
  XMIND_PNG_MAX_AREA,
  XMIND_PNG_MAX_DIM,
  type XMindNodeInput,
} from '../src/lib/xmind-layout.ts';
import {
  cleanupArcadeSfxListeners,
  startArcadeBgm,
  stopArcadeBgm,
} from '../src/lib/arcade-sfx.ts';
import type { WordItem } from '../src/types/wordnest.ts';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeWord(overrides: Partial<WordItem> = {}): WordItem {
  return {
    id: 'w_fix20',
    word: 'resilient',
    phonetic: '/rɪˈzɪl.jənt/',
    meaning: 'kiên cường, bền bỉ',
    example: 'She remained resilient during the crisis.',
    type: 'adj',
    category: 'IELTS',
    level: 'medium',
    mastery: 0,
    known: 0,
    seen: 0,
    folderIds: [],
    ...overrides,
  };
}

describe('Fix 20 — T6-10: FSRS v5 Hardening & UTC+7 Timezone', () => {
  it('guards computeRetrievability against NaN, Infinity, -Infinity, and negative values', () => {
    const cases: Array<[number, number]> = [
      [Number.NaN, 10],
      [10, Number.NaN],
      [Number.NaN, Number.NaN],
      [Number.POSITIVE_INFINITY, 10],
      [10, Number.POSITIVE_INFINITY],
      [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
      [Number.NEGATIVE_INFINITY, 10],
      [-5, 10],
      [10, -5],
      [-5, -5],
      [0, 0],
    ];
    for (const [elapsed, stability] of cases) {
      const r = computeRetrievability(elapsed, stability);
      assert.equal(Number.isFinite(r), true, `Expected finite result for (${elapsed}, ${stability}), got ${r}`);
      assert.ok(r >= 0 && r <= 1, `Expected result in [0, 1] for (${elapsed}, ${stability}), got ${r}`);
    }
    assert.equal(computeRetrievability(-5, 10), 1);
    assert.equal(computeRetrievability(10, -5), 0);
    assert.equal(computeRetrievability(Number.POSITIVE_INFINITY, 10), 0);
  });

  it('guards addDaysToDateKey against huge offsets and invalid dates without emitting NaN-NaN-NaN', () => {
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;

    const hugePos = addDaysToDateKey('2026-01-01', 1e9);
    assert.match(hugePos, isoRe);
    assert.ok(!hugePos.includes('NaN'));
    assert.equal(hugePos, addDaysToDateKey('2026-01-01', 36500));

    const hugeNeg = addDaysToDateKey('2026-01-01', -1e9);
    assert.match(hugeNeg, isoRe);
    assert.ok(!hugeNeg.includes('NaN'));

    const nanDays = addDaysToDateKey('2026-01-01', Number.NaN);
    assert.equal(nanDays, '2026-01-01');

    const infDays = addDaysToDateKey('2026-01-01', Number.POSITIVE_INFINITY);
    assert.equal(infDays, '2026-01-01');

    const invalidInput = addDaysToDateKey('invalid-date', 5);
    assert.match(invalidInput, isoRe);
    assert.ok(!invalidInput.includes('NaN'));

    const invalidCalendar = addDaysToDateKey('2026-02-31', 1);
    assert.match(invalidCalendar, isoRe);
    assert.ok(!invalidCalendar.includes('NaN'));
  });

  it('prevents streak freeze/corruption on invalid-date and recovers safely', () => {
    // Previously 'invalid-date' >= '2026-11-26' evaluated true in lexicographical order!
    const effCorrupt = getEffectiveStreakCount(
      { count: 12, lastDate: 'invalid-date', history: {}, freezes: 1, frozenDates: [] },
      '2026-11-26'
    );
    assert.equal(effCorrupt, 0);

    // If history contains valid yesterday entry, safely recover streak!
    const effRecovered = getEffectiveStreakCount(
      {
        count: 7,
        lastDate: 'invalid-date',
        history: { '2026-11-25': 3 },
        freezes: 1,
        frozenDates: [],
      },
      '2026-11-26'
    );
    assert.equal(effRecovered, 7);

    // computeUpdatedStreak must heal corrupt lastDate back to today without NaN or freezing
    const updatedNoHistory = computeUpdatedStreak(
      { count: 12, lastDate: 'invalid-date', history: {}, freezes: 1, frozenDates: [] },
      '2026-11-26'
    );
    assert.equal(updatedNoHistory.next.lastDate, '2026-11-26');
    assert.equal(updatedNoHistory.next.count, 1);

    const updatedWithHistory = computeUpdatedStreak(
      {
        count: 5,
        lastDate: 'invalid-date',
        history: { '2026-11-25': 2 },
        freezes: 1,
        frozenDates: [],
      },
      '2026-11-26'
    );
    assert.equal(updatedWithHistory.next.lastDate, '2026-11-26');
    assert.equal(updatedWithHistory.next.count, 6);
  });

  it('migrates legacy SM-2 words with reps === 0 while preserving prior study/lapse history', () => {
    const lapsedLegacy = makeWord({
      srsReps: 0,
      srsInterval: 1,
      srsLapses: 3,
      srsEase: 1.9,
      seen: 7,
      known: 2,
      srsDue: '2026-11-20',
    });
    const state = resolveFsrsState(lapsedLegacy);
    assert.equal(state.isNew, false, 'Lapsed SM-2 word should not be reset to isNew');
    assert.ok(state.stability >= 0.4 && state.stability <= 1.5);
    assert.ok(state.difficulty > 7.5, `Expected elevated difficulty for lapsed SM-2 word, got ${state.difficulty}`);

    const intervalLegacy = makeWord({
      srsReps: 0,
      srsInterval: 6,
      srsEase: 2.5,
      seen: 4,
      known: 3,
    });
    const intervalState = resolveFsrsState(intervalLegacy);
    assert.equal(intervalState.isNew, false);
    assert.equal(intervalState.stability, 6);

    // Next review computation on malformed word still yields finite valid values
    const next = computeSrsNext(
      makeWord({ srsStability: Number.NaN, srsDifficulty: Number.POSITIVE_INFINITY, srsReps: 0, srsLapses: 2 }),
      'good',
      'invalid-date'
    );
    assert.equal(Number.isFinite(next.srsStability), true);
    assert.equal(Number.isFinite(next.srsDifficulty), true);
    assert.match(next.srsDue, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(next.srsLastReview, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('formats localDateKey consistently in Asia/Ho_Chi_Minh (UTC+7)', () => {
    // 16:59:59 UTC is 23:59:59 UTC+7 (same calendar day)
    assert.equal(localDateKey(new Date('2026-05-10T16:59:59.000Z')), '2026-05-10');
    // 17:00:00 UTC is 00:00:00 next day in UTC+7
    assert.equal(localDateKey(new Date('2026-05-10T17:00:00.000Z')), '2026-05-11');
    // Invalid Date falls back safely without NaN
    const fallback = localDateKey(new Date('not-a-valid-date'));
    assert.match(fallback, /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('Fix 20 — T6-05 & T9-07: arcade-sfx Listener Lifecycle (No Permanent Window Listeners)', () => {
  it('registers pointerdown/keydown with { once: true, passive: true } and removes both on first gesture', () => {
    type ListenerEntry = {
      type: string;
      fn: EventListenerOrEventListenerObject;
      options?: boolean | AddEventListenerOptions;
    };
    const activeListeners: ListenerEntry[] = [];
    const addedOptions: Array<{ type: string; options?: boolean | AddEventListenerOptions }> = [];

    const mockWindow = {
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      addEventListener(
        type: string,
        fn: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions
      ) {
        activeListeners.push({ type, fn, options });
        addedOptions.push({ type, options });
      },
      removeEventListener(type: string, fn: EventListenerOrEventListenerObject) {
        const idx = activeListeners.findIndex((l) => l.type === type && l.fn === fn);
        if (idx !== -1) activeListeners.splice(idx, 1);
      },
    };

    const prevWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = mockWindow;
    try {
      cleanupArcadeSfxListeners();
      startArcadeBgm('cozy');
      assert.equal(activeListeners.length, 2, 'Should register pointerdown + keydown unlock listeners');
      for (const entry of addedOptions) {
        const opts = entry.options as AddEventListenerOptions | undefined;
        assert.equal(opts?.once, true, `${entry.type} must be registered with once: true`);
        assert.equal(opts?.passive, true, `${entry.type} must be registered with passive: true`);
      }

      // Simulate pointerdown triggering the unlock handler
      const pointerHandler = activeListeners.find((l) => l.type === 'pointerdown')?.fn;
      assert.ok(typeof pointerHandler === 'function');
      (pointerHandler as () => void)();

      assert.equal(
        activeListeners.length,
        0,
        'Triggering either pointerdown or keydown must remove BOTH window listeners immediately'
      );

      // Re-bind and verify stopArcadeBgm(true) cleans up listeners too
      startArcadeBgm('upbeat');
      assert.equal(activeListeners.length, 2);
      stopArcadeBgm(true);
      assert.equal(activeListeners.length, 0, 'stopArcadeBgm(true) must clean up pending unlock listeners');
    } finally {
      stopArcadeBgm(true);
      cleanupArcadeSfxListeners();
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    }
  });
});

describe('Fix 20 — T6-04 & T6-13: Mindmap 500-2000 Words Perf, Pinch Guard & Safe PNG Export', () => {
  function makeLargeVocabTree(wordCount: number): XMindNodeInput {
    const branchCount = 10;
    const perBranch = Math.ceil(wordCount / branchCount);
    const children: XMindNodeInput[] = [];
    let idSeq = 0;
    for (let b = 0; b < branchCount; b++) {
      const leaves: XMindNodeInput[] = [];
      for (let i = 0; i < perBranch && idSeq < wordCount; i++, idSeq++) {
        leaves.push({
          id: `w_${idSeq}`,
          label: `word_${idSeq}`,
          sublabel: `nghĩa ${idSeq}`,
        });
      }
      children.push({
        id: `branch_${b}`,
        label: `Chủ đề ${b + 1}`,
        badge: `${leaves.length}`,
        children: leaves,
      });
    }
    return {
      id: 'large-root',
      label: 'Kho 1500 từ',
      children,
    };
  }

  it('auto-collapses depth 2+ branches when tree exceeds 80 nodes (500-2000 words render < 20 nodes initially)', () => {
    const smallTree = makeLargeVocabTree(30);
    assert.ok(countXMindNodes(smallTree) <= XMIND_AUTO_COLLAPSE_THRESHOLD);
    assert.deepEqual(buildAutoCollapsedXMindMap(smallTree), {});

    const largeTree = makeLargeVocabTree(1500);
    assert.equal(countXMindNodes(largeTree), 1511);
    const collapsedMap = buildAutoCollapsedXMindMap(largeTree);
    assert.equal(Object.keys(collapsedMap).length, 10);

    const layout = computeXMindLayout(largeTree, 'balanced', collapsedMap);
    // Only root (1) + 10 overview branches = 11 DOM/SVG nodes rendered initially instead of 1511!
    assert.equal(layout.nodes.length, 11);
    assert.ok(layout.nodes.filter((n) => n.depth === 1).every((n) => n.collapsed));
  });

  it('clamps PNG export canvas dimensions to <= 12,000px per side and <= 64,000,000 pixels area', () => {
    const normal = computeSafePngExportDimensions(1200, 800, 2);
    assert.equal(normal.width, 2400);
    assert.equal(normal.height, 1600);
    assert.equal(normal.downscaled, false);

    const hugeTall = computeSafePngExportDimensions(2000, 25000, 2);
    assert.ok(hugeTall.width <= XMIND_PNG_MAX_DIM);
    assert.ok(hugeTall.height <= XMIND_PNG_MAX_DIM);
    assert.ok(hugeTall.width * hugeTall.height <= XMIND_PNG_MAX_AREA);
    assert.equal(hugeTall.downscaled, true);

    const hugeArea = computeSafePngExportDimensions(9000, 9000, 2);
    assert.ok(hugeArea.width <= XMIND_PNG_MAX_DIM);
    assert.ok(hugeArea.height <= XMIND_PNG_MAX_DIM);
    assert.ok(hugeArea.width * hugeArea.height <= XMIND_PNG_MAX_AREA);
    assert.equal(hugeArea.downscaled, true);
  });

  it('verifies XMindCanvas implements ref-based 60fps pan, React.memo layers, 2-finger guard, and verified toBlob PNG export', () => {
    const src = readSrc('src/components/mindmap/XMindCanvas.tsx');
    assert.ok(src.includes('buildAutoCollapsedXMindMap'), 'Must auto-collapse large trees');
    assert.ok(src.includes('canvasLayerRef'), 'Must manipulate transform directly via ref');
    assert.ok(src.includes('activePointersRef') && src.includes('!e.isPrimary'), 'Must guard against 2-finger pinch jump');
    assert.ok(src.includes('memo(function XMindNodesLayer'), 'Must memoize node list');
    assert.ok(src.includes('memo(function XMindEdgesLayer'), 'Must memoize SVG edge layer');
    assert.ok(src.includes('computeSafePngExportDimensions'), 'Must clamp PNG export canvas size');
    assert.ok(src.includes('canvas.toBlob'), 'Must verify PNG output via canvas.toBlob before success toast');

    // Ensure handlePointerMove does NOT call setPan on every pointermove pixel
    const moveMatch = src.match(/const handlePointerMove = [\s\S]*?^\s{2}\};/m);
    assert.ok(moveMatch, 'handlePointerMove should exist');
    assert.equal(moveMatch[0].includes('setPan('), false, 'handlePointerMove must NOT call setPan on every frame');
  });
});

describe('Fix 20 — T6-09, T6-12 & T6-13: AirCombat 2.0 & Mini-Games Mobile + Visibility Pause', () => {
  it('hardens AirCombatView: EMP updates g.wave, scrollable overlays, tap-to-lock, visibility pause, timersRef cleanup', () => {
    const src = readSrc('src/components/AirCombatView.tsx');

    // EMP updates g.wave
    const empBlock = src.match(/const triggerEmpBlast = useCallback\([\s\S]*?\}, \[phase, empCharges, showToast\]\);/);
    assert.ok(empBlock, 'triggerEmpBlast block must exist');
    assert.ok(empBlock[0].includes('g.wave = nextWave'), 'triggerEmpBlast must update g.wave');
    assert.ok(empBlock[0].includes('setWave(g.wave)'), 'triggerEmpBlast must sync setWave(g.wave)');

    // Scrollable overlays without rigid top-clipping justify-center on mobile
    assert.ok(
      src.includes('overflow-y-auto flex justify-center items-start sm:items-center py-4'),
      'Overlays must be scrollable with items-start sm:items-center py-4'
    );

    // Tap-to-lock directly on canvas
    assert.ok(src.includes('onPointerDown={handleCanvasPointerDown}'), 'Canvas must support tap-to-lock');
    assert.ok(src.includes('g.lockedId = bestHit.id'), 'Tap-to-lock must update g.lockedId');

    // Visibility pause + timersRef cleanup (no leaked raw setTimeout)
    assert.ok(src.includes("document.addEventListener('visibilitychange'"), 'Must pause on visibilitychange');
    assert.ok(src.includes('timersRef') && src.includes('clearTimeout(id)'), 'Must clean up timersRef on unmount');
  });

  it('fixes MatchRushGame mobile readable grid (>=12px), VocabBossBattle/WordBomb aspect ratio, and visibilitychange pause', () => {
    const matchSrc = readSrc('src/components/game/MatchRushGame.tsx');
    assert.ok(matchSrc.includes('sm:hidden'), 'MatchRushGame must provide crisp readable mobile touch grid');
    assert.ok(matchSrc.includes('text-[13px]') && matchSrc.includes('text-sm'), 'Mobile MatchRush cards must use readable >= 12px text');
    assert.ok(matchSrc.includes("document.addEventListener('visibilitychange'"), 'MatchRushGame must pause on visibilitychange');

    const bossSrc = readSrc('src/components/game/VocabBossBattleGame.tsx');
    assert.ok(bossSrc.includes('aspect-[880/275]'), 'VocabBossBattleGame canvas must preserve native aspect ratio');
    assert.ok(bossSrc.includes("document.addEventListener('visibilitychange'"), 'VocabBossBattleGame must pause on visibilitychange');

    const bombSrc = readSrc('src/components/game/WordBombGame.tsx');
    assert.ok(bombSrc.includes('aspect-[880/245]'), 'WordBombGame canvas must preserve native aspect ratio');
    assert.ok(bombSrc.includes("document.addEventListener('visibilitychange'"), 'WordBombGame must pause on visibilitychange');

    const scrambleSrc = readSrc('src/components/game/WordScrambleGame.tsx');
    assert.ok(scrambleSrc.includes('aspect-[880/195]'), 'WordScrambleGame canvas must preserve native aspect ratio');
    assert.ok(scrambleSrc.includes("document.addEventListener('visibilitychange'"), 'WordScrambleGame must pause on visibilitychange');

    const wordleSrc = readSrc('src/components/game/WordleVocabGame.tsx');
    assert.ok(wordleSrc.includes('aspect-[880/176]'), 'WordleVocabGame canvas must preserve native aspect ratio');
    assert.ok(wordleSrc.includes("document.addEventListener('visibilitychange'"), 'WordleVocabGame must pause on visibilitychange');
  });
});

describe('Fix 20 — T6-12 & T6-13: Flashcard, Quiz & Spelling Fixes', () => {
  it('ensures FlashcardView only marks word seen on intentional rating, cleans up timeouts, and re-inits on Starter Pack', () => {
    const src = readSrc('src/components/FlashcardView.tsx');

    // No browse useEffect calling markWordSeen
    const seenCalls = src.match(/markWordSeen\(/g) || [];
    assert.equal(seenCalls.length, 1, 'markWordSeen should only be called once (inside handleRate)');
    const rateBlock = src.match(/const handleRate = useCallback\([\s\S]*?\[current, currentEntry, markWordSeen/);
    assert.ok(rateBlock && rateBlock[0].includes('markWordSeen(current.id)'), 'markWordSeen must be inside handleRate');

    // Cleans up both advanceTimeoutRef and dragResetTimeoutRef on unmount
    assert.ok(src.includes('dragResetTimeoutRef'), 'Must track swipe drag reset timeout in ref');
    assert.ok(src.includes('clearTimeout(dragResetTimeoutRef.current)'), 'Must clear dragResetTimeoutRef on unmount');

    // Auto re-init when words transition 0 -> >0
    assert.ok(
      src.includes('prevCount === 0 && words.length > 0 && sessionIds.length === 0'),
      'FlashcardView must auto re-init session when Starter Pack populates words'
    );
  });

  it('ensures QuizView & SpellingView auto re-init on Starter Pack and SpellingView strips leading space before highlight', () => {
    const quizSrc = readSrc('src/components/QuizView.tsx');
    assert.ok(
      quizSrc.includes('prevCount < 2 && activePool.length >= 2 && questions.length === 0'),
      'QuizView must auto re-init when Starter Pack populates activePool'
    );

    const spellSrc = readSrc('src/components/SpellingView.tsx');
    assert.ok(
      spellSrc.includes('prevCount === 0 && words.length > 0 && sessionIds.length === 0'),
      'SpellingView must auto re-init when Starter Pack populates words'
    );
    assert.ok(
      spellSrc.includes('const displayTyped = typed.trimStart()') && spellSrc.includes('rec.value.trimStart()'),
      'SpellingView must trimStart leading whitespace before character-by-character comparison'
    );
    assert.ok(
      spellSrc.includes('focusTimeoutRef') && spellSrc.includes('clearTimeout(focusTimeoutRef.current)'),
      'SpellingView must clean up focus timeout on unmount'
    );
  });
});
