'use client';

import React from 'react';
import type { PaperAnnotation } from '@/types/exam';

const HIGHLIGHT_STYLES: Record<string, { bg: string; border: string; badgeBg: string }> = {
  gold: {
    bg: 'rgba(234, 179, 8, 0.24)',
    border: '#CA8A04',
    badgeBg: '#A16207',
  },
  green: {
    bg: 'rgba(34, 197, 94, 0.22)',
    border: '#16A34A',
    badgeBg: '#15803D',
  },
  blue: {
    bg: 'rgba(59, 130, 246, 0.20)',
    border: '#2563EB',
    badgeBg: '#1D4ED8',
  },
  red: {
    bg: 'rgba(239, 68, 68, 0.18)',
    border: '#DC2626',
    badgeBg: '#B91C1C',
  },
  accent: {
    bg: 'var(--accent-soft)',
    border: 'var(--accent)',
    badgeBg: 'var(--accent)',
  },
};

interface AnnotatedTextProps {
  text: string;
  anchorId: string;
  annotations: PaperAnnotation[];
  userHighlightColor?: 'gold' | 'green' | 'blue' | 'pink' | null;
  interactiveWords?: boolean;
  onWordClick?: (word: string, sentence: string) => void;
  className?: string;
}

function renderClickableWords(
  segment: string,
  fullSentence: string,
  interactive: boolean,
  onWordClick?: (word: string, sentence: string) => void
): React.ReactNode {
  if (!interactive || !onWordClick) return segment;
  const parts = segment.split(/([A-Za-z][A-Za-z'-]{2,})/g);
  return parts.map((part, idx) => {
    if (/^[A-Za-z][A-Za-z'-]{2,}$/.test(part)) {
      return (
        <span
          key={idx}
          onClick={(e) => {
            e.stopPropagation();
            onWordClick(part, fullSentence);
          }}
          className="cursor-pointer rounded px-0.5 transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          title={`Tra & lưu "${part}" vào WordNest`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Renders an anchored sentence (`data-anchor-id`) with live teacher annotations
 * (brush highlight + floating label, solid/wavy trap underline) and optional user highlight.
 */
export function AnnotatedText({
  text,
  anchorId,
  annotations,
  userHighlightColor,
  interactiveWords = false,
  onWordClick,
  className = '',
}: AnnotatedTextProps) {
  const mine = annotations.filter(
    (a) => a.anchorId === anchorId && (a.kind === 'highlight' || a.kind === 'underline')
  );

  // Pick strongest active annotation for this sentence (highlight first, then underline)
  const primary = mine.find((a) => a.kind === 'highlight') || mine[0];

  const userBg =
    userHighlightColor === 'gold'
      ? 'rgba(250, 204, 21, 0.25)'
      : userHighlightColor === 'green'
        ? 'rgba(74, 222, 128, 0.24)'
        : userHighlightColor === 'blue'
          ? 'rgba(96, 165, 250, 0.24)'
          : userHighlightColor === 'pink'
            ? 'rgba(244, 114, 182, 0.24)'
            : undefined;

  if (!primary) {
    return (
      <span
        data-anchor-id={anchorId}
        className={`rounded transition-colors ${className}`}
        style={userBg ? { backgroundColor: userBg, padding: '0 2px' } : undefined}
      >
        {renderClickableWords(text, text, interactiveWords, onWordClick)}
      </span>
    );
  }

  const palette = HIGHLIGHT_STYLES[primary.color] || HIGHLIGHT_STYLES.gold;
  const quote = (primary.quote || '').trim();
  const matchIdx = quote ? text.toLowerCase().indexOf(quote.toLowerCase()) : -1;

  const renderMarked = (chunk: string) => {
    if (primary.kind === 'underline') {
      const uColor =
        primary.color === 'red'
          ? '#DC2626'
          : primary.color === 'blue'
            ? '#2563EB'
            : 'var(--accent)';
      return (
        <span
          className="font-medium rounded-sm px-0.5"
          style={{
            textDecorationLine: 'underline',
            textDecorationStyle: primary.style === 'solid' ? 'solid' : 'wavy',
            textDecorationColor: uColor,
            textDecorationThickness: '2px',
            textUnderlineOffset: '4px',
          }}
        >
          {renderClickableWords(chunk, text, interactiveWords, onWordClick)}
        </span>
      );
    }

    return (
      <mark
        className="rounded-md px-1 py-0.5 text-inherit relative inline"
        style={{
          backgroundColor: palette.bg,
          boxShadow: `inset 0 -2px 0 ${palette.border}`,
        }}
      >
        {renderClickableWords(chunk, text, interactiveWords, onWordClick)}
        {primary.label && (
          <span
            className="ml-1.5 align-middle inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white leading-none"
            style={{ backgroundColor: palette.badgeBg }}
          >
            {primary.label}
          </span>
        )}
      </mark>
    );
  };

  if (matchIdx === -1) {
    // Fallback: mark the entire anchored sentence cleanly if quote phrasing differed slightly
    return (
      <span data-anchor-id={anchorId} className={className}>
        {renderMarked(text)}
      </span>
    );
  }

  const before = text.slice(0, matchIdx);
  const matched = text.slice(matchIdx, matchIdx + quote.length);
  const after = text.slice(matchIdx + quote.length);

  return (
    <span
      data-anchor-id={anchorId}
      className={className}
      style={userBg ? { backgroundColor: userBg } : undefined}
    >
      {renderClickableWords(before, text, interactiveWords, onWordClick)}
      {renderMarked(matched)}
      {renderClickableWords(after, text, interactiveWords, onWordClick)}
    </span>
  );
}
