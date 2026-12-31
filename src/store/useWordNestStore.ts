'use client';

import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  SwGradingHistoryItem,
  TrashEntry,
  WordItem,
} from '@/types/wordnest';
import type { ExamAttemptSummary, ExamMistakeRecord } from '@/types/exam';
import { DEFAULT_TEACHER_SETTINGS } from '@/lib/teacher-defaults';
import { migrateTeacherSettingsVoice } from '@/lib/tutor-voices';
import {
  subscribeCrossTabStorageSync,
  wordNestStateStorage,
} from '@/lib/storage-adapter';
import { createDeduplicatedPersistStorage } from './persist-storage';
import {
  migrateAndMergeCloudSyncSecrets,
  stripCloudSyncSecrets,
} from './secret-storage';
import { createDictationSlice } from './slices/dictationSlice';
import { createExamSlice } from './slices/examSlice';
import { createRoadmapSlice } from './slices/roadmapSlice';
import { createSettingsSlice } from './slices/settingsSlice';
import {
  isUntouchedLegacySeedWords,
  normalizeImportedWord,
  pruneExpiredTombstones,
  pruneExpiredTrash,
  sanitizeDailyMinutes,
  sanitizeDictationProgress,
  sanitizeLearningPreferences,
  sanitizePlacementProfile,
  sanitizeRoadmapProgress,
  sanitizeSeenTours,
  sanitizeStreakData,
  sanitizeStudyGoalTrack,
  type ToastState,
  type WordNestState,
} from './slices/types';
import { createUiSlice } from './slices/uiSlice';
import { createVocabSlice } from './slices/vocabSlice';

export type { ToastState, WordNestState };

// Fresh accounts start completely clean (zero fake/demo vocabulary or fabricated review history).
const INITIAL_EMPTY_WORDS: WordItem[] = [];

