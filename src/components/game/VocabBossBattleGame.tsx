'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import {
  computeGameStars,
  computeSessionXp,
  CURATED_ARCADE_WORDS,
  pickDistractorWords,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import {
  type CartoonParticle,
  type CartoonPopupText,
  drawCartoonBoss,
  drawCartoonCloud,
  drawCartoonHeroKnight,
  drawComicText,
  drawStar,
  INK,
  roundedRectPath,
  spawnBurstParticles,
  stepAndDrawParticles,
} from './cartoon-art';
import { GameReviewStrip } from './GameReviewStrip';
import type { ArcadeGameProps } from './WordleVocabGame';

interface BossSpec {
  tier: number;
  name: string;
  title: string;
  maxHp: number;
  attackDmg: number;
  turnSeconds: number;
  accent: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
}

const FINAL_BOSS_NAME = SHOW_IELTS_TRACK ? 'Bạch Tuộc IELTS 9.0' : 'Bạch Tuộc TOEIC 990';

const BOSS_ROSTER: BossSpec[] = [
  { tier: 1, name: 'Vua Slime Xanh', title: 'Tầng 1 · Thảo Nguyên', maxHp: 100, attackDmg: 18, turnSeconds: 10, accent: '#22C55E', skyTop: '#38BDF8', skyBottom: '#DCFCE7', groundColor: '#4ADE80' },
  { tier: 2, name: 'Rồng Lửa Nhí', title: 'Tầng 2 · Rừng Hoàng Hôn', maxHp: 130, attackDmg: 22, turnSeconds: 9, accent: '#F97316', skyTop: '#7C2D12', skyBottom: '#FB923C', groundColor: '#92400E' },
  { tier: 3, name: 'Phù Thủy Đêm', title: 'Tầng 3 · Lâu Đài Trăng', maxHp: 160, attackDmg: 25, turnSeconds: 8, accent: '#8B5CF6', skyTop: '#1E1B4B', skyBottom: '#4338CA', groundColor: '#312E81' },
  { tier: 4, name: 'Golem Cổ Ngữ', title: 'Tầng 4 · Hang Pha Lê', maxHp: 190, attackDmg: 28, turnSeconds: 7, accent: '#06B6D4', skyTop: '#0F172A', skyBottom: '#164E63', groundColor: '#334155' },
  { tier: 5, name: FINAL_BOSS_NAME, title: 'Tầng 5 · Đỉnh Tinh Tú', maxHp: 230, attackDmg: 30, turnSeconds: 7, accent: '#EC4899', skyTop: '#2E1065', skyBottom: '#831843', groundColor: '#4C1D95' },
];

const HERO_MAX_HP = 100;
const STAGE_W = 880;
const STAGE_H = 275;

interface TurnQuestion {
  target: WordItem;
  mode: 'en_to_vi' | 'vi_to_en';
  options: WordItem[];
}

interface SlashProjectile {
  x: number;
  y: number;
  targetX: number;
  color: string;
  isUltimate: boolean;
  progress: number;
}

