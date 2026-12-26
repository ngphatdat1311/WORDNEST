/**
 * Lightweight Server-Side Error Tracking (Sentry Envelope API)
 *
 * - Strictly opt-in via `SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN`.
 * - Makes ZERO network calls when unset.
 * - Non-blocking with short timeout; sanitizes PII, JWTs, API keys, and secrets; never throws.
 */

import {
  buildSentryEnvelope,
  OBSERVABILITY_RELEASE,
  OBSERVABILITY_SERVER_CLIENT,
  parseSentryDsn,
} from './observability-core.ts';

export function captureServerError(
  err: unknown,
  context?: Record<string, string | undefined | null>
): void {
  const rawDsn = (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || '').trim();
  const parsed = parseSentryDsn(rawDsn, OBSERVABILITY_SERVER_CLIENT);
  if (!parsed) return;

  try {
    const envelope = buildSentryEnvelope(err, parsed.dsn, {
      platform: 'node',
      release: OBSERVABILITY_RELEASE,
      environment: process.env.NODE_ENV || 'production',
      tags: context,
    });

    void fetch(parsed.envelopeEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: envelope,
      signal: AbortSignal.timeout(3_000),
    }).catch(() => {});
  } catch {
    // Never let server observability disrupt API route responses
  }
}
