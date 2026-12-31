/**
 * Shared Pure Observability Core (Isomorphic: Client + Server)
 *
 * - Parses Sentry DSNs into Sentry Envelope API endpoints (`/api/{projectId}/envelope/`).
 * - Sanitizes PII (emails), JWTs, API keys, Bearer tokens, and secret key=value pairs.
 * - Builds 3-line NDJSON Sentry Envelopes with sanitized exception stacktrace frames.
 */

const RAW_APP_VERSION =
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_APP_VERSION) || '3.5.2';
export const OBSERVABILITY_RELEASE = `wordnest@${RAW_APP_VERSION}`;
export const OBSERVABILITY_WEB_CLIENT = `wordnest-web/${RAW_APP_VERSION}`;
export const OBSERVABILITY_SERVER_CLIENT = `wordnest-server/${RAW_APP_VERSION}`;

export interface ParsedSentryDsn {
  dsn: string;
  publicKey: string;
  projectId: string;
  envelopeEndpoint: string;
}

export interface SentryStackFrame {
  filename: string;
  function: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
}

export interface SentryEnvelopeContext {
  tags?: Record<string, string | undefined | null>;
  requestUrl?: string;
  platform?: 'javascript' | 'node';
  release?: string;
  environment?: string;
}

export type TelemetryPrimitive = string | number | boolean;

const SENSITIVE_KEY_RE =
  /(?:^|[_.-])(?:email|e-?mail|phone|otp|password|passwd|pwd|secret|token|api[-_]?key|checksum|authorization|cookie|session|credential|private[-_]?key)(?:$|[_.-])/i;

export function parseSentryDsn(
  dsn: string | undefined | null,
  clientTag: string = OBSERVABILITY_WEB_CLIENT
): ParsedSentryDsn | null {
  const raw = (dsn || '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const publicKey = u.username.trim();
    const projectId = u.pathname.replace(/^\/+/, '').split('/')[0]?.trim() || '';
    if (!publicKey || !projectId || !u.host) return null;
    const safeClient = (clientTag || OBSERVABILITY_WEB_CLIENT).trim();
    return {
      dsn: raw,
      publicKey,
      projectId,
      envelopeEndpoint: `${u.protocol}//${u.host}/api/${projectId}/envelope/?sentry_key=${encodeURIComponent(publicKey)}&sentry_version=7&sentry_client=${safeClient}`,
    };
  } catch {
    return null;
  }
}

export function sanitizeTelemetryMessage(input: string, maxLength: number = 600): string {
  const raw = String(input || '');
  const sanitized = raw
    // 1. JWTs (header.payload[.signature])
    .replace(/\beyJ[A-Za-z0-9_-]{5,}\.eyJ[A-Za-z0-9_-]{5,}(?:\.[A-Za-z0-9_-]*)?\b/g, '[REDACTED_JWT]')
    // 2. Known API keys / tokens (Google AIza, Gemini AQ., Resend re_, OpenAI sk-, Groq gsk_, PostHog phc_)
    .replace(
      /(?:AIza[0-9A-Za-z_-]{15,}|AQ\.[0-9A-Za-z._-]{15,}|re_[0-9A-Za-z_-]{10,}|(?:gsk|phc)_[0-9A-Za-z_-]{10,}|sk-[0-9A-Za-z_-]{10,})/g,
      '[REDACTED_SECRET]'
    )
    // 3. Bearer tokens (preserve already-redacted placeholders like [REDACTED_JWT])
    .replace(
      /\bBearer\s+(?!\[REDACTED_[A-Z]+\])[A-Za-z0-9._~+/=-]+/gi,
      'Bearer [REDACTED_SECRET]'
    )
    // 4. Key-value pairs for secret/token/key/password/checksum/authorization
    .replace(
      /\b([A-Za-z0-9_.-]*(?:secret|token|key|password|passwd|checksum|authorization)[A-Za-z0-9_.-]*)\s*([=:])\s*(?:"([^"]*)"|'([^']*)'|([^\s,&;'"}\]]+))/gi,
      (_match, k: string, sep: string, q1?: string, q2?: string, bare?: string) => {
        const val = (q1 ?? q2 ?? bare ?? '').trim();
        if (/^(?:Bearer\s+)?\[REDACTED_[A-Z]+\]$/.test(val)) {
          return `${k}${sep}${val}`;
        }
        return `${k}${sep}[REDACTED_SECRET]`;
      }
    )
    // 5. Email addresses (PII)
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    // 6. Vietnamese mobile phone numbers (03/05/07/08/09 or +84 prefix, exact 10-digit national number, excluding IDs/scores)
    .replace(
      /(?<![A-Za-z0-9_])(?:\+84[\s.-]?|0)(?:3|5|7|8|9)\d(?:[\s.-]?\d){7}(?![A-Za-z0-9_])/g,
      '[REDACTED_PHONE]'
    );

  return sanitized.slice(0, Math.max(16, maxLength));
}

