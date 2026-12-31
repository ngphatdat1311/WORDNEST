'use client';

import React from 'react';
import { RotateCcw, X } from 'lucide-react';

export interface ToastBannerData {
  message: string;
  tone?: 'default' | 'success' | 'error';
  undoAction?: () => void;
}

export interface ToastBannerProps {
  toast: ToastBannerData | null;
  onDismiss?: () => void;
  /** 'shell' = AppShell responsive placement (bottom-20/4 mobile, bottom-6 right-6 desktop); 'center' = centered bottom-6 */
  placement?: 'shell' | 'center';
  /** Only used when placement === 'shell' to avoid overlapping mobile bottom nav */
  hideMobileBottomNav?: boolean;
  testId?: string;
}

export function ToastBanner({
  toast,
  onDismiss,
  placement = 'center',
  hideMobileBottomNav = false,
  testId,
}: ToastBannerProps) {
  if (!toast) return null;

  const isShell = placement === 'shell';
  const tone = toast.tone ?? 'default';

  const containerClass = isShell
    ? `fixed ${
        hideMobileBottomNav ? 'bottom-4' : 'bottom-20'
      } lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:right-6 lg:translate-x-0 z-50 px-4 lg:px-0 w-max max-w-[92vw] lg:max-w-md pointer-events-none`
    : 'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 w-max max-w-[92vw]';

  const innerClass = isShell
    ? 'pointer-events-auto rounded-2xl px-4 py-2.5 shadow-xl border flex items-center gap-2.5 text-xs sm:text-sm font-medium'
    : 'rounded-2xl px-4 py-2.5 shadow-xl text-xs sm:text-sm font-medium';

  const bgColor =
    tone === 'success'
      ? 'var(--green)'
      : tone === 'error'
        ? 'var(--red)'
        : 'var(--text)';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={testId}
      className={containerClass}
    >
      <div
        className={innerClass}
        style={{
          backgroundColor: bgColor,
          ...(isShell ? { borderColor: 'transparent' } : {}),
          color: tone === 'default' ? 'var(--bg)' : '#fff',
        }}
      >
        {isShell ? (
          <>
            <span className="leading-snug">{toast.message}</span>
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  toast.undoAction?.();
                  onDismiss?.();
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
              >
                <RotateCcw className="w-3 h-3" />
                Hoàn tác
              </button>
            )}
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Đóng thông báo"
                title="Đóng"
                className="p-1 -mr-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer shrink-0 transition-opacity"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        ) : (
          toast.message
        )}
      </div>
    </div>
  );
}
