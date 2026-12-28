'use client';

import { useEffect, useRef } from 'react';
import { extractYoutubeId } from '@/lib/dictation-engine';
import { resolveTourIdForTab, type GuidedTourId } from '@/lib/guided-tour-types';
import {
  buildSpaUrl,
  parseSpaUrlState,
  syncBrowserUrl,
} from '@/lib/spa-url-state';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { DictationLesson, NavTab } from '@/types/wordnest';

const prefetchedTabs = new Set<NavTab>();

export function prefetchTabView(tab: NavTab): void {
  if (tab === 'home' || prefetchedTabs.has(tab)) return;
  prefetchedTabs.add(tab);
  switch (tab) {
    case 'exam':
      void import('../ExamView');
      break;
    case 'journey':
      void import('../journey/JourneyView');
      break;
    case 'dictation':
      void import('../DictationView');
      break;
    case 'flashcard':
    case 'quiz':
    case 'spelling':
    case 'game':
    case 'wordlist':
    case 'add':
      void import('../VocabHubView');
      break;
    case 'progress':
      void import('../ProgressView');
      break;
    case 'messages':
      void import('../ChatView');
      break;
  }
}

interface UseGlobalShortcutsParams {
  hydrated: boolean;
  theme: 'light' | 'dark';
  activeTab: NavTab;
  activeDictationLessonId: string | null;
  allowAdminTab: boolean;
  setPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenOnboardingEvent: (startAtTest: boolean) => void;
  onStartTourEvent: (tourId: GuidedTourId) => void;
  addCustomLesson: (lesson: DictationLesson) => boolean;
  openDictationLesson: (lessonId: string) => void;
  showToast: (message: string, tone?: 'default' | 'success' | 'error') => void;
}

