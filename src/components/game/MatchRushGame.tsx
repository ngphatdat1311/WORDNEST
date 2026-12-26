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
  Zap,
} from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import { computeGameStars, computeSessionXp, CURATED_ARCADE_WORDS } from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import {
  type CartoonParticle,
  type CartoonPopupText,
  drawCartoonCloud,
  drawComicText,
  drawOwlMascot,
  drawStar,
  INK,
  type OwlMood,
  roundedRectPath,
  spawnBurstParticles,
  stepAndDrawParticles,
} from './cartoon-art';
import { GameReviewStrip } from './GameReviewStrip';
import type { ArcadeGameProps } from './WordleVocabGame';

const ROUND_SECONDS = 60;
const PAIR_SLOTS = 5;
const STAGE_W = 920;
const STAGE_H = 510;

const BALLOON_PALETTE = [
  { fill: '#FB923C', shade: '#C2410C' },
  { fill: '#38BDF8', shade: '#0369A1' },
  { fill: '#A855F7', shade: '#6B21A8' },
  { fill: '#F43F5E', shade: '#BE123C' },
  { fill: '#10B981', shade: '#047857' },
];

interface BalloonSlot {
  slotId: string;
  word: WordItem;
  paletteIdx: number;
  phaseOffset: number;
  popAnim: number;
  isGolden?: boolean;
}

interface EnergyLink {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawTruncatedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number
): void {
  let clean = text;
  if (ctx.measureText(clean).width > maxW) {
    while (clean.length > 4 && ctx.measureText(`${clean}…`).width > maxW) {
      clean = clean.slice(0, -1);
    }
    clean = `${clean}…`;
  }
  ctx.fillText(clean, cx, cy);
}

