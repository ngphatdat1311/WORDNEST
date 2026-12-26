'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, MotionConfig, PanInfo } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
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
import { useWordNestStore } from '@/store/useWordNestStore';
import { InlineTeacherCoachButton } from './exam/InlineTeacherCoachButton';
import { EmptyVocabState } from './EmptyVocabState';
import { SrsRating, WordItem } from '@/types/wordnest';

const TYPE_VI: Record<string, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
  phrase: 'Cụm từ',
  other: 'Khác',
};

export function FlashcardView() {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const markWordSeen = useWordNestStore((s) => s.markWordSeen);
  const reviewWordSrs = useWordNestStore((s) => s.reviewWordSrs);
  const showToast = useWordNestStore((s) => s.showToast);

  const initialModeFilter: FlashcardModeFilter = words.some((w) => !w.suspended && isSrsDue(w))
    ? 'srs'
    : 'all';
  const [modeFilter, setModeFilter] = useState<FlashcardModeFilter>(initialModeFilter);
  const [studyDir, setStudyDir] = useState<'en-vi' | 'vi-en' | 'audio'>('en-vi');
  const [folderFilter, setFolderFilter] = useState('all');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [sessionIds, setSessionIds] = useState<string[]>(() =>
    buildFlashcardSessionIds(words, initialModeFilter, 'all', 0)
  );
  const [relearnCount, setRelearnCount] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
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
      setSessionIds(buildFlashcardSessionIds(words, nextMode, nextFolder, nextSeed));
      setIndex(0);
      setFlipped(false);
      setRelearnCount(0);
      setReviewedCount(0);
      setSessionDone(false);
    },
    [words]
  );

  // Auto re-init session when vocabulary transitions from empty -> populated (e.g. Starter Pack loaded)
  useEffect(() => {
    const prevCount = prevWordsCountRef.current;
    prevWordsCountRef.current = words.length;
    if (prevCount === 0 && words.length > 0 && sessionIds.length === 0) {
      startSession(modeFilter, folderFilter, shuffleSeed);
    }
  }, [words.length, sessionIds.length, startSession, modeFilter, folderFilter, shuffleSeed]);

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

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!current || !currentEntry || isAdvancingRef.current) return;
      isAdvancingRef.current = true;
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
    [current, currentEntry, markWordSeen, reviewWordSrs, safeIndex, deck.length, showToast]
  );

  const handleSwipeEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
        if (target instanceof HTMLButtonElement) return;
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
  }, [safeIndex, deck.length, current, flipped, sessionDone, handleRate, cancelPendingAdvance]);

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
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif-display text-2xl font-semibold">Flashcard</h1>
        <div className="flex items-center gap-1.5">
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
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--text2)',
                }}
              >
                {dir.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Filter Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'Tất cả' },
            { id: 'srs', label: 'Đến hạn' },
            { id: 'new', label: 'Từ mới' },
            { id: 'review', label: 'Đang học' },
          ] as const
        ).map((tab) => {
          const active = modeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setModeFilter(tab.id);
                startSession(tab.id, folderFilter, shuffleSeed);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors"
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

        {folders.length > 0 && (
          <select
            aria-label="Lọc theo thư mục"
            value={folderFilter}
            onChange={(e) => {
              const nextFolder = e.target.value;
              setFolderFilter(nextFolder);
              startSession(modeFilter, nextFolder, shuffleSeed);
            }}
            className="px-3 py-1.5 rounded-full text-xs border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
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

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const nextSeed = shuffleSeed + 1;
              setShuffleSeed(nextSeed);
              startSession(modeFilter, folderFilter, nextSeed);
              showToast('Đã xáo trộn bộ thẻ!');
            }}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Xáo trộn"
            aria-label="Xáo trộn bộ thẻ"
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => startSession(modeFilter, folderFilter, shuffleSeed)}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Học lại từ đầu"
            aria-label="Học lại từ đầu"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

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
            description="Hãy chọn một bộ từ vựng khởi đầu hoặc lưu từ mới khi luyện đề / nghe video — thẻ ôn FSRS sẽ tự động sắp lịch cho bạn."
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
        <motion.div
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
          onDragEnd={handleSwipeEnd}
          className="perspective-1200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-3xl"
          onClick={() => {
            if (didDragRef.current) return;
            setFlipped((f) => !f);
          }}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="grid w-full min-h-[300px] sm:min-h-[320px] preserve-3d"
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
                      className="w-9 h-9 rounded-full border flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer"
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
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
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
                    className="w-7 h-7 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg2)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                    title="Nghe câu ví dụ"
                    aria-label="Nghe câu ví dụ"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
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
                        FSRS · Mới
                      </span>
                    );
                  }
                  return (
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums"
                      style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      title="Xác suất nhớ theo FSRS"
                    >
                      FSRS · {Math.round(ret * 100)}%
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
          </motion.div>
        </motion.div>
      )}

      {/* 4-Level Anki SM-2 Rating Row (appears when flipped) */}
      {current && flipped && previews ? (
        <div className="grid grid-cols-4 gap-2">
          {(
            [
              { rating: 'again', label: 'Quên', hint: previews.again, bg: 'var(--red-soft)', bdr: 'var(--red-border)', color: 'var(--red-text)' },
              { rating: 'hard', label: 'Khó', hint: previews.hard, bg: 'var(--gold-soft)', bdr: 'var(--border2)', color: 'var(--gold)' },
              { rating: 'good', label: 'Tốt', hint: previews.good, bg: 'var(--green-soft)', bdr: 'var(--green-border)', color: 'var(--green-text)' },
              { rating: 'easy', label: 'Dễ', hint: previews.easy, bg: 'var(--blue-soft)', bdr: 'var(--border2)', color: 'var(--blue-text)' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.rating}
              type="button"
              onClick={() => handleRate(btn.rating)}
              className="py-2.5 px-2 rounded-2xl border flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: btn.bg,
                borderColor: btn.bdr,
                color: btn.color,
              }}
            >
              <span className="text-xs sm:text-sm font-semibold">{btn.label}</span>
              <span className="text-[11px] opacity-80 mt-0.5">{btn.hint}</span>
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
          <span className="text-xs" style={{ color: 'var(--text3)' }}>
            Space lật · S phát âm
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
    </MotionConfig>
  );
}
