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
import { Loader2 } from 'lucide-react';
import { loadCustomPdfBytes } from '@/lib/pdf-exam-storage';
import type { StudentPdfHighlight } from '@/types/exam';
import { ListeningAudioBar, PdfInlineAnswerDock } from './InlineAnswerDock';
import {
  clamp01,
  extractPageTextTokens,
  mergeLineRects,
  resolveTeacherMarksOnPages,
} from './pdf/pdf-text-extraction';
import { PdfPageOverlayLayer } from './pdf/PdfPageOverlayLayer';
import {
  PdfStudentNotesDrawer,
  PdfTeacherMarksStrip,
  PdfToolbar,
} from './pdf/PdfToolbar';
import type {
  NormalizedRect,
  PageMeta,
  PendingSelection,
  PdfExamViewerHandle,
  PdfExamViewerProps,
  PdfTeacherFocus,
  ScanDragState,
  StudentBrushColor,
  ToolMode,
} from './pdf/pdf-types';
import { usePdfViewportControls } from './pdf/usePdfViewportControls';

export type {
  PdfExamViewerHandle,
  PdfExtractedInfo,
  PdfTeacherFocus,
} from './pdf/pdf-types';

export const PdfExamViewer = React.memo(
  forwardRef<PdfExamViewerHandle, PdfExamViewerProps>(
    function PdfExamViewer(
      {
        viewerRef,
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
      const pagesMetaRef = useRef<PageMeta[]>([]);
      const onExtractedInfoRef = useRef(onExtractedInfo);
      const isScannedRef = useRef(false);
      const suppressNextClickRef = useRef(false);

      useEffect(() => {
        onExtractedInfoRef.current = onExtractedInfo;
      }, [onExtractedInfo]);

      const [loading, setLoading] = useState(true);
      const [error, setError] = useState<string | null>(null);
      const [reloadNonce, setReloadNonce] = useState(0);
      const [docVersion, setDocVersion] = useState(0);
      const [pagesMeta, setPagesMeta] = useState<PageMeta[]>([]);
      const [isScanned, setIsScanned] = useState(false);
      const [currentPage, setCurrentPage] = useState(1);

      // Keep pagesMetaRef synced with state for non-retriggering render/observer effects (T9-09)
      useEffect(() => {
        pagesMetaRef.current = pagesMeta;
      }, [pagesMeta]);

      const pagesCount = pagesMeta.length;

      // Interactive tools & overlays
      const [toolMode, setToolMode] = useState<ToolMode>('select');
      const [brushColor, setBrushColor] = useState<StudentBrushColor>('gold');
      const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);
      const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
      const [noteDraft, setNoteDraft] = useState('');
      const [showNotesList, setShowNotesList] = useState(false);
      const [scanDrag, setScanDrag] = useState<ScanDragState | null>(null);

      const handleViewportEscape = useCallback(() => {
        setPendingSelection(null);
        setActiveHighlightId(null);
        setScanDrag(null);
        setShowNotesList(false);
      }, []);

      const {
        zoom,
        settledZoom,
        containerWidth,
        effectiveTool,
        isPanning,
        applyZoomPreservingScroll,
        handleContainerPointerDown,
        handleContainerPointerMove,
        handleContainerPointerUp,
      } = usePdfViewportControls({
        scrollContainerRef,
        toolMode,
        onEscape: handleViewportEscape,
      });

      // Load PDF document & index page metadata/text tokens
      useEffect(() => {
        let cancelled = false;
        const fetchController = new AbortController();

        async function loadDocument() {
          setLoading(true);
          setError(null);
          pagesMetaRef.current = [];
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
            } else if (pdfUrl && pdfUrl.startsWith('/api/')) {
              // Stream large library/OTA PDFs via HTTP Range requests!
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
              const { tokens, fullText } = extractPageTextTokens(tc.items, vp);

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

            const avgCharsPerPage = initialIndexLimit > 0 ? totalChars / initialIndexLimit : 0;
            const detectedScanned = avgCharsPerPage < 45;
            isScannedRef.current = detectedScanned;
            setIsScanned(detectedScanned);
            pagesMetaRef.current = metaList;
            setPagesMeta(metaList);
            setDocVersion((v) => v + 1);
            setLoading(false);

            onExtractedInfoRef.current?.({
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
      }, [pdfUrl, pdfStorageId, reloadNonce]);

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

      // Render crisp HiDPI canvases with 60fps scroll protection (T9-09):
      // Reads pagesMetaRef.current & depends on immutable document key [pagesCount, docVersion, ...]
      // so calling setPagesMeta after lazy text-layer extraction NEVER cancels/restarts the 80ms debounce!
      useEffect(() => {
        const doc = pdfDocRef.current;
        const currentMetas = pagesMetaRef.current;
        if (!doc || pagesCount === 0 || currentMetas.length === 0) return;

        let cancelled = false;
        const activeTasks: Array<{ cancel: () => void }> = [];
        const useWindowing = pagesCount > 6;
        const minPage = useWindowing ? Math.max(1, currentPage - 1) : 1;
        const maxPage = useWindowing ? Math.min(pagesCount, currentPage + 2) : pagesCount;

        async function renderVisiblePages() {
          const metas = pagesMetaRef.current;
          const dpr =
            typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
          const targetCssWidth = Math.max(280, Math.floor(containerWidth * settledZoom));
          const renderKey = `${targetCssWidth}x${dpr}`;

          // 1. Reclaim offscreen canvases immediately
          for (const meta of metas) {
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
          const visibleMetas = metas
            .filter((m) => m.pageNumber >= minPage && m.pageNumber <= maxPage)
            .sort(
              (a, b) => Math.abs(a.pageNumber - currentPage) - Math.abs(b.pageNumber - currentPage)
            );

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

              let pageWidth = meta.width;

              // Lazy-index selectable text tokens for pages beyond initialIndexLimit (H7: Page 9..N!)
              if (!indexedPagesRef.current.has(meta.pageNumber)) {
                indexedPagesRef.current.add(meta.pageNumber);
                try {
                  const vp1 = page.getViewport({ scale: 1 });
                  pageWidth = vp1.width;
                  const tc = await page.getTextContent();
                  if (!cancelled) {
                    const { tokens, fullText } = extractPageTextTokens(tc.items, vp1);
                    pagesTextRef.current[meta.pageNumber] = fullText;
                    setPagesMeta((prev) => {
                      const next = prev.map((m) =>
                        m.pageNumber === meta.pageNumber
                          ? { ...m, width: vp1.width, height: vp1.height, tokens, fullText }
                          : m
                      );
                      pagesMetaRef.current = next;
                      return next;
                    });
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

              const baseScale = targetCssWidth / pageWidth;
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

              if (!cancelled && typeof window !== 'undefined') {
                await new Promise<void>((resolve) =>
                  window.requestAnimationFrame(() => resolve())
                );
              }
            } catch {
              // Ignore benign render cancellations on fast scroll/zoom
            }
          }
        }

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
      }, [pagesCount, docVersion, containerWidth, settledZoom, currentPage]);

      // Track visible page while scrolling
      useEffect(() => {
        const container = scrollContainerRef.current;
        const metas = pagesMetaRef.current;
        if (
          !container ||
          pagesCount === 0 ||
          metas.length === 0 ||
          typeof IntersectionObserver === 'undefined'
        ) {
          return;
        }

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

        for (const meta of metas) {
          const el = pageWrapperRefs.current.get(meta.pageNumber);
          if (el) observer.observe(el);
        }

        return () => {
          if (notifyTimer) clearTimeout(notifyTimer);
          observer.disconnect();
        };
      }, [pagesCount, docVersion, onActivePageChange]);

      const scrollToPage = useCallback(
        (pageNum: number) => {
          const clamped = Math.max(1, Math.min(pagesCount || 1, pageNum));
          const el = pageWrapperRefs.current.get(clamped);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setCurrentPage(clamped);
            onActivePageChange?.(clamped);
          }
        },
        [pagesCount, onActivePageChange]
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

      const buildViewerHandle = useCallback<() => PdfExamViewerHandle>(
        () => ({
          scrollToPage,
          getCurrentPage: () => currentPage,
          capturePageImage,
        }),
        [scrollToPage, currentPage, capturePageImage]
      );

      useImperativeHandle(ref, buildViewerHandle, [buildViewerHandle]);
      useImperativeHandle(viewerRef, buildViewerHandle, [buildViewerHandle]);

      const activeTeacherMarks = useMemo<PdfTeacherFocus[]>(() => {
        if (teacherMarks && teacherMarks.length > 0) return teacherMarks;
        if (teacherFocus) return [teacherFocus];
        return [];
      }, [teacherMarks, teacherFocus]);

      const teacherResolved = useMemo(
        () => resolveTeacherMarksOnPages(activeTeacherMarks, pagesMeta, currentPage),
        [activeTeacherMarks, pagesMeta, currentPage]
      );

      const jumpToTeacherMark = useCallback(
        (focusId: string, fallbackPage?: number) => {
          const markEl = teacherMarkRefs.current.get(focusId);
          if (markEl) {
            markEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
            return;
          }
          if (fallbackPage && fallbackPage >= 1 && fallbackPage <= pagesCount) {
            scrollToPage(fallbackPage);
          }
        },
        [pagesCount, scrollToPage]
      );

      const teacherMarksKey = useMemo(
        () => activeTeacherMarks.map((m) => m.id).join('|'),
        [activeTeacherMarks]
      );
      useEffect(() => {
        if (!teacherMarksKey || pagesCount === 0) return;
        const primary = teacherResolved.summary[0];
        if (!primary) return;
        const raf = requestAnimationFrame(() => {
          jumpToTeacherMark(primary.focus.id, primary.page);
        });
        return () => cancelAnimationFrame(raf);
      }, [teacherMarksKey, teacherResolved.summary, pagesCount, jumpToTeacherMark]);

      const commitStudentHighlight = useCallback(
        (params: {
          page: number;
          rects: NormalizedRect[];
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

      const handleTextLayerMouseUp = useCallback(
        (pageNum: number, e: React.MouseEvent<HTMLDivElement>) => {
          if (effectiveTool === 'pan') return;
          const wrapper = pageWrapperRefs.current.get(pageNum);
          if (!wrapper) return;
          const pageRect = wrapper.getBoundingClientRect();
          if (pageRect.width <= 0 || pageRect.height <= 0) return;

          const sel = window.getSelection();
          const selectedText =
            sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').trim() : '';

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

          const normalized: NormalizedRect[] = [];
          for (const cr of Array.from(range.getClientRects())) {
            if (cr.width < 2 || cr.height < 2) continue;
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
        },
        [effectiveTool, studentHighlights, brushColor, commitStudentHighlight]
      );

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

      const handleSaveHighlightNote = useCallback(
        (hl: StudentPdfHighlight) => {
          const trimmed = noteDraft.trim();
          const updated = { ...hl, note: trimmed || undefined };
          onStudentHighlightsChange(
            studentHighlights.map((item) => (item.id === hl.id ? updated : item))
          );
          if (trimmed) onHighlightNoteSaved?.(updated);
          setActiveHighlightId(null);
        },
        [noteDraft, studentHighlights, onStudentHighlightsChange, onHighlightNoteSaved]
      );

      const handleChangeHighlightColor = useCallback(
        (hlId: string, color: StudentBrushColor) => {
          onStudentHighlightsChange(
            studentHighlights.map((item) => (item.id === hlId ? { ...item, color } : item))
          );
        },
        [studentHighlights, onStudentHighlightsChange]
      );

      const handleDeleteHighlight = useCallback(
        (hlId: string) => {
          onStudentHighlightsChange(studentHighlights.filter((item) => item.id !== hlId));
          setActiveHighlightId((prev) => (prev === hlId ? null : prev));
        },
        [studentHighlights, onStudentHighlightsChange]
      );

      const handleSelectStudentHighlight = useCallback((hl: StudentPdfHighlight) => {
        setPendingSelection(null);
        setActiveHighlightId(hl.id);
        setNoteDraft(hl.note || '');
      }, []);

      const handleSelectDrawerHighlight = useCallback(
        (hl: StudentPdfHighlight) => {
          scrollToPage(hl.page);
          setActiveHighlightId(hl.id);
          setNoteDraft(hl.note || '');
          setShowNotesList(false);
        },
        [scrollToPage]
      );

      const handleScanCurrentPage = useCallback(() => {
        if (!onScanPageRequest) return;
        const img = capturePageImage(currentPage);
        if (img) onScanPageRequest(currentPage, img);
      }, [onScanPageRequest, capturePageImage, currentPage]);

      const handleToggleNotesList = useCallback(() => setShowNotesList((v) => !v), []);
      const handleCloseNotesList = useCallback(() => setShowNotesList(false), []);
      const handleClearPendingSelection = useCallback(() => setPendingSelection(null), []);
      const handleCloseHighlightPopover = useCallback(() => setActiveHighlightId(null), []);
      const getPageWrapper = useCallback(
        (pageNumber: number) => pageWrapperRefs.current.get(pageNumber),
        []
      );
      const registerTeacherMarkRef = useCallback((focusId: string, el: HTMLDivElement | null) => {
        if (el) teacherMarkRefs.current.set(focusId, el);
        else teacherMarkRefs.current.delete(focusId);
      }, []);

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
          <PdfToolbar
            isScanned={isScanned}
            pdfTitle={pdfTitle}
            currentPage={currentPage}
            totalPages={pagesCount}
            zoom={zoom}
            effectiveTool={effectiveTool}
            brushColor={brushColor}
            showNotesList={showNotesList}
            studentHighlightsCount={studentHighlights.length}
            currentPageNeedsOcr={currentPageNeedsOcr}
            currentPageHasOcr={currentPageHasOcr}
            scanningPage={scanningPage}
            hasScanHandler={Boolean(onScanPageRequest)}
            onScanCurrentPage={handleScanCurrentPage}
            onScrollToPage={scrollToPage}
            onApplyZoom={applyZoomPreservingScroll}
            onSetToolMode={setToolMode}
            onSetBrushColor={setBrushColor}
            onToggleNotesList={handleToggleNotesList}
          />

          {interactiveExam &&
            (interactiveExam.audioUrl ||
              (interactiveExam.audioTracks && interactiveExam.audioTracks.length > 0)) && (
              <ListeningAudioBar controls={interactiveExam} />
            )}

          {interactiveExam && <PdfInlineAnswerDock controls={interactiveExam} />}

          <PdfTeacherMarksStrip
            summary={teacherResolved.summary}
            onJumpToMark={jumpToTeacherMark}
            onClearTeacherMarks={onClearTeacherMarks}
          />

          {showNotesList && (
            <PdfStudentNotesDrawer
              studentHighlights={studentHighlights}
              onSelectHighlight={handleSelectDrawerHighlight}
              onDeleteHighlight={handleDeleteHighlight}
              onClose={handleCloseNotesList}
            />
          )}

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
              cursor: effectiveTool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : 'default',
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
                const pageTeacherHls = teacherResolved.highlights.filter(
                  (h) => h.page === meta.pageNumber
                );
                const pageTeacherUnmatched = teacherResolved.unmatched.filter(
                  (u) => u.page === meta.pageNumber
                );
                const activeDraft =
                  scanDrag && scanDrag.page === meta.pageNumber ? scanDrag : null;
                const pageSelection =
                  pendingSelection && pendingSelection.page === meta.pageNumber
                    ? pendingSelection
                    : null;
                const activeHlOnPage =
                  pageStudentHls.find((h) => h.id === activeHighlightId) || null;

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
                    onPointerDown={(e) =>
                      handleScanPagePointerDown(meta.pageNumber, hasTextTokens, e)
                    }
                    onPointerMove={(e) => handleScanPagePointerMove(meta.pageNumber, e)}
                    onPointerUp={() => handleScanPagePointerUp(meta.pageNumber)}
                    onPointerCancel={() => setScanDrag(null)}
                  >
                    <canvas
                      ref={(el) => {
                        if (el) canvasRefs.current.set(meta.pageNumber, el);
                        else canvasRefs.current.delete(meta.pageNumber);
                      }}
                      className="block w-full h-full pointer-events-none select-none"
                    />

                    <PdfPageOverlayLayer
                      pageNumber={meta.pageNumber}
                      pageCssW={pageCssW}
                      pageCssH={pageCssH}
                      tokens={meta.tokens}
                      effectiveTool={effectiveTool}
                      brushColor={brushColor}
                      pageStudentHls={pageStudentHls}
                      pageTeacherHls={pageTeacherHls}
                      pageTeacherUnmatched={pageTeacherUnmatched}
                      activeDraft={activeDraft}
                      pageSelection={pageSelection}
                      activeHlOnPage={activeHlOnPage}
                      activeHighlightId={activeHighlightId}
                      noteDraft={noteDraft}
                      hasPendingSelection={Boolean(pendingSelection)}
                      getPageWrapper={getPageWrapper}
                      registerTeacherMarkRef={registerTeacherMarkRef}
                      onTextLayerMouseUp={handleTextLayerMouseUp}
                      onSelectStudentHighlight={handleSelectStudentHighlight}
                      onCommitStudentHighlight={commitStudentHighlight}
                      onClearPendingSelection={handleClearPendingSelection}
                      onChangeHighlightColor={handleChangeHighlightColor}
                      onDeleteHighlight={handleDeleteHighlight}
                      onCloseHighlightPopover={handleCloseHighlightPopover}
                      onNoteDraftChange={setNoteDraft}
                      onSaveHighlightNote={handleSaveHighlightNote}
                      onAskTeacherSelection={onAskTeacherSelection}
                    />
                  </div>
                );
              })}
          </div>
        </div>
      );
    }
  )
);
