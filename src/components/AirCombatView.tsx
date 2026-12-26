'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Crosshair,
  Flame,
  FolderOpen,
  Gauge,
  Heart,
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish, vibrateLight } from '@/lib/speech';
import { isSrsDue } from '@/lib/srs';
import { computeGameStars, computeSessionXp, CURATED_ARCADE_WORDS } from '@/lib/vocab-arcade';
import { recoverEnglishFromVietnameseIme } from '@/lib/vietnamese-ime-guard';
import { useWordNestStore } from '@/store/useWordNestStore';
import { WordItem } from '@/types/wordnest';
import {
  CANVAS_H,
  CANVAS_W,
  type ControlMode,
  drawAirCombatFrame,
  type EnemyShip,
  type GamePhase,
  type LaserBeam,
  type Particle,
  SPEED_MULTIPLIER,
  type SpeedPreset,
} from './game/air-combat-renderer';
import { GameReviewStrip } from './game/GameReviewStrip';

export function AirCombatView({
  onBackToHub,
  initialSourceFilter,
  onSaveWord,
  onSessionFinish,
}: {
  onBackToHub?: () => void;
  initialSourceFilter?: string;
  onSaveWord?: (word: WordItem) => void;
  onSessionFinish?: (score: number, bestStreak: number) => void;
} = {}) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const stats = useWordNestStore((s) => s.airCombatStats);
  const recordAirCombatGame = useWordNestStore((s) => s.recordAirCombatGame);
  const recordSpellingResult = useWordNestStore((s) => s.recordSpellingResult);
  const showToast = useWordNestStore((s) => s.showToast);

  const [sourceFilter, setSourceFilter] = useState<string>(() => initialSourceFilter || 'all');
  const [speedPreset, setSpeedPreset] = useState<SpeedPreset>('normal');
  const [expandedArena, setExpandedArena] = useState(false);

  const allActiveWords = useMemo(
    () => words.filter((w) => !w.suspended && w.word.trim().length >= 2),
    [words]
  );

  const dueCount = useMemo(() => allActiveWords.filter((w) => isSrsDue(w)).length, [allActiveWords]);
  const unmasteredCount = useMemo(
    () => allActiveWords.filter((w) => (w.mastery ?? 0) < 2).length,
    [allActiveWords]
  );

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of allActiveWords) {
      if (!w.folderIds) continue;
      for (const fid of w.folderIds) {
        counts.set(fid, (counts.get(fid) || 0) + 1);
      }
    }
    return counts;
  }, [allActiveWords]);

  const playableWords = useMemo(() => {
    if (sourceFilter === 'curated') return CURATED_ARCADE_WORDS;
    let list = allActiveWords;
    if (sourceFilter === 'due') list = allActiveWords.filter((w) => isSrsDue(w));
    else if (sourceFilter === 'hard') list = allActiveWords.filter((w) => (w.mastery ?? 0) < 2);
    else if (sourceFilter.startsWith('folder:')) {
      const fid = sourceFilter.slice('folder:'.length);
      list = allActiveWords.filter((w) => w.folderIds?.includes(fid));
    }
    // Always fall back cleanly to the curated TOEIC/IELTS pack if personal pool is empty
    return list.length >= 2 ? list : CURATED_ARCADE_WORDS;
  }, [allActiveWords, sourceFilter]);

  const [controlMode, setControlMode] = useState<ControlMode>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'type' : 'tap'
  );
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(3);
  const [combo, setCombo] = useState(0);
  const [destroyed, setDestroyed] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [typed, setTyped] = useState('');
  const [imeGuardEnabled, setImeGuardEnabled] = useState(true);
  const [lockedEnemy, setLockedEnemy] = useState<EnemyShip | null>(null);
  const [tapOptions, setTapOptions] = useState<WordItem[]>([]);
  const [empCharges, setEmpCharges] = useState(1);
  const [bestCombo, setBestCombo] = useState(0);
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [practicedWords, setPracticedWords] = useState<WordItem[]>([]);
  const bestComboRef = useRef(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef({ w: CANVAS_W, h: CANVAS_H, dpr: 1 });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const sessionWordsRef = useRef<WordItem[]>([]);
  const sessionFallbackWordsRef = useRef<WordItem[]>([]);
  const typedRef = useRef('');
  const controlModeRef = useRef<ControlMode>(controlMode);
  useEffect(() => {
    controlModeRef.current = controlMode;
  }, [controlMode]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    };
  }, []);

  // Mutable high-frequency game state (60fps loop without React re-render overhead)
  const gameRef = useRef({
    enemies: [] as EnemyShip[],
    lasers: [] as LaserBeam[],
    particles: [] as Particle[],
    stars: Array.from({ length: 70 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      speed: 0.035 + (i % 4) * 0.025,
      size: 1.2 + (i % 3) * 0.8,
    })),
    nextId: 1,
    spawnTimer: 0,
    score: 0,
    wave: 1,
    hp: 3,
    combo: 0,
    destroyed: 0,
    charsTyped: 0,
    startedAt: 0,
    pausedTotalMs: 0,
    pausedAt: 0,
    lockedId: null as number | null,
    running: false,
  });

  // Keep canvas backing store matched to actual CSS display size × DPR and repaint immediately on resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(300, Math.round(rect.width || CANVAS_W));
      const cssH = Math.max(260, Math.round(rect.height || CANVAS_H));
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvasSizeRef.current = { w: cssW, h: cssH, dpr };
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawAirCombatFrame(ctx, cssW, cssH, gameRef.current, controlModeRef.current);
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncSize);
      ro.observe(canvas);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [expandedArena]);

  const buildTapOptions = useCallback((target: WordItem) => {
    const shuffleInPlace = <T,>(arr: T[]): T[] => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    const primary = sessionWordsRef.current;
    const fallback = sessionFallbackWordsRef.current;
    const pool = [...primary, ...fallback, ...CURATED_ARCADE_WORDS];
    const usedWords = new Set<string>([target.word.trim().toLowerCase()]);
    const usedMeanings = new Set<string>([target.meaning.trim().toLowerCase()]);
    const others: WordItem[] = [];
    for (const candidate of shuffleInPlace(pool)) {
      if (candidate.id === target.id) continue;
      const normWord = candidate.word.trim().toLowerCase();
      const normMeaning = candidate.meaning.trim().toLowerCase();
      if (!normWord || !normMeaning || usedWords.has(normWord) || usedMeanings.has(normMeaning)) continue;
      usedWords.add(normWord);
      usedMeanings.add(normMeaning);
      others.push(candidate);
      if (others.length === 3) break;
    }
    return shuffleInPlace([target, ...others]);
  }, []);

  const syncLockedTarget = useCallback(() => {
    const g = gameRef.current;
    const prevLockedId = g.lockedId;
    if (!g.enemies.length) {
      g.lockedId = null;
      if (prevLockedId !== null) {
        setLockedEnemy(null);
        setTapOptions([]);
      }
      return;
    }
    let locked = g.enemies.find((e) => e.id === g.lockedId) || null;
    if (!locked) {
      locked = [...g.enemies].sort((a, b) => b.y - a.y)[0];
      g.lockedId = locked.id;
    }
    if (g.lockedId !== prevLockedId) {
      setLockedEnemy({ ...locked });
      setTapOptions(buildTapOptions(locked.word));
    }
  }, [buildTapOptions]);

  const spawnExplosion = (x: number, y: number, color: string, count = 20) => {
    const g = gameRef.current;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 0.08 + Math.random() * 0.24;
      g.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        alpha: 1,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  };

  const destroyEnemy = useCallback(
    (enemy: EnemyShip) => {
      const g = gameRef.current;
      g.enemies = g.enemies.filter((e) => e.id !== enemy.id);
      g.lasers.push({
        id: g.nextId++,
        x1: 0.5,
        y1: 0.92,
        x2: enemy.x,
        y2: enemy.y,
        alpha: 1,
        color: enemy.isBoss ? '#DEB054' : '#7BC47F',
      });
      spawnExplosion(enemy.x, enemy.y, enemy.isBoss ? '#DEB054' : '#7BC47F', enemy.isBoss ? 28 : 18);

      g.combo += 1;
      if (g.combo > bestComboRef.current) {
        bestComboRef.current = g.combo;
        setBestCombo(g.combo);
      }
      g.destroyed += 1;
      if (g.destroyed % 6 === 0) {
        setEmpCharges((c) => Math.min(3, c + 1));
      }
      g.charsTyped += enemy.word.word.length;
      const pts = (enemy.isBoss ? 30 : 10) + Math.min(20, g.combo * 2);
      g.score += pts;
      const nextWave = Math.floor(g.destroyed / 6) + 1;
      if (nextWave > g.wave) {
        g.wave = nextWave;
        playArcadeSfx('victory');
      } else {
        playArcadeSfx(enemy.isBoss ? 'crit' : 'coin', g.combo);
      }
      vibrateLight(18);
      duckArcadeBgmTemporarily(1000);
      speakEnglish(enemy.word.word, 1.05);
      setPracticedWords((prev) => [enemy.word, ...prev].slice(0, 12));
      if (!enemy.word.id.startsWith('arcade_')) {
        recordSpellingResult(enemy.word.id, true);
      }

      const elapsedMin = Math.max(
        0.05,
        (Date.now() - g.startedAt - g.pausedTotalMs) / 60000
      );
      const curWpm = Math.round(g.charsTyped / 5 / elapsedMin);

      setScore(g.score);
      setCombo(g.combo);
      setDestroyed(g.destroyed);
      setWave(g.wave);
      setWpm(curWpm);

      if (g.lockedId === enemy.id) {
        g.lockedId = null;
      }
      syncLockedTarget();
    },
    [recordSpellingResult, syncLockedTarget]
  );

  const endGame = useCallback(() => {
    const g = gameRef.current;
    g.running = false;
    const elapsedMin = Math.max(
      0.05,
      (Date.now() - g.startedAt - g.pausedTotalMs) / 60000
    );
    const finalWpm = Math.round(g.charsTyped / 5 / elapsedMin);
    setWpm(finalWpm);
    setPhase('gameover');
    recordAirCombatGame(g.score, g.wave, finalWpm, g.destroyed);
    onSessionFinish?.(g.score, bestComboRef.current);
    if (g.score > stats.bestScore && g.score > 0) {
      playArcadeSfx('victory');
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 }, disableForReducedMotion: true });
      showToast(`Kỷ lục Không Chiến mới: ${g.score} điểm!`, 'success');
    }
  }, [recordAirCombatGame, onSessionFinish, showToast, stats.bestScore]);

  const startGame = () => {
    if (playableWords.length < 2) {
      setPhase('ready');
      showToast('Nguồn từ này cần ít nhất 2 từ vựng để bắt đầu chiến đấu!', 'error');
      return;
    }
    // Freeze session word pool so killing words in "Chưa thuộc" / "Đến hạn SRS" never shrinks pool mid-game
    sessionWordsRef.current = [...playableWords];
    sessionFallbackWordsRef.current = [...allActiveWords];

    const g = gameRef.current;
    g.enemies = [];
    g.lasers = [];
    g.particles = [];
    g.spawnTimer = 0.25;
    g.score = 0;
    g.wave = 1;
    g.hp = 3;
    g.combo = 0;
    g.destroyed = 0;
    g.charsTyped = 0;
    g.startedAt = Date.now();
    g.pausedTotalMs = 0;
    g.pausedAt = 0;
    g.lockedId = null;
    g.running = true;

    setScore(0);
    setWave(1);
    setHp(3);
    setCombo(0);
    setDestroyed(0);
    setWpm(0);
    typedRef.current = '';
    setTyped('');
    setLockedEnemy(null);
    setTapOptions([]);
    setEmpCharges(1);
    setBestCombo(0);
    bestComboRef.current = 0;
    setMissedWords([]);
    setPracticedWords([]);
    setPhase('playing');
    playArcadeSfx('victory');
    scheduleTimeout(() => inputRef.current?.focus(), 60);
  };

  const triggerEmpBlast = useCallback(() => {
    const g = gameRef.current;
    if (phase !== 'playing' || !g.running || empCharges <= 0 || g.enemies.length === 0) return;
    setEmpCharges((c) => Math.max(0, c - 1));
    playArcadeSfx('freeze');
    const targets = [...g.enemies];
    for (const enemy of targets) {
      g.lasers.push({
        id: g.nextId++,
        x1: 0.5,
        y1: 0.92,
        x2: enemy.x,
        y2: enemy.y,
        alpha: 1,
        color: '#38BDF8',
      });
      spawnExplosion(enemy.x, enemy.y, '#38BDF8', 22);
      g.combo += 1;
      g.destroyed += 1;
      g.score += 18;
    }
    if (g.combo > bestComboRef.current) {
      bestComboRef.current = g.combo;
      setBestCombo(g.combo);
    }
    const nextWave = Math.floor(g.destroyed / 6) + 1;
    if (nextWave > g.wave) {
      g.wave = nextWave;
    }
    g.enemies = [];
    g.lockedId = null;
    g.spawnTimer = Math.min(g.spawnTimer, 0.45);
    typedRef.current = '';
    setTyped('');
    setScore(g.score);
    setCombo(g.combo);
    setDestroyed(g.destroyed);
    setWave(g.wave);
    setLockedEnemy(null);
    setTapOptions([]);
    showToast(`Xung EMP quét sạch ${targets.length} đĩa bay UFO!`, 'success');
  }, [phase, empCharges, showToast]);

  const pauseIfPlaying = useCallback(() => {
    const g = gameRef.current;
    if (g.running) {
      g.running = false;
      g.pausedAt = Date.now();
      setPhase('paused');
    }
  }, []);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (phase === 'playing') {
      g.running = false;
      g.pausedAt = Date.now();
      setPhase('paused');
    } else if (phase === 'paused') {
      if (g.pausedAt > 0) {
        g.pausedTotalMs += Date.now() - g.pausedAt;
        g.pausedAt = 0;
      }
      g.running = true;
      setPhase('playing');
      scheduleTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [phase, scheduleTimeout]);

  // Auto-pause if tab becomes hidden or window loses focus while playing
  useEffect(() => {
    if (phase !== 'playing') return;
    const onVisibility = () => {
      if (document.hidden) pauseIfPlaying();
    };
    const onBlur = () => pauseIfPlaying();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [phase, pauseIfPlaying]);

  // Esc key toggles Pause cleanly (skip when a modal/dialog is open)
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'paused') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, togglePause]);

  // Main 60fps requestAnimationFrame loop (uses frozen sessionWordsRef — never restarts on kill!)
  useEffect(() => {
    if (phase !== 'playing') return;
    let rafId = 0;
    let lastTs = performance.now();
    const speedMult = SPEED_MULTIPLIER[speedPreset];

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { w, h, dpr } = canvasSizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAirCombatFrame(ctx, w, h, gameRef.current, controlModeRef.current);
    };

    const spawnEnemy = () => {
      const g = gameRef.current;
      const poolSource = sessionWordsRef.current;
      if (!poolSource.length) return;
      const activeIds = new Set(g.enemies.map((e) => e.word.id));
      const candidates = poolSource.filter((w) => !activeIds.has(w.id));
      const pool = candidates.length ? candidates : poolSource;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (!chosen) return;
      const isBoss = (g.destroyed + g.enemies.length + 1) % 6 === 0;

      // Avoid horizontal overlap with recently spawned ships
      let x = 0.16 + Math.random() * 0.68;
      for (let attempt = 0; attempt < 5; attempt++) {
        const cand = 0.15 + Math.random() * 0.7;
        const tooClose = g.enemies.some((e) => e.y < 0.3 && Math.abs(e.x - cand) < 0.2);
        if (!tooClose) {
          x = cand;
          break;
        }
      }

      const ship: EnemyShip = {
        id: g.nextId++,
        word: chosen,
        x,
        y: 0.12,
        speed: ((isBoss ? 0.032 : 0.048) + Math.min(0.055, g.wave * 0.007)) * speedMult,
        isBoss,
        hp: 1,
        maxHp: 1,
      };
      g.enemies.push(ship);
      syncLockedTarget();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const g = gameRef.current;
      if (!g.running) return;

      // Spawn control
      g.spawnTimer -= dt;
      const maxOnScreen = Math.min(5, 2 + Math.floor(g.wave / 2));
      if (g.spawnTimer <= 0 && g.enemies.length < maxOnScreen) {
        spawnEnemy();
        g.spawnTimer = Math.max(1.4, (3.1 - g.wave * 0.18) / speedMult);
      }

      // Move stars
      for (const s of g.stars) {
        s.y += s.speed * dt;
        if (s.y > 1) s.y = 0;
      }

      // Move enemies & check shield breach
      const survived: EnemyShip[] = [];
      let breached = false;
      for (const e of g.enemies) {
        e.y += e.speed * dt;
        if (e.y >= 0.87) {
          breached = true;
          g.hp -= 1;
          g.combo = 0;
          spawnExplosion(e.x, 0.87, '#DF706B', 18);
          playArcadeSfx('hit');
          vibrateLight([40, 30, 40]);
          setMissedWords((prev) => [e.word, ...prev].slice(0, 12));
          if (!e.word.id.startsWith('arcade_')) {
            recordSpellingResult(e.word.id, false);
          }
          if (g.lockedId === e.id) g.lockedId = null;
        } else {
          survived.push(e);
        }
      }
      g.enemies = survived;

      if (breached) {
        setHp(Math.max(0, g.hp));
        setCombo(0);
        const curTyped = typedRef.current.trim().toLowerCase();
        if (
          curTyped &&
          !g.enemies.some((e) => e.word.word.trim().toLowerCase().startsWith(curTyped))
        ) {
          typedRef.current = '';
          setTyped('');
        }
        syncLockedTarget();
        if (g.hp <= 0) {
          // Render final breach frame so explosion is visible behind Game Over overlay
          renderFrame();
          endGame();
          return;
        }
      }

      // Update lasers & particles in-place (zero per-frame array/object allocations)
      let laserWrite = 0;
      for (let i = 0; i < g.lasers.length; i++) {
        const l = g.lasers[i];
        l.alpha -= dt * 3.5;
        if (l.alpha > 0) {
          g.lasers[laserWrite++] = l;
        }
      }
      g.lasers.length = laserWrite;

      let particleWrite = 0;
      for (let i = 0; i < g.particles.length; i++) {
        const p = g.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= dt * 1.8;
        if (p.alpha > 0) {
          g.particles[particleWrite++] = p;
        }
      }
      g.particles.length = particleWrite;

      renderFrame();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, speedPreset, syncLockedTarget, endGame, recordSpellingResult]);

  // Typing handler (Desktop — with automatic Unikey/Telex English recovery!)
  const handleTypingChange = (rawVal: string, selectionStart?: number | null) => {
    if (phase !== 'playing') return;
    const val = imeGuardEnabled
      ? recoverEnglishFromVietnameseIme(typed, rawVal, selectionStart).value
      : rawVal;
    typedRef.current = val;
    setTyped(val);
    const clean = val.trim().toLowerCase();
    if (!clean) return;
    const g = gameRef.current;

    // Prioritize the lowest (most dangerous, max y) matching enemy ship!
    const byUrgency = [...g.enemies].sort((a, b) => b.y - a.y);

    const exact = byUrgency.find((e) => e.word.word.trim().toLowerCase() === clean);
    if (exact) {
      destroyEnemy(exact);
      typedRef.current = '';
      setTyped('');
      return;
    }

    const prefixMatch = byUrgency.find((e) => e.word.word.trim().toLowerCase().startsWith(clean));
    if (prefixMatch && prefixMatch.id !== g.lockedId) {
      g.lockedId = prefixMatch.id;
      setLockedEnemy({ ...prefixMatch });
      setTapOptions(buildTapOptions(prefixMatch.word));
    }
  };

  // Mobile Tap-Blast handler
  const handleTapAmmo = (opt: WordItem) => {
    if (phase !== 'playing') return;
    const g = gameRef.current;
    const target = g.enemies.find((e) => e.id === g.lockedId);
    if (!target) return;

    if (opt.id === target.word.id) {
      destroyEnemy(target);
    } else {
      playArcadeSfx('bonk');
      vibrateLight([25, 25, 25]);
      g.combo = 0;
      setCombo(0);
      showToast('Trượt mục tiêu! Thử lại nhanh!', 'error');
    }
  };

  // Tap directly on an enemy ship or its word pill on the canvas to lock target (Mobile/Touch + Desktop)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = gameRef.current;
    if (!g.running || g.enemies.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    let bestHit: EnemyShip | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const enemy of g.enemies) {
      const ex = enemy.x * rect.width;
      const ey = enemy.y * rect.height;
      // Cover both UFO body and floating speech-pill label directly above the UFO
      const dx = px - ex;
      const dy = py - (ey - 16);
      if (Math.abs(dx) <= 78 && dy >= -68 && dy <= 52) {
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestHit = enemy;
        }
      }
    }

    if (bestHit && bestHit.id !== g.lockedId) {
      g.lockedId = bestHit.id;
      setLockedEnemy({ ...bestHit });
      setTapOptions(buildTapOptions(bestHit.word));
      playArcadeSfx('pop');
      vibrateLight(10);
    }
  };

  return (
    <div className={`${expandedArena ? 'max-w-none' : 'max-w-5xl'} mx-auto space-y-4 transition-all`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 shrink-0"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Đấu Trường
            </button>
          )}
          <div>
            <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold flex items-center gap-2">
              <Rocket className="w-6 h-6" style={{ color: 'var(--accent-text)' }} />
              Không Chiến Từ Vựng 2.0
            </h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text3)' }}>
              Hạ gục phi thuyền từ vựng đang lao xuống — chọn thư mục từ, tốc độ bay & tạm dừng bất cứ lúc nào!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Control Mode Switcher */}
          <div
            className="inline-flex rounded-xl p-1 border"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'tap', label: 'Chạm bắn', icon: Crosshair },
                { id: 'type', label: 'Gõ phím (WPM)', icon: Keyboard },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = controlMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setControlMode(m.id);
                    if (m.id === 'type' && phase === 'playing') {
                      scheduleTimeout(() => inputRef.current?.focus(), 40);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setExpandedArena((v) => !v);
              if (phase === 'playing' && controlMode === 'type') {
                scheduleTimeout(() => inputRef.current?.focus(), 40);
              }
            }}
            className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: expandedArena ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: expandedArena ? 'var(--accent)' : 'var(--border)',
              color: expandedArena ? 'var(--accent)' : 'var(--text2)',
            }}
            title="Phóng to / thu gọn khung chiến đấu"
          >
            {expandedArena ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{expandedArena ? 'Thu vừa' : 'Phóng to'}</span>
          </button>
        </div>
      </div>

      {/* Live HUD Bar with Pause Button */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="bg-warm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--text3)' }}>
            Điểm
          </span>
          <span className="font-serif-display font-bold text-lg tabular-nums" style={{ color: 'var(--accent-text)' }}>
            {score}
          </span>
        </div>
        <div className="bg-warm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--text3)' }}>
            Wave
          </span>
          <span className="font-serif-display font-bold text-lg tabular-nums">{wave}</span>
        </div>
        <div className="bg-warm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            Combo
          </span>
          <span className="font-serif-display font-bold text-lg tabular-nums" style={{ color: 'var(--gold)' }}>
            x{combo}
          </span>
        </div>
        <div className="bg-warm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--text3)' }}>
            Khiên
          </span>
          <span className="inline-flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className="w-4 h-4"
                style={{
                  color: i < hp ? 'var(--red)' : 'var(--border2)',
                  fill: i < hp ? 'var(--red)' : 'none',
                }}
              />
            ))}
          </span>
        </div>
        <button
          type="button"
          disabled={phase !== 'playing' && phase !== 'paused'}
          onClick={togglePause}
          className="col-span-2 sm:col-span-1 rounded-2xl px-3.5 py-2.5 border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-45"
          style={{
            backgroundColor: phase === 'paused' ? 'var(--accent)' : 'var(--card)',
            borderColor: phase === 'paused' ? 'var(--accent)' : 'var(--border)',
            color: phase === 'paused' ? '#fff' : 'var(--text)',
          }}
          title="Tạm dừng / Tiếp tục (Phím tắt: Esc)"
        >
          {phase === 'paused' ? (
            <>
              <Play className="w-4 h-4 fill-current" />
              Tiếp tục (Esc)
            </>
          ) : (
            <>
              <Pause className="w-4 h-4" />
              Tạm dừng (Esc)
            </>
          )}
        </button>
      </div>

      {/* Space Battle Arena (Preserves native 1100x620 canvas aspect ratio across mobile & desktop) */}
      <div
        className={`relative rounded-3xl overflow-hidden border shadow-xl bg-[#131018] flex items-center justify-center ${
          phase !== 'playing' ? 'min-h-[420px] sm:min-h-[480px]' : ''
        }`}
        style={{ borderColor: 'var(--border)' }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handleCanvasPointerDown}
          aria-label="Sân đấu game Không chiến từ vựng"
          className={`block bg-[#131018] aspect-[1100/620] min-h-[280px] sm:min-h-[320px] w-full touch-manipulation ${
            phase === 'playing' ? 'cursor-crosshair' : ''
          } ${expandedArena ? 'max-w-[1260px] mx-auto' : 'max-w-[1024px] mx-auto'}`}
        />

        {/* READY OVERLAY with Folder & Speed Selection */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-black/72 backdrop-blur-[3px] overflow-y-auto flex justify-center items-start sm:items-center py-4 px-4 sm:px-8 text-center text-white">
            <div className="w-full max-w-xl flex flex-col items-center space-y-3.5 sm:space-y-4 my-auto">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#CEA056]/20 border border-[#CEA056]/50 flex items-center justify-center shrink-0">
                <Rocket className="w-6 h-6 sm:w-7 sm:h-7 text-[#DEB054]" />
              </div>
              <div>
                <h2 className="font-serif-display text-xl sm:text-3xl font-semibold">Sẵn sàng cất cánh!</h2>
                <p className="text-xs sm:text-sm text-white/75 mt-1 max-w-lg">
                  {controlMode === 'type'
                    ? 'Gõ nhanh từ tiếng Anh hiện trên phi thuyền để pháo laser tự động khai hỏa. Bấm Esc bất kỳ lúc nào để tạm dừng.'
                    : 'Chạm trực tiếp vào phi thuyền để khóa mục tiêu, đọc nghĩa tiếng Việt rồi chạm đúng từ tiếng Anh bên dưới để bắn hạ!'}
                </p>
              </div>

              {/* Folder / Word Source Selector & Speed Preset */}
              <div className="w-full bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/15 space-y-3 text-left">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5" />
                    Chọn nguồn từ / Thư mục để chiến đấu ({playableWords.length} từ):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSourceFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        sourceFilter === 'all'
                          ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                          : 'bg-black/30 text-white/85 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      Tất cả ({allActiveWords.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceFilter('due')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        sourceFilter === 'due'
                          ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                          : 'bg-black/30 text-white/85 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      Đến hạn SRS ({dueCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceFilter('hard')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        sourceFilter === 'hard'
                          ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                          : 'bg-black/30 text-white/85 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      Chưa thuộc ({unmasteredCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceFilter('curated')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        sourceFilter === 'curated'
                          ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                          : 'bg-black/30 text-white/85 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      Kho TOEIC · IELTS ({CURATED_ARCADE_WORDS.length})
                    </button>
                    {folders.map((folder) => {
                      const count = folderCounts.get(folder.id) || 0;
                      const key = `folder:${folder.id}`;
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => setSourceFilter(key)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            sourceFilter === key
                              ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                              : 'bg-black/30 text-white/85 border-white/20 hover:bg-white/15'
                          }`}
                        >
                          📁 {folder.name} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
                  <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5" />
                    Tốc độ phi thuyền:
                  </span>
                  <div className="inline-flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'slow', label: 'Chậm (Dễ đánh)' },
                        { id: 'normal', label: 'Vừa (Chuẩn)' },
                        { id: 'fast', label: 'Nhanh (Thử thách)' },
                      ] as const
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setSpeedPreset(sp.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          speedPreset === sp.id
                            ? 'bg-[#DEB054] text-[#1A1510] border-[#DEB054] font-semibold'
                            : 'bg-black/30 text-white/80 border-white/20 hover:bg-white/15'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-white/75">
                <span className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-[#DEB054]" /> Kỷ lục: {stats.bestScore}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-[#DEB054]" /> WPM cao nhất: {stats.bestWpm}
                </span>
              </div>

              <button
                type="button"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl text-sm font-bold text-[#1A1510] inline-flex items-center gap-2 cursor-pointer transition-transform hover:scale-105 shadow-lg"
                style={{ backgroundColor: '#DEB054' }}
              >
                <Play className="w-4 h-4 fill-current" />
                Bắt đầu chiến đấu ({playableWords.length} từ)
              </button>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {phase === 'paused' && (
          <div className="absolute inset-0 bg-black/72 backdrop-blur-xs overflow-y-auto flex justify-center items-start sm:items-center py-4 px-5 text-center text-white">
            <div className="w-full max-w-md flex flex-col items-center space-y-4 my-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#DEB054]/20 border border-[#DEB054]/50 flex items-center justify-center shrink-0">
                <Pause className="w-7 h-7 text-[#DEB054]" />
              </div>
              <div>
                <h2 className="font-serif-display text-2xl font-semibold">Đã tạm dừng</h2>
                <p className="text-xs sm:text-sm text-white/75 mt-1">
                  Điểm hiện tại: <strong className="text-[#DEB054]">{score}</strong> · Wave {wave} · Đã hạ {destroyed} phi thuyền
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="px-6 py-2.5 rounded-2xl text-sm font-bold text-[#1A1510] inline-flex items-center gap-2 cursor-pointer"
                  style={{ backgroundColor: '#DEB054' }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  Tiếp tục chiến đấu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameRef.current.running = false;
                    setPhase('ready');
                  }}
                  className="px-5 py-2.5 rounded-2xl text-sm font-medium border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  Đổi thư mục / Tốc độ
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/82 backdrop-blur-xs overflow-y-auto flex justify-center items-start sm:items-center py-4 px-4 sm:px-6 text-center text-white">
            <div className="w-full max-w-md flex flex-col items-center space-y-3 my-auto">
              <Shield className="w-10 h-10 text-[#DF706B] shrink-0" />
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">Khiên đã vỡ!</h2>
                <p className="text-sm text-white/80 mt-1">
                  Điểm: <strong className="text-[#DEB054]">{score}</strong> · Hạ gục:{' '}
                  <strong>{destroyed}</strong> đĩa bay · Tốc độ: <strong>{wpm} WPM</strong>
                </p>
              </div>
              <div className="w-full text-left">
                <GameReviewStrip
                  stars={computeGameStars('air_combat', score)}
                  xpEarned={computeSessionXp(score, bestCombo)}
                  missedWords={missedWords}
                  practicedWords={practicedWords}
                  onSaveWord={onSaveWord}
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={startGame}
                  className="px-6 py-2.5 rounded-2xl text-sm font-bold text-[#1A1510] inline-flex items-center gap-2 cursor-pointer"
                  style={{ backgroundColor: '#DEB054' }}
                >
                  <RotateCcw className="w-4 h-4" />
                  Chơi lượt mới
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('ready')}
                  className="px-5 py-2.5 rounded-2xl text-sm font-medium border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  Đổi thư mục / Tốc độ
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Controls Below Arena */}
      {phase === 'playing' && (
        <div className="bg-warm-card rounded-2xl p-3.5 sm:p-4 space-y-3">
          {controlMode === 'type' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                <span className="min-w-0 break-words">
                  Mục tiêu đang khóa:{' '}
                  <strong style={{ color: 'var(--accent-text)' }}>
                    {lockedEnemy ? `${lockedEnemy.word.word} — ${lockedEnemy.word.meaning}` : 'Đang quét radar...'}
                  </strong>
                </span>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={empCharges <= 0}
                    onClick={triggerEmpBlast}
                    title="Quét sạch toàn bộ đĩa bay trên màn hình (+1 mỗi 6 đĩa bay)"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold cursor-pointer disabled:opacity-40 transition-colors"
                    style={{
                      backgroundColor: empCharges > 0 ? '#0284C7' : 'var(--bg2)',
                      borderColor: empCharges > 0 ? '#0284C7' : 'var(--border)',
                      color: empCharges > 0 ? '#FFFFFF' : 'var(--text3)',
                    }}
                  >
                    <Zap className="w-3 h-3" />
                    EMP ({empCharges})
                  </button>
                  <button
                    type="button"
                    onClick={() => setImeGuardEnabled((v) => !v)}
                    className="px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: imeGuardEnabled ? 'var(--accent-soft)' : 'var(--bg2)',
                      borderColor: imeGuardEnabled ? 'var(--accent)' : 'var(--border)',
                      color: imeGuardEnabled ? 'var(--accent)' : 'var(--text3)',
                    }}
                  >
                    {imeGuardEnabled ? 'EN Auto ✓' : 'EN Auto: Tắt'}
                  </button>
                  <span className="tabular-nums font-medium">{wpm} WPM</span>
                </div>
              </div>
              <input
                ref={inputRef}
                type="text"
                lang="en"
                value={typed}
                onChange={(e) => handleTypingChange(e.target.value, e.target.selectionStart)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Gõ chính xác từ tiếng Anh trên phi thuyền để khai hỏa laser..."
                className="w-full rounded-xl px-4 py-3.5 text-base sm:text-lg font-medium border-2 outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--accent)',
                  color: 'var(--text)',
                }}
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium min-w-0" style={{ color: 'var(--accent-text)' }}>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Chạm đúng từ ứng với nghĩa (chạm phi thuyền để đổi mục tiêu):</span>
                </span>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    disabled={empCharges <= 0}
                    onClick={triggerEmpBlast}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
                    style={{
                      backgroundColor: empCharges > 0 ? '#0284C7' : 'var(--bg2)',
                      borderColor: empCharges > 0 ? '#0284C7' : 'var(--border)',
                      color: empCharges > 0 ? '#FFFFFF' : 'var(--text3)',
                    }}
                  >
                    <Zap className="w-3 h-3" />
                    EMP ({empCharges})
                  </button>
                  <span className="font-semibold text-sm break-words min-w-0" style={{ color: 'var(--text)' }}>
                    {lockedEnemy ? `"${lockedEnemy.word.meaning}"` : '...'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {tapOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleTapAmmo(opt)}
                    className="min-w-0 py-3 sm:py-3.5 px-2.5 sm:px-4 rounded-xl border text-sm sm:text-base font-serif-display font-semibold cursor-pointer transition-all active:scale-95 hover:border-[var(--accent)] break-words leading-snug"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  >
                    {opt.word}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