export function sanitizeTelemetryRecord(
  record?: Record<string, TelemetryPrimitive | undefined | null> | null
): Record<string, TelemetryPrimitive> {
  const out: Record<string, TelemetryPrimitive> = {};
  if (!record || typeof record !== 'object') return out;

  for (const [rawKey, value] of Object.entries(record)) {
    if (value === undefined || value === null) continue;
    const key = String(rawKey).trim().slice(0, 64);
    if (!key) continue;

    if (SENSITIVE_KEY_RE.test(key)) {
      if (typeof value === 'string') {
        out[key] = /email/i.test(key)
          ? '[REDACTED_EMAIL]'
          : /phone/i.test(key)
            ? '[REDACTED_PHONE]'
            : '[REDACTED_SECRET]';
      }
      continue;
    }

    if (typeof value === 'string') {
      out[key] = sanitizeTelemetryMessage(value, 300);
    } else if (typeof value === 'number') {
      if (Number.isFinite(value)) out[key] = value;
    } else if (typeof value === 'boolean') {
      out[key] = value;
    }
  }

  return out;
}

export function sanitizeTelemetryTags(
  tags?: Record<string, string | undefined | null> | null
): Record<string, string> {
  const sanitized = sanitizeTelemetryRecord(tags);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sanitized)) {
    out[k] = String(v).slice(0, 200);
  }
  return out;
}

export function parseErrorStackFrames(stack?: string): SentryStackFrame[] {
  if (!stack || typeof stack !== 'string') return [];
  const lines = stack.split(/\r?\n/);
  const parsedFrames: SentryStackFrame[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // V8 / Node format: "at fnName (file:line:col)" or "at file:line:col"
    const v8WithFn = line.match(/^at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)$/);
    if (v8WithFn) {
      const fnName = sanitizeTelemetryMessage(v8WithFn[1], 120);
      const filename = sanitizeTelemetryMessage(v8WithFn[2], 240);
      parsedFrames.push({
        function: fnName || '<anonymous>',
        filename,
        lineno: Number(v8WithFn[3]),
        colno: Number(v8WithFn[4]),
        in_app: !filename.includes('node_modules') && !filename.startsWith('node:'),
      });
      continue;
    }

    const v8Bare = line.match(/^at\s+(.+?):(\d+):(\d+)$/);
    if (v8Bare) {
      const filename = sanitizeTelemetryMessage(v8Bare[1], 240);
      parsedFrames.push({
        function: '<anonymous>',
        filename,
        lineno: Number(v8Bare[2]),
        colno: Number(v8Bare[3]),
        in_app: !filename.includes('node_modules') && !filename.startsWith('node:'),
      });
      continue;
    }

    // Firefox / Safari format: "fnName@file:line:col"
    const gecko = line.match(/^([^@]*)@(.+?):(\d+):(\d+)$/);
    if (gecko) {
      const fnName = sanitizeTelemetryMessage(gecko[1] || '<anonymous>', 120);
      const filename = sanitizeTelemetryMessage(gecko[2], 240);
      parsedFrames.push({
        function: fnName || '<anonymous>',
        filename,
        lineno: Number(gecko[3]),
        colno: Number(gecko[4]),
        in_app: !filename.includes('node_modules') && !filename.startsWith('node:'),
      });
    }
  }

  // Sentry expects frames ordered oldest -> newest (crash frame last)
  return parsedFrames.slice(0, 30).reverse();
}

