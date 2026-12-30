import {
  exportSeenBankHistory,
  importSeenBankHistory,
  type SeenBankHistory,
} from '@/lib/custom-bank-history';
import {
  clearAllExamDrafts,
  exportExamDraftsMap,
  exportExamDraftTombstones,
  importExamDraftsMap,
  importExamDraftTombstones,
  type ExamDraftRecord,
} from '@/lib/exam-draft-storage';
import { clearAllPendingGradingAttempts } from '@/lib/offline-pending-grades';
import { deleteLocalAudioBlob } from '@/lib/storage-adapter';
import {
  exportSwDraftsMap,
  importSwDraftsMap,
  type SwPromptDraftRecord,
} from '@/lib/sw-draft-storage';
import {
  mergeWordNestBackups,
  type WordNestBackupWithSidecars,
} from '@/lib/sync-merge';
import { DEFAULT_TEACHER_SETTINGS } from '@/lib/teacher-defaults';
import { migrateTeacherSettingsVoice } from '@/lib/tutor-voices';
import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  TeacherSettings,
} from '@/types/exam';
import type {
  AirCombatStats,
  DailyStudyMinutes,
  DeletedTombstone,
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  LearnerLevel,
  LearningPreferences,
  PlacementProfile,
  QuizStats,
  RoadmapProgressState,
  StreakData,
  StudyGoalTrack,
  SwGradingHistoryItem,
  TrashEntry,
  WordItem,
  WordNestBackupV1,
} from '@/types/wordnest';
import { syncCloudSyncSecretsFromPatch } from '../secret-storage';
import {
  finiteOrUndefined,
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
  sanitizeSwGradingHistory,
  type SettingsSlice,
  type WordNestSliceCreator,
} from './types';

