import type {
  IndexedTextToken,
  NormalizedRect,
  PageMeta,
  PdfTeacherFocus,
  TeacherResolvedHighlight,
  TeacherResolvedSummaryItem,
  TeacherResolvedUnmatched,
} from './pdf-types';

export interface RawPdfTextItem {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
}

export interface PdfViewportMetrics {
  width: number;
  height: number;
  transform: number[];
}

function isRawPdfTextItem(item: unknown): item is RawPdfTextItem {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return typeof rec.str === 'string' && Array.isArray(rec.transform) && rec.transform.length >= 6;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function normalizeSearchStr(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9'\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mergeLineRects(rawRects: NormalizedRect[]): NormalizedRect[] {
  if (rawRects.length <= 1) return rawRects;
  const sorted = [...rawRects].sort((a, b) =>
    Math.abs(a.y - b.y) < 0.008 ? a.x - b.x : a.y - b.y
  );
  const merged: NormalizedRect[] = [];
  for (const r of sorted) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.y - r.y) < Math.max(prev.h, r.h) * 0.7 &&
      r.x <= prev.x + prev.w + 0.03
    ) {
      const right = Math.max(prev.x + prev.w, r.x + r.w);
      const bottom = Math.max(prev.y + prev.h, r.y + r.h);
      prev.x = Math.min(prev.x, r.x);
      prev.y = Math.min(prev.y, r.y);
      prev.w = clamp01(right - prev.x);
      prev.h = clamp01(bottom - prev.y);
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

/**
 * Extracts normalized [0..1] bounding-box text tokens and joined full text
 * from a PDF.js page's `getTextContent().items` and scale-1 viewport.
 */
export function extractPageTextTokens(
  items: ReadonlyArray<unknown>,
  viewport: PdfViewportMetrics
): { tokens: IndexedTextToken[]; fullText: string } {
  const tokens: IndexedTextToken[] = [];
  const lineParts: string[] = [];
  const vpW = viewport.width > 0 ? viewport.width : 1;
  const vpH = viewport.height > 0 ? viewport.height : 1;
  const [a, b, c, d, e, f] = viewport.transform;

  for (const rawItem of items) {
    if (!isRawPdfTextItem(rawItem)) continue;
    const str = rawItem.str;
    if (!str.trim()) continue;
    lineParts.push(str);

    const tx = rawItem.transform;
    const itemX = Number(tx[4]) || 0;
    const itemY = Number(tx[5]) || 0;
    const itemW =
      (typeof rawItem.width === 'number' && rawItem.width > 0
        ? rawItem.width
        : Math.abs(Number(tx[0]) || 0) * str.length * 0.5) || 0;
    const itemH = Math.max(
      (typeof rawItem.height === 'number' && rawItem.height > 0
        ? rawItem.height
        : Math.hypot(Number(tx[2]) || 0, Number(tx[3]) || 0)) || 10,
      8
    );

    const x1 = itemX;
    const y1 = itemY - itemH * 0.18;
    const x2 = itemX + itemW;
    const y2 = itemY + itemH * 0.96;
    const vx1 = a * x1 + c * y1 + e;
    const vy1 = b * x1 + d * y1 + f;
    const vx2 = a * x2 + c * y2 + e;
    const vy2 = b * x2 + d * y2 + f;
    const minX = Math.min(vx1, vx2);
    const maxX = Math.max(vx1, vx2);
    const minY = Math.min(vy1, vy2);
    const maxY = Math.max(vy1, vy2);

    const normX = clamp01(minX / vpW);
    const normY = clamp01(minY / vpH);

    tokens.push({
      str,
      norm: normalizeSearchStr(str),
      x: normX,
      y: normY,
      w: Math.max(0.004, Math.min(1 - normX, (maxX - minX) / vpW)),
      h: Math.max(0.008, Math.min(1 - normY, (maxY - minY) / vpH)),
    });
  }

  const fullText = lineParts.join(' ').replace(/\s+/g, ' ').trim();
  return { tokens, fullText };
}

export function findQuoteRectsInTokens(
  tokens: IndexedTextToken[],
  quote: string
): NormalizedRect[] {
  const rawLower = String(quote || '').toLowerCase();
  const target = normalizeSearchStr(quote);
  if (!target || target.length < 2 || tokens.length === 0) return [];

  const charToToken: number[] = [];
  let joined = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].norm;
    if (!t) continue;
    if (joined.length > 0) {
      joined += ' ';
      charToToken.push(i);
    }
    for (let c = 0; c < t.length; c++) {
      joined += t[c];
      charToToken.push(i);
    }
  }

  let matchStart = -1;
  let matchLen = target.length;
  const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1. Gap-bridging for fill-in-the-blank quotes (e.g. "a _____ breakdown" -> matches "a 1 breakdown" or "a breakdown")
  if (/_{2,}|\.{3,}/.test(rawLower)) {
    const gapParts = rawLower
      .split(/_{2,}|\.{3,}/)
      .map((p) => normalizeSearchStr(p))
      .filter(Boolean);
    if (gapParts.length >= 2) {
      const rxStr = gapParts.map((p) => `\\b${escapeRx(p)}\\b`).join('(?:\\s+[a-z0-9\']+){0,3}\\s+');
      const m = new RegExp(rxStr).exec(joined);
      if (m && typeof m.index === 'number') {
        matchStart = m.index;
        matchLen = m[0].length;
      }
    }
    if (matchStart === -1) {
      const sortedParts = [...gapParts].sort((a, b) => b.length - a.length);
      for (const p of sortedParts) {
        if (p.length < 3) continue;
        const pos = joined.indexOf(p);
        if (pos !== -1) {
          matchStart = pos;
          matchLen = p.length;
          break;
        }
      }
    }
  }

  // 2. Short word (< 4 chars like "not", "all", "but", "yet") with strict word boundaries
  if (matchStart === -1) {
    if (target.length < 4) {
      const re = new RegExp(`(?:^|\\s)(${escapeRx(target)})(?:\\s|$)`);
      const m = re.exec(joined);
      if (m && typeof m.index === 'number') {
        matchStart = m.index + (m[0].startsWith(' ') ? 1 : 0);
        matchLen = target.length;
      }
    } else {
      matchStart = joined.indexOf(target);
      matchLen = target.length;
    }
  }

  // 3. Sliding-window n-gram fallback across ALL positions
  if (matchStart === -1) {
    const words = target.split(' ').filter(Boolean);
    outer: for (const sliceLen of [6, 5, 4, 3, 2]) {
      if (words.length < sliceLen) continue;
      for (let start = 0; start <= words.length - sliceLen; start++) {
        const sub = words.slice(start, start + sliceLen).join(' ');
        if (sub.length < 5) continue;
        const idx = joined.indexOf(sub);
        if (idx !== -1) {
          matchStart = idx;
          matchLen = sub.length;
          break outer;
        }
      }
    }
    // 4. Longest content keyword fallback (>= 5 chars)
    if (matchStart === -1) {
      const keywords = [...words].filter((w) => w.length >= 5).sort((a, b) => b.length - a.length);
      for (const kw of keywords) {
        const re = new RegExp(`(?:^|\\s)(${escapeRx(kw)})(?:\\s|$)`);
        const m = re.exec(joined);
        if (m && typeof m.index === 'number') {
          matchStart = m.index + (m[0].startsWith(' ') ? 1 : 0);
          matchLen = kw.length;
          break;
        }
      }
    }
  }

  if (matchStart === -1) return [];

  const matchedTokenIndices = new Set<number>();
  for (let pos = matchStart; pos < Math.min(joined.length, matchStart + matchLen); pos++) {
    const tIdx = charToToken[pos];
    if (tIdx !== undefined) matchedTokenIndices.add(tIdx);
  }

  const matched = Array.from(matchedTokenIndices)
    .sort((a, b) => a - b)
    .map((idx) => tokens[idx])
    .filter((t) => t.w > 0 && t.h > 0);

  return mergeLineRects(matched.map((t) => ({ x: t.x, y: t.y, w: t.w, h: t.h })));
}

