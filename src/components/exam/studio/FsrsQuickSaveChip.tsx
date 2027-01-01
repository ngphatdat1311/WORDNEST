'use client';

import React from 'react';
import { BookmarkCheck, BookmarkPlus, Loader2 } from 'lucide-react';

interface FsrsQuickSaveChipProps {
  word: string;
  shortMeaning?: string;
  title?: string;
  isSaved: boolean;
  isSaving?: boolean;
  onSave: () => void;
  testId?: string;
  variant?: 'tier1' | 'tier2';
  className?: string;
}

/**
 * Shared 1-tap FSRS v5 vocabulary save chip used across both Tier 1
 * (QuickExplanationCard) and Tier 2 (TutorChatMessagesList).
 * States: `+ Lưu "word"` -> `Đang lấy IPA...` -> `✓ word · Ôn FSRS sau 1 ngày`.
 */
export const FsrsQuickSaveChip = React.memo(function FsrsQuickSaveChip({
  word,
  shortMeaning,
  title,
  isSaved,
  isSaving = false,
  onSave,
  testId,
  variant = 'tier2',
  className = '',
}: FsrsQuickSaveChipProps) {
  const isDisabled = isSaving || (variant === 'tier1' && isSaved);

  return (
    <button
      type="button"
      data-testid={testId}
      disabled={isDisabled}
      onClick={onSave}
      title={title || (isSaved ? `${word} đã vào hàng đợi ôn FSRS v5` : `Lưu "${word}" vào Sổ từ FSRS v5`)}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[36px] sm:min-h-[32px] ${
        variant === 'tier1' ? 'rounded-lg' : 'rounded-full'
      } border text-[11px] font-semibold transition-opacity cursor-pointer disabled:cursor-default hover:opacity-85 disabled:opacity-80 ${className}`.trim()}
      style={{
        backgroundColor: isSaved ? 'var(--green-soft)' : 'var(--card)',
        borderColor: isSaved
          ? 'var(--green-border)'
          : variant === 'tier1'
            ? 'var(--border)'
            : 'var(--zone-border)',
        color: isSaved
          ? 'var(--green-text)'
          : variant === 'tier1'
            ? 'var(--text)'
            : 'var(--accent-text)',
      }}
    >
      {isSaving ? (
        <Loader2 className="w-3 h-3 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
      ) : isSaved ? (
        <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <BookmarkPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {isSaving
          ? 'Đang lấy IPA...'
          : isSaved
            ? `✓ ${word} · Ôn FSRS sau 1 ngày`
            : shortMeaning
              ? `+ Lưu "${word}" (${shortMeaning})`
              : `+ Lưu "${word}"`}
      </span>
    </button>
  );
});
