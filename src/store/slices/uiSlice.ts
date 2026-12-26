import type { UiSlice, WordNestSliceCreator } from './types';

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const createUiSlice: WordNestSliceCreator<UiSlice> = (set, get) => ({
  activeTab: 'home',
  activeDictationLessonId: null,
  examStudioActive: false,
  theme: 'light',
  activePlanTier: 'free',
  toast: null,

  setActiveTab: (tab) =>
    set((s) => ({
      activeTab: tab,
      examStudioActive: tab === 'exam' ? s.examStudioActive : false,
    })),
  setExamStudioActive: (active) => set({ examStudioActive: active }),
  openDictationLesson: (lessonId) =>
    set({
      activeDictationLessonId: lessonId,
      activeTab: 'dictation',
      examStudioActive: false,
    }),

  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    set({ theme: next });
  },
  setTheme: (theme) => set({ theme }),

  setActivePlanTier: (tier) => {
    if (get().activePlanTier !== tier) {
      void import('@/lib/exam-static-explanations')
        .then((m) => m.clearStaticExamExplanationsCache())
        .catch(() => {});
    }
    set({ activePlanTier: tier });
  },

  showToast: (message, tone = 'default', undoAction) => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = Date.now();
    set({ toast: { id, message, tone, undoAction } });
    toastTimer = setTimeout(() => {
      set((s) => (s.toast?.id === id ? { toast: null } : s));
    }, undoAction ? 5000 : 2800);
  },

  clearToast: () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ toast: null });
  },
});
