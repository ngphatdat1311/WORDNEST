'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import {
  CURATED_ARCADE_WORDS,
  isSingleAlphaWord,
  maskWordInExample,
  scrambleWordLetters,
} from '@/lib/vocab-arcade';
import type { WordItem } from '@/types/wordnest';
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
    return valid.length >= 4 ? valid : CURATED_ARCADE_WORDS.filter((w) => isSingleAlphaWord(w.word, 4, 10));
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

  const currentWord = deck[roundIdx] || pool[0];
  const targetUpper = currentWord.word.trim().toUpperCase();

  const tiles: TileItem[] = useMemo(() => {
    const letters = scrambleWordLetters(targetUpper, (roundIdx + 1) * 37 + shuffleSeed * 13);
    return letters.map((letter, idx) => ({ id: idx, letter }));
  }, [targetUpper, roundIdx, shuffleSeed]);

  const answerText = useMemo(
    () =>
      pickedIds
        .map((id) => tiles.find((t) => t.id === id)?.letter || '')
        .join(''),
    [pickedIds, tiles]
  );

  const advanceRound = useCallback(
    (nextScore: number, nextBestCombo: number) => {
      if (roundIdx + 1 >= TOTAL_ROUNDS) {
        setFinished(true);
        onGameComplete(nextScore, nextBestCombo);
        try {
          confetti({ particleCount: 65, spread: 70, origin: { y: 0.65 } });
        } catch {
          // ignore
        }
      } else {
        setRoundIdx((r) => r + 1);
        setPickedIds([]);
        setHintsUsed(0);
        setFeedback('idle');
        setSavedNotice(false);
      }
    },
    [roundIdx, onGameComplete]
  );

  const evaluateAnswer = useCallback(
    (nextPicked: number[]) => {
      if (nextPicked.length !== targetUpper.length) return;
      const formed = nextPicked
        .map((id) => tiles.find((t) => t.id === id)?.letter || '')
        .join('');
      if (formed === targetUpper) {
        const nextCombo = combo + 1;
        const nextBest = Math.max(bestCombo, nextCombo);
        const earned = Math.max(30, 80 + nextCombo * 15 - hintsUsed * 15);
        const nextScore = score + earned;
        setCombo(nextCombo);
        setBestCombo(nextBest);
        setScore(nextScore);
        setSolvedCount((c) => c + 1);
        setFeedback('correct');
        playChime('success');
        speakEnglish(currentWord.word);
        onWordResult(currentWord, true);
      } else {
        setCombo(0);
        setFeedback('wrong');
        playChime('error');
        vibrateLight(25);
        setTimeout(() => {
          setPickedIds([]);
          setFeedback('idle');
        }, 480);
      }
    },
    [targetUpper, tiles, combo, bestCombo, hintsUsed, score, currentWord, onWordResult]
  );

  const handlePickTile = useCallback(
    (tileId: number) => {
      if (feedback !== 'idle' || pickedIds.includes(tileId)) return;
      const next = [...pickedIds, tileId];
      setPickedIds(next);
      vibrateLight(8);
      evaluateAnswer(next);
    },
    [feedback, pickedIds, evaluateAnswer]
  );

  const handleRemoveSlot = useCallback(
    (slotIdx: number) => {
      if (feedback !== 'idle') return;
      setPickedIds((prev) => prev.filter((_, idx) => idx !== slotIdx));
    },
    [feedback]
  );

  const handleHint = useCallback(() => {
    if (feedback !== 'idle') return;
    // Find first slot that doesn't match targetUpper yet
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
    setHintsUsed((h) => h + 1);
    setPickedIds(next);
    vibrateLight(10);
    evaluateAnswer(next);
  }, [feedback, pickedIds, tiles, targetUpper, evaluateAnswer]);

  const handleSkip = () => {
    if (feedback !== 'idle') return;
    setCombo(0);
    setFeedback('skipped');
    speakEnglish(currentWord.word);
    onWordResult(currentWord, false);
  };

  const handleRestart = () => {
    setDeck(buildDeck());
    setRoundIdx(0);
    setPickedIds([]);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setSolvedCount(0);
    setHintsUsed(0);
    setFeedback('idle');
    setFinished(false);
    setSavedNotice(false);
  };

  // Physical keyboard typing support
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
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        const up = e.key.toUpperCase();
        const avail = tiles.find((t) => t.letter === up && !pickedIds.includes(t.id));
        if (avail) {
          e.preventDefault();
          handlePickTile(avail.id);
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
    <div className="space-y-4">
      {/* Top Bar */}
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
              <Puzzle className="w-4 h-4" style={{ color: '#4F5D95' }} />
              Xếp Chữ Phá Đảo
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Vòng {Math.min(roundIdx + 1, TOTAL_ROUNDS)}/{TOTAL_ROUNDS} · Bấm gạch chữ hoặc gõ trực tiếp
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

      {/* Progress bar */}
      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${((roundIdx + (finished ? 1 : 0)) / TOTAL_ROUNDS) * 100}%`,
            backgroundColor: '#4F5D95',
          }}
        />
      </div>

      {!finished ? (
        <div
          className="rounded-2xl border p-5 sm:p-6 space-y-6"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {/* Clue Card */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {currentWord.type || 'vocab'} · {targetUpper.length} chữ cái
              </span>
              {currentWord.phonetic && (
                <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                  {currentWord.phonetic}
                </span>
              )}
            </div>
            <div className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text)' }}>
              {currentWord.meaning}
            </div>
            {maskedEx && (
              <p className="text-xs sm:text-sm italic max-w-lg mx-auto" style={{ color: 'var(--text2)' }}>
                “{maskedEx}”
              </p>
            )}
          </div>

          {/* Answer Slots */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
            {Array.from({ length: targetUpper.length }, (_, idx) => {
              const ch = answerText[idx] || '';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => ch && handleRemoveSlot(idx)}
                  className="w-10 h-11 sm:w-12 sm:h-13 rounded-xl border-2 font-bold text-lg sm:text-xl inline-flex items-center justify-center transition-all cursor-pointer"
                  style={{
                    backgroundColor:
                      feedback === 'correct'
                        ? 'var(--green-soft)'
                        : feedback === 'wrong'
                          ? 'rgba(220,38,38,0.12)'
                          : ch
                            ? 'var(--accent-soft)'
                            : 'var(--bg)',
                    borderColor:
                      feedback === 'correct'
                        ? '#2E7D5B'
                        : feedback === 'wrong'
                          ? '#DC2626'
                          : ch
                            ? 'var(--accent)'
                            : 'var(--border)',
                    color: feedback === 'correct' ? '#2E7D5B' : 'var(--text)',
                  }}
                >
                  {feedback === 'skipped' ? targetUpper[idx] : ch}
                </button>
              );
            })}
          </div>

          {/* Scrambled Letter Tiles */}
          <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
            {tiles.map((tile) => {
              const used = pickedIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used || feedback !== 'idle'}
                  onClick={() => handlePickTile(tile.id)}
                  className="w-11 h-12 sm:w-12 sm:h-13 rounded-xl border-2 font-bold text-base sm:text-lg inline-flex items-center justify-center cursor-pointer transition-all active:scale-95 disabled:opacity-25 disabled:cursor-default shadow-xs"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {tile.letter}
                </button>
              );
            })}
          </div>

          {/* Controls OR Next Banner */}
          {feedback === 'idle' || feedback === 'wrong' ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => speakEnglish(currentWord.word)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Nghe phát âm
              </button>
              <button
                type="button"
                onClick={() => setShuffleSeed((s) => s + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Shuffle className="w-3.5 h-3.5" />
                Xáo chữ
              </button>
              <button
                type="button"
                onClick={handleHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--amber-soft)', borderColor: 'var(--border)', color: 'var(--amber-text)' }}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Gợi ý 1 chữ
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
              >
                <SkipForward className="w-3.5 h-3.5" />
                Xem đáp án
              </button>
            </div>
          ) : (
            <div
              className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: feedback === 'correct' ? 'var(--green-soft)' : 'var(--amber-soft)',
                borderColor: feedback === 'correct' ? 'var(--green-border)' : 'var(--gold)',
              }}
            >
              <div className="space-y-0.5">
                <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                  {feedback === 'correct'
                    ? `Chuẩn xác! “${currentWord.word}”`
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
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Lưu từ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => advanceRound(score, bestCombo)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
                >
                  {roundIdx + 1 >= TOTAL_ROUNDS ? 'Xem tổng kết' : 'Từ tiếp theo (Enter)'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl border p-8 text-center space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Trophy className="w-10 h-10 mx-auto" style={{ color: 'var(--gold)' }} />
          <h3 className="text-xl font-bold">Hoàn thành {TOTAL_ROUNDS} vòng Xếp Chữ!</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>{score}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Tổng điểm</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums">{solvedCount}/{TOTAL_ROUNDS}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Giải thành công</div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-lg font-bold tabular-nums" style={{ color: '#D97706' }}>x{bestCombo}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>Chuỗi dài nhất</div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Chơi lượt mới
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
