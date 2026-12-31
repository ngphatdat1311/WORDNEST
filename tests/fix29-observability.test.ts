import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildSentryEnvelope,
  OBSERVABILITY_RELEASE,
  OBSERVABILITY_SERVER_CLIENT,
  OBSERVABILITY_WEB_CLIENT,
  parseErrorStackFrames,
  parseSentryDsn,
  sanitizeTelemetryMessage,
  sanitizeTelemetryRecord,
} from '../src/lib/observability-core.ts';
import {
  captureClientError,
  resetClientObservabilityStateForTests,
  trackProductEvent,
  trackScreenView,
} from '../src/lib/observability.client.ts';
import { captureServerError } from '../src/lib/observability.server.ts';

const REPO_ROOT = process.cwd();

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

describe('Đợt Fix 29 — T10-06 & T10-07: Sentry Envelope API, PII/Secret Sanitizer & Server Error Tracking', () => {
  it('parseSentryDsn produces Sentry Envelope API URL (/api/{projectId}/envelope/) and never /store/', () => {
    const parsed = parseSentryDsn('https://pubKey987@o123456.ingest.us.sentry.io/4509988');
    assert.ok(parsed);
    assert.equal(parsed.publicKey, 'pubKey987');
    assert.equal(parsed.projectId, '4509988');
    assert.equal(parsed.dsn, 'https://pubKey987@o123456.ingest.us.sentry.io/4509988');
    assert.equal(
      parsed.envelopeEndpoint,
      `https://o123456.ingest.us.sentry.io/api/4509988/envelope/?sentry_key=pubKey987&sentry_version=7&sentry_client=${OBSERVABILITY_WEB_CLIENT}`
    );
    assert.ok(!parsed.envelopeEndpoint.includes('/store/'));

    assert.equal(parseSentryDsn(''), null);
    assert.equal(parseSentryDsn(undefined), null);
    assert.equal(parseSentryDsn('not-a-valid-dsn'), null);
    assert.equal(parseSentryDsn('https://no-username.ingest.sentry.io/123'), null);
    assert.equal(parseSentryDsn('https://key@no-project.ingest.sentry.io/'), null);
    assert.equal(parseSentryDsn('ftp://key@host.sentry.io/123'), null);
  });

  it('sanitizeTelemetryMessage & sanitizeTelemetryRecord scrub emails, JWTs, API keys, Bearer tokens, and secret pairs', () => {
    const jwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMyIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSJ9.superSecretSig123';
    const raw = [
      'User learner.one@wordnest.vn failed',
      `jwt=${jwt}`,
      'google=AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz12',
      'express=AQ.AbCdEfGhIjKlMnOpQrStUvWxYz9988',
      'resend=re_1234567890abcdef123456',
      'openai=sk-proj-1234567890abcdef1234',
      'groq=gsk_1234567890abcdef123456',
      'posthog=phc_1234567890abcdef123456',
      'Authorization: Bearer top_secret_bearer_token_999',
      'checksumKey=payos_checksum_super_secret',
      'password=myPlainPassword123',
    ].join(' | ');

    const safe = sanitizeTelemetryMessage(raw, 2000);
    assert.ok(!safe.includes('learner.one@wordnest.vn'));
    assert.ok(!safe.includes('eyJhbGciOi'));
    assert.ok(!safe.includes('AIzaSy'));
    assert.ok(!safe.includes('AQ.AbCd'));
    assert.ok(!safe.includes('re_123456'));
    assert.ok(!safe.includes('sk-proj-'));
    assert.ok(!safe.includes('gsk_123456'));
    assert.ok(!safe.includes('phc_123456'));
    assert.ok(!safe.includes('top_secret_bearer_token_999'));
    assert.ok(!safe.includes('payos_checksum_super_secret'));
    assert.ok(!safe.includes('myPlainPassword123'));

    assert.ok(safe.includes('[REDACTED_EMAIL]'));
    assert.ok(safe.includes('[REDACTED_JWT]'));
    assert.ok(safe.includes('[REDACTED_SECRET]'));

    const record = sanitizeTelemetryRecord({
      route: '/api/billing/checkout',
      email: 'student@gmail.com',
      api_key: 'anything_sensitive',
      note: 'Contact admin@wordnest.vn with checksumKey=xyz123456 and gsk_secretkey12345678',
      count: 3,
      ok: true,
    });
    assert.equal(record.route, '/api/billing/checkout');
    assert.equal(record.email, '[REDACTED_EMAIL]');
    assert.equal(record.api_key, '[REDACTED_SECRET]');
    assert.equal(record.count, 3);
    assert.equal(record.ok, true);
    assert.ok(typeof record.note === 'string');
    assert.ok(!record.note.includes('admin@wordnest.vn'));
    assert.ok(!record.note.includes('xyz123456'));
    assert.ok(!record.note.includes('gsk_secretkey'));
    assert.ok(record.note.includes('[REDACTED_EMAIL]'));
    assert.ok(record.note.includes('[REDACTED_SECRET]'));
  });

  it('buildSentryEnvelope outputs valid 3-line NDJSON with event_id, timestamp, sanitized frames, and sanitized tags', () => {
    const err = new TypeError('Failed for user@wordnest.vn with key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz');
    err.stack = [
      'TypeError: Failed for user@wordnest.vn with key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz',
      '    at submitOrder (https://app.wordnest.vn/checkout?token=secret_123:42:15)',
      '    at onClick (https://app.wordnest.vn/_next/static/chunks/app.js:10:8)',
    ].join('\n');

    const dsn = 'https://key123@o111.ingest.sentry.io/222';
    const envelope = buildSentryEnvelope(err, dsn, {
      platform: 'javascript',
      requestUrl: 'https://app.wordnest.vn/checkout',
      tags: {
        boundary: 'route-error',
        leakedEmail: 'vip@example.com',
        detail: 'Bearer super_secret_xyz',
      },
    });

    const lines = envelope.split('\n');
    assert.equal(lines.length, 3, 'Sentry Envelope must be exactly 3 NDJSON lines');

    const header = JSON.parse(lines[0]) as { event_id: string; dsn: string; sent_at: string };
    const itemHeader = JSON.parse(lines[1]) as { type: string; content_type: string };
    const payload = JSON.parse(lines[2]) as {
      event_id: string;
      timestamp: number;
      level: string;
      platform: string;
      release: string;
      message: string;
      exception: {
        values: Array<{
          type: string;
          value: string;
          stacktrace: { frames: Array<{ filename: string; function: string; lineno?: number; colno?: number }> };
        }>;
      };
      tags: Record<string, string>;
      request: { url?: string };
    };

    assert.match(header.event_id, /^[0-9a-f]{32}$/);
    assert.equal(header.dsn, dsn);
    assert.ok(Date.parse(header.sent_at) > 0);

    assert.equal(itemHeader.type, 'event');
    assert.equal(itemHeader.content_type, 'application/json');

    assert.equal(payload.event_id, header.event_id);
    assert.equal(typeof payload.timestamp, 'number');
    assert.equal(payload.level, 'error');
    assert.equal(payload.platform, 'javascript');
    assert.equal(payload.release, OBSERVABILITY_RELEASE);
    assert.ok(!payload.message.includes('user@wordnest.vn'));
    assert.ok(!payload.message.includes('AIzaSy'));
    assert.ok(payload.message.includes('[REDACTED_EMAIL]'));
    assert.ok(payload.message.includes('[REDACTED_SECRET]'));

    assert.equal(payload.exception.values.length, 1);
    const ex = payload.exception.values[0];
    assert.equal(ex.type, 'TypeError');
    assert.ok(Array.isArray(ex.stacktrace.frames) && ex.stacktrace.frames.length === 2);
    // Sentry orders frames oldest -> newest (crash site last)
    assert.equal(ex.stacktrace.frames[1].function, 'submitOrder');
    assert.equal(ex.stacktrace.frames[1].lineno, 42);
    assert.equal(ex.stacktrace.frames[1].colno, 15);
    assert.ok(!ex.stacktrace.frames[1].filename.includes('secret_123'));
    assert.ok(ex.stacktrace.frames[1].filename.includes('[REDACTED_SECRET]'));

    assert.equal(payload.tags.boundary, 'route-error');
    assert.ok(!payload.tags.leakedEmail.includes('vip@example.com'));
    assert.ok(!payload.tags.detail.includes('super_secret_xyz'));
    assert.equal(payload.request.url, 'https://app.wordnest.vn/checkout');

    const geckoFrames = parseErrorStackFrames('handleSubmit@https://app.wordnest.vn/main.js:100:20');
    assert.equal(geckoFrames.length, 1);
    assert.equal(geckoFrames[0].function, 'handleSubmit');
    assert.equal(geckoFrames[0].lineno, 100);
  });

  it('captureClientError & trackProductEvent dispatch via fetch with Sentry Envelope / sanitized PostHog payload and stay silent when env unset', async () => {
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevFetch = globalThis.fetch;
    const prevSentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    const prevPosthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const prevPosthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const mockStorage = new Map<string, string>();

    try {
      (globalThis as Record<string, unknown>).window = {
        location: { origin: 'https://app.wordnest.vn', pathname: '/bang-gia' },
        localStorage: {
          getItem: (k: string) => mockStorage.get(k) ?? null,
          setItem: (k: string, v: string) => mockStorage.set(k, v),
        },
      };
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return new Response('', { status: 200 });
      }) as typeof fetch;

      // 1. Silent when env vars unset
      delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
      captureClientError(new Error('No-op without DSN'));
      trackProductEvent('checkout_opened', { initial_sku: 'pro_quarter' });
      assert.equal(calls.length, 0);

      // 2. Active Sentry Envelope dispatch via fetch (Content-Type: application/x-sentry-envelope)
      process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://clientkey@o555.ingest.sentry.io/777';
      captureClientError(new Error('Crash with secret re_abcdef1234567890'), {
        boundary: 'react-error-boundary',
        userEmail: 'leak@example.com',
      });
      assert.equal(calls.length, 1);
      assert.ok(calls[0].url.includes('/api/777/envelope/'));
      assert.ok(!calls[0].url.includes('/store/'));
      assert.equal(calls[0].init?.method, 'POST');
      assert.equal(calls[0].init?.keepalive, true);
      assert.equal(
        (calls[0].init?.headers as Record<string, string>)['Content-Type'],
        'application/x-sentry-envelope'
      );
      const bodyStr = String(calls[0].init?.body || '');
      assert.equal(bodyStr.split('\n').length, 3);
      assert.ok(!bodyStr.includes('re_abcdef1234567890'));
      assert.ok(!bodyStr.includes('leak@example.com'));

      // 3. Active PostHog dispatch with PII/secret redaction
      process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_testkey_1234567890';
      process.env.NEXT_PUBLIC_POSTHOG_HOST = 'https://us.i.posthog.com';
      trackProductEvent('checkout_paid', {
        method: 'vietqr',
        email: 'buyer@example.com',
        note: 'token=superSecretToken123',
        amount_vnd: 149000,
      });
      assert.equal(calls.length, 2);
      assert.equal(calls[1].url, 'https://us.i.posthog.com/capture/');
      const phBody = JSON.parse(String(calls[1].init?.body || '{}')) as {
        event: string;
        properties: Record<string, unknown>;
      };
      assert.equal(phBody.event, 'checkout_paid');
      assert.equal(phBody.properties.method, 'vietqr');
      assert.equal(phBody.properties.amount_vnd, 149000);
      assert.equal(phBody.properties.email, '[REDACTED_EMAIL]');
      assert.ok(!String(phBody.properties.note).includes('superSecretToken123'));
    } finally {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
      globalThis.fetch = prevFetch;
      if (prevSentryDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      else process.env.NEXT_PUBLIC_SENTRY_DSN = prevSentryDsn;
      if (prevPosthogKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
      else process.env.NEXT_PUBLIC_POSTHOG_KEY = prevPosthogKey;
      if (prevPosthogHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
      else process.env.NEXT_PUBLIC_POSTHOG_HOST = prevPosthogHost;
    }
  });

  it('captureServerError sends 3-line NDJSON Sentry Envelope when SENTRY_DSN is set and makes 0 requests when unset', () => {
    const prevFetch = globalThis.fetch;
    const prevServerDsn = process.env.SENTRY_DSN;
    const prevPublicDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    const calls: Array<{ url: string; init?: RequestInit }> = [];

    try {
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return new Response('', { status: 200 });
      }) as typeof fetch;

      // Silent when unset
      delete process.env.SENTRY_DSN;
      delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      captureServerError(new Error('Silent server error'), { route: 'POST /api/billing/checkout' });
      assert.equal(calls.length, 0);

      // Active when SENTRY_DSN configured
      process.env.SENTRY_DSN = 'https://srvkey@o888.ingest.de.sentry.io/999';
      captureServerError(
        new Error('PayOS webhook error checksumKey=my_payos_secret for user@domain.vn'),
        { route: 'POST /api/billing/payos/webhook' }
      );
      assert.equal(calls.length, 1);
      assert.ok(calls[0].url.includes('o888.ingest.de.sentry.io/api/999/envelope/'));
      assert.ok(calls[0].url.includes(`sentry_client=${OBSERVABILITY_SERVER_CLIENT}`));
      assert.equal(
        (calls[0].init?.headers as Record<string, string>)['Content-Type'],
        'application/x-sentry-envelope'
      );
      const rawBody = String(calls[0].init?.body || '');
      const lines = rawBody.split('\n');
      assert.equal(lines.length, 3);
      const eventPayload = JSON.parse(lines[2]) as {
        platform: string;
        message: string;
        tags: Record<string, string>;
      };
      assert.equal(eventPayload.platform, 'node');
      assert.equal(eventPayload.tags.route, 'POST /api/billing/payos/webhook');
      assert.ok(!rawBody.includes('my_payos_secret'));
      assert.ok(!rawBody.includes('user@domain.vn'));
    } finally {
      globalThis.fetch = prevFetch;
      if (prevServerDsn === undefined) delete process.env.SENTRY_DSN;
      else process.env.SENTRY_DSN = prevServerDsn;
      if (prevPublicDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      else process.env.NEXT_PUBLIC_SENTRY_DSN = prevPublicDsn;
    }
  });

  it('Error boundaries, PostHog funnel events, 7 critical API routes, and CSP connect-src are all wired cleanly', () => {
    // Error boundaries
    const routeErrSrc = readSource('src/app/error.tsx');
    const globalErrSrc = readSource('src/app/global-error.tsx');
    const reactErrBoundarySrc = readSource('src/components/ErrorBoundary.tsx');
    const obsProviderSrc = readSource('src/components/ObservabilityProvider.tsx');

    assert.ok(routeErrSrc.includes('captureClientError('));
    assert.ok(routeErrSrc.includes("boundary: 'route-error'"));
    assert.ok(globalErrSrc.includes('captureClientError('));
    assert.ok(globalErrSrc.includes("boundary: 'global-error'"));
    assert.ok(reactErrBoundarySrc.includes('captureClientError('));
    assert.ok(reactErrBoundarySrc.includes("boundary: 'react-error-boundary'"));
    assert.ok(obsProviderSrc.includes('captureClientError('));
    assert.ok(obsProviderSrc.includes('trackProductEvent('));

    // PostHog funnel events
    assert.ok(readSource('src/components/auth/LoginPasswordForm.tsx').includes("'auth_login_completed'"));
    assert.ok(readSource('src/components/auth/RegisterOtpForm.tsx').includes("'auth_signup_completed'"));
    const examStudioSrc = readSource('src/components/exam/ExamStudio.tsx');
    assert.ok(examStudioSrc.includes("'exam_started'"));
    assert.ok(examStudioSrc.includes("'exam_submitted'"));
    const checkoutModalSrc = readSource('src/components/BillingCheckoutModal.tsx');
    assert.ok(checkoutModalSrc.includes("'checkout_opened'"));
    assert.ok(checkoutModalSrc.includes("'checkout_paid'"));

    // Server error tracking in 7 critical API routes
    const criticalRoutes = [
      'src/app/api/billing/checkout/route.ts',
      'src/app/api/billing/payos/webhook/route.ts',
      'src/app/api/billing/redeem/route.ts',
      'src/app/api/auth/login/route.ts',
      'src/app/api/auth/register/verify/route.ts',
      'src/app/api/auth/google/callback/route.ts',
      'src/app/api/exam-tutor/route.ts',
    ];
    for (const rel of criticalRoutes) {
      const src = readSource(rel);
      assert.ok(src.includes("from '@/lib/observability.server'"), `${rel} must import observability.server`);
      assert.ok(src.includes('captureServerError('), `${rel} must invoke captureServerError`);
    }

    // CSP connect-src allows Sentry & PostHog without bare `https:`
    const nextCfg = readSource('next.config.ts');
    const connectLine = nextCfg.split('\n').find((l) => l.includes('connect-src')) || '';
    assert.ok(connectLine.includes('https://*.ingest.sentry.io'));
    assert.ok(connectLine.includes('https://*.ingest.us.sentry.io'));
    assert.ok(connectLine.includes('https://*.ingest.de.sentry.io'));
    assert.ok(connectLine.includes('https://us.i.posthog.com'));
    assert.ok(connectLine.includes('https://eu.i.posthog.com'));
    assert.ok(!/(?:^|\s)https:(?:\s|'|"|;|$)/.test(connectLine), 'CSP connect-src must NOT contain bare https:');
  });

  it('Wave 1A: scrubs Vietnamese mobile numbers without breaking IDs/scores, dedupes client errors (60s / max 10), and tracks screen views', () => {
    // 1. Vietnamese phone PII scrubber
    const safeMsg = sanitizeTelemetryMessage(
      'Call 0912345678 or 038-123-4567 or +84 709 888 999; keep order_0912345678, id 09123456789, score 990, price 149000',
      600
    );
    assert.ok(!safeMsg.includes('0912345678 '));
    assert.ok(!safeMsg.includes('038-123-4567'));
    assert.ok(!safeMsg.includes('+84 709 888 999'));
    assert.ok(safeMsg.includes('[REDACTED_PHONE]'));
    assert.ok(safeMsg.includes('order_0912345678'), 'Must preserve ID containing phone-like digits');
    assert.ok(safeMsg.includes('09123456789'), 'Must preserve 11-digit numeric IDs');
    assert.ok(safeMsg.includes('score 990'));
    assert.ok(safeMsg.includes('price 149000'));

    const safeRec = sanitizeTelemetryRecord({ phone: '0987654321', score: 850 });
    assert.equal(safeRec.phone, '[REDACTED_PHONE]');
    assert.equal(safeRec.score, 850);

    // 2. Client error dedupe (60s) + session cap (10) + trackScreenView
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevFetch = globalThis.fetch;
    const prevSentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    const prevPosthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const calls: Array<{ url: string; body: string }> = [];
    const mockStorage = new Map<string, string>();

    try {
      resetClientObservabilityStateForTests();
      (globalThis as Record<string, unknown>).window = {
        location: { origin: 'https://app.wordnest.vn', pathname: '/' },
        localStorage: {
          getItem: (k: string) => mockStorage.get(k) ?? null,
          setItem: (k: string, v: string) => mockStorage.set(k, v),
        },
      };
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(input), body: String(init?.body || '') });
        return new Response('', { status: 200 });
      }) as typeof fetch;

      process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://k@o1.ingest.sentry.io/1';
      // Same error fired twice within 60s -> only 1 sent
      captureClientError(new Error('Duplicate boom'));
      captureClientError(new Error('Duplicate boom'));
      assert.equal(calls.length, 1);

      // 15 unique errors -> capped at 10 total per session (1 already sent + 9 more)
      for (let i = 0; i < 15; i++) {
        captureClientError(new Error(`Unique error #${i}`));
      }
      assert.equal(calls.length, 10, 'Client Sentry errors must be capped at 10 per session');

      // trackScreenView dedupes consecutive identical tab names
      process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_testkey_1234567890';
      trackScreenView('home');
      trackScreenView('home');
      trackScreenView('exam');
      const phCalls = calls.filter((c) => c.url.includes('/capture/'));
      assert.equal(phCalls.length, 2);
      assert.ok(phCalls[0].body.includes('"screen":"home"'));
      assert.ok(phCalls[1].body.includes('"screen":"exam"'));
    } finally {
      resetClientObservabilityStateForTests();
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
      globalThis.fetch = prevFetch;
      if (prevSentryDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      else process.env.NEXT_PUBLIC_SENTRY_DSN = prevSentryDsn;
      if (prevPosthogKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
      else process.env.NEXT_PUBLIC_POSTHOG_KEY = prevPosthogKey;
    }
  });
});
