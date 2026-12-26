export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Lightweight in-memory LRU cache with TTL for Next.js API routes.
 * Protects external translation/dictionary/YouTube quotas and cuts repeat latency to <1ms.
 */
export class TtlLruCache<T> {
  private map = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 500, defaultTtlMs = 6 * 60 * 60 * 1000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency (Map preserves insertion order)
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs, now = Date.now()): void {
    if (this.maxEntries <= 0 || ttlMs <= 0) {
      this.map.delete(key);
      return;
    }
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, { value, expiresAt: now + ttlMs });
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }
}

/**
 * Simple sliding-window per-client rate limiter for API routes.
 * Prevents open-proxy abuse while staying generous for real learners (including batch IPA fill).
 */
export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 90, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  allow(clientKey: string, now = Date.now()): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const cutoff = now - this.windowMs;
    const prev = (this.hits.get(clientKey) || []).filter((ts) => ts > cutoff);

    if (prev.length >= this.maxRequests) {
      this.hits.set(clientKey, prev);
      const oldest = prev[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    prev.push(now);
    // Refresh recency in Map order so LRU eviction drops stalest keys first
    this.hits.delete(clientKey);
    this.hits.set(clientKey, prev);

    // Bounded-memory cleanup: purge expired entries, then evict oldest keys if still above cap
    const MAX_KEYS = 2000;
    if (this.hits.size > MAX_KEYS) {
      for (const [k, arr] of this.hits.entries()) {
        if (!arr.length || arr[arr.length - 1] <= cutoff) {
          this.hits.delete(k);
        }
        if (this.hits.size <= MAX_KEYS) break;
      }
      while (this.hits.size > MAX_KEYS) {
        const oldestKey = this.hits.keys().next().value;
        if (oldestKey === undefined) break;
        this.hits.delete(oldestKey);
      }
    }

    return { allowed: true, remaining: this.maxRequests - prev.length, retryAfterSec: 0 };
  }
}

const IPV4_RE =
  /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

function isValidIpv6(candidate: string): boolean {
  if (candidate.length < 2 || candidate.length > 45) return false;
  if (!/^[0-9a-fA-F:.]+$/.test(candidate)) return false;
  if (candidate.includes(':::')) return false;
  const doubleColonCount = candidate.split('::').length - 1;
  if (doubleColonCount > 1) return false;
  const parts = candidate.split('::');
  const left = parts[0] ? parts[0].split(':') : [];
  const right = parts[1] ? parts[1].split(':') : [];
  const checkGroup = (g: string, isLast: boolean): boolean => {
    if (!g) return false;
    if (isLast && g.includes('.')) return IPV4_RE.test(g);
    return /^[0-9a-fA-F]{1,4}$/.test(g);
  };
  if (!left.every((g, i) => checkGroup(g, !parts[1] && i === left.length - 1))) return false;
  if (!right.every((g, i) => checkGroup(g, i === right.length - 1))) return false;
  const lastGroup = parts[1] ? right[right.length - 1] : left[left.length - 1];
  const totalGroups = left.length + right.length + (lastGroup?.includes('.') ? 1 : 0);
  return doubleColonCount === 1 ? totalGroups < 8 : totalGroups === 8;
}

export function sanitizeIpCandidate(raw?: string | null): string | null {
  if (!raw) return null;
  let candidate = raw.trim();
  if (!candidate || candidate.length > 45) return null;
  // Strip optional IPv4-mapped IPv6 prefix or bracketed port
  if (candidate.startsWith('[') && candidate.includes(']')) {
    candidate = candidate.slice(1, candidate.indexOf(']'));
  }
  if (IPV4_RE.test(candidate)) return candidate;
  if (candidate.includes(':') && isValidIpv6(candidate)) return candidate.toLowerCase();
  return null;
}

