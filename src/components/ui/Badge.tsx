'use client';

import React from 'react';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'locked'
  | 'teal'
  | 'indigo'
  | 'rose'
  | 'sky'
  | 'wood';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
}

const TONE_STYLES: Record<BadgeTone, React.CSSProperties> = {
  neutral: {
    backgroundColor: 'var(--bg2)',
    borderColor: 'var(--border)',
    color: 'var(--text2)',
  },
  accent: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--zone-border)',
    color: 'var(--accent-text)',
  },
  success: {
    backgroundColor: 'var(--green-soft)',
    borderColor: 'var(--green-border)',
    color: 'var(--green-text)',
  },
  warning: {
    backgroundColor: 'var(--amber-soft)',
    borderColor: 'var(--amber-border)',
    color: 'var(--amber-text)',
  },
  danger: {
    backgroundColor: 'var(--red-soft)',
    borderColor: 'var(--red-border)',
    color: 'var(--red-text)',
  },
  info: {
    backgroundColor: 'var(--blue-soft)',
    borderColor: 'var(--blue-border)',
    color: 'var(--blue-text)',
  },
  locked: {
    backgroundColor: 'var(--locked-bg)',
    borderColor: 'var(--locked-border)',
    color: 'var(--locked-text)',
  },
  teal: {
    backgroundColor: 'var(--teal-soft)',
    borderColor: 'var(--teal-border)',
    color: 'var(--teal-text)',
  },
  indigo: {
    backgroundColor: 'var(--indigo-soft)',
    borderColor: 'var(--indigo-border)',
    color: 'var(--indigo-text)',
  },
  rose: {
    backgroundColor: 'var(--rose-soft)',
    borderColor: 'var(--rose-border)',
    color: 'var(--rose-text)',
  },
  sky: {
    backgroundColor: 'var(--sky-soft)',
    borderColor: 'var(--sky-border)',
    color: 'var(--sky-text)',
  },
  wood: {
    backgroundColor: 'var(--wood-soft)',
    borderColor: 'var(--border2)',
    color: 'var(--wood)',
  },
};

export function Badge({
  tone = 'neutral',
  size = 'sm',
  icon,
  className = '',
  style,
  children,
  ...rest
}: BadgeProps) {
  const sizeClass =
    size === 'md'
      ? 'px-2.5 py-0.5 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[11px] gap-1';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold leading-tight shrink-0 ${sizeClass} ${className}`}
      style={{
        ...TONE_STYLES[tone],
        ...style,
      }}
      {...rest}
    >
      {icon}
      {children}
    </span>
  );
}