export const createSettingsSlice: WordNestSliceCreator<SettingsSlice> = (set, get) => ({
  settingsUpdatedAt: undefined,
  progressResetAt: undefined,
  cloudSync: {
    enabled: false,
    autoSync: false,
    supabaseUrl: '',
    supabaseAnonKey: '',
    syncCode: '',
    lastSyncedAt: null,
  },

  resetLearningProgress: () => {
    const prevResetMs = get().progressResetAt ? Date.parse(get().progressResetAt!) : 0;
    const nowMs = Math.max(Date.now(), Number.isFinite(prevResetMs) ? prevResetMs + 1 : 0);
    const nowIso = new Date(nowMs).toISOString();
    set((s) => ({
      progressResetAt: nowIso,
      words: s.words.map((w) => ({
        ...w,
        mastery: 0,
        known: 0,
        seen: 0,
        srsDue: undefined,
        srsInterval: undefined,
        srsEase: undefined,
        srsReps: undefined,
        srsLapses: undefined,
        srsStability: undefined,
        srsDifficulty: undefined,
        srsLastReview: undefined,
        srsUpdatedAt: undefined,
        updatedAt: nowIso,
      })),
      streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
      quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
      airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
      dictationProgress: {},
      examHistory: [],
      swGradingHistory: [],
      examMistakes: [],
      roadmapProgress: {
        currentWeekByTrack: {},
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      },
    }));
    // LEARN-012: Clear sidecar drafts, pending offline grades, and arcade localStorage so pre-reset work never reappears
    try {
      clearAllExamDrafts();
      clearAllPendingGradingAttempts();
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('wordnest-arcade-profile-v1');
        window.localStorage.removeItem('wordnest-arcade-scores-v1');
      }
    } catch {
      // ignore storage errors
    }
    get().showToast('Đã đặt lại toàn bộ tiến độ học tập', 'success');
  },

  exportBackup: () => {
    const s = get();
    const examDrafts = exportExamDraftsMap();
    const examDraftDeletedAt = exportExamDraftTombstones();
    const swPromptDrafts = exportSwDraftsMap();
    const customBankHistory = exportSeenBankHistory();
    let arcadeSync: WordNestBackupV1['arcadeSync'];
    if (typeof window !== 'undefined') {
      try {
        const rawP = window.localStorage.getItem('wordnest-arcade-profile-v1');
        const rawS = window.localStorage.getItem('wordnest-arcade-scores-v1');
        const profile = rawP ? (JSON.parse(rawP) as Record<string, unknown>) : undefined;
        const scoreBoard = rawS
          ? (JSON.parse(rawS) as Record<string, Record<string, unknown>>)
          : undefined;
        if (profile || scoreBoard) arcadeSync = { profile, scoreBoard };
      } catch {
        // ignore storage errors
      }
    }
    // Never include cloudSync / geminiApiKey / OAuth tokens in exported backups
    const backup: WordNestBackupWithSidecars = {
      version: '2.8.2',
      exportedAt: new Date().toISOString(),
      words: s.words,
      folders: s.folders,
      trash: pruneExpiredTrash(s.trash),
      deletedItems: pruneExpiredTombstones(s.deletedItems),
      streak: s.streak,
      quizStats: s.quizStats,
      airCombatStats: s.airCombatStats,
      dailyGoal: s.dailyGoal,
      studyGoalTrack: s.studyGoalTrack,
      dailyMinutes: s.dailyMinutes,
      learningPreferences: s.learningPreferences,
      placementProfile: s.placementProfile,
      roadmapProgress: s.roadmapProgress,
      customLessons: s.customLessons.map((l) =>
        l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l
      ),
      dictationProgress: s.dictationProgress,
      examHistory: s.examHistory,
      swGradingHistory: s.swGradingHistory,
      examMistakes: s.examMistakes,
      savedExamIds: s.savedExamIds,
      teacherSettings: s.teacherSettings,
      seenTours: s.seenTours,
      starterChecklistDismissed: s.starterChecklistDismissed,
      onboardingCompleted: s.onboardingCompleted,
      learnerLevel: s.learnerLevel,
      ...(s.settingsUpdatedAt ? { settingsUpdatedAt: s.settingsUpdatedAt } : {}),
      ...(s.progressResetAt ? { progressResetAt: s.progressResetAt } : {}),
      ...(Object.keys(examDrafts).length > 0 ? { examDrafts } : {}),
      ...(Object.keys(examDraftDeletedAt).length > 0 ? { examDraftDeletedAt } : {}),
      ...(arcadeSync ? { arcadeSync } : {}),
      ...(Object.keys(swPromptDrafts).length > 0 ? { swPromptDrafts } : {}),
      ...(customBankHistory ? { customBankHistory } : {}),
    };
    return backup;
  },

  importBackup: (raw, mode) => {
    let rawWords: Partial<WordItem>[] = [];
    let incomingFolders: FolderItem[] | undefined;
    let incomingTrash: TrashEntry[] | undefined;
    let incomingDeleted: DeletedTombstone[] | undefined;
    let incomingStreak: StreakData | undefined;
    let incomingQuizStats: QuizStats | undefined;
    let incomingAirCombatStats: AirCombatStats | undefined;
    let incomingDailyGoal: number | undefined;
    let incomingStudyGoalTrack: StudyGoalTrack | undefined;
    let incomingDailyMinutes: DailyStudyMinutes | undefined;
    let hasIncomingLearningPreferences = false;
    let incomingLearningPreferences: LearningPreferences | null | undefined;
    let hasIncomingPlacementProfile = false;
    let incomingPlacementProfile: PlacementProfile | null | undefined;
    let incomingRoadmapProgress: RoadmapProgressState | undefined;
    let incomingCustomLessons: DictationLesson[] | undefined;
    let incomingDictationProgress: Record<string, DictationLessonProgress> | undefined;
    let incomingExamHistory: ExamAttemptSummary[] | undefined;
    let incomingSwGradingHistory: SwGradingHistoryItem[] | undefined;
    let incomingExamMistakes: ExamMistakeRecord[] | undefined;
    let incomingSavedExamIds: string[] | undefined;
    let incomingTeacherSettings: Partial<TeacherSettings> | undefined;
    let incomingSeenTours: Record<string, boolean> | undefined;
    let incomingStarterChecklistDismissed: boolean | undefined;
    let incomingOnboardingCompleted: boolean | undefined;
    let incomingLearnerLevel: LearnerLevel | undefined;
    let incomingSettingsUpdatedAt: string | undefined;
    let incomingProgressResetAt: string | undefined;
    let incomingExamDrafts: Record<string, unknown> | undefined;
    let incomingExamDraftDeletedAt: Record<string, string> | undefined;
    let incomingArcadeSync: WordNestBackupV1['arcadeSync'];
    let incomingSwPromptDrafts: Record<string, SwPromptDraftRecord> | undefined;
    let incomingCustomBankHistory: SeenBankHistory | undefined;

    if (Array.isArray(raw)) {
      rawWords = raw;
    } else if (raw && typeof raw === 'object') {
      const obj = raw as WordNestBackupWithSidecars;
      if (obj.examDrafts && typeof obj.examDrafts === 'object' && !Array.isArray(obj.examDrafts)) {
        incomingExamDrafts = obj.examDrafts;
      }
      if (
        obj.examDraftDeletedAt &&
        typeof obj.examDraftDeletedAt === 'object' &&
        !Array.isArray(obj.examDraftDeletedAt)
      ) {
        incomingExamDraftDeletedAt = obj.examDraftDeletedAt;
      }
      if (obj.arcadeSync && typeof obj.arcadeSync === 'object') {
        incomingArcadeSync = obj.arcadeSync;
      }
      if (
        obj.swPromptDrafts &&
        typeof obj.swPromptDrafts === 'object' &&
        !Array.isArray(obj.swPromptDrafts)
      ) {
        incomingSwPromptDrafts = obj.swPromptDrafts;
      }
      if (
        obj.customBankHistory &&
        typeof obj.customBankHistory === 'object' &&
        !Array.isArray(obj.customBankHistory)
      ) {
        incomingCustomBankHistory = obj.customBankHistory;
      }
      if (Array.isArray(obj.words)) rawWords = obj.words;
      if (Array.isArray(obj.folders)) {
        incomingFolders = obj.folders.filter(
          (f): f is FolderItem =>
            Boolean(f) &&
            typeof f.id === 'string' &&
            typeof f.name === 'string' &&
            f.name.trim().length > 0
        );
      }
      if (Array.isArray(obj.trash)) incomingTrash = pruneExpiredTrash(obj.trash);
      if (Array.isArray(obj.deletedItems)) {
        incomingDeleted = pruneExpiredTombstones(obj.deletedItems);
      }
      if (obj.streak && typeof obj.streak === 'object' && !Array.isArray(obj.streak)) {
        incomingStreak = sanitizeStreakData(obj.streak);
      }
      if (obj.quizStats && typeof obj.quizStats === 'object') {
        incomingQuizStats = {
          totalGames: finiteOrUndefined(obj.quizStats.totalGames, 0) ?? 0,
          totalQuestions: finiteOrUndefined(obj.quizStats.totalQuestions, 0) ?? 0,
          totalCorrect: finiteOrUndefined(obj.quizStats.totalCorrect, 0) ?? 0,
          bestScore: finiteOrUndefined(obj.quizStats.bestScore, 0, 100) ?? 0,
        };
      }
      if (obj.airCombatStats && typeof obj.airCombatStats === 'object') {
        incomingAirCombatStats = {
          gamesPlayed: finiteOrUndefined(obj.airCombatStats.gamesPlayed, 0) ?? 0,
          bestScore: finiteOrUndefined(obj.airCombatStats.bestScore, 0) ?? 0,
          bestWave: finiteOrUndefined(obj.airCombatStats.bestWave, 0) ?? 0,
          bestWpm: finiteOrUndefined(obj.airCombatStats.bestWpm, 0) ?? 0,
          totalDestroyed: finiteOrUndefined(obj.airCombatStats.totalDestroyed, 0) ?? 0,
        };
      }
      if (typeof obj.dailyGoal === 'number' && Number.isFinite(obj.dailyGoal)) {
        incomingDailyGoal = Math.max(5, Math.min(100, Math.round(obj.dailyGoal)));
      }
      incomingStudyGoalTrack = sanitizeStudyGoalTrack(obj.studyGoalTrack);
      incomingDailyMinutes = sanitizeDailyMinutes(obj.dailyMinutes);
      if ('learningPreferences' in obj) {
        const sanitizedPrefs = sanitizeLearningPreferences(obj.learningPreferences);
        if (sanitizedPrefs !== undefined) {
          hasIncomingLearningPreferences = true;
          incomingLearningPreferences = sanitizedPrefs;
        }
      }
      if ('placementProfile' in obj) {
        const sanitizedPlacement = sanitizePlacementProfile(obj.placementProfile);
        if (sanitizedPlacement !== undefined) {
          hasIncomingPlacementProfile = true;
          incomingPlacementProfile = sanitizedPlacement;
        }
      }
      incomingRoadmapProgress = sanitizeRoadmapProgress(obj.roadmapProgress);
      if (Array.isArray(obj.customLessons)) {
        incomingCustomLessons = obj.customLessons
          .filter(
            (l): l is DictationLesson =>
              Boolean(l) &&
              typeof l.id === 'string' &&
              typeof l.title === 'string' &&
              Array.isArray(l.segments)
          )
          .map((l) => (l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l));
      }
      if (
        obj.dictationProgress &&
        typeof obj.dictationProgress === 'object' &&
        !Array.isArray(obj.dictationProgress)
      ) {
        incomingDictationProgress = sanitizeDictationProgress(obj.dictationProgress);
      }
      if (Array.isArray(obj.examHistory)) {
        incomingExamHistory = obj.examHistory
          .filter(
            (h): h is ExamAttemptSummary =>
              Boolean(h) &&
              typeof h === 'object' &&
              typeof h.id === 'string' &&
              typeof h.examId === 'string'
          )
          .slice(0, 60);
      }
      incomingSwGradingHistory = sanitizeSwGradingHistory(obj.swGradingHistory);
      if (Array.isArray(obj.examMistakes)) {
        incomingExamMistakes = obj.examMistakes
          .filter(
            (m): m is ExamMistakeRecord =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof m.examId === 'string' &&
              typeof m.questionId === 'string'
          )
          .slice(0, 120);
      }
      if (Array.isArray(obj.savedExamIds)) {
        incomingSavedExamIds = Array.from(
          new Set(
            obj.savedExamIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          )
        );
      }
      if (obj.teacherSettings && typeof obj.teacherSettings === 'object') {
        incomingTeacherSettings = obj.teacherSettings;
      }
      incomingSeenTours = sanitizeSeenTours(obj.seenTours);
      if (typeof obj.starterChecklistDismissed === 'boolean') {
        incomingStarterChecklistDismissed = obj.starterChecklistDismissed;
      }
      if (typeof obj.onboardingCompleted === 'boolean') {
        incomingOnboardingCompleted = obj.onboardingCompleted;
      }
      if (
        obj.learnerLevel === 'beginner' ||
        obj.learnerLevel === 'intermediate' ||
        obj.learnerLevel === 'advanced'
      ) {
        incomingLearnerLevel = obj.learnerLevel;
      }
      if (typeof obj.settingsUpdatedAt === 'string' && obj.settingsUpdatedAt.trim()) {
        incomingSettingsUpdatedAt = obj.settingsUpdatedAt;
      }
      if (typeof obj.progressResetAt === 'string' && obj.progressResetAt.trim()) {
        incomingProgressResetAt = obj.progressResetAt;
      }
    }

    const normalized = rawWords
      .map(normalizeImportedWord)
      .filter((x): x is WordItem => Boolean(x));
    const invalidCount = rawWords.length - normalized.length;

    if (mode === 'replace') {
      const seenNorm = new Set<string>();
      const dedupedWords: WordItem[] = [];
      for (const w of normalized) {
        const key = w.word.trim().toLowerCase();
        if (seenNorm.has(key)) continue;
        seenNorm.add(key);
        dedupedWords.push(w);
      }

      if (incomingCustomLessons !== undefined) {
        const incomingIds = new Set(incomingCustomLessons.map((l) => l.id));
        for (const oldLesson of get().customLessons) {
          if (oldLesson.sourceType === 'audio' && !incomingIds.has(oldLesson.id)) {
            if (oldLesson.audioUrl?.startsWith('blob:')) {
              try {
                URL.revokeObjectURL(oldLesson.audioUrl);
              } catch {
                // Ignore
              }
            }
            void deleteLocalAudioBlob(oldLesson.id);
          }
        }
      }

      // MR-10: Explicitly write (or clear when empty/absent) sidecar localStorage stores in 'replace' mode
      importExamDraftsMap(
        incomingExamDrafts as Record<string, ExamDraftRecord> | undefined,
        'replace'
      );
      importExamDraftTombstones(incomingExamDraftDeletedAt, 'replace');
      importSwDraftsMap(incomingSwPromptDrafts, 'replace');
      importSeenBankHistory(incomingCustomBankHistory, 'replace');
      if (typeof window !== 'undefined') {
        try {
          if (incomingArcadeSync?.profile && Object.keys(incomingArcadeSync.profile).length > 0) {
            window.localStorage.setItem(
              'wordnest-arcade-profile-v1',
              JSON.stringify(incomingArcadeSync.profile)
            );
          } else {
            window.localStorage.removeItem('wordnest-arcade-profile-v1');
          }
          if (
            incomingArcadeSync?.scoreBoard &&
            Object.keys(incomingArcadeSync.scoreBoard).length > 0
          ) {
            window.localStorage.setItem(
              'wordnest-arcade-scores-v1',
              JSON.stringify(incomingArcadeSync.scoreBoard)
            );
          } else {
            window.localStorage.removeItem('wordnest-arcade-scores-v1');
          }
        } catch {
          // ignore storage errors
        }
      }

      set(() => ({
        words: dedupedWords,
        folders: incomingFolders ?? [],
        trash: incomingTrash ?? [],
        deletedItems: incomingDeleted ?? [],
        streak: incomingStreak ?? { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
        quizStats: incomingQuizStats ?? { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
        airCombatStats: incomingAirCombatStats ?? {
          gamesPlayed: 0,
          bestScore: 0,
          bestWave: 0,
          bestWpm: 0,
          totalDestroyed: 0,
        },
        dailyGoal: incomingDailyGoal ?? 15,
        studyGoalTrack: incomingStudyGoalTrack ?? 'toeic_550',
        dailyMinutes: incomingDailyMinutes ?? 30,
        learningPreferences: hasIncomingLearningPreferences
          ? (incomingLearningPreferences ?? null)
          : null,
        placementProfile: hasIncomingPlacementProfile
          ? (incomingPlacementProfile ?? null)
          : null,
        roadmapProgress: incomingRoadmapProgress ?? {
          currentWeekByTrack: {},
          completedWeeksByTrack: {},
          dailyCompletedByDate: {},
        },
        customLessons: incomingCustomLessons ?? [],
        dictationProgress: incomingDictationProgress ?? {},
        examHistory: incomingExamHistory ?? [],
        swGradingHistory: incomingSwGradingHistory ?? [],
        examMistakes: incomingExamMistakes ?? [],
        savedExamIds: incomingSavedExamIds ?? [],
        seenTours: incomingSeenTours ?? {},
        starterChecklistDismissed: incomingStarterChecklistDismissed ?? false,
        onboardingCompleted: incomingOnboardingCompleted ?? false,
        learnerLevel: incomingLearnerLevel ?? 'intermediate',
        settingsUpdatedAt: incomingSettingsUpdatedAt ?? undefined,
        progressResetAt: incomingProgressResetAt ?? undefined,
        teacherSettings: incomingTeacherSettings
          ? {
              ...DEFAULT_TEACHER_SETTINGS,
              ...migrateTeacherSettingsVoice(incomingTeacherSettings),
            }
          : { ...DEFAULT_TEACHER_SETTINGS },
      }));
      return { imported: dedupedWords.length, skipped: rawWords.length - dedupedWords.length };
    }

    // Conflict-free merge using mergeWordNestBackups so streak, quiz, dictation, folders & audio lessons merge cleanly
    const currentBackup = get().exportBackup() as WordNestBackupWithSidecars;
    const existingSet = new Set(currentBackup.words.map((w) => (w.word || '').trim().toLowerCase()));

    const merged = mergeWordNestBackups(currentBackup, {
      words: normalized,
      folders: incomingFolders,
      trash: incomingTrash,
      deletedItems: incomingDeleted,
      streak: incomingStreak,
      quizStats: incomingQuizStats,
      airCombatStats: incomingAirCombatStats,
      dailyGoal: incomingDailyGoal,
      studyGoalTrack: incomingStudyGoalTrack,
      dailyMinutes: incomingDailyMinutes,
      ...(hasIncomingLearningPreferences
        ? { learningPreferences: incomingLearningPreferences ?? null }
        : {}),
      ...(hasIncomingPlacementProfile
        ? { placementProfile: incomingPlacementProfile ?? null }
        : {}),
      roadmapProgress: incomingRoadmapProgress,
      customLessons: incomingCustomLessons,
      dictationProgress: incomingDictationProgress,
      examHistory: incomingExamHistory,
      swGradingHistory: incomingSwGradingHistory,
      examMistakes: incomingExamMistakes,
      savedExamIds: incomingSavedExamIds,
      teacherSettings: incomingTeacherSettings,
      seenTours: incomingSeenTours,
      starterChecklistDismissed: incomingStarterChecklistDismissed,
      onboardingCompleted: incomingOnboardingCompleted,
      learnerLevel: incomingLearnerLevel,
      settingsUpdatedAt: incomingSettingsUpdatedAt,
      ...(incomingProgressResetAt ? { progressResetAt: incomingProgressResetAt } : {}),
      ...(incomingExamDrafts ? { examDrafts: incomingExamDrafts } : {}),
      ...(incomingExamDraftDeletedAt ? { examDraftDeletedAt: incomingExamDraftDeletedAt } : {}),
      ...(incomingArcadeSync ? { arcadeSync: incomingArcadeSync } : {}),
      ...(incomingSwPromptDrafts ? { swPromptDrafts: incomingSwPromptDrafts } : {}),
      ...(incomingCustomBankHistory ? { customBankHistory: incomingCustomBankHistory } : {}),
    });

    // Persist merged sidecar drafts, tombstones, SW drafts, bank history & Arcade stats back to localStorage
    // Using 'replace' on the already-merged maps ensures tombstoned/submitted drafts are cleanly removed.
    importExamDraftsMap(
      merged.examDrafts as Record<string, ExamDraftRecord> | undefined,
      'replace'
    );
    importExamDraftTombstones(merged.examDraftDeletedAt, 'replace');
    if (merged.swPromptDrafts) {
      importSwDraftsMap(merged.swPromptDrafts, 'replace');
    }
    if (merged.customBankHistory) {
      importSeenBankHistory(merged.customBankHistory, 'replace');
    }
    if (merged.arcadeSync && typeof window !== 'undefined') {
      try {
        if (merged.arcadeSync.profile) {
          window.localStorage.setItem(
            'wordnest-arcade-profile-v1',
            JSON.stringify(merged.arcadeSync.profile)
          );
        }
        if (merged.arcadeSync.scoreBoard) {
          window.localStorage.setItem(
            'wordnest-arcade-scores-v1',
            JSON.stringify(merged.arcadeSync.scoreBoard)
          );
        }
      } catch {
        // ignore storage errors
      }
    }

    const mergedWords = merged.words
      .map(normalizeImportedWord)
      .filter((x): x is WordItem => Boolean(x));
    const netImported = mergedWords.filter(
      (w) => !existingSet.has((w.word || '').trim().toLowerCase())
    ).length;
    const skippedCount = Math.max(0, rawWords.length - netImported);

    set((s) => ({
      words: mergedWords,
      folders: merged.folders ?? s.folders,
      trash: merged.trash ?? s.trash,
      deletedItems: merged.deletedItems ?? s.deletedItems,
      streak: merged.streak ? sanitizeStreakData(merged.streak, s.streak) : s.streak,
      quizStats: merged.quizStats ?? s.quizStats,
      airCombatStats: merged.airCombatStats ?? s.airCombatStats,
      dailyGoal: merged.dailyGoal ?? incomingDailyGoal ?? s.dailyGoal,
      studyGoalTrack: merged.studyGoalTrack ?? s.studyGoalTrack,
      dailyMinutes: merged.dailyMinutes ?? s.dailyMinutes,
      learningPreferences:
        merged.learningPreferences !== undefined
          ? merged.learningPreferences
          : s.learningPreferences,
      placementProfile:
        merged.placementProfile !== undefined ? merged.placementProfile : s.placementProfile,
      roadmapProgress: merged.roadmapProgress ?? s.roadmapProgress,
      customLessons: merged.customLessons
        ? merged.customLessons.map((l) =>
            l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l
          )
        : s.customLessons,
      dictationProgress: merged.dictationProgress
        ? sanitizeDictationProgress(merged.dictationProgress)
        : s.dictationProgress,
      examHistory: merged.examHistory ?? s.examHistory,
      swGradingHistory: merged.swGradingHistory ?? s.swGradingHistory,
      examMistakes: merged.examMistakes ?? s.examMistakes,
      savedExamIds: merged.savedExamIds ?? s.savedExamIds,
      seenTours: merged.seenTours ?? s.seenTours,
      starterChecklistDismissed:
        merged.starterChecklistDismissed ?? s.starterChecklistDismissed,
      onboardingCompleted: merged.onboardingCompleted ?? s.onboardingCompleted,
      learnerLevel: merged.learnerLevel ?? s.learnerLevel,
      settingsUpdatedAt: merged.settingsUpdatedAt ?? s.settingsUpdatedAt,
      progressResetAt: merged.progressResetAt ?? s.progressResetAt,
      teacherSettings: merged.teacherSettings
        ? {
            ...DEFAULT_TEACHER_SETTINGS,
            ...migrateTeacherSettingsVoice(s.teacherSettings),
            ...migrateTeacherSettingsVoice(merged.teacherSettings),
          }
        : migrateTeacherSettingsVoice(s.teacherSettings),
    }));

    void invalidCount;
    return { imported: netImported, skipped: skippedCount };
  },

  updateCloudSync: (patch) => {
    syncCloudSyncSecretsFromPatch(patch);
    set((s) => ({ cloudSync: { ...s.cloudSync, ...patch } }));
  },
});
