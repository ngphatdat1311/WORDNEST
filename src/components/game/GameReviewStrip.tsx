'use client';

import React, { useState } from 'react';
import { BookmarkPlus, Check, Star, Volume2 } from 'lucide-react';
import { duckArcadeBgmTemporarily, playArcadeSfx } from '@/lib/arcade-sfx';
import { speakEnglish } from '@/lib/speech';
import type { WordItem } from '@/types/wordnest';

interface GameReviewStripProps {
  stars: 0 | 1 | 2 | 3;
  xpEarned: number;
  missedWords: WordItem[];
  practicedWords?: WordItem[];
  onSaveWord?: (word: WordItem) => void;
}

/**
 * Compact post-game mastery strip: shows 1–3 Star rating, +XP earned,
 * and instant 1-click pronunciation + save review for missed words
 * so every game session builds real, lasting vocabulary retention.
 */
export function GameReviewStrip({
  stars,
  xpEarned,
  missedWords,
  practicedWords = [],
  onSaveWord,
}: GameReviewStripProps) {
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  // Deduplicate by word ID
  const dedupe = (list: WordItem[]) => {
    const seen = new Set<string>();
    const out: WordItem[] = [];
    for (const w of list) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      out.push(w);
    }
    return out;
  };

  const missed = dedupe(missedWords).slice(0, 6);
  const reviewList = missed.length > 0 ? missed : dedupe(practicedWords).slice(0, 4);
  const isMistakeMode = missed.length > 0;

  return (
    <div className="space-y-3 pt-1">
      {/* 3-Star Mastery Rating & XP Badge */}
      <div className="flex flex-col items-center gap-1.5">
        <div className="inline-flex items-center gap-1.5">
          {[1, 2, 3].map((idx) => {
            const lit = idx <= stars;
            return (
              <Star
                key={idx}
                className={`w-7 h-7 transition-transform ${lit ? 'scale-110' : 'opacity-25'}`}
                style={{
                  color: lit ? '#F59E0B' : 'var(--text3)',
                  fill: lit ? '#FACC15' : 'none',
                }}
              />
            );
          })}
        </div>
        {xpEarned > 0 && (
          <span
            className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
          >
            +{xpEarned} XP Đấu Trường
          </span>
        )}
      </div>

      {/* Instant Micro-Review of Missed / Practiced Words */}
      {reviewList.length > 0 && (
        <div
          className="rounded-xl border p-3.5 text-left space-y-2 max-w-lg mx-auto"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold" style={{ color: isMistakeMode ? 'var(--red-text)' : 'var(--accent-text)' }}>
              {isMistakeMode
                ? `Ôn nhanh ${missed.length} từ vừa vấp để nhớ sâu`
                : `Từ vừa luyện xong (${reviewList.length})`}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
              Bấm loa để nghe chuẩn
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {reviewList.map((w) => {
              const canSave = w.id.startsWith('arcade_') && Boolean(onSaveWord);
              const isSaved = Boolean(savedIds[w.id]);
              return (
                <div
                  key={w.id}
                  className="py-2 first:pt-0.5 last:pb-0 flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                        {w.word}
                      </span>
                      {w.phonetic && (
                        <span className="text-[11px] font-mono" style={{ color: 'var(--text3)' }}>
                          {w.phonetic}
                        </span>
                      )}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--text2)' }}>
                      {w.meaning}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        duckArcadeBgmTemporarily(1200);
                        speakEnglish(w.word);
                      }}
                      title={`Nghe phát âm ${w.word}`}
                      aria-label={`Nghe phát âm ${w.word}`}
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    {canSave && (
                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={() => {
                          onSaveWord?.(w);
                          playArcadeSfx('coin', 2);
                          setSavedIds((prev) => ({ ...prev, [w.id]: true }));
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: isSaved ? 'var(--green-soft)' : 'var(--card)',
                          borderColor: isSaved ? 'var(--green-border)' : 'var(--border)',
                          color: isSaved ? 'var(--green-text)' : 'var(--text2)',
                        }}
                      >
                        {isSaved ? <Check className="w-3 h-3" /> : <BookmarkPlus className="w-3 h-3" />}
                        {isSaved ? 'Đã lưu' : 'Lưu'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