/**
 * Resolves AI Teacher highlight/underline focus marks across indexed PDF pages,
 * returning matched highlight rectangles, unmatched fallback callouts, and navigator summary items.
 */
export function resolveTeacherMarksOnPages(
  activeTeacherMarks: PdfTeacherFocus[],
  pagesMeta: PageMeta[],
  currentPage: number
): {
  highlights: TeacherResolvedHighlight[];
  unmatched: TeacherResolvedUnmatched[];
  summary: TeacherResolvedSummaryItem[];
} {
  const highlights: TeacherResolvedHighlight[] = [];
  const unmatched: TeacherResolvedUnmatched[] = [];
  const summary: TeacherResolvedSummaryItem[] = [];

  if (activeTeacherMarks.length === 0 || pagesMeta.length === 0) {
    return { highlights, unmatched, summary };
  }

  for (const mark of activeTeacherMarks) {
    const quote = (mark.quote || '').trim();
    const preferredOrder = mark.page
      ? [
          ...pagesMeta.filter((p) => p.pageNumber === mark.page),
          ...pagesMeta.filter((p) => p.pageNumber !== mark.page),
        ]
      : pagesMeta;

    let matchedPage: number | null = null;
    if (quote) {
      for (const meta of preferredOrder) {
        const rects = findQuoteRectsInTokens(meta.tokens, quote);
        if (rects.length > 0) {
          matchedPage = meta.pageNumber;
          rects.forEach((r, idx) => {
            highlights.push({
              id: `${mark.id}_${meta.pageNumber}_${idx}`,
              focusId: mark.id,
              isFirstOfFocus: idx === 0,
              page: meta.pageNumber,
              x: r.x,
              y: r.y,
              w: r.w,
              h: r.h,
              color: mark.color,
              kind: mark.kind || 'highlight',
              source: 'teacher',
              label: idx === 0 ? mark.label : undefined,
            });
          });
          break;
        }
      }
    }

    const fallbackPage =
      mark.page && mark.page >= 1 && mark.page <= pagesMeta.length
        ? mark.page
        : currentPage || 1;
    if (matchedPage === null && quote) {
      unmatched.push({ focus: mark, page: fallbackPage });
    }
    summary.push({
      focus: mark,
      page: matchedPage ?? fallbackPage,
      matched: matchedPage !== null,
    });
  }

  return { highlights, unmatched, summary };
}
