'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureClientError, trackProductEvent } from '@/lib/observability.client';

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

  return null;
}