function computeFallbackClientBucket(headers: { get: (name: string) => string | null }): string {
  const ua = (headers.get('user-agent') || '').trim().slice(0, 200);
  const lang = (headers.get('accept-language') || '').trim().slice(0, 80);
  if (!ua && !lang) return 'local';
  const input = `${ua}|${lang}`;
  // Deterministic dual 32-bit FNV-1a fingerprint (Edge/Node compatible, prevents global single-bucket DoS)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i & 0xff) << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `direct:${hex1}${hex2}`;
}

export function getClientIp(
  headers: { get: (name: string) => string | null },
  options?: { strictProxyOnly?: boolean }
): string {
  const readRightmost = (raw: string | null): string | null => {
    if (!raw) return null;
    const parts = raw
      .split(',')
      .map((s) => sanitizeIpCandidate(s))
      .filter((s): s is string => Boolean(s));
    return parts[parts.length - 1] || null;
  };

  // 1. If operator configured a single explicit trusted proxy header, honor ONLY that header
  // so clients cannot spoof alternate CDN headers (e.g. cf-connecting-ip on Vercel/Node).
  const explicitHeader =
    typeof process !== 'undefined' ? (process.env.TRUSTED_PROXY_HEADER || '').trim().toLowerCase() : '';
  if (explicitHeader) {
    const picked = readRightmost(headers.get(explicitHeader));
    if (picked) return picked;
    return computeFallbackClientBucket(headers);
  }

  // 2. Platform-managed edge headers (only honored when running on that platform).
  // Security (S1/T7-17): Never trust client-spoofable cf-connecting-ip / x-vercel-forwarded-for
  // outside their respective platforms unless explicitly configured via TRUSTED_PROXY_HEADER.
  const isVercel = typeof process !== 'undefined' && Boolean(process.env.VERCEL);
  if (isVercel) {
    const vercelIp = readRightmost(headers.get('x-vercel-forwarded-for'));
    if (vercelIp) return vercelIp;
  }

  const isCfPages = typeof process !== 'undefined' && Boolean(process.env.CF_PAGES);
  if (isCfPages) {
    const cfIp = sanitizeIpCandidate(headers.get('cf-connecting-ip'));
    if (cfIp) return cfIp;
  }

  // 3. In production (or strict auth mode), NEVER blindly trust spoofable x-real-ip / x-forwarded-for
  // without an explicit TRUSTED_PROXY_HEADER. In local dev/test non-strict mode, keep rightmost
  // x-forwarded-for compatibility for local proxy testing.
  const isProd = typeof process !== 'undefined' && process.env.NODE_ENV === 'production';
  if (!isProd && !options?.strictProxyOnly) {
    const xffIp = readRightmost(headers.get('x-forwarded-for'));
    if (xffIp) return xffIp;
  }

  return computeFallbackClientBucket(headers);
}

/**
 * Resolves a Gemini API key from `x-gemini-key` header or server env.
 * If a caller explicitly provides a non-empty `x-gemini-key` that fails format validation,
 * returns `invalidHeaderKey: true` so routes reject with HTTP 400 instead of silently falling
 * back to burning the server's `GEMINI_API_KEY` quota.
 */
export function resolveGeminiApiKey(
  headers: { get: (name: string) => string | null },
  serverKey = typeof process !== 'undefined' ? process.env.GEMINI_API_KEY || '' : ''
): { apiKey: string; fromClientHeader: boolean; invalidHeaderKey: boolean } {
  const rawHeader = (headers.get('x-gemini-key') || '').trim();
  if (rawHeader) {
    if (rawHeader.length >= 20 && rawHeader.length <= 200 && /^[\x21-\x7E]+$/.test(rawHeader)) {
      return { apiKey: rawHeader, fromClientHeader: true, invalidHeaderKey: false };
    }
    return { apiKey: '', fromClientHeader: true, invalidHeaderKey: true };
  }
  const cleanServer = String(serverKey || '').trim();
  return { apiKey: cleanServer, fromClientHeader: false, invalidHeaderKey: false };
}

/**
 * Reads a Request body incrementally while enforcing a strict UTF-8 byte cap
 * (prevents chunked-encoding bypasses of Content-Length checks and memory DoS).
 */
