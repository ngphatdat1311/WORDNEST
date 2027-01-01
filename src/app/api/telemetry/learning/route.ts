import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { getStorageMode } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export const MAX_TELEMETRY_PAYLOAD_BYTES = 16 * 1024; // 16 KB

const ALLOWED_EVENT_TYPES = new Set([
  'exam_submit_batch',
  'audio_hotspot_batch',
  'vocab_signal_batch',
  'tutor_feedback',
] as const);

export type LearningTelemetryEventType =
  | 'exam_submit_batch'
  | 'audio_hotspot_batch'
  | 'vocab_signal_batch'
  | 'tutor_feedback';

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/i;

const PII_KEY_RE =
  /^(?:user_?id|uid|email|e_?mail|user_?name|display_?name|full_?name|first_?name|last_?name|name|phone|phone_?number|mobile|tel|ip|ip_?address|client_?ip|user_?agent|ua|cookie|token|access_?token|refresh_?token|auth|authorization|password|passwd|secret|address|street|note|free_?text|raw_?message|message|content|prompt|transcript)$/i;

const EMAIL_VALUE_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_VALUE_RE = /(?:\+?\d[\d\s\-().]{7,}\d)/;

const EPHEMERAL_SALT_SYMBOL = Symbol.for('wordnest.analyticsSaltEphemeral.v1');
const globalForSalt = globalThis as unknown as Record<symbol, unknown>;

const TELEMETRY_HEADERS = {
  ...PRIVATE_NO_STORE_HEADERS,
  'X-Content-Type-Options': 'nosniff',
} as const;

function resolveAnalyticsSaltKey(): string {
  const configured = (process.env.ANALYTICS_SALT_KEY || '').trim();
  if (configured) return configured;

  const sessionSecret = (process.env.WORDNEST_SESSION_SECRET || '').trim();
  if (sessionSecret) return `wordnest:analytics-salt:v1:${sessionSecret}`;

  const cached = globalForSalt[EPHEMERAL_SALT_SYMBOL];
  if (typeof cached === 'string' && cached.length >= 32) {
    return cached;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  globalForSalt[EPHEMERAL_SALT_SYMBOL] = generated;
  return generated;
}

export function computeSaltEpoch(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
  return `${year}-Q${quarter}`;
}

export function computeAnonLearnerHash(userId: string, saltEpoch: string): string {
  const saltKey = resolveAnalyticsSaltKey();
  return crypto
    .createHmac('sha256', `${saltKey}:${saltEpoch}`)
    .update(`wordnest:learner:v1:${userId}`)
    .digest('hex')
    .slice(0, 24);
}

function sanitizeTelemetryValue(value: unknown, depth: number): unknown {
  if (depth > 4) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (EMAIL_VALUE_RE.test(trimmed) || PHONE_VALUE_RE.test(trimmed)) {
      return '[REDACTED]';
    }
    return trimmed.slice(0, 120);
  }
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    const limit = Math.min(value.length, 200);
    for (let i = 0; i < limit; i++) {
      const sanitized = sanitizeTelemetryValue(value[i], depth + 1);
      if (sanitized !== undefined) out.push(sanitized);
    }
    return out;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>);
    let kept = 0;
    for (const [k, v] of entries) {
      if (kept >= 50) break;
      if (PII_KEY_RE.test(k)) continue;
      if (!/^[a-zA-Z0-9_.-]{1,48}$/.test(k)) continue;
      const sanitized = sanitizeTelemetryValue(v, depth + 1);
      if (sanitized !== undefined) {
        out[k] = sanitized;
        kept += 1;
      }
    }
    return out;
  }
  return undefined;
}

function getLocalSpoolPath(): string {
  const override = (process.env.WORDNEST_TELEMETRY_SPOOL_PATH || '').trim();
  if (override) return path.resolve(override);
  return path.resolve(process.cwd(), 'data', 'telemetry-spool.jsonl');
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rateDecision = checkApiRateLimit(API_RATE_LIMITS.telemetryLearning, auth.user.id);
  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        error: 'Gửi dữ liệu học tập quá nhanh. Vui lòng thử lại sau.',
        retryAfterSec: rateDecision.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          ...TELEMETRY_HEADERS,
          'Retry-After': String(rateDecision.retryAfterSec),
        },
      }
    );
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLen = Number(contentLengthHeader);
    if (Number.isFinite(declaredLen) && declaredLen > MAX_TELEMETRY_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Payload telemetry vượt quá giới hạn 16KB.' },
        { status: 413, headers: TELEMETRY_HEADERS }
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { error: 'Không thể đọc nội dung yêu cầu.' },
      { status: 400, headers: TELEMETRY_HEADERS }
    );
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_TELEMETRY_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: 'Payload telemetry vượt quá giới hạn 16KB.' },
      { status: 413, headers: TELEMETRY_HEADERS }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu telemetry không phải JSON hợp lệ.' },
      { status: 400, headers: TELEMETRY_HEADERS }
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return NextResponse.json(
      { error: 'Dữ liệu telemetry phải là một JSON object.' },
      { status: 400, headers: TELEMETRY_HEADERS }
    );
  }

  const rawObj = parsed as Record<string, unknown>;
  const eventType = typeof rawObj.eventType === 'string' ? rawObj.eventType.trim() : '';
  if (!ALLOWED_EVENT_TYPES.has(eventType as LearningTelemetryEventType)) {
    return NextResponse.json(
      {
        error:
          'eventType không hợp lệ. Chỉ chấp nhận: exam_submit_batch, audio_hotspot_batch, vocab_signal_batch, tutor_feedback.',
      },
      { status: 400, headers: TELEMETRY_HEADERS }
    );
  }

  let examId: string | null = null;
  if (typeof rawObj.examId === 'string' && rawObj.examId.trim()) {
    const candidate = rawObj.examId.trim();
    if (!SAFE_EXAM_ID_RE.test(candidate)) {
      return NextResponse.json(
        { error: 'examId không hợp lệ.' },
        { status: 400, headers: TELEMETRY_HEADERS }
      );
    }
    examId = candidate;
  }

  const rawPayloadSource =
    rawObj.payload !== undefined ? rawObj.payload : { ...rawObj, eventType: undefined, examId: undefined };
  const sanitizedPayload = sanitizeTelemetryValue(rawPayloadSource, 0);

  const now = new Date();
  const saltEpoch = computeSaltEpoch(now);
  const anonLearnerHash = computeAnonLearnerHash(auth.user.id, saltEpoch);

  const spoolRecord = {
    id: `tel_${crypto.randomUUID()}`,
    anonLearnerHash,
    saltEpoch,
    eventType: eventType as LearningTelemetryEventType,
    examId,
    payload: sanitizedPayload ?? {},
    createdAt: now.toISOString(),
  };

  if (getStorageMode() === 'local_file') {
    const spoolPath = getLocalSpoolPath();
    try {
      await fs.mkdir(path.dirname(spoolPath), { recursive: true });
      await fs.appendFile(spoolPath, `${JSON.stringify(spoolRecord)}\n`, 'utf8');
    } catch (err) {
      console.error('[POST /api/telemetry/learning] Failed writing local spool:', err);
      return NextResponse.json(
        { error: 'Không thể ghi nhận dữ liệu telemetry lúc này.' },
        { status: 500, headers: TELEMETRY_HEADERS }
      );
    }
  }

  return NextResponse.json(
    {
      ok: true,
      accepted: true,
      id: spoolRecord.id,
      eventType: spoolRecord.eventType,
      saltEpoch,
      anonLearnerHash,
    },
    { status: 202, headers: TELEMETRY_HEADERS }
  );
}
