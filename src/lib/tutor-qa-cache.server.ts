import crypto from 'node:crypto';
import {
  getCloudGatewayUrl,
  getD1Config,
  getRequestBearerToken,
  isCloudGatewayMode,
} from './auth-db.server.ts';
import { isWordNestExclusiveExamId } from './feature-flags.ts';
import type {
  PedagogyStyle,
  TeacherPersonaId,
  TeachingAction,
  TutorBackendMode,
  TutorSpeedProfile,
} from '@/types/exam';

export const TUTOR_QA_CACHE_MAX_ENTRIES = 300;
export const TUTOR_QA_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const TUTOR_QA_L2_TIMEOUT_MS = 1200; // 1.2s fast fail-safe timeout for D1 L2
export const TUTOR_QA_L2_KIND = 'tutor_qa_v1';
export const TUTOR_QA_L2_KEY_PREFIX = 'tutor_qa:';
const TUTOR_QA_L2_MAX_KEY_LEN = 140;
const TUTOR_QA_L2_MAX_PAYLOAD_BYTES = 60 * 1024;

export interface CachedTutorQaPayload {
  actions: TeachingAction[];
  summaryText: string;
  voiceScript: string;
  replyChips: string[];
  provider: string;
  cachedAt: number;
}

interface CacheRecord {
  payload: CachedTutorQaPayload;
  expiresAt: number;
}

export interface TutorQaCacheStats {
  size: number;
  maxEntries: number;
  ttlMs: number;
  hits: number;
  misses: number;
  evictions: number;
}

export interface TutorQaCacheInstance {
  get(key: string): CachedTutorQaPayload | null;
  set(key: string, payload: Omit<CachedTutorQaPayload, 'cachedAt'>): void;
  delete(key: string): boolean;
  clear(): void;
  size(): number;
  getStats(): TutorQaCacheStats;
}

export interface TutorQaCacheKeyInput {
  examId: string;
  examOrigin?: string;
  isCustomPdf?: boolean;
  isClientCustomExam?: boolean;
  questionNumber: number;
  referencedQuestionNumbers?: number[];
  chatHistoryLength: number;
  backendMode: TutorBackendMode;
  personaId: TeacherPersonaId;
  pedagogy: PedagogyStyle;
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  speedProfile: TutorSpeedProfile;
  suppressAnswerReveal: boolean;
  userAnswer?: string;
  studentMessage?: string;
  hasPdfAttachment?: boolean;
}

const STANDARD_EXPLAIN_PATTERN =
  /^(?:cô\s*my\s*(?:ơi\s*)?)?(?:hãy\s*)?(?:giải(?:\s*thích)?(?:\s*chi\s*tiết|\s*đáp\s*án|\s*giúp\s*(?:mình|em))?|phân\s*tích|hướng\s*dẫn|chữa|xem\s*giúp|cho\s*(?:mình|em)\s*(?:xem\s*)?đáp\s*án|đáp\s*án(?:\s*câu\s*(?:này|\d+))?(?:\s*là\s*gì)?|câu\s*(?:này|\d+)\s*(?:làm\s*(?:thế\s*)?nào|làm\s*sao|chọn\s*(?:gì|đáp\s*án\s*nào)|giải\s*(?:thế\s*)?nào|là\s*gì)|tại\s*sao\s*(?:lại\s*)?chọn\s*đáp\s*án\s*này|explain(?:\s+this(?:\s+question)?)?|why\s+is\s+this\s+the\s+answer)(?:\s*câu\s*(?:này|\d+))?(?:\s*giúp\s*(?:mình|em))?[\s?!.,]*$/i;

const STANDARD_HINT_PATTERN =
  /^(?:cô\s*my\s*(?:ơi\s*)?)?(?:cho\s*(?:mình|em)\s*)?(?:xin\s*)?(?:gợi\s*ý|hint)(?:\s*câu\s*(?:này|\d+))?(?:\s*giúp\s*(?:mình|em))?[\s?!.,]*$/i;

