'use client';

/**
 * Lightweight, Zero-Bloat Production Observability (Sentry Free + PostHog Free)
 *
 * - Strictly opt-in via `NEXT_PUBLIC_SENTRY_DSN` and `NEXT_PUBLIC_POSTHOG_KEY`.
 * - Makes ZERO network calls when env vars are unset (local dev & offline desktop stay silent).
 * - Sanitizes any accidental API keys or tokens before dispatching error reports.
 */

interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
}

export function parseSentryDsn(dsn: string | undefined | null): ParsedSentryDsn | null {
  const raw = (dsn || '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const publicKey = u.username;
    const projectId = u.pathname.replace(/^\/+/, '').split('/')[0];
    if (!publicKey || !projectId) return null;
    return {
      publicKey,
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${encodeURIComponent(publicKey)}&sentry_client=wordnest-web/3.0`,
    };
  } catch {
    return null;
  }
}

export function sanitizeTelemetryMessage(input: string): string {
  return String(input || '')
    .replace(/(?:AIza[0-9A-Za-z_-]{15,}|AQ\.[0-9A-Za-z._-]{15,}|re_[0-9A-Za-z_-]{15,})/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 600);
}

function getAnonymousDistinctId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const key = 'wordnest_anon_id_v1';
    let id = window.localStorage.getItem(key);
    if (!id) {
      id = `wn_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      window.localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'wn_ephemeral';
  }
}

export function captureClientError(err: unknown, context?: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  const parsed = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
  if (!parsed) return;

  const message = sanitizeTelemetryMessage(
    err instanceof Error ? `${err.name}: ${err.message}` : String(err || 'Unknown client error')
  );
  const payload = {
    level: 'error',
    platform: 'javascript',
    release: 'wordnest@3.0.0',
    message,
    tags: {
      path: window.location.pathname,
      ...context,
    },
    request: {
      url: window.location.origin + window.location.pathname,
    },
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon(parsed.endpoint, body);
    } else {
      void fetch(parsed.endpoint, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Never let observability throw inside user flow
  }
}

export function trackProductEvent(
  eventName: string,
  properties?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  const apiKey = (process.env.NEXT_PUBLIC_POSTHOG_KEY || '').trim();
  if (!apiKey) return;
  const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com')
    .trim()
    .replace(/\/+$/, '');

  const payload = {
    api_key: apiKey,
    event: eventName,
    distinct_id: getAnonymousDistinctId(),
    properties: {
      $current_url: window.location.origin + window.location.pathname,
      app_version: '3.0.0',
      ...properties,
    },
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon(`${host}/capture/`, body);
    } else {
      void fetch(`${host}/capture/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Non-blocking
  }
}
