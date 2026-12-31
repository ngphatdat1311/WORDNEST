import type { WordPaperAnnotation } from '@/types/exam';
import type { PdfTeacherFocus } from '../PdfExamViewer';
import { findBestAnnotationOffset } from '../studio/studio-helpers';

export type HighlightColor = 'gold' | 'green' | 'red' | 'blue';

export const HL_STYLES: Record<HighlightColor, { bg: string; border: string; dot: string; label: string }> = {
  gold: { bg: 'rgba(253, 224, 71, 0.52)', border: '#CA8A04', dot: '#FACC15', label: 'Vàng' },
  green: { bg: 'rgba(134, 239, 172, 0.48)', border: '#16A34A', dot: '#4ADE80', label: 'Xanh lá' },
  red: { bg: 'rgba(253, 164, 175, 0.45)', border: '#E11D48', dot: '#FB7185', label: 'Hồng' },
  blue: { bg: 'rgba(147, 197, 253, 0.46)', border: '#2563EB', dot: '#60A5FA', label: 'Xanh dương' },
};

/**
 * Safely wraps every text slice inside a DOM Range with styled <span> marks so formatting
 * works seamlessly across bold/italic tags just like Microsoft Word without breaking React's tree!
 */
export function wrapRangeTextNodes(
  range: Range,
  container: HTMLElement,
  annId: string,
  kind: WordPaperAnnotation['kind'],
  color?: HighlightColor
): boolean {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const targets: Array<{ node: Text; start: number; end: number }> = [];

  let current = walker.nextNode() as Text | null;
  while (current) {
    if (range.intersectsNode(current) && current.nodeValue && current.nodeValue.length > 0) {
      const start = current === range.startContainer ? range.startOffset : 0;
      const end = current === range.endContainer ? range.endOffset : current.nodeValue.length;
      if (end > start) {
        targets.push({ node: current, start, end });
      }
    }
    current = walker.nextNode() as Text | null;
  }

  if (targets.length === 0) return false;

  for (const { node, start, end } of targets) {
    let targetNode = node;
    if (end < targetNode.length) {
      targetNode.splitText(end);
    }
    if (start > 0) {
      targetNode = targetNode.splitText(start);
    }
    const span = document.createElement('span');
    span.dataset.wnFmtId = annId;
    span.dataset.wnFmtKind = kind;
    span.className = 'wn-word-fmt rounded-[2px] transition-colors';

    if (kind === 'highlight' || kind === 'note') {
      const palette = HL_STYLES[color || 'gold'];
      span.style.backgroundColor = palette.bg;
      if (kind === 'note') {
        span.style.borderBottom = `2px dotted ${palette.border}`;
      }
    } else if (kind === 'bold') {
      span.style.fontWeight = '700';
      span.style.color = '#111827';
    } else if (kind === 'underline') {
      span.style.textDecoration = 'underline';
      span.style.textDecorationColor = '#B45309';
      span.style.textDecorationThickness = '2px';
      span.style.textUnderlineOffset = '3px';
    } else if (kind === 'strike') {
      span.style.textDecoration = 'line-through';
      span.style.color = '#6B7280';
    }

    targetNode.parentNode?.insertBefore(span, targetNode);
    span.appendChild(targetNode);
  }
  return true;
}

export function unwrapFormatById(container: HTMLElement | null, annId: string) {
  if (!container) return;
  const spans = Array.from(container.querySelectorAll<HTMLElement>(`[data-wn-fmt-id="${CSS.escape(annId)}"]`));
  for (const span of spans) {
    const parent = span.parentNode;
    if (!parent) continue;
    while (span.firstChild) {
      parent.insertBefore(span.firstChild, span);
    }
    parent.removeChild(span);
    parent.normalize();
  }
}

export function clearTeacherMarks(container: HTMLElement | null) {
  if (!container) return;
  const badges = Array.from(container.querySelectorAll<HTMLElement>('[data-wn-teacher-badge="true"]'));
  for (const b of badges) b.remove();
  const marks = Array.from(container.querySelectorAll<HTMLElement>('[data-wn-teacher-mark="true"]'));
  for (const el of marks) {
    const parent = el.parentNode;
    if (!parent) continue;
    while (el.firstChild) {
      parent.insertBefore(el.firstChild, el);
    }
    parent.removeChild(el);
    parent.normalize();
  }
}

/**
 * Restores persisted WordPaperAnnotation DOM spans after Word <-> PDF view toggles
 * or paper re-renders without duplicating spans that are already mounted.
 */
