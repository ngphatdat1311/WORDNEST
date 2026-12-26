'use client';

import React from 'react';
import { CheckCircle2, CloudOff, Loader2, RefreshCw, WifiOff, X } from 'lucide-react';
import {
  formatSyncClock,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
} from '@/lib/offline-sync-queue';

interface OfflineStatusBannerProps {
  isOnline: boolean;
  syncState: OfflineSyncVisualState;
  meta: OfflineSyncMeta;
  onSyncNow: () => void;
  onDismissNotice: () => void;
}

export function OfflineStatusBanner({
  isOnline,
  syncState,
  meta,
  onSyncNow,
  onDismissNotice,
}: OfflineStatusBannerProps) {
  const shouldShow =
    !isOnline ||
    syncState === 'offline_queued' ||
    syncState === 'syncing' ||
    syncState === 'synced_recently' ||
    syncState === 'error';

  if (!shouldShow) return null;

  const isOfflineView = !isOnline || syncState === 'offline_queued';
  const isSyncingView = isOnline && syncState === 'syncing';
  const isSuccessView = isOnline && syncState === 'synced_recently';
  const isErrorView = isOnline && syncState === 'error';

  const toneStyles = isOfflineView || isErrorView
    ? {
        bg: 'var(--gold-soft, color-mix(in srgb, var(--gold) 12%, var(--card)))',
        border: 'color-mix(in srgb, var(--gold) 40%, var(--border))',
        iconColor: 'var(--gold)',
        textColor: 'var(--text)',
      }
    : isSuccessView
      ? {
          bg: 'var(--green-soft)',
          border: 'var(--green-border)',
          iconColor: 'var(--green-text)',
          textColor: 'var(--green-text)',
        }
      : {
          bg: 'var(--accent-soft)',
          border: 'var(--border2)',
          iconColor: 'var(--accent-text)',
          textColor: 'var(--text)',
        };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-status-banner"
      data-sync-state={!isOnline ? 'offline' : syncState}
      className="mb-4 rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 transition-all"
      style={{
        backgroundColor: toneStyles.bg,
        borderColor: toneStyles.border,
        color: toneStyles.textColor,
      }}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <div className="shrink-0 mt-0.5 sm:mt-0" style={{ color: toneStyles.iconColor }}>
          {isOfflineView ? (
            <WifiOff className="w-4 h-4" />
          ) : isSyncingView ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isSuccessView ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <CloudOff className="w-4 h-4" />
          )}
        </div>
        <div className="min-w-0 text-xs sm:text-[13px] leading-snug">
          {isOfflineView && (
            <>
              <span className="font-semibold">Đang học ngoại tuyến (mất kết nối mạng).</span>{' '}
              <span style={{ color: 'var(--text2)' }}>
                Bạn vẫn ôn thẻ từ &amp; làm tiếp bài đang mở bình thường. Tiến độ đang được lưu an toàn trên máy
                {meta.pendingMutations > 0
                  ? ` (${meta.pendingMutations} thay đổi sẽ tự đồng bộ khi có mạng lại).`
                  : ' và sẽ tự đồng bộ khi có mạng lại.'}
              </span>
            </>
          )}
          {isSyncingView && (
            <>
              <span className="font-semibold">Đã có mạng trở lại — Đang tự động đồng bộ tiến độ...</span>{' '}
              <span style={{ color: 'var(--text2)' }}>
                Hệ thống đang gộp an toàn dữ liệu học của bạn mà không ghi đè mất tiến độ.
              </span>
            </>
          )}
          {isSuccessView && (
            <>
              <span className="font-semibold">Đã kết nối lại &amp; đồng bộ tiến độ thành công</span>{' '}
              <span>(lúc {formatSyncClock(meta.lastSyncedAt)}). Mọi dữ liệu học của bạn đã được bảo toàn.</span>
            </>
          )}
          {isErrorView && (
            <>
              <span className="font-semibold">Chưa đồng bộ được lên đám mây.</span>{' '}
              <span style={{ color: 'var(--text2)' }}>
                {meta.lastError || 'Dữ liệu vẫn được giữ an toàn trên máy.'}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {(isErrorView || (isOnline && meta.pendingMutations > 0 && !isSyncingView)) && (
          <button
            type="button"
            data-testid="offline-sync-retry-btn"
            onClick={onSyncNow}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Đồng bộ ngay
          </button>
        )}
        {isSuccessView && (
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Đóng thông báo đồng bộ"
            className="p-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
