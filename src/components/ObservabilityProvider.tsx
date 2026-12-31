'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  captureClientError,
  flushPendingProductEvents,
  isAnalyticsOptedOut,
  trackProductEvent,
} from '@/lib/observability.client';
import {
  formatWebVitalsPayload,
  shouldSampleWebVitals,
} from '@/lib/observability-funnel';

interface LayoutShiftLikeEntry extends PerformanceEntry {
  value?: number;
  hadRecentInput?: boolean;
}

/**
 * Mounts lightweight global error reporting (Sentry Free) and pageview tracking
 * (PostHog Free) ONLY when the corresponding `NEXT_PUBLIC_*` env vars are set.
 */
export function ObservabilityProvider() {
  const pathname = usePathname();

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;

    const onError = (event: ErrorEvent) => {
      captureClientError(event.error || event.message, { source: 'window.onerror' });
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      captureClientError(event.reason, { source: 'unhandledrejection' });
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    trackProductEvent('$pageview', { pathname: pathname || '/' });
  }, [pathname]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    const onPageHide = () => {
      flushPendingProductEvents();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  // Zero-dependency Core Web Vitals (LCP + CLS) sampled at <= 15% of sessions, sent once on hide
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
    if (isAnalyticsOptedOut()) return;
    if (!shouldSampleWebVitals()) return;

    let lcpMs: number | null = null;
    let clsScore: number | null = null;
    let reported = false;

    let lcpObserver: PerformanceObserver | null = null;
    let clsObserver: PerformanceObserver | null = null;

    try {
      lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last && typeof last.startTime === 'number' && Number.isFinite(last.startTime)) {
          lcpMs = last.startTime;
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      lcpObserver = null;
    }

    try {
      clsObserver = new PerformanceObserver((list) => {
        for (const rawEntry of list.getEntries()) {
          const entry = rawEntry as LayoutShiftLikeEntry;
          if (!entry.hadRecentInput && typeof entry.value === 'number' && Number.isFinite(entry.value)) {
            clsScore = (clsScore ?? 0) + entry.value;
          }
        }
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      clsObserver = null;
    }

    if (!lcpObserver && !clsObserver) return;

    const disconnectAll = () => {
      try {
        lcpObserver?.disconnect();
      } catch {
        // ignore
      }
      try {
        clsObserver?.disconnect();
      } catch {
        // ignore
      }
      lcpObserver = null;
      clsObserver = null;
    };

    const reportOnce = () => {
      if (reported) return;
      reported = true;
      disconnectAll();
      if (isAnalyticsOptedOut()) return;
      if (lcpMs === null && clsScore === null) return;
      trackProductEvent(
        'web_vitals_snapshot',
        formatWebVitalsPayload({
          lcpMs,
          clsScore,
          pathname: window.location?.pathname || '/',
        })
      );
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        reportOnce();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', reportOnce);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', reportOnce);
      disconnectAll();
    };
  }, []);

  return null;
}