export function replayMissingAnnotations(
  container: HTMLElement,
  annotations: WordPaperAnnotation[]
) {
  if (annotations.length === 0) return;

  for (const ann of annotations) {
    const needle = (ann.text || '').replace(/\s+/g, ' ').trim();
    if (!needle) continue;
    if (container.querySelector(`[data-wn-fmt-id="${CSS.escape(ann.id)}"]`)) continue;

    // Build flat text map over unformatted text nodes so nested spans don't collide
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const segments: Array<{ node: Text; startOffset: number; endOffset: number }> = [];
    let flat = '';
    let cur = walker.nextNode() as Text | null;
    while (cur) {
      const parentEl = cur.parentElement;
      if (
        !parentEl?.closest('[data-wn-fmt-id]') &&
        !parentEl?.closest('[data-wn-teacher-mark]') &&
        !parentEl?.closest('[data-wn-ui="true"]')
      ) {
        const val = cur.nodeValue || '';
        if (val.length > 0) {
          const startOffset = flat.length;
          flat += val;
          segments.push({ node: cur, startOffset, endOffset: flat.length });
        }
      }
      cur = walker.nextNode() as Text | null;
    }
    if (segments.length === 0) continue;

    const idx = findBestAnnotationOffset(flat, needle, {
      anchorOffset: ann.anchorOffset,
      contextBefore: ann.contextBefore,
      contextAfter: ann.contextAfter,
    });
    if (idx === -1) continue;

    const endIdx = idx + needle.length;
    const startSeg = segments.find((s) => s.endOffset > idx && s.startOffset <= idx);
    const endSeg = segments.find((s) => s.endOffset >= endIdx && s.startOffset < endIdx);
    if (!startSeg || !endSeg) continue;

    try {
      const range = document.createRange();
      range.setStart(startSeg.node, Math.max(0, idx - startSeg.startOffset));
      range.setEnd(endSeg.node, Math.min(endSeg.node.length, endIdx - endSeg.startOffset));
      if (!range.collapsed) {
        wrapRangeTextNodes(range, container, ann.id, ann.kind, ann.color);
      }
    } catch {
      // Ignore stale range boundaries
    }
  }
}

