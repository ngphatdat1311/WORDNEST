/**
 * Lightweight Server-Side Error Tracking (Sentry Envelope API)
 *
 * - Strictly opt-in via `SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN`.
 * - Makes ZERO network calls when unset.
 * - Non-blocking with short timeout; sanitizes PII, JWTs, API keys, and secrets; never throws.
 */

import { createRequire } from 'node:module';
import {
  buildSentryEnvelope,
  OBSERVABILITY_RELEASE,
  OBSERVABILITY_SERVER_CLIENT,
  parseSentryDsn,
} from './observability-core.ts';

type NextAfterFn = (task: () => void | Promise<void>) => void;
let cachedNextAfter: NextAfterFn | null | undefined;

function getNextAfter(): NextAfterFn | null {
  if (cachedNextAfter !== undefined) return cachedNextAfter;
  try {
    const req = createRequire(import.meta.url);
    const mod = req('next/server') as { after?: NextAfterFn };
    cachedNextAfter = typeof mod?.after === 'function' ? mod.after : null;
  } catch {
    cachedNextAfter = null;
  }
  return cachedNextAfter;
}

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

    const transmit = () =>
      fetch(parsed.envelopeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-sentry-envelope' },
        body: envelope,
        signal: AbortSignal.timeout(3_000),
      }).catch(() => {});

    // Use Next.js `after()` inside serverless request contexts so Vercel does not freeze
    // before the Sentry envelope finishes transmitting; fall back cleanly outside request scope.
    const nextAfter = getNextAfter();
    if (nextAfter) {
      try {
        nextAfter(async () => {
          await transmit();
        });
        return;
      } catch {
        // Outside Next.js request scope — fall back to detached transmit
      }
    }
    void transmit();
  } catch {
    // Never let server observability disrupt API route responses
  }
}
