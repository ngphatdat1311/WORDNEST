'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  Flame,
  Lightbulb,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { maskWordInExample } from '@/lib/dictation-engine';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { recoverEnglishFromVietnameseIme } from '@/lib/vietnamese-ime-guard';
import { useWordNestStore } from '@/store/useWordNestStore';
import { EmptyVocabState } from './EmptyVocabState';
import { WordItem } from '@/types/wordnest';

function normalizeSpelling(s: string): string {
  return s
    .replace(/[\u2018\u2019\u02BC`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function buildSpellingSessionIds(
  words: WordItem[],
  level: string,
  folderId: string,
  seed: number
): string[] {
  let list = words.filter((w) => !w.suspended);
  if (level === 'weak') list = list.filter((w) => w.mastery < 2);
  else if (level !== 'all') list = list.filter((w) => w.level === level);
  if (folderId !== 'all') list = list.filter((w) => w.folderIds.includes(folderId));

  const copy = [...list];
  let s = ((seed + 1) * 48271) % 2147483647;
  if (s <= 0) s = 48271;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.map((w) => w.id);
}

export function SpellingView({ embeddedInHub = true }: { embeddedInHub?: boolean } = {}) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const recordSpellingResult = useWordNestStore((s) => s.recordSpellingResult);
  const showToast = useWordNestStore((s) => s.showToast);

  const [level, setLevel] = useState('all');
  const [folderId, setFolderId] = useState('all');
  const effectiveFolderId =
    folderId === 'all' || folders.some((f) => f.id === folderId) ? folderId : 'all';
  const [seed, setSeed] = useState(0);
  const [sessionIds, setSessionIds] = useState<string[]>(() =>
    buildSpellingSessionIds(words, 'all', 'all', 0)
  );

  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [caretPos, setCaretPos] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [hintLevel, setHintLevel] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streak, setStreak] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevWordsCountRef = useRef(words.length);

  useEffect(() => {
    return () => {
      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
    };
  }, []);

  const wordsById = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (const w of words) {
      if (!w.suspended) map.set(w.id, w);
    }
    return map;
  }, [words]);

  // Resolve frozen session queue against live records (never reshuffles mid-check!)
  const pool = useMemo(() => {
    const resolved = sessionIds
      .map((id) => wordsById.get(id))
      .filter((w): w is WordItem => Boolean(w));
    return resolved;
  }, [sessionIds, wordsById]);

  const startNewSession = useCallback(
    (nextLevel: string, nextFolder: string, nextSeed: number) => {
      setSessionIds(buildSpellingSessionIds(words, nextLevel, nextFolder, nextSeed));
      setIndex(0);
      setTyped('');
      setCaretPos(0);
      setStatus('idle');
      setHintLevel(0);
      setCorrectCount(0);
      setWrongCount(0);
      setStreak(0);
    },
    [words]
  );

  // Auto re-init spelling session when vocabulary transitions from empty -> populated (Starter Pack loaded)
  useEffect(() => {
    const prevCount = prevWordsCountRef.current;
    prevWordsCountRef.current = words.length;
    if (prevCount === 0 && words.length > 0 && sessionIds.length === 0) {
      startNewSession(level, effectiveFolderId, seed);
    }
  }, [words.length, sessionIds.length, startNewSession, level, effectiveFolderId, seed]);

  const safeIndex = pool.length > 0 ? Math.min(index, pool.length - 1) : 0;
  const current = pool[safeIndex];

  const maskedExample = useMemo(() => {
    if (!current?.example) return '';
    return status === 'idle'
      ? maskWordInExample(current.example, current.word)
      : current.example;
  }, [current, status]);

  const handleCheck = () => {
    if (!current || status !== 'idle') return;
    const clean = normalizeSpelling(typed);
    if (!clean) {
      showToast('Hãy gõ từ tiếng Anh trước khi kiểm tra!', 'default');
      return;
    }

    const isRight = clean === normalizeSpelling(current.word);
    setStatus(isRight ? 'correct' : 'wrong');
    recordSpellingResult(current.id, isRight);

    if (isRight) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
      playChime('success');
      vibrateLight(14);
    } else {
      setWrongCount((w) => w + 1);
      setStreak(0);
      playChime('error');
      vibrateLight([25, 30, 25]);
    }
  };

  const handleReveal = () => {
    if (!current || status !== 'idle') return;
    setTyped(current.word);
    setCaretPos(current.word.length);
    setStatus('wrong');
    setWrongCount((w) => w + 1);
    setStreak(0);
    recordSpellingResult(current.id, false);
  };

  const handleHint = () => {
    if (!current || status !== 'idle') return;
    const target = current.word.trim();
    const normTyped = typed.trimStart().replace(/[\u2018\u2019\u02BC`]/g, "'");
    const normTarget = target.replace(/[\u2018\u2019\u02BC`]/g, "'");

    // Preserve whatever correct prefix the user already typed; reveal 1 additional non-space character
    let matchingPrefix = 0;
    while (
      matchingPrefix < normTyped.length &&
      matchingPrefix < normTarget.length &&
      normTyped[matchingPrefix].toLowerCase() === normTarget[matchingPrefix].toLowerCase()
    ) {
      matchingPrefix++;
    }

    let nextLen = Math.max(matchingPrefix, hintLevel) + 1;
    // Skip spaces so every hint click visibly reveals an actual letter
    while (nextLen < target.length && target[nextLen - 1] === ' ') {
      nextLen++;
    }
    // LEARN-004: Cap hint reveal at (length - 1) so learners cannot auto-fill 100% via hints for full FSRS 'good' credit
    const maxHintLen = Math.max(1, target.length - 1);
    nextLen = Math.min(maxHintLen, nextLen);

    const nextTyped = target.slice(0, nextLen);
    setHintLevel(nextLen);
    setTyped(nextTyped);
    setCaretPos(nextTyped.length);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      try {
        el.setSelectionRange(nextTyped.length, nextTyped.length);
      } catch {
        // Ignore
      }
    });
  };

  const handleNext = useCallback(() => {
    if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
    if (safeIndex < pool.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      showToast('Đã hoàn thành hết danh sách từ! Bắt đầu vòng mới!', 'success');
      const nextSeed = seed + 1;
      setSeed(nextSeed);
      startNewSession(level, effectiveFolderId, nextSeed);
      focusTimeoutRef.current = setTimeout(() => {
        focusTimeoutRef.current = null;
        inputRef.current?.focus();
      }, 60);
      return;
    }
    setTyped('');
    setCaretPos(0);
    setStatus('idle');
    setHintLevel(0);
    focusTimeoutRef.current = setTimeout(() => {
      focusTimeoutRef.current = null;
      inputRef.current?.focus();
    }, 60);
  }, [safeIndex, pool.length, showToast, seed, startNewSession, level, effectiveFolderId]);

  // Allow pressing Enter anywhere after Check/Reveal to advance even if focus left the input
  useEffect(() => {
    if (status === 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLButtonElement ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, handleNext]);

  const focusAtSlot = (slotIdx: number) => {
    const el = inputRef.current;
    if (!el) return;
    const pos = Math.min(slotIdx, typed.length);
    el.focus();
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      // Ignore
    }
    setCaretPos(pos);
  };

  const isFilteredEmpty = pool.length === 0 && (level !== 'all' || folderId !== 'all');
  const hasAvailableWords = words.some((w) => !w.suspended);

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
      {!embeddedInHub && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif-display text-lg sm:text-xl font-semibold">Luyện Chính Tả</h2>
          <button
            type="button"
            onClick={() => {
              const nextSeed = seed + 1;
              setSeed(nextSeed);
              startNewSession(level, effectiveFolderId, nextSeed);
            }}
            className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Làm lại
          </button>
        </div>
      )}

      {/* Filters (auto-apply immediately) */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Lọc mức độ từ vựng"
          value={level}
          onChange={(e) => {
            const nextLevel = e.target.value;
            setLevel(nextLevel);
            startNewSession(nextLevel, effectiveFolderId, seed);
          }}
          className="px-3 py-1.5 rounded-full text-xs border outline-none cursor-pointer"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
        >
          <option value="all">Tất cả mức độ</option>
          <option value="easy">Dễ (A1–A2)</option>
          <option value="medium">Trung bình (B1–B2)</option>
          <option value="hard">Khó (C1–C2)</option>
          <option value="weak">Từ chưa thuộc</option>
        </select>

        {folders.length > 0 && (
          <select
            aria-label="Lọc theo thư mục"
            value={effectiveFolderId}
            onChange={(e) => {
              const nextFolder = e.target.value;
              setFolderId(nextFolder);
              startNewSession(level, nextFolder, seed);
            }}
            className="px-3 py-1.5 rounded-full text-xs border outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <option value="all">Tất cả thư mục</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        )}

        {embeddedInHub && (
          <button
            type="button"
            onClick={() => {
              const nextSeed = seed + 1;
              setSeed(nextSeed);
              startNewSession(level, effectiveFolderId, nextSeed);
            }}
            className="ml-auto px-3 py-1.5 min-h-[34px] rounded-full border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Làm lại
          </button>
        )}
      </div>

      {/* Compact 1-row stat strip on mobile so typing slots stay above the fold; 3-card grid on sm+ */}
      <div
        className="flex items-center justify-around gap-2 rounded-2xl border px-3 py-2 sm:hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums" style={{ color: 'var(--green-text)' }}>
          <Check className="w-3.5 h-3.5" />
          <span>{correctCount}</span>
          <span className="font-normal" style={{ color: 'var(--text3)' }}>Đúng</span>
        </div>
        <span className="w-px h-4" style={{ backgroundColor: 'var(--border)' }} aria-hidden="true" />
        <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums" style={{ color: 'var(--red-text)' }}>
          <X className="w-3.5 h-3.5" />
          <span>{wrongCount}</span>
          <span className="font-normal" style={{ color: 'var(--text3)' }}>Sai</span>
        </div>
        <span className="w-px h-4" style={{ backgroundColor: 'var(--border)' }} aria-hidden="true" />
        <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums" style={{ color: 'var(--gold)' }}>
          <Flame className="w-3.5 h-3.5" />
          <span>{streak}</span>
          <span className="font-normal" style={{ color: 'var(--text3)' }}>Chuỗi</span>
        </div>
      </div>

      <div className="hidden sm:grid sm:grid-cols-3 gap-3">
        <div className="bg-warm-card rounded-2xl p-3.5 text-center">
          <div className="text-xl font-serif-display font-semibold tabular-nums" style={{ color: 'var(--green-text)' }}>
            {correctCount}
          </div>
          <div className="text-xs flex items-center justify-center gap-1 mt-0.5" style={{ color: 'var(--text3)' }}>
            <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} /> Đúng
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-3.5 text-center">
          <div className="text-xl font-serif-display font-semibold tabular-nums" style={{ color: 'var(--red-text)' }}>
            {wrongCount}
          </div>
          <div className="text-xs flex items-center justify-center gap-1 mt-0.5" style={{ color: 'var(--text3)' }}>
            <X className="w-3.5 h-3.5" style={{ color: 'var(--red-text)' }} /> Sai
          </div>
        </div>
        <div className="bg-warm-card rounded-2xl p-3.5 text-center">
          <div className="text-xl font-serif-display font-semibold tabular-nums" style={{ color: 'var(--gold)' }}>
            {streak}
          </div>
          <div className="text-xs flex items-center justify-center gap-1 mt-0.5" style={{ color: 'var(--text3)' }}>
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} /> Chuỗi
          </div>
        </div>
      </div>

      {!current ? (
        !hasAvailableWords ? (
          <EmptyVocabState
            title="Chưa có từ nào để luyện Chính tả"
            description="Chọn một bộ từ khởi đầu hoặc tự thêm từ bạn đang học để luyện nghe phát âm và gõ chuẩn từng chữ cái."
          />
        ) : (
          <div className="bg-warm-card rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-medium">
              {isFilteredEmpty
                ? 'Không có từ nào khớp với bộ lọc hiện tại!'
                : 'Danh sách luyện hiện tại đã trống. Bấm bên dưới để tải kho từ mới!'}
            </p>
            <button
              type="button"
              onClick={() => {
                setLevel('all');
                setFolderId('all');
                startNewSession('all', 'all', seed);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isFilteredEmpty ? 'Xem tất cả từ' : 'Bắt đầu lại'}
            </button>
          </div>
        )
      ) : (
        <div className="bg-warm-card rounded-3xl p-5 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <p className="text-xl sm:text-2xl font-semibold">{current.meaning}</p>
            {current.phonetic && (
              <p className="text-sm italic" style={{ color: 'var(--text3)' }}>
                {current.phonetic}
              </p>
            )}
            {maskedExample && (
              <p className="text-sm italic max-w-md mx-auto pt-1" style={{ color: 'var(--text2)' }}>
                &ldquo;{maskedExample}&rdquo;
              </p>
            )}
          </div>

          {/* Unified Inline Letter-by-Letter Typing Surface (click directly on underlines to type!) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (status === 'idle') handleCheck();
              else handleNext();
            }}
            className="space-y-4"
          >
            <div
              onClick={() => inputRef.current?.focus()}
              className="relative rounded-2xl px-4 py-5 border-2 cursor-text transition-colors space-y-2.5"
              style={{
                backgroundColor:
                  status === 'correct'
                    ? 'var(--green-soft)'
                    : status === 'wrong'
                      ? 'var(--red-soft)'
                      : inputFocused
                        ? 'var(--card)'
                        : 'var(--bg)',
                borderColor:
                  status === 'correct'
                    ? 'var(--green)'
                    : status === 'wrong'
                      ? 'var(--red)'
                      : inputFocused
                        ? 'var(--accent)'
                        : 'var(--border)',
              }}
            >
              <input
                ref={inputRef}
                type="text"
                lang="en"
                value={typed}
                onFocus={(e) => {
                  setInputFocused(true);
                  setCaretPos(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                }}
                onBlur={() => setInputFocused(false)}
                onSelect={(e) => {
                  setCaretPos(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                }}
                onKeyUp={(e) => {
                  setCaretPos(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                }}
                onChange={(e) => {
                  if (status !== 'idle') return;
                  const sel = e.target.selectionStart;
                  const rec = recoverEnglishFromVietnameseIme(
                    typed,
                    e.target.value,
                    sel
                  );
                  // Strip accidental leading spaces so character-by-character highlight never turns the whole word red
                  const trimmedValue = rec.value.trimStart();
                  const strippedLeading = rec.value.length - trimmedValue.length;
                  const nextCaret =
                    typeof sel === 'number'
                      ? Math.max(
                          0,
                          Math.min(
                            trimmedValue.length,
                            sel + rec.cursorOffsetDelta - strippedLeading
                          )
                        )
                      : trimmedValue.length;
                  setTyped(trimmedValue);
                  setCaretPos(nextCaret);
                  if (rec.cursorOffsetDelta !== 0 || strippedLeading > 0) {
                    requestAnimationFrame(() => {
                      const el = inputRef.current;
                      if (!el) return;
                      try {
                        el.setSelectionRange(nextCaret, nextCaret);
                      } catch {
                        // Ignore
                      }
                    });
                  }
                }}
                aria-label="Gõ từ tiếng Anh trực tiếp lên gạch"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className="absolute inset-0 w-full h-full opacity-0 cursor-text"
              />

              {(() => {
                const displayTyped = typed.trimStart();
                const trimmedLeadingCount = typed.length - displayTyped.length;
                const displayCaretPos = Math.max(0, caretPos - trimmedLeadingCount);
                const targetWord = current.word.trim();
                return (
              <div className="flex flex-wrap justify-center gap-1.5">
                {targetWord.split('').map((targetChar, i) => {
                  const userChar = displayTyped[i] || '';
                  const isActiveChar =
                    status === 'idle' && inputFocused && i === displayCaretPos;
                  if (targetChar === ' ') {
                    const spaceMismatch = Boolean(userChar && userChar !== ' ');
                    return (
                      <div
                        key={i}
                        onClick={(e) => {
                          e.stopPropagation();
                          focusAtSlot(i);
                        }}
                        className={`relative z-10 h-11 flex items-center justify-center font-serif-display text-xl font-semibold leading-none ${
                          spaceMismatch ? 'w-7 border-b-2 rounded-t-md' : 'w-4'
                        }`}
                        style={
                          spaceMismatch
                            ? { borderColor: 'var(--red)', color: 'var(--red-text)' }
                            : isActiveChar
                              ? { backgroundColor: 'var(--accent-soft)' }
                              : undefined
                        }
                      >
                        {isActiveChar && (
                          <span className="wn-caret absolute left-0.5" aria-hidden="true" />
                        )}
                        {spaceMismatch ? userChar : null}
                      </div>
                    );
                  }
                  const normUser = userChar.replace(/[\u2018\u2019\u02BC`]/g, "'").toLowerCase();
                  const normTarget = targetChar.replace(/[\u2018\u2019\u02BC`]/g, "'").toLowerCase();
                  const matches = normUser === normTarget;
                  let bdr = isActiveChar ? 'var(--accent)' : 'var(--border2)';
                  let color = 'var(--accent)';
                  if (userChar) {
                    bdr = matches ? 'var(--green)' : 'var(--red)';
                    color = matches ? 'var(--green)' : 'var(--red)';
                  }
                  return (
                    <div
                      key={i}
                      onClick={(e) => {
                        e.stopPropagation();
                        focusAtSlot(i);
                      }}
                      className="relative z-10 w-8 sm:w-9 h-11 border-b-2 rounded-t-md flex items-center justify-center font-serif-display text-xl font-semibold leading-none transition-colors"
                      style={{
                        borderColor: bdr,
                        color,
                        backgroundColor: isActiveChar ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      {isActiveChar && userChar && (
                        <span className="wn-caret absolute left-1" aria-hidden="true" />
                      )}
                      {userChar || (isActiveChar ? <span className="wn-caret" aria-hidden="true" /> : null)}
                    </div>
                  );
                })}
                {displayTyped.length > targetWord.length && (
                  <div
                    className="h-11 px-1.5 border-b-2 flex items-center justify-center font-serif-display text-xl font-semibold leading-none"
                    style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
                  >
                    {displayTyped.slice(targetWord.length)}
                  </div>
                )}
              </div>
                );
              })()}

              <p className="text-center text-[11px]" style={{ color: 'var(--text3)' }}>
                {status !== 'idle'
                  ? 'Nhấn Enter để sang từ tiếp theo'
                  : inputFocused
                    ? 'Đang gõ trực tiếp (EN Auto · bỏ qua Unikey) · Nhấn Enter để kiểm tra'
                    : 'Bấm vào dòng gạch để gõ từ tiếng Anh (không cần tắt Unikey)...'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={status !== 'idle'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleHint}
                className="py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Lightbulb className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                Gợi ý
              </button>

              <button
                type="button"
                onClick={() => speakEnglish(current.word)}
                className="py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Phát âm
              </button>

              <button
                type="button"
                disabled={status !== 'idle'}
                onClick={handleReveal}
                className="py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Eye className="w-3.5 h-3.5" />
                Hiện từ
              </button>

              <button
                type="submit"
                className="py-2.5 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: status === 'idle' ? 'var(--accent)' : 'var(--green)' }}
              >
                {status === 'idle' ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Kiểm tra
                  </>
                ) : (
                  <>
                    Từ tiếp <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          {status !== 'idle' && (
            <div
              className="rounded-2xl px-4 py-3 text-sm border text-center"
              style={{
                backgroundColor: status === 'correct' ? 'var(--green-soft)' : 'var(--red-soft)',
                borderColor: status === 'correct' ? 'var(--green-border)' : 'var(--red-border)',
                color: status === 'correct' ? 'var(--green)' : 'var(--red)',
              }}
            >
              {status === 'correct' ? (
                'Chính xác tuyệt đối! Nhấn Enter để sang từ tiếp theo.'
              ) : (
                <>
                  Từ đúng là: <strong className="font-serif-display text-base">{current.word}</strong>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
