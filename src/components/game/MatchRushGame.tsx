'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Clock,
  Flame,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { CURATED_ARCADE_WORDS } from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import type { ArcadeGameProps } from './WordleVocabGame';

const ROUND_SECONDS = 60;
const PAIR_SLOTS = 5;

interface SlotPair {
  slotId: string;
  word: WordItem;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function MatchRushGame({
  words,
  onWordResult,
  onGameComplete,
  onBackToHub,
}: ArcadeGameProps) {
  const pool = useMemo(() => {
    const valid = words.filter((w) => w.word.trim().length >= 2 && w.meaning.trim().length >= 2);
    return valid.length >= PAIR_SLOTS ? valid : CURATED_ARCADE_WORDS;
  }, [words]);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'finished'>('ready');
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [matchedCount, setMatchedCount] = useState(0);
  const [leftSlots, setLeftSlots] = useState<SlotPair[]>([]);
  const [rightSlots, setRightSlots] = useState<SlotPair[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [wrongPair, setWrongPair] = useState<{ left: string; right: string } | null>(null);
  const [flashMatch, setFlashMatch] = useState<string | null>(null);
  const [bonusToast, setBonusToast] = useState<string | null>(null);

  const deckQueueRef = useRef<WordItem[]>([]);
  const slotSeqRef = useRef(0);
  const scoreRef = useRef(0);
  const bestComboRef = useRef(0);

  const drawNextWord = useCallback(
    (excludeIds: Set<string>): WordItem => {
      if (deckQueueRef.current.length === 0) {
        deckQueueRef.current = shuffleArr(pool);
      }
      const idx = deckQueueRef.current.findIndex((w) => !excludeIds.has(w.id));
      if (idx !== -1) {
        const [picked] = deckQueueRef.current.splice(idx, 1);
        return picked;
      }
      const fallback = pool.find((w) => !excludeIds.has(w.id)) || pool[0];
      return fallback;
    },
    [pool]
  );

  const startGame = useCallback(() => {
    deckQueueRef.current = shuffleArr(pool);
    const initial: SlotPair[] = [];
    const used = new Set<string>();
    for (let i = 0; i < PAIR_SLOTS; i++) {
      const w = drawNextWord(used);
      used.add(w.id);
      slotSeqRef.current += 1;
      initial.push({ slotId: `pair_${slotSeqRef.current}`, word: w });
    }
    setLeftSlots(initial);
    setRightSlots(shuffleArr(initial));
    setSelectedLeft(null);
    setSelectedRight(null);
    setWrongPair(null);
    setTimeLeft(ROUND_SECONDS);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMatchedCount(0);
    scoreRef.current = 0;
    bestComboRef.current = 0;
    setPhase('playing');
    playChime('complete');
  }, [pool, drawNextWord]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setPhase('finished');
          onGameComplete(scoreRef.current, bestComboRef.current);
          if (scoreRef.current >= 250) {
            try {
              confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
            } catch {
              // ignore
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, onGameComplete]);

  const tryEvaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      const leftItem = leftSlots.find((s) => s.slotId === leftId);
      const rightItem = rightSlots.find((s) => s.slotId === rightId);
      if (!leftItem || !rightItem) return;

      if (leftItem.word.id === rightItem.word.id) {
        const nextCombo = combo + 1;
        const multiplier = nextCombo >= 10 ? 5 : nextCombo >= 5 ? 3 : nextCombo >= 3 ? 2 : 1;
        const gained = 20 * multiplier;
        const nextScore = score + gained;
        const nextBest = Math.max(bestCombo, nextCombo);

        setCombo(nextCombo);
        setBestCombo(nextBest);
        setScore(nextScore);
        setMatchedCount((c) => c + 1);
        scoreRef.current = nextScore;
        bestComboRef.current = nextBest;

        setFlashMatch(leftId);
        setSelectedLeft(null);
        setSelectedRight(null);
        playChime('success');
        onWordResult(leftItem.word, true);

        // Fever time bonus every 5 consecutive matches!
        if (nextCombo > 0 && nextCombo % 5 === 0) {
          setTimeLeft((t) => Math.min(ROUND_SECONDS, t + 2));
          setBonusToast(`Combo x${nextCombo} · +2 giây!`);
          setTimeout(() => setBonusToast(null), 1300);
        }

        // Replace matched slot smoothly with a fresh non-duplicate word
        setTimeout(() => {
          setFlashMatch(null);
          const activeIds = new Set(
            leftSlots.filter((s) => s.slotId !== leftId).map((s) => s.word.id)
          );
          const freshWord = drawNextWord(activeIds);
          slotSeqRef.current += 1;
          const freshSlot: SlotPair = { slotId: `pair_${slotSeqRef.current}`, word: freshWord };

          setLeftSlots((prev) => prev.map((s) => (s.slotId === leftId ? freshSlot : s)));
          setRightSlots((prev) => {
            const replaced = prev.map((s) => (s.slotId === rightId ? freshSlot : s));
            // Lightly swap 2 positions on the right column so positions stay dynamic
            if (replaced.length >= 2) {
              const rIdx = replaced.findIndex((s) => s.slotId === freshSlot.slotId);
              const swapWith = (rIdx + 2) % replaced.length;
              [replaced[rIdx], replaced[swapWith]] = [replaced[swapWith], replaced[rIdx]];
            }
            return replaced;
          });
        }, 160);
      } else {
        setCombo(0);
        setWrongPair({ left: leftId, right: rightId });
        setSelectedLeft(null);
        setSelectedRight(null);
        playChime('error');
        vibrateLight(25);
        onWordResult(leftItem.word, false);
        setTimeout(() => setWrongPair(null), 320);
      }
    },
    [leftSlots, rightSlots, combo, score, bestCombo, drawNextWord, onWordResult]
  );

  const handleSelectLeft = useCallback(
    (slotId: string) => {
      if (phase !== 'playing') return;
      if (selectedRight) {
        tryEvaluatePair(slotId, selectedRight);
      } else {
        setSelectedLeft((prev) => (prev === slotId ? null : slotId));
      }
    },
    [phase, selectedRight, tryEvaluatePair]
  );

  const handleSelectRight = useCallback(
    (slotId: string) => {
      if (phase !== 'playing') return;
      if (selectedLeft) {
        tryEvaluatePair(selectedLeft, slotId);
      } else {
        setSelectedRight((prev) => (prev === slotId ? null : slotId));
      }
    },
    [phase, selectedLeft, tryEvaluatePair]
  );

  // Speedrunner keyboard shortcuts: 1-5 for left column, Q/W/E/R/T for right column
  useEffect(() => {
    if (phase !== 'playing') return;
    const rightKeys = ['q', 'w', 'e', 'r', 't'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const num = Number(e.key);
      if (num >= 1 && num <= leftSlots.length) {
        e.preventDefault();
        handleSelectLeft(leftSlots[num - 1].slotId);
        return;
      }
      const rIdx = rightKeys.indexOf(e.key.toLowerCase());
      if (rIdx !== -1 && rIdx < rightSlots.length) {
        e.preventDefault();
        handleSelectRight(rightSlots[rIdx].slotId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, leftSlots, rightSlots, handleSelectLeft, handleSelectRight]);

  const multiplier = combo >= 10 ? 5 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
  const isLowTime = phase === 'playing' && timeLeft <= 10;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Đấu Trường
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-1.5">
              <Zap className="w-4 h-4" style={{ color: '#C27803' }} />
              Match Rush 60s
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Ghép nhanh cặp Anh – Việt · Phím tắt: 1–5 (trái) & Q/W/E/R/T (phải)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{
              backgroundColor: isLowTime ? 'rgba(220,38,38,0.12)' : 'var(--card)',
              borderColor: isLowTime ? 'rgba(220,38,38,0.45)' : 'var(--border)',
              color: isLowTime ? '#DC2626' : 'var(--text)',
            }}
          >
            <Clock className="w-3.5 h-3.5" />
            {timeLeft}s
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{
              backgroundColor: multiplier >= 3 ? 'var(--amber-soft)' : 'var(--card)',
              borderColor: multiplier >= 3 ? 'var(--gold)' : 'var(--border)',
              color: multiplier >= 3 ? 'var(--amber-text)' : 'var(--text)',
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            x{multiplier} ({combo})
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            {score}
          </div>
        </div>
      </div>

      {/* Progress Timer Bar */}
      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.max(0, Math.min(100, (timeLeft / ROUND_SECONDS) * 100))}%`,
            backgroundColor: isLowTime ? '#DC2626' : multiplier >= 3 ? '#D97706' : '#2E7D5B',
          }}
        />
      </div>

      {bonusToast && (
        <div className="text-center">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
          >
            <Zap className="w-3.5 h-3.5" />
            {bonusToast}
          </span>
        </div>
      )}

      {/* Ready State */}
      {phase === 'ready' && (
        <div
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'rgba(194, 120, 3, 0.14)', color: '#C27803' }}
          >
            <Zap className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-xl font-bold">Sẵn sàng ghép siêu tốc 60 giây?</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Chọn 1 từ tiếng Anh ở cột trái và nghĩa tương ứng ở cột phải. Mỗi chuỗi 5 cặp đúng liên tiếp được thưởng <strong>+2 giây</strong> và nhân điểm tới <strong>x5</strong>!
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
          >
            <Play className="w-4 h-4 fill-current" />
            Bắt đầu 60s ({pool.length} từ)
          </button>
        </div>
      )}

      {/* Active 2-Column Match Grid */}
      {phase === 'playing' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* Left: English Words */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--text3)' }}>
              Tiếng Anh (Phím 1–5)
            </div>
            {leftSlots.map((slot, idx) => {
              const isSelected = selectedLeft === slot.slotId;
              const isMatched = flashMatch === slot.slotId;
              const isWrong = wrongPair?.left === slot.slotId;
              return (
                <div key={slot.slotId} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectLeft(slot.slotId)}
                    className="flex-1 text-left px-3.5 py-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.98]"
                    style={{
                      backgroundColor: isMatched
                        ? 'var(--green-soft)'
                        : isWrong
                          ? 'rgba(220,38,38,0.12)'
                          : isSelected
                            ? 'var(--accent-soft)'
                            : 'var(--card)',
                      borderColor: isMatched
                        ? '#2E7D5B'
                        : isWrong
                          ? '#DC2626'
                          : isSelected
                            ? 'var(--accent)'
                            : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg text-[11px] font-bold inline-flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm sm:text-base truncate" style={{ color: 'var(--text)' }}>
                          {slot.word.word}
                        </div>
                        {slot.word.phonetic && (
                          <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text3)' }}>
                            {slot.word.phonetic}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Nghe ${slot.word.word}`}
                    onClick={() => speakEnglish(slot.word.word)}
                    className="w-10 h-12 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right: Vietnamese Meanings */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--text3)' }}>
              Nghĩa Tiếng Việt (Phím Q–T)
            </div>
            {rightSlots.map((slot, idx) => {
              const shortcut = ['Q', 'W', 'E', 'R', 'T'][idx];
              const isSelected = selectedRight === slot.slotId;
              const isMatched = flashMatch === slot.slotId;
              const isWrong = wrongPair?.right === slot.slotId;
              return (
                <button
                  key={slot.slotId}
                  type="button"
                  onClick={() => handleSelectRight(slot.slotId)}
                  className="w-full text-left px-3.5 py-3.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.98]"
                  style={{
                    backgroundColor: isMatched
                      ? 'var(--green-soft)'
                      : isWrong
                        ? 'rgba(220,38,38,0.12)'
                        : isSelected
                          ? 'var(--accent-soft)'
                          : 'var(--card)',
                    borderColor: isMatched
                      ? '#2E7D5B'
                      : isWrong
                        ? '#DC2626'
                        : isSelected
                          ? 'var(--accent)'
                          : 'var(--border)',
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-lg text-[11px] font-bold inline-flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                  >
                    {shortcut}
                  </span>
                  <span className="text-sm font-medium leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>
                    {slot.word.meaning}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary Screen */}
      {phase === 'finished' && (
        <div
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-10 h-10 mx-auto" style={{ color: 'var(--gold)' }} />
          <h3 className="text-xl font-bold">Hết giờ! Tổng kết Match Rush 60s</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums">{matchedCount}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Cặp đã ghép</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: '#D97706' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Combo tối đa</div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Chơi lại 60s
            </button>
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Chọn game khác
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
