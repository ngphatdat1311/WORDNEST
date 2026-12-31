'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Rocket,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { formatBytesMb } from '@/lib/format';
import { parseReleaseNotes, toUserFriendlyReleaseNotes } from '@/lib/release-notes';
import { useDialogA11y } from '@/lib/use-focus-trap';
import {
  useAppUpdater,
  type UpdaterProgress,
  type UpdaterState,
} from './shell/useAppUpdater';

export { useAppUpdater, type UpdaterProgress, type UpdaterState };

function formatReleaseDateVi(iso?: string): string {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function UpdateNoticeModal({
  open,
  state,
  mandatory = false,
  onClose,
  onPrimaryAction,
}: {
  open: boolean;
  state: UpdaterState;
  mandatory?: boolean;
  onClose: () => void;
  onPrimaryAction: () => void;
}) {
  const sections = useMemo(
    () => parseReleaseNotes(toUserFriendlyReleaseNotes(state.releaseNotes || '', state.latestVersion)),
    [state.releaseNotes, state.latestVersion]
  );

  const isDownloading = state.status === 'downloading';
  const isInstalling = state.status === 'installing';
  const isDownloaded = state.status === 'downloaded';
  const isBusy = isDownloading || isInstalling;
  const isLocked = Boolean(mandatory || isInstalling);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLocked) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, isLocked]);

  if (!open || typeof document === 'undefined') return null;

  const percent = Math.max(0, Math.min(100, Math.round(state.progress?.percent || 0)));
  const formattedDate = formatReleaseDateVi(state.releaseDate);
  const safeReleaseHref =
    state.releaseUrl && /^https:\/\//i.test(state.releaseUrl) ? state.releaseUrl : '';

  return createPortal(
    <div
      data-testid="update-notice-modal"
      className="fixed inset-0 m-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px]"
      onClick={() => {
        if (!isLocked) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wn-update-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: mandatory ? 'var(--accent)' : 'var(--border)',
          color: 'var(--text)',
        }}
      >
        {/* Top Hero Header */}
        <div
          className="px-6 pt-5 pb-4 border-b flex items-start justify-between gap-3"
          style={{
            backgroundColor: mandatory ? 'var(--amber-soft)' : 'var(--accent-soft)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
              style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
            >
              {mandatory ? <ShieldAlert className="w-5 h-5" /> : <Rocket className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  data-testid={mandatory ? 'update-mandatory-badge' : 'update-optional-badge'}
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: mandatory ? 'var(--accent)' : 'var(--green-soft)',
                    color: mandatory ? '#fff' : 'var(--green-text)',
                  }}
                >
                  {isInstalling
                    ? 'Đang cài đặt'
                    : isDownloaded
                      ? 'Đã tải xong'
                      : mandatory
                        ? 'Bắt buộc cập nhật'
                        : state.supportsInAppInstall
                          ? 'Cập nhật 1 chạm'
                          : 'Bản cập nhật mới'}
                </span>
                {formattedDate && (
                  <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    {formattedDate}
                  </span>
                )}
              </div>
              <h2
                id="wn-update-modal-title"
                className="font-serif-display text-lg sm:text-xl font-bold mt-1 leading-snug"
              >
                {mandatory
                  ? `Cập nhật lên WordNest v${state.latestVersion || 'mới'} để tiếp tục`
                  : `WordNest v${state.latestVersion || 'mới'} đã sẵn sàng!`}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                Phiên bản hiện tại: <strong className="font-semibold">v{state.currentVersion || '—'}</strong> →{' '}
                <strong className="font-semibold" style={{ color: 'var(--green-text)' }}>
                  v{state.latestVersion || 'mới'}
                </strong>
              </p>
              {mandatory && (
                <p className="text-[11.5px] mt-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Bản mới có các bản vá bảo mật và đồng bộ dữ liệu quan trọng. Vui lòng cập nhật ngay để tiếp tục sử dụng ứng dụng an toàn.
                </p>
              )}
            </div>
          </div>
          {!mandatory && (
            <button
              type="button"
              disabled={isInstalling}
              onClick={() => {
                if (!isInstalling) onClose();
              }}
              aria-label="Đóng thông báo cập nhật"
              className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--border)', color: 'var(--text3)', backgroundColor: 'var(--card)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Release Notes List */}
        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--gold)' }} />
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text2)' }}>
              Tất cả những cập nhật trong bản mới này
            </h3>
          </div>

          {sections.length > 0 ? (
            <div className="space-y-3.5">
              {sections.map((sec, sIdx) => (
                <div key={sIdx} className="space-y-2">
                  {sec.heading && (
                    <h4 className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                      {sec.heading}
                    </h4>
                  )}
                  <ul className="space-y-2">
                    {sec.items.map((item, iIdx) => (
                      <li
                        key={iIdx}
                        className="rounded-2xl px-3.5 py-2.5 border text-xs sm:text-[13px] leading-relaxed"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        <div className="flex items-start gap-2">
                          <CheckCircle2
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: 'var(--green-text)' }}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p>
                              {item.title && (
                                <strong className="font-semibold" style={{ color: 'var(--text)' }}>
                                  {item.title}:{' '}
                                </strong>
                              )}
                              <span style={{ color: 'var(--text2)' }}>{item.text}</span>
                            </p>
                            {item.children && item.children.length > 0 && (
                              <ul className="space-y-1 pl-3 border-l-2 mt-1.5" style={{ borderColor: 'var(--border2)' }}>
                                {item.children.map((child, cIdx) => (
                                  <li key={cIdx} className="text-xs" style={{ color: 'var(--text3)' }}>
                                    {child}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div
              className="rounded-2xl px-4 py-3.5 border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              Phiên bản mới bao gồm các cải tiến hiệu năng, sửa lỗi và nâng cấp trải nghiệm học tiếng Anh toàn diện trên WordNest.
            </div>
          )}

          {/* Data Safety Banner */}
          <div
            className="rounded-2xl px-3.5 py-2.5 border flex items-start gap-2.5 text-xs"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
              color: 'var(--green-text)',
            }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Giữ nguyên 100% dữ liệu:</strong> Toàn bộ từ vựng, tiến độ nghe, chuỗi Streak, lịch FSRS v5 và két sao lưu <code>.wnbak</code> được tự động lưu an toàn trước khi cập nhật.
            </span>
          </div>

          {/* Live Download / Install Progress Box */}
          {(isDownloading || isInstalling) && (
            <div
              className="rounded-2xl px-4 py-3 border space-y-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between text-xs font-medium gap-2">
                <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    {isInstalling
                      ? state.installHint || 'Đang cài đặt bản cập nhật & khởi động lại...'
                      : `Đang tải WordNest v${state.latestVersion}...`}
                  </span>
                </span>
                {isDownloading && <span className="tabular-nums font-semibold shrink-0">{percent}%</span>}
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg3)' }}
              >
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    isInstalling ? 'animate-pulse' : ''
                  }`}
                  style={{
                    width: `${isInstalling ? 100 : percent}%`,
                    backgroundColor: 'var(--green)',
                  }}
                />
              </div>
              {isDownloading && state.progress && state.progress.totalBytes > 0 && (
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                  <span>
                    {formatBytesMb(state.progress.transferredBytes)} /{' '}
                    {formatBytesMb(state.progress.totalBytes)}
                  </span>
                  {state.progress.bytesPerSecond > 0 && (
                    <span>{formatBytesMb(state.progress.bytesPerSecond)}/s</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Error banner if self-update encountered a recoverable issue */}
          {state.status === 'error' && state.error && (
            <div
              className="rounded-2xl px-3.5 py-2.5 border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--red-soft)',
                borderColor: 'var(--red)',
                color: 'var(--red-text)',
              }}
            >
              {state.error}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="px-6 py-4 border-t flex flex-wrap items-center justify-between gap-2.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="flex items-center gap-2">
            {!mandatory && (
              <button
                type="button"
                disabled={isInstalling}
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                  backgroundColor: 'var(--card)',
                }}
              >
                {isDownloading ? 'Thu gọn chạy ngầm' : isDownloaded ? 'Cài khi đóng app' : 'Để sau'}
              </button>
            )}
            {safeReleaseHref && !isBusy && (
              <a
                href={safeReleaseHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--text3)' }}
              >
                {mandatory ? 'Tải bộ cài thủ công' : 'Chi tiết'} <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <button
            type="button"
            data-testid="update-primary-action-btn"
            disabled={isBusy}
            onClick={onPrimaryAction}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--green)', color: '#fff' }}
          >
            {isInstalling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang cài đặt...
              </>
            ) : isDownloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang tải ({percent}%)...
              </>
            ) : isDownloaded ? (
              <>
                <RotateCcw className="w-4 h-4" />
                Cài đặt & Khởi động lại ngay
              </>
            ) : state.status === 'error' ? (
              <>
                <RotateCcw className="w-4 h-4" />
                Thử tải & cài lại
              </>
            ) : state.supportsInAppInstall ? (
              <>
                <Download className="w-4 h-4" />
                Cài đặt ngay
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Tải & Cài bản mới ngay
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
