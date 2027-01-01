'use client';

import React, { useEffect, useState } from 'react';

interface TutorThinkingIndicatorProps {
  questionNumber?: number;
  userChoice?: string;
  className?: string;
}

/**
 * Progressive Thinking Indicator (Cô My Flagship v2):
 * Replaces static spinners with a calm 3-dot breathing rhythm (--tutor-accent)
 * and time-staged status labels (0ms -> 600ms -> 2000ms).
 */
export const TutorThinkingIndicator = React.memo(function TutorThinkingIndicator({
  questionNumber,
  userChoice,
  className = '',
}: TutorThinkingIndicatorProps) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage(1), 600);
    const t2 = window.setTimeout(() => setStage(2), 2000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [questionNumber, userChoice]);

  const cleanChoice = (userChoice || '').trim().toUpperCase();
  const stage0Label = questionNumber
    ? cleanChoice
      ? `Cô My đang soi Câu ${questionNumber} & đáp án (${cleanChoice}) bạn chọn...`
      : `Cô My đang soi Câu ${questionNumber}...`
    : 'Cô My đang soi câu hỏi...';

  const label =
    stage === 0
      ? stage0Label
      : stage === 1
        ? 'Đang đối chiếu dẫn chứng & bẫy đề...'
        : 'Đang soạn lời giải trọng tâm...';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tutor-thinking-indicator"
      className={`flex justify-start ${className}`.trim()}
    >
      <div
        className="rounded-2xl rounded-tl-md px-3.5 py-2.5 text-xs border border-l-[3px] inline-flex items-center gap-2.5 max-w-full"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--zone-border)',
          borderLeftColor: 'var(--tutor-accent, var(--accent))',
          color: 'var(--text2)',
        }}
      >
        <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
          <span
            className="w-1.5 h-1.5 rounded-full motion-safe:animate-pulse"
            style={{
              backgroundColor: 'var(--tutor-accent, var(--accent))',
              animationDelay: '0ms',
              animationDuration: '1200ms',
            }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full motion-safe:animate-pulse"
            style={{
              backgroundColor: 'var(--tutor-accent, var(--accent))',
              animationDelay: '220ms',
              animationDuration: '1200ms',
            }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full motion-safe:animate-pulse"
            style={{
              backgroundColor: 'var(--tutor-accent, var(--accent))',
              animationDelay: '440ms',
              animationDuration: '1200ms',
            }}
          />
        </span>
        <span className="font-medium leading-snug">{label}</span>
      </div>
    </div>
  );
});

interface InlineSpeakingBarProps {
  label?: string;
  compact?: boolean;
  bars?: 3 | 4;
  inverted?: boolean;
  className?: string;
}

const BAR_SPECS_4 = [
  { heightClass: 'h-2', delay: '0ms' },
  { heightClass: 'h-3.5', delay: '140ms' },
  { heightClass: 'h-2.5', delay: '280ms' },
  { heightClass: 'h-3', delay: '420ms' },
] as const;

const BAR_SPECS_3 = [
  { heightClass: 'h-2', delay: '0ms' },
  { heightClass: 'h-3', delay: '160ms' },
  { heightClass: 'h-2.5', delay: '320ms' },
] as const;

/**
 * GPU-accelerated Mini Equalizer (3 or 4 bars) respecting prefers-reduced-motion.
 * Used both inside voice playback buttons (`compact`) and in place of the legacy
 * placeholder text when voice starts before streamed text arrives.
 */
export const InlineSpeakingBar = React.memo(function InlineSpeakingBar({
  label = 'Cô My đang giảng...',
  compact = false,
  bars = 4,
  inverted = false,
  className = '',
}: InlineSpeakingBarProps) {
  const specs = bars === 3 ? BAR_SPECS_3 : BAR_SPECS_4;
  const barColor = inverted ? 'currentColor' : 'var(--tutor-accent, var(--accent))';

  const equalizer = (
    <span
      className="inline-flex items-end gap-[2px] h-3.5 shrink-0"
      aria-hidden="true"
    >
      {specs.map((bar, idx) => (
        <span
          key={idx}
          className={`w-[2.5px] rounded-full ${bar.heightClass} motion-safe:animate-pulse`}
          style={{
            backgroundColor: barColor,
            animationDelay: bar.delay,
            animationDuration: '900ms',
          }}
        />
      ))}
    </span>
  );

  if (compact) {
    return <span className={`inline-flex items-center ${className}`.trim()}>{equalizer}</span>;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tutor-inline-speaking-bar"
      className={`inline-flex items-center gap-2 py-1 text-xs font-medium ${className}`.trim()}
      style={{ color: 'var(--tutor-accent, var(--accent-text))' }}
    >
      {equalizer}
      <span>{label}</span>
    </div>
  );
});
