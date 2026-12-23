'use client';

import React, { useEffect, useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface SplashIntroProps {
  open: boolean;
  onFinish: () => void;
}

const SPARKLES = [
  { cx: 18, cy: 24, r: 2.2, delay: 0.45, color: '#D4A853' },
  { cx: 84, cy: 20, r: 2.6, delay: 0.6, color: '#8FAE7A' },
  { cx: 88, cy: 68, r: 1.9, delay: 0.75, color: '#D4A853' },
  { cx: 14, cy: 74, r: 2.1, delay: 0.85, color: '#C49A6C' },
];

export function SplashIntro({ open, onFinish }: SplashIntroProps) {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    if (!open) return;
    const totalMs = prefersReduced ? 650 : 2350;
    const tDone = window.setTimeout(() => onFinish(), totalMs);
    return () => {
      window.clearTimeout(tDone);
    };
  }, [open, onFinish, prefersReduced]);

  const handleSkip = () => {
    onFinish();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-testid="splash-intro"
          role="presentation"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none px-6"
          style={{
            minHeight: '100dvh',
            background:
              'radial-gradient(circle at 50% 42%, #2B2118 0%, #17120E 58%, #0E0B08 100%)',
          }}
        >
          {/* Ambient cinematic aurora glow (adapts gracefully to portrait & landscape) */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1.08 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute w-[min(78vw,520px)] h-[min(78vw,520px)] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(196,154,108,0.28) 0%, rgba(143,174,122,0.14) 45%, transparent 72%)',
            }}
          />

          {/* Subtle orbital ring behind emblem */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.65, rotate: -25 }}
            animate={{ opacity: 0.42, scale: 1, rotate: 0 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute w-[min(66vw,340px)] h-[min(66vw,340px)] rounded-full border"
            style={{ borderColor: 'rgba(212, 168, 83, 0.22)' }}
          />

          {/* Center Stage */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
            {/* Animated Vector Brand Emblem */}
            <motion.div
              initial={{ opacity: 0, scale: 0.78, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="relative mb-6"
            >
              <svg
                viewBox="0 0 100 100"
                className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_18px_38px_rgba(0,0,0,0.55)]"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#B59163" />
                    <stop offset="55%" stopColor="#8E6F49" />
                    <stop offset="100%" stopColor="#5C442B" />
                  </linearGradient>
                  <linearGradient id={`leaf-${uid}`} x1="45" y1="10" x2="56" y2="27" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#B5D89C" />
                    <stop offset="100%" stopColor="#6D9459" />
                  </linearGradient>
                </defs>

                {/* Floating sparkles */}
                {SPARKLES.map((s, idx) => (
                  <motion.circle
                    key={idx}
                    cx={s.cx}
                    cy={s.cy}
                    r={s.r}
                    fill={s.color}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: [0, 0.95, 0.35], scale: [0, 1.25, 0.9] }}
                    transition={{ duration: 1.3, delay: s.delay, ease: 'easeOut' }}
                  />
                ))}

                {/* Rounded Book Tile */}
                <motion.rect
                  x="10"
                  y="10"
                  width="80"
                  height="80"
                  rx="22"
                  fill={`url(#bg-${uid})`}
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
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
                <motion.path
                  d="M25 40 C25 35.5 34.5 33.8 50 37.5 C65.5 33.8 75 35.5 75 40 L75 68 C75 63.5 65.5 61.8 50 65.5 C34.5 61.8 25 63.5 25 68 Z"
                  fill="#FDFAF5"
                  initial={{ scaleX: 0.25, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  style={{ originX: '50px', originY: '52px' }}
                  transition={{ duration: 0.72, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />

                {/* Center Spine */}
                <motion.path
                  d="M50 37.5 L50 65.5"
                  stroke="#D8D0C0"
                  strokeWidth="1.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.48 }}
                />

                {/* Animated Text Lines on Left & Right Pages */}
                <motion.path
                  d="M32 45 L43 42.8 M32 51 L43 49 M32 57 L42 55.2"
                  stroke="#C8BFA8"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.62 }}
                />
                <motion.path
                  d="M68 45 L57 42.8 M68 51 L57 49 M68 57 L58 55.2"
                  stroke="#C8BFA8"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.7 }}
                />

                {/* Sprouting Emerald Leaf */}
                <motion.path
                  d="M50 31.5 C45.2 26.8 46.2 20 53 17 C55.8 22.8 53.8 29.4 50 31.5 Z"
                  fill={`url(#leaf-${uid})`}
                  initial={{ scale: 0, opacity: 0, rotate: -25 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  style={{ originX: '50px', originY: '31.5px' }}
                  transition={{ duration: 0.65, delay: 0.58, type: 'spring', stiffness: 220, damping: 16 }}
                />
              </svg>
            </motion.div>

            {/* Wordmark Title */}
            <motion.h1
              initial={{ opacity: 0, y: 14, letterSpacing: '0.16em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '0.03em' }}
              transition={{ duration: 0.85, delay: 0.52, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif-display font-bold text-3xl sm:text-5xl tracking-tight"
              style={{ color: '#FDFAF5' }}
            >
              WordNest
            </motion.h1>

            {/* Golden Sweep Rule */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.88, ease: [0.22, 1, 0.36, 1] }}
              className="h-[2px] w-28 sm:w-36 rounded-full mt-3 mb-3"
              style={{
                background: 'linear-gradient(90deg, transparent, #D4A853, #8FAE7A, transparent)',
              }}
            />

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 0.82, y: 0 }}
              transition={{ duration: 0.65, delay: 1.05, ease: 'easeOut' }}
              className="text-xs sm:text-sm font-medium tracking-[0.18em] uppercase"
              style={{ color: '#E8D9C5' }}
            >
              AI English Studio · IELTS &amp; TOEIC
            </motion.p>

            {/* Sleek Cinematic Progress Bar */}
            <div
              className="mt-8 w-44 sm:w-56 h-1 rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
            >
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                style={{ originX: 0, background: 'linear-gradient(90deg, #C49A6C, #D4A853, #8FAE7A)' }}
                transition={{ duration: prefersReduced ? 0.5 : 2.15, ease: [0.16, 1, 0.3, 1] }}
                className="h-full w-full rounded-full"
              />
            </div>
          </div>

          {/* Subtle Skip Button */}
          <button
            type="button"
            onClick={handleSkip}
            className="absolute bottom-6 right-6 sm:bottom-8 sm:right-8 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-opacity hover:opacity-100 opacity-70 cursor-pointer"
            style={{
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderColor: 'rgba(255,255,255,0.18)',
              color: '#F5EDE0',
            }}
          >
            Bỏ qua
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
