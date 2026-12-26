'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToolMode } from './pdf-types';

interface UsePdfViewportControlsParams {
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  toolMode: ToolMode;
  onEscape: () => void;
}

export function usePdfViewportControls({
  scrollContainerRef,
  toolMode,
  onEscape,
}: UsePdfViewportControlsParams) {
  const [zoom, setZoom] = useState<number>(1.0);
  const [settledZoom, setSettledZoom] = useState<number>(1.0);
  const [containerWidth, setContainerWidth] = useState<number>(640);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  const panStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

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
  }, [scrollContainerRef]);

  // Debounce HiDPI canvas redraw when zooming rapidly so CSS scaling stays 60fps flicker-free
  useEffect(() => {
    const t = setTimeout(() => setSettledZoom(zoom), 130);
    return () => clearTimeout(t);
  }, [zoom]);

  // Smoothly preserve scroll ratio when zoom changes
  const applyZoomPreservingScroll = useCallback(
    (nextZoomOrUpdater: number | ((z: number) => number)) => {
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
        const raw =
          typeof nextZoomOrUpdater === 'function' ? nextZoomOrUpdater(prev) : nextZoomOrUpdater;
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
    },
    [scrollContainerRef]
  );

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
  }, [scrollContainerRef, applyZoomPreservingScroll]);

  // Spacebar temporary Hand/Pan & Escape to cancel popovers/drag
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (e.key === 'Escape') {
        onEscapeRef.current();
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

  // Container-level Hand / Pan dragging (supports Hand tool, Space+drag, or Middle mouse)
  const handleContainerPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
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
    },
    [effectiveTool, scrollContainerRef]
  );

  const handleContainerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!panStateRef.current.active) return;
      const el = scrollContainerRef.current;
      if (!el) return;
      const dx = e.clientX - panStateRef.current.startX;
      const dy = e.clientY - panStateRef.current.startY;
      el.scrollLeft = panStateRef.current.scrollLeft - dx;
      el.scrollTop = panStateRef.current.scrollTop - dy;
    },
    [scrollContainerRef]
  );

  const handleContainerPointerUp = useCallback(() => {
    if (!panStateRef.current.active) return;
    panStateRef.current.active = false;
    setIsPanning(false);
  }, []);

  return {
    zoom,
    settledZoom,
    containerWidth,
    effectiveTool,
    isPanning,
    applyZoomPreservingScroll,
    handleContainerPointerDown,
    handleContainerPointerMove,
    handleContainerPointerUp,
  };
}
