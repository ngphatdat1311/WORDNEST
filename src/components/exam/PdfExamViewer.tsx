'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hand,
  Highlighter,
  Loader2,
  Maximize2,
  MousePointer2,
  PenTool,
  ScanSearch,
  Sparkles,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { loadCustomPdfBytes } from '@/lib/pdf-exam-storage';
import type { PdfOverlayHighlight, StudentPdfHighlight } from '@/types/exam';
import {
  ListeningAudioBar,
  PdfInlineAnswerDock,
  type InteractiveExamControls,
} from './InlineAnswerDock';

export interface PdfExtractedInfo {
  pageCount: number;
  isScanned: boolean;
  pagesText: Record<number, string>;
}

export interface PdfTeacherFocus {
  id: string;
  page?: number;
  quote?: string;
  color: 'gold' | 'green' | 'blue' | 'red';
  kind?: 'highlight' | 'underline';
  label?: string;
  questionNumber?: number;
  anchorId?: string;
}

export interface PdfExamViewerHandle {
  scrollToPage: (page: number) => void;
  getCurrentPage: () => number;
  capturePageImage: (page?: number) => string | null;
}

interface PdfExamViewerProps {
  pdfUrl?: string;
  pdfStorageId?: string;
  pdfTitle?: string;
  teacherFocus?: PdfTeacherFocus | null;
  teacherMarks?: PdfTeacherFocus[];
  onClearTeacherMarks?: () => void;
  interactiveExam?: InteractiveExamControls;
  studentHighlights: StudentPdfHighlight[];
  ocrPagesText?: Record<number, string>;
  scanningPage?: number | null;
  onStudentHighlightsChange: (next: StudentPdfHighlight[]) => void;
  onHighlightCreated?: (hl: StudentPdfHighlight) => void;
  onHighlightNoteSaved?: (hl: StudentPdfHighlight) => void;
  onAskTeacherSelection?: (payload: { page: number; quote: string; note?: string }) => void;
  onScanPageRequest?: (pageNumber: number, imageBase64: string) => void;
  onExtractedInfo?: (info: PdfExtractedInfo) => void;
  onActivePageChange?: (page: number) => void;
}

interface IndexedTextToken {
  str: string;
  norm: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PageMeta {
  pageNumber: number;
  width: number; // at scale 1
  height: number; // at scale 1
  tokens: IndexedTextToken[];
  fullText: string;
}

type ToolMode = 'select' | 'highlight' | 'pan';
type StudentBrushColor = 'gold' | 'green' | 'red';

interface PendingSelection {
  page: number;
  text: string;
  rects: Array<{ x: number; y: number; w: number; h: number }>;
  anchorX: number; // 0..1
  anchorY: number; // 0..1
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function normalizeSearchStr(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9'\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeLineRects(
  rawRects: Array<{ x: number; y: number; w: number; h: number }>
): Array<{ x: number; y: number; w: number; h: number }> {
  if (rawRects.length <= 1) return rawRects;
  const sorted = [...rawRects].sort((a, b) =>
    Math.abs(a.y - b.y) < 0.008 ? a.x - b.x : a.y - b.y
  );
  const merged: Array<{ x: number; y: number; w: number; h: number }> = [];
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

function findQuoteRectsInTokens(
  tokens: IndexedTextToken[],
  quote: string
): Array<{ x: number; y: number; w: number; h: number }> {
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

const HIGHLIGHT_FILL: Record<PdfOverlayHighlight['color'], { bg: string; border: string; dot: string }> = {
  gold: { bg: 'rgba(250, 204, 21, 0.36)', border: 'rgba(202, 138, 4, 0.88)', dot: '#FACC15' },
  green: { bg: 'rgba(74, 222, 128, 0.30)', border: 'rgba(22, 163, 74, 0.85)', dot: '#4ADE80' },
  blue: { bg: 'rgba(96, 165, 250, 0.30)', border: 'rgba(37, 99, 235, 0.85)', dot: '#60A5FA' },
  red: { bg: 'rgba(251, 113, 133, 0.28)', border: 'rgba(225, 29, 72, 0.88)', dot: '#FB7185' },
};

const ZOOM_PRESETS = [0.75, 1.0, 1.25, 1.5, 1.75];

export const PdfExamViewer = React.memo(
  forwardRef<PdfExamViewerHandle, PdfExamViewerProps>(
    function PdfExamViewer(
    {
      pdfUrl,
      pdfStorageId,
      pdfTitle,
      teacherFocus,
      teacherMarks,
      onClearTeacherMarks,
      interactiveExam,
      studentHighlights,
      ocrPagesText,
      scanningPage,
      onStudentHighlightsChange,
      onHighlightCreated,
      onHighlightNoteSaved,
      onAskTeacherSelection,
      onScanPageRequest,
      onExtractedInfo,
      onActivePageChange,
    },
    ref
  ) {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const pageWrapperRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    const teacherMarkRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
    const renderedKeyRef = useRef<Map<number, string>>(new Map());
    const lastReportedPageRef = useRef<number>(1);
    const pdfDocRef = useRef<import('pdfjs-dist').PDFDocumentProxy | null>(null);
    const loadingTaskRef = useRef<import('pdfjs-dist').PDFDocumentLoadingTask | null>(null);
    const indexedPagesRef = useRef<Set<number>>(new Set());
    const pagesTextRef = useRef<Record<number, string>>({});
    const onExtractedInfoRef = useRef(onExtractedInfo);
    const isScannedRef = useRef(false);
    useEffect(() => {
      onExtractedInfoRef.current = onExtractedInfo;
    }, [onExtractedInfo]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadNonce, setReloadNonce] = useState(0);
    const [pagesMeta, setPagesMeta] = useState<PageMeta[]>([]);
    const [isScanned, setIsScanned] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [zoom, setZoom] = useState<number>(1.0);
    const [settledZoom, setSettledZoom] = useState<number>(1.0);
    const [containerWidth, setContainerWidth] = useState<number>(640);

    // Interactive tools
    const [toolMode, setToolMode] = useState<ToolMode>('select');
    const [spaceHeld, setSpaceHeld] = useState(false);
    const [brushColor, setBrushColor] = useState<StudentBrushColor>('gold');
    const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);
    const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [showNotesList, setShowNotesList] = useState(false);

    // Scan box drag (only when page has no selectable text layer)
    const [scanDrag, setScanDrag] = useState<{
      page: number;
      startX: number;
      startY: number;
      currX: number;
      currY: number;
    } | null>(null);

    // Pan drag state (Hand tool / Space+drag / Middle mouse)
    const panStateRef = useRef<{
      active: boolean;
      startX: number;
      startY: number;
      scrollLeft: number;
      scrollTop: number;
    }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const suppressNextClickRef = useRef(false);

    const effectiveTool: ToolMode = spaceHeld ? 'pan' : toolMode;

    // Measure scroll viewport width cleanly
    useEffect(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const updateWidth = () => {
        const w = Math.max(300, el.clientWidth - 32);
        setContainerWidth(w);
      };
      updateWidth();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Debounce HiDPI canvas redraw when zooming rapidly so CSS scaling stays 60fps flicker-free
    useEffect(() => {
      const t = setTimeout(() => setSettledZoom(zoom), 130);
      return () => clearTimeout(t);
    }, [zoom]);

    // Smoothly preserve scroll ratio when zoom changes
    const applyZoomPreservingScroll = useCallback((nextZoomOrUpdater: number | ((z: number) => number)) => {
      const container = scrollContainerRef.current;
      const prevRatioY =
        container && container.scrollHeight > container.clientHeight
          ? (container.scrollTop + container.clientHeight * 0.5) / container.scrollHeight
          : null;
      const prevRatioX =
        container && container.scrollWidth > container.clientWidth
          ? (container.scrollLeft + container.clientWidth * 0.5) / container.scrollWidth
          : null;

      setZoom((prev) => {
        const raw = typeof nextZoomOrUpdater === 'function' ? nextZoomOrUpdater(prev) : nextZoomOrUpdater;
        return Math.max(0.65, Math.min(2.2, Math.round(raw * 100) / 100));
      });

      if (container && prevRatioY !== null) {
        requestAnimationFrame(() => {
          if (!scrollContainerRef.current) return;
          const el = scrollContainerRef.current;
          el.scrollTop = Math.max(0, prevRatioY * el.scrollHeight - el.clientHeight * 0.5);
          if (prevRatioX !== null) {
            el.scrollLeft = Math.max(0, prevRatioX * el.scrollWidth - el.clientWidth * 0.5);
          }
        });
      }
    }, []);

    // Ctrl + Wheel / Trackpad pinch-zoom directly on PDF surface without zooming browser UI
    useEffect(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.12 : -0.12;
        applyZoomPreservingScroll((z) => z + delta);
      };
      el.addEventListener('wheel', onWheel, { passive: false });
      return () => el.removeEventListener('wheel', onWheel);
    }, [applyZoomPreservingScroll]);

    // Spacebar temporary Hand/Pan & Escape to cancel popovers/drag
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (document.querySelector('[role="dialog"]')) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable;
        if (e.key === 'Escape') {
          setPendingSelection(null);
          setActiveHighlightId(null);
          setScanDrag(null);
          setShowNotesList(false);
          return;
        }
        if (e.code === 'Space' && !isTyping && !e.repeat) {
          setSpaceHeld(true);
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') setSpaceHeld(false);
      };
      const onBlur = () => setSpaceHeld(false);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      };
    }, []);

