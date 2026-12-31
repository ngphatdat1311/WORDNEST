'use client';

/**
 * Lightweight, Zero-Bloat Production Observability (Sentry Envelope API + PostHog Free)
 *
 * - Strictly opt-in via `NEXT_PUBLIC_SENTRY_DSN` and `NEXT_PUBLIC_POSTHOG_KEY`.
 * - Makes ZERO network calls when env vars are unset (local dev & offline desktop stay silent).
 * - Sanitizes PII (emails), JWTs, API keys, and secret tokens across messages, stacks, tags, and product events.
 */

import {
  buildSentryEnvelope,
  OBSERVABILITY_RELEASE,
  OBSERVABILITY_WEB_CLIENT,
  parseErrorStackFrames,
  parseSentryDsn,
  sanitizeTelemetryMessage,
  sanitizeTelemetryRecord,
  type ParsedSentryDsn,
  type SentryEnvelopeContext,
  type SentryStackFrame,
  type TelemetryPrimitive,
} from './observability-core.ts';

export {
  buildSentryEnvelope,
  OBSERVABILITY_RELEASE,
  parseErrorStackFrames,
  parseSentryDsn,
  sanitizeTelemetryMessage,
  sanitizeTelemetryRecord,
  type ParsedSentryDsn,
  type SentryEnvelopeContext,
  type SentryStackFrame,
  type TelemetryPrimitive,
};

export const ANALYTICS_OPT_OUT_KEY = 'wordnest_analytics_opt_out_v1';

type PrivacyNavigator = Navigator & { globalPrivacyControl?: boolean };

export function isAnalyticsOptedOut(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const winNav = (window as { navigator?: PrivacyNavigator }).navigator;
    const nav = winNav ?? (typeof navigator !== 'undefined' ? (navigator as PrivacyNavigator) : null);
    if (nav?.doNotTrack === '1' || nav?.globalPrivacyControl === true) {
      return true;
    }
  } catch {
    // Ignore restricted navigator access
  }
  try {
    return window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optedOut: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (optedOut) {
      window.localStorage.setItem(ANALYTICS_OPT_OUT_KEY, '1');
    } else {
      window.localStorage.removeItem(ANALYTICS_OPT_OUT_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

function generateAnonymousId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return `wn_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
    }
    if (typeof globalThis.crypto?.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      globalThis.crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `wn_${hex}`;
    }
  } catch {
    // Fallback below if crypto API is unavailable
  }
  return `wn_fallback_${Date.now().toString(36)}`;
}

function getAnonymousDistinctId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const key = 'wordnest_anon_id_v1';
    let id = window.localStorage.getItem(key);
    if (!id) {
      id = generateAnonymousId();
      window.localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'wn_ephemeral';
  }
}

export function captureClientError(
  err: unknown,
  context?: Record<string, string | undefined | null>
): void {
  if (typeof window === 'undefined') return;
  const parsed = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN, OBSERVABILITY_WEB_CLIENT);
  if (!parsed) return;

  try {
    const pathname = window.location?.pathname || '/';
    const origin = window.location?.origin || '';
    const envelope = buildSentryEnvelope(err, parsed.dsn, {
      platform: 'javascript',
      release: OBSERVABILITY_RELEASE,
      requestUrl: origin ? `${origin}${pathname}` : pathname,
      tags: {
        path: pathname,
        ...context,
      },
    });

    void fetch(parsed.envelopeEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: envelope,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never let observability throw inside user flow
  }
}

export function trackProductEvent(
  eventName: string,
  properties?: Record<string, TelemetryPrimitive | undefined | null>
): void {
  if (typeof window === 'undefined') return;
  if (isAnalyticsOptedOut()) return;
  const apiKey = (process.env.NEXT_PUBLIC_POSTHOG_KEY || '').trim();
  if (!apiKey) return;
  const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com')
    .trim()
    .replace(/\/+$/, '');

  const safeEventName = sanitizeTelemetryMessage(eventName, 80).trim();
  if (!safeEventName) return;

  const pathname = window.location?.pathname || '/';
  const origin = window.location?.origin || '';
  const sanitizedProps = sanitizeTelemetryRecord(properties);

  const payload = {
    api_key: apiKey,
    event: safeEventName,
    distinct_id: getAnonymousDistinctId(),
    properties: {
      $current_url: origin ? `${origin}${pathname}` : pathname,
      app_version: OBSERVABILITY_RELEASE.replace(/^wordnest@/, ''),
      ...sanitizedProps,
    },
  };

  try {
    const body = JSON.stringify(payload);
    void fetch(`${host}/capture/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking
  }
}
