'use client';

import React from 'react';
import type { PublicMaintenanceStatus } from '@/lib/maintenance-mode';
import { useWordNestStore } from '@/store/useWordNestStore';
import { ToastBanner } from '../ui/ToastBanner';

export interface SystemBannerPayload {
  enabled?: boolean;
  level?: 'info' | 'warning' | 'critical';
  title?: string;
  message?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export const AppShellToast = React.memo(function AppShellToast({
  hideMobileBottomNav,
}: {
  hideMobileBottomNav: boolean;
}) {
  const toast = useWordNestStore((s) => s.toast);
  const clearToast = useWordNestStore((s) => s.clearToast);
  return (
    <ToastBanner
      toast={toast}
      onDismiss={clearToast}
      placement="shell"
      hideMobileBottomNav={hideMobileBottomNav}
    />
  );
});

export function AppShellSystemBanners({
  upcomingMaintRemainingSec,
  maintStatus,
  activeSysBanner,
  showSysBanner,
  onDismissSysBanner,
}: {
  upcomingMaintRemainingSec: number | null;
  maintStatus?: Partial<PublicMaintenanceStatus>;
  activeSysBanner?: SystemBannerPayload | null;
  showSysBanner: boolean;
  onDismissSysBanner: () => void;
}) {
  return (
    <>
      {upcomingMaintRemainingSec !== null && upcomingMaintRemainingSec > 0 && (
        <div
          role="status"
          data-testid="maintenance-upcoming-banner"
          className="mb-3 rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor:
              maintStatus?.mode === 'updating' ? 'var(--green-soft)' : 'var(--amber-soft)',
            borderColor:
              maintStatus?.mode === 'updating'
                ? 'rgba(22,163,74,0.28)'
                : 'rgba(217,119,6,0.35)',
            color: maintStatus?.mode === 'updating' ? 'var(--green-text)' : 'var(--amber-text)',
          }}
        >
          <div className="min-w-0 leading-relaxed">
            <strong>
              {maintStatus?.mode === 'updating'
                ? 'Sắp nâng cấp phiên bản mới:'
                : 'Sắp bảo trì hệ thống:'}
            </strong>{' '}
            WordNest sẽ tạm nghỉ sau{' '}
            <strong className="tabular-nums">
              {Math.floor(upcomingMaintRemainingSec / 60)} phút{' '}
              {String(upcomingMaintRemainingSec % 60).padStart(2, '0')} giây
            </strong>
            . Bài làm của bạn được tự động lưu an toàn.
          </div>
        </div>
      )}
      {showSysBanner && activeSysBanner && activeSysBanner.message && (
        <div
          role="status"
          data-testid="system-announcement-banner"
          className="mb-3 rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor:
              activeSysBanner.level === 'critical'
                ? 'var(--red-soft)'
                : activeSysBanner.level === 'warning'
                  ? 'var(--amber-soft)'
                  : 'var(--blue-soft)',
            borderColor:
              activeSysBanner.level === 'critical'
                ? 'rgba(220,38,38,0.35)'
                : activeSysBanner.level === 'warning'
                  ? 'rgba(217,119,6,0.35)'
                  : 'rgba(37,99,235,0.28)',
            color:
              activeSysBanner.level === 'critical'
                ? 'var(--red-text)'
                : activeSysBanner.level === 'warning'
                  ? 'var(--amber-text)'
                  : 'var(--blue-text)',
          }}
        >
          <div className="min-w-0 leading-relaxed">
            {activeSysBanner.title && <strong className="mr-1.5">{activeSysBanner.title}:</strong>}
            <span>{activeSysBanner.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeSysBanner.ctaLabel && activeSysBanner.ctaUrl && (
              <a
                href={activeSysBanner.ctaUrl}
                className="px-2.5 py-1 rounded-lg border font-semibold hover:opacity-85"
              >
                {activeSysBanner.ctaLabel}
              </a>
            )}
            <button
              type="button"
              onClick={onDismissSysBanner}
              className="px-1.5 py-0.5 rounded-lg font-bold opacity-75 hover:opacity-100 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
}
