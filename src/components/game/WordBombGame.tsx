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
  Snowflake,
  Trophy,
  Volume2,
} from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import { recoverEnglishFromVietnameseIme } from '@/lib/vietnamese-ime-guard';
import {
  buildWordBombMask,
  computeGameStars,
  computeSessionXp,
  CURATED_ARCADE_WORDS,
  isSingleAlphaWord,
  pickDistractorWords,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import {
  type CartoonParticle,
  type CartoonPopupText,
  drawCartoonBomb,
  drawComicText,
  drawOwlMascot,
  INK,
  type OwlMood,
  roundedRectPath,
  spawnBurstParticles,
  stepAndDrawParticles,
} from './cartoon-art';
import { GameReviewStrip } from './GameReviewStrip';
import type { ArcadeGameProps } from './WordleVocabGame';

const MAX_LIVES = 3;
const STAGE_W = 880;
const STAGE_H = 245;

export function WordBombGame({
  words,
  onWordResult,
  onGameComplete,
  onSaveWord,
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
  const [freezesLeft, setFreezesLeft] = useState(1);
  const [frozenMs, setFrozenMs] = useState(0);
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [practicedWords, setPracticedWords] = useState<WordItem[]>([]);
  const frozenMsRef = useRef(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreRef = useRef(0);
  const bestStreakRef = useRef(0);
  const lastWordIdRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number>(99);
  const fuseLeftRef = useRef<number>(9500);
  const nextBombTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pickedChoiceId, setPickedChoiceId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (nextBombTimerRef.current) clearTimeout(nextBombTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, []);

  // 60fps 2D Cartoon Bomb Workshop Canvas State
  const stageRef = useRef<{
    fuseRatio: number;
    fuseSec: number;
    bombState: 'ticking' | 'defused' | 'exploded';
    particles: CartoonParticle[];
    popups: CartoonPopupText[];
    shake: number;
    sparkAccum: number;
  }>({
    fuseRatio: 1,
    fuseSec: 9.5,
    bombState: 'ticking',
    particles: [],
    popups: [],
    shake: 0,
    sparkAccum: 0,
  });

  useEffect(() => {
    const ratio = Math.max(0, Math.min(1, fuseLeftMs / Math.max(1, fuseMaxMs)));
    stageRef.current.fuseRatio = ratio;
    stageRef.current.fuseSec = fuseLeftMs / 1000;
    stageRef.current.bombState =
      statusFlash === 'defused' ? 'defused' : statusFlash === 'exploded' ? 'exploded' : 'ticking';
  }, [fuseLeftMs, fuseMaxMs, statusFlash]);

  // 60fps 2D Animated Bomb Workshop Canvas Loop (auto-pauses rAF when tab is hidden)
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let paused = typeof document !== 'undefined' && document.hidden;

    const drawLoop = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const t = now / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== STAGE_W * dpr || canvas.height !== STAGE_H * dpr) {
        canvas.width = STAGE_W * dpr;
        canvas.height = STAGE_H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const st = stageRef.current;
      st.shake = Math.max(0, st.shake - dt);
      const isDanger = st.fuseRatio < 0.34 && st.bombState === 'ticking';

      ctx.save();
      if (st.shake > 0) {
        const m = st.shake * 30;
        ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      }

      // Workshop Cartoon Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, STAGE_H);
      bg.addColorStop(0, isDanger ? '#450A0A' : '#1E293B');
      bg.addColorStop(1, isDanger ? '#7F1D1D' : '#334155');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Flashing Red Danger Strobe Siren when low fuse!
      if (isDanger) {
        ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + Math.abs(Math.sin(t * 10)) * 0.22})`;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      // Hazard Yellow/Black Striped Floor
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(0, STAGE_H - 34, STAGE_W, 34);
      ctx.fillStyle = INK;
      for (let x = -20; x < STAGE_W + 40; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, STAGE_H - 34);
        ctx.lineTo(x + 22, STAGE_H - 34);
        ctx.lineTo(x + 8, STAGE_H);
        ctx.lineTo(x - 14, STAGE_H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, STAGE_H - 34);
      ctx.lineTo(STAGE_W, STAGE_H - 34);
      ctx.stroke();

      // Digital Countdown Clock Sign (Top-Left)
      ctx.fillStyle = isDanger ? '#DC2626' : '#0F172A';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      roundedRectPath(ctx, 26, 20, 128, 48, 14);
      ctx.fill();
      ctx.stroke();
      drawComicText(
        ctx,
        `${st.fuseSec.toFixed(1)}s`,
        90,
        45,
        24,
        isDanger ? '#FEF08A' : '#4ADE80',
        INK
      );

      // Panicking / Cheering / Sooty Owl Mascot on Left
      const owlMood: OwlMood =
        st.bombState === 'exploded'
          ? 'soot'
          : st.bombState === 'defused'
            ? 'cheering'
            : isDanger
              ? 'nervous'
              : 'thinking';
      drawOwlMascot(ctx, 260, STAGE_H - 80, 1.08, owlMood, t, 'grad');

      // Giant Glossy Animated Cartoon Bomb in Center-Right
      const { sparkX, sparkY } = drawCartoonBomb(
        ctx,
        STAGE_W * 0.56,
        STAGE_H - 96,
        54,
        st.fuseRatio,
        st.bombState,
        t
      );

      // Continuous live sparks spraying off the burning fuse tip!
      if (st.bombState === 'ticking') {
        st.sparkAccum += dt;
        if (st.sparkAccum >= 0.045) {
          st.sparkAccum = 0;
          st.particles.push({
            x: sparkX,
            y: sparkY,
            vx: (Math.random() - 0.5) * 140,
            vy: -60 - Math.random() * 90,
            gravity: 340,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
            size: 4 + Math.random() * 4,
            color: Math.random() < 0.5 ? '#FEF08A' : '#F97316',
            shape: 'spark',
            rotation: Math.random() * Math.PI,
            vRot: 10,
          });
        }
      }

      stepAndDrawParticles(ctx, st.particles, st.popups, dt);
      ctx.restore();
      if (!paused) {
        rafId = requestAnimationFrame(drawLoop);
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
        rafId = requestAnimationFrame(drawLoop);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!paused) {
      rafId = requestAnimationFrame(drawLoop);
    }
    return () => {
      paused = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [phase]);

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
      const nextFuse = Math.max(5000, 9500 - defusedSoFar * 250);
      fuseLeftRef.current = nextFuse;
      setCurrentWord(next);
      setChoiceOptions(opts);
      setTyped('');
      setPickedChoiceId(null);
      setFuseMaxMs(nextFuse);
      setFuseLeftMs(nextFuse);
      setStatusFlash('none');
      lastTickSecRef.current = Math.ceil(nextFuse / 1000);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => inputRef.current?.focus(), 40);
    },
    [pool]
  );

  const startGame = useCallback(() => {
    if (nextBombTimerRef.current) {
      clearTimeout(nextBombTimerRef.current);
      nextBombTimerRef.current = null;
    }
    setLives(MAX_LIVES);
    setScore(0);
    setDefused(0);
    setStreak(0);
    setBestStreak(0);
    setLastMissedWord(null);
    setPickedChoiceId(null);
    setFreezesLeft(1);
    setFrozenMs(0);
    frozenMsRef.current = 0;
    setMissedWords([]);
    setPracticedWords([]);
    scoreRef.current = 0;
    bestStreakRef.current = 0;
    stageRef.current.particles = [];
    stageRef.current.popups = [];
    setPhase('playing');
    spawnNextBomb(0);
    playArcadeSfx('victory');
  }, [spawnNextBomb]);

  const handleExplode = useCallback(() => {
    const nextLives = lives - 1;
    setLives(nextLives);
    setStreak(0);
    setStatusFlash('exploded');
    setLastMissedWord(currentWord);
    setMissedWords((prev) => [currentWord, ...prev].slice(0, 12));
    stageRef.current.shake = 0.55;
    spawnBurstParticles(stageRef.current.particles, STAGE_W * 0.56, STAGE_H - 96, 28, ['#EF4444', '#F97316', '#FEF08A', '#475569'], 'smoke', 240);
    spawnBurstParticles(stageRef.current.particles, STAGE_W * 0.56, STAGE_H - 96, 18, ['#FEF08A', '#F97316'], 'star', 260);
    playArcadeSfx('boom');
    vibrateLight(45);
    duckArcadeBgmTemporarily(1300);
    speakEnglish(currentWord.word);
    onWordResult(currentWord, false);

    if (nextBombTimerRef.current) clearTimeout(nextBombTimerRef.current);
    nextBombTimerRef.current = setTimeout(() => {
      nextBombTimerRef.current = null;
      if (nextLives <= 0) {
        setPhase('gameover');
        onGameComplete(scoreRef.current, bestStreakRef.current);
      } else {
        spawnNextBomb(defused);
      }
    }, 900);
  }, [lives, currentWord, onWordResult, onGameComplete, spawnNextBomb, defused]);

  const handleDefuseSuccess = useCallback(() => {
    const nextDefused = defused + 1;
    const nextStreak = streak + 1;
    const nextBest = Math.max(bestStreak, nextStreak);
    const speedBonus = Math.round((fuseLeftRef.current / Math.max(1, fuseMaxMs)) * 40);
    const earned = 50 + speedBonus + nextStreak * 10;
    const nextScore = score + earned;

    setDefused(nextDefused);
    setStreak(nextStreak);
    setBestStreak(nextBest);
    setScore(nextScore);
    setPracticedWords((prev) => [currentWord, ...prev].slice(0, 12));
    if (nextDefused % 4 === 0) {
      setFreezesLeft((f) => Math.min(3, f + 1));
    }
    scoreRef.current = nextScore;
    bestStreakRef.current = nextBest;
    setStatusFlash('defused');
    setLastMissedWord(null);
    spawnBurstParticles(stageRef.current.particles, STAGE_W * 0.56, STAGE_H - 96, 22, ['#22C55E', '#FACC15', '#38BDF8'], 'star', 220);
    stageRef.current.popups.push({
      x: STAGE_W * 0.56,
      y: STAGE_H - 160,
      vy: -55,
      text: nextDefused % 4 === 0 ? `+${earned} (+1 BĂNG!)` : `GỠ XONG! +${earned}`,
      color: '#4ADE80',
      life: 0.95,
      maxLife: 0.95,
      scale: 1.15,
    });
    playArcadeSfx('coin', nextStreak);
    duckArcadeBgmTemporarily(1100);
    speakEnglish(currentWord.word);
    onWordResult(currentWord, true);

    if (nextDefused > 0 && nextDefused % 10 === 0) {
      try {
        confetti({ particleCount: 55, spread: 62, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    }

    if (nextBombTimerRef.current) clearTimeout(nextBombTimerRef.current);
    nextBombTimerRef.current = setTimeout(() => {
      nextBombTimerRef.current = null;
      spawnNextBomb(nextDefused);
    }, 520);
  }, [defused, streak, bestStreak, fuseMaxMs, score, currentWord, onWordResult, spawnNextBomb]);

  const handleFreezeFuse = useCallback(() => {
    if (phase !== 'playing' || statusFlash !== 'none' || freezesLeft <= 0 || frozenMsRef.current > 0) return;
    setFreezesLeft((f) => Math.max(0, f - 1));
    frozenMsRef.current = 3000;
    setFrozenMs(3000);
    playArcadeSfx('freeze');
    spawnBurstParticles(stageRef.current.particles, STAGE_W * 0.56, STAGE_H - 125, 22, ['#38BDF8', '#BAE6FD', '#FFFFFF'], 'star', 190);
    stageRef.current.popups.push({
      x: STAGE_W * 0.56,
      y: STAGE_H - 165,
      vy: -45,
      text: 'ĐÓNG BĂNG 3s!',
      color: '#7DD3FC',
      life: 1.1,
      maxLife: 1.1,
      scale: 1.15,
    });
  }, [phase, statusFlash, freezesLeft]);

  // Smooth 50ms countdown loop (auto-pauses when browser tab is hidden via visibilitychange!)
  useEffect(() => {
    if (phase !== 'playing' || statusFlash !== 'none') return;
    let isTabHidden = typeof document !== 'undefined' && document.hidden;
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    const interval = setInterval(() => {
      if (isTabHidden || (typeof document !== 'undefined' && document.hidden)) return;
      if (frozenMsRef.current > 0) {
        const nextFreeze = Math.max(0, frozenMsRef.current - 50);
        frozenMsRef.current = nextFreeze;
        setFrozenMs(nextFreeze);
        return;
      }
      const next = Math.max(0, fuseLeftRef.current - 50);
      fuseLeftRef.current = next;
      setFuseLeftMs(next);
      const sec = Math.ceil(next / 1000);
      if (sec <= 3 && sec > 0 && sec < lastTickSecRef.current) {
        lastTickSecRef.current = sec;
        playArcadeSfx('tick');
      }
      if (next <= 0) {
        clearInterval(interval);
        handleExplode();
      }
    }, 50);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [phase, statusFlash, handleExplode]);

  const handleTypedChange = (raw: string) => {
    if (phase !== 'playing' || statusFlash !== 'none') return;
    const recovered = recoverEnglishFromVietnameseIme(typed, raw).value.replace(/[^a-zA-Z]/g, '');
    const targetLower = currentWord.word.trim().toLowerCase();
    if (recovered.length > typed.length) {
      const idx = recovered.length - 1;
      if (recovered[idx]?.toLowerCase() === targetLower[idx]) {
        playArcadeSfx('snip');
      } else {
        playArcadeSfx('bonk');
      }
    }
    setTyped(recovered);
    if (recovered.toLowerCase() === targetLower) {
      handleDefuseSuccess();
    }
  };

  const handleChoicePick = useCallback(
    (opt: WordItem) => {
      if (phase !== 'playing' || statusFlash !== 'none') return;
      setPickedChoiceId(opt.id);
      if (opt.id === currentWord.id) {
        handleDefuseSuccess();
      } else {
        handleExplode();
      }
    },
    [phase, statusFlash, currentWord.id, handleDefuseSuccess, handleExplode]
  );

  // Keyboard 1-4 shortcuts in 4-choice mode & auto-focus in typing mode
  useEffect(() => {
    if (phase === 'playing' && inputMode === 'type') {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [phase, inputMode]);

  useEffect(() => {
    if (phase !== 'playing' || inputMode !== 'choice' || statusFlash !== 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && choiceOptions[idx]) {
        e.preventDefault();
        handleChoicePick(choiceOptions[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, inputMode, statusFlash, choiceOptions, handleChoicePick]);

  const fuseRatio = Math.max(0, Math.min(1, fuseLeftMs / Math.max(1, fuseMaxMs)));
  const isDanger = fuseRatio < 0.34;
  const mask = useMemo(() => buildWordBombMask(currentWord.word, true), [currentWord]);

  return (
    <div className="space-y-3.5">
      {/* Header */}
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
              <Bomb className="w-4 h-4" style={{ color: '#EA580C' }} />
              Gỡ Bom Hoạt Hình
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-xl border-2 text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setInputMode('type')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer"
              style={{
                backgroundColor: inputMode === 'type' ? '#EA580C' : 'transparent',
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
                backgroundColor: inputMode === 'choice' ? '#EA580C' : 'transparent',
                color: inputMode === 'choice' ? '#FFFFFF' : 'var(--text2)',
              }}
            >
              <MousePointerClick className="w-3 h-3" />
              4 Nút nhanh
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold"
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
            {score}
          </div>
        </div>
      </div>

      {phase === 'ready' && (
        <div
          className="rounded-2xl border-[3px] p-8 text-center space-y-4"
          style={{
            background: 'linear-gradient(135deg, #7C2D12 0%, #EA580C 100%)',
            borderColor: INK,
          }}
        >
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold" style={{ backgroundColor: '#FEF08A', color: '#7C2D12', border: `2px solid ${INK}` }}>
            <Bomb className="w-3.5 h-3.5" />
            SINH TỒN TỐC ĐỘ · NGÒI NỔ CHÁY THẬT 60FPS
          </div>
          <h3 className="text-2xl font-black text-white drop-shadow-[0_2px_0_#2B1D14]">
            Giải cứu Chú Cú trước khi bom phát nổ!
          </h3>
          <p className="text-xs sm:text-sm font-medium max-w-md mx-auto text-white/90">
            Ngòi nổ sẽ cháy ngắn dần sau mỗi quả bom. Gõ nhanh hoặc bấm chọn chuẩn từ để cắt dây bom và tích chuỗi thưởng tốc độ!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-black cursor-pointer active:translate-y-0.5"
            style={{ backgroundColor: '#FACC15', color: INK, border: `3px solid ${INK}`, boxShadow: `0 5px 0 ${INK}` }}
          >
            <Play className="w-4 h-4 fill-current" />
            Bắt đầu gỡ bom
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-3.5">
          {/* 60fps 2D Animated Cartoon Bomb Workshop Canvas! */}
          <div
            className="rounded-2xl overflow-hidden border-[3px] shadow-lg"
            style={{ borderColor: isDanger ? '#DC2626' : INK }}
          >
            <canvas
              ref={canvasRef}
              className="w-full aspect-[880/245] block"
            />
          </div>

          {/* Fuse Progress + Clue & Defuse Controls */}
          <div
            className="rounded-2xl border-2 p-5 space-y-4 text-center"
            style={{ backgroundColor: 'var(--card)', borderColor: isDanger ? '#DC2626' : 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold" style={{ color: 'var(--text3)' }}>
              <span>Đã gỡ: <strong style={{ color: 'var(--text)' }}>{defused}</strong></span>
              <span className="inline-flex items-center gap-1" style={{ color: '#EA580C' }}>
                <Flame className="w-3.5 h-3.5" />
                Chuỗi {streak}
              </span>
              <button
                type="button"
                disabled={freezesLeft <= 0 || frozenMs > 0 || statusFlash !== 'none'}
                onClick={handleFreezeFuse}
                title="Đóng băng ngòi nổ 3 giây (+1 mỗi 4 bom gỡ được)"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold cursor-pointer disabled:opacity-40 transition-all"
                style={{
                  backgroundColor: frozenMs > 0 ? '#0284C7' : '#E0F2FE',
                  borderColor: '#0284C7',
                  color: frozenMs > 0 ? '#FFFFFF' : '#0369A1',
                }}
              >
                <Snowflake className="w-3.5 h-3.5" />
                {frozenMs > 0 ? `Đang đóng băng ${(frozenMs / 1000).toFixed(1)}s` : `Đóng băng (${freezesLeft})`}
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-lg sm:text-2xl font-black" style={{ color: 'var(--text)' }}>
                {currentWord.meaning}
              </div>
              <div className="flex items-center justify-center gap-2">
                <span
                  className="font-mono text-base sm:text-lg font-extrabold tracking-widest px-3.5 py-1 rounded-xl border-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                >
                  {statusFlash === 'none' ? mask : currentWord.word}
                </span>
                <button
                  type="button"
                  aria-label="Nghe gợi ý phát âm"
                  onClick={() => speakEnglish(currentWord.word)}
                  className="p-2 rounded-xl border-2 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {lastMissedWord && statusFlash === 'exploded' && (
              <div className="text-xs font-extrabold text-red-500">
                BÙM! Đáp án là “{lastMissedWord.word}”
                {lastMissedWord.phonetic ? ` (${lastMissedWord.phonetic})` : ''}
              </div>
            )}

            {inputMode === 'type' ? (
              <div className="max-w-md mx-auto space-y-2.5">
                {/* Live Wire-Cutter Letter Feedback Slots */}
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {currentWord.word.trim().split('').map((targetCh, idx) => {
                    const typedCh = typed[idx] || '';
                    const isExact = typedCh && typedCh.toLowerCase() === targetCh.toLowerCase();
                    const isWrong = typedCh && !isExact;
                    const showHintChar = idx === 0 || (idx === currentWord.word.trim().length - 1 && currentWord.word.trim().length >= 5);
                    return (
                      <span
                        key={idx}
                        className="w-8 h-9 rounded-lg border-2 font-mono text-sm font-black inline-flex items-center justify-center transition-all"
                        style={{
                          backgroundColor: isExact ? '#DCFCE7' : isWrong ? '#FEE2E2' : 'var(--bg)',
                          borderColor: isExact ? '#16A34A' : isWrong ? '#DC2626' : 'var(--border)',
                          color: isExact ? '#14532D' : isWrong ? '#7F1D1D' : 'var(--text3)',
                        }}
                      >
                        {typedCh ? typedCh.toUpperCase() : showHintChar ? targetCh.toUpperCase() : '·'}
                      </span>
                    );
                  })}
                </div>
                <input
                  ref={inputRef}
                  type="text"
                  value={typed}
                  onChange={(e) => handleTypedChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      handleFreezeFuse();
                    }
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={`Gõ từ ${currentWord.word.length} chữ cái... (Tab: đóng băng)`}
                  className="w-full px-4 py-3 rounded-xl border-2 text-center font-mono text-lg font-black outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: frozenMs > 0 ? '#0284C7' : isDanger ? '#DC2626' : '#EA580C',
                    boxShadow: frozenMs > 0 ? '0 4px 0 #0284C7' : isDanger ? '0 4px 0 #DC2626' : '0 4px 0 #EA580C',
                    color: 'var(--text)',
                  }}
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
                {choiceOptions.map((opt, idx) => {
                  const isLocked = statusFlash !== 'none';
                  const isTarget = opt.id === currentWord.id;
                  const isPicked = pickedChoiceId === opt.id;
                  let bg = 'var(--bg)';
                  let border = 'var(--border)';
                  let shadow = '0 4px 0 var(--border)';
                  let textColor: string = 'var(--text)';
                  if (isLocked && isTarget) {
                    bg = '#DCFCE7';
                    border = '#16A34A';
                    shadow = '0 4px 0 #16A34A';
                    textColor = '#14532D';
                  } else if (isLocked && isPicked && !isTarget) {
                    bg = '#FEE2E2';
                    border = '#DC2626';
                    shadow = '0 4px 0 #DC2626';
                    textColor = '#7F1D1D';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleChoicePick(opt)}
                      className="px-4 py-3 rounded-xl border-2 font-extrabold text-sm sm:text-base cursor-pointer active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: bg,
                        borderColor: border,
                        boxShadow: shadow,
                        color: textColor,
                      }}
                    >
                      <span className="text-[11px] font-black opacity-60">{idx + 1}.</span>
                      <span>{opt.word}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'gameover' && (
        <div
          className="rounded-2xl border-2 p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-11 h-11 mx-auto" style={{ color: '#F59E0B' }} />
          <h3 className="text-xl font-black">Tổng kết sinh tồn Gỡ Bom Hoạt Hình</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#EA580C' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums">{defused}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Bom đã gỡ</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#D97706' }}>x{bestStreak}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Chuỗi cao nhất</div>
            </div>
          </div>
          <GameReviewStrip
            stars={computeGameStars('word_bomb', score)}
            xpEarned={computeSessionXp(score, bestStreak)}
            missedWords={missedWords}
            practicedWords={practicedWords}
            onSaveWord={onSaveWord}
          />
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
              style={{ backgroundColor: '#EA580C', color: '#FFFFFF', border: `2px solid ${INK}`, boxShadow: `0 4px 0 ${INK}` }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Chơi lại ngay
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
