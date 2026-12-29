'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookmarkPlus,
  Flame,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Shuffle,
  SkipForward,
  Trophy,
  Volume2,
} from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import {
  computeGameStars,
  computeSessionXp,
  CURATED_ARCADE_WORDS,
  isSingleAlphaWord,
  maskWordInExample,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import {
  type CartoonParticle,
  type CartoonPopupText,
  drawTreasureIslandScene,
  INK,
  type OwlMood,
  spawnBurstParticles,
  stepAndDrawParticles,
} from './cartoon-art';
import { GameReviewStrip } from './GameReviewStrip';
import type { ArcadeGameProps } from './WordleVocabGame';

const TOTAL_ROUNDS = 10;

interface TileItem {
  id: number;
  letter: string;
}

export function WordScrambleGame({
  words,
  onWordResult,
  onGameComplete,
  onSaveWord,
  onBackToHub,
}: ArcadeGameProps) {
  const pool = useMemo(() => {
    const valid = words.filter((w) => isSingleAlphaWord(w.word, 4, 10));
    return valid.length >= 4
      ? valid
      : CURATED_ARCADE_WORDS.filter((w) => isSingleAlphaWord(w.word, 4, 10));
  }, [words]);

  const buildDeck = useCallback((): WordItem[] => {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const deck: WordItem[] = [];
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      deck.push(copy[i % copy.length]);
    }
    return deck;
  }, [pool]);

  const [deck, setDeck] = useState<WordItem[]>(() => buildDeck());
  const [roundIdx, setRoundIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong' | 'skipped'>('idle');
  const [finished, setFinished] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [practicedWords, setPracticedWords] = useState<WordItem[]>([]);

  const currentWord = deck[roundIdx] || pool[0];
  const targetUpper = currentWord.word.trim().toUpperCase();

  // 60fps 2D Cartoon Tropical Treasure Island & Sailing Owl Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<{
    displayRound: number;
    targetRound: number;
    owlMood: OwlMood;
    chestOpen: boolean;
    particles: CartoonParticle[];
    popups: CartoonPopupText[];
  }>({
    displayRound: 0,
    targetRound: 0,
    owlMood: 'idle',
    chestOpen: false,
    particles: [],
    popups: [],
  });

  useEffect(() => {
    animRef.current.targetRound = finished ? TOTAL_ROUNDS - 1 : roundIdx;
    if (finished) {
      animRef.current.chestOpen = true;
      animRef.current.owlMood = 'cheering';
    }
  }, [roundIdx, finished]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let paused = typeof document !== 'undefined' && document.hidden;
    const W = 880;
    const H = 195;

    const render = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const t = now / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
        canvas.width = W * dpr;
        canvas.height = H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const st = animRef.current;
      // Smooth boat sailing interpolation
      st.displayRound += (st.targetRound - st.displayRound) * Math.min(1, dt * 4.5);

      drawTreasureIslandScene(
        ctx,
        W,
        H,
        st.displayRound,
        TOTAL_ROUNDS,
        st.owlMood,
        st.chestOpen,
        t
      );

      stepAndDrawParticles(ctx, st.particles, st.popups, dt);
      if (!paused) {
        rafId = requestAnimationFrame(render);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        paused = true;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (paused) {
        paused = false;
        lastTs = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!paused) {
      rafId = requestAnimationFrame(render);
    }
    return () => {
      paused = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    };
  }, []);

  // Stable tile IDs tied to character index in targetUpper so clicking "Xáo chữ"
  // only reorders the visual tray and NEVER mutates already-picked answer letters!
  const tiles: TileItem[] = useMemo(() => {
    const baseTiles: TileItem[] = targetUpper.split('').map((letter, idx) => ({ id: idx, letter }));
    if (baseTiles.length <= 1) return baseTiles;
    const out = [...baseTiles];
    let s = Math.max(1, (roundIdx + 1) * 37 + shuffleSeed * 13);
    for (let i = out.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    // Guarantee scrambled order differs from original when >= 2 distinct characters exist
    const allSame = baseTiles.every((t) => t.letter === baseTiles[0].letter);
    if (!allSame && out.map((t) => t.letter).join('') === targetUpper) {
      const firstDiff = out.findIndex((t) => t.letter !== out[0].letter);
      if (firstDiff > 0) {
        [out[0], out[firstDiff]] = [out[firstDiff], out[0]];
      }
    }
    return out;
  }, [targetUpper, roundIdx, shuffleSeed]);

  const answerText = useMemo(
    () => pickedIds.map((id) => tiles.find((t) => t.id === id)?.letter || '').join(''),
    [pickedIds, tiles]
  );

  const advanceRound = useCallback(
    (nextScore: number, nextBestCombo: number) => {
      if (wrongTimerRef.current) {
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      if (roundIdx + 1 >= TOTAL_ROUNDS) {
        setFinished(true);
        animRef.current.chestOpen = true;
        animRef.current.owlMood = 'cheering';
        spawnBurstParticles(animRef.current.particles, 750, 110, 28, ['#FACC15', '#FB923C', '#22C55E', '#38BDF8'], 'star', 240);
        playArcadeSfx('victory');
        onGameComplete(nextScore, nextBestCombo);
        try {
          confetti({ particleCount: 80, spread: 75, origin: { y: 0.65 } });
        } catch {
          // ignore
        }
      } else {
        setRoundIdx((r) => r + 1);
        setPickedIds([]);
        setHintsUsed(0);
        setFeedback('idle');
        setSavedNotice(false);
        animRef.current.owlMood = 'idle';
        animRef.current.chestOpen = false;
        playArcadeSfx('splash');
      }
    },
    [roundIdx, onGameComplete]
  );

  const evaluateAnswer = useCallback(
    (nextPicked: number[], hintsCount = hintsUsed) => {
      if (nextPicked.length !== targetUpper.length) return;
      const formed = nextPicked
        .map((id) => tiles.find((t) => t.id === id)?.letter || '')
        .join('');
      if (formed === targetUpper) {
        const nextCombo = combo + 1;
        const nextBest = Math.max(bestCombo, nextCombo);
        const perfectBonus = hintsCount === 0 ? 25 : 0;
        const earned = Math.max(30, 80 + nextCombo * 15 + perfectBonus - hintsCount * 15);
        const nextScore = score + earned;
        setCombo(nextCombo);
        setBestCombo(nextBest);
        setScore(nextScore);
        setSolvedCount((c) => c + 1);
        setPracticedWords((prev) => [currentWord, ...prev].slice(0, 12));
        setFeedback('correct');
        animRef.current.owlMood = 'cheering';
        animRef.current.chestOpen = true;
        const boatX = 70 + ((880 - 285) * roundIdx) / (TOTAL_ROUNDS - 1);
        spawnBurstParticles(animRef.current.particles, boatX, 110, perfectBonus ? 24 : 18, ['#FACC15', '#38BDF8', '#22C55E'], 'star', 190);
        animRef.current.popups.push({
          x: boatX + 10,
          y: 78,
          vy: -55,
          text: perfectBonus ? `★ HOÀN HẢO +${earned}!` : `+${earned} VÀNG!`,
          color: '#FEF08A',
          life: 1.05,
          maxLife: 1.05,
          scale: perfectBonus ? 1.15 : 1.05,
        });
        playArcadeSfx(perfectBonus ? 'crit' : 'coin', nextCombo);
        duckArcadeBgmTemporarily(1200);
        speakEnglish(currentWord.word);
        onWordResult(currentWord, true);
      } else {
        setCombo(0);
        setFeedback('wrong');
        animRef.current.owlMood = 'shocked';
        playArcadeSfx('bonk');
        vibrateLight(25);
        if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => {
          wrongTimerRef.current = null;
          setPickedIds([]);
          setFeedback('idle');
          animRef.current.owlMood = 'idle';
        }, 480);
      }
    },
    [targetUpper, tiles, combo, bestCombo, hintsUsed, score, roundIdx, currentWord, onWordResult]
  );

  const handlePickTile = useCallback(
    (tileId: number) => {
      if (feedback !== 'idle' || pickedIds.includes(tileId)) return;
      const next = [...pickedIds, tileId];
      setPickedIds(next);
      playArcadeSfx('pop');
      evaluateAnswer(next);
    },
    [feedback, pickedIds, evaluateAnswer]
  );

  const handleRemoveSlot = useCallback(
    (slotIdx: number) => {
      if (feedback !== 'idle') return;
      playArcadeSfx('pop');
      setPickedIds((prev) => prev.filter((_, idx) => idx !== slotIdx));
    },
    [feedback]
  );

  const handleHint = useCallback(() => {
    if (feedback !== 'idle') return;
    let prefixLen = 0;
    while (prefixLen < pickedIds.length) {
      const ch = tiles.find((t) => t.id === pickedIds[prefixLen])?.letter;
      if (ch !== targetUpper[prefixLen]) break;
      prefixLen++;
    }
    const validPrefix = pickedIds.slice(0, prefixLen);
    const neededLetter = targetUpper[prefixLen];
    const matchTile = tiles.find(
      (t) => t.letter === neededLetter && !validPrefix.includes(t.id)
    );
    if (!matchTile) return;
    const next = [...validPrefix, matchTile.id];
    const nextHints = hintsUsed + 1;
    setHintsUsed(nextHints);
    setPickedIds(next);
    playArcadeSfx('coin', 0);
    evaluateAnswer(next, nextHints);
  }, [feedback, pickedIds, tiles, targetUpper, hintsUsed, evaluateAnswer]);

  const handleSkip = () => {
    if (feedback !== 'idle') return;
    if (wrongTimerRef.current) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setCombo(0);
    setMissedWords((prev) => [currentWord, ...prev].slice(0, 12));
    setFeedback('skipped');
    animRef.current.owlMood = 'nervous';
    duckArcadeBgmTemporarily(1200);
    speakEnglish(currentWord.word);
    onWordResult(currentWord, false);
  };

  const handleRestart = () => {
    if (wrongTimerRef.current) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setDeck(buildDeck());
    setRoundIdx(0);
    setPickedIds([]);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setSolvedCount(0);
    setHintsUsed(0);
    setMissedWords([]);
    setPracticedWords([]);
    setFeedback('idle');
    setFinished(false);
    setSavedNotice(false);
    animRef.current.displayRound = 0;
    animRef.current.targetRound = 0;
    animRef.current.owlMood = 'idle';
    animRef.current.chestOpen = false;
  };

  useEffect(() => {
    if (finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (feedback === 'correct' || feedback === 'skipped') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advanceRound(score, bestCombo);
        }
        return;
      }
      if (feedback !== 'idle') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        setPickedIds((prev) => prev.slice(0, -1));
      } else {
        const up = /^[a-zA-Z]$/.test(e.key)
          ? e.key.toUpperCase()
          : /^Key([A-Z])$/.test(e.code)
            ? e.code.slice(3)
            : '';
        if (up) {
          const avail = tiles.find((t) => t.letter === up && !pickedIds.includes(t.id));
          if (avail) {
            e.preventDefault();
            handlePickTile(avail.id);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, feedback, advanceRound, score, bestCombo, tiles, pickedIds, handlePickTile]);

  const maskedEx = useMemo(
    () => maskWordInExample(currentWord.example || '', currentWord.word),
    [currentWord]
  );

  return (
    <div className="space-y-3.5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)', boxShadow: '0 3px 0 var(--border)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Đấu Trường
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <Puzzle className="w-4 h-4" style={{ color: '#0284C7' }} />
              Đảo Kho Báu Xếp Chữ
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Hải trình {Math.min(roundIdx + 1, TOTAL_ROUNDS)}/{TOTAL_ROUNDS} · Bấm gạch gỗ hoặc gõ phím để căng buồm!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: '#EA580C' }} />
            Combo x{combo}
          </div>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
            {score}
          </div>
        </div>
      </div>

      {/* 60fps 2D Cartoon Tropical Ocean & Sailing Owl Canvas! */}
      <div
        className="rounded-2xl overflow-hidden border-[3px] shadow-md"
        style={{ borderColor: INK }}
      >
        <canvas
          ref={canvasRef}
          className="w-full aspect-[880/195] block"
        />
      </div>

      {!finished ? (
        <div
          className="rounded-2xl border-2 p-5 sm:p-6 space-y-5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {/* Clue Card */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span
                className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border"
                style={{
                  backgroundColor: 'var(--sky-soft)',
                  borderColor: 'var(--sky-border)',
                  color: 'var(--sky-text)',
                }}
              >
                {currentWord.type || 'vocab'} · {targetUpper.length} chữ cái
              </span>
              {currentWord.phonetic && (
                <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                  {currentWord.phonetic}
                </span>
              )}
            </div>
            <div className="text-lg sm:text-xl font-black" style={{ color: 'var(--text)' }}>
              {currentWord.meaning}
            </div>
            {maskedEx && (
              <p className="text-xs sm:text-sm italic max-w-lg mx-auto" style={{ color: 'var(--text2)' }}>
                “{maskedEx}”
              </p>
            )}
          </div>

          {/* 3D Treasure Answer Slots */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
            {Array.from({ length: targetUpper.length }, (_, idx) => {
              const ch = answerText[idx] || '';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => ch && handleRemoveSlot(idx)}
                  className="w-10 h-11 sm:w-12 sm:h-12 rounded-xl border-2 font-black text-lg sm:text-xl inline-flex items-center justify-center transition-all cursor-pointer active:translate-y-0.5"
                  style={{
                    backgroundColor:
                      feedback === 'correct'
                        ? '#22C55E'
                        : feedback === 'wrong'
                          ? '#EF4444'
                          : ch
                            ? '#FDE68A'
                            : 'var(--bg)',
                    borderColor:
                      feedback === 'correct'
                        ? '#15803D'
                        : feedback === 'wrong'
                          ? '#991B1B'
                          : ch
                            ? '#B45309'
                            : 'var(--border)',
                    boxShadow:
                      feedback === 'correct'
                        ? '0 4px 0 #15803D'
                        : ch
                          ? '0 4px 0 #B45309'
                          : '0 2px 0 var(--border)',
                    color:
                      feedback === 'correct' || feedback === 'wrong'
                        ? '#FFFFFF'
                        : ch
                          ? '#78350F'
                          : 'var(--text)',
                  }}
                >
                  {feedback === 'skipped' ? targetUpper[idx] : ch}
                </button>
              );
            })}
          </div>

          {/* Chunky 3D Wooden Cartoon Letter Tiles */}
          <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
            {tiles.map((tile) => {
              const used = pickedIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used || feedback !== 'idle'}
                  onClick={() => handlePickTile(tile.id)}
                  className="w-11 h-12 sm:w-12 sm:h-13 rounded-xl border-2 font-black text-base sm:text-lg inline-flex items-center justify-center cursor-pointer transition-all active:translate-y-1 disabled:opacity-20 disabled:cursor-default"
                  style={{
                    backgroundColor: '#FEF3C7',
                    borderColor: '#92400E',
                    boxShadow: used ? 'none' : '0 4px 0 #92400E',
                    color: '#78350F',
                  }}
                >
                  {tile.letter}
                </button>
              );
            })}
          </div>

          {feedback === 'idle' || feedback === 'wrong' ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => speakEnglish(currentWord.word)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)', boxShadow: '0 3px 0 var(--border)' }}
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: '#0284C7' }} />
                Nghe phát âm
              </button>
              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((s) => s + 1);
                  playArcadeSfx('pop');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)', boxShadow: '0 3px 0 var(--border)' }}
              >
                <Shuffle className="w-3.5 h-3.5" />
                Xáo chữ
              </button>
              <button
                type="button"
                onClick={handleHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5"
                style={{ backgroundColor: '#FEF3C7', borderColor: '#D97706', color: '#92400E', boxShadow: '0 3px 0 #D97706' }}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Gợi ý 1 chữ
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
              >
                <SkipForward className="w-3.5 h-3.5" />
                Xem đáp án
              </button>
            </div>
          ) : (
            <div
              className="rounded-xl border-2 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: feedback === 'correct' ? 'var(--green-soft)' : 'var(--amber-soft)',
                borderColor: feedback === 'correct' ? '#16A34A' : '#D97706',
              }}
            >
              <div className="space-y-0.5">
                <div className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                  {feedback === 'correct'
                    ? `Mở rương thành công! “${currentWord.word}”`
                    : `Đáp án chuẩn: “${currentWord.word}”`}
                </div>
                {currentWord.example && (
                  <p className="text-xs" style={{ color: 'var(--text2)' }}>
                    {currentWord.example}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {currentWord.id.startsWith('arcade_') && onSaveWord && !savedNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveWord(currentWord);
                      setSavedNotice(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Lưu từ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => advanceRound(score, bestCombo)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
                  style={{ backgroundColor: '#0284C7', color: '#FFFFFF', boxShadow: '0 4px 0 #0369A1' }}
                >
                  {roundIdx + 1 >= TOTAL_ROUNDS ? 'Mở kho báu cuối!' : 'Ra khơi tiếp (Enter)'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl border-2 p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-11 h-11 mx-auto" style={{ color: '#F59E0B' }} />
          <h3 className="text-xl font-black">Chinh phục Đảo Kho Báu ({TOTAL_ROUNDS}/{TOTAL_ROUNDS})!</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#0284C7' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Kho báu điểm</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums">{solvedCount}/{TOTAL_ROUNDS}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Từ đã mở khóa</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#EA580C' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Chuỗi dài nhất</div>
            </div>
          </div>
          <GameReviewStrip
            stars={computeGameStars('word_scramble', score)}
            xpEarned={computeSessionXp(score, bestCombo)}
            missedWords={missedWords}
            practicedWords={practicedWords}
            onSaveWord={onSaveWord}
          />
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
              style={{ backgroundColor: '#0284C7', color: '#FFFFFF', border: `2px solid ${INK}`, boxShadow: `0 4px 0 ${INK}` }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Hải trình mới
            </button>
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border-2 text-xs font-bold cursor-pointer"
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
