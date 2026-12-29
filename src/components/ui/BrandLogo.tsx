import React from 'react';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  inverse?: boolean;
  className?: string;
}

const EMBLEM_SIZES = {
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
} as const;

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
  inverse = false,
  className = '',
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${EMBLEM_SIZES[size]} shrink-0`}
      >
        <rect
          width="40"
          height="40"
          rx="11"
          fill={inverse ? '#3B2B1E' : 'var(--accent)'}
        />
        <rect
          x="0.75"
          y="0.75"
          width="38.5"
          height="38.5"
          rx="10.25"
          stroke={inverse ? 'rgba(223,184,128,0.34)' : 'rgba(255,255,255,0.2)'}
          strokeWidth="1.5"
        />
        <path
          d="M11 14.2C14.1 13.1 17.5 13.6 20 15.5C22.5 13.6 25.9 13.1 29 14.2V26.7C25.9 25.6 22.5 26.1 20 28C17.5 26.1 14.1 25.6 11 26.7V14.2Z"
          stroke="#F7F3EB"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M20 15.5V28" stroke="#F7F3EB" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="29.5" cy="11" r="2.2" fill="#E5B95C" />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className="font-serif-display font-bold tracking-tight"
            style={{
              fontSize: size === 'lg' ? '1.3rem' : size === 'sm' ? '1rem' : '1.125rem',
              color: inverse ? 'var(--inverse-text)' : 'var(--text)',
            }}
          >
            WordNest
          </span>
          {subtitle && (
            <span
              className="hidden sm:block text-[11px] font-medium mt-0.5 truncate"
              style={{ color: inverse ? 'var(--inverse-muted)' : 'var(--text3)' }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
