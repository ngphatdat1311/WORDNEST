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

export function getClientIp(headers: { get: (name: string) => string | null }): string {
  // Prefer platform-set single-value headers that cannot be trivially spoofed behind CDNs/proxies
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const vercelIp = headers.get('x-vercel-forwarded-for')?.split(',').pop()?.trim();
  if (vercelIp) return vercelIp;
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    // Use rightmost non-empty IP (appended by trusted edge proxy rather than client-spoofed leftmost)
    const parts = xff
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return 'local';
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