    // Load PDF document & index page metadata/text tokens
    useEffect(() => {
      let cancelled = false;
      const fetchController = new AbortController();

      async function loadDocument() {
        setLoading(true);
        setError(null);
        setPagesMeta([]);
        setCurrentPage(1);
        setPendingSelection(null);
        setActiveHighlightId(null);

        try {
          const pdfjs = await import('pdfjs-dist');
          if (pdfjs.GlobalWorkerOptions.workerSrc !== '/pdf.worker.min.mjs') {
            pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
          }

          let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask;
          if (pdfStorageId) {
            const bytes = await loadCustomPdfBytes(pdfStorageId);
            if (!bytes) {
              throw new Error('Không tìm thấy dữ liệu tệp PDF đã lưu trong trình duyệt.');
            }
            if (cancelled) return;
            loadingTask = pdfjs.getDocument({
              data: bytes,
              useSystemFonts: true,
            });
          } else if (pdfUrl && pdfUrl.startsWith('/api/drive-media')) {
            // Stream large library PDFs (e.g. 100-350MB ETS/YBM books) via HTTP Range requests!
            loadingTask = pdfjs.getDocument({
              url: pdfUrl,
              rangeChunkSize: 262144,
              disableAutoFetch: true,
              disableStream: false,
              useSystemFonts: true,
            });
          } else if (pdfUrl) {
            const res = await fetch(pdfUrl, { signal: fetchController.signal });
            if (!res.ok) {
              throw new Error(`Không thể tải tệp PDF (${res.status}).`);
            }
            const buf = await res.arrayBuffer();
            if (cancelled) return;
            loadingTask = pdfjs.getDocument({
              data: new Uint8Array(buf),
              useSystemFonts: true,
            });
          } else {
            throw new Error('Không có nguồn tệp PDF để hiển thị.');
          }
          const doc = await loadingTask.promise;

          if (cancelled) {
            await loadingTask.destroy().catch(() => {});
            return;
          }

          if (loadingTaskRef.current) {
            await loadingTaskRef.current.destroy().catch(() => {});
          }
          loadingTaskRef.current = loadingTask;
          pdfDocRef.current = doc;
          renderedKeyRef.current.clear();
          indexedPagesRef.current.clear();
          pagesTextRef.current = {};
          lastReportedPageRef.current = 1;

          const metaList: PageMeta[] = [];
          const pagesText: Record<number, string> = {};
          let totalChars = 0;
          // For huge multi-hundred-page books, index first 8 pages upfront & use page 1 aspect ratio for rest so it opens in ~1s!
          const initialIndexLimit = doc.numPages > 16 ? 8 : doc.numPages;
          let fallbackWidth = 595;
          let fallbackHeight = 842;

          for (let p = 1; p <= doc.numPages; p++) {
            if (p > initialIndexLimit) {
              metaList.push({
                pageNumber: p,
                width: fallbackWidth,
                height: fallbackHeight,
                tokens: [],
                fullText: '',
              });
              continue;
            }
            const page = await doc.getPage(p);
            const vp = page.getViewport({ scale: 1 });
            if (p === 1) {
              fallbackWidth = vp.width;
              fallbackHeight = vp.height;
            }
            const tc = await page.getTextContent();
            const tokens: IndexedTextToken[] = [];
            const lineParts: string[] = [];

            for (const rawItem of tc.items) {
              if (!('str' in rawItem) || typeof rawItem.str !== 'string') continue;
              const str = rawItem.str;
              if (!str.trim()) continue;
              lineParts.push(str);

              const tx = rawItem.transform;
              const itemX = tx[4];
              const itemY = tx[5];
              const itemW = rawItem.width || Math.abs(tx[0]) * str.length * 0.5;
              const itemH = Math.max(rawItem.height || Math.hypot(tx[2], tx[3]) || 10, 8);

              const [a, b, c, d, e, f] = vp.transform;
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

              tokens.push({
                str,
                norm: normalizeSearchStr(str),
                x: clamp01(minX / vp.width),
                y: clamp01(minY / vp.height),
                w: Math.max(0.004, Math.min(1 - clamp01(minX / vp.width), (maxX - minX) / vp.width)),
                h: Math.max(0.008, Math.min(1 - clamp01(minY / vp.height), (maxY - minY) / vp.height)),
              });
            }

            const fullText = lineParts.join(' ').replace(/\s+/g, ' ').trim();
            totalChars += fullText.length;
            pagesText[p] = fullText;
            pagesTextRef.current[p] = fullText;
            indexedPagesRef.current.add(p);
            metaList.push({
              pageNumber: p,
              width: vp.width,
              height: vp.height,
              tokens,
              fullText,
            });
          }

          if (cancelled) return;

          // Fix (H7): Divide by actual number of indexed pages (initialIndexLimit), NOT doc.numPages,
          // so 300-page text PDFs are never misclassified as scanned images!
          const avgCharsPerPage = initialIndexLimit > 0 ? totalChars / initialIndexLimit : 0;
          const detectedScanned = avgCharsPerPage < 45;
          isScannedRef.current = detectedScanned;
          setIsScanned(detectedScanned);
          setPagesMeta(metaList);
          setLoading(false);

          onExtractedInfo?.({
            pageCount: doc.numPages,
            isScanned: detectedScanned,
            pagesText,
          });
        } catch (err) {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : 'Lỗi mở tệp PDF.');
          setLoading(false);
        }
      }

      loadDocument();

      return () => {
        cancelled = true;
        fetchController.abort();
      };
    }, [pdfUrl, pdfStorageId, onExtractedInfo, reloadNonce]);

    // Cleanup PDF document & release all GPU canvas bitmaps on unmount
    useEffect(() => {
      const canvases = canvasRefs.current;
      return () => {
        for (const c of canvases.values()) {
          c.width = 0;
          c.height = 0;
        }
        canvases.clear();
        if (pdfDocRef.current) {
          pdfDocRef.current.cleanup().catch(() => {});
          pdfDocRef.current = null;
        }
        if (loadingTaskRef.current) {
          loadingTaskRef.current.destroy().catch(() => {});
          loadingTaskRef.current = null;
        }
      };
    }, []);

