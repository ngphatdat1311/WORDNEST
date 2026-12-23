'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  Bomb,
  BookOpen,
  ChevronRight,
  Clock,
  Flame,
  FolderOpen,
  Gamepad2,
  Puzzle,
  Rocket,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { isSrsDue } from '@/lib/srs';
import {
  ARCADE_GAMES_META,
  type ArcadeGameId,
  type ArcadeScoreBoard,
  CURATED_ARCADE_WORDS,
  loadArcadeScoreBoard,
  recordArcadeScore,
} from '@/lib/vocab-arcade';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { WordItem } from '@/types/wordnest';
import { AirCombatView } from './AirCombatView';
import { MatchRushGame } from './game/MatchRushGame';
import { VocabBossBattleGame } from './game/VocabBossBattleGame';
import { WordBombGame } from './game/WordBombGame';
import { WordleVocabGame } from './game/WordleVocabGame';
import { WordScrambleGame } from './game/WordScrambleGame';

const GAME_ICONS: Record<ArcadeGameId, React.ComponentType<{ className?: string }>> = {
  wordle: Sparkles,
  match_rush: Zap,
  word_scramble: Puzzle,
  boss_battle: Swords,
  word_bomb: Bomb,
  air_combat: Rocket,
};

export function VocabArcadeView() {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const airCombatStats = useWordNestStore((s) => s.airCombatStats);
  const recordSpellingResult = useWordNestStore((s) => s.recordSpellingResult);
  const recordActivity = useWordNestStore((s) => s.recordActivity);
  const addWord = useWordNestStore((s) => s.addWord);
  const showToast = useWordNestStore((s) => s.showToast);

  const [activeGame, setActiveGame] = useState<ArcadeGameId | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string>('auto');
  const [scoreBoard, setScoreBoard] = useState<ArcadeScoreBoard>(() => loadArcadeScoreBoard());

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
    if (effectiveSource === 'curated') {
      return { list: CURATED_ARCADE_WORDS, isCurated: true };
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
  }, [effectiveSource, personalActiveWords]);

  const handleWordResult = useCallback(
    (word: WordItem, correct: boolean) => {
      if (!word.id.startsWith('arcade_')) {
        recordSpellingResult(word.id, correct);
      } else {
        recordActivity();
      }
    },
    [recordSpellingResult, recordActivity]
  );

  const handleGameComplete = useCallback(
    (gameId: ArcadeGameId, score: number, streak: number) => {
      const prevBest = scoreBoard[gameId]?.bestScore || 0;
      const updated = recordArcadeScore(gameId, score, streak);
      setScoreBoard(updated);
      recordActivity();
      if (score > prevBest && score > 0) {
        const meta = ARCADE_GAMES_META.find((g) => g.id === gameId);
        showToast(`Kỷ lục mới ở ${meta?.title || 'Game'}: ${score} điểm!`, 'success');
      }
    },
    [scoreBoard, recordActivity, showToast]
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

  const totalBestScore = useMemo(() => {
    let total = airCombatStats.bestScore || 0;
    for (const g of ARCADE_GAMES_META) {
      if (g.id === 'air_combat') continue;
      total += scoreBoard[g.id]?.bestScore || 0;
    }
    return total;
  }, [scoreBoard, airCombatStats.bestScore]);

  const totalSessionsPlayed = useMemo(() => {
    let total = airCombatStats.gamesPlayed || 0;
    for (const g of ARCADE_GAMES_META) {
      if (g.id === 'air_combat') continue;
      total += scoreBoard[g.id]?.gamesPlayed || 0;
    }
    return total;
  }, [scoreBoard, airCombatStats.gamesPlayed]);

  // Render active game view
  if (activeGame === 'air_combat') {
    return <AirCombatView onBackToHub={() => setActiveGame(null)} />;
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
      <div className="max-w-4xl mx-auto">
        {activeGame === 'wordle' && <WordleVocabGame {...commonProps} />}
        {activeGame === 'match_rush' && <MatchRushGame {...commonProps} />}
        {activeGame === 'word_scramble' && <WordScrambleGame {...commonProps} />}
        {activeGame === 'boss_battle' && <VocabBossBattleGame {...commonProps} />}
        {activeGame === 'word_bomb' && <WordBombGame {...commonProps} />}
      </div>
    );
  }

  // Main 6-Game Arcade Hub
  return (
    <div className="max-w-5xl mx-auto space-y-5" data-testid="vocab-arcade-hub">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--accent-text)' }}>
            <Gamepad2 className="w-3.5 h-3.5" />
            WordNest Arcade · 6 Tựa Game Học Từ Vựng
          </div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Đấu Trường Game Từ Vựng
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text3)' }}>
            Luyện nhớ sâu qua 6 chế độ chơi thịnh hành nhất — mọi lượt chơi đều tự động cập nhật tiến độ FSRS & chuỗi Streak của bạn.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="rounded-xl border px-3.5 py-2 flex items-center gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Trophy className="w-4 h-4" style={{ color: 'var(--gold)' }} />
            <div>
              <div className="text-xs font-extrabold tabular-nums leading-none">{totalBestScore}</div>
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--text3)' }}>Tổng kỷ lục</div>
            </div>
          </div>
          <div
            className="rounded-xl border px-3.5 py-2 flex items-center gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <Flame className="w-4 h-4" style={{ color: '#D97706' }} />
            <div>
              <div className="text-xs font-extrabold tabular-nums leading-none">{totalSessionsPlayed}</div>
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--text3)' }}>Ván đã chơi</div>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Vocabulary Source Selector */}
      <div
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
            <FolderOpen className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Nguồn từ vựng cho cả 6 game ({selectedWords.list.length} từ đang nạp)
          </div>
          {selectedWords.isCurated && (
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
            >
              Đang dùng Kho mẫu 60 từ TOEIC · IELTS (có nút Lưu về từ điển)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Từ điển của bạn (${personalActiveWords.length})`, disabled: personalActiveWords.length < 4 },
            { id: 'due', label: `Đến hạn SRS (${dueCount})`, disabled: dueCount < 4 },
            { id: 'hard', label: `Chưa thuộc (${unmasteredCount})`, disabled: unmasteredCount < 4 },
            { id: 'curated', label: `Kho mẫu TOEIC · IELTS (${CURATED_ARCADE_WORDS.length})`, disabled: false },
          ].map((opt) => {
            const active = effectiveSource === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={opt.disabled}
                onClick={() => setSourceFilter(opt.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#FFFFFF' : 'var(--text2)',
                }}
              >
                {opt.label}
              </button>
            );
          })}

          {folders.map((folder) => {
            const count = folderCounts.get(folder.id) || 0;
            const fid = `folder:${folder.id}`;
            const active = effectiveSource === fid;
            return (
              <button
                key={folder.id}
                type="button"
                disabled={count < 4}
                onClick={() => setSourceFilter(fid)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#FFFFFF' : 'var(--text2)',
                }}
              >
                {folder.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* 3x2 Responsive Game Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ARCADE_GAMES_META.map((game) => {
          const Icon = GAME_ICONS[game.id];
          const rec =
            game.id === 'air_combat'
              ? {
                  bestScore: airCombatStats.bestScore || 0,
                  bestStreak: airCombatStats.bestWave || 0,
                  gamesPlayed: airCombatStats.gamesPlayed || 0,
                }
              : scoreBoard[game.id];

          return (
            <div
              key={game.id}
              data-testid={`arcade-card-${game.id}`}
              onClick={() => setActiveGame(game.id)}
              className="group rounded-2xl border p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                    style={{ backgroundColor: game.softBg, color: game.accentHex }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: game.softBg, color: game.accentHex }}
                  >
                    {game.trendBadge}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold tracking-tight" style={{ color: 'var(--text)' }}>
                    {game.title}
                  </h3>
                  <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text2)' }}>
                    {game.tagline}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-lg border"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    <BookOpen className="w-3 h-3" />
                    {game.skillFocus}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-lg border"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                  >
                    <Clock className="w-3 h-3" />
                    {game.durationLabel}
                  </span>
                </div>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text3)' }}>
                  {rec && rec.bestScore > 0 ? (
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--text2)' }}>
                      <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                      Kỷ lục: <strong>{rec.bestScore}</strong>
                    </span>
                  ) : (
                    <span>Chưa có kỷ lục</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveGame(game.id);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-opacity group-hover:opacity-95"
                  style={{ backgroundColor: game.accentHex, color: '#FFFFFF' }}
                >
                  Chơi ngay
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
