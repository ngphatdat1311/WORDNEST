'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Bomb,
  Flame,
  Heart,
  Keyboard,
  MousePointerClick,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
} from 'lucide-react';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { recoverEnglishFromVietnameseIme } from '@/lib/vietnamese-ime-guard';
import {
  buildWordBombMask,
  CURATED_ARCADE_WORDS,
  isSingleAlphaWord,
  pickDistractorWords,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import type { ArcadeGameProps } from './WordleVocabGame';

const MAX_LIVES = 3;

export function WordBombGame({
  words,
  onWordResult,
  onGameComplete,
  onBackToHub,
}: ArcadeGameProps) {
  const pool = useMemo(() => {
    const valid = words.filter((w) => isSingleAlphaWord(w.word, 3, 12));
    return valid.length >= 4
      ? valid
      : CURATED_ARCADE_WORDS.filter((w) => isSingleAlphaWord(w.word, 3, 12));
  }, [words]);

  const [inputMode, setInputMode] = useState<'type' | 'choice'>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'type' : 'choice'
  );
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [defused, setDefused] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [currentWord, setCurrentWord] = useState<WordItem>(pool[0]);
  const [choiceOptions, setChoiceOptions] = useState<WordItem[]>([]);
  const [typed, setTyped] = useState('');
  const [fuseMaxMs, setFuseMaxMs] = useState(9500);
  const [fuseLeftMs, setFuseLeftMs] = useState(9500);
  const [statusFlash, setStatusFlash] = useState<'none' | 'defused' | 'exploded'>('none');
  const [lastMissedWord, setLastMissedWord] = useState<WordItem | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreRef = useRef(0);
  const bestStreakRef = useRef(0);
  const lastWordIdRef = useRef<string | null>(null);

  const spawnNextBomb = useCallback(
    (defusedSoFar: number) => {
      const candidates =
        pool.length > 1 && lastWordIdRef.current
          ? pool.filter((w) => w.id !== lastWordIdRef.current)
          : pool;
      const next = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
      lastWordIdRef.current = next.id;
      const distractors = pickDistractorWords(next, pool, 3);
      const opts = [next, ...distractors];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
      }
      // Fuse speeds up gradually from 9.5s down to 5.0s!
      const nextFuse = Math.max(5000, 9500 - defusedSoFar * 250);
      setCurrentWord(next);
      setChoiceOptions(opts);
      setTyped('');
      setFuseMaxMs(nextFuse);
      setFuseLeftMs(nextFuse);
      setStatusFlash('none');
      setTimeout(() => inputRef.current?.focus(), 40);
    },
    [pool]
  );

  const startGame = useCallback(() => {
    setLives(MAX_LIVES);
    setScore(0);
    setDefused(0);
    setStreak(0);
    setBestStreak(0);
    setLastMissedWord(null);
    scoreRef.current = 0;
    bestStreakRef.current = 0;
    setPhase('playing');
    spawnNextBomb(0);
    playChime('complete');
  }, [spawnNextBomb]);

  const handleExplode = useCallback(() => {
    const nextLives = lives - 1;
    setLives(nextLives);
    setStreak(0);
    setStatusFlash('exploded');
    setLastMissedWord(currentWord);
    playChime('error');
    vibrateLight(40);
    speakEnglish(currentWord.word);
    onWordResult(currentWord, false);

    setTimeout(() => {
      if (nextLives <= 0) {
        setPhase('gameover');
        onGameComplete(scoreRef.current, bestStreakRef.current);
      } else {
        spawnNextBomb(defused);
      }
    }, 850);
  }, [lives, currentWord, onWordResult, onGameComplete, spawnNextBomb, defused]);

  const handleDefuseSuccess = useCallback(() => {
    const nextDefused = defused + 1;
    const nextStreak = streak + 1;
    const nextBest = Math.max(bestStreak, nextStreak);
    const speedBonus = Math.round((fuseLeftMs / fuseMaxMs) * 40);
    const earned = 50 + speedBonus + nextStreak * 10;
    const nextScore = score + earned;

    setDefused(nextDefused);
    setStreak(nextStreak);
    setBestStreak(nextBest);
    setScore(nextScore);
    scoreRef.current = nextScore;
    bestStreakRef.current = nextBest;
    setStatusFlash('defused');
    setLastMissedWord(null);
    playChime('success');
    speakEnglish(currentWord.word);
    onWordResult(currentWord, true);

    if (nextDefused > 0 && nextDefused % 10 === 0) {
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    }

    setTimeout(() => {
      spawnNextBomb(nextDefused);
    }, 450);
  }, [defused, streak, bestStreak, fuseLeftMs, fuseMaxMs, score, currentWord, onWordResult, spawnNextBomb]);

  // Smooth 50ms countdown loop
  useEffect(() => {
    if (phase !== 'playing' || statusFlash !== 'none') return;
    const interval = setInterval(() => {
      setFuseLeftMs((prev) => {
        if (prev <= 50) {
          clearInterval(interval);
          handleExplode();
          return 0;
        }
        return prev - 50;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [phase, statusFlash, handleExplode]);

  const handleTypedChange = (raw: string) => {
    if (phase !== 'playing' || statusFlash !== 'none') return;
    const recovered = recoverEnglishFromVietnameseIme(typed, raw).value.replace(/[^a-zA-Z]/g, '');
    setTyped(recovered);
    if (recovered.toLowerCase() === currentWord.word.trim().toLowerCase()) {
      handleDefuseSuccess();
    }
  };

  const handleChoicePick = (opt: WordItem) => {
    if (phase !== 'playing' || statusFlash !== 'none') return;
    if (opt.id === currentWord.id) {
      handleDefuseSuccess();
    } else {
      handleExplode();
    }
  };

  const fuseRatio = Math.max(0, Math.min(1, fuseLeftMs / Math.max(1, fuseMaxMs)));
  const isDanger = fuseRatio < 0.32;
  const mask = useMemo(() => buildWordBombMask(currentWord.word, true), [currentWord]);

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
              <Bomb className="w-4 h-4" style={{ color: '#9A5B13' }} />
              Gỡ Bom Từ Vựng
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Ngòi nổ rút ngắn dần theo mỗi quả bom · Gõ đúng từ trước khi về 0.0s!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl border text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setInputMode('type')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer"
              style={{
                backgroundColor: inputMode === 'type' ? 'var(--accent)' : 'transparent',
                color: inputMode === 'type' ? '#FFFFFF' : 'var(--text2)',
              }}
            >
              <Keyboard className="w-3 h-3" />
              Gõ phím
            </button>
            <button
              type="button"
              onClick={() => setInputMode('choice')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer"
              style={{
                backgroundColor: inputMode === 'choice' ? 'var(--accent)' : 'transparent',
                color: inputMode === 'choice' ? '#FFFFFF' : 'var(--text2)',
              }}
            >
              <MousePointerClick className="w-3 h-3" />
              4 Nút nhanh
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {Array.from({ length: MAX_LIVES }, (_, i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 ${i < lives ? 'text-red-500 fill-red-500' : 'opacity-25'}`}
              />
            ))}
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

      {phase === 'ready' && (
        <div
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'rgba(154, 91, 19, 0.14)', color: '#9A5B13' }}
          >
            <Bomb className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-xl font-bold">Sẵn sàng gỡ bom tốc độ?</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Bạn có 3 mạng. Gỡ càng nhanh điểm thưởng tốc độ càng cao — đồng thời ngòi nổ ở các quả sau sẽ cháy càng nhanh!
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#9A5B13', color: '#FFFFFF' }}
          >
            <Play className="w-4 h-4 fill-current" />
            Bắt đầu gỡ bom
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div
          className="rounded-2xl border p-5 sm:p-6 space-y-5 text-center transition-colors"
          style={{
            backgroundColor:
              statusFlash === 'defused'
                ? 'var(--green-soft)'
                : statusFlash === 'exploded'
                  ? 'rgba(220,38,38,0.1)'
                  : 'var(--card)',
            borderColor:
              statusFlash === 'defused'
                ? '#2E7D5B'
                : isDanger || statusFlash === 'exploded'
                  ? '#DC2626'
                  : 'var(--border)',
          }}
        >
          {/* Bomb Visual + Fuse Timer */}
          <div className="flex flex-col items-center gap-2">
            <div
              className={`w-20 h-20 rounded-full border-4 flex flex-col items-center justify-center transition-transform ${
                isDanger && statusFlash === 'none' ? 'animate-pulse scale-105' : ''
              }`}
              style={{
                backgroundColor: isDanger ? 'rgba(220,38,38,0.14)' : 'var(--bg)',
                borderColor: isDanger ? '#DC2626' : '#9A5B13',
              }}
            >
              <Bomb className="w-6 h-6" style={{ color: isDanger ? '#DC2626' : '#9A5B13' }} />
              <span
                className="text-xs font-extrabold font-mono tabular-nums mt-0.5"
                style={{ color: isDanger ? '#DC2626' : 'var(--text)' }}
              >
                {(fuseLeftMs / 1000).toFixed(1)}s
              </span>
            </div>

            <div className="w-full max-w-md h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${fuseRatio * 100}%`,
                  backgroundColor: isDanger ? '#DC2626' : '#D97706',
                }}
              />
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold" style={{ color: 'var(--text3)' }}>
              <span>Đã gỡ: <strong style={{ color: 'var(--text)' }}>{defused}</strong></span>
              <span className="inline-flex items-center gap-1" style={{ color: '#D97706' }}>
                <Flame className="w-3.5 h-3.5" />
                Chuỗi {streak}
              </span>
            </div>
          </div>

          {/* Meaning Clue & Masked Word */}
          <div className="space-y-2">
            <div className="text-lg sm:text-2xl font-extrabold" style={{ color: 'var(--text)' }}>
              {currentWord.meaning}
            </div>
            <div className="flex items-center justify-center gap-2">
              <span
                className="font-mono text-base sm:text-lg font-bold tracking-widest px-3 py-1 rounded-xl border"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
              >
                {statusFlash === 'none' ? mask : currentWord.word}
              </span>
              <button
                type="button"
                aria-label="Nghe gợi ý phát âm"
                onClick={() => speakEnglish(currentWord.word)}
                className="p-2 rounded-xl border cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {lastMissedWord && statusFlash === 'exploded' && (
            <div className="text-xs font-bold text-red-600">
              BÙM! Đáp án là “{lastMissedWord.word}” ({lastMissedWord.phonetic})
            </div>
          )}

          {/* Input Mode */}
          {inputMode === 'type' ? (
            <div className="max-w-sm mx-auto">
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(e) => handleTypedChange(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder={`Gõ từ ${currentWord.word.length} chữ cái...`}
                className="w-full px-4 py-3 rounded-xl border-2 text-center font-mono text-lg font-bold outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: isDanger ? '#DC2626' : 'var(--accent)',
                  color: 'var(--text)',
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
              {choiceOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={statusFlash !== 'none'}
                  onClick={() => handleChoicePick(opt)}
                  className="px-4 py-3 rounded-xl border-2 font-bold text-sm sm:text-base cursor-pointer active:scale-95 transition-transform"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {opt.word}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === 'gameover' && (
        <div
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-10 h-10 mx-auto" style={{ color: 'var(--gold)' }} />
          <h3 className="text-xl font-bold">Tổng kết sinh tồn Gỡ Bom</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums">{defused}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Bom đã gỡ</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: '#D97706' }}>x{bestStreak}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Chuỗi cao nhất</div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{ backgroundColor: '#9A5B13', color: '#FFFFFF' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Chơi lại ngay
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