    // Render crisp HiDPI canvases with 60fps scroll protection:
    // - Skip already-rendered canvases at identical width/dpr (eliminates 4x redundant re-renders per page scroll!)
    // - Prioritize currentPage first & yield 1 animation frame between pages
    // - Tight ±1/+2 window + page.cleanup() to cap GPU/RAM < 60MB even on 300-page books
    useEffect(() => {
      const doc = pdfDocRef.current;
      if (!doc || pagesMeta.length === 0) return;

      let cancelled = false;
      const activeTasks: Array<{ cancel: () => void }> = [];
      const useWindowing = pagesMeta.length > 6;
      const minPage = useWindowing ? Math.max(1, currentPage - 1) : 1;
      const maxPage = useWindowing ? Math.min(pagesMeta.length, currentPage + 2) : pagesMeta.length;

      async function renderVisiblePages() {
        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
        const targetCssWidth = Math.max(280, Math.floor(containerWidth * settledZoom));
        const renderKey = `${targetCssWidth}x${dpr}`;

        // 1. Reclaim offscreen canvases immediately
        for (const meta of pagesMeta) {
          if (meta.pageNumber < minPage || meta.pageNumber > maxPage) {
            const canvas = canvasRefs.current.get(meta.pageNumber);
            if (canvas && (canvas.width > 0 || canvas.height > 0)) {
              canvas.width = 0;
              canvas.height = 0;
            }
            renderedKeyRef.current.delete(meta.pageNumber);
          }
        }

        // 2. Render visible window in priority order (currentPage first!), skipping already-rendered pages!
        const visibleMetas = pagesMeta
          .filter((m) => m.pageNumber >= minPage && m.pageNumber <= maxPage)
          .sort((a, b) => Math.abs(a.pageNumber - currentPage) - Math.abs(b.pageNumber - currentPage));

        for (const meta of visibleMetas) {
          if (cancelled) return;
          const canvas = canvasRefs.current.get(meta.pageNumber);
          if (!canvas) continue;
          if (canvas.width > 0 && renderedKeyRef.current.get(meta.pageNumber) === renderKey) {
            continue;
          }

          try {
            const page = await doc!.getPage(meta.pageNumber);
            if (cancelled) return;

            // Lazy-index selectable text tokens for pages beyond initialIndexLimit (H7: Page 9..N!)
            if (!indexedPagesRef.current.has(meta.pageNumber)) {
              indexedPagesRef.current.add(meta.pageNumber);
              try {
                const vp1 = page.getViewport({ scale: 1 });
                const tc = await page.getTextContent();
                if (!cancelled) {
                  const tokens: IndexedTextToken[] = [];
                  const lineParts: string[] = [];
                  for (const rawItem of tc.items) {
                    if (!('str' in rawItem) || typeof rawItem.str !== 'string') continue;
                    const str = rawItem.str;
                    if (!str.trim()) continue;
                    lineParts.push(str);

                    const tx = rawItem.transform;
                    const itemX = tx[4];
                    const itemY = tx[5];
                    const itemW = rawItem.width || Math.abs(tx[0]) * str.length * 0.5;
                    const itemH = Math.max(rawItem.height || Math.hypot(tx[2], tx[3]) || 10, 8);

                    const [a, b, c, d, e, f] = vp1.transform;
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

                    tokens.push({
                      str,
                      norm: normalizeSearchStr(str),
                      x: clamp01(minX / vp1.width),
                      y: clamp01(minY / vp1.height),
                      w: Math.max(0.004, Math.min(1 - clamp01(minX / vp1.width), (maxX - minX) / vp1.width)),
                      h: Math.max(0.008, Math.min(1 - clamp01(minY / vp1.height), (maxY - minY) / vp1.height)),
                    });
                  }
                  const fullText = lineParts.join(' ').replace(/\s+/g, ' ').trim();
                  pagesTextRef.current[meta.pageNumber] = fullText;
                  setPagesMeta((prev) =>
                    prev.map((m) =>
                      m.pageNumber === meta.pageNumber
                        ? { ...m, width: vp1.width, height: vp1.height, tokens, fullText }
                        : m
                    )
                  );
                  if (fullText.length >= 45 && isScannedRef.current) {
                    isScannedRef.current = false;
                    setIsScanned(false);
                  }
                  onExtractedInfoRef.current?.({
                    pageCount: doc!.numPages,
                    isScanned: fullText.length >= 45 ? false : isScannedRef.current,
                    pagesText: { ...pagesTextRef.current },
                  });
                }
              } catch {
                // Non-fatal text layer extraction failure on this page
              }
            }

            const baseScale = targetCssWidth / meta.width;
            const renderViewport = page.getViewport({ scale: baseScale * dpr });

            canvas.width = Math.max(1, Math.floor(renderViewport.width));
            canvas.height = Math.max(1, Math.floor(renderViewport.height));

            const ctx = canvas.getContext('2d', { alpha: false });
            if (!ctx) continue;

            const renderTask = page.render({
              canvasContext: ctx,
              canvas,
              viewport: renderViewport,
            });
            activeTasks.push(renderTask);
            await renderTask.promise;
            if (!cancelled) {
              renderedKeyRef.current.set(meta.pageNumber, renderKey);
            }
            page.cleanup();

            // Yield 1 animation frame so wheel scrolling stays locked at 60fps
            if (!cancelled && typeof window !== 'undefined') {
              await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
            }
          } catch {
            // Ignore benign render cancellations on fast scroll/zoom
          }
        }
      }

      // Small 80ms settle debounce prevents main-thread decoding while flinging fast through 100+ pages
      const timer = setTimeout(() => {
        if (!cancelled) void renderVisiblePages();
      }, 80);

      return () => {
        cancelled = true;
        clearTimeout(timer);
        for (const t of activeTasks) {
          try {
            t.cancel();
          } catch {
            // ignore
          }
        }
      };
    }, [pagesMeta, containerWidth, settledZoom, currentPage]);

