'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { parseReleaseNotes } from '@/lib/release-notes';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';

export interface UpdaterProgress {
  percent: number;
  transferredBytes: number;
  totalBytes: number;
  bytesPerSecond: number;
}

export interface UpdaterState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'installing'
    | 'downloaded'
    | 'up-to-date'
    | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  releaseDate?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  downloadUrl?: string;
  supportsInAppInstall: boolean;
  installStrategy?: 'electron-updater-silent' | 'linux-deb-pkexec' | 'darwin-zip-swap' | 'external';
  installHint?: string;
  progress?: UpdaterProgress;
  error?: string;
  manual?: boolean;
}

interface DesktopUpdaterBridge {
  getVersion?: () => Promise<string>;
  getState?: () => Promise<UpdaterState | null>;
  checkForUpdates?: () => Promise<UpdaterState | null>;
  downloadAndInstall?: () => Promise<{ ok: boolean; error?: string }>;
  installNow?: () => Promise<{ ok: boolean }>;
  openDownload?: () => Promise<{ ok: boolean; url?: string; error?: string }>;
  onStatus?: (cb: (state: UpdaterState) => void) => () => void;
}

function getDesktopUpdater(): DesktopUpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    wordnestDesktop?: { updater?: DesktopUpdaterBridge };
  };
  return w.wordnestDesktop?.updater || null;
}

function formatBytesMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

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