export async function readRequestTextWithByteLimit(
  request: { body: ReadableStream<Uint8Array> | null; text: () => Promise<string> },
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413 }> {
  if (!request.body) {
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > maxBytes) {
        return { ok: false, status: 413 };
      }
      return { ok: true, text };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return { ok: false, status: 400 };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if already released
    }
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(merged) };
}

/**
 * Generates likely base-form lemma candidates when dictionaryapi.dev returns 404
 * for an inflected English word (e.g. "procrastinating" -> ["procrastinate", "procrastinat"]).
 */
export function getLemmaCandidates(word: string): string[] {
  const w = word.trim().toLowerCase();
  if (!w || w.includes(' ') || w.length < 4) return [];

  const out: string[] = [];
  const push = (cand: string) => {
    if (cand.length >= 2 && cand !== w && !out.includes(cand)) {
      out.push(cand);
    }
  };

  if (w.endsWith('ies') && w.length >= 4) {
    push(`${w.slice(0, -3)}y`);
  }
  if (w.endsWith('ied') && w.length >= 4) {
    push(`${w.slice(0, -3)}y`);
    push(`${w.slice(0, -1)}`); // died -> die, lied -> lie, tied -> tie
  }
  if (w.endsWith('ying') && w.length >= 5) {
    push(`${w.slice(0, -4)}ie`); // dying -> die, lying -> lie, tying -> tie
  }
  if (w.endsWith('ing') && w.length >= 5) {
    const stem = w.slice(0, -3);
    if (
      stem.length >= 3 &&
      stem[stem.length - 1] === stem[stem.length - 2] &&
      /[bcdfghjklmnpqrstvwxz]/.test(stem[stem.length - 1])
    ) {
      push(stem.slice(0, -1)); // running -> run, stopping -> stop, getting -> get
    }
    push(`${stem}e`); // using -> use, making -> make, procrastinating -> procrastinate
    push(stem); // being -> be, doing -> do, going -> go, playing -> play
  }
  if (w.endsWith('ed') && w.length >= 4) {
    const stem = w.slice(0, -2);
    if (
      stem.length >= 3 &&
      stem[stem.length - 1] === stem[stem.length - 2] &&
      /[bcdfghjklmnpqrstvwxz]/.test(stem[stem.length - 1])
    ) {
      push(stem.slice(0, -1)); // stopped -> stop, planned -> plan
    }
    push(`${stem}e`); // aged -> age, created -> create
    push(stem); // played -> play
  }
  if (w.endsWith('es') && w.length >= 4) {
    push(w.slice(0, -2)); // goes -> go, does -> do, watches -> watch
    push(w.slice(0, -1)); // makes -> make
  } else if (w.endsWith('s') && !w.endsWith('ss') && w.length >= 4) {
    push(w.slice(0, -1));
  }
  if (w.endsWith('ly') && w.length > 5) {
    const stem = w.slice(0, -2);
    push(stem);
    if (stem.endsWith('i')) push(`${stem.slice(0, -1)}y`); // happily -> happy
  }

  return out.slice(0, 4);
}

export interface CaptionTrackLike {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

/**
 * Strictly selects an English caption track (preferring manual English over auto-generated ASR).
 * Never silently falls back to a non-English language track (e.g. Korean/Japanese/Spanish).
 */
export function pickEnglishCaptionTrack<T extends CaptionTrackLike>(tracks: T[]): T | null {
  if (!tracks?.length) return null;
  const isEnglish = (code: string) => {
    const norm = (code || '').toLowerCase();
    return norm === 'en' || norm.startsWith('en-') || norm.startsWith('en_');
  };
  const hasUrl = (t: T) => typeof t?.baseUrl === 'string' && t.baseUrl.trim().length > 0;
  const manualEn = tracks.find((t) => hasUrl(t) && isEnglish(t.languageCode) && t.kind !== 'asr');
  if (manualEn) return manualEn;
  const asrEn = tracks.find((t) => hasUrl(t) && isEnglish(t.languageCode));
  return asrEn || null;
}