    // Track visible page while scrolling (deduplicated to avoid redundant React re-renders!)
    useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container || pagesMeta.length === 0 || typeof IntersectionObserver === 'undefined') return;

      const ratios = new Map<number, number>();
      let notifyTimer: ReturnType<typeof setTimeout> | null = null;
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const pageAttr = Number((entry.target as HTMLElement).dataset.pdfPage || 0);
            if (pageAttr > 0) {
              ratios.set(pageAttr, entry.intersectionRatio);
            }
          }
          let bestPage = lastReportedPageRef.current;
          let bestRatio = -1;
          ratios.forEach((r, p) => {
            if (r > bestRatio) {
              bestRatio = r;
              bestPage = p;
            }
          });
          if (bestRatio > 0 && bestPage !== lastReportedPageRef.current) {
            lastReportedPageRef.current = bestPage;
            setCurrentPage(bestPage);
            if (notifyTimer) clearTimeout(notifyTimer);
            notifyTimer = setTimeout(() => {
              onActivePageChange?.(bestPage);
            }, 140);
          }
        },
        { root: container, threshold: [0.25, 0.6] }
      );

      for (const meta of pagesMeta) {
        const el = pageWrapperRefs.current.get(meta.pageNumber);
        if (el) observer.observe(el);
      }

      return () => {
        if (notifyTimer) clearTimeout(notifyTimer);
        observer.disconnect();
      };
    }, [pagesMeta, onActivePageChange]);

    const scrollToPage = useCallback(
      (pageNum: number) => {
        const clamped = Math.max(1, Math.min(pagesMeta.length || 1, pageNum));
        const el = pageWrapperRefs.current.get(clamped);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setCurrentPage(clamped);
          onActivePageChange?.(clamped);
        }
      },
      [pagesMeta.length, onActivePageChange]
    );

    const capturePageImage = useCallback(
      (pageNum?: number): string | null => {
        const target = pageNum || currentPage || 1;
        const srcCanvas = canvasRefs.current.get(target);
        if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) return null;

        try {
          const maxW = 1150;
          const scale = srcCanvas.width > maxW ? maxW / srcCanvas.width : 1;
          const out = document.createElement('canvas');
          out.width = Math.max(1, Math.round(srcCanvas.width * scale));
          out.height = Math.max(1, Math.round(srcCanvas.height * scale));
          const ctx = out.getContext('2d');
          if (!ctx) return null;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, out.width, out.height);
          ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
          return out.toDataURL('image/jpeg', 0.72);
        } catch {
          return null;
        }
      },
      [currentPage]
    );

    useImperativeHandle(
      ref,
      () => ({
        scrollToPage,
        getCurrentPage: () => currentPage,
        capturePageImage,
      }),
      [scrollToPage, currentPage, capturePageImage]
    );

    // Normalize incoming teacher marks (supports multiple simultaneous highlights + underlines!)
    const activeTeacherMarks = useMemo<PdfTeacherFocus[]>(() => {
      if (teacherMarks && teacherMarks.length > 0) return teacherMarks;
      if (teacherFocus) return [teacherFocus];
      return [];
    }, [teacherMarks, teacherFocus]);

    // Compute ALL AI Teacher highlights/underlines on the PDF + scanned/unmatched fallbacks
    const teacherResolved = useMemo(() => {
      const highlights: Array<PdfOverlayHighlight & { focusId: string; isFirstOfFocus: boolean }> = [];
      const unmatched: Array<{ focus: PdfTeacherFocus; page: number }> = [];
      const summary: Array<{
        focus: PdfTeacherFocus;
        page: number;
        matched: boolean;
      }> = [];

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
          mark.page && mark.page >= 1 && mark.page <= pagesMeta.length ? mark.page : currentPage || 1;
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
    }, [activeTeacherMarks, pagesMeta, currentPage]);

    const jumpToTeacherMark = useCallback(
      (focusId: string, fallbackPage?: number) => {
        const markEl = teacherMarkRefs.current.get(focusId);
        if (markEl) {
          markEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          return;
        }
        if (fallbackPage && fallbackPage >= 1 && fallbackPage <= pagesMeta.length) {
          scrollToPage(fallbackPage);
        }
      },
      [pagesMeta.length, scrollToPage]
    );

    // Auto-scroll PDF directly to the FIRST AI Teacher mark (centered in viewport, never hidden behind toolbar!)
    const teacherMarksKey = useMemo(
      () => activeTeacherMarks.map((m) => m.id).join('|'),
      [activeTeacherMarks]
    );
    useEffect(() => {
      if (!teacherMarksKey || pagesMeta.length === 0) return;
      const primary = teacherResolved.summary[0];
      if (!primary) return;
      const raf = requestAnimationFrame(() => {
        jumpToTeacherMark(primary.focus.id, primary.page);
      });
      return () => cancelAnimationFrame(raf);
    }, [teacherMarksKey, teacherResolved.summary, pagesMeta.length, jumpToTeacherMark]);

    // Commit a new student highlight (text-locked or clamped scan rect)
    const commitStudentHighlight = useCallback(
      (params: {
        page: number;
        rects: Array<{ x: number; y: number; w: number; h: number }>;
        text?: string;
        color: StudentBrushColor;
        openNoteEditor?: boolean;
      }) => {
        if (params.rects.length === 0) return;
        const created: StudentPdfHighlight = {
          id: `sh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          page: params.page,
          rects: params.rects,
          text: params.text?.trim() || undefined,
          color: params.color,
          createdAt: new Date().toISOString(),
        };
        onStudentHighlightsChange([...studentHighlights, created]);
        onHighlightCreated?.(created);
        if (params.openNoteEditor) {
          setActiveHighlightId(created.id);
          setNoteDraft('');
        }
      },
      [studentHighlights, onStudentHighlightsChange, onHighlightCreated]
    );

    // Handle native text selection OR single-click on existing highlight
    const handleTextLayerMouseUp = (
      pageNum: number,
      e: React.MouseEvent<HTMLDivElement>
    ) => {
      if (effectiveTool === 'pan') return;
      const wrapper = pageWrapperRefs.current.get(pageNum);
      if (!wrapper) return;
      const pageRect = wrapper.getBoundingClientRect();
      if (pageRect.width <= 0 || pageRect.height <= 0) return;

      const sel = window.getSelection();
      const selectedText = sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').trim() : '';

      // If it was a simple click (no text dragged), check if user clicked inside an existing highlight!
      if (!sel || sel.isCollapsed || selectedText.length < 2) {
        const clickX = clamp01((e.clientX - pageRect.left) / pageRect.width);
        const clickY = clamp01((e.clientY - pageRect.top) / pageRect.height);
        const hit = [...studentHighlights]
          .reverse()
          .find(
            (h) =>
              h.page === pageNum &&
              h.rects.some(
                (r) =>
                  clickX >= r.x - 0.005 &&
                  clickX <= r.x + r.w + 0.005 &&
                  clickY >= r.y - 0.005 &&
                  clickY <= r.y + r.h + 0.005
              )
          );
        if (hit) {
          suppressNextClickRef.current = true;
          e.stopPropagation();
          setPendingSelection(null);
          setActiveHighlightId(hit.id);
          setNoteDraft(hit.note || '');
        }
        return;
      }

      if (sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (!wrapper.contains(range.commonAncestorContainer)) return;

      const clientRects = Array.from(range.getClientRects());
      const normalized: Array<{ x: number; y: number; w: number; h: number }> = [];

      for (const cr of clientRects) {
        if (cr.width < 2 || cr.height < 2) continue;
        // Strictly clamp every rectangle inside the PDF page bounds [0..1]
        const left = clamp01((cr.left - pageRect.left) / pageRect.width);
        const top = clamp01((cr.top - pageRect.top) / pageRect.height);
        const right = clamp01((cr.right - pageRect.left) / pageRect.width);
        const bottom = clamp01((cr.bottom - pageRect.top) / pageRect.height);
        const w = right - left;
        const h = bottom - top;
        if (w >= 0.004 && h >= 0.006) {
          normalized.push({ x: left, y: top, w, h });
        }
      }

      const merged = mergeLineRects(normalized);
      if (merged.length === 0) return;

      sel.removeAllRanges();

      if (effectiveTool === 'highlight') {
        setPendingSelection(null);
        commitStudentHighlight({
          page: pageNum,
          rects: merged,
          text: selectedText,
          color: brushColor,
        });
      } else {
        const first = merged[0];
        suppressNextClickRef.current = true;
        setActiveHighlightId(null);
        setPendingSelection({
          page: pageNum,
          text: selectedText,
          rects: merged,
          anchorX: clamp01(first.x + first.w * 0.5),
          anchorY: clamp01(first.y),
        });
      }
    };

    // Container-level Hand / Pan dragging (supports Hand tool, Space+drag, or Middle mouse)
    const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      const wantsPan = effectiveTool === 'pan' || e.button === 1;
      if (!wantsPan) return;
      const el = scrollContainerRef.current;
      if (!el) return;
      e.preventDefault();
      panStateRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
      };
      setIsPanning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!panStateRef.current.active) return;
      const el = scrollContainerRef.current;
      if (!el) return;
      const dx = e.clientX - panStateRef.current.startX;
      const dy = e.clientY - panStateRef.current.startY;
      el.scrollLeft = panStateRef.current.scrollLeft - dx;
      el.scrollTop = panStateRef.current.scrollTop - dy;
    };

    const handleContainerPointerUp = () => {
      if (!panStateRef.current.active) return;
      panStateRef.current.active = false;
      setIsPanning(false);
    };

    // Clamped box highlighter ONLY for scanned pages (no text layer)
    const handleScanPagePointerDown = (
      pageNum: number,
      hasTextTokens: boolean,
      e: React.PointerEvent<HTMLDivElement>
    ) => {
      if (effectiveTool !== 'highlight' || hasTextTokens || e.button !== 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0.015, Math.min(0.985, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0.015, Math.min(0.985, (e.clientY - rect.top) / rect.height));
      e.currentTarget.setPointerCapture(e.pointerId);
      setPendingSelection(null);
      setActiveHighlightId(null);
      setScanDrag({ page: pageNum, startX: x, startY: y, currX: x, currY: y });
    };

    const handleScanPagePointerMove = (pageNum: number, e: React.PointerEvent<HTMLDivElement>) => {
      if (!scanDrag || scanDrag.page !== pageNum) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0.015, Math.min(0.985, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0.015, Math.min(0.985, (e.clientY - rect.top) / rect.height));
      setScanDrag((prev) => (prev ? { ...prev, currX: x, currY: y } : null));
    };

    const handleScanPagePointerUp = (pageNum: number) => {
      if (!scanDrag || scanDrag.page !== pageNum) return;
      const x = Math.min(scanDrag.startX, scanDrag.currX);
      const y = Math.min(scanDrag.startY, scanDrag.currY);
      const w = Math.abs(scanDrag.currX - scanDrag.startX);
      const h = Math.max(Math.abs(scanDrag.currY - scanDrag.startY), 0.018);
      setScanDrag(null);
      if (w < 0.015) return;
      suppressNextClickRef.current = true;
      commitStudentHighlight({
        page: pageNum,
        rects: [{ x, y, w: Math.min(w, 0.985 - x), h: Math.min(h, 0.985 - y) }],
        color: brushColor,
        openNoteEditor: true,
      });
    };

    const handleSaveHighlightNote = (hl: StudentPdfHighlight) => {
      const trimmed = noteDraft.trim();
      const updated = { ...hl, note: trimmed || undefined };
      onStudentHighlightsChange(
        studentHighlights.map((item) => (item.id === hl.id ? updated : item))
      );
      if (trimmed) {
        onHighlightNoteSaved?.(updated);
      }
      setActiveHighlightId(null);
    };

    const handleChangeHighlightColor = (hlId: string, color: StudentBrushColor) => {
      onStudentHighlightsChange(
        studentHighlights.map((item) => (item.id === hlId ? { ...item, color } : item))
      );
    };

    const handleDeleteHighlight = (hlId: string) => {
      onStudentHighlightsChange(studentHighlights.filter((item) => item.id !== hlId));
      if (activeHighlightId === hlId) setActiveHighlightId(null);
    };

    const totalPages = pagesMeta.length;
    const currentPageMeta = pagesMeta.find((p) => p.pageNumber === currentPage);
    const currentPageNeedsOcr =
      Boolean(currentPageMeta && currentPageMeta.fullText.length < 45) &&
      !ocrPagesText?.[currentPage];
    const currentPageHasOcr = Boolean(ocrPagesText?.[currentPage]);

    return (
      <div
        className="flex flex-col h-full rounded-2xl border overflow-hidden relative"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Clean, Ergonomic PDF Toolbar */}
        <div
          className="px-2.5 py-2 border-b flex items-center justify-between gap-2 flex-wrap shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          {/* Left: Mode badge + Scan OCR button */}
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0"
              style={{
                backgroundColor: isScanned ? 'rgba(59,130,246,0.12)' : 'var(--accent-soft)',
                color: isScanned ? '#2563EB' : 'var(--accent)',
              }}
              title={
                isScanned
                  ? 'PDF dạng ảnh scan — Bấm Quét AI để đọc chữ hoặc tô trực tiếp lên ảnh'
                  : 'PDF văn bản chuẩn — Quét chọn chữ trực tiếp để tô sáng & ghi chú'
              }
            >
              {isScanned ? <ScanSearch className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
              {isScanned ? 'Bản Scan' : 'Đề PDF'}
            </span>

            {currentPageNeedsOcr && onScanPageRequest && (
              <button
                type="button"
                disabled={scanningPage === currentPage}
                onClick={() => {
                  const img = capturePageImage(currentPage);
                  if (img) onScanPageRequest(currentPage, img);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border transition-colors disabled:opacity-60 cursor-pointer"
                style={{
                  borderColor: 'rgba(59,130,246,0.4)',
                  backgroundColor: 'rgba(59,130,246,0.1)',
                  color: '#2563EB',
                }}
                title="AI quét toàn bộ chữ trên trang scan này để hiểu sâu và giảng bài chính xác"
              >
                {scanningPage === currentPage ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {scanningPage === currentPage ? 'Đang quét...' : `AI quét Tr.${currentPage}`}
              </button>
            )}

            {currentPageHasOcr && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                style={{ backgroundColor: 'rgba(22,163,74,0.1)', color: '#15803D' }}
                title="AI đã quét & lưu toàn bộ nội dung chữ trang này"
              >
                <Check className="w-3 h-3" />
                AI đã đọc Tr.{currentPage}
              </span>
            )}

            {pdfTitle && !currentPageNeedsOcr && (
              <span
                className="text-xs font-medium truncate hidden 2xl:inline max-w-[180px]"
                style={{ color: 'var(--text3)' }}
              >
                {pdfTitle}
              </span>
            )}
          </div>

          {/* Center: Page Jump + Smooth Zoom */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={currentPage <= 1 || totalPages === 0}
                onClick={() => scrollToPage(currentPage - 1)}
                className="p-1 rounded-md border disabled:opacity-35 hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span
                className="text-[11px] font-semibold tabular-nums px-1.5"
                style={{ color: 'var(--text2)' }}
              >
                {totalPages > 0 ? `${currentPage}/${totalPages}` : '—'}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages || totalPages === 0}
                onClick={() => scrollToPage(currentPage + 1)}
                className="p-1 rounded-md border disabled:opacity-35 hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Trang sau"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="h-4 w-px" style={{ backgroundColor: 'var(--border)' }} />

            {/* Zoom controls + presets */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => applyZoomPreservingScroll((z) => z - 0.15)}
                className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                title="Thu nhỏ (Ctrl + Cuộn xuống)"
                aria-label="Thu nhỏ PDF"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <select
                value={ZOOM_PRESETS.includes(zoom) ? String(zoom) : 'custom'}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) applyZoomPreservingScroll(val);
                }}
                aria-label="Mức phóng to PDF"
                className="text-[11px] font-mono font-semibold px-1 py-0.5 rounded-md border outline-none cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text2)',
                }}
              >
                {!ZOOM_PRESETS.includes(zoom) && (
                  <option value="custom">{Math.round(zoom * 100)}%</option>
                )}
                {ZOOM_PRESETS.map((p) => (
                  <option key={p} value={String(p)}>
                    {Math.round(p * 100)}%
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => applyZoomPreservingScroll((z) => z + 0.15)}
                className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                title="Phóng to (Ctrl + Cuộn lên)"
                aria-label="Phóng to PDF"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => applyZoomPreservingScroll(1)}
                  className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                  title="Vừa chiều ngang (100%)"
                  aria-label="Vừa chiều ngang"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Mouse Tool Switcher (Select / Quick Highlight / Hand Pan) + Notes Counter */}
          <div className="flex items-center gap-1">
            <div
              className="inline-flex items-center rounded-lg border p-0.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            >
              <button
                type="button"
                onClick={() => setToolMode('select')}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: effectiveTool === 'select' ? 'var(--accent-soft)' : 'transparent',
                  color: effectiveTool === 'select' ? 'var(--accent)' : 'var(--text3)',
                }}
                title="Chọn chữ tự do — bôi đen chữ để tô sáng, ghi chú hoặc hỏi Gia sư AI"
              >
                <MousePointer2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Chọn</span>
              </button>
              <button
                type="button"
                onClick={() => setToolMode('highlight')}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: effectiveTool === 'highlight' ? 'var(--accent-soft)' : 'transparent',
                  color: effectiveTool === 'highlight' ? 'var(--accent)' : 'var(--text3)',
                }}
                title={
                  isScanned
                    ? 'Tô nhanh trên bản scan (giới hạn gọn trong trang đề)'
                    : 'Tô sáng nhanh theo chữ — bôi đen chữ nào tự tô sáng ngay chữ đó'
                }
              >
                <Highlighter className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Tô chữ</span>
              </button>
              <button
                type="button"
                onClick={() => setToolMode('pan')}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: effectiveTool === 'pan' ? 'var(--accent-soft)' : 'transparent',
                  color: effectiveTool === 'pan' ? 'var(--accent)' : 'var(--text3)',
                }}
                title="Kéo trượt trang đề bằng chuột (hoặc giữ phím Space + kéo)"
              >
                <Hand className="w-3.5 h-3.5" />
              </button>
            </div>

            {effectiveTool === 'highlight' && (
              <div className="flex items-center gap-1 pl-0.5">
                {(['gold', 'green', 'red'] as StudentBrushColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBrushColor(c)}
                    className="w-4 h-4 rounded-full border transition-transform cursor-pointer"
                    style={{
                      backgroundColor: HIGHLIGHT_FILL[c].dot,
                      borderColor: brushColor === c ? '#111' : 'transparent',
                      transform: brushColor === c ? 'scale(1.15)' : 'scale(1)',
                    }}
                    aria-label={`Chọn màu tô ${c}`}
                  />
                ))}
              </div>
            )}

            {studentHighlights.length > 0 && (
              <button
                type="button"
                onClick={() => setShowNotesList((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: showNotesList ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: showNotesList ? 'var(--accent-soft)' : 'var(--card)',
                  color: showNotesList ? 'var(--accent)' : 'var(--text2)',
                }}
                title="Xem tất cả đoạn em đã tô sáng & ghi chú (Gia sư AI đều nhìn thấy)"
              >
                <StickyNote className="w-3 h-3" />
                {studentHighlights.length}
              </button>
            )}
          </div>
        </div>

        {/* Continuous Listening Audio Bar (for TOEIC / IELTS Listening PDFs with Drive MP3s) */}
        {interactiveExam && (interactiveExam.audioUrl || (interactiveExam.audioTracks && interactiveExam.audioTracks.length > 0)) && (
          <ListeningAudioBar controls={interactiveExam} />
        )}

        {/* Top Misclick-Proof Answer Bar (placed right below Toolbar, away from OS Taskbar!) */}
        {interactiveExam && <PdfInlineAnswerDock controls={interactiveExam} />}

        {/* Live AI Teacher Marks Navigator Strip — always visible so student knows exactly what Thầy Tấn Tài just marked! */}
        {teacherResolved.summary.length > 0 && (
          <div
            data-teacher-marks-bar="true"
            className="border-b px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap shrink-0"
            style={{
              borderColor: 'rgba(202, 138, 4, 0.35)',
              backgroundColor: 'rgba(254, 249, 195, 0.55)',
            }}
          >
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0"
                style={{ color: '#92400E' }}
              >
                <PenTool className="w-3 h-3" />
                Thầy Tấn Tài đã đánh dấu ({teacherResolved.summary.length}):
              </span>
              {teacherResolved.summary.map((item) => {
                const pal = HIGHLIGHT_FILL[item.focus.color];
                const isUnderline = item.focus.kind === 'underline';
                return (
                  <button
                    key={item.focus.id}
                    type="button"
                    onClick={() => jumpToTeacherMark(item.focus.id, item.page)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-transform hover:scale-[1.02] cursor-pointer"
                    style={{
                      backgroundColor: '#fff',
                      borderColor: pal.border,
                      color: '#111827',
                    }}
                    title={`Nhảy tới dấu "${item.focus.label || item.focus.quote}" ở Trang ${item.page}`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: pal.border }}
                    />
                    <span className="truncate max-w-[180px]">
                      {item.focus.label || (isUnderline ? 'Gạch chân bẫy' : 'Dẫn chứng')}
                    </span>
                    <span className="text-[10px] font-mono opacity-70">Tr.{item.page}</span>
                  </button>
                );
              })}
            </div>
            {onClearTeacherMarks && (
              <button
                type="button"
                onClick={onClearTeacherMarks}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold hover:opacity-80 cursor-pointer shrink-0"
                style={{ backgroundColor: 'rgba(17,24,39,0.08)', color: '#374151' }}
                title="Xóa các nét bút của Thầy Tấn Tài trên đề"
              >
                <X className="w-3 h-3" />
                Xóa dấu
              </button>
            )}
          </div>
        )}

        {/* Collapsible Student Highlights & Notes Drawer */}
        {showNotesList && studentHighlights.length > 0 && (
          <div
            className="border-b px-3 py-2 max-h-44 overflow-y-auto space-y-1.5 shrink-0"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
              <span>Nét tô &amp; Ghi chú của em ({studentHighlights.length}) · Giáo viên AI đã thấy</span>
              <button
                type="button"
                onClick={() => setShowNotesList(false)}
                className="p-0.5 rounded hover:opacity-70"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {studentHighlights.map((hl) => (
              <div
                key={hl.id}
                onClick={() => {
                  scrollToPage(hl.page);
                  setActiveHighlightId(hl.id);
                  setNoteDraft(hl.note || '');
                  setShowNotesList(false);
                }}
                className="rounded-lg border px-2.5 py-1.5 flex items-start justify-between gap-2 text-xs cursor-pointer hover:opacity-85"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                <div className="min-w-0 flex items-start gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                    style={{ backgroundColor: HIGHLIGHT_FILL[hl.color].dot }}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium truncate">
                      [Tr.{hl.page}] {hl.text ? `"${hl.text}"` : 'Vùng tô trên bản scan'}
                    </p>
                    {hl.note && (
                      <p className="text-[11px] italic truncate" style={{ color: 'var(--accent-text)' }}>
                        Ghi chú: {hl.note}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteHighlight(hl.id);
                  }}
                  className="p-0.5 rounded hover:opacity-70 shrink-0"
                  style={{ color: 'var(--text3)' }}
                  aria-label="Xóa nét tô"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Scrollable PDF Desk Surface */}
        <div
          ref={scrollContainerRef}
          onPointerDown={handleContainerPointerDown}
          onPointerMove={handleContainerPointerMove}
          onPointerUp={handleContainerPointerUp}
          onPointerCancel={handleContainerPointerUp}
          onClick={() => {
            if (suppressNextClickRef.current) {
              suppressNextClickRef.current = false;
              return;
            }
            setPendingSelection(null);
            setActiveHighlightId(null);
          }}
          className="flex-1 min-h-0 overflow-auto overscroll-contain p-3.5 space-y-4"
          style={{
            backgroundColor: 'var(--bg2)',
            cursor:
              effectiveTool === 'pan'
                ? isPanning
                  ? 'grabbing'
                  : 'grab'
                : 'default',
          }}
        >
          {loading && (
            <div
              className="h-full min-h-[360px] flex flex-col items-center justify-center gap-2.5 text-sm"
              style={{ color: 'var(--text3)' }}
            >
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
              <span>Đang mở bản đề thi PDF...</span>
            </div>
          )}

          {!loading && error && (
            <div
              className="rounded-xl border p-4 text-sm text-center space-y-2.5"
              style={{
                borderColor: 'rgba(220,38,38,0.35)',
                backgroundColor: 'rgba(220,38,38,0.06)',
                color: '#DC2626',
              }}
            >
              <div>{error}</div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: '#DC2626' }}
              >
                Thử lại
              </button>
            </div>
          )}

          {!loading &&
            !error &&
            pagesMeta.map((meta) => {
              const pageCssW = Math.max(280, Math.floor(containerWidth * zoom));
              const pageScale = pageCssW / meta.width;
              const pageCssH = Math.floor(meta.height * pageScale);
              const hasTextTokens = meta.tokens.length > 0;

              const pageStudentHls = studentHighlights.filter((h) => h.page === meta.pageNumber);
              const pageTeacherHls = teacherResolved.highlights.filter((h) => h.page === meta.pageNumber);
              const pageTeacherUnmatched = teacherResolved.unmatched.filter((u) => u.page === meta.pageNumber);
              const activeDraft =
                scanDrag && scanDrag.page === meta.pageNumber ? scanDrag : null;
              const pageSelection =
                pendingSelection && pendingSelection.page === meta.pageNumber
                  ? pendingSelection
                  : null;
              const activeHlOnPage = pageStudentHls.find((h) => h.id === activeHighlightId) || null;

              return (
                <div
                  key={meta.pageNumber}
                  data-pdf-page={meta.pageNumber}
                  ref={(el) => {
                    if (el) pageWrapperRefs.current.set(meta.pageNumber, el);
                    else pageWrapperRefs.current.delete(meta.pageNumber);
                  }}
                  className="relative mx-auto bg-white rounded-md shadow-md overflow-hidden"
                  style={{
                    width: `${pageCssW}px`,
                    height: `${pageCssH}px`,
                    contain: 'layout style paint',
                    contentVisibility: 'auto',
                    containIntrinsicSize: `${pageCssW}px ${pageCssH}px`,
                    cursor:
                      effectiveTool === 'pan'
                        ? isPanning
                          ? 'grabbing'
                          : 'grab'
                        : !hasTextTokens && effectiveTool === 'highlight'
                          ? 'crosshair'
                          : 'default',
                  }}
                  onPointerDown={(e) => handleScanPagePointerDown(meta.pageNumber, hasTextTokens, e)}
                  onPointerMove={(e) => handleScanPagePointerMove(meta.pageNumber, e)}
                  onPointerUp={() => handleScanPagePointerUp(meta.pageNumber)}
                  onPointerCancel={() => setScanDrag(null)}
                >
                  {/* Layer 1: Crisp HiDPI PDF Canvas (CSS-scaled immediately for 60fps zoom) */}
                  <canvas
                    ref={(el) => {
                      if (el) canvasRefs.current.set(meta.pageNumber, el);
                      else canvasRefs.current.delete(meta.pageNumber);
                    }}
                    className="block w-full h-full pointer-events-none select-none"
                  />

                  {/* Layer 2: Student & AI Teacher Highlight Overlay (strictly inside page bounds) */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    {/* Student Highlights (multi-line text-locked or clamped scan box) */}
                    {pageStudentHls.map((hl) => {
                      const palette = HIGHLIGHT_FILL[hl.color];
                      const isSelected = hl.id === activeHighlightId;
                      return (
                        <React.Fragment key={hl.id}>
                          {hl.rects.map((r, rIdx) => (
                            <div
                              key={`${hl.id}_${rIdx}`}
                              onClick={(e) => {
                                if (effectiveTool === 'pan') return;
                                e.stopPropagation();
                                setPendingSelection(null);
                                setActiveHighlightId(hl.id);
                                setNoteDraft(hl.note || '');
                              }}
                              title={
                                hl.note
                                  ? `Ghi chú: ${hl.note} (Bấm để sửa hoặc hỏi AI)`
                                  : 'Bấm để thêm ghi chú, hỏi AI hoặc xóa nét tô'
                              }
                              className={`absolute rounded-[2px] transition-shadow ${
                                effectiveTool === 'pan' ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer'
                              }`}
                              style={{
                                left: `${r.x * 100}%`,
                                top: `${r.y * 100}%`,
                                width: `${r.w * 100}%`,
                                height: `${r.h * 100}%`,
                                backgroundColor: palette.bg,
                                boxShadow: isSelected ? `0 0 0 1.5px ${palette.border}` : undefined,
                                mixBlendMode: 'multiply',
                              }}
                            >
                              {rIdx === 0 && hl.note && (
                                <span
                                  className="absolute -top-2.5 -right-2 w-4 h-4 rounded-full inline-flex items-center justify-center shadow-xs pointer-events-none"
                                  style={{ backgroundColor: palette.border, color: '#fff' }}
                                >
                                  <StickyNote className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                          ))}
                        </React.Fragment>
                      );
                    })}

                    {/* AI Teacher Highlights & Hand-Drawn Wavy Underlines */}
                    {pageTeacherHls.map((hl) => {
                      const palette = HIGHLIGHT_FILL[hl.color];
                      const isUnderline = hl.kind === 'underline';
                      const labelBelow = hl.y < 0.065;
                      return (
                        <div
                          key={hl.id}
                          data-teacher-mark="true"
                          data-teacher-mark-kind={isUnderline ? 'underline' : 'highlight'}
                          ref={(el) => {
                            if (!hl.isFirstOfFocus) return;
                            if (el) teacherMarkRefs.current.set(hl.focusId, el);
                            else teacherMarkRefs.current.delete(hl.focusId);
                          }}
                          className="absolute z-10 rounded-[3px] transition-all"
                          style={{
                            left: `${Math.max(0, hl.x - 0.004) * 100}%`,
                            top: `${Math.max(0, hl.y - 0.002) * 100}%`,
                            width: `${Math.min(1 - Math.max(0, hl.x - 0.004), hl.w + 0.008) * 100}%`,
                            height: `${Math.min(1 - Math.max(0, hl.y - 0.002), hl.h + 0.004) * 100}%`,
                            backgroundColor: isUnderline
                              ? hl.color === 'blue'
                                ? 'rgba(96, 165, 250, 0.14)'
                                : 'rgba(251, 113, 133, 0.15)'
                              : palette.bg,
                            boxShadow: isUnderline
                              ? undefined
                              : `0 0 0 1.5px ${palette.border}, 0 2px 8px rgba(202, 138, 4, 0.25)`,
                            borderBottom: isUnderline ? undefined : `2.5px solid ${palette.border}`,
                          }}
                        >
                          {isUnderline && (
                            <svg
                              viewBox="0 0 120 8"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                              className="absolute left-0 right-0 -bottom-[4px] w-full h-[7px] pointer-events-none"
                            >
                              <path
                                d="M0 4 Q 3 0.5, 6 4 T 12 4 T 18 4 T 24 4 T 30 4 T 36 4 T 42 4 T 48 4 T 54 4 T 60 4 T 66 4 T 72 4 T 78 4 T 84 4 T 90 4 T 96 4 T 102 4 T 108 4 T 114 4 T 120 4"
                                fill="none"
                                stroke={palette.border}
                                strokeWidth="2.4"
                                strokeLinecap="round"
                              />
                            </svg>
                          )}
                          {hl.label && (
                            <span
                              className={`absolute ${
                                labelBelow ? '-bottom-6' : '-top-6'
                              } left-0 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-md whitespace-nowrap z-20`}
                              style={{ backgroundColor: palette.border, color: '#fff' }}
                            >
                              <PenTool className="w-2.5 h-2.5 shrink-0" />
                              {hl.label}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {/* Scanned / Unmatched Quote Callout Banner so student ALWAYS sees Thầy Tấn Tài's note on the page */}
                    {pageTeacherUnmatched.length > 0 && (
                      <div className="absolute top-2.5 left-2.5 right-2.5 z-20 space-y-1.5 pointer-events-none">
                        {pageTeacherUnmatched.map(({ focus }) => {
                          const palette = HIGHLIGHT_FILL[focus.color];
                          return (
                            <div
                              key={focus.id}
                              data-teacher-mark="true"
                              data-teacher-mark-kind="callout"
                              ref={(el) => {
                                if (el) teacherMarkRefs.current.set(focus.id, el);
                                else teacherMarkRefs.current.delete(focus.id);
                              }}
                              className="rounded-xl border-2 px-3 py-2 shadow-lg backdrop-blur-xs"
                              style={{
                                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                                borderColor: palette.border,
                              }}
                            >
                              <div
                                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide mb-0.5"
                                style={{ color: palette.border }}
                              >
                                <PenTool className="w-3 h-3" />
                                {focus.label || 'Thầy Tấn Tài chỉ điểm trên trang này'}
                              </div>
                              {focus.quote && (
                                <p className="text-[11px] font-medium text-neutral-900 line-clamp-2">
                                  &ldquo;{focus.quote}&rdquo;
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Pending text selection preview */}
                    {pageSelection &&
                      pageSelection.rects.map((r, idx) => (
                        <div
                          key={`psel_${idx}`}
                          className="absolute rounded-[2px]"
                          style={{
                            left: `${r.x * 100}%`,
                            top: `${r.y * 100}%`,
                            width: `${r.w * 100}%`,
                            height: `${r.h * 100}%`,
                            backgroundColor: 'rgba(59, 130, 246, 0.25)',
                          }}
                        />
                      ))}

                    {/* Live clamped scan drag box */}
                    {activeDraft && (
                      <div
                        className="absolute rounded-[3px]"
                        style={{
                          left: `${Math.min(activeDraft.startX, activeDraft.currX) * 100}%`,
                          top: `${Math.min(activeDraft.startY, activeDraft.currY) * 100}%`,
                          width: `${Math.abs(activeDraft.currX - activeDraft.startX) * 100}%`,
                          height: `${Math.max(Math.abs(activeDraft.currY - activeDraft.startY), 0.018) * 100}%`,
                          backgroundColor: HIGHLIGHT_FILL[brushColor].bg,
                          border: `1px dashed ${HIGHLIGHT_FILL[brushColor].border}`,
                        }}
                      />
                    )}
                  </div>

                  {/* Layer 3: Exact Aligned Selectable Text Layer (Digital PDFs — strict text-locked highlighting!) */}
                  {hasTextTokens && effectiveTool !== 'pan' && (
                    <div
                      onMouseUp={(e) => handleTextLayerMouseUp(meta.pageNumber, e)}
                      onClick={(e) => {
                        // Prevent container onClick from clearing popovers right after mouseUp opens one
                        const wrapper = pageWrapperRefs.current.get(meta.pageNumber);
                        if (!wrapper) return;
                        const pr = wrapper.getBoundingClientRect();
                        const cx = clamp01((e.clientX - pr.left) / pr.width);
                        const cy = clamp01((e.clientY - pr.top) / pr.height);
                        const hit = pageStudentHls.some((h) =>
                          h.rects.some(
                            (r) =>
                              cx >= r.x - 0.005 &&
                              cx <= r.x + r.w + 0.005 &&
                              cy >= r.y - 0.005 &&
                              cy <= r.y + r.h + 0.005
                          )
                        );
                        if (hit || pendingSelection) e.stopPropagation();
                      }}
                      className="absolute inset-0 overflow-hidden select-text"
                      style={{
                        cursor: 'text',
                      }}
                    >
                      {meta.tokens.map((tok, tIdx) => (
                        <span
                          key={tIdx}
                          style={{
                            position: 'absolute',
                            left: `${tok.x * 100}%`,
                            top: `${tok.y * 100}%`,
                            width: `${tok.w * 100}%`,
                            height: `${tok.h * 100}%`,
                            fontSize: `${Math.max(6, tok.h * pageCssH * 0.85)}px`,
                            lineHeight: 1,
                            color: 'transparent',
                            whiteSpace: 'pre',
                            overflow: 'hidden',
                            userSelect: 'text',
                          }}
                        >
                          {tok.str}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Floating Text-Selection Mini Action Bar (clamped strictly inside page!) */}
                  {pageSelection && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute z-20 rounded-xl border shadow-lg px-2 py-1.5 flex items-center gap-1.5"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        left: `${Math.max(8, Math.min(pageCssW - 255, pageSelection.anchorX * pageCssW - 115))}px`,
                        top:
                          pageSelection.anchorY * pageCssH > 48
                            ? `${pageSelection.anchorY * pageCssH - 42}px`
                            : `${(pageSelection.rects[0].y + pageSelection.rects[0].h) * pageCssH + 8}px`,
                      }}
                    >
                      {(['gold', 'green', 'red'] as StudentBrushColor[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            commitStudentHighlight({
                              page: meta.pageNumber,
                              rects: pageSelection.rects,
                              text: pageSelection.text,
                              color: c,
                            });
                            setPendingSelection(null);
                          }}
                          className="w-5 h-5 rounded-full border hover:scale-110 transition-transform cursor-pointer"
                          style={{
                            backgroundColor: HIGHLIGHT_FILL[c].dot,
                            borderColor: HIGHLIGHT_FILL[c].border,
                          }}
                          title={`Tô sáng màu ${c === 'gold' ? 'vàng' : c === 'green' ? 'xanh' : 'đỏ'}`}
                        />
                      ))}

                      <span className="h-4 w-px" style={{ backgroundColor: 'var(--border)' }} />

                      <button
                        type="button"
                        onClick={() => {
                          commitStudentHighlight({
                            page: meta.pageNumber,
                            rects: pageSelection.rects,
                            text: pageSelection.text,
                            color: brushColor,
                            openNoteEditor: true,
                          });
                          setPendingSelection(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
                      >
                        <StickyNote className="w-3 h-3" />
                        Ghi chú
                      </button>

                      {onAskTeacherSelection && (
                        <button
                          type="button"
                          onClick={() => {
                            onAskTeacherSelection({
                              page: meta.pageNumber,
                              quote: pageSelection.text,
                            });
                            setPendingSelection(null);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold text-white hover:opacity-90 cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <Sparkles className="w-3 h-3" />
                          Hỏi AI
                        </button>
                      )}
                    </div>
                  )}

                  {/* Floating Highlight Note & Action Popover (clamped strictly inside page!) */}
                  {activeHlOnPage && activeHlOnPage.rects[0] && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute z-20 w-64 rounded-2xl border shadow-xl p-2.5 space-y-2"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        left: `${Math.max(8, Math.min(pageCssW - 264, activeHlOnPage.rects[0].x * pageCssW))}px`,
                        top:
                          activeHlOnPage.rects[0].y * pageCssH > 155
                            ? `${activeHlOnPage.rects[0].y * pageCssH - 146}px`
                            : `${(activeHlOnPage.rects[0].y + activeHlOnPage.rects[0].h) * pageCssH + 8}px`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          {(['gold', 'green', 'red'] as StudentBrushColor[]).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => handleChangeHighlightColor(activeHlOnPage.id, c)}
                              className="w-4 h-4 rounded-full border cursor-pointer"
                              style={{
                                backgroundColor: HIGHLIGHT_FILL[c].dot,
                                borderColor: activeHlOnPage.color === c ? '#111' : 'transparent',
                              }}
                              aria-label={`Đổi màu ${c}`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteHighlight(activeHlOnPage.id)}
                            className="p-1 rounded hover:bg-black/5 cursor-pointer"
                            style={{ color: '#DC2626' }}
                            title="Xóa nét tô này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveHighlightId(null)}
                            className="p-1 rounded hover:bg-black/5 cursor-pointer"
                            style={{ color: 'var(--text3)' }}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {activeHlOnPage.text && (
                        <p
                          className="text-[11px] italic line-clamp-2 px-2 py-1 rounded-lg"
                          style={{ backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
                        >
                          &ldquo;{activeHlOnPage.text}&rdquo;
                        </p>
                      )}

                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveHighlightNote(activeHlOnPage);
                          }}
                          placeholder="Ghi chú (Gia sư AI sẽ thấy)..."
                          className="flex-1 px-2 py-1 rounded-lg border text-[11px] outline-none"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg)',
                            color: 'var(--text)',
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveHighlightNote(activeHlOnPage)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Lưu
                        </button>
                      </div>

                      {onAskTeacherSelection && (
                        <button
                          type="button"
                          onClick={() => {
                            onAskTeacherSelection({
                              page: meta.pageNumber,
                              quote: activeHlOnPage.text || `vùng em vừa tô trên Trang ${meta.pageNumber}`,
                              note: noteDraft.trim() || activeHlOnPage.note,
                            });
                            setActiveHighlightId(null);
                          }}
                          className="w-full py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center justify-center gap-1 hover:opacity-85 cursor-pointer"
                          style={{
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          <Sparkles className="w-3 h-3" />
                          Hỏi Gia sư AI về đoạn này
                        </button>
                      )}
                    </div>
                  )}

                  {/* Subtle corner page badge */}
                  <div
                    className="absolute bottom-2 right-2 text-[10px] font-mono px-1.5 py-0.5 rounded opacity-65 pointer-events-none select-none"
                    style={{ backgroundColor: 'rgba(17,24,39,0.72)', color: '#fff' }}
                  >
                    Trang {meta.pageNumber}
                  </div>
                </div>
              );
            })}
          </div>
      </div>
    );
  })
);
