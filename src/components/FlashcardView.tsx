'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LazyMotion, MotionConfig, domMax, m, type PanInfo } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Undo2,
  Volume2,
} from 'lucide-react';
import { maskWordInExample } from '@/lib/dictation-engine';
import {
  buildFlashcardSessionIds,
  computeSrsNext,
  daysUntilDue,
  FlashcardModeFilter,
  formatIntervalPreview,
  getWordRetrievability,
  isLeechWord,
  isSrsDue,
  requeueForgottenCard,
  resolveFsrsState,
} from '@/lib/srs';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { WORD_TYPE_VI } from '@/lib/ui-labels-vi';
import { useWordNestStore } from '@/store/useWordNestStore';
import { InlineTeacherCoachButton } from './exam/InlineTeacherCoachButton';
import { EmptyVocabState } from './EmptyVocabState';
import { SrsRating, WordItem } from '@/types/wordnest';

const TYPE_VI: Record<string, string> = WORD_TYPE_VI;

const FLASHCARD_SESSION_STORAGE_KEY = 'wn_flashcard_session_v1';
const MAX_UNDO_STACK = 5;

interface FlashcardUndoSnapshot {
  wordSnapshot: WordItem;
  sessionIds: string[];
  index: number;
  reviewedCount: number;
  relearnCount: number;
  sessionDone: boolean;
}

function loadSavedFlashcardSession(): {
  modeFilter?: FlashcardModeFilter;
  folderFilter?: string;
  sessionIds?: string[];
  index?: number;
  reviewedCount?: number;
  relearnCount?: number;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(FLASHCARD_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!Array.isArray(parsed.sessionIds) || parsed.sessionIds.length === 0) return null;
    return {
      modeFilter:
        parsed.modeFilter === 'srs' ||
        parsed.modeFilter === 'all' ||
        parsed.modeFilter === 'new' ||
        parsed.modeFilter === 'review'
          ? parsed.modeFilter
          : undefined,
      folderFilter: typeof parsed.folderFilter === 'string' ? parsed.folderFilter : 'all',
      sessionIds: parsed.sessionIds.filter((x): x is string => typeof x === 'string'),
      index: typeof parsed.index === 'number' && parsed.index >= 0 ? parsed.index : 0,
      reviewedCount: typeof parsed.reviewedCount === 'number' ? parsed.reviewedCount : 0,
      relearnCount: typeof parsed.relearnCount === 'number' ? parsed.relearnCount : 0,
    };
  } catch {
    return null;
  }
}

