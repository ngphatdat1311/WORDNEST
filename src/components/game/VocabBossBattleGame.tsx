'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { CURATED_ARCADE_WORDS, pickDistractorWords } from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
import type { ArcadeGameProps } from './WordleVocabGame';

interface BossSpec {
  tier: number;
  name: string;
  title: string;
  maxHp: number;
  attackDmg: number;
  turnSeconds: number;
  accent: string;
  glyph: string;
}

const BOSS_ROSTER: BossSpec[] = [
  { tier: 1, name: 'Vệ Binh Chính Tả', title: 'Tầng 1 · Khởi động', maxHp: 100, attackDmg: 18, turnSeconds: 10, accent: '#2E7D5B', glyph: 'I' },
  { tier: 2, name: 'Kỵ Sĩ Từ Loại', title: 'Tầng 2 · Phản xạ', maxHp: 130, attackDmg: 22, turnSeconds: 9, accent: '#4F5D95', glyph: 'II' },
  { tier: 3, name: 'Phù Thủy Paraphrase', title: 'Tầng 3 · Cao thủ', maxHp: 160, attackDmg: 25, turnSeconds: 8, accent: '#B45309', glyph: 'III' },
  { tier: 4, name: 'Hộ Vệ Học Thuật', title: 'Tầng 4 · Khốc liệt', maxHp: 190, attackDmg: 28, turnSeconds: 7, accent: '#9D174D', glyph: 'IV' },
  { tier: 5, name: 'Chúa Tể IELTS 9.0', title: 'Tầng 5 · Trùm Cuối', maxHp: 230, attackDmg: 30, turnSeconds: 7, accent: '#B91C1C', glyph: 'V' },
];

const HERO_MAX_HP = 100;

interface TurnQuestion {
  target: WordItem;
  mode: 'en_to_vi' | 'vi_to_en';
  options: WordItem[];
}