export function mergePersistedState(
  persistedState: unknown,
  currentState: WordNestState
): WordNestState {
  if (!persistedState || typeof persistedState !== 'object') {
    return {
      ...currentState,
      cloudSync: migrateAndMergeCloudSyncSecrets(undefined, currentState.cloudSync),
    };
  }
  const persisted = persistedState as Partial<WordNestState>;
  const mergedWords = Array.isArray(persisted.words)
    ? persisted.words
        .map(normalizeImportedWord)
        .filter((x): x is WordItem => Boolean(x))
    : currentState.words;
  const mergedProgress: Record<string, DictationLessonProgress> = {
    ...currentState.dictationProgress,
    ...sanitizeDictationProgress(persisted.dictationProgress),
  };
  const safeFolders = Array.isArray(persisted.folders)
    ? persisted.folders.filter(
        (f): f is FolderItem =>
          Boolean(f) &&
          typeof f === 'object' &&
          !Array.isArray(f) &&
          typeof f.id === 'string' &&
          typeof f.name === 'string'
      )
    : currentState.folders;
  const safeTrash = Array.isArray(persisted.trash)
    ? pruneExpiredTrash(
        persisted.trash.filter(
          (t): t is TrashEntry =>
            Boolean(t) &&
            typeof t === 'object' &&
            !Array.isArray(t) &&
            (t.kind === 'word' || t.kind === 'folder') &&
            Boolean(t.data) &&
            typeof t.data === 'object' &&
            typeof t.deletedAt === 'string'
        )
      )
    : currentState.trash;
  const safeCustomLessons = Array.isArray(persisted.customLessons)
    ? persisted.customLessons
        .filter(
          (l): l is DictationLesson =>
            Boolean(l) &&
            typeof l === 'object' &&
            !Array.isArray(l) &&
            typeof l.id === 'string' &&
            typeof l.title === 'string' &&
            Array.isArray(l.segments)
        )
        .map((l) => (l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l))
    : currentState.customLessons;
  const safeStreak =
    persisted.streak && typeof persisted.streak === 'object' && !Array.isArray(persisted.streak)
      ? sanitizeStreakData(persisted.streak, currentState.streak)
      : currentState.streak;
  const safeQuizStats =
    persisted.quizStats &&
    typeof persisted.quizStats === 'object' &&
    !Array.isArray(persisted.quizStats)
      ? { ...currentState.quizStats, ...persisted.quizStats }
      : currentState.quizStats;
  const safeAirCombatStats =
    persisted.airCombatStats &&
    typeof persisted.airCombatStats === 'object' &&
    !Array.isArray(persisted.airCombatStats)
      ? { ...currentState.airCombatStats, ...persisted.airCombatStats }
      : currentState.airCombatStats;
  const hasExistingHistory =
    mergedWords.some((w) => typeof w.id === 'string' && !w.id.startsWith('w_def_')) ||
    Object.keys(mergedProgress).length > 0 ||
    (Array.isArray(persisted.examHistory) && persisted.examHistory.length > 0) ||
    (safeStreak.count || 0) > 0;

  // Auto-clean untouched legacy demo seed words (w_def_1..15) so fresh accounts never see fake progress
  const cleanedMergedWords =
    !hasExistingHistory && !persisted.onboardingCompleted && isUntouchedLegacySeedWords(mergedWords)
      ? INITIAL_EMPTY_WORDS
      : mergedWords;

  const persistedCloudSync =
    persisted.cloudSync &&
    typeof persisted.cloudSync === 'object' &&
    !Array.isArray(persisted.cloudSync)
      ? persisted.cloudSync
      : undefined;

  // Explicitly pick only persisted data slices (never spread arbitrary keys over store actions)
  return {
    ...currentState,
    theme:
      persisted.theme === 'dark' || persisted.theme === 'light'
        ? persisted.theme
        : currentState.theme,
    words: cleanedMergedWords,
    folders: safeFolders,
    trash: safeTrash,
    deletedItems: Array.isArray(persisted.deletedItems)
      ? pruneExpiredTombstones(persisted.deletedItems)
      : currentState.deletedItems,
    customLessons: safeCustomLessons,
    dictationProgress: mergedProgress,
    streak: safeStreak,
    quizStats: safeQuizStats,
    airCombatStats: safeAirCombatStats,
    dailyGoal:
      typeof persisted.dailyGoal === 'number' && Number.isFinite(persisted.dailyGoal)
        ? Math.max(5, Math.min(100, Math.round(persisted.dailyGoal)))
        : currentState.dailyGoal,
    dailyMinutes: sanitizeDailyMinutes(persisted.dailyMinutes) ?? currentState.dailyMinutes,
    studyGoalTrack:
      sanitizeStudyGoalTrack(persisted.studyGoalTrack) ?? currentState.studyGoalTrack,
    learningPreferences: (() => {
      if (!('learningPreferences' in persisted)) return currentState.learningPreferences;
      const cleaned = sanitizeLearningPreferences(persisted.learningPreferences);
      return cleaned !== undefined ? cleaned : currentState.learningPreferences;
    })(),
    placementProfile: (() => {
      if (!('placementProfile' in persisted)) return currentState.placementProfile;
      const cleaned = sanitizePlacementProfile(persisted.placementProfile);
      return cleaned !== undefined ? cleaned : currentState.placementProfile;
    })(),
    roadmapProgress:
      sanitizeRoadmapProgress(persisted.roadmapProgress) ?? currentState.roadmapProgress,
    seenTours: sanitizeSeenTours(persisted.seenTours) ?? currentState.seenTours,
    starterChecklistDismissed:
      typeof persisted.starterChecklistDismissed === 'boolean'
        ? persisted.starterChecklistDismissed
        : currentState.starterChecklistDismissed,
    settingsUpdatedAt:
      typeof persisted.settingsUpdatedAt === 'string' && persisted.settingsUpdatedAt.trim()
        ? persisted.settingsUpdatedAt
        : currentState.settingsUpdatedAt,
    progressResetAt:
      typeof persisted.progressResetAt === 'string' && persisted.progressResetAt.trim()
        ? persisted.progressResetAt
        : currentState.progressResetAt,
    learnerLevel:
      persisted.learnerLevel === 'beginner' ||
      persisted.learnerLevel === 'intermediate' ||
      persisted.learnerLevel === 'advanced'
        ? persisted.learnerLevel
        : currentState.learnerLevel,
    cloudSync: migrateAndMergeCloudSyncSecrets(persistedCloudSync, currentState.cloudSync),
    examHistory: Array.isArray(persisted.examHistory)
      ? persisted.examHistory
          .filter((e): e is ExamAttemptSummary => Boolean(e) && typeof e === 'object')
          .slice(0, 60)
      : currentState.examHistory,
    swGradingHistory: Array.isArray(persisted.swGradingHistory)
      ? persisted.swGradingHistory
          .filter((e): e is SwGradingHistoryItem => Boolean(e) && typeof e === 'object')
          .slice(0, 60)
      : currentState.swGradingHistory,
    examMistakes: Array.isArray(persisted.examMistakes)
      ? persisted.examMistakes
          .filter((e): e is ExamMistakeRecord => Boolean(e) && typeof e === 'object')
          .slice(0, 120)
      : currentState.examMistakes,
    savedExamIds: Array.isArray(persisted.savedExamIds)
      ? persisted.savedExamIds.filter((x): x is string => typeof x === 'string')
      : currentState.savedExamIds,
    teacherSettings: persisted.teacherSettings
      ? (() => {
          const migrated = migrateTeacherSettingsVoice(persisted.teacherSettings);
          return {
            ...DEFAULT_TEACHER_SETTINGS,
            ...migrated,
            voiceId: migrated.voiceId || DEFAULT_TEACHER_SETTINGS.voiceId,
            voicePresetV28: true,
          };
        })()
      : currentState.teacherSettings,
    onboardingCompleted:
      typeof persisted.onboardingCompleted === 'boolean'
        ? persisted.onboardingCompleted
        : hasExistingHistory
          ? true
          : currentState.onboardingCompleted,
  };
}

