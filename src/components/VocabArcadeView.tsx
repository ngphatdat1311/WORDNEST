'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Calendar,
  CheckCircle2,
  FolderOpen,
  Maximize2,
  Minimize2,
  Music,
  Play,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type ArcadeBgmTheme,
  isArcadeBgmEnabled,
  isArcadeSfxMuted,
  playArcadeSfx,
  setArcadeBgmEnabled,
  setArcadeSfxMuted,
  startArcadeBgm,
  stopArcadeBgm,
} from '@/lib/arcade-sfx';
import { isSrsDue } from '@/lib/srs';
import {
  ARCADE_GAMES_META,
  type ArcadeGameId,
  type ArcadeProfile,
  type ArcadeScoreBoard,
  computeArcadeRank,
  computeGameStars,
  CURATED_ARCADE_WORDS,
  getDailyQuestItems,
  loadArcadeProfile,
  loadArcadeScoreBoard,
  recordArcadeScore,
  recordArcadeSessionProgress,
  recordArcadeWordHit,
} from '@/lib/vocab-arcade';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { WordItem } from '@/types/wordnest';
import { PageViewSkeleton } from './LoadingSkeleton';

// Code-split all 6 arcade mini-games so only the selected game loads on demand (T9-02)
const AirCombatView = dynamic(
  () => import('./AirCombatView').then((m) => ({ default: m.AirCombatView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Phi Thuyền Từ Vựng..." /> }
);
const MatchRushGame = dynamic(
  () => import('./game/MatchRushGame').then((m) => ({ default: m.MatchRushGame })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Nối Bóng Siêu Tốc..." /> }
);
const VocabBossBattleGame = dynamic(
  () => import('./game/VocabBossBattleGame').then((m) => ({ default: m.VocabBossBattleGame })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Đấu Trường Boss..." /> }
);
const WordBombGame = dynamic(
  () => import('./game/WordBombGame').then((m) => ({ default: m.WordBombGame })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Gỡ Ngòi Nổ..." /> }
);
const WordleVocabGame = dynamic(
  () => import('./game/WordleVocabGame').then((m) => ({ default: m.WordleVocabGame })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Wordle Từ Vựng..." /> }
);
const WordScrambleGame = dynamic(
  () => import('./game/WordScrambleGame').then((m) => ({ default: m.WordScrambleGame })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang khởi động Ghép Chữ Kho Báu..." /> }
);

interface GameCoverVisual {
  coverSrc: string;
  genre: string;
  shortHook: string;
  playBg: string;
  playShadow: string;
  glowRgba: string;
  bgmTheme: ArcadeBgmTheme;
}

const GAME_COVER_VISUALS: Record<ArcadeGameId, GameCoverVisual> = {
  wordle: {
    coverSrc: '/images/games/wordle-cover.webp',
    genre: 'Giải đố',
    shortHook: 'Đoán từ bí mật trong 6 lượt',
    playBg: '#16A34A',
    playShadow: '#14532D',
    glowRgba: 'rgba(34, 197, 94, 0.36)',
    bgmTheme: 'cozy',
  },
  match_rush: {
    coverSrc: '/images/games/match-rush-cover.webp',
    genre: 'Tốc độ',
    shortHook: 'Nối bóng bay siêu tốc 60 giây',
    playBg: '#EA580C',
    playShadow: '#7C2D12',
    glowRgba: 'rgba(249, 115, 22, 0.36)',
    bgmTheme: 'upbeat',
  },
  word_scramble: {
    coverSrc: '/images/games/scramble-cover.webp',
    genre: 'Phiêu lưu',
    shortHook: 'Ghép chữ mở rương kho báu',
    playBg: '#2563EB',
    playShadow: '#1E3A8A',
    glowRgba: 'rgba(59, 130, 246, 0.36)',
    bgmTheme: 'cozy',
  },
  boss_battle: {
    coverSrc: '/images/games/boss-rpg-cover.webp',
    genre: 'Nhập vai RPG',
    shortHook: 'Chinh phục 5 tầng Boss từ vựng',
    playBg: '#DC2626',
    playShadow: '#7F1D1D',
    glowRgba: 'rgba(239, 68, 68, 0.38)',
    bgmTheme: 'heroic',
  },
  word_bomb: {
    coverSrc: '/images/games/word-bomb-cover.webp',
    genre: 'Sinh tồn',
    shortHook: 'Gỡ ngòi nổ trước khi hết giờ',
    playBg: '#D97706',
    playShadow: '#78350F',
    glowRgba: 'rgba(245, 158, 11, 0.38)',
    bgmTheme: 'upbeat',
  },
  air_combat: {
    coverSrc: '/images/games/air-combat-cover.webp',
    genre: 'Bắn súng',
    shortHook: 'Phi thuyền bắn đĩa bay 60fps',
    playBg: '#0D9488',
    playShadow: '#134E4A',
    glowRgba: 'rgba(20, 184, 166, 0.38)',
    bgmTheme: 'heroic',
  },
};

export function VocabArcadeView() {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const airCombatStats = useWordNestStore((s) => s.airCombatStats);
  const recordSpellingResult = useWordNestStore((s) => s.recordSpellingResult);
  const recordActivity = useWordNestStore((s) => s.recordActivity);
  const markDailyMissionDone = useWordNestStore((s) => s.markDailyMissionDone);
  const addWord = useWordNestStore((s) => s.addWord);
  const showToast = useWordNestStore((s) => s.showToast);

  const [activeGame, setActiveGame] = useState<ArcadeGameId | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string>('auto');
  const [scoreBoard, setScoreBoard] = useState<ArcadeScoreBoard>(() => loadArcadeScoreBoard());
  const [profile, setProfile] = useState<ArcadeProfile>(() => loadArcadeProfile());
  const [muted, setMuted] = useState<boolean>(() => isArcadeSfxMuted());
  const [bgmOn, setBgmOn] = useState<boolean>(() => isArcadeBgmEnabled());
  const [questsOpen, setQuestsOpen] = useState(false);
  const questsPopoverRef = useRef<HTMLDivElement | null>(null);
  const [dailySeedMode, setDailySeedMode] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);

  useEffect(() => {
    if (!questsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (questsPopoverRef.current && !questsPopoverRef.current.contains(e.target as Node)) {
        setQuestsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuestsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [questsOpen]);

  const todaySeedKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const toggleProjectorMode = () => {
    const next = !projectorMode;
    setProjectorMode(next);
    if (typeof document !== 'undefined') {
      if (next && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
    showToast(
      next
        ? 'Đã bật Chế độ Trình chiếu Fullscreen — lý tưởng cho sinh hoạt CLB & máy chiếu lớp học!'
        : 'Đã tắt Chế độ Trình chiếu Fullscreen.',
      'default'
    );
  };

  // Sync soft cozy background music with active game mood & stop cleanly on exit
  useEffect(() => {
    const theme: ArcadeBgmTheme = activeGame ? GAME_COVER_VISUALS[activeGame].bgmTheme : 'cozy';
    if (bgmOn) {
      startArcadeBgm(theme);
    } else {
      stopArcadeBgm(false);
    }
  }, [activeGame, bgmOn]);

  useEffect(() => {
    return () => {
      stopArcadeBgm(true);
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setArcadeSfxMuted(next);
    if (!next) playArcadeSfx('pop');
  };

  const toggleBgm = () => {
    const next = !bgmOn;
    setBgmOn(next);
    setArcadeBgmEnabled(next);
    playArcadeSfx('pop');
  };

  const personalActiveWords = useMemo(
    () => words.filter((w) => !w.suspended && w.word.trim().length >= 2 && w.meaning.trim().length >= 2),
    [words]
  );

  const dueCount = useMemo(
    () => personalActiveWords.filter((w) => isSrsDue(w)).length,
    [personalActiveWords]
  );
  const unmasteredCount = useMemo(
    () => personalActiveWords.filter((w) => (w.mastery ?? 0) < 2).length,
    [personalActiveWords]
  );

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of personalActiveWords) {
      for (const fid of w.folderIds || []) {
        map.set(fid, (map.get(fid) || 0) + 1);
      }
    }
    return map;
  }, [personalActiveWords]);

  const effectiveSource = useMemo(() => {
    if (sourceFilter === 'auto') {
      return personalActiveWords.length >= 4 ? 'all' : 'curated';
    }
    return sourceFilter;
  }, [sourceFilter, personalActiveWords.length]);

  const selectedWords = useMemo((): { list: WordItem[]; isCurated: boolean } => {
    const applyDailySeed = (list: WordItem[]): WordItem[] => {
      if (!dailySeedMode || list.length <= 4) return list;
      let hash = 2166136261;
      for (let i = 0; i < todaySeedKey.length; i++) {
        hash ^= todaySeedKey.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
      }
      return [...list].sort((a, b) => {
        const ha = ((a.word.charCodeAt(0) * 31 + a.word.length * 17 + hash) >>> 0) % 997;
        const hb = ((b.word.charCodeAt(0) * 31 + b.word.length * 17 + hash) >>> 0) % 997;
        return ha - hb;
      });
    };

    if (dailySeedMode || effectiveSource === 'curated') {
      return { list: applyDailySeed(CURATED_ARCADE_WORDS), isCurated: true };
    }
    let filtered = personalActiveWords;
    if (effectiveSource === 'due') {
      filtered = personalActiveWords.filter((w) => isSrsDue(w));
    } else if (effectiveSource === 'hard') {
      filtered = personalActiveWords.filter((w) => (w.mastery ?? 0) < 2);
    } else if (effectiveSource.startsWith('folder:')) {
      const fid = effectiveSource.slice('folder:'.length);
      filtered = personalActiveWords.filter((w) => w.folderIds?.includes(fid));
    }
    if (filtered.length < 4) {
      return { list: CURATED_ARCADE_WORDS, isCurated: true };
    }
    return { list: filtered, isCurated: false };
  }, [dailySeedMode, todaySeedKey, effectiveSource, personalActiveWords]);

  const handleWordResult = useCallback(
    (word: WordItem, correct: boolean) => {
      if (!word.id.startsWith('arcade_')) {
        recordSpellingResult(word.id, correct);
      } else {
        recordActivity();
      }
      if (correct) {
        setProfile(recordArcadeWordHit(true));
      }
    },
    [recordSpellingResult, recordActivity]
  );

  const handleGameComplete = useCallback(
    (gameId: ArcadeGameId, score: number, streak: number) => {
      const prevBest = scoreBoard[gameId]?.bestScore || 0;
      const updated = recordArcadeScore(gameId, score, streak);
      setScoreBoard(updated);
      const prog = recordArcadeSessionProgress(score, streak);
      setProfile(prog.profile);
      recordActivity();
      if (score > 0) {
        markDailyMissionDone('vocab');
      }

      if (prog.newlyCompletedQuests.length > 0) {
        const q = prog.newlyCompletedQuests[0];
        showToast(`Hoàn thành nhiệm vụ “${q.label}” (+${q.rewardXp} XP)!`, 'success');
      } else if (score > prevBest && score > 0) {
        const meta = ARCADE_GAMES_META.find((g) => g.id === gameId);
        showToast(`Kỷ lục mới ở ${meta?.title || 'Game'}: ${score} điểm!`, 'success');
      }
    },
    [scoreBoard, recordActivity, markDailyMissionDone, showToast]
  );

  const handleSaveCuratedWord = useCallback(
    (w: WordItem) => {
      const res = addWord({
        word: w.word,
        phonetic: w.phonetic,
        meaning: w.meaning,
        example: w.example,
        type: w.type,
        category: w.category || 'Đấu Trường Game',
        level: w.level,
      });
      if (res.ok) {
        showToast(`Đã lưu “${w.word}” vào Từ Điển Cá Nhân!`, 'success');
      } else {
        showToast(res.error || `Từ “${w.word}” đã có trong từ điển của bạn.`, 'default');
      }
    },
    [addWord, showToast]
  );

  const rank = useMemo(() => computeArcadeRank(profile.xp), [profile.xp]);
  const quests = useMemo(() => getDailyQuestItems(profile.daily), [profile.daily]);
  const questsDoneCount = quests.filter((q) => q.done).length;

  const totalStarsEarned = useMemo(() => {
    let total = 0;
    for (const g of ARCADE_GAMES_META) {
      const best = g.id === 'air_combat' ? airCombatStats.bestScore || 0 : scoreBoard[g.id]?.bestScore || 0;
      total += computeGameStars(g.id, best);
    }
    return total;
  }, [scoreBoard, airCombatStats.bestScore]);

  if (activeGame === 'air_combat') {
    return (
      <AirCombatView
        onBackToHub={() => setActiveGame(null)}
        initialSourceFilter={effectiveSource}
        onSaveWord={handleSaveCuratedWord}
        onSessionFinish={(sc, st) => handleGameComplete('air_combat', sc, st)}
      />
    );
  }

  if (activeGame) {
    const commonProps = {
      words: selectedWords.list,
      isCuratedFallback: selectedWords.isCurated,
      onWordResult: handleWordResult,
      onGameComplete: (score: number, streak: number) =>
        handleGameComplete(activeGame, score, streak),
      onSaveWord: handleSaveCuratedWord,
      onBackToHub: () => setActiveGame(null),
    };

    return (
      <div
        className={
          projectorMode
            ? 'fixed inset-0 z-50 overflow-y-auto p-6 sm:p-10'
            : 'max-w-4xl mx-auto'
        }
        style={projectorMode ? { backgroundColor: 'var(--bg)' } : undefined}
        data-projector-mode={projectorMode ? 'on' : 'off'}
      >
        {projectorMode && (
          <div className="max-w-5xl mx-auto mb-4 flex items-center justify-between gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
              Chế độ Trình Chiếu CLB {dailySeedMode ? `· Daily Seed ${todaySeedKey}` : ''}
            </span>
            <button
              type="button"
              onClick={toggleProjectorMode}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Thoát trình chiếu
            </button>
          </div>
        )}
        <div className={projectorMode ? 'max-w-5xl mx-auto text-lg' : ''}>
          {activeGame === 'wordle' && <WordleVocabGame {...commonProps} />}
          {activeGame === 'match_rush' && <MatchRushGame {...commonProps} />}
          {activeGame === 'word_scramble' && <WordScrambleGame {...commonProps} />}
          {activeGame === 'boss_battle' && <VocabBossBattleGame {...commonProps} />}
          {activeGame === 'word_bomb' && <WordBombGame {...commonProps} />}
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        projectorMode
          ? 'fixed inset-0 z-50 overflow-y-auto p-6 sm:p-10 space-y-5'
          : 'max-w-6xl mx-auto space-y-5'
      }
      style={projectorMode ? { backgroundColor: 'var(--bg)' } : undefined}
      data-testid="vocab-arcade-hub"
      data-projector-mode={projectorMode ? 'on' : 'off'}
      data-daily-seed={dailySeedMode ? todaySeedKey : 'off'}
    >
      {/* Compact Game Storefront Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-serif-display text-lg sm:text-xl font-semibold tracking-tight leading-none">
            Đấu Trường Game
          </h2>

          {/* Compact Level & XP Pill */}
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            title={`${rank.title} · ${rank.currentLevelXp}/${rank.nextLevelXp} XP để lên cấp ${rank.level + 1}`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--amber)' }} />
            <span className="text-xs font-extrabold whitespace-nowrap" style={{ color: 'var(--text)' }}>
              Lv.{rank.level}
            </span>
            <span className="text-[11px] font-semibold hidden md:inline" style={{ color: 'var(--text3)' }}>
              {rank.title}
            </span>
            <div className="w-14 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(8, rank.progressPct)}%`, backgroundColor: 'var(--amber)' }}
              />
            </div>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums" style={{ color: 'var(--amber-text)' }}>
              <Star className="w-3 h-3 fill-current" />
              {totalStarsEarned}/18
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          {/* Compact Inline Source Selector */}
          <div
            className="inline-flex items-center gap-1.5 rounded-xl border pl-2.5 pr-1 min-h-[36px]"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <select
              aria-label="Chọn bộ từ vựng cho game"
              value={effectiveSource}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                playArcadeSfx('pop');
              }}
              className="bg-transparent text-xs font-semibold outline-none cursor-pointer py-1.5 min-h-[34px] max-w-[180px] truncate"
              style={{ color: 'var(--text)' }}
            >
              <option value="all" disabled={personalActiveWords.length < 4}>
                Từ điển của bạn ({personalActiveWords.length})
              </option>
              <option value="due" disabled={dueCount < 4}>
                Cần ôn hôm nay ({dueCount})
              </option>
              <option value="hard" disabled={unmasteredCount < 4}>
                Chưa thuộc ({unmasteredCount})
              </option>
              <option value="curated">
                Kho TOEIC · IELTS ({CURATED_ARCADE_WORDS.length})
              </option>
              {folders.map((folder) => {
                const count = folderCounts.get(folder.id) || 0;
                return (
                  <option key={folder.id} value={`folder:${folder.id}`} disabled={count < 4}>
                    {folder.name} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Club Daily Seed & Fullscreen Projector Controls (UX-603) */}
          <button
            type="button"
            data-testid="btn-arcade-daily-seed"
            onClick={() => {
              const next = !dailySeedMode;
              setDailySeedMode(next);
              playArcadeSfx('pop');
              showToast(
                next
                  ? `Đã bật Đề Chung Hôm Nay (${todaySeedKey}) — cả CLB thi đua trên cùng 1 bộ từ!`
                  : 'Đã tắt Đề Chung Hôm Nay.',
                'default'
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 min-h-[36px] text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: dailySeedMode ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: dailySeedMode ? 'var(--accent)' : 'var(--border)',
              color: dailySeedMode ? 'var(--accent-text)' : 'var(--text2)',
            }}
            title="Cả CLB chơi cùng 1 bộ từ cố định theo ngày hôm nay"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{dailySeedMode ? `Daily Seed · ${todaySeedKey.slice(5)}` : 'Daily Seed CLB'}</span>
          </button>

          <button
            type="button"
            data-testid="btn-arcade-projector-mode"
            onClick={toggleProjectorMode}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 min-h-[36px] text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: projectorMode ? 'var(--accent)' : 'var(--card)',
              borderColor: projectorMode ? 'var(--accent)' : 'var(--border)',
              color: projectorMode ? '#fff' : 'var(--text2)',
            }}
            title="Phóng lớn toàn màn hình để chiếu lên máy chiếu lớp học/CLB"
          >
            {projectorMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{projectorMode ? 'Thoát chiếu' : 'Trình chiếu'}</span>
          </button>

          {/* Compact Daily Quests Button + Popover */}
          <div ref={questsPopoverRef} className="relative">
            <button
              type="button"
              aria-expanded={questsOpen}
              onClick={() => {
                setQuestsOpen((o) => !o);
                playArcadeSfx('pop');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 min-h-[36px] text-xs font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: questsDoneCount === 3 ? 'var(--green-soft)' : 'var(--card)',
                borderColor: questsDoneCount === 3 ? 'var(--green-border)' : 'var(--border)',
                color: questsDoneCount === 3 ? 'var(--green-text)' : 'var(--text)',
              }}
            >
              <Target
                className="w-3.5 h-3.5"
                style={{ color: questsDoneCount === 3 ? 'var(--green)' : 'var(--amber)' }}
              />
              Nhiệm vụ {questsDoneCount}/3
            </button>

            {questsOpen && (
              <div
                role="dialog"
                aria-label="Nhiệm vụ hôm nay"
                className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border p-3.5 shadow-xl z-30 space-y-2.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold" style={{ color: 'var(--text)' }}>
                    Nhiệm vụ hôm nay
                  </span>
                  <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--amber-text)' }}>
                    {profile.xp} XP
                  </span>
                </div>
                <div className="space-y-2">
                  {quests.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border p-2.5 space-y-1.5"
                      style={{
                        backgroundColor: q.done ? 'var(--green-soft)' : 'var(--bg)',
                        borderColor: q.done ? 'var(--green-border)' : 'var(--border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                          {q.done && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green)' }} />}
                          {q.label}
                        </span>
                        <span className="text-[11px] font-extrabold shrink-0 tabular-nums" style={{ color: 'var(--amber-text)' }}>
                          +{q.rewardXp} XP
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.round((q.current / q.target) * 100)}%`,
                              backgroundColor: q.done ? 'var(--green)' : 'var(--amber)',
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-bold tabular-nums" style={{ color: 'var(--text3)' }}>
                          {q.current}/{q.target}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Gentle Cozy BGM Toggle */}
          <button
            type="button"
            onClick={toggleBgm}
            title={bgmOn ? 'Tắt nhạc nền nhẹ' : 'Bật nhạc nền nhẹ'}
            aria-label={bgmOn ? 'Tắt nhạc nền nhẹ' : 'Bật nhạc nền nhẹ'}
            className="inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 min-h-[36px] min-w-[36px] text-xs font-bold cursor-pointer transition-colors"
            style={{
              backgroundColor: bgmOn ? 'var(--amber-soft)' : 'var(--card)',
              borderColor: bgmOn ? 'var(--amber-border)' : 'var(--border)',
              color: bgmOn ? 'var(--amber-text)' : 'var(--text3)',
            }}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{bgmOn ? 'Nhạc nhẹ' : 'Tắt nhạc'}</span>
          </button>

          {/* SFX Sound Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
            aria-label={muted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
            className="rounded-xl border p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center cursor-pointer transition-colors"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" style={{ color: 'var(--green)' }} />}
          </button>
        </div>
      </div>

      {/* 3x2 Full-Bleed Studio Game Cover Poster Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {ARCADE_GAMES_META.map((game, idx) => {
          const visual = GAME_COVER_VISUALS[game.id];
          const rec =
            game.id === 'air_combat'
              ? {
                  bestScore: airCombatStats.bestScore || 0,
                  bestStreak: airCombatStats.bestWave || 0,
                  gamesPlayed: airCombatStats.gamesPlayed || 0,
                }
              : scoreBoard[game.id];
          const bestScore = rec?.bestScore || 0;
          const stars = computeGameStars(game.id, bestScore);

          return (
            <div
              key={game.id}
              data-testid={`arcade-card-${game.id}`}
              role="button"
              tabIndex={0}
              onClick={() => {
                playArcadeSfx('pop');
                setActiveGame(game.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  playArcadeSfx('pop');
                  setActiveGame(game.id);
                }
              }}
              className="group relative aspect-[16/10] rounded-[22px] overflow-hidden cursor-pointer select-none transition-all duration-300 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              style={{
                backgroundColor: '#161310',
                boxShadow: '0 10px 28px -10px rgba(0, 0, 0, 0.45)',
              }}
            >
              {/* Full-Bleed Hand-Painted 2D Cartoon Game Key Art */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={visual.coverSrc}
                alt={game.title}
                loading={idx < 2 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              />

              {/* Subtle Inner Border Rim */}
              <div
                className="pointer-events-none absolute inset-0 rounded-[22px] transition-shadow duration-300"
                style={{
                  boxShadow: 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.16)',
                }}
              />

              {/* Hover Glow Edge */}
              <div
                className="pointer-events-none absolute inset-0 rounded-[22px] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  boxShadow: `inset 0 0 0 2.5px ${visual.playBg}, 0 0 28px ${visual.glowRgba}`,
                }}
              />

              {/* Top Overlay: Minimal Frosted Genre Pill & 3-Star Mastery / High Score */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <span
                  className="text-[11px] font-bold tracking-wide px-2.5 py-1 rounded-full text-white/95 backdrop-blur-md"
                  style={{
                    backgroundColor: 'rgba(15, 12, 10, 0.52)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                  }}
                >
                  {visual.genre}
                </span>

                <div className="inline-flex items-center gap-1.5">
                  {bestScore > 0 && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold tabular-nums px-2 py-1 rounded-full text-amber-300 backdrop-blur-md"
                      style={{
                        backgroundColor: 'rgba(15, 12, 10, 0.62)',
                        border: '1px solid rgba(251, 191, 36, 0.35)',
                      }}
                    >
                      <Trophy className="w-3 h-3" />
                      {bestScore.toLocaleString()}
                    </span>
                  )}
                  <span
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full backdrop-blur-md"
                    style={{
                      backgroundColor: 'rgba(15, 12, 10, 0.52)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                    }}
                    title={`Đạt ${stars}/3 sao`}
                  >
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className="w-3 h-3"
                        style={{
                          color: s <= stars ? '#FACC15' : 'rgba(255,255,255,0.32)',
                          fill: s <= stars ? '#FACC15' : 'none',
                        }}
                      />
                    ))}
                  </span>
                </div>
              </div>

              {/* Bottom Cinematic Scrim + Title & Tactile Play CTA */}
              <div
                className="absolute inset-x-0 bottom-0 pt-14 pb-3.5 px-4 flex items-end justify-between gap-3"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(12, 10, 8, 0) 0%, rgba(12, 10, 8, 0.62) 48%, rgba(12, 10, 8, 0.92) 100%)',
                }}
              >
                <div className="min-w-0">
                  <h3
                    className="text-[17px] font-extrabold tracking-tight text-white leading-tight truncate"
                    style={{ textShadow: '0 2px 8px rgba(0, 0, 0, 0.65)' }}
                  >
                    {game.title}
                  </h3>
                  <p
                    className="text-xs font-medium text-white/80 mt-0.5 truncate"
                    style={{ textShadow: '0 1px 4px rgba(0, 0, 0, 0.7)' }}
                  >
                    {visual.shortHook}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playArcadeSfx('pop');
                    setActiveGame(game.id);
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer transition-transform duration-150 group-hover:scale-105 active:translate-y-0.5"
                  style={{
                    backgroundColor: visual.playBg,
                    boxShadow: `0 3px 0 ${visual.playShadow}, 0 6px 16px rgba(0, 0, 0, 0.35)`,
                  }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Chơi
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
