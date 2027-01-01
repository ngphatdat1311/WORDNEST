'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Download, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface ChatImageLightboxProps {
  open?: boolean;
  src: string;
  title?: string;
  caption?: string;
  downloadName?: string;
  onClose: () => void;
}

const subscribeNoop = () => () => {};
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.5;
const ZOOM_STEP = 0.35;

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
}

function sanitizeImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('blob:')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function inferImageExtension(src: string): string {
  const dataMatch = src.match(/^data:image\/(jpeg|jpg|png|webp|gif);/i);
  if (dataMatch) {
    const ext = dataMatch[1].toLowerCase();
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  const urlPath = src.split('?')[0] || '';
  const extMatch = urlPath.match(/\.(jpe?g|png|webp|gif)$/i);
  if (extMatch) {
    const ext = extMatch[1].toLowerCase();
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'jpg';
}

function buildDownloadFilename(
  rawName: string | undefined,
  fallbackTitle: string | undefined,
  src: string
): string {
  const ext = inferImageExtension(src);
  const candidate = (rawName || fallbackTitle || 'wordnest-chat-image')
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  if (!candidate) return `wordnest-chat-image.${ext}`;
  if (/\.(jpe?g|png|webp|gif)$/i.test(candidate)) return candidate;
  return `${candidate}.${ext}`;
}

function clampZoom(val: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(val * 100) / 100));
}

export function ChatImageLightbox({
  open = true,
  src,
  title,
  caption,
  downloadName,
  onClose,
}: ChatImageLightboxProps) {
  const isClient = useIsClient();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const safeSrc = sanitizeImageSrc(src);

  const resetView = () => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = clampZoom(nextZoom);
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  useEffect(() => {
    if (!open || !safeSrc || !isClient) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const prevFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => clampZoom(z + ZOOM_STEP));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => {
          const next = clampZoom(z - ZOOM_STEP);
          if (next <= 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setRotation(0);
        setPan({ x: 0, y: 0 });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus();
      }
    };
  }, [open, safeSrc, isClient]);

  if (!isClient || !open || !safeSrc || typeof document === 'undefined') {
    return null;
  }

  const headerTitle = (title || '').trim() || 'Xem hình ảnh';
  const headerCaption =
    caption && caption.trim() && caption.trim() !== headerTitle ? caption.trim() : '';
  const safeDownloadName = buildDownloadFilename(downloadName, title, safeSrc);
  const zoomPct = Math.round(zoom * 100);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      data-testid="chat-image-lightbox"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-between p-4 gap-3"
      style={{ backgroundColor: 'rgba(12, 10, 8, 0.90)' }}
      onClick={onClose}
      onWheel={(e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        applyZoom(zoom + delta);
      }}
    >
      {/* Top Bar */}
      <div
        className="w-full max-w-[94vw] shrink-0 flex items-center justify-between gap-3 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--inverse-text)' }}>{headerTitle}</p>
          {headerCaption && (
            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--inverse-muted)' }}>{headerCaption}</p>
          )}
        </div>

        {/* Zoom & Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="inline-flex items-center rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--inverse-surface)',
              borderColor: 'var(--inverse-border)',
            }}
          >
            <button
              type="button"
              data-testid="chat-lightbox-zoom-out"
              onClick={() => applyZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              title="Thu nhỏ (-)"
              aria-label="Thu nhỏ"
              className="w-8 h-8 rounded-lg hover:opacity-80 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-opacity"
              style={{ color: 'var(--inverse-text)' }}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="chat-lightbox-zoom-reset"
              onClick={resetView}
              title="Đặt lại 100% (phím 0)"
              className="px-2 h-8 rounded-lg hover:opacity-80 text-xs font-semibold tabular-nums cursor-pointer min-w-[50px] transition-opacity"
              style={{ color: 'var(--inverse-text)' }}
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              data-testid="chat-lightbox-zoom-in"
              onClick={() => applyZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              title="Phóng to (+)"
              aria-label="Phóng to"
              className="w-8 h-8 rounded-lg hover:opacity-80 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-opacity"
              style={{ color: 'var(--inverse-text)' }}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              title="Xoay ảnh 90°"
              aria-label="Xoay ảnh 90 độ"
              className="w-8 h-8 rounded-lg hover:opacity-80 inline-flex items-center justify-center cursor-pointer transition-opacity"
              style={{ color: 'var(--inverse-text)' }}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <a
            href={safeSrc}
            download={safeDownloadName}
            aria-label="Tải ảnh về"
            title="Tải ảnh về"
            data-testid="chat-image-lightbox-download"
            className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              backgroundColor: 'var(--inverse-surface)',
              borderColor: 'var(--inverse-border)',
              color: 'var(--inverse-text)',
            }}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Tải ảnh về</span>
          </a>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng xem ảnh"
            title="Đóng (Esc)"
            data-testid="chat-image-lightbox-close"
            className="w-9 h-9 rounded-xl border inline-flex items-center justify-center hover:opacity-85 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-white/80"
            style={{
              backgroundColor: 'var(--inverse-surface)',
              borderColor: 'var(--inverse-border)',
              color: 'var(--inverse-text)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Interactive Zoomable & Pannable Canvas */}
      <div
        className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
        onPointerMove={(e) => {
          if (!dragging || !dragStartRef.current) return;
          const dx = e.clientX - dragStartRef.current.x;
          const dy = e.clientY - dragStartRef.current.y;
          setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
        }}
        onPointerUp={() => {
          setDragging(false);
          dragStartRef.current = null;
        }}
        onPointerCancel={() => {
          setDragging(false);
          dragStartRef.current = null;
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeSrc}
          alt={headerCaption || headerTitle}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (zoom > 1.1) {
              resetView();
            } else {
              applyZoom(2);
            }
          }}
          onPointerDown={(e) => {
            if (zoom <= 1) return;
            e.stopPropagation();
            setDragging(true);
            dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
          }}
          className={`max-h-[80dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl select-none ${
            dragging ? 'transition-none cursor-grabbing' : 'transition-transform duration-150'
          } ${zoom > 1 && !dragging ? 'cursor-grab' : zoom <= 1 ? 'cursor-zoom-in' : ''}`}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
          }}
        />
      </div>

      <p className="text-[11px] text-white/60 shrink-0 select-none" onClick={(e) => e.stopPropagation()}>
        Cuộn chuột hoặc bấm đúp vào ảnh để phóng to · Kéo ảnh khi đang zoom · Esc để đóng
      </p>
    </div>,
    document.body
  );
}
