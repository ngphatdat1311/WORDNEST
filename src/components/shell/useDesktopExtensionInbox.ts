'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface CapturedWordItem {
  word: string;
  pageUrl?: string;
  ts?: number;
}

const STORAGE_KEY = 'wn_extension_inbox_v1';

interface UseDesktopExtensionInboxParams {
  hydrated: boolean;
  showToast: (message: string, tone?: 'default' | 'success' | 'error') => void;
}

export function useDesktopExtensionInbox({
  hydrated,
  showToast,
}: UseDesktopExtensionInboxParams) {
  const [extensionInbox, setExtensionInbox] = useState<CapturedWordItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const extensionInboxRef = useRef<CapturedWordItem[]>(extensionInbox);

  useEffect(() => {
    extensionInboxRef.current = extensionInbox;
    try {
      if (extensionInbox.length > 0) {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(extensionInbox.slice(0, 100)));
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [extensionInbox]);

  // Chrome Extension Bridge (supports BOTH Electron IPC 127.0.0.1:51789 & Web postMessage)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    const pushToInbox = (incoming: CapturedWordItem[]) => {
      if (!incoming.length) return;
      const existing = extensionInboxRef.current;
      const merged = [...existing];
      const newlyAdded: CapturedWordItem[] = [];
      for (const item of incoming) {
        const clean = String(item?.word || '').trim();
        if (!clean) continue;
        if (!merged.some((x) => x.word.toLowerCase() === clean.toLowerCase())) {
          const entry: CapturedWordItem = {
            word: clean,
            pageUrl: item.pageUrl,
            ts: item.ts || Date.now(),
          };
          merged.push(entry);
          newlyAdded.push(entry);
        }
      }
      if (newlyAdded.length > 0) {
        extensionInboxRef.current = merged;
        setExtensionInbox(merged);
        showToast(
          newlyAdded.length === 1
            ? `Tiện ích Chrome vừa gửi từ "${newlyAdded[0].word}" vào hộp thư!`
            : `Tiện ích Chrome vừa gửi ${newlyAdded.length} từ mới vào hộp thư!`,
          'default'
        );
      }
    };

    // 1. Web bridge (extension/content-bridge.js)
    const onWindowMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as {
        source?: string;
        type?: string;
        words?: CapturedWordItem[];
      } | null;
      if (
        data?.source === 'wordnest-extension' &&
        data.type === 'PENDING_WORDS' &&
        Array.isArray(data.words)
      ) {
        pushToInbox(data.words);
      }
    };
    window.addEventListener('message', onWindowMessage);
    window.postMessage(
      { source: 'wordnest-page', type: 'REQUEST_PENDING_WORDS' },
      window.location.origin
    );

    // 2. Electron Desktop IPC bridge
    const desktopExt = window.wordnestDesktop?.extension;
    let unsubDesktop: (() => void) | undefined;
    if (desktopExt) {
      desktopExt
        .drainPending?.()
        .then((items) => {
          if (Array.isArray(items) && items.length) pushToInbox(items);
        })
        .catch(() => {});
      unsubDesktop = desktopExt.onCapture?.((item) => {
        pushToInbox([item]);
      });
    }

    return () => {
      window.removeEventListener('message', onWindowMessage);
      unsubDesktop?.();
    };
  }, [hydrated, showToast]);

  const consumeExtensionWord = useCallback((word: string) => {
    const next = extensionInboxRef.current.filter(
      (x) => x.word.toLowerCase() !== word.toLowerCase()
    );
    extensionInboxRef.current = next;
    setExtensionInbox(next);
    if (typeof window !== 'undefined') {
      window.postMessage(
        { source: 'wordnest-page', type: 'CONSUME_WORD', word },
        window.location.origin
      );
    }
  }, []);

  const clearExtensionInbox = useCallback(() => {
    const items = [...extensionInboxRef.current];
    items.forEach((item) => consumeExtensionWord(item.word));
  }, [consumeExtensionWord]);

  return {
    extensionInbox,
    consumeExtensionWord,
    clearExtensionInbox,
  };
}
