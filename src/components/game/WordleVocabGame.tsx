'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookmarkPlus,
  Delete,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import {
  CURATED_ARCADE_WORDS,
  evaluateWordleGuess,
  isSingleAlphaWord,
  maskWordInExample,
  type WordleCellState,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';

export interface ArcadeGameProps {
  words: WordItem[];
  isCuratedFallback: boolean;
  onWordResult: (word: WordItem, correct: boolean) => void;
  onGameComplete: (score: number, streak: number) => void;
  onSaveWord?: (word: WordItem) => void;
  onBackToHub: () => void;
}

const MAX_ATTEMPTS = 6;
const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const STATE_PRIORITY: Record<WordleCellState, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

function cellStyleFor(state: WordleCellState, filled: boolean): React.CSSProperties {
  if (state === 'correct') {
    return { backgroundColor: '#2E7D5B', borderColor: '#2E7D5B', color: '#FFFFFF' };
  }
  if (state === 'present') {
    return { backgroundColor: '#C58B1B', borderColor: '#C58B1B', color: '#FFFFFF' };
  }
  if (state === 'absent') {
    return { backgroundColor: 'var(--bg2)', borderColor: 'var(--border)', color: 'var(--text3)' };
  }
  return {
    backgroundColor: 'var(--card)',
    borderColor: filled ? 'var(--accent)' : 'var(--border)',
    color: 'var(--text)',
  };
}

export function WordleVocabGame({
  words,
  onWordResult,
  onGameComplete,
  onSaveWord,
  onBackToHub,
}: ArcadeGameProps) {
  const candidates = useMemo(() => {
    const valid = words.filter((w) => isSingleAlphaWord(w.word, 4, 8));
    if (valid.length >= 1) return valid;
    return CURATED_ARCADE_WORDS.filter((w) => isSingleAlphaWord(w.word, 4, 8));
  }, [words]);

  const pickNextWord = useCallback(
    (excludeId?: string): WordItem => {
      const pool =
        candidates.length > 1 && excludeId
          ? candidates.filter((w) => w.id !== excludeId)
          : candidates;
      return pool[Math.floor(Math.random() * pool.length)] || CURATED_ARCADE_WORDS[0];
    },
    [candidates]
  );

  const [targetWord, setTargetWord] = useState<WordItem>(() => pickNextWord());
  const [guesses, setGuesses] = useState<Array<{ text: string; states: WordleCellState[] }>>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [streak, setStreak] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [revealedIndices, setRevealedIndices] = useState<number[]>([0]);
  const [showExampleHint, setShowExampleHint] = useState(false);
  const [shakeRow, setShakeRow] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const targetUpper = targetWord.word.trim().toUpperCase();
  const wordLen = targetUpper.length;

  const startNewRound = useCallback(
    (keepStreak: boolean) => {
      const next = pickNextWord(targetWord.id);
      setTargetWord(next);
      setGuesses([]);
      setCurrentInput('');
      setStatus('playing');
      setRevealedIndices([0]);
      setShowExampleHint(false);
      setSavedNotice(false);
      if (!keepStreak) setStreak(0);
    },
    [pickNextWord, targetWord.id]
  );

  const letterStates = useMemo(() => {
    const map: Record<string, WordleCellState> = {};
    for (const g of guesses) {
      for (let i = 0; i < g.text.length; i++) {
        const ch = g.text[i];
        const st = g.states[i] || 'absent';
        const prev = map[ch] || 'empty';
        if (STATE_PRIORITY[st] > STATE_PRIORITY[prev]) {
          map[ch] = st;
        }
      }
    }
    return map;
  }, [guesses]);

  const triggerShake = useCallback(() => {
    setShakeRow(true);
    vibrateLight(20);
    setTimeout(() => setShakeRow(false), 360);
  }, []);

  const submitGuess = useCallback(() => {
    if (status !== 'playing') return;
    if (currentInput.length !== wordLen) {
      triggerShake();
      return;
    }

    const states = evaluateWordleGuess(currentInput, targetUpper);
    const nextGuesses = [...guesses, { text: currentInput, states }];
    setGuesses(nextGuesses);
    setCurrentInput('');

    const isWin = currentInput === targetUpper;
    if (isWin) {
      const attemptBonus = (MAX_ATTEMPTS - nextGuesses.length + 1) * 25;
      const hintPenalty = Math.max(0, (revealedIndices.length - 1) * 15);
      const earned = Math.max(40, 100 + attemptBonus - hintPenalty);
      const nextStreak = streak + 1;
      const nextTotal = sessionScore + earned;
      setStatus('won');
      setStreak(nextStreak);
      setSessionScore(nextTotal);
      playChime('success');
      speakEnglish(targetWord.word);
      onWordResult(targetWord, true);
      onGameComplete(nextTotal, nextStreak);
      try {
        confetti({ particleCount: 55, spread: 62, origin: { y: 0.65 } });
      } catch {
        // ignore confetti error
      }
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      setStatus('lost');
      setStreak(0);
      playChime('error');
      speakEnglish(targetWord.word);
      onWordResult(targetWord, false);
      onGameComplete(sessionScore, streak);
    } else {
      vibrateLight(10);
    }
  }, [
    status,
    currentInput,
    wordLen,
    triggerShake,
    targetUpper,
    guesses,
    revealedIndices.length,
    streak,
    sessionScore,
    targetWord,
    onWordResult,
    onGameComplete,
  ]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (status !== 'playing') {
        if (key === 'ENTER') startNewRound(status === 'won');
        return;
      }
      if (key === 'ENTER') {
        submitGuess();
        return;
      }
      if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrentInput((prev) => prev.slice(0, -1));
        return;
      }
      if (/^[A-Z]$/.test(key) && currentInput.length < wordLen) {
        setCurrentInput((prev) => prev + key);
      }
    },
    [status, startNewRound, submitGuess, currentInput.length, wordLen]
  );

  // Physical keyboard support (isolated cleanly when user is not typing in another input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyPress('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('BACK');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress]);

  const handleRevealLetterHint = () => {
    if (status !== 'playing') return;
    const unrevealed = Array.from({ length: wordLen }, (_, i) => i).filter(
      (i) => !revealedIndices.includes(i)
    );
    if (unrevealed.length === 0) return;
    const nextIdx = unrevealed[0];
    setRevealedIndices((prev) => [...prev, nextIdx]);
    vibrateLight(10);
  };

  const maskedExample = useMemo(
    () => maskWordInExample(targetWord.example || '', targetWord.word),
    [targetWord]
  );

  return (
    <div className="space-y-4">
      {/* Top Game Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Đấu Trường
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: '#2E7D5B' }} />
              Wordle Học Thuật
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Đoán từ {wordLen} chữ cái trong 6 lượt · Gõ phím hoặc bấm bàn phím bên dưới
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            {sessionScore} điểm
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: '#D97706' }} />
            Chuỗi {streak}
          </div>
        </div>
      </div>

      {/* Clue Banner */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              {targetWord.type || 'vocab'} · {wordLen} chữ cái
            </span>
            {targetWord.phonetic && (
              <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                {targetWord.phonetic}
              </span>
            )}
          </div>
          <div className="text-base sm:text-lg font-bold" style={{ color: 'var(--text)' }}>
            Nghĩa: {targetWord.meaning}
          </div>
          {showExampleHint && maskedExample && (
            <p className="text-xs italic" style={{ color: 'var(--text2)' }}>
              “{maskedExample}”
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => speakEnglish(targetWord.word)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
            Nghe phát âm
          </button>
          <button
            type="button"
            onClick={handleRevealLetterHint}
            disabled={status !== 'playing' || revealedIndices.length >= Math.min(3, wordLen - 1)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-45"
            style={{ backgroundColor: 'var(--amber-soft)', borderColor: 'var(--border)', color: 'var(--amber-text)' }}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Mở 1 chữ
          </button>
          {maskedExample && !showExampleHint && (
            <button
              type="button"
              onClick={() => setShowExampleHint(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Câu ví dụ
            </button>
          )}
        </div>
      </div>

      {/* Letter Hint Strip */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium mr-1" style={{ color: 'var(--text3)' }}>
          Gợi ý khung từ:
        </span>
        {Array.from({ length: wordLen }, (_, idx) => {
          const isRev = revealedIndices.includes(idx) || status !== 'playing';
          return (
            <span
              key={idx}
              className="w-7 h-7 rounded-lg border inline-flex items-center justify-center font-mono text-xs font-bold"
              style={{
                backgroundColor: isRev ? 'var(--accent-soft)' : 'var(--bg)',
                borderColor: isRev ? 'var(--accent)' : 'var(--border)',
                color: isRev ? 'var(--accent-text)' : 'var(--text3)',
              }}
            >
              {isRev ? targetUpper[idx] : '·'}
            </span>
          );
        })}
      </div>

      {/* 6xN Wordle Board */}
      <div className="flex flex-col items-center gap-1.5 py-1">
        {Array.from({ length: MAX_ATTEMPTS }, (_, rowIdx) => {
          const submitted = guesses[rowIdx];
          const isCurrent = rowIdx === guesses.length && status === 'playing';
          const rowText = submitted ? submitted.text : isCurrent ? currentInput : '';
          return (
            <div
              key={rowIdx}
              className={`flex items-center gap-1.5 ${isCurrent && shakeRow ? 'animate-pulse' : ''}`}
            >
              {Array.from({ length: wordLen }, (_, colIdx) => {
                const ch = rowText[colIdx] || '';
                const state: WordleCellState = submitted ? submitted.states[colIdx] : 'empty';
                const boxSize =
                  wordLen >= 8
                    ? 'w-9 h-10 sm:w-11 sm:h-12 text-base sm:text-lg'
                    : 'w-11 h-11 sm:w-13 sm:h-13 text-lg sm:text-xl';
                return (
                  <div
                    key={colIdx}
                    className={`${boxSize} rounded-xl border-2 flex items-center justify-center font-bold uppercase select-none transition-all duration-200`}
                    style={cellStyleFor(state, Boolean(ch))}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Round Result Banner */}
      {status !== 'playing' && (
        <div
          className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: status === 'won' ? 'var(--green-soft)' : 'var(--amber-soft)',
            borderColor: status === 'won' ? 'var(--green-border)' : 'var(--gold)',
          }}
        >
          <div className="space-y-1">
            <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
              {status === 'won'
                ? `Xuất sắc! Bạn đã giải mã “${targetWord.word}” sau ${guesses.length}/${MAX_ATTEMPTS} lượt!`
                : `Đáp án là “${targetWord.word}” (${targetWord.meaning})`}
            </div>
            {targetWord.example && (
              <p className="text-xs" style={{ color: 'var(--text2)' }}>
                Ví dụ: {targetWord.example}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {targetWord.id.startsWith('arcade_') && onSaveWord && !savedNotice && (
              <button
                type="button"
                onClick={() => {
                  onSaveWord(targetWord);
                  setSavedNotice(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Lưu vào từ điển
              </button>
            )}
            <button
              type="button"
              onClick={() => startNewRound(status === 'won')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Từ tiếp theo (Enter)
            </button>
          </div>
        </div>
      )}

      {/* Interactive QWERTY Keyboard */}
      <div className="max-w-xl mx-auto space-y-1.5 pt-1 select-none">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const isAction = key === 'ENTER' || key === 'BACK';
              const st = isAction ? 'empty' : letterStates[key] || 'empty';
              const style: React.CSSProperties =
                st === 'correct'
                  ? { backgroundColor: '#2E7D5B', color: '#FFFFFF', borderColor: '#2E7D5B' }
                  : st === 'present'
                    ? { backgroundColor: '#C58B1B', color: '#FFFFFF', borderColor: '#C58B1B' }
                    : st === 'absent'
                      ? { backgroundColor: 'var(--bg2)', color: 'var(--text3)', borderColor: 'var(--border)', opacity: 0.6 }
                      : isAction
                        ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)', borderColor: 'var(--border)' }
                        : { backgroundColor: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' };

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyPress(key)}
                  className={`${
                    isAction ? 'px-2.5 sm:px-3.5 text-[11px]' : 'w-8 sm:w-10 text-xs sm:text-sm'
                  } h-10 sm:h-11 rounded-xl border font-bold inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform`}
                  style={style}
                >
                  {key === 'BACK' ? <Delete className="w-4 h-4" /> : key === 'ENTER' ? 'Đoán' : key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
