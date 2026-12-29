'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  compact = false,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border text-center flex flex-col items-center justify-center ${
        compact ? 'px-4 py-6 gap-2' : 'px-5 py-10 gap-3'
      } ${className}`}
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
      }}
    >
      {icon && (
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center"
          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
        >
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {title}
        </p>
        {description && (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center justify-center gap-2 flex-wrap pt-1">{actions}</div>}
    </div>
  );
}

export type StatusBannerTone = 'info' | 'success' | 'warning' | 'danger' | 'offline';

export interface StatusBannerProps {
  tone?: StatusBannerTone;
  title?: React.ReactNode;
  message: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  compact?: boolean;
  testId?: string;
  className?: string;
}

const BANNER_TONES: Record<
  StatusBannerTone,
  { bg: string; border: string; iconColor: string; textColor: string }
> = {
  info: {
    bg: 'var(--blue-soft)',
    border: 'var(--blue-border)',
    iconColor: 'var(--blue-text)',
    textColor: 'var(--text)',
  },
  success: {
    bg: 'var(--green-soft)',
    border: 'var(--green-border)',
    iconColor: 'var(--green-text)',
    textColor: 'var(--green-text)',
  },
  warning: {
    bg: 'var(--amber-soft)',
    border: 'var(--amber-border)',
    iconColor: 'var(--amber-text)',
    textColor: 'var(--text)',
  },
  danger: {
    bg: 'var(--red-soft)',
    border: 'var(--red-border)',
    iconColor: 'var(--red-text)',
    textColor: 'var(--red-text)',
  },
  offline: {
    bg: 'var(--amber-soft)',
    border: 'var(--amber-border)',
    iconColor: 'var(--amber-text)',
    textColor: 'var(--amber-text)',
  },
};

export function StatusBanner({
  tone = 'info',
  title,
  message,
  action,
  onDismiss,
  compact = false,
  testId,
  className = '',
}: StatusBannerProps) {
  const palette = BANNER_TONES[tone];
  const Icon =
    tone === 'offline'
      ? WifiOff
      : tone === 'success'
        ? CheckCircle2
        : tone === 'danger' || tone === 'warning'
          ? AlertCircle
          : Info;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live="polite"
      data-testid={testId}
      className={`border flex items-center justify-between gap-2.5 ${
        compact ? 'px-3 py-2 text-xs rounded-xl' : 'px-4 py-3 text-xs sm:text-[13px] rounded-2xl'
      } ${className}`}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.textColor,
      }}
    >
      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
        <Icon className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: palette.iconColor }} aria-hidden="true" />
        <div className="min-w-0 leading-snug">
          {title && <span className="font-semibold mr-1">{title}</span>}
          <span>{message}</span>
        </div>
      </div>
      {(action || onDismiss) && (
        <div className="flex items-center gap-2 shrink-0">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Đóng thông báo"
              className="p-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function InlineErrorState({
  message,
  onRetry,
  retryLabel = 'Thử lại',
  className = '',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <StatusBanner
      tone="danger"
      message={message}
      className={className}
      action={
        onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--red-border)',
              color: 'var(--red-text)',
            }}
          >
            {retryLabel}
          </button>
        ) : undefined
      }
    />
  );
}
