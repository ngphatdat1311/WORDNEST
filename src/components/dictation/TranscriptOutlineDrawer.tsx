'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { formatTime } from '@/lib/dictation-engine';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import type { TranscriptSegment } from '@/types/wordnest';

const ROW_HEIGHT = 58;
const OVERSCAN = 8;
const VIRTUALIZE_THRESHOLD = 50;

export interface TranscriptOutlineDrawerProps {
  segments: TranscriptSegment[];
  activePart: number | 'all';
  partSize: number;
  segIndex: number;
  completedIds: Set<string>;
  progressPct: number;
  open: boolean;
  onClose: () => void;
  onSelectSegment: (originalIndex: number, seg: TranscriptSegment) => void;
}

export const TranscriptOutlineDrawer = React.memo(function TranscriptOutlineDrawer({
  segments,
  activePart,
  partSize,
  segIndex,
  completedIds,
  progressPct,
  open,
  onClose,
  onSelectSegment,
}: TranscriptOutlineDrawerProps) {
  const [drawerSearch, setDrawerSearch] = useState('');
  const deferredSearch = useDeferredValue(drawerSearch);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(480);

  useDialogA11y(open, drawerRef);
  useModalEscape(open, onClose);

  // Auto-close mobile drawer when viewport widens to desktop (>=1024px) so body scroll-lock never traps user
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = () => {
      if (mq.matches) onClose();
    };
    if (mq.matches) {
      onClose();
      return;
    }
    mq.addEventListener?.('change', handleChange);
    return () => mq.removeEventListener?.('change', handleChange);
  }, [open, onClose]);

  const visibleOutlineSegments = useMemo(() => {
    let segs = segments.map((seg, originalIndex) => ({ seg, originalIndex }));
    if (activePart !== 'all') {
      const startIdx = activePart * partSize;
      const endIdx = startIdx + partSize;
      segs = segs.slice(startIdx, endIdx);
    }
    const q = deferredSearch.trim().toLowerCase();
    if (q) {
      segs = segs.filter(
        ({ seg, originalIndex }) =>
          seg.text.toLowerCase().includes(q) ||
          String(originalIndex + 1).includes(q) ||
          formatTime(seg.start).includes(q)
      );
    }
    return segs;
  }, [segments, activePart, partSize, deferredSearch]);

  const shouldVirtualize = visibleOutlineSegments.length > VIRTUALIZE_THRESHOLD;

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateHeight = () => {
      const h = el.clientHeight;
      if (h > 0) setViewportHeight(h);
    };
    updateHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [open]);

  // Keep active sentence in view when navigating long lessons
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || deferredSearch.trim()) return;
    const pos = visibleOutlineSegments.findIndex((item) => item.originalIndex === segIndex);
    if (pos === -1) return;
    const itemTop = pos * ROW_HEIGHT;
    const itemBottom = itemTop + ROW_HEIGHT;
    const viewTop = el.scrollTop;
    const viewBottom = viewTop + (el.clientHeight || viewportHeight);
    if (itemTop < viewTop) {
      el.scrollTop = Math.max(0, itemTop - ROW_HEIGHT);
    } else if (itemBottom > viewBottom) {
      el.scrollTop = Math.max(0, itemBottom - (el.clientHeight || viewportHeight) + ROW_HEIGHT);
    }
  }, [segIndex, visibleOutlineSegments, deferredSearch, viewportHeight]);

  const { startIdx, slice, topOffset, totalHeight } = useMemo(() => {
    const total = visibleOutlineSegments.length;
    if (!shouldVirtualize) {
      return {
        startIdx: 0,
        slice: visibleOutlineSegments,
        topOffset: 0,
        totalHeight: total * ROW_HEIGHT,
      };
    }
    const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(total, start + visibleCount);
    return {
      startIdx: start,
      slice: visibleOutlineSegments.slice(start, end),
      topOffset: start * ROW_HEIGHT,
      totalHeight: total * ROW_HEIGHT,
    };
  }, [visibleOutlineSegments, shouldVirtualize, scrollTop, viewportHeight]);

  void startIdx;

  return (
    <div
      ref={drawerRef}
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
      aria-label={open ? 'Danh sách câu thoại trong bài' : undefined}
      className={`${
        open
          ? 'fixed inset-0 z-40 bg-black/45 p-4 flex items-end lg:bg-transparent lg:p-0 lg:block'
          : 'hidden lg:block'
      } lg:col-span-4 lg:sticky lg:top-16`}
      onClick={onClose}
    >
      <div
        className="w-full max-h-[75dvh] lg:max-h-[calc(100vh-140px)] bg-warm-card rounded-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h3 className="font-semibold text-sm">Danh sách câu ({segments.length})</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Hoàn thành {completedIds.size}/{segments.length} ({progressPct}%)
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng danh sách câu"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg"
            style={{ color: 'var(--text3)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick search inside sentences list */}
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-stone-400" />
            <input
              type="text"
              aria-label="Tìm câu trong bài"
              value={drawerSearch}
              onChange={(e) => {
                setDrawerSearch(e.target.value);
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTop = 0;
                  setScrollTop(0);
                }
              }}
              placeholder="Tìm câu trong bài..."
              className="w-full rounded-lg pl-8 pr-7 py-1.5 text-xs border outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {drawerSearch && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setDrawerSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="h-1 w-full" style={{ backgroundColor: 'var(--bg3)' }}>
          <div
            className="h-full transition-all"
            style={{ width: `${progressPct}%`, backgroundColor: 'var(--green)' }}
          />
        </div>

        <div
          ref={scrollContainerRef}
          onScroll={(e) => {
            if (shouldVirtualize) {
              setScrollTop(e.currentTarget.scrollTop);
            }
          }}
          className="overflow-y-auto p-2 flex-1"
        >
          {visibleOutlineSegments.length === 0 ? (
            <div className="p-6 text-center text-xs" style={{ color: 'var(--text3)' }}>
              Không tìm thấy câu nào khớp với từ khóa
            </div>
          ) : shouldVirtualize ? (
            <div style={{ height: totalHeight, position: 'relative' }}>
              <div
                className="space-y-1"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  transform: `translateY(${topOffset}px)`,
                }}
              >
                {slice.map(({ seg, originalIndex: i }) => {
                  const isCurrent = i === segIndex;
                  const isDone = completedIds.has(seg.id);
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => onSelectSegment(i, seg)}
                      className="w-full h-[54px] text-left px-3 py-2 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <span
                        className="w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: isDone
                            ? 'var(--green)'
                            : isCurrent
                              ? 'var(--accent)'
                              : 'var(--bg2)',
                          color: isDone || isCurrent ? '#fff' : 'var(--text3)',
                        }}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                          <span>Câu #{i + 1}</span>
                          <span className="font-mono">{formatTime(seg.start)}</span>
                        </div>
                        <p
                          className="text-xs mt-0.5 truncate"
                          style={{ color: isDone ? 'var(--text)' : 'var(--text3)' }}
                        >
                          {isDone ? seg.text : '•••••••••••• (chưa hoàn thành)'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {slice.map(({ seg, originalIndex: i }) => {
                const isCurrent = i === segIndex;
                const isDone = completedIds.has(seg.id);
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => onSelectSegment(i, seg)}
                    className="w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: isDone
                          ? 'var(--green)'
                          : isCurrent
                            ? 'var(--accent)'
                            : 'var(--bg2)',
                        color: isDone || isCurrent ? '#fff' : 'var(--text3)',
                      }}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                        <span>Câu #{i + 1}</span>
                        <span className="font-mono">{formatTime(seg.start)}</span>
                      </div>
                      <p
                        className="text-xs mt-0.5 truncate"
                        style={{ color: isDone ? 'var(--text)' : 'var(--text3)' }}
                      >
                        {isDone ? seg.text : '•••••••••••• (chưa hoàn thành)'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