export const useWordNestStore = create<WordNestState>()(
  persist(
    (...a) => ({
      ...createUiSlice(...a),
      ...createVocabSlice(...a),
      ...createDictationSlice(...a),
      ...createExamSlice(...a),
      ...createRoadmapSlice(...a),
      ...createSettingsSlice(...a),
    }),
    {
      name: 'wordnest-v2-storage',
      storage: createDeduplicatedPersistStorage(() => wordNestStateStorage),
      merge: mergePersistedState,
      partialize: (state) => ({
        theme: state.theme,
        words: state.words,
        folders: state.folders,
        trash: state.trash,
        deletedItems: state.deletedItems,
        streak: state.streak,
        quizStats: state.quizStats,
        airCombatStats: state.airCombatStats,
        dailyGoal: state.dailyGoal,
        dailyMinutes: state.dailyMinutes,
        studyGoalTrack: state.studyGoalTrack,
        learningPreferences: state.learningPreferences,
        placementProfile: state.placementProfile,
        roadmapProgress: state.roadmapProgress,
        onboardingCompleted: state.onboardingCompleted,
        seenTours: state.seenTours,
        starterChecklistDismissed: state.starterChecklistDismissed,
        learnerLevel: state.learnerLevel,
        customLessons: state.customLessons.some((l) => l.audioUrl?.startsWith('blob:'))
          ? state.customLessons.map((l) =>
              l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l
            )
          : state.customLessons,
        dictationProgress: state.dictationProgress,
        examHistory: state.examHistory,
        swGradingHistory: state.swGradingHistory,
        examMistakes: state.examMistakes,
        savedExamIds: state.savedExamIds,
        teacherSettings: state.teacherSettings,
        settingsUpdatedAt: state.settingsUpdatedAt,
        progressResetAt: state.progressResetAt,
        cloudSync: stripCloudSyncSecrets(state.cloudSync),
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const mergedCloudSync = migrateAndMergeCloudSyncSecrets(undefined, state.cloudSync);
        const changed =
          mergedCloudSync.geminiApiKey !== state.cloudSync.geminiApiKey ||
          mergedCloudSync.supabaseAnonKey !== state.cloudSync.supabaseAnonKey ||
          mergedCloudSync.accessToken !== state.cloudSync.accessToken ||
          mergedCloudSync.refreshToken !== state.cloudSync.refreshToken;
        if (changed) {
          useWordNestStore.setState({ cloudSync: mergedCloudSync });
        }
      },
    }
  )
);

function subscribeStoreHydration(cb: () => void): () => void {
  return useWordNestStore.persist.onFinishHydration(cb);
}

export function useStoreHydrated(): boolean {
  return useSyncExternalStore(
    subscribeStoreHydration,
    () => useWordNestStore.persist.hasHydrated(),
    () => false
  );
}

let crossTabRehydrateCount = 0;

export function isCrossTabRehydrating(): boolean {
  return crossTabRehydrateCount > 0;
}

// Cross-tab synchronization: when another tab persists an update to IndexedDB/localStorage,
// immediately rehydrate this tab so stale tabs never overwrite newly added words or progress!
if (typeof window !== 'undefined') {
  subscribeCrossTabStorageSync((updatedKey) => {
    if (updatedKey === 'wordnest-v2-storage') {
      crossTabRehydrateCount += 1;
      Promise.resolve(useWordNestStore.persist.rehydrate()).finally(() => {
        crossTabRehydrateCount = Math.max(0, crossTabRehydrateCount - 1);
      });
    }
  });
}
