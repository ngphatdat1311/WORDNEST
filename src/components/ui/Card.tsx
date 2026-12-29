'use client';

import React from 'react';

export type CardSurface = 'default' | 'subtle' | 'elevated' | 'accent' | 'locked' | 'tint';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
export type CardAccentTop = 'accent' | 'success' | 'wood' | 'indigo' | 'rose' | 'sky' | 'amber' | 'teal';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  surface?: CardSurface;
  padding?: CardPadding;
  accentTop?: CardAccentTop;
  interactive?: boolean;
}

const SURFACE_STYLES: Record<CardSurface, React.CSSProperties> = {
  default: {
    backgroundColor: 'var(--card)',
    borderColor: 'var(--border)',
    boxShadow: 'var(--shadow-sm)',
  },
  subtle: {
    backgroundColor: 'var(--surface-subtle)',
    borderColor: 'var(--border)',
  },
  elevated: {
    backgroundColor: 'var(--surface-elevated)',
    borderColor: 'var(--border)',
    boxShadow: 'var(--shadow)',
  },
  accent: {
    backgroundColor: 'var(--accent-soft)',
    borderColor: 'var(--zone-border)',
  },
  tint: {
    backgroundColor: 'var(--zone-tint)',
    borderColor: 'var(--zone-border)',
  },
  locked: {
    backgroundColor: 'var(--locked-bg)',
    borderColor: 'var(--locked-border)',
  },
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3.5 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

const ACCENT_TOP_COLOR: Record<CardAccentTop, string> = {
  accent: 'var(--accent)',
  success: 'var(--green)',
  wood: 'var(--wood)',
  indigo: 'var(--indigo)',
  rose: 'var(--rose)',
  sky: 'var(--sky)',
  amber: 'var(--amber)',
  teal: 'var(--teal)',
};

export function Card({
  as: Tag = 'section',
  surface = 'default',
  padding = 'md',
  accentTop,
  interactive = false,
  className = '',
  style,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={`rounded-[var(--radius-card)] border overflow-hidden ${
        interactive ? 'wn-interactive-card' : ''
      } ${accentTop ? '' : PADDING_CLASSES[padding]} ${className}`}
      style={{
        ...SURFACE_STYLES[surface],
        ...style,
      }}
      {...rest}
    >
      {accentTop ? (
        <>
          <div className="h-1 w-full" style={{ backgroundColor: ACCENT_TOP_COLOR[accentTop] }} />
          <div className={PADDING_CLASSES[padding]}>{children}</div>
        </>
      ) : (
        children
      )}
    </Tag>
  );
}

export interface SectionHeadingProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeading({
  title,
  subtitle,
  icon,
  action,
  className = '',
}: SectionHeadingProps) {
  return (
    <div className={`flex items-start sm:items-center justify-between gap-2.5 flex-wrap ${className}`}>
      <div className="min-w-0 space-y-0.5">
        <h2 className="wn-heading-section inline-flex items-center gap-2">
          {icon}
          <span>{title}</span>
        </h2>
        {subtitle && (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
