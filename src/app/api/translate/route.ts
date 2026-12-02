import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';

const translateCache = new TtlLruCache<string>(2000, 24 * 60 * 60 * 1000);
const translateLimiter = new SlidingWindowRateLimiter(120, 60_000);
const MAX_TRANSLATE_LENGTH = 1000;
// MyMemory GET endpoint hard-caps queries at 500 chars and returns HTTP 200 with an error string above that
const MYMEMORY_SAFE_LENGTH = 480;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const cp = Number(num);
      return Number.isFinite(cp) && cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&amp;/gi, '&')
    .trim();
}

function isValidMyMemoryResponse(data: unknown): data is {
  responseStatus?: number | string;
  quotaFinished?: boolean;
  responseData?: { translatedText?: string };
} {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  const status = Number(obj.responseStatus);
  if (Number.isFinite(status) && status !== 200) return false;
  if (obj.quotaFinished === true) return false;
  const text = (obj.responseData as { translatedText?: unknown } | undefined)?.translatedText;
  if (typeof text !== 'string' || !text.trim()) return false;
  const upper = text.toUpperCase();
  if (
    upper.includes('MYMEMORY WARNING') ||
    upper.includes('QUERY LENGTH LIMIT EXCEEDED') ||
    upper.includes('PLEASE SELECT TWO DISTINCT LANGUAGES')
  ) {
    return false;
  }
  return true;
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const limit = translateLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { vi: '', error: 'Bạn dịch quá nhanh. Vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const rawText = (request.nextUrl.searchParams.get('text') || '').trim();
  if (!rawText) {
    return NextResponse.json({ vi: '' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const text = rawText.slice(0, MAX_TRANSLATE_LENGTH);
  const cacheKey = text;

  const cached = translateCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(
      { vi: cached },
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          'X-WordNest-Cache': 'HIT',
        },
      }
    );
  }

  // 1. Try MyMemory Translation API ONLY when within its 500-char limit
  if (text.length <= MYMEMORY_SAFE_LENGTH) {
    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        text
      )}&langpair=en|vi`;
      const res = await fetch(mmUrl, {
        headers: { 'User-Agent': 'WordNest/2.5' },
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
      });
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (isValidMyMemoryResponse(data) && data.responseData?.translatedText) {
          const vi = decodeHtmlEntities(data.responseData.translatedText);
          if (vi) {
            translateCache.set(cacheKey, vi);
            return NextResponse.json(
              { vi },
              {
                headers: {
                  'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
                  'X-WordNest-Cache': 'MISS',
                },
              }
            );
          }
        }
      }
    } catch {
      // Continue to fallback
    }
  }

  // 2. Fallback to Google Translate public proxy (supports longer paragraphs cleanly)
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(4500)]),
    });
    if (res.ok) {
      const data = await res.json();
      const vi = Array.isArray(data?.[0])
        ? data[0].map((part: [string]) => (typeof part?.[0] === 'string' ? part[0] : '')).join('').trim()
        : '';
      if (vi) {
        translateCache.set(cacheKey, vi);
        return NextResponse.json(
          { vi },
          {
            headers: {
              'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
              'X-WordNest-Cache': 'MISS',
            },
          }
        );
      }
    }
  } catch {
    // Fallback failed
  }

  return NextResponse.json(
    { vi: '' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