export function MatchRushGame({
  words,
  onWordResult,
  onGameComplete,
  onSaveWord,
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
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [practicedWords, setPracticedWords] = useState<WordItem[]>([]);
  const [mobileBoard, setMobileBoard] = useState<{
    leftSlots: BalloonSlot[];
    rightSlots: BalloonSlot[];
    selectedLeft: string | null;
    selectedRight: string | null;
    wrongLeft: string | null;
    wrongRight: string | null;
  }>({
    leftSlots: [],
    rightSlots: [],
    selectedLeft: null,
    selectedRight: null,
    wrongLeft: null,
    wrongRight: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrongClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deckQueueRef = useRef<WordItem[]>([]);
  const slotSeqRef = useRef(0);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const phaseRef = useRef<'ready' | 'playing' | 'finished'>('ready');
  const timeLeftRef = useRef(ROUND_SECONDS);

  useEffect(() => {
    return () => {
      if (wrongClearTimerRef.current) clearTimeout(wrongClearTimerRef.current);
    };
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  // High-frequency 60fps interactive 2D Canvas state
  const arenaRef = useRef<{
    leftSlots: BalloonSlot[];
    rightSlots: BalloonSlot[];
    selectedLeft: string | null;
    selectedRight: string | null;
    wrongLeft: string | null;
    wrongRight: string | null;
    wrongTimer: number;
    links: EnergyLink[];
    particles: CartoonParticle[];
    popups: CartoonPopupText[];
    owlMood: OwlMood;
    owlMoodTimer: number;
    shake: number;
  }>({
    leftSlots: [],
    rightSlots: [],
    selectedLeft: null,
    selectedRight: null,
    wrongLeft: null,
    wrongRight: null,
    wrongTimer: 0,
    links: [],
    particles: [],
    popups: [],
    owlMood: 'idle',
    owlMoodTimer: 0,
    shake: 0,
  });

  const drawNextWord = useCallback(
    (excludeIds: Set<string>, excludeMeanings: Set<string>): WordItem => {
      if (deckQueueRef.current.length === 0) {
        deckQueueRef.current = shuffleArr(pool);
      }
      const isAllowed = (w: WordItem) =>
        !excludeIds.has(w.id) && !excludeMeanings.has(w.meaning.trim().toLowerCase());
      const idx = deckQueueRef.current.findIndex(isAllowed);
      if (idx !== -1) {
        const [picked] = deckQueueRef.current.splice(idx, 1);
        return picked;
      }
      const fallback = pool.find(isAllowed) || pool.find((w) => !excludeIds.has(w.id));
      return fallback || pool[0];
    },
    [pool]
  );

  const getSlotRect = (side: 'left' | 'right', idx: number, t: number) => {
    const colW = 310;
    const rowH = 74;
    const baseY = 58 + idx * 88;
    const bob = Math.sin(t * 2.6 + idx * 1.1 + (side === 'right' ? 2.2 : 0)) * 4.5;
    const x = side === 'left' ? 38 : STAGE_W - colW - 38;
    return { x, y: baseY + bob, w: colW, h: rowH, cx: x + colW / 2, cy: baseY + bob + rowH / 2 };
  };

  const syncMobileBoard = useCallback(() => {
    const ar = arenaRef.current;
    setMobileBoard({
      leftSlots: [...ar.leftSlots],
      rightSlots: [...ar.rightSlots],
      selectedLeft: ar.selectedLeft,
      selectedRight: ar.selectedRight,
      wrongLeft: ar.wrongLeft,
      wrongRight: ar.wrongRight,
    });
  }, []);

  const startGame = useCallback(() => {
    deckQueueRef.current = shuffleArr(pool);
    const initial: BalloonSlot[] = [];
    const used = new Set<string>();
    const usedMeanings = new Set<string>();
    for (let i = 0; i < PAIR_SLOTS; i++) {
      const w = drawNextWord(used, usedMeanings);
      used.add(w.id);
      usedMeanings.add(w.meaning.trim().toLowerCase());
      slotSeqRef.current += 1;
      initial.push({
        slotId: `pair_${slotSeqRef.current}`,
        word: w,
        paletteIdx: i % BALLOON_PALETTE.length,
        phaseOffset: i * 1.1,
        popAnim: 1,
      });
    }
    const ar = arenaRef.current;
    ar.leftSlots = initial;
    ar.rightSlots = shuffleArr(initial).map((s, idx) => ({ ...s, paletteIdx: idx % BALLOON_PALETTE.length }));
    ar.selectedLeft = null;
    ar.selectedRight = null;
    ar.wrongLeft = null;
    ar.wrongRight = null;
    ar.links = [];
    ar.particles = [];
    ar.popups = [];
    ar.owlMood = 'happy';
    ar.owlMoodTimer = 1.0;

    timeLeftRef.current = ROUND_SECONDS;
    setTimeLeft(ROUND_SECONDS);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMatchedCount(0);
    setMissedWords([]);
    setPracticedWords([]);
    scoreRef.current = 0;
    comboRef.current = 0;
    bestComboRef.current = 0;
    syncMobileBoard();
    setPhase('playing');
    playArcadeSfx('victory');
  }, [pool, drawNextWord, syncMobileBoard]);

  // Countdown timer (auto-pauses when browser tab is hidden via visibilitychange!)
  useEffect(() => {
    if (phase !== 'playing') return;
    let isTabHidden = typeof document !== 'undefined' && document.hidden;
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    const timer = setInterval(() => {
      if (isTabHidden || (typeof document !== 'undefined' && document.hidden)) return;
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        setPhase('finished');
        onGameComplete(scoreRef.current, bestComboRef.current);
        if (scoreRef.current >= 250) {
          playArcadeSfx('victory');
          try {
            confetti({ particleCount: 75, spread: 72, origin: { y: 0.65 } });
          } catch {
            // ignore
          }
        }
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [phase, onGameComplete]);

  const tryEvaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      const ar = arenaRef.current;
      const lIdx = ar.leftSlots.findIndex((s) => s.slotId === leftId);
      const rIdx = ar.rightSlots.findIndex((s) => s.slotId === rightId);
      if (lIdx === -1 || rIdx === -1) return;

      const leftItem = ar.leftSlots[lIdx];
      const rightItem = ar.rightSlots[rIdx];
      const nowT = performance.now() / 1000;
      const lRect = getSlotRect('left', lIdx, nowT);
      const rRect = getSlotRect('right', rIdx, nowT);

      const isMatch =
        leftItem.word.id === rightItem.word.id ||
        leftItem.word.meaning.trim().toLowerCase() === rightItem.word.meaning.trim().toLowerCase();

      if (isMatch) {
        const nextCombo = comboRef.current + 1;
        const mult = nextCombo >= 10 ? 5 : nextCombo >= 5 ? 3 : nextCombo >= 3 ? 2 : 1;
        const isGolden = Boolean(leftItem.isGolden || rightItem.isGolden);
        const gained = 20 * mult * (isGolden ? 2 : 1);
        const nextScore = scoreRef.current + gained;
        const nextBest = Math.max(bestComboRef.current, nextCombo);

        comboRef.current = nextCombo;
        scoreRef.current = nextScore;
        bestComboRef.current = nextBest;
        setCombo(nextCombo);
        setScore(nextScore);
        setBestCombo(nextBest);
        setMatchedCount((c) => c + 1);
        setPracticedWords((prev) => [leftItem.word, ...prev].slice(0, 12));

        // Shoot glowing rainbow energy arc across the sky!
        ar.links.push({
          x1: lRect.x + lRect.w,
          y1: lRect.cy,
          x2: rRect.x,
          y2: rRect.cy,
          color: isGolden || mult >= 3 ? '#FACC15' : '#38BDF8',
          life: 0.42,
        });
        spawnBurstParticles(ar.particles, lRect.cx, lRect.cy, isGolden ? 22 : 14, ['#FACC15', '#FB923C', '#38BDF8', '#22C55E'], 'star', 210);
        spawnBurstParticles(ar.particles, rRect.cx, rRect.cy, isGolden ? 22 : 14, ['#FACC15', '#22C55E', '#A855F7', '#F43F5E'], 'star', 210);
        ar.popups.push({
          x: STAGE_W / 2,
          y: (lRect.cy + rRect.cy) / 2 - 10,
          vy: -65,
          text: isGolden ? `VÀNG x2! +${gained}` : `+${gained}${mult >= 2 ? ` x${mult}!` : ''}`,
          color: isGolden || mult >= 3 ? '#FDE047' : '#4ADE80',
          life: 0.95,
          maxLife: 0.95,
          scale: isGolden || mult >= 3 ? 1.25 : 1.0,
        });

        ar.owlMood = isGolden || nextCombo >= 5 ? 'cheering' : 'happy';
        ar.owlMoodTimer = 1.0;
        ar.selectedLeft = null;
        ar.selectedRight = null;

        playArcadeSfx(isGolden || mult >= 3 ? 'crit' : 'coin', nextCombo);
        duckArcadeBgmTemporarily(1100);
        speakEnglish(leftItem.word.word);
        onWordResult(leftItem.word, true);

        if (isGolden || nextCombo % 5 === 0) {
          const bonusSec = isGolden ? 3 : 2;
          const boosted = Math.min(ROUND_SECONDS, timeLeftRef.current + bonusSec);
          timeLeftRef.current = boosted;
          setTimeLeft(boosted);
          ar.popups.push({
            x: STAGE_W / 2,
            y: 120,
            vy: -40,
            text: isGolden ? `BÓNG VÀNG +${bonusSec} GIÂY!` : 'FEVER +2 GIÂY!',
            color: '#FACC15',
            life: 1.2,
            maxLife: 1.2,
            scale: 1.15,
          });
        }

        // Replace both balloons with fresh non-duplicate word & pop-in bounce
        const remainingLeft = ar.leftSlots.filter((s) => s.slotId !== leftId);
        const activeIds = new Set(remainingLeft.map((s) => s.word.id));
        const activeMeanings = new Set(remainingLeft.map((s) => s.word.meaning.trim().toLowerCase()));
        const freshWord = drawNextWord(activeIds, activeMeanings);
        slotSeqRef.current += 1;
        const spawnGolden = slotSeqRef.current % 5 === 0;
        const freshSlot: BalloonSlot = {
          slotId: `pair_${slotSeqRef.current}`,
          word: freshWord,
          paletteIdx: (slotSeqRef.current) % BALLOON_PALETTE.length,
          phaseOffset: slotSeqRef.current * 0.9,
          popAnim: 0,
          isGolden: spawnGolden,
        };
        ar.leftSlots[lIdx] = freshSlot;
        ar.rightSlots[rIdx] = { ...freshSlot };
        // Gently swap 2 positions on right so positions stay lively
        const swapWith = (rIdx + 2) % ar.rightSlots.length;
        [ar.rightSlots[rIdx], ar.rightSlots[swapWith]] = [ar.rightSlots[swapWith], ar.rightSlots[rIdx]];
        syncMobileBoard();
      } else {
        comboRef.current = 0;
        setCombo(0);
        setMissedWords((prev) => [leftItem.word, ...prev].slice(0, 12));
        ar.wrongLeft = leftId;
        ar.wrongRight = rightId;
        ar.wrongTimer = 0.36;
        ar.selectedLeft = null;
        ar.selectedRight = null;
        ar.owlMood = 'shocked';
        ar.owlMoodTimer = 0.7;
        ar.shake = 0.25;
        playArcadeSfx('bonk');
        vibrateLight(25);
        onWordResult(leftItem.word, false);
        syncMobileBoard();
        if (wrongClearTimerRef.current) clearTimeout(wrongClearTimerRef.current);
        wrongClearTimerRef.current = setTimeout(() => {
          wrongClearTimerRef.current = null;
          arenaRef.current.wrongLeft = null;
          arenaRef.current.wrongRight = null;
          syncMobileBoard();
        }, 360);
      }
    },
    [drawNextWord, onWordResult, syncMobileBoard]
  );

  const selectLeftIndex = useCallback(
    (idx: number) => {
      const ar = arenaRef.current;
      if (phaseRef.current !== 'playing' || !ar.leftSlots[idx]) return;
      const id = ar.leftSlots[idx].slotId;
      playArcadeSfx('pop');
      if (ar.selectedRight) {
        tryEvaluatePair(id, ar.selectedRight);
      } else {
        ar.selectedLeft = ar.selectedLeft === id ? null : id;
        syncMobileBoard();
      }
    },
    [tryEvaluatePair, syncMobileBoard]
  );

  const selectRightIndex = useCallback(
    (idx: number) => {
      const ar = arenaRef.current;
      if (phaseRef.current !== 'playing' || !ar.rightSlots[idx]) return;
      const id = ar.rightSlots[idx].slotId;
      playArcadeSfx('pop');
      if (ar.selectedLeft) {
        tryEvaluatePair(ar.selectedLeft, id);
      } else {
        ar.selectedRight = ar.selectedRight === id ? null : id;
        syncMobileBoard();
      }
    },
    [tryEvaluatePair, syncMobileBoard]
  );

  // Keyboard 1-5 & Q/W/E/R/T shortcuts
  useEffect(() => {
    if (phase !== 'playing') return;
    const rightKeys = ['q', 'w', 'e', 'r', 't'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const num = Number(e.key);
      if (num >= 1 && num <= PAIR_SLOTS) {
        e.preventDefault();
        selectLeftIndex(num - 1);
        return;
      }
      const rIdx = rightKeys.indexOf(e.key.toLowerCase());
      if (rIdx !== -1) {
        e.preventDefault();
        selectRightIndex(rIdx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, selectLeftIndex, selectRightIndex]);

  // Pointer click hit-testing on the 2D cartoon canvas (with slight padding for bobbing balloons)
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mx = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const my = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    const t = performance.now() / 1000;
    const pad = 6;

    for (let i = 0; i < PAIR_SLOTS; i++) {
      const lr = getSlotRect('left', i, t);
      if (mx >= lr.x - pad && mx <= lr.x + lr.w + pad && my >= lr.y - pad && my <= lr.y + lr.h + pad) {
        selectLeftIndex(i);
        return;
      }
      const rr = getSlotRect('right', i, t);
      if (mx >= rr.x - pad && mx <= rr.x + rr.w + pad && my >= rr.y - pad && my <= rr.y + rr.h + pad) {
        selectRightIndex(i);
        return;
      }
    }
  };

  // Main 60fps 2D Cartoon Sky-Balloon Render Loop (auto-pauses rAF when tab is hidden)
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

      const ar = arenaRef.current;
      if (ar.wrongTimer > 0) {
        ar.wrongTimer = Math.max(0, ar.wrongTimer - dt);
        if (ar.wrongTimer === 0) {
          ar.wrongLeft = null;
          ar.wrongRight = null;
        }
      }
      if (ar.owlMoodTimer > 0) {
        ar.owlMoodTimer = Math.max(0, ar.owlMoodTimer - dt);
        if (ar.owlMoodTimer === 0) ar.owlMood = comboRef.current >= 5 ? 'cheering' : 'idle';
      }
      ar.shake = Math.max(0, ar.shake - dt);

      const isFever = comboRef.current >= 5;

      ctx.save();
      if (ar.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
      }

      // Dynamic Sky Backdrop (Sunny Blue -> Golden Fever Sunset at Combo >= 5!)
      const sky = ctx.createLinearGradient(0, 0, 0, STAGE_H);
      if (isFever) {
        sky.addColorStop(0, '#7C2D12');
        sky.addColorStop(0.5, '#EA580C');
        sky.addColorStop(1, '#FDE047');
      } else {
        sky.addColorStop(0, '#0284C7');
        sky.addColorStop(0.6, '#7DD3FC');
        sky.addColorStop(1, '#FEF9C3');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Drifting cartoon clouds
      drawCartoonCloud(ctx, ((t * 18 + 80) % (STAGE_W + 180)) - 90, 74, 1.05, 0.72);
      drawCartoonCloud(ctx, ((t * 12 + 520) % (STAGE_W + 200)) - 100, 190, 0.9, 0.6);
      drawCartoonCloud(ctx, ((t * 22 + 300) % (STAGE_W + 200)) - 100, 390, 1.15, 0.68);

      // Center Cloud Platform + Cheering Owl Mascot!
      const centerX = STAGE_W / 2;
      const centerY = STAGE_H * 0.55 + Math.sin(t * 2.5) * 6;
      drawCartoonCloud(ctx, centerX, centerY + 38, 1.4, 0.96);
      drawOwlMascot(ctx, centerX, centerY - 6, 0.92, ar.owlMood, t, 'grad');
      if (isFever) {
        drawComicText(ctx, 'FEVER MODE!', centerX, centerY - 76, 18, '#FEF08A', INK);
      }

      // Column headers
      drawComicText(ctx, 'TIẾNG ANH (1–5)', 193, 28, 15, '#FFFFFF', INK);
      drawComicText(ctx, 'NGHĨA VIỆT (Q–T)', STAGE_W - 193, 28, 15, '#FFFFFF', INK);

      // Rainbow Energy Link Beams
      for (let i = ar.links.length - 1; i >= 0; i--) {
        const l = ar.links[i];
        l.life -= dt;
        if (l.life <= 0) {
          ar.links.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, l.life * 3);
        ctx.lineCap = 'round';
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.quadraticCurveTo(STAGE_W / 2, (l.y1 + l.y2) / 2 - 42, l.x2, l.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      // Draw Left Cartoon Balloons (English Words)
      const rightKeys = ['Q', 'W', 'E', 'R', 'T'];
      for (let i = 0; i < ar.leftSlots.length; i++) {
        const s = ar.leftSlots[i];
        s.popAnim = Math.min(1, s.popAnim + dt * 5);
        const r = getSlotRect('left', i, t);
        const pal = BALLOON_PALETTE[s.paletteIdx % BALLOON_PALETTE.length];
        const isSel = ar.selectedLeft === s.slotId;
        const isWrong = ar.wrongLeft === s.slotId;
        const sc = 0.65 + 0.35 * s.popAnim + (isSel ? 0.04 : 0);

        ctx.save();
        ctx.translate(r.cx, r.cy);
        ctx.scale(sc, sc);
        const hw = r.w / 2;
        const hh = r.h / 2;

        // Balloon string tail
        ctx.strokeStyle = 'rgba(43,29,20,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, hh);
        ctx.quadraticCurveTo(Math.sin(t * 4 + i) * 6, hh + 12, 0, hh + 19);
        ctx.stroke();

        // 3D Bottom Extrusion Shadow
        ctx.fillStyle = isWrong ? '#991B1B' : isSel || s.isGolden ? '#B45309' : pal.shade;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundedRectPath(ctx, -hw, -hh + 5, r.w, r.h, 24);
        ctx.fill();
        ctx.stroke();

        // Glossy Main Balloon Pill (shimmering gold for Bonus 2x Balloons!)
        ctx.fillStyle = isWrong ? '#EF4444' : isSel ? '#FACC15' : s.isGolden ? '#F59E0B' : pal.fill;
        roundedRectPath(ctx, -hw, -hh, r.w, r.h, 24);
        ctx.fill();
        ctx.stroke();
        if (s.isGolden && !isWrong) {
          ctx.fillStyle = '#FEF08A';
          drawStar(ctx, hw - 22, -hh + 15, 5, 8 + Math.sin(t * 7) * 1.5, 4);
          ctx.fill();
        }

        // Top glossy cartoon highlight
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        roundedRectPath(ctx, -hw + 14, -hh + 6, r.w - 28, 12, 6);
        ctx.fill();

        // Shortcut circle badge
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(-hw + 26, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '900 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), -hw + 26, 1);

        // Word & Phonetic
        ctx.fillStyle = isSel ? INK : '#FFFFFF';
        ctx.font = '900 20px Inter, sans-serif';
        drawTruncatedCenteredText(ctx, s.word.word, 12, s.word.phonetic ? -7 : 1, r.w - 72);
        if (s.word.phonetic) {
          ctx.fillStyle = isSel ? 'rgba(43,29,20,0.75)' : 'rgba(255,255,255,0.88)';
          ctx.font = '600 12px monospace';
          drawTruncatedCenteredText(ctx, s.word.phonetic, 12, 15, r.w - 72);
        }
        ctx.restore();
      }

      // Draw Right Fluffy Cartoon Cloud Bubbles (Vietnamese Meanings)
      for (let i = 0; i < ar.rightSlots.length; i++) {
        const s = ar.rightSlots[i];
        s.popAnim = Math.min(1, s.popAnim + dt * 5);
        const r = getSlotRect('right', i, t);
        const isSel = ar.selectedRight === s.slotId;
        const isWrong = ar.wrongRight === s.slotId;
        const sc = 0.65 + 0.35 * s.popAnim + (isSel ? 0.04 : 0);

        ctx.save();
        ctx.translate(r.cx, r.cy);
        ctx.scale(sc, sc);
        const hw = r.w / 2;
        const hh = r.h / 2;

        // 3D Bottom Shadow
        ctx.fillStyle = isWrong ? '#991B1B' : isSel ? '#B45309' : '#CBD5E1';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundedRectPath(ctx, -hw, -hh + 5, r.w, r.h, 24);
        ctx.fill();
        ctx.stroke();

        // Main Crisp Cartoon Cloud Card
        ctx.fillStyle = isWrong ? '#FEE2E2' : isSel ? '#FEF08A' : '#FFFDF9';
        roundedRectPath(ctx, -hw, -hh, r.w, r.h, 24);
        ctx.fill();
        ctx.stroke();

        // Shortcut circle
        ctx.fillStyle = isSel ? '#F59E0B' : '#E0F2FE';
        ctx.beginPath();
        ctx.arc(-hw + 26, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isSel ? '#FFFFFF' : '#0369A1';
        ctx.font = '900 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rightKeys[i], -hw + 26, 1);

        // Meaning text
        ctx.fillStyle = INK;
        ctx.font = '800 18px Inter, sans-serif';
        drawTruncatedCenteredText(ctx, s.word.meaning, 14, 1, r.w - 68);
        ctx.restore();
      }

      // Fever twinkling stars
      if (isFever) {
        ctx.fillStyle = '#FEF08A';
        for (let i = 0; i < 6; i++) {
          drawStar(ctx, 410 + Math.sin(t * 2 + i) * 65, 95 + i * 70, 5, 6, 3);
          ctx.fill();
        }
      }

      // Particles & Floating Popups
      stepAndDrawParticles(ctx, ar.particles, ar.popups, dt);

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

  const multiplier = combo >= 10 ? 5 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
  const isLowTime = phase === 'playing' && timeLeft <= 10;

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
              <Zap className="w-4 h-4" style={{ color: '#F59E0B' }} />
              Bong Bóng Nối Cặp 60s
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{
              backgroundColor: isLowTime ? '#FEE2E2' : 'var(--card)',
              borderColor: isLowTime ? '#DC2626' : 'var(--border)',
              color: isLowTime ? '#DC2626' : 'var(--text)',
            }}
          >
            <Clock className="w-3.5 h-3.5" />
            {timeLeft}s
          </div>
          <div
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold tabular-nums"
            style={{
              backgroundColor: multiplier >= 3 ? '#FEF3C7' : 'var(--card)',
              borderColor: multiplier >= 3 ? '#D97706' : 'var(--border)',
              color: multiplier >= 3 ? '#92400E' : 'var(--text)',
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            x{multiplier} ({combo})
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

      {/* Timer bar */}
      <div className="h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(0, Math.min(100, (timeLeft / ROUND_SECONDS) * 100))}%`,
            backgroundColor: isLowTime ? '#EF4444' : multiplier >= 3 ? '#F59E0B' : '#22C55E',
          }}
        />
      </div>

      {/* Ready Screen */}
      {phase === 'ready' && (
        <div
          className="rounded-2xl border-[3px] p-8 text-center space-y-4"
          style={{
            background: 'linear-gradient(180deg, #0284C7 0%, #38BDF8 65%, #FEF3C7 100%)',
            borderColor: INK,
          }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold" style={{ backgroundColor: '#FEF08A', color: '#92400E', border: `2px solid ${INK}` }}>
            <Zap className="w-4 h-4" />
            60 GIÂY · BẮN TIA CẦU VỒNG NỐI BONG BÓNG
          </div>
          <h3 className="text-2xl font-black text-white drop-shadow-[0_2px_0_#2B1D14]">
            Nối cặp Bong Bóng Anh – Việt siêu tốc!
          </h3>
          <p className="text-xs sm:text-sm font-semibold max-w-md mx-auto text-slate-900 bg-white/85 rounded-xl px-4 py-2.5 border-2 border-[#2B1D14]">
            Bấm trực tiếp vào bong bóng trên màn hình hoạt hình (hoặc phím tắt <strong>1–5</strong> & <strong>Q–T</strong>). Đạt Combo x5 kích hoạt <strong>Fever Mode</strong> + thưởng <strong>+2 giây</strong>!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-black cursor-pointer active:translate-y-0.5 transition-transform"
            style={{ backgroundColor: '#F59E0B', color: '#FFFFFF', border: `3px solid ${INK}`, boxShadow: `0 5px 0 ${INK}` }}
          >
            <Play className="w-4 h-4 fill-current" />
            Bắt đầu 60s ({pool.length} từ)
          </button>
        </div>
      )}

      {/* Full 60fps Interactive 2D Cartoon Canvas Arena (Desktop/Tablet) + Crisp Readable Touch Grid (Mobile <640px) */}
      {phase === 'playing' && (
        <>
          <div
            className="hidden sm:block rounded-2xl overflow-hidden border-[3px] shadow-lg select-none"
            style={{ borderColor: INK }}
          >
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="w-full aspect-[920/510] block cursor-pointer touch-manipulation"
            />
          </div>

          <div
            className="sm:hidden rounded-2xl border-[3px] p-3 space-y-2.5 shadow-lg select-none"
            style={{
              borderColor: INK,
              background:
                combo >= 5
                  ? 'linear-gradient(180deg, #9A3412 0%, #EA580C 55%, #FDE047 100%)'
                  : 'linear-gradient(180deg, #0284C7 0%, #38BDF8 60%, #FEF9C3 100%)',
            }}
          >
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="text-xs font-black uppercase tracking-wide text-white drop-shadow-[0_1px_0_#2B1D14]">
                Tiếng Anh
              </div>
              <div className="text-xs font-black uppercase tracking-wide text-white drop-shadow-[0_1px_0_#2B1D14]">
                Nghĩa Việt
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2 min-w-0">
                {mobileBoard.leftSlots.map((slot, idx) => {
                  const pal = BALLOON_PALETTE[slot.paletteIdx % BALLOON_PALETTE.length];
                  const isSel = mobileBoard.selectedLeft === slot.slotId;
                  const isWrong = mobileBoard.wrongLeft === slot.slotId;
                  return (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => selectLeftIndex(idx)}
                      className="w-full min-h-[54px] px-2.5 py-2 rounded-2xl border-2 text-left transition-transform active:scale-95 cursor-pointer flex flex-col justify-center"
                      style={{
                        backgroundColor: isWrong
                          ? '#EF4444'
                          : isSel
                            ? '#FACC15'
                            : slot.isGolden
                              ? '#F59E0B'
                              : pal.fill,
                        borderColor: INK,
                        boxShadow: `0 3px 0 ${isWrong ? '#991B1B' : isSel || slot.isGolden ? '#B45309' : pal.shade}`,
                        color: isSel ? INK : '#FFFFFF',
                      }}
                    >
                      <span className="text-sm font-black leading-tight break-words">
                        {slot.word.word}
                      </span>
                      {slot.word.phonetic && (
                        <span className="text-xs font-mono opacity-85 truncate mt-0.5">
                          {slot.word.phonetic}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2 min-w-0">
                {mobileBoard.rightSlots.map((slot, idx) => {
                  const isSel = mobileBoard.selectedRight === slot.slotId;
                  const isWrong = mobileBoard.wrongRight === slot.slotId;
                  return (
                    <button
                      key={`${slot.slotId}_r`}
                      type="button"
                      onClick={() => selectRightIndex(idx)}
                      className="w-full min-h-[54px] px-2.5 py-2 rounded-2xl border-2 text-left transition-transform active:scale-95 cursor-pointer flex items-center"
                      style={{
                        backgroundColor: isWrong ? '#FEE2E2' : isSel ? '#FEF08A' : '#FFFDF9',
                        borderColor: INK,
                        boxShadow: `0 3px 0 ${isWrong ? '#991B1B' : isSel ? '#B45309' : '#CBD5E1'}`,
                        color: INK,
                      }}
                    >
                      <span className="text-[13px] font-extrabold leading-snug break-words line-clamp-2">
                        {slot.word.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Summary */}
      {phase === 'finished' && (
        <div
          className="rounded-2xl border-2 p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-11 h-11 mx-auto" style={{ color: '#F59E0B' }} />
          <h3 className="text-xl font-black">Hết giờ! Tổng kết Bong Bóng Nối Cặp 60s</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#D97706' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums">{matchedCount}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Cặp đã nổ</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#EA580C' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Combo tối đa</div>
            </div>
          </div>
          <GameReviewStrip
            stars={computeGameStars('match_rush', score)}
            xpEarned={computeSessionXp(score, bestCombo)}
            missedWords={missedWords}
            practicedWords={practicedWords}
            onSaveWord={onSaveWord}
          />
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
              style={{ backgroundColor: '#F59E0B', color: '#FFFFFF', border: `2px solid ${INK}`, boxShadow: `0 4px 0 ${INK}` }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Chơi lại 60s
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