export function useAppUpdater(hydrated: boolean) {
  const showToast = useWordNestStore((s) => s.showToast);
  const [state, setState] = useState<UpdaterState>({
    status: 'idle',
    currentVersion: '',
    supportsInAppInstall: false,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const lastAutoShownVersionRef = useRef<string>('');

  const handleIncomingState = useCallback(
    (next: UpdaterState) => {
      setState(next);

      if (next.status === 'available' || next.status === 'downloaded') {
        const verKey = next.latestVersion || 'latest';
        if (next.manual || lastAutoShownVersionRef.current !== verKey) {
          lastAutoShownVersionRef.current = verKey;
          setModalOpen(true);
        }
      } else if (next.status === 'up-to-date' && next.manual) {
        showToast(
          `Bạn đang dùng WordNest v${next.currentVersion || 'mới nhất'} mới nhất!`,
          'success'
        );
      } else if (next.status === 'error' && next.manual) {
        showToast(
          next.error || 'Không thể kiểm tra cập nhật lúc này. Vui lòng thử lại sau.',
          'error'
        );
      }
    },
    [showToast]
  );

  const stateMetaRef = useRef({ currentVersion: '', supportsInAppInstall: false });
  const mountedRef = useRef(true);
  const webCheckAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      webCheckAbortRef.current?.abort();
    };
  }, []);

  const checkViaWebApi = useCallback(
    async (manual: boolean) => {
      webCheckAbortRef.current?.abort();
      const controller = new AbortController();
      webCheckAbortRef.current = controller;
      setState((prev) => ({ ...prev, status: 'checking', manual, error: undefined }));
      try {
        const res = await fetch(`/api/updates${manual ? '?force=1' : ''}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
        });
        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok) {
          handleIncomingState({
            status: 'error',
            currentVersion: stateMetaRef.current.currentVersion,
            supportsInAppInstall: false,
            error: 'Không thể kết nối GitHub Releases lúc này.',
            manual,
          });
          return;
        }
        const data = (await res.json()) as {
          currentVersion: string;
          latestVersion: string;
          hasUpdate: boolean;
          releaseName?: string;
          releaseDate?: string;
          releaseNotes?: string;
          releaseUrl?: string;
        };
        if (!mountedRef.current || controller.signal.aborted) return;
        stateMetaRef.current = { currentVersion: data.currentVersion, supportsInAppInstall: false };
        if (data.hasUpdate) {
          handleIncomingState({
            status: 'available',
            currentVersion: data.currentVersion,
            latestVersion: data.latestVersion,
            releaseName: data.releaseName,
            releaseDate: data.releaseDate,
            releaseNotes: data.releaseNotes,
            releaseUrl: data.releaseUrl,
            downloadUrl: data.releaseUrl,
            supportsInAppInstall: false,
            manual,
          });
        } else {
          handleIncomingState({
            status: 'up-to-date',
            currentVersion: data.currentVersion,
            latestVersion: data.latestVersion,
            supportsInAppInstall: false,
            manual,
          });
        }
      } catch {
        if (!mountedRef.current || controller.signal.aborted) return;
        handleIncomingState({
          status: 'error',
          currentVersion: stateMetaRef.current.currentVersion,
          supportsInAppInstall: false,
          error: 'Không thể kết nối máy chủ kiểm tra cập nhật.',
          manual,
        });
      }
    },
    [handleIncomingState]
  );

  const checkForUpdates = useCallback(
    async (manual = true) => {
      const desktopUpdater = getDesktopUpdater();
      if (desktopUpdater?.checkForUpdates) {
        setState((prev) => ({ ...prev, status: 'checking', manual }));
        try {
          const res = await desktopUpdater.checkForUpdates();
          if (!mountedRef.current) return;
          if (res && res.status && res.status !== 'checking') {
            stateMetaRef.current = {
              currentVersion: res.currentVersion || stateMetaRef.current.currentVersion,
              supportsInAppInstall: Boolean(res.supportsInAppInstall),
            };
            handleIncomingState({ ...res, manual });
          }
        } catch {
          if (!mountedRef.current) return;
          handleIncomingState({
            status: 'error',
            currentVersion: stateMetaRef.current.currentVersion,
            supportsInAppInstall: stateMetaRef.current.supportsInAppInstall,
            error: 'Không thể kiểm tra cập nhật lúc này.',
            manual,
          });
        }
        return;
      }
      await checkViaWebApi(manual);
    },
    [checkViaWebApi, handleIncomingState]
  );

  const triggerPrimaryAction = useCallback(async () => {
    const desktopUpdater = getDesktopUpdater();

    if (state.status === 'downloaded' && desktopUpdater?.installNow) {
      await desktopUpdater.installNow();
      return;
    }

    if (state.supportsInAppInstall && desktopUpdater?.downloadAndInstall) {
      await desktopUpdater.downloadAndInstall();
      return;
    }

    if (desktopUpdater?.openDownload) {
      const res = await desktopUpdater.openDownload();
      if (res?.ok) {
        showToast(
          'Đã sao lưu an toàn dữ liệu & mở link tải bản cài đặt mới!',
          'success'
        );
      } else {
        showToast(res?.error || 'Không mở được link tải bản cài đặt.', 'error');
      }
      return;
    }

    // Web/PWA fallback: validate HTTPS before opening external release URL
    const candidate = state.downloadUrl || state.releaseUrl || 'https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest';
    const safeUrl = /^https:\/\//i.test(candidate)
      ? candidate
      : 'https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest';
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  }, [state, showToast]);

  // Subscribe to Electron live updater events + hydrate current state + listen for manual trigger event
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const desktopUpdater = getDesktopUpdater();
    let unsub: (() => void) | undefined;
    let webTimer: ReturnType<typeof setTimeout> | null = null;

    if (desktopUpdater) {
      desktopUpdater.getState?.().then((initial) => {
        if (initial) {
          handleIncomingState(initial);
        }
      }).catch(() => {});
      unsub = desktopUpdater.onStatus?.((next) => {
        handleIncomingState(next);
      });
    } else {
      // Web/PWA: check silently 5s after launch so users also see upcoming releases & release notes
      webTimer = setTimeout(() => {
        void checkViaWebApi(false);
      }, 5000);
    }

    const onManualTrigger = () => {
      void checkForUpdates(true);
    };
    window.addEventListener('wordnest:check-updates', onManualTrigger);

    return () => {
      unsub?.();
      if (webTimer) clearTimeout(webTimer);
      window.removeEventListener('wordnest:check-updates', onManualTrigger);
    };
  }, [hydrated, handleIncomingState, checkViaWebApi, checkForUpdates]);

  const hasAvailableUpdate =
    state.status === 'available' ||
    state.status === 'downloading' ||
    state.status === 'installing' ||
    state.status === 'downloaded' ||
    (state.status === 'error' && Boolean(state.latestVersion));

  return {
    state,
    modalOpen,
    setModalOpen,
    hasAvailableUpdate,
    checkForUpdates,
    triggerPrimaryAction,
  };
}

export function UpdateNoticeModal({
  open,
  state,
  onClose,
  onPrimaryAction,
}: {
  open: boolean;
  state: UpdaterState;
  onClose: () => void;
  onPrimaryAction: () => void;
}) {
  const sections = useMemo(
    () => parseReleaseNotes(state.releaseNotes || ''),
    [state.releaseNotes]
  );

  const isDownloading = state.status === 'downloading';
  const isInstalling = state.status === 'installing';
  const isDownloaded = state.status === 'downloaded';
  const isBusy = isDownloading || isInstalling;
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isInstalling) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, isInstalling]);

  if (!open) return null;

  const percent = Math.max(0, Math.min(100, Math.round(state.progress?.percent || 0)));
  const formattedDate = formatReleaseDateVi(state.releaseDate);
  const safeReleaseHref =
    state.releaseUrl && /^https:\/\//i.test(state.releaseUrl) ? state.releaseUrl : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={() => {
        if (!isInstalling) onClose();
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
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
      >
        {/* Top Hero Header */}
        <div
          className="px-6 pt-5 pb-4 border-b flex items-start justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
              style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
            >
              <Rocket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                >
                  {isInstalling
                    ? 'Đang cài đặt'
                    : isDownloaded
                      ? 'Đã tải xong'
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
                WordNest v{state.latestVersion || 'mới'} đã sẵn sàng!
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                Phiên bản hiện tại: <strong className="font-semibold">v{state.currentVersion || '—'}</strong> →{' '}
                <strong className="font-semibold" style={{ color: 'var(--green-text)' }}>
                  v{state.latestVersion || 'mới'}
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isInstalling}
            onClick={() => {
              if (!isInstalling) onClose();
            }}
            aria-label="Đóng thông báo cập nhật"
            className="p-1.5 rounded-xl border cursor-pointer shrink-0 opacity-75 hover:opacity-100 disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ borderColor: 'var(--border)', color: 'var(--text3)', backgroundColor: 'var(--card)' }}
          >
            <X className="w-4 h-4" />
          </button>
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
            {safeReleaseHref && !isBusy && (
              <a
                href={safeReleaseHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--text3)' }}
              >
                Chi tiết <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <button
            type="button"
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
    </div>
  );
}