export function useGlobalShortcuts({
  hydrated,
  theme,
  activeTab,
  activeDictationLessonId,
  allowAdminTab,
  setPaletteOpen,
  onOpenOnboardingEvent,
  onStartTourEvent,
  addCustomLesson,
  openDictationLesson,
  showToast,
}: UseGlobalShortcutsParams): void {
  const historyInitRef = useRef(false);
  const isPoppingHistoryRef = useRef(false);

  // Global Command Palette shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => {
          if (open) return false;
          // Do not stack CommandPalette over another open modal dialog
          if (document.querySelector('[role="dialog"]')) return false;
          return true;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hydrated, setPaletteOpen]);

  // Custom app events for onboarding & guided tours
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenOnboarding = (event: Event) => {
      const detail = (event as CustomEvent<{ startAtTest?: boolean }>).detail;
      onOpenOnboardingEvent(Boolean(detail?.startAtTest));
    };
    const onStartTour = (event: Event) => {
      const detail = (event as CustomEvent<{ tourId?: GuidedTourId }>).detail;
      const nextTour =
        detail?.tourId || resolveTourIdForTab(useWordNestStore.getState().activeTab);
      onStartTourEvent(nextTour);
    };
    window.addEventListener('wordnest:open-onboarding', onOpenOnboarding);
    window.addEventListener('wordnest:start-tour', onStartTour);
    return () => {
      window.removeEventListener('wordnest:open-onboarding', onOpenOnboarding);
      window.removeEventListener('wordnest:start-tour', onStartTour);
    };
  }, [onOpenOnboardingEvent, onStartTourEvent]);

  // Sync activeTab & activeDictationLessonId with Browser History API (preserving sub-route params & blocking ?tab=admin in Learner mode, T3-04)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    if (!historyInitRef.current) {
      historyInitRef.current = true;
      const params = new URLSearchParams(window.location.search);
      if (!params.get('yt')) {
        const hasExplicitTab = params.has('tab');
        if (hasExplicitTab) {
          const parsed = parseSpaUrlState(params, { allowAdmin: allowAdminTab });
          const targetTab = parsed.tab;
          const targetLesson = parsed.lessonId;
          if (targetTab !== activeTab || targetLesson !== activeDictationLessonId) {
            isPoppingHistoryRef.current = true;
            useWordNestStore.setState({
              activeTab: targetTab,
              activeDictationLessonId: targetLesson,
            });
          }
          syncBrowserUrl(
            { tab: targetTab, lessonId: targetLesson, allowAdmin: allowAdminTab },
            { replace: true, state: { tab: targetTab, lessonId: targetLesson } }
          );
          return;
        }
        const safeTab: NavTab = activeTab === 'admin' && !allowAdminTab ? 'home' : activeTab;
        const safeLesson = safeTab === 'dictation' ? activeDictationLessonId : null;
        if (safeTab !== activeTab || safeLesson !== activeDictationLessonId) {
          isPoppingHistoryRef.current = true;
          useWordNestStore.setState({
            activeTab: safeTab,
            activeDictationLessonId: safeLesson,
          });
        }
        syncBrowserUrl(
          { tab: safeTab, lessonId: safeLesson, allowAdmin: allowAdminTab },
          { replace: true, state: { tab: safeTab, lessonId: safeLesson } }
        );
      }
      return;
    }

    // Block /?tab=admin blank screen whenever Learner mode is active
    if (activeTab === 'admin' && !allowAdminTab) {
      isPoppingHistoryRef.current = true;
      useWordNestStore.setState({ activeTab: 'home', activeDictationLessonId: null });
      syncBrowserUrl(
        { tab: 'home', lessonId: null, allowAdmin: false },
        { replace: true, state: { tab: 'home', lessonId: null } }
      );
      return;
    }

    if (isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = false;
      return;
    }

    const nextLesson = activeTab === 'dictation' ? activeDictationLessonId : null;
    const nextUrl = buildSpaUrl(window.location.pathname, window.location.search, {
      tab: activeTab,
      lessonId: nextLesson,
      allowAdmin: allowAdminTab,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const currentState = window.history.state as { tab?: NavTab; lessonId?: string | null } | null;
    if (
      nextUrl === currentUrl &&
      currentState?.tab === activeTab &&
      (currentState?.lessonId ?? null) === (nextLesson ?? null)
    ) {
      return;
    }
    syncBrowserUrl(
      { tab: activeTab, lessonId: nextLesson, allowAdmin: allowAdminTab },
      {
        replace: nextUrl === currentUrl,
        state: { tab: activeTab, lessonId: nextLesson },
      }
    );
  }, [hydrated, activeTab, activeDictationLessonId, allowAdminTab]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseSpaUrlState(window.location.search, { allowAdmin: allowAdminTab });
      if (parsed.wasAdminBlocked) {
        syncBrowserUrl(
          { tab: 'home', lessonId: null, allowAdmin: false },
          { replace: true, state: { tab: 'home', lessonId: null } }
        );
      }
      const cur = useWordNestStore.getState();
      if (cur.activeTab !== parsed.tab || cur.activeDictationLessonId !== parsed.lessonId) {
        isPoppingHistoryRef.current = true;
        useWordNestStore.setState({
          activeTab: parsed.tab,
          activeDictationLessonId: parsed.lessonId,
        });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [hydrated, allowAdminTab]);

  // Apply theme attribute
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme, hydrated]);

  // Reset scroll position and clear stale nav button focus when switching tabs
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.closest('aside, header, nav')) {
      activeEl.blur();
    }
  }, [activeTab, activeDictationLessonId, hydrated]);

  // Register PWA Offline Service Worker (Production Web/PWA only — never in local dev or Electron Desktop, M-5!)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const isDesktop = Boolean(window.wordnestDesktop);
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '[::1]';
    if ('serviceWorker' in navigator && !isDesktop) {
      if (process.env.NODE_ENV !== 'production' || isLocalHost) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ('caches' in window) {
          void window.caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
            .catch(() => {});
        }
      } else {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    }
    const onQuotaError = () => {
      showToast(
        'Bộ nhớ trình duyệt gần đầy (5MB)! Hãy xuất file sao lưu JSON hoặc xóa bớt bài nghe tự thêm.',
        'error'
      );
    };
    window.addEventListener('wordnest:storage-quota-error', onQuotaError);
    return () => window.removeEventListener('wordnest:storage-quota-error', onQuotaError);
  }, [hydrated, showToast]);

  // Deep-link support for Zalo quick-share: https://wordnest.app/?yt=VIDEO_ID
  // (Idle-time background prefetch removed in T9-02; tabs prefetch on user hover/focus only.)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ytParam = params.get('yt');
    if (!ytParam) return;
    const vid = extractYoutubeId(ytParam);
    if (!vid) return;

    const cleanUrl = window.location.pathname;
    window.history.replaceState(
      { tab: activeTab, lessonId: activeDictationLessonId },
      '',
      cleanUrl
    );

    const controller = new AbortController();

    void (async () => {
      const [{ CURATED_LESSONS_META }, { getLessonSegmentCount }] = await Promise.all([
        import('@/lib/curated-lessons-meta'),
        import('@/lib/lesson-loader'),
      ]);
      if (controller.signal.aborted) return;

      const existing = [...useWordNestStore.getState().customLessons, ...CURATED_LESSONS_META].find(
        (l) => l.youtubeId === vid
      );
      if (existing && (!existing.isCustom || getLessonSegmentCount(existing) > 0)) {
        openDictationLesson(existing.id);
        return;
      }

      showToast('Đang tải video YouTube được chia sẻ...', 'default');
      try {
        const r = await fetch(`/api/youtube/transcript?url=${encodeURIComponent(vid)}`, {
          signal: controller.signal,
        });
        const data = await r.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!r.ok || !data || data.error) {
          showToast(data?.error || 'Không tải được video chia sẻ', 'error');
          return;
        }
        const lesson: DictationLesson = {
          id: `yt_${vid}`,
          youtubeId: vid,
          sourceType: 'youtube',
          title: data.title || `YouTube (${vid})`,
          channel: data.channel || 'YouTube',
          category: 'custom',
          level: 'medium',
          durationSec: data.durationSec || 120,
          thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          segments: Array.isArray(data.segments) ? data.segments : [],
          isCustom: true,
          addedAt: new Date().toISOString(),
        };
        addCustomLesson(lesson);
        openDictationLesson(lesson.id);
        showToast(`Đã mở video chia sẻ (${lesson.segments.length} câu)!`, 'success');
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        showToast('Lỗi tải video chia sẻ', 'error');
      }
    })();

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);
}
