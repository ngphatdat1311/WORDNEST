'use client';

import React, { useEffect, useId, useState, useSyncExternalStore } from 'react';

interface SplashIntroProps {
  open: boolean;
  onFinish: () => void;
}

const SPARKLES = [
  { cx: 18, cy: 24, r: 2.2, delayMs: 450, color: '#D4A853' },
  { cx: 84, cy: 20, r: 2.6, delayMs: 600, color: '#C49A6C' },
  { cx: 88, cy: 68, r: 1.9, delayMs: 750, color: '#D4A853' },
  { cx: 14, cy: 74, r: 2.1, delayMs: 850, color: '#A57E52' },
];

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', onStoreChange);
  return () => mq.removeEventListener('change', onStoreChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function SplashIntro({ open, onFinish }: SplashIntroProps) {
  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const uid = useId().replace(/:/g, '');
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const totalMs = prefersReduced ? 220 : 450;
    const fadeLeadMs = prefersReduced ? 60 : 140;
    const tFade = window.setTimeout(() => setExiting(true), Math.max(0, totalMs - fadeLeadMs));
    const tDone = window.setTimeout(() => onFinish(), totalMs);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
    };
  }, [open, onFinish, prefersReduced]);

  if (!open) return null;

  return (
    <div
      data-testid="splash-intro"
      data-exiting={exiting ? 'true' : 'false'}
      role="presentation"
      className="wn-splash-backdrop fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none px-6"
      style={{
        minHeight: '100dvh',
        background:
          'radial-gradient(circle at 50% 42%, var(--surface-subtle, var(--bg)) 0%, var(--bg) 58%, var(--bg2) 100%)',
        color: 'var(--text)',
      }}
    >
      {/* Instant Skip Button */}
      <button
        type="button"
        data-testid="splash-skip-btn"
        onClick={onFinish}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 shadow-xs"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
          color: 'var(--text2)',
        }}
      >
        Bỏ qua
      </button>
      {/* Ambient cinematic warm glow synced with active theme */}
      <div
        aria-hidden="true"
        className="wn-splash-aurora pointer-events-none absolute w-[min(78vw,520px)] h-[min(78vw,520px)] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--accent) 18%, transparent) 0%, color-mix(in srgb, var(--gold) 10%, transparent) 45%, transparent 72%)',
        }}
      />

      {/* Subtle orbital ring behind emblem */}
      <div
        aria-hidden="true"
        className="wn-splash-ring pointer-events-none absolute w-[min(66vw,340px)] h-[min(66vw,340px)] rounded-full border"
        style={{ borderColor: 'color-mix(in srgb, var(--accent) 22%, transparent)' }}
      />

      {/* Center Stage */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Animated Vector Brand Emblem */}
        <div className="wn-splash-emblem relative mb-6">
          <svg
            viewBox="0 0 100 100"
            className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_14px_28px_rgba(31,26,21,0.18)]"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={`bg-${uid}`}
                x1="0"
                y1="0"
                x2="100"
                y2="100"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#B59163" />
                <stop offset="55%" stopColor="#8E6F49" />
                <stop offset="100%" stopColor="#5C442B" />
              </linearGradient>
              <linearGradient
                id={`leaf-${uid}`}
                x1="45"
                y1="10"
                x2="56"
                y2="27"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#B5D89C" />
                <stop offset="100%" stopColor="#6D9459" />
              </linearGradient>
            </defs>

            {/* Floating sparkles */}
            {SPARKLES.map((s, idx) => (
              <circle
                key={idx}
                cx={s.cx}
                cy={s.cy}
                r={s.r}
                fill={s.color}
                className="wn-splash-sparkle"
                style={{ '--sparkle-delay': `${s.delayMs}ms` } as React.CSSProperties}
              />
            ))}

            {/* Rounded Book Tile */}
            <rect
              x="10"
              y="10"
              width="80"
              height="80"
              rx="22"
              fill={`url(#bg-${uid})`}
              className="wn-splash-tile"
            />

            {/* Soft rim highlight */}
            <rect
              x="11"
              y="11"
              width="78"
              height="78"
              rx="21"
              fill="none"
              stroke="rgba(255,248,236,0.22)"
              strokeWidth="1.2"
            />

            {/* Unfolding Open Book Pages */}
            <path
              d="M25 40 C25 35.5 34.5 33.8 50 37.5 C65.5 33.8 75 35.5 75 40 L75 68 C75 63.5 65.5 61.8 50 65.5 C34.5 61.8 25 63.5 25 68 Z"
              fill="#FDFAF5"
              className="wn-splash-pages"
            />

            {/* Center Spine */}
            <path
              d="M50 37.5 L50 65.5"
              stroke="#D8D0C0"
              strokeWidth="1.5"
              className="wn-splash-spine"
            />

            {/* Animated Text Lines on Left & Right Pages */}
            <path
              d="M32 45 L43 42.8 M32 51 L43 49 M32 57 L42 55.2"
              stroke="#C8BFA8"
              strokeWidth="1.4"
              strokeLinecap="round"
              className="wn-splash-lines-l"
            />
            <path
              d="M68 45 L57 42.8 M68 51 L57 49 M68 57 L58 55.2"
              stroke="#C8BFA8"
              strokeWidth="1.4"
              strokeLinecap="round"
              className="wn-splash-lines-r"
            />

            {/* Sprouting Emerald Leaf */}
            <path
              d="M50 31.5 C45.2 26.8 46.2 20 53 17 C55.8 22.8 53.8 29.4 50 31.5 Z"
              fill={`url(#leaf-${uid})`}
              className="wn-splash-leaf"
            />
          </svg>
        </div>

        {/* Wordmark Title */}
        <h1
          className="wn-splash-title font-serif-display font-bold text-3xl sm:text-5xl tracking-tight"
          style={{ color: 'var(--text)' }}
        >
          WordNest
        </h1>

        {/* Warm Accent Sweep Rule */}
        <div
          className="wn-splash-rule h-[2px] w-28 sm:w-36 rounded-full mt-3 mb-3"
          style={{
            background: 'linear-gradient(90deg, transparent, var(--accent), var(--gold), transparent)',
          }}
        />

        {/* Subtitle */}
        <p
          className="wn-splash-sub text-xs sm:text-sm font-medium tracking-[0.16em] uppercase"
          style={{ color: 'var(--text2)' }}
        >
          Tự học tiếng Anh thực chiến
        </p>

        {/* Sleek Theme-Synced Progress Bar */}
        <div
          className="mt-8 w-44 sm:w-56 h-1 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg3)' }}
        >
          <div
            className="wn-splash-bar-fill h-full w-full rounded-full"
            style={
              {
                background: 'linear-gradient(90deg, var(--accent), var(--gold), var(--accent))',
                '--splash-bar-duration': prefersReduced ? '250ms' : '650ms',
              } as React.CSSProperties
            }
          />
        </div>
      </div>
    </div>
  );
}
