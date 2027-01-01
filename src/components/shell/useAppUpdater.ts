'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import { GITHUB_RELEASES_LATEST_URL } from '@/lib/app-config';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  WordNestDesktopUpdaterBridge,
  WordNestUpdaterProgress,
  WordNestUpdaterState,
} from '@/types/window';

export type UpdaterProgress = WordNestUpdaterProgress;
export type UpdaterState = WordNestUpdaterState;

function getDesktopUpdater(): WordNestDesktopUpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  return window.wordnestDesktop?.updater || null;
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

      const isDesktop = Boolean(getDesktopUpdater());
      const isUpdateActive =
        next.status === 'available' ||
        next.status === 'downloading' ||
        next.status === 'installing' ||
        next.status === 'downloaded' ||
        (next.status === 'error' && Boolean(next.latestVersion));

      if (isDesktop && next.mandatory && isUpdateActive) {
        lastAutoShownVersionRef.current = next.latestVersion || 'latest';
        setModalOpen(true);
        return;
      }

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
          next.error || 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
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
      const reqTimeout = createTimeoutAbortSignal(9000);
      const reqCombined = combineAbortSignals([controller.signal, reqTimeout.signal]);
      try {
        const res = await fetch(`/api/updates${manual ? '?force=1' : ''}`, {
          signal: reqCombined.signal,
        });
        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok) {
          handleIncomingState({
            status: 'error',
            currentVersion: stateMetaRef.current.currentVersion,
            supportsInAppInstall: false,
            error: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
            manual,
          });
          return;
        }
        const data = (await res.json()) as {
          currentVersion: string;
          latestVersion: string;
          hasUpdate: boolean;
          mandatory?: boolean;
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
            mandatory: Boolean(data.mandatory),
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
            mandatory: false,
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
          error: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
          manual,
        });
      } finally {
        reqCombined.cleanup();
        reqTimeout.cleanup();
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
            error: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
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
    const candidate = state.downloadUrl || state.releaseUrl || GITHUB_RELEASES_LATEST_URL;
    const safeUrl = /^https:\/\//i.test(candidate)
      ? candidate
      : GITHUB_RELEASES_LATEST_URL;
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  }, [state, showToast]);

  // Subscribe to Electron live updater events + hydrate current state + listen for manual trigger event
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const desktopUpdater = getDesktopUpdater();
    let unsub: (() => void) | undefined;
    let webTimer: ReturnType<typeof setTimeout> | null = null;

    let webInterval: ReturnType<typeof setInterval> | null = null;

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
      // Web/PWA: check silently 5s after launch & periodically every 30 min
      webTimer = setTimeout(() => {
        void checkViaWebApi(false);
      }, 5000);
      webInterval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkViaWebApi(false);
        }
      }, 30 * 60 * 1000);
    }

    const onOnline = () => {
      void checkForUpdates(false);
    };
    const onManualTrigger = () => {
      void checkForUpdates(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('wordnest:check-updates', onManualTrigger);

    return () => {
      unsub?.();
      if (webTimer) clearTimeout(webTimer);
      if (webInterval) clearInterval(webInterval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('wordnest:check-updates', onManualTrigger);
    };
  }, [hydrated, handleIncomingState, checkViaWebApi, checkForUpdates]);

  const hasAvailableUpdate =
    state.status === 'available' ||
    state.status === 'downloading' ||
    state.status === 'installing' ||
    state.status === 'downloaded' ||
    (state.status === 'error' && Boolean(state.latestVersion));

  // Hard-lock mandatory updates on Electron Desktop apps so outdated local binaries cannot keep running
  const isDesktopRuntime = Boolean(getDesktopUpdater());
  const isMandatoryUpdate = Boolean(
    hasAvailableUpdate && isDesktopRuntime && state.mandatory !== false
  );

  const safeSetModalOpen = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && isMandatoryUpdate) return;
      setModalOpen(nextOpen);
    },
    [isMandatoryUpdate]
  );

  return {
    state,
    modalOpen: isMandatoryUpdate ? true : modalOpen,
    setModalOpen: safeSetModalOpen,
    hasAvailableUpdate,
    isMandatoryUpdate,
    checkForUpdates,
    triggerPrimaryAction,
  };
}
