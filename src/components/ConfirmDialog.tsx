'use client';

import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, Loader2, ShieldAlert, X } from 'lucide-react';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: React.ReactNode;
  variant?: ConfirmDialogVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  testId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_STYLES: Record<
  ConfirmDialogVariant,
  {
    iconBg: string;
    iconColor: string;
    confirmBg: string;
    borderAccent: string;
  }
> = {
  danger: {
    iconBg: 'rgba(220, 38, 38, 0.12)',
    iconColor: 'var(--red)',
    confirmBg: 'var(--red)',
    borderAccent: 'rgba(220, 38, 38, 0.3)',
  },
  warning: {
    iconBg: 'var(--amber-soft, rgba(217, 119, 6, 0.14))',
    iconColor: 'var(--amber-text, #B45309)',
    confirmBg: '#B45309',
    borderAccent: 'rgba(217, 119, 6, 0.32)',
  },
  primary: {
    iconBg: 'var(--accent-soft)',
    iconColor: 'var(--accent-text)',
    confirmBg: 'var(--accent)',
    borderAccent: 'var(--border2)',
  },
};

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  variant = 'primary',
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  loading = false,
  testId = 'confirm-dialog',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);
  useModalEscape(open && !loading, onCancel);

  if (!open || typeof document === 'undefined') return null;

  const palette = VARIANT_STYLES[variant];
  const Icon =
    variant === 'danger' ? ShieldAlert : variant === 'warning' ? AlertTriangle : HelpCircle;

  return createPortal(
    <div
      className="fixed inset-0 m-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation();
        if (!loading) onCancel();
      }}
      data-testid={`${testId}-backdrop`}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid={testId}
        className="w-full max-w-md rounded-3xl border p-5 sm:p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: palette.borderAccent,
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: palette.iconBg, color: palette.iconColor }}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h3 id={titleId} className="font-serif-display text-base sm:text-lg font-bold leading-snug">
                {title}
              </h3>
              <p
                id={descId}
                className="text-xs sm:text-[13px] leading-relaxed"
                style={{ color: 'var(--text2)' }}
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Đóng hộp thoại xác nhận"
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-45 shrink-0"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {details && (
          <div
            className="rounded-2xl border p-3.5 text-xs space-y-1.5"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            {details}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={loading}
            data-testid={`${testId}-cancel`}
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl border text-xs sm:text-[13px] font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--text)',
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            data-testid={`${testId}-confirm`}
            onClick={onConfirm}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-[13px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 disabled:opacity-55 shadow-xs"
            style={{ backgroundColor: palette.confirmBg }}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
