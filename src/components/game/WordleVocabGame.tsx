'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import {
  CURATED_ARCADE_WORDS,
  evaluateWordleGuess,
  isSingleAlphaWord,
  maskWordInExample,
  type WordleCellState,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import {
  type CartoonParticle,
  type CartoonPopupText,
  drawOwlMascot,
  drawStar,
  INK,
  type OwlMood,
  roundedRectPath,
  spawnBurstParticles,
  stepAndDrawParticles,
} from './cartoon-art';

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

function tile3DStyle(state: WordleCellState, filled: boolean): React.CSSProperties {
  if (state === 'correct') {
    return {
      backgroundColor: '#22C55E',
      borderColor: '#15803D',
      boxShadow: '0 4px 0 #15803D',
      color: '#FFFFFF',
    };
  }
  if (state === 'present') {
    return {
      backgroundColor: '#F59E0B',
      borderColor: '#B45309',
      boxShadow: '0 4px 0 #B45309',
      color: '#FFFFFF',
    };
  }
  if (state === 'absent') {
    return {
      backgroundColor: 'var(--bg2)',
      borderColor: 'var(--border)',
      boxShadow: '0 2px 0 var(--border)',
      color: 'var(--text3)',
    };
  }
  return {
    backgroundColor: 'var(--card)',
    borderColor: filled ? 'var(--accent)' : 'var(--border)',
    boxShadow: filled ? '0 4px 0 var(--accent)' : '0 3px 0 var(--border)',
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
  const [revealingRowIdx, setRevealingRowIdx] = useState<number | null>(null);
  const [revealedColCount, setRevealedColCount] = useState<number>(99);
  const revealTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    return () => {
      for (const t of revealTimersRef.current) clearTimeout(t);
    };
  }, []);

  const targetUpper = targetWord.word.trim().toUpperCase();
  const wordLen = targetUpper.length;

  // 60fps 2D Cartoon Detective Owl Library Stage
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageAnimRef = useRef<{
    mood: OwlMood;
    bubbleText: string;
    particles: CartoonParticle[];
    popups: CartoonPopupText[];
    typingPulse: number;
    magicBeamAlpha: number;
    magicBeamColor: string;
    meaning: string;
    phonetic: string;
    typeLabel: string;
  }>({
    mood: 'idle',
    bubbleText: 'Gõ chữ để Thám Tử Cú soi manh mối nào!',
    particles: [],
    popups: [],
    typingPulse: 0,
    magicBeamAlpha: 0,
    magicBeamColor: '#22C55E',
    meaning: targetWord.meaning,
    phonetic: targetWord.phonetic || '',
    typeLabel: `${targetWord.type || 'vocab'} · ${wordLen} chữ`,
  });

  useEffect(() => {
    stageAnimRef.current.meaning = targetWord.meaning;
    stageAnimRef.current.phonetic = targetWord.phonetic || '';
    stageAnimRef.current.typeLabel = `${targetWord.type || 'vocab'} · ${wordLen} chữ`;
  }, [targetWord, wordLen]);

  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let paused = typeof document !== 'undefined' && document.hidden;
    const W = 880;
    const H = 176;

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

      const st = stageAnimRef.current;
      st.typingPulse = Math.max(0, st.typingPulse - dt * 3);
      st.magicBeamAlpha = Math.max(0, st.magicBeamAlpha - dt * 1.8);

      // Cozy Magical Detective Library Sky/Wall Backdrop
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#143D32');
      bg.addColorStop(0.55, '#1F5C4A');
      bg.addColorStop(1, '#2D7359');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Wooden library arched window & starry night peek
      ctx.save();
      ctx.fillStyle = '#0F2537';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 4;
      roundedRectPath(ctx, W - 132, 16, 108, 128, 54);
      ctx.fill();
      ctx.stroke();
      // Twinkling moon & stars in window
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(W - 64, 52, 15, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
        drawStar(ctx, W - 108 + i * 22, 82 + (i % 2) * 18, 4, 4.5, 2);
        ctx.fill();
      }
      ctx.restore();

      // Bookshelf plank on floor
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(0, H - 24, W, 24);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, H - 24);
      ctx.lineTo(W, H - 24);
      ctx.stroke();

      // Floating glowing alphabet sparkles in background
      const floatLetters = ['A', 'E', 'I', 'O', 'W'];
      ctx.save();
      ctx.font = '800 18px Inter, sans-serif';
      for (let i = 0; i < floatLetters.length; i++) {
        const fx = 210 + i * 118 + Math.sin(t * 1.1 + i) * 12;
        const fy = 26 + Math.cos(t * 1.5 + i * 1.3) * 8;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.fillText(floatLetters[i], fx, fy);
      }
      ctx.restore();

      // Magic scan beam when guessing
      if (st.magicBeamAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = st.magicBeamAlpha * 0.45;
        ctx.fillStyle = st.magicBeamColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // 2D Cartoon Detective Owl Mascot (Left side)
      const owlScale = 1.02 + st.typingPulse * 0.08;
      drawOwlMascot(ctx, 108, 104, owlScale, st.mood, t, 'detective');

      // Comic Speech Bubble Clue Board (Center)
      const bx = 200;
      const by = 22;
      const bw = W - 360;
      const bh = 122;

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      roundedRectPath(ctx, bx + 4, by + 5, bw, bh, 20);
      ctx.fill();

      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      roundedRectPath(ctx, bx, by, bw, bh, 20);
      ctx.fill();
      ctx.stroke();

      // Bubble pointer toward Detective Owl
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + 54);
      ctx.lineTo(bx - 20, by + 68);
      ctx.lineTo(bx + 2, by + 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(bx - 1, by + 56, 6, 20);

      // Type badge + phonetic
      ctx.fillStyle = '#DCFCE7';
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, bx + 18, by + 14, 138, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#166534';
      ctx.font = '800 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.typeLabel.toUpperCase(), bx + 87, by + 26);

      if (st.phonetic) {
        ctx.fillStyle = '#64748B';
        ctx.font = '600 13px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(st.phonetic, bx + 168, by + 26);
      }

      // Main Vietnamese Meaning Clue
      ctx.fillStyle = INK;
      ctx.font = '800 22px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Nghĩa: ${st.meaning}`, bx + 18, by + 64, bw - 36);

      // Owl live commentary line
      ctx.fillStyle = '#1E5648';
      ctx.font = '600 13px Inter, sans-serif';
      ctx.fillText(st.bubbleText, bx + 18, by + 98, bw - 36);

      // Particles & Comic Popups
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
      stageAnimRef.current.mood = 'idle';
      stageAnimRef.current.bubbleText = 'Từ bí mật mới đã xuất hiện! Đoán ngay nào!';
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

  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback(() => {
    setShakeRow(true);
    playArcadeSfx('bonk');
    vibrateLight(20);
    stageAnimRef.current.mood = 'nervous';
    stageAnimRef.current.bubbleText = `Cần gõ đủ ${wordLen} chữ cái rồi bấm Đoán nhé!`;
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => setShakeRow(false), 360);
  }, [wordLen]);

  const submitGuess = useCallback(() => {
    if (status !== 'playing') return;
    if (currentInput.length !== wordLen) {
      triggerShake();
      return;
    }

    const states = evaluateWordleGuess(currentInput, targetUpper);
    const rowIndex = guesses.length;
    const nextGuesses = [...guesses, { text: currentInput, states }];
    setGuesses(nextGuesses);
    setCurrentInput('');

    // Sequential NYT-style tile flip reveal with rising musical notes!
    for (const t of revealTimersRef.current) clearTimeout(t);
    revealTimersRef.current = [];
    setRevealingRowIdx(rowIndex);
    setRevealedColCount(0);
    for (let c = 0; c < wordLen; c++) {
      const timer = setTimeout(() => {
        setRevealedColCount(c + 1);
        const stCell = states[c];
        if (stCell === 'correct') playArcadeSfx('coin', c);
        else if (stCell === 'present') playArcadeSfx('flip');
        else playArcadeSfx('pop');
        if (c === wordLen - 1) {
          setRevealingRowIdx(null);
        }
      }, c * 95);
      revealTimersRef.current.push(timer);
    }

    const greenCount = states.filter((s) => s === 'correct').length;
    const isWin = currentInput === targetUpper;
    const st = stageAnimRef.current;

    if (isWin) {
      const attemptBonus = (MAX_ATTEMPTS - nextGuesses.length + 1) * 25;
      const hintPenalty = Math.max(0, (revealedIndices.length - 1) * 15);
      const earned = Math.max(40, 100 + attemptBonus - hintPenalty);
      const nextStreak = streak + 1;
      const nextTotal = sessionScore + earned;
      setStatus('won');
      setStreak(nextStreak);
      setSessionScore(nextTotal);
      st.mood = 'cheering';
      st.magicBeamAlpha = 1;
      st.magicBeamColor = '#22C55E';
      st.bubbleText = `Tuyệt đỉnh! Giải mã “${targetWord.word}” chỉ sau ${nextGuesses.length} lượt!`;
      spawnBurstParticles(st.particles, 110, 88, 22, ['#FACC15', '#22C55E', '#38BDF8', '#FB7185'], 'star', 210);
      st.popups.push({
        x: 420,
        y: 80,
        vy: -55,
        text: `+${earned} ĐIỂM!`,
        color: '#FACC15',
        life: 1.2,
        maxLife: 1.2,
        scale: 1.15,
      });
      playArcadeSfx('victory');
      duckArcadeBgmTemporarily(1500);
      speakEnglish(targetWord.word);
      onWordResult(targetWord, true);
      onGameComplete(nextTotal, nextStreak);
      try {
        confetti({ particleCount: 65, spread: 68, origin: { y: 0.65 }, disableForReducedMotion: true });
      } catch {
        // ignore
      }
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      setStatus('lost');
      setStreak(0);
      st.mood = 'shocked';
      st.magicBeamAlpha = 0.8;
      st.magicBeamColor = '#EF4444';
      st.bubbleText = `Tiếc quá! Đáp án là “${targetWord.word}” — bấm Enter làm lại nhé!`;
      playArcadeSfx('bonk');
      duckArcadeBgmTemporarily(1500);
      speakEnglish(targetWord.word);
      onWordResult(targetWord, false);
      onGameComplete(sessionScore, streak);
    } else {
      st.mood = greenCount > 0 ? 'happy' : 'thinking';
      st.magicBeamAlpha = 0.55;
      st.magicBeamColor = greenCount > 0 ? '#22C55E' : '#F59E0B';
      st.bubbleText =
        greenCount > 0
          ? `Trúng ${greenCount} ô xanh chuẩn vị trí rồi! Cố lên!`
          : 'Để ý các ô màu vàng và thử hoán đổi vị trí chữ nhé!';
      spawnBurstParticles(
        st.particles,
        120,
        85,
        greenCount > 0 ? 12 : 6,
        greenCount > 0 ? ['#22C55E', '#FACC15'] : ['#F59E0B', '#E2E8F0'],
        'star',
        140
      );
      playArcadeSfx(greenCount > 0 ? 'coin' : 'pop', greenCount);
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
        stageAnimRef.current.typingPulse = 1;
        stageAnimRef.current.mood = 'thinking';
        playArcadeSfx('pop');
      }
    },
    [status, startNewRound, submitGuess, currentInput.length, wordLen]
  );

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
      } else if (/^Key([A-Z])$/.test(e.code)) {
        // Recover physical Latin key even when Vietnamese IME (Unikey/Telex) is active
        e.preventDefault();
        handleKeyPress(e.code.slice(3));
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
    stageAnimRef.current.mood = 'happy';
    stageAnimRef.current.bubbleText = `Kính lúp phát hiện chữ thứ ${nextIdx + 1} là “${targetUpper[nextIdx]}”!`;
    spawnBurstParticles(stageAnimRef.current.particles, 110, 88, 10, ['#FACC15', '#38BDF8'], 'star', 140);
    playArcadeSfx('coin', 1);
  };

  const maskedExample = useMemo(
    () => maskWordInExample(targetWord.example || '', targetWord.word),
    [targetWord]
  );

  return (
    <div className="space-y-3.5">
      {/* Top Game Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5 transition-all"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)', boxShadow: '0 3px 0 var(--border)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Đấu Trường
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: '#22C55E' }} />
              Wordle Học Thuật · Thám Tử Cú
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              duckArcadeBgmTemporarily(1400);
              speakEnglish(targetWord.word);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold cursor-pointer active:translate-y-0.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)', boxShadow: '0 3px 0 var(--border)' }}
          >
            <Volume2 className="w-3.5 h-3.5" style={{ color: '#22C55E' }} />
            Nghe
          </button>
          <button
            type="button"
            onClick={handleRevealLetterHint}
            disabled={status !== 'playing' || revealedIndices.length >= Math.min(3, wordLen - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold cursor-pointer disabled:opacity-45 active:translate-y-0.5"
            style={{ backgroundColor: '#FEF3C7', borderColor: '#D97706', color: '#92400E', boxShadow: '0 3px 0 #D97706' }}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Mở chữ
          </button>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
            {sessionScore}
          </div>
          <div
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: '#EA580C' }} />
            {streak}
          </div>
        </div>
      </div>

      {/* 60fps 2D Cartoon Detective Owl Library Stage */}
      <div
        className="rounded-2xl overflow-hidden border-[3px] shadow-md"
        style={{ borderColor: INK }}
      >
        <canvas
          ref={stageCanvasRef}
          className="w-full aspect-[880/176] block"
        />
      </div>

      {/* Letter Hint Strip + Optional Example */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: wordLen }, (_, idx) => {
            const isRev = revealedIndices.includes(idx) || status !== 'playing';
            return (
              <span
                key={idx}
                className="w-7 h-7 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs font-extrabold"
                style={{
                  backgroundColor: isRev ? '#DCFCE7' : 'var(--card)',
                  borderColor: isRev ? '#16A34A' : 'var(--border)',
                  color: isRev ? '#166534' : 'var(--text3)',
                }}
              >
                {isRev ? targetUpper[idx] : '?'}
              </span>
            );
          })}
        </div>
        {maskedExample && !showExampleHint && status === 'playing' && (
          <button
            type="button"
            onClick={() => setShowExampleHint(true)}
            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            Xem câu ví dụ
          </button>
        )}
        {showExampleHint && maskedExample && (
          <span className="text-xs italic" style={{ color: 'var(--text2)' }}>
            “{maskedExample}”
          </span>
        )}
      </div>

      {/* Chunky 3D Cartoon 6xN Wordle Board */}
      <div className="flex flex-col items-center gap-2 py-0.5">
        {Array.from({ length: MAX_ATTEMPTS }, (_, rowIdx) => {
          const submitted = guesses[rowIdx];
          const isCurrent = rowIdx === guesses.length && status === 'playing';
          const rowText = submitted ? submitted.text : isCurrent ? currentInput : '';
          return (
            <div
              key={rowIdx}
              className={`flex items-center gap-2 ${isCurrent && shakeRow ? 'animate-pulse' : ''}`}
            >
              {Array.from({ length: wordLen }, (_, colIdx) => {
                const ch = rowText[colIdx] || '';
                const isRevealing = submitted && revealingRowIdx === rowIdx && colIdx >= revealedColCount;
                const state: WordleCellState = submitted && !isRevealing ? submitted.states[colIdx] : 'empty';
                const boxSize =
                  wordLen >= 8
                    ? 'w-9 h-10 sm:w-11 sm:h-11 text-base sm:text-lg'
                    : 'w-11 h-11 sm:w-12 sm:h-12 text-lg sm:text-xl';
                return (
                  <div
                    key={colIdx}
                    className={`${boxSize} rounded-xl border-2 flex items-center justify-center font-black uppercase select-none transition-all duration-200 ${
                      isRevealing ? 'scale-y-50 opacity-80' : ch && !submitted ? 'scale-105' : 'scale-100'
                    }`}
                    style={tile3DStyle(state, Boolean(ch))}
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
          className="rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: status === 'won' ? 'var(--green-soft)' : 'var(--amber-soft)',
            borderColor: status === 'won' ? '#16A34A' : '#D97706',
          }}
        >
          <div className="space-y-0.5">
            <div className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Lưu từ
              </button>
            )}
            <button
              type="button"
              onClick={() => startNewRound(status === 'won')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
              style={{ backgroundColor: '#22C55E', color: '#FFFFFF', boxShadow: '0 4px 0 #15803D' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Từ tiếp theo (Enter)
            </button>
          </div>
        </div>
      )}

      {/* Chunky 3D Arcade QWERTY Keyboard */}
      <div className="max-w-xl mx-auto space-y-1.5 pt-1 select-none">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const isAction = key === 'ENTER' || key === 'BACK';
              const st = isAction ? 'empty' : letterStates[key] || 'empty';
              const style: React.CSSProperties =
                st === 'correct'
                  ? { backgroundColor: '#22C55E', color: '#FFF', borderColor: '#15803D', boxShadow: '0 3px 0 #15803D' }
                  : st === 'present'
                    ? { backgroundColor: '#F59E0B', color: '#FFF', borderColor: '#B45309', boxShadow: '0 3px 0 #B45309' }
                    : st === 'absent'
                      ? { backgroundColor: 'var(--bg2)', color: 'var(--text3)', borderColor: 'var(--border)', opacity: 0.55 }
                      : key === 'ENTER'
                        ? { backgroundColor: '#2563EB', color: '#FFF', borderColor: '#1D4ED8', boxShadow: '0 3px 0 #1D4ED8' }
                        : isAction
                          ? { backgroundColor: '#EF4444', color: '#FFF', borderColor: '#B91C1C', boxShadow: '0 3px 0 #B91C1C' }
                          : { backgroundColor: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)', boxShadow: '0 3px 0 var(--border)' };

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyPress(key)}
                  className={`${
                    isAction ? 'px-2.5 sm:px-3.5 text-[11px]' : 'w-8 sm:w-10 text-xs sm:text-sm'
                  } h-10 sm:h-11 rounded-xl border-2 font-extrabold inline-flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-all`}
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