/**
 * Classifies whether a Turn 1 student message is a standard initial explanation/hint prompt
 * eligible for shared Turn 1 caching. Free-form, quoted, or custom follow-up questions return null.
 */
export function classifyStandardTurn1Intent(
  studentMessage?: string
): 'default' | 'explain' | 'hint' | null {
  const clean = String(studentMessage || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'default';
  if (clean.length > 100) return null;
  // Quoted selections or backticks indicate custom text snippets — never cache
  if (/["'`«»]/.test(clean)) return null;
  if (STANDARD_EXPLAIN_PATTERN.test(clean)) return 'explain';
  if (STANDARD_HINT_PATTERN.test(clean)) return 'hint';
  return null;
}

/**
 * Builds a deterministic cache key ONLY for eligible Turn 1 requests on WordNest exclusive exams.
 * Returns null if the request should bypass the Turn 1 cache.
 */
export function buildTutorQaCacheKey(input: TutorQaCacheKeyInput): string | null {
  if (input.chatHistoryLength !== 0) return null;
  const examId = String(input.examId || '').trim();
  if (!examId) return null;
  if (!Number.isInteger(input.questionNumber) || input.questionNumber <= 0) return null;
  if (input.isCustomPdf || input.isClientCustomExam || input.hasPdfAttachment) return null;

  const isExclusive =
    input.examOrigin === 'ai_generated' || isWordNestExclusiveExamId(examId);
  if (!isExclusive) return null;

  if (input.backendMode !== 'auto' && input.backendMode !== 'gemini') return null;
  if (
    input.trigger !== 'student_ask' &&
    input.trigger !== 'after_answer' &&
    input.trigger !== 'review'
  ) {
    return null;
  }

  if (
    Array.isArray(input.referencedQuestionNumbers) &&
    input.referencedQuestionNumbers.some((n) => n !== input.questionNumber)
  ) {
    return null;
  }

  const intent = classifyStandardTurn1Intent(input.studentMessage);
  if (!intent) return null;

  const normAnswer = String(input.userAnswer || '')
    .trim()
    .toUpperCase()
    .slice(0, 16) || 'NONE';

  return [
    'v1',
    examId,
    `q${input.questionNumber}`,
    input.personaId,
    input.pedagogy,
    input.trigger,
    input.speedProfile,
    input.suppressAnswerReveal ? 'sr1' : 'sr0',
    `ans:${normAnswer}`,
    intent,
  ].join('|');
}

export function createTutorQaCache(options?: {
  maxEntries?: number;
  ttlMs?: number;
  now?: () => number;
}): TutorQaCacheInstance {
  const maxEntries = Math.max(1, Math.round(options?.maxEntries ?? TUTOR_QA_CACHE_MAX_ENTRIES));
  const ttlMs = Math.max(1000, Math.round(options?.ttlMs ?? TUTOR_QA_CACHE_TTL_MS));
  const nowFn = options?.now ?? Date.now;

  const store = new Map<string, CacheRecord>();
  let hits = 0;
  let misses = 0;
  let evictions = 0;

  return {
    get(key: string): CachedTutorQaPayload | null {
      const record = store.get(key);
      if (!record) {
        misses++;
        return null;
      }
      if (nowFn() > record.expiresAt) {
        store.delete(key);
        misses++;
        return null;
      }
      // LRU refresh: move to most-recently-used position
      store.delete(key);
      store.set(key, record);
      hits++;
      return record.payload;
    },

    set(key: string, payload: Omit<CachedTutorQaPayload, 'cachedAt'>): void {
      if (store.has(key)) {
        store.delete(key);
      } else if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
          evictions++;
        }
      }
      const now = nowFn();
      store.set(key, {
        payload: {
          ...payload,
          cachedAt: now,
        },
        expiresAt: now + ttlMs,
      });
    },

    delete(key: string): boolean {
      return store.delete(key);
    },

    clear(): void {
      store.clear();
      hits = 0;
      misses = 0;
      evictions = 0;
    },

    size(): number {
      return store.size;
    },

    getStats(): TutorQaCacheStats {
      return {
        size: store.size,
        maxEntries,
        ttlMs,
        hits,
        misses,
        evictions,
      };
    },
  };
}

const GLOBAL_CACHE_SYMBOL = Symbol.for('wordnest.tutorQaCache.v1');

function getGlobalTutorQaCache(): TutorQaCacheInstance {
  const g = globalThis as Record<symbol, TutorQaCacheInstance | undefined>;
  if (!g[GLOBAL_CACHE_SYMBOL]) {
    g[GLOBAL_CACHE_SYMBOL] = createTutorQaCache();
  }
  return g[GLOBAL_CACHE_SYMBOL]!;
}

export function getTutorQaCacheEntry(key: string): CachedTutorQaPayload | null {
  return getGlobalTutorQaCache().get(key);
}

export function setTutorQaCacheEntry(
  key: string,
  payload: Omit<CachedTutorQaPayload, 'cachedAt'>
): void {
  getGlobalTutorQaCache().set(key, payload);
}

export function clearTutorQaCache(): void {
  getGlobalTutorQaCache().clear();
}

export function getTutorQaCacheStats(): TutorQaCacheStats {
  return getGlobalTutorQaCache().getStats();
}

/**
 * Maps a deterministic Turn 1 cache key to a Cloudflare D1 `exam_ai_cache` key (<= 140 chars).
 */
export function toPersistentTutorQaCacheKey(cacheKey: string): string {
  const clean = String(cacheKey || '').trim();
  const prefixed = `${TUTOR_QA_L2_KEY_PREFIX}${clean}`;
  if (prefixed.length <= TUTOR_QA_L2_MAX_KEY_LEN) return prefixed;
  const hash = crypto.createHash('sha256').update(clean).digest('hex').slice(0, 32);
  return `${TUTOR_QA_L2_KEY_PREFIX}h:${hash}`;
}

function clampL2TimeoutMs(timeoutMs?: number): number {
  const num = Number(timeoutMs);
  if (!Number.isFinite(num) || num <= 0) return TUTOR_QA_L2_TIMEOUT_MS;
  return Math.max(200, Math.min(5000, Math.round(num)));
}

/**
 * Two-tier Turn 1 cache lookup:
 * 1. L1 RAM LRU (<1ms, zero network I/O)
 * 2. L2 Cloudflare D1 `exam_ai_cache` (non-blocking short timeout 1.2s, 100% fail-safe in `local_file` mode)
 * On L2 hit, automatically backfills L1 RAM.
 */
export async function readPersistentTutorQaCache(
  cacheKey: string,
  options?: { bearerToken?: string; timeoutMs?: number; now?: () => number }
): Promise<CachedTutorQaPayload | null> {
  const cleanKey = String(cacheKey || '').trim();
  if (!cleanKey) return null;

  // L1 RAM hit (<1ms)
  const l1Hit = getTutorQaCacheEntry(cleanKey);
  if (l1Hit) return l1Hit;

  // L2 Cloudflare D1 `exam_ai_cache` lookup (fail-safe when D1 is unconfigured / local_file mode)
  try {
    const d1Key = toPersistentTutorQaCacheKey(cleanKey);
    let endpointUrl: string | null = null;
    let headers: Record<string, string> | null = null;

    const direct = getD1Config();
    if (direct) {
      endpointUrl = `${direct.url}/api/cache/exam-knowledge?key=${encodeURIComponent(d1Key)}`;
      headers = { 'X-WordNest-Worker-Secret': direct.secret };
    } else if (isCloudGatewayMode()) {
      const cloudUrl = getCloudGatewayUrl();
      const token = options?.bearerToken || getRequestBearerToken();
      if (cloudUrl && token) {
        endpointUrl = `${cloudUrl}/public/cache/exam-knowledge?key=${encodeURIComponent(d1Key)}`;
        headers = { Authorization: `Bearer ${token}` };
      }
    }

    if (!endpointUrl || !headers) return null;

    const res = await fetch(endpointUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(clampL2TimeoutMs(options?.timeoutMs)),
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const data = (await res.json().catch(() => null)) as {
      value?: unknown;
      updatedAt?: string | null;
    } | null;
    if (!data?.value || typeof data.value !== 'object') return null;

    const rawObj = data.value as Record<string, unknown>;
    const nowMs = (options?.now ?? Date.now)();
    const rawCachedAt =
      typeof rawObj.cachedAt === 'number' && Number.isFinite(rawObj.cachedAt)
        ? rawObj.cachedAt
        : data.updatedAt
          ? Date.parse(data.updatedAt)
          : NaN;
    if (Number.isFinite(rawCachedAt) && nowMs - rawCachedAt > TUTOR_QA_CACHE_TTL_MS) {
      return null;
    }

    const valid = isCacheableGeminiPayload(rawObj);
    if (!valid) return null;

    const entry: CachedTutorQaPayload = {
      actions: valid.actions,
      summaryText: valid.summaryText,
      voiceScript: valid.voiceScript,
      replyChips: valid.replyChips,
      provider: valid.provider,
      cachedAt: Number.isFinite(rawCachedAt) ? rawCachedAt : nowMs,
    };

    // Backfill L1 RAM so subsequent requests on this container stay <1ms
    setTutorQaCacheEntry(cleanKey, {
      actions: entry.actions,
      summaryText: entry.summaryText,
      voiceScript: entry.voiceScript,
      replyChips: entry.replyChips,
      provider: entry.provider,
    });
    return entry;
  } catch {
    // 100% fail-safe: timeout / network / parse errors never break tutor flow
    return null;
  }
}

/**
 * Non-blocking L2 write to Cloudflare D1 `exam_ai_cache` (short timeout 1.2s, 100% fail-safe).
 * Returns true if persisted to D1, false if skipped (`local_file` / unconfigured / oversized / error).
 */
export async function writePersistentTutorQaCache(
  cacheKey: string,
  payload: Omit<CachedTutorQaPayload, 'cachedAt'>,
  options?: { timeoutMs?: number }
): Promise<boolean> {
  const cleanKey = String(cacheKey || '').trim();
  if (!cleanKey) return false;

  const direct = getD1Config();
  if (!direct) return false;

  try {
    const value: CachedTutorQaPayload = {
      actions: payload.actions,
      summaryText: payload.summaryText,
      voiceScript: payload.voiceScript,
      replyChips: payload.replyChips,
      provider: payload.provider,
      cachedAt: Date.now(),
    };

    const bodyJson = JSON.stringify({
      key: toPersistentTutorQaCacheKey(cleanKey),
      kind: TUTOR_QA_L2_KIND,
      value,
    });
    if (Buffer.byteLength(bodyJson, 'utf8') > TUTOR_QA_L2_MAX_PAYLOAD_BYTES) {
      return false;
    }

    const res = await fetch(`${direct.url}/api/cache/exam-knowledge`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-WordNest-Worker-Secret': direct.secret,
      },
      body: bodyJson,
      signal: AbortSignal.timeout(clampL2TimeoutMs(options?.timeoutMs)),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

function isCacheableGeminiPayload(obj: Record<string, unknown>): CachedTutorQaPayload | null {
  const provider = typeof obj.provider === 'string' ? obj.provider : '';
  if (!provider.startsWith('gemini')) return null;
  if (obj.fallbackReason || obj.byokAuthError || obj.interrupted || obj.quotaExceeded) return null;

  const actions = Array.isArray(obj.actions) ? (obj.actions as TeachingAction[]) : [];
  const summaryText = typeof obj.summaryText === 'string' ? obj.summaryText.trim() : '';
  const voiceScript = typeof obj.voiceScript === 'string' ? obj.voiceScript.trim() : '';
  const replyChips = Array.isArray(obj.replyChips)
    ? obj.replyChips.filter((c): c is string => typeof c === 'string')
    : [];

  if (!summaryText && actions.length === 0) return null;
  return {
    actions,
    summaryText,
    voiceScript,
    replyChips,
    provider,
    cachedAt: Date.now(),
  };
}

/**
 * Builds an instant (< 50ms) NDJSON streaming or JSON response from a cached Turn 1 entry.
 */
export function buildCachedTutorResponse(
  entry: CachedTutorQaPayload,
  latencyMs: number,
  wantsStream: boolean
): Response {
  const safeLatency = Math.max(1, Math.round(latencyMs));
  if (!wantsStream) {
    return Response.json({
      actions: entry.actions,
      summaryText: entry.summaryText,
      voiceScript: entry.voiceScript,
      replyChips: entry.replyChips,
      provider: entry.provider,
      latencyMs: safeLatency,
      cached: true,
    });
  }

  const enc = new TextEncoder();
  const displayText =
    entry.summaryText ||
    entry.actions
      .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
      .map((a) => a.text)
      .join(' ')
      .trim();
  const clauseText = entry.voiceScript || displayText;

  const lines: string[] = [];
  if (displayText) {
    lines.push(JSON.stringify({ type: 'delta', text: displayText.replace(/<\/?en>/gi, '') }));
  }
  if (clauseText) {
    lines.push(JSON.stringify({ type: 'clause', text: clauseText }));
  }
  lines.push(
    JSON.stringify({
      type: 'done',
      actions: entry.actions,
      summaryText: entry.summaryText,
      voiceScript: entry.voiceScript,
      replyChips: entry.replyChips,
      provider: entry.provider,
      latencyMs: safeLatency,
      cached: true,
    })
  );

  return new Response(enc.encode(lines.join('\n') + '\n'), {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}

/**
 * Zero-buffering NDJSON stream tap: forwards every chunk immediately to the client while
 * capturing a clean Gemini `done` event into the Turn 1 cache on completion.
 */
export function wrapGeminiStreamForQaCache(response: Response, cacheKey: string): Response {
  if (!response.body) return response;

  const decoder = new TextDecoder();
  let lineBuf = '';

  const inspectLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.includes('"done"')) return;
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (parsed.type !== 'done') return;
      const cacheable = isCacheableGeminiPayload(parsed);
      if (cacheable) {
        const entry = {
          actions: cacheable.actions,
          summaryText: cacheable.summaryText,
          voiceScript: cacheable.voiceScript,
          replyChips: cacheable.replyChips,
          provider: cacheable.provider,
        };
        setTutorQaCacheEntry(cacheKey, entry);
        void writePersistentTutorQaCache(cacheKey, entry);
      }
    } catch {
      // Ignore malformed lines
    }
  };

  const tap = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      lineBuf += decoder.decode(chunk, { stream: true });
      const lines = lineBuf.split('\n');
      lineBuf = lines.pop() || '';
      for (const line of lines) inspectLine(line);
    },
    flush() {
      lineBuf += decoder.decode();
      if (lineBuf.trim()) inspectLine(lineBuf);
    },
  });

  const tappedBody = response.body.pipeThrough(tap);
  return new Response(tappedBody, {
    status: response.status,
    headers: response.headers,
  });
}

/**
 * Fire-and-forget capture for non-stream JSON Gemini responses into the Turn 1 cache.
 */
export function captureNonStreamResponseForQaCache(response: Response, cacheKey: string): void {
  void response
    .clone()
    .json()
    .then((data: unknown) => {
      if (!data || typeof data !== 'object') return;
      const cacheable = isCacheableGeminiPayload(data as Record<string, unknown>);
      if (cacheable) {
        const entry = {
          actions: cacheable.actions,
          summaryText: cacheable.summaryText,
          voiceScript: cacheable.voiceScript,
          replyChips: cacheable.replyChips,
          provider: cacheable.provider,
        };
        setTutorQaCacheEntry(cacheKey, entry);
        void writePersistentTutorQaCache(cacheKey, entry);
      }
    })
    .catch(() => {
      // Non-fatal
    });
}
