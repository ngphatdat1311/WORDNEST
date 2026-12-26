import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export interface CachedJsonResponseOptions {
  /** HTTP `Cache-Control` directive string (e.g. `public, max-age=60, stale-while-revalidate=300`) */
  cacheControl: string;
  /** Optional additional headers applied to both `200` and `304` responses */
  headers?: Record<string, string>;
  /** Emit a weak entity tag (`W/"..."`) instead of a strong tag (`"..."`). Default: `false` */
  weak?: boolean;
  /** HTTP status code when the representation is returned (default: `200`) */
  status?: number;
}

/**
 * Serializes a JSON payload once and computes a deterministic shortened SHA-256 ETag
 * over the exact UTF-8 response bytes.
 */
export function computeJsonETag(
  payload: unknown,
  options?: { weak?: boolean }
): { body: string; etag: string } {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const digest = crypto.createHash('sha256').update(body, 'utf8').digest('hex').slice(0, 32);
  const etag = options?.weak ? `W/"${digest}"` : `"${digest}"`;
  return { body, etag };
}

function parseIfNoneMatchList(header: string): string[] {
  const tags: string[] = [];
  let current = '';
  let inQuotes = false;
  let escaped = false;

  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && inQuotes) {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (ch === ',' && !inQuotes) {
      const trimmed = current.trim();
      if (trimmed) tags.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }

  const tail = current.trim();
  if (tail) tags.push(tail);
  return tags;
}

function stripWeakPrefix(entityTag: string): string {
  const trimmed = entityTag.trim();
  return trimmed.startsWith('W/') ? trimmed.slice(2).trim() : trimmed;
}

function isQuotedEntityTag(tag: string): boolean {
  return tag.length >= 2 && tag.startsWith('"') && tag.endsWith('"');
}

/**
 * Evaluates an HTTP `If-None-Match` header against the current `ETag` using RFC 9110
 * weak comparison (used for `GET`/`HEAD` conditional requests).
 * Supports `*`, comma-separated lists, and `W/"..."` weak entity tags.
 */
export function isIfNoneMatchSatisfied(
  ifNoneMatchHeader: string | null | undefined,
  currentEtag: string
): boolean {
  if (!ifNoneMatchHeader) return false;
  const trimmed = ifNoneMatchHeader.trim();
  if (!trimmed) return false;

  const normalizedCurrent = stripWeakPrefix(currentEtag);
  if (!isQuotedEntityTag(normalizedCurrent)) return false;

  const candidates = parseIfNoneMatchList(trimmed);
  for (const candidate of candidates) {
    if (candidate === '*') return true;
    const normalizedCandidate = stripWeakPrefix(candidate);
    if (isQuotedEntityTag(normalizedCandidate) && normalizedCandidate === normalizedCurrent) {
      return true;
    }
  }
  return false;
}

/**
 * Creates a cacheable JSON `NextResponse` with deterministic `ETag`, `Cache-Control`,
 * and `Vary: Accept-Encoding`, automatically returning `304 Not Modified` (empty body)
 * when `request`'s `If-None-Match` header matches.
 */
export function createCachedJsonResponse(
  request: Request | undefined,
  payload: unknown,
  options: CachedJsonResponseOptions
): NextResponse {
  const { body, etag } = computeJsonETag(payload, { weak: options.weak });

  const headers = new Headers(options.headers);
  headers.set('ETag', etag);
  headers.set('Cache-Control', options.cacheControl);
  if (!headers.has('Vary')) {
    headers.set('Vary', 'Accept-Encoding');
  }

  const ifNoneMatch = request?.headers.get('if-none-match');
  if (isIfNoneMatchSatisfied(ifNoneMatch, etag)) {
    return new NextResponse(null, { status: 304, headers });
  }

  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new NextResponse(body, { status: options.status ?? 200, headers });
}