export function VocabBossBattleGame({
  words,
  onWordResult,
  onGameComplete,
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
  const [rage, setRage] = useState(0); // 0..100 -> Ultimate strike!
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [turnTimer, setTurnTimer] = useState(BOSS_ROSTER[0].turnSeconds);
  const [battleLog, setBattleLog] = useState('Chọn đúng đáp án trước khi hết giờ để tung đòn tấn công!');
  const [hitTarget, setHitTarget] = useState<'boss' | 'hero' | null>(null);
  const [damagePopup, setDamagePopup] = useState<{ text: string; side: 'boss' | 'hero'; crit?: boolean } | null>(null);
  const [lockedOptionId, setLockedOptionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<TurnQuestion | null>(null);

  const scoreRef = useRef(0);
  const bestComboRef = useRef(0);
  const lastWordIdRef = useRef<string | null>(null);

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
    setBossIdx(0);
    setBossHp(BOSS_ROSTER[0].maxHp);
    setHeroHp(HERO_MAX_HP);
    setRage(0);
    setCombo(0);
    setBestCombo(0);
    setScore(0);
    scoreRef.current = 0;
    bestComboRef.current = 0;
    setTurnTimer(BOSS_ROSTER[0].turnSeconds);
    setLockedOptionId(null);
    setBattleLog(`Chạm trán ${BOSS_ROSTER[0].name}! Trả lời nhanh để tích Nộ tung Tuyệt Chiêu.`);
    setQuestion(generateTurn());
    setPhase('playing');
    playChime('complete');
  }, [generateTurn]);

  const triggerHeroDamage = useCallback(
    (reasonText: string) => {
      const dmg = currentBoss.attackDmg;
      const nextHeroHp = Math.max(0, heroHp - dmg);
      setHeroHp(nextHeroHp);
      setCombo(0);
      setHitTarget('hero');
      setDamagePopup({ text: `-${dmg} HP`, side: 'hero' });
      setBattleLog(reasonText);
      playChime('error');
      vibrateLight(30);

      setTimeout(() => {
        setHitTarget(null);
        setDamagePopup(null);
        setLockedOptionId(null);
        if (nextHeroHp <= 0) {
          setPhase('defeat');
          onGameComplete(scoreRef.current, bestComboRef.current);
        } else {
          setQuestion(generateTurn());
          setTurnTimer(currentBoss.turnSeconds);
        }
      }, 750);
    },
    [currentBoss, heroHp, generateTurn, onGameComplete]
  );

  // Turn countdown timer
  useEffect(() => {
    if (phase !== 'playing' || lockedOptionId !== null) return;
    const t = setInterval(() => {
      setTurnTimer((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          setLockedOptionId('__timeout__');
          triggerHeroDamage(`Hết giờ! ${currentBoss.name} tung đòn phản công!`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, lockedOptionId, triggerHeroDamage, currentBoss.name]);

  const dealDamageToBoss = useCallback(
    (dmg: number, isCrit: boolean, logMsg: string) => {
      const nextBossHp = Math.max(0, bossHp - dmg);
      setBossHp(nextBossHp);
      setHitTarget('boss');
      setDamagePopup({ text: `-${dmg}${isCrit ? ' CRIT!' : ''}`, side: 'boss', crit: isCrit });
      setBattleLog(logMsg);

      setTimeout(() => {
        setHitTarget(null);
        setDamagePopup(null);
        setLockedOptionId(null);
        if (nextBossHp <= 0) {
          const bossBonus = (bossIdx + 1) * 120;
          const nextScore = scoreRef.current + bossBonus;
          scoreRef.current = nextScore;
          setScore(nextScore);

          if (bossIdx + 1 >= BOSS_ROSTER.length) {
            setPhase('victory');
            onGameComplete(nextScore, bestComboRef.current);
            try {
              confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
            } catch {
              // ignore
            }
          } else {
            const nextIdx = bossIdx + 1;
            const nextBoss = BOSS_ROSTER[nextIdx];
            setBossIdx(nextIdx);
            setBossHp(nextBoss.maxHp);
            // Recover +25 HP on advancing floor!
            setHeroHp((h) => Math.min(HERO_MAX_HP, h + 25));
            setTurnTimer(nextBoss.turnSeconds);
            setBattleLog(`Hạ gục ${currentBoss.name}! (+25 HP) Tiến vào ${nextBoss.title}: ${nextBoss.name}!`);
            setQuestion(generateTurn());
          }
        } else {
          setQuestion(generateTurn());
          setTurnTimer(currentBoss.turnSeconds);
        }
      }, 650);
    },
    [bossHp, bossIdx, currentBoss.name, currentBoss.turnSeconds, generateTurn, onGameComplete]
  );

  const handleChooseOption = (opt: WordItem) => {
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
      scoreRef.current = nextScore;
      bestComboRef.current = nextBest;
      setRage((r) => Math.min(100, r + (isCrit ? 35 : 25)));
      playChime('success');
      speakEnglish(question.target.word);
      dealDamageToBoss(
        dmg,
        isCrit,
        isCrit
          ? `CHÍ MẠNG x${nextCombo}! Tung đòn ${dmg} sát thương vào ${currentBoss.name}!`
          : `Chính xác! Gây ${dmg} sát thương cho ${currentBoss.name}.`
      );
    } else {
      triggerHeroDamage(
        `Sai rồi! “${question.target.word}” nghĩa là “${question.target.meaning}”. Boss phản công!`
      );
    }
  };

  const handleUltimateStrike = () => {
    if (phase !== 'playing' || rage < 100 || lockedOptionId !== null) return;
    setLockedOptionId('__ultimate__');
    setRage(0);
    playChime('success');
    dealDamageToBoss(95, true, `TUYỆT CHIÊU TỪ VỰNG! Gây 95 sát thương chuẩn xuyên giáp!`);
  };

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
              <Swords className="w-4 h-4" style={{ color: '#B9382C' }} />
              Đấu Trùm RPG · 5 Tầng Boss
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Combo ≥ 3 kích hoạt Chí Mạng x2 · Đầy 100% Nộ tung Tuyệt Chiêu 95 sát thương
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: '#D97706' }} />
            Combo x{combo}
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
            style={{ backgroundColor: 'rgba(185, 56, 44, 0.13)', color: '#B9382C' }}
          >
            <Swords className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-xl font-bold">Chinh phục 5 tầng Boss Từ Vựng</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Mỗi câu trả lời đúng sẽ chém trực diện vào Boss. Hạ gục mỗi tầng sẽ hồi <strong>+25 HP</strong> để tiến lên đối đầu <strong>Chúa Tể IELTS 9.0</strong>!
            </p>
          </div>
          <button
            type="button"
            onClick={startCampaign}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#B9382C', color: '#FFFFFF' }}
          >
            <Play className="w-4 h-4 fill-current" />
            Vào trận ngay
          </button>
        </div>
      )}

      {phase === 'playing' && question && (
        <div className="space-y-4">
          {/* Arena Combatants */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hero Panel */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 relative transition-transform ${
                hitTarget === 'hero' ? 'scale-[0.98]' : ''
              }`}
              style={{
                backgroundColor: 'var(--card)',
                borderColor: hitTarget === 'hero' ? '#DC2626' : 'var(--border)',
              }}
            >
              {damagePopup?.side === 'hero' && (
                <span className="absolute top-2.5 right-3 text-xs font-extrabold text-red-600 animate-bounce">
                  {damagePopup.text}
                </span>
              )}
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  <Shield className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold flex items-center justify-between">
                    <span>Học Giả WordNest</span>
                    <span className="text-xs font-mono tabular-nums flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                      {heroHp}/{HERO_MAX_HP}
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden mt-1.5" style={{ backgroundColor: 'var(--bg2)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${(heroHp / HERO_MAX_HP) * 100}%`,
                        backgroundColor: heroHp <= 30 ? '#DC2626' : '#2E7D5B',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Rage Ultimate Bar */}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase mb-1" style={{ color: 'var(--amber-text)' }}>
                    <span>Thanh Nộ Tuyệt Chiêu</span>
                    <span>{rage}%</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${rage}%`, backgroundColor: '#D97706' }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={rage < 100 || lockedOptionId !== null}
                  onClick={handleUltimateStrike}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-35 transition-opacity shrink-0"
                  style={{
                    backgroundColor: rage >= 100 ? '#D97706' : 'var(--bg2)',
                    color: rage >= 100 ? '#FFFFFF' : 'var(--text3)',
                  }}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Tuyệt Chiêu
                </button>
              </div>
            </div>

            {/* Boss Panel */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 relative transition-transform ${
                hitTarget === 'boss' ? 'scale-[0.98]' : ''
              }`}
              style={{
                backgroundColor: 'var(--card)',
                borderColor: hitTarget === 'boss' ? '#2E7D5B' : currentBoss.accent,
              }}
            >
              {damagePopup?.side === 'boss' && (
                <span
                  className="absolute top-2.5 right-3 text-xs font-extrabold animate-bounce"
                  style={{ color: damagePopup.crit ? '#D97706' : '#2E7D5B' }}
                >
                  {damagePopup.text}
                </span>
              )}
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm text-white shrink-0"
                  style={{ backgroundColor: currentBoss.accent }}
                >
                  {currentBoss.glyph}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: currentBoss.accent }}>
                    {currentBoss.title}
                  </div>
                  <div className="text-sm font-bold flex items-center justify-between gap-2">
                    <span className="truncate">{currentBoss.name}</span>
                    <span className="text-xs font-mono tabular-nums shrink-0">
                      {bossHp}/{currentBoss.maxHp} HP
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden mt-1.5" style={{ backgroundColor: 'var(--bg2)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${(bossHp / currentBoss.maxHp) * 100}%`,
                        backgroundColor: currentBoss.accent,
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--text3)' }}>
                <span>Sát thương Boss: {currentBoss.attackDmg} HP</span>
                <span className="font-bold tabular-nums" style={{ color: turnTimer <= 3 ? '#DC2626' : 'var(--text2)' }}>
                  Còn {turnTimer}s ra đòn
                </span>
              </div>
            </div>
          </div>

          {/* Battle Log */}
          <div
            className="rounded-xl border px-3.5 py-2 text-xs font-medium text-center"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            {battleLog}
          </div>

          {/* Question Strike Card */}
          <div
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {question.mode === 'en_to_vi' ? 'Chọn nghĩa tiếng Việt đúng' : 'Chọn từ tiếng Anh tương ứng'}
              </span>
              {question.mode === 'en_to_vi' && (
                <button
                  type="button"
                  onClick={() => speakEnglish(question.target.word)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Nghe
                </button>
              )}
            </div>

            <div className="text-center py-2">
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                {question.mode === 'en_to_vi' ? question.target.word : question.target.meaning}
              </div>
              {question.mode === 'en_to_vi' && question.target.phonetic && (
                <div className="text-xs font-mono mt-1" style={{ color: 'var(--text3)' }}>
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
                if (isLocked && isTarget) {
                  bg = 'var(--green-soft)';
                  border = '#2E7D5B';
                } else if (isLocked && isPicked && !isTarget) {
                  bg = 'rgba(220,38,38,0.12)';
                  border = '#DC2626';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleChooseOption(opt)}
                    className="text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.98]"
                    style={{ backgroundColor: bg, borderColor: border, color: 'var(--text)' }}
                  >
                    <span
                      className="w-7 h-7 rounded-lg text-xs font-bold inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--card)', color: 'var(--text2)' }}
                    >
                      {label}
                    </span>
                    <span className="text-sm font-semibold leading-snug">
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
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {phase === 'victory' ? (
            <Sparkles className="w-11 h-11 mx-auto" style={{ color: 'var(--gold)' }} />
          ) : (
            <Swords className="w-11 h-11 mx-auto" style={{ color: '#B9382C' }} />
          )}
          <h3 className="text-xl font-bold">
            {phase === 'victory'
              ? 'Toàn thắng! Bạn đã đánh bại Chúa Tể IELTS 9.0!'
              : `Dừng bước ở Tầng ${bossIdx + 1}: ${currentBoss.name}`}
          </h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums">{phase === 'victory' ? 5 : bossIdx}/5</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Boss đã hạ</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: '#D97706' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Combo tối đa</div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={startCampaign}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{ backgroundColor: '#B9382C', color: '#FFFFFF' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đánh lại chiến dịch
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
