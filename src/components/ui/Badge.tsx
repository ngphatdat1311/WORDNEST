'use client';

import React from 'react';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'locked';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
}

const TONE_STYLES: Record<BadgeTone, React.CSSProperties> = {
  neutral: {
    backgroundColor: 'var(--bg)',
    borderColor: 'var(--border)',
    color: 'var(--text3)',
  },
  accent: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--accent)',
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
      ? 'px-2.5 py-0.5 text-[11px] gap-1.5'
      : 'px-2 py-0.5 text-[10px] gap-1';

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
