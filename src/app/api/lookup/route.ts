import { NextRequest, NextResponse } from 'next/server';
import { classifyWordCefr } from '@/lib/cefr';
import {
  getClientIp,
  getLemmaCandidates,
  SlidingWindowRateLimiter,
  TtlLruCache,
} from '@/lib/server-cache';
import { LookupResult, WordType } from '@/types/wordnest';

export const maxDuration = 20;

const lookupCache = new TtlLruCache<LookupResult>(1000, 24 * 60 * 60 * 1000);
const lookupLimiter = new SlidingWindowRateLimiter(120, 60_000);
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
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

async function fetchTranslateVi(
  text: string,
  reqSignal?: AbortSignal
): Promise<{ main: string; alts: string[] }> {
  const signal = reqSignal
    ? AbortSignal.any([reqSignal, AbortSignal.timeout(4000)])
    : AbortSignal.timeout(4000);

  // 1. Try MyMemory API (only within its 500-char query limit)
  if (text.length <= 480) {
    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        text
      )}&langpair=en|vi`;
      const res = await fetch(mmUrl, {
        headers: { 'User-Agent': 'WordNest/2.5' },
        signal,
      });
      if (res.ok) {
        const data = await res.json();
        const status = Number(data?.responseStatus);
        const rawMain = data?.responseData?.translatedText;
        const isOkStatus = !Number.isFinite(status) || status === 200;
        if (
          isOkStatus &&
          data?.quotaFinished !== true &&
          typeof rawMain === 'string' &&
          rawMain.trim() &&
          !rawMain.toUpperCase().includes('MYMEMORY WARNING') &&
          !rawMain.toUpperCase().includes('QUERY LENGTH LIMIT EXCEEDED')
        ) {
          const main = decodeBasicEntities(rawMain);
          const alts: string[] = [];
          const seenAlts = new Set<string>([main.toLowerCase()]);
          if (Array.isArray(data?.matches)) {
            for (const m of data.matches) {
              if (typeof m?.translation !== 'string') continue;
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
      // Continue to Google fallback
    }
  }

  // 2. Google Translate fallback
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
        ? AbortSignal.any([reqSignal, AbortSignal.timeout(4000)])
        : AbortSignal.timeout(4000),
    });
    if (!res.ok) return { main: '', alts: [] };
    const data = await res.json();
    const main = Array.isArray(data?.[0])
      ? data[0].map((part: [string]) => (typeof part?.[0] === 'string' ? part[0] : '')).join('').trim()
      : '';
    const alts: string[] = [];
    const seenAlts = new Set<string>([main.toLowerCase()]);
    if (Array.isArray(data?.[1])) {
      for (const group of data[1]) {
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
    return { main, alts: alts.slice(0, 4) };
  } catch {
    return { main: '', alts: [] };
  }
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
          ? AbortSignal.any([reqSignal, AbortSignal.timeout(4000)])
          : AbortSignal.timeout(4000),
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
  const direct = await fetchDictionarySingle(word, reqSignal);
  if (direct.found) return direct;

  // Probe top 3 lemma candidates in parallel instead of slow sequential chain
  const lemmas = getLemmaCandidates(word).slice(0, 3);
  if (lemmas.length > 0) {
    const results = await Promise.all(lemmas.map((l) => fetchDictionarySingle(l, reqSignal)));
    const hit = results.find((r) => r.found);
    if (hit) return hit;
  }

  return direct;
}

export async function GET(request: NextRequest) {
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

  // Preserve Unicode letters (e.g., café, résumé, cliché) while trimming surrounding punctuation
  const cleanWord = rawWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!cleanWord) {
    return NextResponse.json({ error: 'Từ không hợp lệ.' }, { status: 400 });
  }

  const cacheKey = cleanWord;
  const cached = lookupCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(cached, {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'X-WordNest-Cache': 'HIT',
      },
    });
  }

  const [dict, trans] = await Promise.all([
    fetchDictionaryApi(cleanWord, request.signal),
    fetchTranslateVi(cleanWord, request.signal),
  ]);

  let exampleVi: string | undefined;
  if (dict.examples[0]) {
    const exTrans = await fetchTranslateVi(dict.examples[0], request.signal);
    if (exTrans.main) exampleVi = exTrans.main;
  }

  const cefrInfo = classifyWordCefr(cleanWord);
  const result: LookupResult = {
    word: cleanWord,
    phonetic: dict.phonetic,
    audioUrl: dict.audioUrl,
    meaning: trans.main || '',
    altMeanings: trans.alts,
    type: dict.type,
    examples: dict.examples,
    exampleVi,
    level: cefrInfo.level,
    cefr: cefrInfo.cefr,
  };

  // Only cache meaningful results (both server memory & HTTP Cache-Control)
  const hasMeaningfulData = Boolean(result.meaning || result.phonetic);
  if (hasMeaningfulData) {
    lookupCache.set(cacheKey, result);
  }

  return NextResponse.json(result, {
    headers: {
      'Cache-Control': hasMeaningfulData
        ? 'public, max-age=3600, stale-while-revalidate=86400'
        : 'no-store',
      'X-WordNest-Cache': 'MISS',
    },
  });
}