export function VocabBossBattleGame({
  words,
  onWordResult,
  onGameComplete,
  onSaveWord,
  onBackToHub,
}: ArcadeGameProps) {
  const pool = useMemo(() => {
    const valid = words.filter((w) => w.word.trim().length >= 2 && w.meaning.trim().length >= 2);
    return valid.length >= 4 ? valid : CURATED_ARCADE_WORDS;
  }, [words]);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'victory' | 'defeat'>('ready');
  const [bossIdx, setBossIdx] = useState(0);
  const [bossHp, setBossHp] = useState(BOSS_ROSTER[0].maxHp);
  const [heroHp, setHeroHp] = useState(HERO_MAX_HP);
  const [rage, setRage] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [turnTimer, setTurnTimer] = useState(BOSS_ROSTER[0].turnSeconds);
  const [battleLog, setBattleLog] = useState('Chọn đúng đáp án trước khi hết giờ để Hiệp Sĩ tung đòn chém Boss!');
  const [lockedOptionId, setLockedOptionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<TurnQuestion | null>(null);
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [practicedWords, setPracticedWords] = useState<WordItem[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scoreRef = useRef(0);
  const bestComboRef = useRef(0);
  const lastWordIdRef = useRef<string | null>(null);
  const turnTimerRef = useRef(BOSS_ROSTER[0].turnSeconds);
  const actionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    };
  }, []);

  // 60fps 2D RPG Battle Canvas Animation State
  const battleRef = useRef<{
    bossIdx: number;
    bossHp: number;
    bossMaxHp: number;
    heroHp: number;
    rage: number;
    turnTimer: number;
    heroState: 'idle' | 'attack' | 'ultimate' | 'hurt' | 'victory';
    heroStateTime: number;
    bossState: 'idle' | 'hurt' | 'attack' | 'defeated';
    bossStateTime: number;
    projectiles: SlashProjectile[];
    particles: CartoonParticle[];
    popups: CartoonPopupText[];
    shake: number;
    ultimateFlash: number;
  }>({
    bossIdx: 0,
    bossHp: BOSS_ROSTER[0].maxHp,
    bossMaxHp: BOSS_ROSTER[0].maxHp,
    heroHp: HERO_MAX_HP,
    rage: 0,
    turnTimer: BOSS_ROSTER[0].turnSeconds,
    heroState: 'idle',
    heroStateTime: 0,
    bossState: 'idle',
    bossStateTime: 0,
    projectiles: [],
    particles: [],
    popups: [],
    shake: 0,
    ultimateFlash: 0,
  });

  useEffect(() => {
    const b = battleRef.current;
    b.bossIdx = bossIdx;
    b.bossHp = bossHp;
    b.bossMaxHp = BOSS_ROSTER[bossIdx]?.maxHp || 100;
    b.heroHp = heroHp;
    b.rage = rage;
    b.turnTimer = turnTimer;
  }, [bossIdx, bossHp, heroHp, rage, turnTimer]);

  // 60fps 2D Animated Side-Scrolling RPG Battlefield Loop (pauses rAF on tab hide)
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

      const b = battleRef.current;
      const spec = BOSS_ROSTER[b.bossIdx] || BOSS_ROSTER[0];
      b.heroStateTime += dt;
      b.bossStateTime += dt;
      b.shake = Math.max(0, b.shake - dt);
      b.ultimateFlash = Math.max(0, b.ultimateFlash - dt * 2.2);

      if (b.heroState !== 'idle' && b.heroState !== 'victory' && b.heroStateTime > 0.55) {
        b.heroState = 'idle';
        b.heroStateTime = 0;
      }
      if (b.bossState !== 'idle' && b.bossState !== 'defeated' && b.bossStateTime > 0.55) {
        b.bossState = 'idle';
        b.bossStateTime = 0;
      }

      ctx.save();
      if (b.shake > 0) {
        const mag = b.shake * 26;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Scenic World Sky per Boss Floor
      const sky = ctx.createLinearGradient(0, 0, 0, STAGE_H);
      sky.addColorStop(0, spec.skyTop);
      sky.addColorStop(0.75, spec.skyBottom);
      sky.addColorStop(1, spec.groundColor);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Moon / Sun & Stars or Clouds
      if (spec.tier >= 3) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(STAGE_W * 0.5, 58, 26, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 12; i++) {
          ctx.globalAlpha = 0.4 + 0.5 * Math.sin(t * 2.5 + i);
          drawStar(ctx, 60 + i * 72, 28 + (i % 3) * 26, 4, 4, 1.8);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        drawCartoonCloud(ctx, ((t * 14 + 120) % (STAGE_W + 180)) - 90, 52, 0.9, 0.85);
        drawCartoonCloud(ctx, ((t * 9 + 520) % (STAGE_W + 180)) - 90, 74, 0.72, 0.78);
      }

      // Rolling distant cartoon hills
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.moveTo(0, STAGE_H);
      ctx.quadraticCurveTo(220, 145, 440, 200);
      ctx.quadraticCurveTo(680, 140, STAGE_W, 198);
      ctx.lineTo(STAGE_W, STAGE_H);
      ctx.closePath();
      ctx.fill();

      // Solid battleground floor with bold cartoon ink line
      ctx.fillStyle = spec.groundColor;
      ctx.fillRect(0, STAGE_H - 54, STAGE_W, 54);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, STAGE_H - 54);
      ctx.lineTo(STAGE_W, STAGE_H - 54);
      ctx.stroke();

      // Ultimate golden screen flash
      if (b.ultimateFlash > 0.01) {
        ctx.fillStyle = `rgba(254, 240, 138, ${b.ultimateFlash * 0.55})`;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      // Hero Knight (Left) & Animated Boss Monster (Right)
      const heroX = 205;
      const heroY = STAGE_H - 96;
      const bossX = STAGE_W - 210;
      const bossY = STAGE_H - 102;
      const isBossEnraged = b.bossHp > 0 && b.bossHp / Math.max(1, b.bossMaxHp) <= 0.35;

      // Fiery Enrage Aura behind low-HP Boss!
      if (isBossEnraged) {
        ctx.save();
        const auraR = 66 + Math.sin(t * 14) * 8;
        const grad = ctx.createRadialGradient(bossX, bossY, 16, bossX, bossY, auraR);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bossX, bossY, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawCartoonHeroKnight(ctx, heroX, heroY, 1.15, b.heroState, b.heroStateTime, t);
      drawCartoonBoss(ctx, bossX, bossY, 1.15, spec.tier, b.bossState, b.bossStateTime, t);
      if (isBossEnraged) {
        drawComicText(ctx, 'NỔI GIẬN!', bossX, bossY - 72, 15, '#FCA5A5', INK);
      }

      // Animated Sword Energy Waves & Fireballs
      for (let i = b.projectiles.length - 1; i >= 0; i--) {
        const pr = b.projectiles[i];
        pr.progress += dt * (pr.isUltimate ? 2.4 : 4.2);
        if (pr.progress >= 1) {
          b.projectiles.splice(i, 1);
          continue;
        }
        const px = pr.x + (pr.targetX - pr.x) * pr.progress;
        ctx.save();
        if (pr.isUltimate) {
          // Giant golden ultimate laser beam across screen!
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          roundedRectPath(ctx, heroX + 40, heroY - 26, (bossX - heroX - 60) * pr.progress, 48, 22);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          roundedRectPath(ctx, heroX + 46, heroY - 12, (bossX - heroX - 72) * pr.progress, 20, 10);
          ctx.fill();
        } else {
          ctx.translate(px, pr.y);
          ctx.fillStyle = pr.color;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          drawStar(ctx, 0, 0, 5, 20, 10);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Overhead Cartoon HUD: Hero HP Bar (Top-Left)
      const drawBar = (
        bx: number,
        by: number,
        bw: number,
        ratio: number,
        fill: string,
        label: string,
        hpText: string
      ) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundedRectPath(ctx, bx, by, bw, 46, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 13px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 12, by + 15);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(hpText, bx + bw - 12, by + 15);

        ctx.fillStyle = '#1E293B';
        roundedRectPath(ctx, bx + 12, by + 27, bw - 24, 11, 5);
        ctx.fill();
        ctx.fillStyle = fill;
        const wFill = Math.max(0, Math.min(1, ratio)) * (bw - 24);
        if (wFill > 2) {
          roundedRectPath(ctx, bx + 12, by + 27, wFill, 11, 5);
          ctx.fill();
        }
      };

      drawBar(
        22,
        16,
        285,
        b.heroHp / HERO_MAX_HP,
        b.heroHp <= 30 ? '#EF4444' : '#22C55E',
        'HIỆP SĨ WORDNEST',
        `${b.heroHp}/${HERO_MAX_HP} HP`
      );
      drawBar(
        STAGE_W - 307,
        16,
        285,
        b.bossHp / Math.max(1, b.bossMaxHp),
        spec.accent,
        `${spec.name.toUpperCase()}`,
        `${b.bossHp}/${b.bossMaxHp} HP`
      );

      // Center Turn Countdown Pill
      const timerDanger = b.turnTimer <= 3;
      ctx.fillStyle = timerDanger ? '#EF4444' : '#FEF08A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundedRectPath(ctx, STAGE_W / 2 - 58, 16, 116, 40, 20);
      ctx.fill();
      ctx.stroke();
      drawComicText(
        ctx,
        `${b.turnTimer}s`,
        STAGE_W / 2,
        37,
        20,
        timerDanger ? '#FFFFFF' : '#92400E',
        timerDanger ? INK : '#FFFFFF'
      );

      // Particles & Comic Floating Damage Numbers!
      stepAndDrawParticles(ctx, b.particles, b.popups, dt);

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

  const currentBoss = BOSS_ROSTER[bossIdx] || BOSS_ROSTER[0];

  const generateTurn = useCallback((): TurnQuestion => {
    const candidates =
      pool.length > 1 && lastWordIdRef.current
        ? pool.filter((w) => w.id !== lastWordIdRef.current)
        : pool;
    const target = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    lastWordIdRef.current = target.id;
    const distractors = pickDistractorWords(target, pool, 3);
    const options = [target, ...distractors];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    const mode = Math.random() < 0.55 ? 'en_to_vi' : 'vi_to_en';
    return { target, mode, options };
  }, [pool]);

  const startCampaign = useCallback(() => {
    if (actionTimerRef.current) {
      clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
    setBossIdx(0);
    setBossHp(BOSS_ROSTER[0].maxHp);
    setHeroHp(HERO_MAX_HP);
    setRage(0);
    setCombo(0);
    setBestCombo(0);
    setScore(0);
    setMissedWords([]);
    setPracticedWords([]);
    scoreRef.current = 0;
    bestComboRef.current = 0;
    turnTimerRef.current = BOSS_ROSTER[0].turnSeconds;
    setTurnTimer(BOSS_ROSTER[0].turnSeconds);
    setLockedOptionId(null);
    setBattleLog(`Chạm trán ${BOSS_ROSTER[0].name}! Chọn nhanh đáp án để vung kiếm!`);
    setQuestion(generateTurn());
    battleRef.current.heroState = 'idle';
    battleRef.current.bossState = 'idle';
    battleRef.current.particles = [];
    battleRef.current.popups = [];
    battleRef.current.projectiles = [];
    setPhase('playing');
    playArcadeSfx('victory');
  }, [generateTurn]);

  const triggerHeroDamage = useCallback(
    (reasonText: string) => {
      const dmg = currentBoss.attackDmg;
      const nextHeroHp = Math.max(0, heroHp - dmg);
      setHeroHp(nextHeroHp);
      setCombo(0);
      setBattleLog(reasonText);

      const b = battleRef.current;
      b.bossState = 'attack';
      b.bossStateTime = 0;
      b.heroState = 'hurt';
      b.heroStateTime = 0;
      b.shake = 0.32;
      b.projectiles.push({
        x: STAGE_W - 230,
        y: STAGE_H - 110,
        targetX: 215,
        color: '#EF4444',
        isUltimate: false,
        progress: 0,
      });
      spawnBurstParticles(b.particles, 210, STAGE_H - 105, 16, ['#EF4444', '#F97316', '#FEF08A'], 'spark', 190);
      b.popups.push({
        x: 205,
        y: STAGE_H - 165,
        vy: -55,
        text: `-${dmg} HP!`,
        color: '#EF4444',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.1,
      });

      playArcadeSfx('hit');
      vibrateLight(30);

      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
      actionTimerRef.current = setTimeout(() => {
        actionTimerRef.current = null;
        setLockedOptionId(null);
        if (nextHeroHp <= 0) {
          setPhase('defeat');
          onGameComplete(scoreRef.current, bestComboRef.current);
        } else {
          setQuestion(generateTurn());
          turnTimerRef.current = currentBoss.turnSeconds;
          setTurnTimer(currentBoss.turnSeconds);
        }
      }, 760);
    },
    [currentBoss, heroHp, generateTurn, onGameComplete]
  );

  // Turn countdown timer (auto-pauses when tab is hidden via visibilitychange!)
  useEffect(() => {
    if (phase !== 'playing' || lockedOptionId !== null) return;
    let isTabHidden = typeof document !== 'undefined' && document.hidden;
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    const t = setInterval(() => {
      if (isTabHidden || (typeof document !== 'undefined' && document.hidden)) return;
      const next = Math.max(0, turnTimerRef.current - 1);
      turnTimerRef.current = next;
      setTurnTimer(next);
      if (next <= 0) {
        clearInterval(t);
        setLockedOptionId('__timeout__');
        triggerHeroDamage(`Hết giờ! ${currentBoss.name} tung cầu lửa phản công!`);
      }
    }, 1000);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [phase, lockedOptionId, triggerHeroDamage, currentBoss.name]);

  const dealDamageToBoss = useCallback(
    (dmg: number, isCrit: boolean, isUltimate: boolean, logMsg: string) => {
      const nextBossHp = Math.max(0, bossHp - dmg);
      setBossHp(nextBossHp);
      setBattleLog(logMsg);

      const b = battleRef.current;
      b.heroState = isUltimate ? 'ultimate' : 'attack';
      b.heroStateTime = 0;
      b.bossState = nextBossHp <= 0 ? 'defeated' : 'hurt';
      b.bossStateTime = 0;
      b.shake = isUltimate ? 0.45 : isCrit ? 0.3 : 0.16;
      if (isUltimate) b.ultimateFlash = 1;

      b.projectiles.push({
        x: 235,
        y: STAGE_H - 105,
        targetX: STAGE_W - 215,
        color: isCrit ? '#FACC15' : '#38BDF8',
        isUltimate,
        progress: 0,
      });
      spawnBurstParticles(
        b.particles,
        STAGE_W - 210,
        STAGE_H - 110,
        isUltimate ? 32 : isCrit ? 22 : 14,
        ['#FACC15', '#38BDF8', '#22C55E', '#FB7185'],
        'star',
        isUltimate ? 280 : 210
      );
      b.popups.push({
        x: STAGE_W - 210,
        y: STAGE_H - 170,
        vy: -60,
        text: isUltimate ? `TUYỆT CHIÊU -${dmg}!` : `-${dmg}${isCrit ? ' CRIT!' : ''}`,
        color: isUltimate || isCrit ? '#FEF08A' : '#38BDF8',
        life: 1.05,
        maxLife: 1.05,
        scale: isUltimate ? 1.3 : isCrit ? 1.18 : 1.0,
      });

      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
      actionTimerRef.current = setTimeout(() => {
        actionTimerRef.current = null;
        setLockedOptionId(null);
        if (nextBossHp <= 0) {
          const bossBonus = (bossIdx + 1) * 120;
          const nextScore = scoreRef.current + bossBonus;
          scoreRef.current = nextScore;
          setScore(nextScore);

          if (bossIdx + 1 >= BOSS_ROSTER.length) {
            b.heroState = 'victory';
            setPhase('victory');
            playArcadeSfx('victory');
            onGameComplete(nextScore, bestComboRef.current);
            try {
              confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 }, disableForReducedMotion: true });
            } catch {
              // ignore
            }
          } else {
            const nextIdx = bossIdx + 1;
            const nextBoss = BOSS_ROSTER[nextIdx];
            setBossIdx(nextIdx);
            setBossHp(nextBoss.maxHp);
            setHeroHp((h) => Math.min(HERO_MAX_HP, h + 25));
            turnTimerRef.current = nextBoss.turnSeconds;
            setTurnTimer(nextBoss.turnSeconds);
            b.bossState = 'idle';
            b.bossStateTime = 0;
            b.popups.push({
              x: 205,
              y: STAGE_H - 170,
              vy: -45,
              text: '+25 HP!',
              color: '#4ADE80',
              life: 1.1,
              maxLife: 1.1,
              scale: 1.1,
            });
            playArcadeSfx('victory');
            setBattleLog(`Hạ gục ${currentBoss.name}! (+25 HP) Tiến vào ${nextBoss.title}: ${nextBoss.name}!`);
            setQuestion(generateTurn());
          }
        } else {
          setQuestion(generateTurn());
          turnTimerRef.current = currentBoss.turnSeconds;
          setTurnTimer(currentBoss.turnSeconds);
        }
      }, 680);
    },
    [bossHp, bossIdx, currentBoss.name, currentBoss.turnSeconds, generateTurn, onGameComplete]
  );

  const handleChooseOption = useCallback(
    (opt: WordItem) => {
      if (phase !== 'playing' || !question || lockedOptionId !== null) return;
      setLockedOptionId(opt.id);

      const isCorrect = opt.id === question.target.id;
      onWordResult(question.target, isCorrect);

      if (isCorrect) {
        const nextCombo = combo + 1;
        const nextBest = Math.max(bestCombo, nextCombo);
        const isCrit = nextCombo >= 3;
        const dmg = isCrit ? 48 : 28;
        const nextScore = score + (isCrit ? 60 : 35);
        setCombo(nextCombo);
        setBestCombo(nextBest);
        setScore(nextScore);
        setPracticedWords((prev) => [question.target, ...prev].slice(0, 12));
        scoreRef.current = nextScore;
        bestComboRef.current = nextBest;
        setRage((r) => Math.min(100, r + (isCrit ? 35 : 25)));
        playArcadeSfx(isCrit ? 'crit' : 'slash');
        duckArcadeBgmTemporarily(1100);
        speakEnglish(question.target.word);
        dealDamageToBoss(
          dmg,
          isCrit,
          false,
          isCrit
            ? `CHÍ MẠNG x${nextCombo}! Hiệp Sĩ chém ${dmg} sát thương vào ${currentBoss.name}!`
            : `Trúng đòn! Gây ${dmg} sát thương cho ${currentBoss.name}.`
        );
      } else {
        setMissedWords((prev) => [question.target, ...prev].slice(0, 12));
        triggerHeroDamage(
          `Sai rồi! “${question.target.word}” nghĩa là “${question.target.meaning}”. Boss phản công!`
        );
      }
    },
    [phase, question, lockedOptionId, onWordResult, combo, bestCombo, score, dealDamageToBoss, currentBoss.name, triggerHeroDamage]
  );

  const handleTacticalHeal = useCallback(() => {
    if (phase !== 'playing' || rage < 50 || heroHp >= HERO_MAX_HP || lockedOptionId !== null) return;
    setRage((r) => Math.max(0, r - 50));
    setHeroHp((h) => Math.min(HERO_MAX_HP, h + 35));
    setBattleLog('Hiệp Sĩ dùng 50% Nộ thi triển Ánh Sáng Hồi Máu (+35 HP)!');
    playArcadeSfx('heal');
    const b = battleRef.current;
    spawnBurstParticles(b.particles, 205, STAGE_H - 105, 18, ['#4ADE80', '#86EFAC', '#FEF08A'], 'star', 170);
    b.popups.push({
      x: 205,
      y: STAGE_H - 165,
      vy: -50,
      text: '+35 HP!',
      color: '#4ADE80',
      life: 1.05,
      maxLife: 1.05,
      scale: 1.18,
    });
  }, [phase, rage, heroHp, lockedOptionId]);

  const handleUltimateStrike = useCallback(() => {
    if (phase !== 'playing' || rage < 100 || lockedOptionId !== null) return;
    setLockedOptionId('__ultimate__');
    setRage(0);
    playArcadeSfx('crit');
    dealDamageToBoss(95, true, true, `TUYỆT CHIÊU TỪ VỰNG! Bắn tia siêu năng lượng gây 95 sát thương!`);
  }, [phase, rage, lockedOptionId, dealDamageToBoss]);

  // Keyboard shortcuts: 1-4 / A-D to strike, Space for Ultimate
  useEffect(() => {
    if (phase !== 'playing' || !question || lockedOptionId !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === ' ' && rage >= 100) {
        e.preventDefault();
        handleUltimateStrike();
        return;
      }
      const keyLower = e.key.toLowerCase();
      const idx = ['1', '2', '3', '4'].indexOf(keyLower);
      const letterIdx = ['a', 'b', 'c', 'd'].indexOf(keyLower);
      const pickIdx = idx !== -1 ? idx : letterIdx;
      if (pickIdx >= 0 && question.options[pickIdx]) {
        e.preventDefault();
        handleChooseOption(question.options[pickIdx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, question, lockedOptionId, rage, handleChooseOption, handleUltimateStrike]);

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
              <Swords className="w-4 h-4" style={{ color: '#EF4444' }} />
              Hiệp Sĩ Từ Vựng · 5 Tầng Boss
            </h2>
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

      {phase === 'ready' && (
        <div
          className="rounded-2xl border-[3px] p-8 text-center space-y-4"
          style={{
            background: 'linear-gradient(135deg, #2E1065 0%, #7C1D3A 100%)',
            borderColor: INK,
          }}
        >
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold" style={{ backgroundColor: '#FEF08A', color: '#7C2D12', border: `2px solid ${INK}` }}>
            <Swords className="w-3.5 h-3.5" />
            CHIẾN DỊCH RPG 2D · 5 QUÁI VẬT BOSS
          </div>
          <h3 className="text-2xl font-black text-white drop-shadow-[0_2px_0_#2B1D14]">
            Hiệp Sĩ WordNest vs 5 Tầng Quái Vật Từ Vựng!
          </h3>
          <p className="text-xs sm:text-sm font-medium max-w-md mx-auto text-white/90">
            Vượt qua <strong>Vua Slime → Rồng Lửa → Phù Thủy Đêm → Golem Cổ Ngữ → {FINAL_BOSS_NAME}</strong>. Tích đầy 100% Nộ để bắn tia Tuyệt Chiêu 95 sát thương!
          </p>
          <button
            type="button"
            onClick={startCampaign}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-black cursor-pointer active:translate-y-0.5"
            style={{ backgroundColor: '#EF4444', color: '#FFFFFF', border: `3px solid ${INK}`, boxShadow: `0 5px 0 ${INK}` }}
          >
            <Play className="w-4 h-4 fill-current" />
            Vào trận ngay
          </button>
        </div>
      )}

      {phase === 'playing' && question && (
        <div className="space-y-3.5">
          {/* 60fps 2D Animated Side-Scrolling RPG Battle Canvas! */}
          <div
            className="rounded-2xl overflow-hidden border-[3px] shadow-lg"
            style={{ borderColor: INK }}
          >
            <canvas
              ref={canvasRef}
              className="w-full aspect-[880/275] block"
            />
          </div>

          {/* Rage Ultimate Bar + Live Battle Log */}
          <div
            className="rounded-2xl border-2 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="text-xs font-bold flex-1" style={{ color: 'var(--text)' }}>
              {battleLog}
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-28 sm:w-32">
                <div className="flex justify-between text-[10px] font-extrabold uppercase mb-0.5" style={{ color: '#D97706' }}>
                  <span>Nộ</span>
                  <span>{rage}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden border" style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${rage}%`, backgroundColor: '#F59E0B' }}
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={rage < 50 || heroHp >= HERO_MAX_HP || lockedOptionId !== null}
                onClick={handleTacticalHeal}
                title="Dùng 50% Nộ để hồi +35 HP"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black cursor-pointer disabled:opacity-35 transition-all"
                style={{
                  backgroundColor: rage >= 50 && heroHp < HERO_MAX_HP ? '#16A34A' : 'var(--bg2)',
                  color: rage >= 50 && heroHp < HERO_MAX_HP ? '#FFFFFF' : 'var(--text3)',
                  border: `2px solid ${rage >= 50 && heroHp < HERO_MAX_HP ? INK : 'var(--border)'}`,
                  boxShadow: rage >= 50 && heroHp < HERO_MAX_HP ? `0 3px 0 ${INK}` : 'none',
                }}
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                Hồi máu
              </button>
              <button
                type="button"
                disabled={rage < 100 || lockedOptionId !== null}
                onClick={handleUltimateStrike}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer disabled:opacity-35 transition-all ${
                  rage >= 100 ? 'animate-pulse' : ''
                }`}
                style={{
                  backgroundColor: rage >= 100 ? '#F59E0B' : 'var(--bg2)',
                  color: rage >= 100 ? '#FFFFFF' : 'var(--text3)',
                  border: `2px solid ${rage >= 100 ? INK : 'var(--border)'}`,
                  boxShadow: rage >= 100 ? `0 3px 0 ${INK}` : 'none',
                }}
              >
                <Zap className="w-3.5 h-3.5" />
                Tuyệt Chiêu
              </button>
            </div>
          </div>

          {/* Chunky 3D RPG Skill Strike Card */}
          <div
            className="rounded-2xl border-2 p-4 sm:p-5 space-y-3.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {question.mode === 'en_to_vi' ? 'Tung chiêu · Chọn nghĩa đúng' : 'Tung chiêu · Chọn từ tiếng Anh'}
              </span>
              {question.mode === 'en_to_vi' && (
                <button
                  type="button"
                  onClick={() => speakEnglish(question.target.word)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Nghe
                </button>
              )}
            </div>

            <div className="text-center py-1">
              <div className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
                {question.mode === 'en_to_vi' ? question.target.word : question.target.meaning}
              </div>
              {question.mode === 'en_to_vi' && question.target.phonetic && (
                <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--text3)' }}>
                  {question.target.phonetic}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {question.options.map((opt, idx) => {
                const isLocked = lockedOptionId !== null;
                const isTarget = opt.id === question.target.id;
                const isPicked = lockedOptionId === opt.id;
                const label = ['A', 'B', 'C', 'D'][idx];

                let bg = 'var(--bg)';
                let border = 'var(--border)';
                let shadow = '0 4px 0 var(--border)';
                if (isLocked && isTarget) {
                  bg = '#DCFCE7';
                  border = '#16A34A';
                  shadow = '0 4px 0 #16A34A';
                } else if (isLocked && isPicked && !isTarget) {
                  bg = '#FEE2E2';
                  border = '#DC2626';
                  shadow = '0 4px 0 #DC2626';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleChooseOption(opt)}
                    className="text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 active:translate-y-0.5"
                    style={{ backgroundColor: bg, borderColor: border, boxShadow: shadow, color: isLocked && (isTarget || isPicked) ? INK : 'var(--text)' }}
                  >
                    <span
                      className="w-7 h-7 rounded-lg text-xs font-black inline-flex items-center justify-center shrink-0 border"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      {label}
                    </span>
                    <span className="text-sm font-bold leading-snug">
                      {question.mode === 'en_to_vi' ? opt.meaning : opt.word}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {(phase === 'victory' || phase === 'defeat') && (
        <div
          className="rounded-2xl border-2 p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {phase === 'victory' ? (
            <Sparkles className="w-11 h-11 mx-auto" style={{ color: '#F59E0B' }} />
          ) : (
            <Swords className="w-11 h-11 mx-auto" style={{ color: '#EF4444' }} />
          )}
          <h3 className="text-xl font-black">
            {phase === 'victory'
              ? `Toàn thắng! Bạn đã đánh bại ${FINAL_BOSS_NAME}!`
              : `Dừng bước ở Tầng ${bossIdx + 1}: ${currentBoss.name}`}
          </h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#EF4444' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums">{phase === 'victory' ? 5 : bossIdx}/5</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Boss đã hạ</div>
            </div>
            <div className="rounded-xl border-2 p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-xl font-black tabular-nums" style={{ color: '#EA580C' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Combo tối đa</div>
            </div>
          </div>
          <GameReviewStrip
            stars={computeGameStars('boss_battle', score)}
            xpEarned={computeSessionXp(score, bestCombo)}
            missedWords={missedWords}
            practicedWords={practicedWords}
            onSaveWord={onSaveWord}
          />
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={startCampaign}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer active:translate-y-0.5"
              style={{ backgroundColor: '#EF4444', color: '#FFFFFF', border: `2px solid ${INK}`, boxShadow: `0 4px 0 ${INK}` }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đánh lại chiến dịch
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
