import { NextRequest, NextResponse } from 'next/server';
import { classifyWordCefr } from '@/lib/cefr';
import {
  getClientIp,
  getLemmaCandidates,
  SlidingWindowRateLimiter,
  TtlLruCache,
} from '@/lib/server-cache';
import { isValidMyMemoryTranslation } from '@/lib/vietsub-align';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import { LookupResult, WordType } from '@/types/wordnest';

export const maxDuration = 20;

const lookupCache = new TtlLruCache<LookupResult>(1200, 12 * 60 * 60 * 1000);
const shortLookupCache = new TtlLruCache<LookupResult>(400, 5 * 60 * 1000);
const inFlightLookups = new Map<string, Promise<LookupResult>>();
const lookupLimiter = new SlidingWindowRateLimiter(180, 60_000);
const MAX_WORD_LENGTH = 80;

function decodeBasicEntities(str: string): string {
  return str
    .replace(/&#(\d+);/g, (_, num) => {
      const cp = Number(num);
      return Number.isFinite(cp) && cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ' ';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ' ';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapPosToWordType(pos?: string, word = ''): WordType {
  if (word.trim().includes(' ')) return 'phrase';
  const p = (pos || '').toLowerCase();
  if (p.includes('noun')) return 'noun';
  if (p.includes('verb')) return 'verb';
  if (p.includes('adjective')) return 'adj';
  if (p.includes('adverb')) return 'adv';
  return 'other';
}

function isSafeAudioUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function fetchGoogleTranslateVi(
  text: string,
  timeoutMs: number,
  reqSignal?: AbortSignal
): Promise<{ main: string; alts: string[]; posHint?: string }> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      signal: reqSignal
        ? AbortSignal.any([reqSignal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { main: '', alts: [] };
    const data = await res.json();
    const main = Array.isArray(data?.[0])
      ? data[0].map((part: [string]) => (typeof part?.[0] === 'string' ? part[0] : '')).join('').trim()
      : '';
    const alts: string[] = [];
    let posHint: string | undefined;
    const seenAlts = new Set<string>([main.toLowerCase()]);
    if (Array.isArray(data?.[1])) {
      for (const group of data[1]) {
        if (!posHint && typeof group?.[0] === 'string' && group[0].trim()) {
          posHint = group[0].trim();
        }
        if (Array.isArray(group?.[1])) {
          for (const alt of group[1].slice(0, 3)) {
            if (typeof alt !== 'string') continue;
            const tr = alt.trim();
            if (tr && !seenAlts.has(tr.toLowerCase())) {
              seenAlts.add(tr.toLowerCase());
              alts.push(tr);
            }
          }
        }
      }
    }
    return { main, alts: alts.slice(0, 4), posHint };
  } catch {
    return { main: '', alts: [] };
  }
}

async function fetchTranslateVi(
  text: string,
  reqSignal?: AbortSignal,
  allowMyMemoryFallback = true
): Promise<{ main: string; alts: string[]; posHint?: string }> {
  // 1. Primary: Google Translate (~150-190ms, includes dictionary dt=bd & POS hint)
  const gtx = await fetchGoogleTranslateVi(text, 2200, reqSignal);
  if (gtx.main) return gtx;

  if (!allowMyMemoryFallback || text.length > 480 || reqSignal?.aborted) {
    return { main: '', alts: [] };
  }

  // 2. Fallback: MyMemory API only if Google Translate fails
  try {
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text
    )}&langpair=en|vi`;
    const res = await fetch(mmUrl, {
      headers: { 'User-Agent': 'WordNest/2.8' },
      signal: reqSignal
        ? AbortSignal.any([reqSignal, AbortSignal.timeout(2500)])
        : AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = await res.json();
      const validMain = isValidMyMemoryTranslation(data);
      if (validMain) {
        const main = decodeBasicEntities(validMain);
        const alts: string[] = [];
        const seenAlts = new Set<string>([main.toLowerCase()]);
        if (Array.isArray(data?.matches)) {
          for (const m of data.matches) {
            if (typeof m?.translation !== 'string') continue;
            if (typeof m?.match === 'number' && Number.isFinite(m.match) && m.match < 0.65) continue;
            const tr = decodeBasicEntities(m.translation);
            if (tr && !seenAlts.has(tr.toLowerCase())) {
              seenAlts.add(tr.toLowerCase());
              alts.push(tr);
            }
          }
        }
        return { main, alts: alts.slice(0, 4) };
      }
    }
  } catch {
    // Give up cleanly
  }
  return { main: '', alts: [] };
}

interface DictFetchResult {
  found: boolean;
  phonetic: string;
  audioUrl?: string;
  type: WordType;
  examples: string[];
}

async function fetchDictionarySingle(
  word: string,
  reqSignal?: AbortSignal
): Promise<DictFetchResult> {
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      {
        signal: reqSignal
          ? AbortSignal.any([reqSignal, AbortSignal.timeout(1200)])
          : AbortSignal.timeout(1200),
      }
    );
    if (!res.ok) {
      return { found: false, phonetic: '', type: mapPosToWordType('', word), examples: [] };
    }
    const entries = await res.json();
    const entry = Array.isArray(entries) ? entries[0] : null;
    if (!entry) return { found: false, phonetic: '', type: mapPosToWordType('', word), examples: [] };

    let phonetic = typeof entry.phonetic === 'string' ? entry.phonetic : '';
    let audioUrl: string | undefined;

    if (Array.isArray(entry.phonetics)) {
      for (const p of entry.phonetics) {
        if (!phonetic && typeof p?.text === 'string' && p.text.trim()) phonetic = p.text.trim();
        if (!audioUrl && isSafeAudioUrl(p?.audio)) audioUrl = p.audio.trim();
      }
    }

    let firstPos = '';
    const examples: string[] = [];
    const seenExamples = new Set<string>();

    if (Array.isArray(entry.meanings)) {
      for (const m of entry.meanings) {
        if (!firstPos && typeof m?.partOfSpeech === 'string') firstPos = m.partOfSpeech;
        if (Array.isArray(m?.definitions)) {
          for (const d of m.definitions) {
            if (typeof d?.example === 'string') {
              const cleanEx = d.example.trim();
              if (cleanEx && !seenExamples.has(cleanEx.toLowerCase())) {
                seenExamples.add(cleanEx.toLowerCase());
                examples.push(cleanEx);
              }
            }
          }
        }
      }
    }

    return {
      found: true,
      phonetic,
      audioUrl,
      type: mapPosToWordType(firstPos, word),
      examples: examples.slice(0, 5),
    };
  } catch {
    return { found: false, phonetic: '', type: mapPosToWordType('', word), examples: [] };
  }
}

async function fetchDictionaryApi(
  word: string,
  reqSignal?: AbortSignal
): Promise<DictFetchResult> {
  // Multi-word phrases rarely exist in dictionaryapi.dev — skip wasted round-trip
  if (word.includes(' ')) {
    return { found: false, phonetic: '', type: 'phrase', examples: [] };
  }

  // Probe exact word + top 1 lemma in parallel with a tight 480ms cap so Google Translate stays blazing fast
  const candidates = [word, ...getLemmaCandidates(word).slice(0, 1)];
  const uniqueCandidates = Array.from(new Set(candidates.map((c) => c.toLowerCase())));
  const results = await Promise.all(
    uniqueCandidates.map((cand) => fetchDictionarySingle(cand, reqSignal))
  );
  return results.find((r) => r.found) || results[0];
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(request.headers);
  const limit = lookupLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn tra từ quá nhanh. Vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const rawWord = (request.nextUrl.searchParams.get('word') || '').trim();
  if (!rawWord) {
    return NextResponse.json({ error: 'Vui lòng nhập từ cần tra.' }, { status: 400 });
  }
  if (rawWord.length > MAX_WORD_LENGTH) {
    return NextResponse.json(
      { error: `Từ cần tra tối đa ${MAX_WORD_LENGTH} ký tự.` },
      { status: 400 }
    );
  }
  if (/[<>{}[\];=\\]/.test(rawWord)) {
    return NextResponse.json({ error: 'Từ không hợp lệ.' }, { status: 400 });
  }

  // Preserve Unicode letters (e.g., café, résumé, cliché) while trimming surrounding punctuation
  const cleanWord = rawWord
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/\s+/g, ' ');
  if (!cleanWord) {
    return NextResponse.json({ error: 'Từ không hợp lệ.' }, { status: 400 });
  }

  const cacheKey = cleanWord.toLowerCase();
  const cached = lookupCache.get(cacheKey) || shortLookupCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(
      { ...cached, word: cleanWord },
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          'X-WordNest-Cache': 'HIT',
        },
      }
    );
  }

  // Request coalescing (R1): collapse concurrent identical lookups into a single upstream round-trip!
  let sharedPromise = inFlightLookups.get(cacheKey);
  const wasCoalesced = Boolean(sharedPromise);
  if (!sharedPromise) {
    sharedPromise = (async (): Promise<LookupResult> => {
      const [dict, trans] = await Promise.all([
        fetchDictionaryApi(cleanWord),
        fetchTranslateVi(cleanWord),
      ]);

      let exampleVi: string | undefined;
      if (dict.examples[0]) {
        const exTrans = await fetchGoogleTranslateVi(dict.examples[0], 600);
        if (exTrans.main) exampleVi = exTrans.main;
      }

      const cefrInfo = classifyWordCefr(cleanWord);
      const resolvedType =
        dict.found && dict.type !== 'other'
          ? dict.type
          : mapPosToWordType(trans.posHint, cleanWord);
      const resObj: LookupResult = {
        word: cleanWord,
        phonetic: dict.phonetic,
        audioUrl: dict.audioUrl,
        meaning: trans.main || '',
        altMeanings: trans.alts,
        type: resolvedType,
        examples: dict.examples,
        exampleVi,
        level: cefrInfo.level,
        cefr: cefrInfo.cefr,
      };

      const hasFullData = Boolean(resObj.meaning && (resObj.phonetic || cleanWord.includes(' ')));
      const hasPartialData = Boolean(resObj.meaning || resObj.phonetic);
      if (hasFullData) {
        lookupCache.set(cacheKey, resObj);
      } else if (hasPartialData) {
        // Short 5-minute TTL if IPA was missed due to transient dictionaryapi.dev hiccup (R4)
        shortLookupCache.set(cacheKey, resObj);
      }
      return resObj;
    })().finally(() => {
      inFlightLookups.delete(cacheKey);
    });
    inFlightLookups.set(cacheKey, sharedPromise);
  }

  const result = await sharedPromise;
  const hasMeaningfulData = Boolean(result.meaning || result.phonetic);

  return NextResponse.json(
    { ...result, word: cleanWord },
    {
      headers: {
        'Cache-Control': hasMeaningfulData
          ? 'public, max-age=3600, stale-while-revalidate=86400'
          : 'no-store',
        'X-WordNest-Cache': wasCoalesced ? 'COALESCED' : 'MISS',
      },
    }
  );
}
