'use client';

import { useEffect, useRef } from 'react';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { extractYoutubeId } from '@/lib/dictation-engine';
import { resolveTourIdForTab, type GuidedTourId } from '@/lib/guided-tour';
import { getLessonSegmentCount } from '@/lib/lesson-loader';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { DictationLesson, NavTab } from '@/types/wordnest';

const VALID_TABS: NavTab[] = [
  'home',
  'dictation',
  'exam',
  'flashcard',
  'quiz',
  'spelling',
  'game',
  'wordlist',
  'add',
  'progress',
  'admin',
];

const prefetchedTabs = new Set<NavTab>();

export function prefetchTabView(tab: NavTab): void {
  if (tab === 'home' || prefetchedTabs.has(tab)) return;
  prefetchedTabs.add(tab);
  switch (tab) {
    case 'exam':
      void import('../ExamView');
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
  }
}

interface UseGlobalShortcutsParams {
  hydrated: boolean;
  theme: 'light' | 'dark';
  activeTab: NavTab;
  activeDictationLessonId: string | null;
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

  // Sync activeTab & activeDictationLessonId with Browser History API
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    const buildUrl = (tab: NavTab, lessonId: string | null) => {
      const qs = new URLSearchParams();
      if (tab !== 'home') qs.set('tab', tab);
      if (tab === 'dictation' && lessonId) qs.set('lesson', lessonId);
      const qStr = qs.toString();
      return qStr ? `${window.location.pathname}?${qStr}` : window.location.pathname;
    };

    if (!historyInitRef.current) {
      historyInitRef.current = true;
      const params = new URLSearchParams(window.location.search);
      if (!params.get('yt')) {
        const urlTab = params.get('tab') as NavTab | null;
        const urlLesson = params.get('lesson');
        if (urlTab && VALID_TABS.includes(urlTab)) {
          const targetLesson = urlTab === 'dictation' ? urlLesson : null;
          if (urlTab !== activeTab || targetLesson !== activeDictationLessonId) {
            isPoppingHistoryRef.current = true;
            useWordNestStore.setState({
              activeTab: urlTab,
              activeDictationLessonId: targetLesson,
            });
          }
          window.history.replaceState(
            { tab: urlTab, lessonId: targetLesson },
            '',
            buildUrl(urlTab, targetLesson)
          );
          return;
        }
        window.history.replaceState(
          { tab: activeTab, lessonId: activeDictationLessonId },
          '',
          buildUrl(activeTab, activeDictationLessonId)
        );
      }
      return;
    }

    if (isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = false;
      return;
    }

    const nextUrl = buildUrl(activeTab, activeDictationLessonId);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const currentState = window.history.state as { tab?: NavTab; lessonId?: string | null } | null;
    if (
      nextUrl === currentUrl &&
      currentState?.tab === activeTab &&
      (currentState?.lessonId ?? null) === (activeDictationLessonId ?? null)
    ) {
      return;
    }
    if (nextUrl === currentUrl) {
      window.history.replaceState(
        { tab: activeTab, lessonId: activeDictationLessonId },
        '',
        nextUrl
      );
      return;
    }
    window.history.pushState({ tab: activeTab, lessonId: activeDictationLessonId }, '', nextUrl);
  }, [hydrated, activeTab, activeDictationLessonId]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { tab?: NavTab; lessonId?: string | null } | null;
      let nextTab: NavTab;
      let nextLesson: string | null;
      if (state?.tab && VALID_TABS.includes(state.tab)) {
        nextTab = state.tab;
        nextLesson = state.tab === 'dictation' ? (state.lessonId ?? null) : null;
      } else {
        const params = new URLSearchParams(window.location.search);
        const rawTab = params.get('tab') as NavTab | null;
        nextTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'home';
        nextLesson = nextTab === 'dictation' ? params.get('lesson') : null;
      }
      const cur = useWordNestStore.getState();
      if (cur.activeTab !== nextTab || cur.activeDictationLessonId !== nextLesson) {
        isPoppingHistoryRef.current = true;
        useWordNestStore.setState({
          activeTab: nextTab,
          activeDictationLessonId: nextLesson,
        });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [hydrated]);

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

  // Register PWA Offline Service Worker (Web/PWA only — never inside Electron Desktop, M-5!)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const isDesktop = Boolean(window.wordnestDesktop);
    if ('serviceWorker' in navigator && !isDesktop) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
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

  // Idle-time background prefetch of the 3 most-used tabs
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const warmCoreTabs = () => {
      prefetchTabView('exam');
      prefetchTabView('dictation');
      prefetchTabView('flashcard');
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warmCoreTabs, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warmCoreTabs, 1200);
    return () => clearTimeout(t);
  }, [hydrated]);

  // Deep-link support for Zalo quick-share: https://wordnest.app/?yt=VIDEO_ID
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

    const existing = [...useWordNestStore.getState().customLessons, ...CURATED_LESSONS_META].find(
      (l) => l.youtubeId === vid
    );
    if (existing && (!existing.isCustom || getLessonSegmentCount(existing) > 0)) {
      openDictationLesson(existing.id);
      return;
    }

    const controller = new AbortController();
    showToast('Đang tải video YouTube được chia sẻ...', 'default');
    fetch(`/api/youtube/transcript?url=${encodeURIComponent(vid)}`, {
      signal: controller.signal,
    })
      .then(async (r) => {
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
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        showToast('Lỗi tải video chia sẻ', 'error');
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);
}
