'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { GUIDED_TOURS, type GuidedTourId } from '@/lib/guided-tour';
import { useDialogA11y } from '@/lib/use-focus-trap';

interface GuidedTourOverlayProps {
  tourId: GuidedTourId | null;
  onComplete: (tourId: GuidedTourId) => void;
  onDismiss: (tourId: GuidedTourId) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleElement(selectors: string[]): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  for (const sel of selectors) {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function GuidedTourOverlay({
  tourId,
  onComplete,
  onDismiss,
}: GuidedTourOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [spotRect, setSpotRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const tourCardRef = useRef<HTMLDivElement | null>(null);

  const config = tourId ? GUIDED_TOURS[tourId] : null;
  const safeIdx = config ? Math.min(stepIdx, config.steps.length - 1) : 0;
  const step = config ? config.steps[safeIdx] : null;

  useDialogA11y(Boolean(tourId && config && step), tourCardRef);

  const measureTarget = useCallback(() => {
    if (!step || typeof window === 'undefined') {
      setSpotRect(null);
      return;
    }
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = findVisibleElement(step.selectors);
    if (!el) {
      setSpotRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    setSpotRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const el = findVisibleElement(step.selectors);
    if (el) {
      const r = el.getBoundingClientRect();
      const outOfView = r.top < 24 || r.bottom > window.innerHeight - 24;
      if (outOfView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    const raf = requestAnimationFrame(measureTarget);
    const timer = window.setTimeout(measureTarget, 260);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [step, measureTarget]);

  useEffect(() => {
    if (!tourId || !config) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onDismiss(tourId);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (safeIdx < config.steps.length - 1) setStepIdx(safeIdx + 1);
        else onComplete(tourId);
      } else if (e.key === 'ArrowLeft' && safeIdx > 0) {
        e.preventDefault();
        setStepIdx(safeIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourId, config, safeIdx, onComplete, onDismiss]);

  if (!tourId || !config || !step) return null;

  const isLast = safeIdx === config.steps.length - 1;

  // Smart viewport-clamped popover coordinates (never clips off mobile or desktop edges)
  const cardWidth = Math.min(360, viewport.w - 24);
  const estimatedHeight = 225;
  let cardTop = Math.max(16, (viewport.h - estimatedHeight) / 2);
  let cardLeft = Math.max(12, (viewport.w - cardWidth) / 2);

  if (spotRect) {
    const spaceBelow = viewport.h - (spotRect.top + spotRect.height);
    const spaceAbove = spotRect.top;
    const spaceRight = viewport.w - (spotRect.left + spotRect.width);

    if (viewport.w >= 1024 && spotRect.width < 320 && spaceRight >= cardWidth + 24) {
      // Place cleanly to the right of sidebar items on desktop
      cardLeft = spotRect.left + spotRect.width + 16;
      cardTop = Math.min(
        Math.max(16, spotRect.top),
        Math.max(16, viewport.h - estimatedHeight - 16)
      );
    } else if (spaceBelow >= estimatedHeight + 20) {
      cardTop = spotRect.top + spotRect.height + 14;
      cardLeft = Math.min(
        Math.max(12, spotRect.left),
        Math.max(12, viewport.w - cardWidth - 12)
      );
    } else if (spaceAbove >= estimatedHeight + 20) {
      cardTop = Math.max(12, spotRect.top - estimatedHeight - 14);
      cardLeft = Math.min(
        Math.max(12, spotRect.left),
        Math.max(12, viewport.w - cardWidth - 12)
      );
    }
  }

  return (
    <div
      data-testid="guided-tour-overlay"
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-label={config.label}
    >
      {/* Dimmed backdrop when no target rect (or transparent click-blocker around spotlight) */}
      <div
        className="fixed inset-0"
        style={{
          backgroundColor: spotRect ? 'transparent' : 'rgba(20, 17, 13, 0.56)',
        }}
        onClick={() => onDismiss(tourId)}
      />

      {/* Illuminated Spotlight Frame */}
      {spotRect && (
        <div
          aria-hidden="true"
          className="fixed rounded-2xl pointer-events-none transition-all duration-200"
          style={{
            top: spotRect.top,
            left: spotRect.left,
            width: spotRect.width,
            height: spotRect.height,
            border: '2px solid var(--accent)',
            boxShadow: '0 0 0 9999px rgba(20, 17, 13, 0.54)',
          }}
        />
      )}

      {/* Floating Explanatory Card */}
      <div
        ref={tourCardRef}
        data-testid="guided-tour-card"
        className="fixed rounded-2xl border shadow-2xl p-4 sm:p-5 space-y-3.5 wn-pop-in"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border2)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Sparkles className="w-3 h-3" />
            Bước {safeIdx + 1}/{config.steps.length} · {config.label}
          </span>
          <button
            type="button"
            data-testid="guided-tour-close-btn"
            onClick={() => onDismiss(tourId)}
            aria-label="Đóng hướng dẫn"
            className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="font-serif-display text-base font-semibold leading-snug" style={{ color: 'var(--text)' }}>
            {step.title}
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {step.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            data-testid="guided-tour-skip-btn"
            onClick={() => onDismiss(tourId)}
            className="text-xs font-medium cursor-pointer hover:underline"
            style={{ color: 'var(--text3)' }}
          >
            Bỏ qua
          </button>

          <div className="flex items-center gap-1.5">
            {safeIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx(safeIdx - 1)}
                className="px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trước
              </button>
            )}
            <button
              type="button"
              data-testid="guided-tour-next-btn"
              onClick={() => {
                if (isLast) onComplete(tourId);
                else setStepIdx(safeIdx + 1);
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-92"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Đã hiểu
                </>
              ) : (
                <>
                  Tiếp theo
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