export function FlashcardView() {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const markWordSeen = useWordNestStore((s) => s.markWordSeen);
  const reviewWordSrs = useWordNestStore((s) => s.reviewWordSrs);
  const updateWord = useWordNestStore((s) => s.updateWord);
  const showToast = useWordNestStore((s) => s.showToast);

  const restoredSession = useMemo(() => loadSavedFlashcardSession(), []);
  const initialModeFilter: FlashcardModeFilter =
    restoredSession?.modeFilter ||
    (words.some((w) => !w.suspended && isSrsDue(w)) ? 'srs' : 'all');
  const [modeFilter, setModeFilter] = useState<FlashcardModeFilter>(initialModeFilter);
  const [studyDir, setStudyDir] = useState<'en-vi' | 'vi-en' | 'audio'>('en-vi');
  const [folderFilter, setFolderFilter] = useState(restoredSession?.folderFilter || 'all');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [sessionIds, setSessionIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (window.sessionStorage.getItem('wn_flashcard_quick_8') === '1') {
          window.sessionStorage.removeItem('wn_flashcard_quick_8');
          const dueOrAll = buildFlashcardSessionIds(words, initialModeFilter, 'all', 0);
          return (dueOrAll.length > 0 ? dueOrAll : buildFlashcardSessionIds(words, 'all', 'all', 0)).slice(0, 8);
        }
      } catch {
        // ignore
      }
    }
    if (restoredSession?.sessionIds && restoredSession.sessionIds.length > 0) {
      return restoredSession.sessionIds;
    }
    return buildFlashcardSessionIds(words, initialModeFilter, 'all', 0);
  });
  const [relearnCount, setRelearnCount] = useState(restoredSession?.relearnCount || 0);
  const [reviewedCount, setReviewedCount] = useState(restoredSession?.reviewedCount || 0);
  const [sessionDone, setSessionDone] = useState(false);
  const [index, setIndex] = useState(restoredSession?.index || 0);
  const [flipped, setFlipped] = useState(false);
  const [showStudyOptions, setShowStudyOptions] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [undoStack, setUndoStack] = useState<FlashcardUndoSnapshot[]>([]);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevWordsCountRef = useRef(words.length);
  const isAdvancingRef = useRef(false);
  const didDragRef = useRef(false);

  const cancelPendingAdvance = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
    isAdvancingRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
      if (dragResetTimeoutRef.current) clearTimeout(dragResetTimeoutRef.current);
    };
  }, []);

  const wordsById = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (const w of words) {
      if (!w.suspended) map.set(w.id, w);
    }
    return map;
  }, [words]);

  // Resolve frozen session queue against live word records (never shrinks when srsDue updates!)
  const deckEntries = useMemo(
    () =>
      sessionIds
        .map((id, rawIdx) => {
          const word = wordsById.get(id);
          return word ? { word, rawIdx } : null;
        })
        .filter((entry): entry is { word: WordItem; rawIdx: number } => Boolean(entry)),
    [sessionIds, wordsById]
  );

  const deck = useMemo(() => deckEntries.map((e) => e.word), [deckEntries]);

  const startSession = useCallback(
    (nextMode: FlashcardModeFilter, nextFolder: string, nextSeed: number) => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
        advanceTimeoutRef.current = null;
      }
      isAdvancingRef.current = false;
      setModeFilter(nextMode);
      setSessionIds(buildFlashcardSessionIds(words, nextMode, nextFolder, nextSeed));
      setIndex(0);
      setFlipped(false);
      setRelearnCount(0);
      setReviewedCount(0);
      setSessionDone(false);
    },
    [words]
  );

  // Auto re-init session when vocabulary transitions from empty -> populated (e.g. Starter Pack or IDB hydration)
  useEffect(() => {
    const prevCount = prevWordsCountRef.current;
    prevWordsCountRef.current = words.length;
    if (prevCount === 0 && words.length > 0 && sessionIds.length === 0) {
      const hydratedMode: FlashcardModeFilter =
        modeFilter === 'all' && !restoredSession?.modeFilter && words.some((w) => !w.suspended && isSrsDue(w))
          ? 'srs'
          : modeFilter;
      startSession(hydratedMode, folderFilter, shuffleSeed);
    }
  }, [words, words.length, sessionIds.length, startSession, modeFilter, folderFilter, shuffleSeed, restoredSession?.modeFilter]);

  const safeIndex = deck.length > 0 ? Math.min(index, deck.length - 1) : 0;
  const currentEntry = sessionDone ? undefined : deckEntries[safeIndex];
  const current: WordItem | undefined = currentEntry?.word;

  // Auto-speak in audio-only listening mode (keyed on card id/word so rating updates never re-speak)
  const currentId = current?.id;
  const currentWord = current?.word;
  useEffect(() => {
    if (currentId && currentWord && studyDir === 'audio') {
      const timer = setTimeout(() => speakEnglish(currentWord), 180);
      return () => clearTimeout(timer);
    }
  }, [currentId, currentWord, safeIndex, studyDir]);

  // Persist active Flashcard session across tab switches (UX-403)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (sessionDone || sessionIds.length === 0) {
        window.sessionStorage.removeItem(FLASHCARD_SESSION_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(
          FLASHCARD_SESSION_STORAGE_KEY,
          JSON.stringify({
            modeFilter,
            folderFilter,
            sessionIds,
            index,
            reviewedCount,
            relearnCount,
          })
        );
      }
    } catch {
      // ignore
    }
  }, [modeFilter, folderFilter, sessionIds, index, reviewedCount, relearnCount, sessionDone]);

  // Listen for "Ôn nhanh 2 phút (8 thẻ)" trigger from VocabHubView (UX-403)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onQuick8 = () => {
      try {
        window.sessionStorage.removeItem('wn_flashcard_quick_8');
      } catch {
        // ignore
      }
      cancelPendingAdvance();
      const ids = buildFlashcardSessionIds(words, 'srs', 'all', shuffleSeed);
      const picked = (ids.length > 0 ? ids : buildFlashcardSessionIds(words, 'all', 'all', shuffleSeed)).slice(0, 8);
      setSessionIds(picked);
      setIndex(0);
      setFlipped(false);
      setRelearnCount(0);
      setReviewedCount(0);
      setSessionDone(false);
      setUndoStack([]);
      showToast(`Đã bắt đầu phiên Ôn nhanh 2 phút (${picked.length} thẻ)!`, 'success');
    };
    window.addEventListener('wordnest:flashcard-quick-8', onQuick8);
    return () => window.removeEventListener('wordnest:flashcard-quick-8', onQuick8);
  }, [words, shuffleSeed, cancelPendingAdvance, showToast]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    cancelPendingAdvance();
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    // LEARN-001: Explicitly include all 8 FSRS fields (as undefined when absent) so Undo
    // reverts newly reviewed cards completely instead of leaving mutated srs* fields behind.
    const snap = last.wordSnapshot;
    updateWord(snap.id, {
      ...snap,
      srsDue: snap.srsDue,
      srsInterval: snap.srsInterval,
      srsEase: snap.srsEase,
      srsReps: snap.srsReps,
      srsLapses: snap.srsLapses,
      srsStability: snap.srsStability,
      srsDifficulty: snap.srsDifficulty,
      srsLastReview: snap.srsLastReview,
      srsUpdatedAt: snap.srsUpdatedAt,
    });
    setSessionIds(last.sessionIds);
    setIndex(last.index);
    setReviewedCount(last.reviewedCount);
    setRelearnCount(last.relearnCount);
    setSessionDone(last.sessionDone);
    setFlipped(true);
    showToast(`Đã hoàn tác đánh giá thẻ "${last.wordSnapshot.word}" (Ctrl+Z).`, 'default');
  }, [undoStack, cancelPendingAdvance, updateWord, showToast]);

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!current || !currentEntry || isAdvancingRef.current) return;
      isAdvancingRef.current = true;
      // Push up to 5-step Undo snapshot before mutating FSRS state (UX-403)
      const snapshot: FlashcardUndoSnapshot = {
        wordSnapshot: { ...current },
        sessionIds: [...sessionIds],
        index: safeIndex,
        reviewedCount,
        relearnCount,
        sessionDone,
      };
      setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STACK - 1)), snapshot]);

      // Only increment `seen` when the learner actually rates recall (never on passive card browse)
      markWordSeen(current.id);
      reviewWordSrs(current.id, rating);
      vibrateLight(14);
      playChime(rating === 'again' ? 'error' : 'success');
      setReviewedCount((c) => c + 1);

      let nextQueueLength = deck.length;
      if (rating === 'again') {
        // Use the true index inside sessionIds (not filtered safeIndex) so the right card is requeued
        const rawIdx = currentEntry.rawIdx;
        setSessionIds((prev) => requeueForgottenCard(prev, rawIdx, 3));
        setRelearnCount((c) => c + 1);
        nextQueueLength = deck.length + 1;
        showToast('Sẽ lặp lại thẻ này trong phiên để bạn nhớ chắc hơn!', 'default');
      }

      setFlipped(false);
      if (safeIndex < nextQueueLength - 1) {
        if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
        const targetNext = safeIndex + 1;
        advanceTimeoutRef.current = setTimeout(() => {
          advanceTimeoutRef.current = null;
          isAdvancingRef.current = false;
          setIndex(targetNext);
        }, 120);
      } else {
        isAdvancingRef.current = false;
        setSessionDone(true);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, disableForReducedMotion: true });
        showToast('Tuyệt vời! Bạn đã ôn hết bộ thẻ này!', 'success');
      }
    },
    [current, currentEntry, markWordSeen, reviewWordSrs, sessionIds, safeIndex, reviewedCount, relearnCount, sessionDone, deck.length, showToast]
  );

  const handleSwipeEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragOffsetX(0);
    if (dragResetTimeoutRef.current) clearTimeout(dragResetTimeoutRef.current);
    dragResetTimeoutRef.current = setTimeout(() => {
      dragResetTimeoutRef.current = null;
      didDragRef.current = false;
    }, 120);
    if (!flipped || isAdvancingRef.current) return;
    if (info.offset.x > 85) {
      handleRate('good');
    } else if (info.offset.x < -85) {
      handleRate('again');
    }
  };

  // Keyboard shortcuts (including Ctrl+Z / Cmd+Z 5-step Undo — UX-403)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (document.querySelector('[role="dialog"]')) return;
        const target = e.target as HTMLElement | null;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          Boolean(target?.isContentEditable)
        ) {
          return;
        }
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }
      if (sessionDone) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (target instanceof HTMLButtonElement || target?.getAttribute('role') === 'button') return;
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        cancelPendingAdvance();
        setFlipped(false);
        setIndex(Math.max(0, safeIndex - 1));
      } else if (e.key === 'ArrowRight' && safeIndex < deck.length - 1) {
        cancelPendingAdvance();
        setFlipped(false);
        setIndex(Math.min(deck.length - 1, safeIndex + 1));
      } else if (e.key.toLowerCase() === 's' && current) {
        speakEnglish(current.word);
      } else if (flipped) {
        if (e.key === '1') handleRate('again');
        if (e.key === '2') handleRate('hard');
        if (e.key === '3') handleRate('good');
        if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    safeIndex,
    deck.length,
    current,
    flipped,
    sessionDone,
    handleRate,
    cancelPendingAdvance,
    undoStack.length,
    handleUndo,
  ]);

  const srsLabel = useMemo(() => {
    if (!current) return '';
    const diff = daysUntilDue(current.srsDue);
    if (diff === null) return 'Chưa lên lịch ôn';
    if (diff <= 0) return 'Đến hạn ôn hôm nay';
    if (diff === 1) return 'Ôn lại vào ngày mai';
    return `Ôn lại sau ${diff} ngày`;
  }, [current]);

  const previews = useMemo(() => {
    if (!current) return null;
    return {
      again: 'Lặp lại ngay',
      hard: formatIntervalPreview(computeSrsNext(current, 'hard').srsInterval),
      good: formatIntervalPreview(computeSrsNext(current, 'good').srsInterval),
      easy: formatIntervalPreview(computeSrsNext(current, 'easy').srsInterval),
    };
  }, [current]);

  const pct =
    deck.length > 0
      ? sessionDone
        ? 100
        : Math.round(((safeIndex + 1) / deck.length) * 100)
      : 0;

  return (
    <MotionConfig reducedMotion="user">
    <LazyMotion features={domMax}>
    <div className="max-w-3xl mx-auto space-y-3.5">
      {/* Unified Compact Toolbar (Wraps cleanly on Mobile so chips are never clipped) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {(
              [
                { id: 'srs', label: 'Đến hạn' },
                { id: 'all', label: 'Tất cả' },
                { id: 'new', label: 'Từ mới' },
                { id: 'review', label: 'Đang học' },
              ] as const
            ).map((tab) => {
              const active = modeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setModeFilter(tab.id);
                    startSession(tab.id, folderFilter, shuffleSeed);
                  }}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {undoStack.length > 0 && (
              <button
                type="button"
                data-testid="flashcard-undo-btn"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                title="Hoàn tác đánh giá vừa rồi (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hoàn tác</span>
                <span>({undoStack.length})</span>
              </button>
            )}

            {/* Desktop inline Direction + Folder + Shuffle/Reset */}
            <select
              aria-label="Chế độ học thẻ"
              value={studyDir}
              onChange={(e) => {
                setStudyDir(e.target.value as 'en-vi' | 'vi-en' | 'audio');
                setFlipped(false);
              }}
              className="hidden sm:block h-8 px-2.5 rounded-xl text-xs font-medium border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <option value="en-vi">Anh → Việt</option>
              <option value="vi-en">Việt → Anh</option>
              <option value="audio">Chỉ nghe</option>
            </select>

            {folders.length > 0 && (
              <select
                aria-label="Lọc theo thư mục"
                value={folderFilter}
                onChange={(e) => {
                  const nextFolder = e.target.value;
                  setFolderFilter(nextFolder);
                  startSession(modeFilter, nextFolder, shuffleSeed);
                }}
                className="hidden sm:block h-8 px-2.5 rounded-xl text-xs border outline-none cursor-pointer max-w-[160px]"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: folderFilter !== 'all' ? 'var(--accent)' : 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <option value="all">Mọi thư mục</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                const nextSeed = shuffleSeed + 1;
                setShuffleSeed(nextSeed);
                startSession(modeFilter, folderFilter, nextSeed);
                showToast('Đã xáo trộn bộ thẻ!');
              }}
              className="hidden sm:inline-flex w-8 h-8 rounded-xl border items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Xáo trộn"
              aria-label="Xáo trộn bộ thẻ"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => startSession(modeFilter, folderFilter, shuffleSeed)}
              className="hidden sm:inline-flex w-8 h-8 rounded-xl border items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Học lại từ đầu"
              aria-label="Học lại từ đầu"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Mobile compact Tùy chỉnh toggle (keeps 3D Flashcard front & center!) */}
            <button
              type="button"
              onClick={() => setShowStudyOptions((v) => !v)}
              aria-expanded={showStudyOptions}
              aria-label="Tùy chỉnh chế độ ôn thẻ"
              className="sm:hidden h-8 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor:
                  showStudyOptions || studyDir !== 'en-vi' || folderFilter !== 'all'
                    ? 'var(--accent-soft)'
                    : 'var(--card)',
                borderColor:
                  showStudyOptions || studyDir !== 'en-vi' || folderFilter !== 'all'
                    ? 'var(--accent)'
                    : 'var(--border)',
                color:
                  showStudyOptions || studyDir !== 'en-vi' || folderFilter !== 'all'
                    ? 'var(--accent-text)'
                    : 'var(--text2)',
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Tùy chỉnh</span>
            </button>
          </div>
        </div>

        {/* Mobile Expandable Study Options */}
        {showStudyOptions && (
          <div
            className="sm:hidden rounded-2xl border p-3 space-y-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'en-vi', label: 'Anh → Việt' },
                  { id: 'vi-en', label: 'Việt → Anh' },
                  { id: 'audio', label: 'Chỉ nghe' },
                ] as const
              ).map((dir) => {
                const active = studyDir === dir.id;
                return (
                  <button
                    key={dir.id}
                    type="button"
                    onClick={() => {
                      setStudyDir(dir.id);
                      setFlipped(false);
                    }}
                    className="py-2 rounded-xl text-xs font-medium border cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent-text)' : 'var(--text2)',
                    }}
                  >
                    {dir.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              {folders.length > 0 && (
                <select
                  aria-label="Lọc theo thư mục"
                  value={folderFilter}
                  onChange={(e) => {
                    const nextFolder = e.target.value;
                    setFolderFilter(nextFolder);
                    startSession(modeFilter, nextFolder, shuffleSeed);
                  }}
                  className="flex-1 h-9 px-3 rounded-xl text-xs border outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <option value="all">Tất cả thư mục</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  const nextSeed = shuffleSeed + 1;
                  setShuffleSeed(nextSeed);
                  startSession(modeFilter, folderFilter, nextSeed);
                  showToast('Đã xáo trộn bộ thẻ!');
                }}
                className="h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Shuffle className="w-3.5 h-3.5" />
                Trộn
              </button>
              <button
                type="button"
                onClick={() => startSession(modeFilter, folderFilter, shuffleSeed)}
                className="h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Lại
              </button>
            </div>
          </div>
        )}
      </div>

      {(modeFilter !== 'all' || folderFilter !== 'all') && deck.length < words.length && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] px-0.5"
          style={{ color: 'var(--text3)' }}
        >
          <span>
            Đang lọc:{' '}
            <strong style={{ color: 'var(--text2)' }}>
              {modeFilter === 'srs'
                ? 'Thẻ đến hạn'
                : modeFilter === 'new'
                  ? 'Từ mới'
                  : modeFilter === 'review'
                    ? 'Đang học'
                    : 'Theo thư mục'}
            </strong>{' '}
            ({deck.length}/{words.length} thẻ)
          </span>
          <button
            type="button"
            onClick={() => {
              setModeFilter('all');
              setFolderFilter('all');
              startSession('all', 'all', shuffleSeed);
            }}
            className="font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            Xem tất cả ({words.length})
          </button>
        </div>
      )}

      {/* Progress bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: sessionDone ? 'var(--green)' : 'var(--accent)',
            }}
          />
        </div>
        <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text3)' }}>
          {deck.length ? `${sessionDone ? deck.length : safeIndex + 1} / ${deck.length}` : '0 / 0'}
          {relearnCount > 0 ? ` · +${relearnCount}` : ''}
        </span>
      </div>

      {/* 3D Interactive Flashcard */}
      {sessionDone ? (
        <div className="bg-warm-card rounded-3xl p-10 text-center space-y-3">
          <p className="font-serif-display text-2xl font-semibold" style={{ color: 'var(--green-text)' }}>
            Hoàn thành phiên ôn tập!
          </p>
          <p className="text-sm" style={{ color: 'var(--text2)' }}>
            Bạn đã ôn xong <strong>{reviewedCount}</strong> lượt thẻ
            {relearnCount > 0 ? ` (gồm ${relearnCount} thẻ được lặp lại để nhớ sâu hơn)` : ''}.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => startSession(modeFilter, folderFilter, shuffleSeed)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Kiểm tra thẻ đến hạn mới
            </button>
            {modeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setModeFilter('all');
                  startSession('all', folderFilter, shuffleSeed);
                }}
                className="px-4 py-2 rounded-xl text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                Xem tất cả từ
              </button>
            )}
          </div>
        </div>
      ) : !current ? (
        words.length === 0 ? (
          <EmptyVocabState
            title="Chưa có thẻ từ nào để ôn hôm nay"
            description="Hãy chọn một bộ từ vựng khởi đầu hoặc lưu từ mới khi luyện đề / nghe video — lịch ôn thông minh sẽ tự động nhắc bạn đúng lúc."
          />
        ) : (
          <div className="bg-warm-card rounded-3xl p-12 text-center space-y-3">
            <p className="font-serif-display text-lg font-medium">Không có thẻ nào trong bộ lọc này</p>
            <p className="text-xs" style={{ color: 'var(--text3)' }}>
              Thử chuyển sang &ldquo;Tất cả&rdquo; hoặc thêm từ mới từ bài luyện đề và video!
            </p>
            {words.some((w) => !w.suspended) && (
              <button
                type="button"
                onClick={() => {
                  setModeFilter('all');
                  setFolderFilter('all');
                  startSession('all', 'all', shuffleSeed);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Tải bộ thẻ
              </button>
            )}
          </div>
        )
      ) : (
        <div className="relative pb-2">
          {/* Subtle stacked-card deck depth behind the active card */}
          {deck.length > 1 && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 bottom-0 h-6 rounded-b-3xl border"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  opacity: 0.65,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-1 h-6 rounded-b-3xl border"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  opacity: 0.88,
                }}
              />
            </>
          )}
        <m.div
          key={`${current.id}-${safeIndex}`}
          role="button"
          tabIndex={0}
          aria-label={flipped ? 'Lật lại mặt trước flashcard' : 'Lật xem mặt sau flashcard'}
          drag={flipped ? 'x' : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragStart={() => {
            didDragRef.current = true;
          }}
          onDrag={(_, info) => {
            if (flipped) setDragOffsetX(info.offset.x);
          }}
          onDragEnd={handleSwipeEnd}
          className="relative perspective-1200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-3xl"
          onClick={() => {
            if (didDragRef.current) return;
            setFlipped((f) => !f);
          }}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              setFlipped((f) => !f);
            }
          }}
        >
          {/* Tilted Swipe Direction Stamp Overlay (QUÊN / TỐT — UX-403) */}
          {flipped && Math.abs(dragOffsetX) > 25 && (
            <div
              data-testid="flashcard-swipe-stamp"
              className={`pointer-events-none absolute top-6 z-20 px-4 py-1.5 rounded-xl border-2 text-sm font-black tracking-wider uppercase shadow-md ${
                dragOffsetX > 0 ? 'left-6 -rotate-12' : 'right-6 rotate-12'
              }`}
              style={
                dragOffsetX > 0
                  ? {
                      borderColor: 'var(--green-border)',
                      backgroundColor: 'var(--green-soft)',
                      color: 'var(--green-text)',
                    }
                  : {
                      borderColor: 'var(--red-border)',
                      backgroundColor: 'var(--red-soft)',
                      color: 'var(--red-text)',
                    }
              }
            >
              {dragOffsetX > 0 ? 'TỐT ✓' : 'QUÊN ↺'}
            </div>
          )}
          <m.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="grid w-full min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] preserve-3d"
          >
            {/* FRONT FACE — Distraction-free focal word only */}
            <div
              className="relative col-start-1 row-start-1 backface-hidden rounded-3xl p-8 sm:p-10 flex flex-col items-center justify-center text-center border"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              {isLeechWord(current) && (
                <span
                  className="absolute top-4 right-4 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--gold-soft)',
                    borderColor: 'var(--border)',
                    color: 'var(--gold)',
                  }}
                >
                  <AlertTriangle className="w-3 h-3" />
                  Hay quên
                </span>
              )}

              {studyDir === 'vi-en' ? (
                <>
                  <h2 className="font-serif-display text-2xl sm:text-4xl font-semibold leading-snug max-w-md break-words">
                    {current.meaning}
                  </h2>
                  {current.example && (
                    <p className="text-sm italic mt-3 max-w-md" style={{ color: 'var(--text2)' }}>
                      &ldquo;{maskWordInExample(current.example, current.word)}&rdquo;
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-4">
                    <span
                      className="text-xs font-medium px-3 py-1 rounded-full border"
                      style={{
                        backgroundColor: 'var(--bg2)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {TYPE_VI[current.type] || 'Khác'}
                    </span>
                  </div>
                </>
              ) : studyDir === 'audio' ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(current.word);
                    }}
                    className="w-20 h-20 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    aria-label="Nghe phát âm từ"
                  >
                    <Volume2 className="w-9 h-9" />
                  </button>
                  <p className="text-xs mt-4" style={{ color: 'var(--text3)' }}>
                    Bấm loa (hoặc phím S) để nghe lại · Loại từ: {TYPE_VI[current.type] || 'Khác'}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-serif-display text-3xl sm:text-5xl font-semibold break-words max-w-full">
                    {current.word}
                  </h2>

                  {current.phonetic && (
                    <p className="text-base italic mt-2" style={{ color: 'var(--text3)' }}>
                      {current.phonetic}
                    </p>
                  )}

                  <div className="flex items-center gap-2 mt-4">
                    <span
                      className="text-xs font-medium px-3 py-1 rounded-full border"
                      style={{
                        backgroundColor: 'var(--bg2)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {TYPE_VI[current.type] || 'Khác'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakEnglish(current.word);
                      }}
                      className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                      aria-label="Phát âm từ"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </>
              )}

              {/* Gentle front-face flip affordance pill */}
              <span
                className="mt-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--zone-tint)',
                  borderColor: 'var(--zone-border)',
                  color: 'var(--accent-text)',
                }}
              >
                Chạm để lật
              </span>
            </div>

            {/* BACK FACE */}
            <div
              className="col-start-1 row-start-1 backface-hidden rotate-y-180 rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center text-center border"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <span
                className="text-xs font-medium px-3 py-1 rounded-full border mb-3"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
              >
                {TYPE_VI[current.type] || 'Khác'}
              </span>

              {studyDir !== 'en-vi' && (
                <div className="flex items-center justify-center gap-2 mb-1">
                  <h3 className="font-serif-display text-2xl sm:text-4xl font-semibold">
                    {current.word}
                  </h3>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(current.word);
                    }}
                    className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                    aria-label="Phát âm từ"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {studyDir !== 'en-vi' && current.phonetic && (
                <p className="text-sm italic mb-2" style={{ color: 'var(--text3)' }}>
                  {current.phonetic}
                </p>
              )}

              <p
                className={`${
                  studyDir === 'en-vi' ? 'text-xl sm:text-2xl font-semibold' : 'text-base font-medium'
                } leading-snug max-w-md`}
                style={{ color: studyDir === 'en-vi' ? 'var(--text)' : 'var(--text2)' }}
              >
                {current.meaning}
              </p>

              {current.example && (
                <div className="mt-4 flex items-center justify-center gap-2 max-w-md">
                  <p className="text-sm italic" style={{ color: 'var(--text2)' }}>
                    &ldquo;{current.example}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(current.example);
                    }}
                    className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg2)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                    title="Nghe câu ví dụ"
                    aria-label="Nghe câu ví dụ"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div
                className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs"
                style={{ color: 'var(--text3)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {srsLabel}
                </span>
                {(() => {
                  const ret = getWordRetrievability(current);
                  const fsrs = resolveFsrsState(current);
                  if (ret === null || fsrs.isNew) {
                    return (
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      >
                        Độ nhớ · Mới
                      </span>
                    );
                  }
                  return (
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums"
                      style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      title="Xác suất nhớ ước tính hôm nay"
                    >
                      Độ nhớ · {Math.round(ret * 100)}%
                    </span>
                  );
                })()}
              </div>

              {isLeechWord(current) && (
                <div className="mt-4 w-full max-w-md flex justify-center">
                  <InlineTeacherCoachButton
                    key={`leech_${current.id}`}
                    mode="leech_coach"
                    word={current.word}
                    meaning={current.meaning}
                    buttonLabel="Cô My gợi ý nhớ"
                  />
                </div>
              )}
            </div>
          </m.div>
        </m.div>
        </div>
      )}

      {/* 4-Level Anki SM-2 / FSRS Rating Row (appears when flipped; sticky bottom on mobile for 1-hand thumb reach) */}
      {current && flipped && previews ? (
        <div
          className="sticky bottom-2 z-20 md:static grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl p-1.5 md:p-0 border md:border-0 shadow-lg md:shadow-none bg-[var(--card)] md:bg-transparent border-[var(--border)]"
        >
          {(
            [
              { rating: 'again', label: 'Quên', hint: previews.again, bg: 'var(--red-soft)', bdr: 'var(--red-border)', color: 'var(--red-text)' },
              { rating: 'hard', label: 'Khó', hint: previews.hard, bg: 'var(--amber-soft)', bdr: 'var(--amber-border)', color: 'var(--amber-text)' },
              { rating: 'good', label: 'Tốt', hint: previews.good, bg: 'var(--green-soft)', bdr: 'var(--green-border)', color: 'var(--green-text)' },
              { rating: 'easy', label: 'Dễ', hint: previews.easy, bg: 'var(--blue-soft)', bdr: 'var(--blue-border)', color: 'var(--blue-text)' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.rating}
              type="button"
              onClick={() => handleRate(btn.rating)}
              className="min-h-[52px] py-2.5 px-2.5 rounded-2xl border flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: btn.bg,
                borderColor: btn.bdr,
                color: btn.color,
              }}
            >
              <span className="text-xs sm:text-sm font-semibold">{btn.label}</span>
              <span className="text-[11px] opacity-85 mt-0.5 tabular-nums">{btn.hint}</span>
            </button>
          ))}
        </div>
      ) : !sessionDone && current ? (
        /* Prev / Next Navigation */
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => {
              cancelPendingAdvance();
              setFlipped(false);
              setIndex(Math.max(0, safeIndex - 1));
            }}
            className="w-11 h-11 rounded-full border flex items-center justify-center disabled:opacity-35 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            aria-label="Thẻ trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-xs text-center" style={{ color: 'var(--text3)' }}>
            <span className="sm:hidden">Chạm thẻ để lật · Bấm loa để nghe</span>
            <span className="hidden sm:inline">Space lật · S phát âm</span>
          </span>
          <button
            type="button"
            disabled={safeIndex >= deck.length - 1}
            onClick={() => {
              cancelPendingAdvance();
              setFlipped(false);
              setIndex(Math.min(deck.length - 1, safeIndex + 1));
            }}
            className="w-11 h-11 rounded-full border flex items-center justify-center disabled:opacity-35 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            aria-label="Thẻ sau"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      ) : null}
    </div>
    </LazyMotion>
    </MotionConfig>
  );
}