export function resolveFocusQuestionNumber(focus: PdfTeacherFocus): number | null {
  if (typeof focus.questionNumber === 'number' && Number.isFinite(focus.questionNumber) && focus.questionNumber > 0) {
    return focus.questionNumber;
  }
  const aMatch = String(focus.anchorId || '').match(/_q(\d{1,3})(?:_|$)/i);
  if (aMatch) return parseInt(aMatch[1], 10);
  const lMatch = String(focus.label || '').match(/(?:câu|cau|question|q\.?)\s*#?\s*(\d{1,3})\b/i);
  if (lMatch) return parseInt(lMatch[1], 10);
  return null;
}

export function isGenericRepeatedPromptQuote(quote: string): boolean {
  const q = quote.toLowerCase().replace(/\s+/g, ' ').trim();
  return (
    /^listen to the (four statements|question|conversation|talk)/i.test(q) ||
    /^choose the best (description|response|answer)/i.test(q) ||
    /^mark your answer/i.test(q)
  );
}

export function highlightTeacherQuotesInPaper(
  container: HTMLElement,
  marks: PdfTeacherFocus[]
): Map<string, HTMLElement> {
  clearTeacherMarks(container);
  const placedMap = new Map<string, HTMLElement>();
  if (marks.length === 0) return placedMap;

  const colorMap = {
    gold: { bg: 'rgba(250, 204, 21, 0.44)', border: '#CA8A04' },
    green: { bg: 'rgba(74, 222, 128, 0.36)', border: '#16A34A' },
    blue: { bg: 'rgba(96, 165, 250, 0.34)', border: '#2563EB' },
    red: { bg: 'rgba(251, 113, 133, 0.24)', border: '#E11D48' },
  };

  type FlatSegment = { node: Text; startOffset: number; endOffset: number };

  const collectTextSegments = (
    rootEl: HTMLElement,
    strictQuestionNumber: number | null,
    skipAllOtherQuestions: boolean
  ): { flat: string; segments: FlatSegment[] } => {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    const segments: FlatSegment[] = [];
    let flat = '';
    let cur = walker.nextNode() as Text | null;
    while (cur) {
      const parentEl = cur.parentElement;
      const inOtherQuestion = (() => {
        if (!skipAllOtherQuestions || strictQuestionNumber === null) return false;
        const qAncestor = parentEl?.closest<HTMLElement>('[data-question-number]');
        if (!qAncestor) return false;
        const num = Number(qAncestor.dataset.questionNumber);
        return Number.isFinite(num) && num !== strictQuestionNumber;
      })();
      // Skip leading question number label span (e.g. "2.") so the badge appears right next to the stem text
      const isQNumPrefix =
        Boolean(parentEl?.parentElement?.hasAttribute('data-question-number')) &&
        parentEl?.tagName === 'SPAN' &&
        /^\d{1,3}\.?$/.test((cur.nodeValue || '').trim());

      if (
        !inOtherQuestion &&
        !isQNumPrefix &&
        !parentEl?.closest('[data-wn-teacher-mark="true"]') &&
        !parentEl?.closest('[data-wn-teacher-badge="true"]') &&
        !parentEl?.closest('[data-wn-ui="true"]')
      ) {
        const val = cur.nodeValue || '';
        if (val.length > 0) {
          const startOffset = flat.length;
          flat += val.toLowerCase();
          segments.push({ node: cur, startOffset, endOffset: flat.length });
        }
      }
      cur = walker.nextNode() as Text | null;
    }
    return { flat, segments };
  };

  const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const findQuoteSpan = (
    flat: string,
    target: string,
    allowLooseFallback: boolean
  ): { idx: number; matchLen: number } | null => {
    const tryWordMatch = (phrase: string): { start: number; len: number } | null => {
      const clean = phrase.replace(/\s+/g, ' ').trim();
      if (!clean) return null;
      if (clean.length < 4) {
        const re = new RegExp(`(?:^|[^a-z0-9])(${escapeRx(clean)})(?:[^a-z0-9]|$)`);
        const m = re.exec(flat);
        if (m && typeof m.index === 'number') {
          const offset = m[0].indexOf(m[1]);
          return { start: m.index + offset, len: m[1].length };
        }
        return null;
      }
      const pos = flat.indexOf(clean);
      return pos !== -1 ? { start: pos, len: clean.length } : null;
    };

    let idx = -1;
    let matchLen = target.length;

    // 1. Handle fill-in-the-blank quotes like "a _____ breakdown"
    if (/_{2,}|\.{3,}/.test(target)) {
      const gapParts = target
        .split(/_{2,}|\.{3,}/)
        .map((p) => p.replace(/[^a-z0-9'\s]+/g, ' ').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (gapParts.length >= 2) {
        const rxStr = gapParts.map((p) => `\\b${escapeRx(p)}\\b`).join('[\\s\\u00a0\\d_.,-]{1,28}');
        const m = new RegExp(rxStr).exec(flat);
        if (m && typeof m.index === 'number') {
          idx = m.index;
          matchLen = m[0].length;
        }
      }
      if (idx === -1) {
        const sortedParts = [...gapParts].sort((a, b) => b.length - a.length);
        for (const p of sortedParts) {
          if (p.length < 3) continue;
          const hit = tryWordMatch(p);
          if (hit) {
            idx = hit.start;
            matchLen = hit.len;
            break;
          }
        }
      }
    }

    // 2. Direct exact match
    if (idx === -1) {
      const hit = tryWordMatch(target);
      if (hit) {
        idx = hit.start;
        matchLen = hit.len;
      }
    }

    // 3. Sliding-window n-gram fallback
    if (idx === -1 && allowLooseFallback) {
      const words = target
        .replace(/_{2,}|\.{3,}/g, ' ')
        .split(/\s+/)
        .filter((w) => /[a-z0-9]/.test(w) && w.length >= 2);
      outer: for (const n of [6, 5, 4, 3, 2]) {
        if (words.length < n) continue;
        for (let start = 0; start <= words.length - n; start++) {
          const sub = words.slice(start, start + n).join(' ');
          if (sub.length < 5) continue;
          const pos = flat.indexOf(sub);
          if (pos !== -1) {
            idx = pos;
            matchLen = sub.length;
            break outer;
          }
        }
      }
      // 4. Longest content keyword (>= 5 chars)
      if (idx === -1) {
        const keywords = [...words].filter((w) => w.length >= 5).sort((a, b) => b.length - a.length);
        for (const kw of keywords) {
          const hit = tryWordMatch(kw);
          if (hit) {
            idx = hit.start;
            matchLen = hit.len;
            break;
          }
        }
      }
    }

    return idx !== -1 ? { idx, matchLen } : null;
  };

  for (const focus of marks) {
    const rawQuote = (focus.quote || '').trim();
    const targetQNum = resolveFocusQuestionNumber(focus);
    const qRoot =
      targetQNum !== null
        ? container.querySelector<HTMLElement>(`[data-question-number="${targetQNum}"]`)
        : null;

    if (rawQuote.length < 2 && !qRoot) continue;
    const target = rawQuote.toLowerCase().replace(/\s+/g, ' ');

    let chosenSegments: FlatSegment[] = [];
    let match: { idx: number; matchLen: number } | null = null;

    // Pass 1: Strictly inside target question [data-question-number="N"] FIRST!
    // Skip generic repeated Listening instructions (e.g. "Listen to the four statements...") so we never highlight boilerplate!
    if (qRoot && target.length >= 2 && !isGenericRepeatedPromptQuote(target)) {
      const scoped = collectTextSegments(qRoot, targetQNum, false);
      const hit = findQuoteSpan(scoped.flat, target, true);
      if (hit) {
        chosenSegments = scoped.segments;
        match = hit;
      }
    }

    // Pass 2: Passage/exambox evidence search (NEVER hijacking another question M !== N!)
    if (!match && target.length >= 2 && !isGenericRepeatedPromptQuote(target)) {
      const globalSafe = collectTextSegments(container, targetQNum, targetQNum !== null);
      const hit = findQuoteSpan(globalSafe.flat, target, targetQNum === null);
      if (hit) {
        chosenSegments = globalSafe.segments;
        match = hit;
      }
    }

    if (!match) continue;
    const { idx, matchLen } = match;
    const segments = chosenSegments;

    const endIdx = idx + matchLen;
    const palette = colorMap[focus.color] || colorMap.gold;
    const isUnderline = focus.kind === 'underline';

    let firstMark: HTMLElement | null = null;
    for (const seg of segments) {
      if (seg.endOffset <= idx || seg.startOffset >= endIdx) continue;
      const localStart = Math.max(0, idx - seg.startOffset);
      const localEnd = Math.min(seg.node.length, endIdx - seg.startOffset);
      if (localEnd <= localStart) continue;

      let tNode = seg.node;
      if (localEnd < tNode.length) tNode.splitText(localEnd);
      if (localStart > 0) tNode = tNode.splitText(localStart);
      const val = (tNode.nodeValue || '').trim();
      // Skip tiny stray punctuation/blank slivers (e.g. "[", ".", "___") so highlights stay crisp
      if (!val || /^[\s.,;:!?()[\]{}_\-–—]+$/.test(val)) continue;

      const mark = document.createElement('mark');
      mark.dataset.wnTeacherMark = 'true';
      mark.dataset.wnTeacherMarkId = focus.id;
      mark.dataset.wnTeacherMarkKind = isUnderline ? 'underline' : 'highlight';
      mark.className = 'rounded-[3px] px-0.5 transition-colors';
      if (isUnderline) {
        mark.style.backgroundColor = palette.bg;
        mark.style.textDecoration = 'underline wavy';
        mark.style.textDecorationColor = palette.border;
        mark.style.textDecorationThickness = '2.2px';
        mark.style.textUnderlineOffset = '3px';
      } else {
        mark.style.backgroundColor = palette.bg;
        mark.style.borderBottom = `2.5px solid ${palette.border}`;
        mark.style.boxShadow = `0 0 0 1px ${palette.border}`;
      }
      if (!firstMark) firstMark = mark;
      tNode.parentNode?.insertBefore(mark, tNode);
      mark.appendChild(tNode);
    }

    if (firstMark) {
      placedMap.set(focus.id, firstMark);
    }
  }
  return placedMap;
}

export function computeRangeAnchorMetadata(
  container: HTMLElement,
  range: Range
): { anchorOffset?: number; contextBefore?: string; contextAfter?: string } {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let flat = '';
  let startOffset: number | null = null;
  let endOffset: number | null = null;
  let cur = walker.nextNode() as Text | null;
  while (cur) {
    const parentEl = cur.parentElement;
    if (!parentEl?.closest('[data-wn-teacher-mark]') && !parentEl?.closest('[data-wn-ui="true"]')) {
      const val = cur.nodeValue || '';
      if (val.length > 0) {
        const segStart = flat.length;
        if (cur === range.startContainer) {
          startOffset = segStart + Math.min(val.length, Math.max(0, range.startOffset));
        }
        if (cur === range.endContainer) {
          endOffset = segStart + Math.min(val.length, Math.max(0, range.endOffset));
        }
        flat += val;
      }
    }
    cur = walker.nextNode() as Text | null;
  }
  if (startOffset === null) return {};
  const safeEnd = endOffset !== null && endOffset >= startOffset ? endOffset : startOffset;
  const contextBefore = flat
    .slice(Math.max(0, startOffset - 32), startOffset)
    .replace(/\s+/g, ' ')
    .trim();
  const contextAfter = flat
    .slice(safeEnd, safeEnd + 32)
    .replace(/\s+/g, ' ')
    .trim();
  return {
    anchorOffset: startOffset,
    contextBefore: contextBefore || undefined,
    contextAfter: contextAfter || undefined,
  };
}
