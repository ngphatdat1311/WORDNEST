'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  size?: ModalSize;
  zone?: string;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const SIZE_MAX_W: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  zone,
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
  headerRight,
  footer,
  ariaLabel,
  className = '',
  bodyClassName = '',
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeOnEscape, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-zone={zone}
      className="fixed inset-0 z-[var(--z-modal)] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'var(--backdrop)' }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || (typeof title === 'string' ? title : 'Hộp thoại')}
        className={`w-full ${SIZE_MAX_W[size]} max-h-[92dvh] sm:max-h-[88dvh] flex flex-col rounded-t-[var(--radius-modal)] sm:rounded-[var(--radius-modal)] border overflow-hidden wn-pop-in ${className}`}
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {(title || showCloseButton || headerRight) && (
          <div
            className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b shrink-0"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0 space-y-0.5">
              {title && (
                <h2 className="wn-heading-section text-base sm:text-lg truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng hộp thoại"
                  className="min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
        <div className={`flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 ${bodyClassName}`}>
          {children}
        </div>
        {footer && (
          <div
            className="px-4 sm:px-6 py-3.5 border-t shrink-0 pb-safe"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