export function generateSentryEventId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID().replace(/-/g, '').toLowerCase();
    }
  } catch {
    // Fallback below
  }
  let hex = '';
  while (hex.length < 32) {
    hex += Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  }
  return hex.slice(0, 32);
}

function isEnvelopeContextObject(
  input: unknown
): input is SentryEnvelopeContext {
  if (!input || typeof input !== 'object') return false;
  const obj = input as Record<string, unknown>;
  return (
    'tags' in obj ||
    'requestUrl' in obj ||
    'platform' in obj ||
    'release' in obj ||
    'environment' in obj
  );
}

export function buildSentryEnvelope(
  err: unknown,
  dsn: string,
  context?: Record<string, string | undefined | null> | SentryEnvelopeContext
): string {
  const parsed = parseSentryDsn(dsn);
  const eventId = generateSentryEventId();
  const sentAt = new Date().toISOString();
  const timestamp = Date.now() / 1000;

  let platform: 'javascript' | 'node' = 'javascript';
  let release = OBSERVABILITY_RELEASE;
  let environment: string | undefined;
  let requestUrl: string | undefined;
  let rawTags: Record<string, string | undefined | null> = {};

  if (context && isEnvelopeContextObject(context)) {
    if (context.platform === 'node' || context.platform === 'javascript') {
      platform = context.platform;
    }
    if (typeof context.release === 'string' && context.release.trim()) {
      release = context.release.trim();
    }
    if (typeof context.environment === 'string' && context.environment.trim()) {
      environment = context.environment.trim();
    }
    if (typeof context.requestUrl === 'string' && context.requestUrl.trim()) {
      requestUrl = context.requestUrl.trim();
    }
    if (context.tags && typeof context.tags === 'object') {
      rawTags = { ...context.tags };
    }
  } else if (context && typeof context === 'object') {
    rawTags = { ...context };
  }

  const errType = sanitizeTelemetryMessage(
    err instanceof Error ? err.name || 'Error' : 'Error',
    120
  );
  const errValue = sanitizeTelemetryMessage(
    err instanceof Error ? err.message || 'Unknown error' : String(err || 'Unknown error'),
    600
  );
  const message = sanitizeTelemetryMessage(`${errType}: ${errValue}`, 600);
  const frames = parseErrorStackFrames(err instanceof Error ? err.stack : undefined);
  const sanitizedTags = sanitizeTelemetryTags(rawTags);
  const sanitizedRequestUrl = requestUrl ? sanitizeTelemetryMessage(requestUrl, 300) : undefined;

  const envelopeHeader = {
    event_id: eventId,
    dsn: parsed?.dsn ?? dsn.trim(),
    sent_at: sentAt,
  };

  const itemHeader = {
    type: 'event',
    content_type: 'application/json',
  };

  const eventPayload = {
    event_id: eventId,
    timestamp,
    level: 'error' as const,
    platform,
    release,
    ...(environment ? { environment } : {}),
    message,
    exception: {
      values: [
        {
          type: errType,
          value: errValue,
          stacktrace: {
            frames,
          },
        },
      ],
    },
    tags: sanitizedTags,
    request: sanitizedRequestUrl ? { url: sanitizedRequestUrl } : {},
  };

  return [
    JSON.stringify(envelopeHeader),
    JSON.stringify(itemHeader),
    JSON.stringify(eventPayload),
  ].join('\n');
}
