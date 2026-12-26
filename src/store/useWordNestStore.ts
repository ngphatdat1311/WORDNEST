'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  AirCombatStats,
  CloudSyncConfig,
  DailyMissionKey,
  DailyStudyMinutes,
  DeletedTombstone,
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  LearnerLevel,
  NavTab,
  PlacementProfile,
  QuizStats,
  RoadmapProgressState,
  SrsRating,
  StreakData,
  StudyGoalTrack,
  SwGradingHistoryItem,
  TrashEntry,
  WordItem,
  WordLevel,
  WordNestBackupV1,
  WordType,
} from '@/types/wordnest';
import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  TeacherSettings,
} from '@/types/exam';
import { DEFAULT_TEACHER_SETTINGS } from '@/lib/exam-catalog';
import { clearStaticExamExplanationsCache } from '@/lib/exam-static-explanations';
import { EMPTY_ROADMAP_PROGRESS, getRoadmapForTrack } from '@/lib/study-roadmaps';
import {
  canAddCustomLesson,
  canAddFsrsWord,
  getPlanEntitlements,
  type EffectivePlanTier,
} from '@/lib/plan-entitlements';
import { migrateTeacherSettingsVoice } from '@/lib/tutor-voices';
import { computeSrsNext, computeUpdatedStreak, localDateKey } from '@/lib/srs';
import { VOCAB_STARTER_PACKS } from '@/lib/starter-packs';
import {
  deleteLocalAudioBlob,
  subscribeCrossTabStorageSync,
  wordNestStateStorage,
} from '@/lib/storage-adapter';
import { mergeWordNestBackups } from '@/lib/sync-merge';

function genId(prefix = 'w'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Fresh accounts start completely clean (zero fake/demo vocabulary or fabricated review history).
const INITIAL_EMPTY_WORDS: WordItem[] = [];

function isUntouchedLegacySeedWords(words: WordItem[]): boolean {
  return (
    words.length > 0 &&
    words.every((w) => typeof w.id === 'string' && w.id.startsWith('w_def_'))
  );
}

export interface ToastState {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  undoAction?: () => void;
}

interface WordNestState {
  activeTab: NavTab;
  activeDictationLessonId: string | null;
  theme: 'light' | 'dark';
  words: WordItem[];
  folders: FolderItem[];
  trash: TrashEntry[];
  deletedItems: DeletedTombstone[];
  streak: StreakData;
  quizStats: QuizStats;
  airCombatStats: AirCombatStats;
  dailyGoal: number;
  dailyMinutes: DailyStudyMinutes;
  studyGoalTrack: StudyGoalTrack;
  placementProfile: PlacementProfile | null;
  roadmapProgress: RoadmapProgressState;
  onboardingCompleted: boolean;
  seenTours: Record<string, boolean>;
  starterChecklistDismissed: boolean;
  learnerLevel: LearnerLevel;
  customLessons: DictationLesson[];
  dictationProgress: Record<string, DictationLessonProgress>;
  examHistory: ExamAttemptSummary[];
  swGradingHistory: SwGradingHistoryItem[];
  examMistakes: ExamMistakeRecord[];
  savedExamIds: string[];
  teacherSettings: TeacherSettings;
  cloudSync: CloudSyncConfig;
  activePlanTier: EffectivePlanTier;
  toast: ToastState | null;

  // Navigation & Theme
  setActiveTab: (tab: NavTab) => void;
  openDictationLesson: (lessonId: string | null) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setActivePlanTier: (tier: EffectivePlanTier) => void;
  showToast: (message: string, tone?: 'default' | 'success' | 'error', undoAction?: () => void) => void;
  clearToast: () => void;

  // Word CRUD
  addWord: (input: {
    word: string;
    phonetic?: string;
    meaning: string;
    example?: string;
    type?: WordType;
    category?: string;
    level?: WordLevel;
    folderIds?: string[];
    sourceVideoId?: string;
  }) => { ok: boolean; error?: string; word?: WordItem };
  bulkAddWords: (
    items: Array<{
      word: string;
      phonetic: string;
      meaning: string;
      example: string;
      type: WordType;
    }>,
    folderId?: string
  ) => { added: number; skipped: number };
  importStarterPack: (packId: string) => { added: number; skipped: number; folderName: string };
  importCuratedDeck: (
    meta: { folderName: string; category: string },
    items: Array<{
      word: string;
      phonetic: string;
      meaning: string;
      example: string;
      type: WordType;
      level: WordLevel;
    }>,
    limit?: number
  ) => { added: number; skipped: number; remaining: number; folderName: string };
  updateWord: (id: string, patch: Partial<WordItem>) => void;
  bulkUpdateWords: (patches: Array<{ id: string; patch: Partial<WordItem> }>) => void;
  deleteWordSoft: (id: string) => void;
  toggleSuspendWord: (id: string) => void;
  markWordSeen: (id: string) => void;
  reviewWordSrs: (id: string, rating: SrsRating) => void;
  recordSpellingResult: (id: string, correct: boolean) => void;

  // Folders & Trash
  createFolder: (name: string) => FolderItem | null;
  renameFolder: (id: string, name: string) => void;
  deleteFolderSoft: (id: string) => void;
  setWordFolders: (wordId: string, folderIds: string[]) => void;
  bulkAddWordsToFolder: (folderId: string, wordIds: string[]) => number;
  restoreTrashEntry: (index: number) => void;
  emptyTrash: () => void;

  // Streak, Goals, Quiz & Game
  recordActivity: () => void;
  recordQuizSession: (correct: number, total: number) => void;
  recordAirCombatGame: (score: number, wave: number, wpm: number, destroyed: number) => void;
  setDailyGoal: (goal: number) => void;
  setStudyGoalTrack: (track: StudyGoalTrack) => void;
  setDailyMinutes: (minutes: DailyStudyMinutes) => void;
  savePlacementProfile: (profile: PlacementProfile | null) => void;
  markDailyMissionDone: (mission: DailyMissionKey, dateKey?: string) => void;
  toggleDailyMission: (mission: DailyMissionKey, dateKey?: string) => void;
  setCurrentRoadmapWeek: (track: StudyGoalTrack, week: number) => void;
  completeRoadmapWeek: (track: StudyGoalTrack, week: number) => void;
  completeOnboarding: (
    level: LearnerLevel,
    dailyGoal: number,
    packIds: string[],
    options?: {
      studyGoalTrack?: StudyGoalTrack;
      dailyMinutes?: DailyStudyMinutes;
      placementProfile?: PlacementProfile | null;
    }
  ) => { totalAdded: number };
  setOnboardingCompleted: (completed: boolean) => void;
  markTourSeen: (tourId: string) => void;
  resetAllTours: () => void;
  setStarterChecklistDismissed: (dismissed: boolean) => void;
  resetLearningProgress: () => void;

  // YouTube Dictation
  addCustomLesson: (lesson: DictationLesson) => boolean;
  deleteCustomLesson: (lessonId: string) => void;
  updateLessonSegments: (lessonId: string, segments: DictationLesson['segments']) => void;
  markDictationSegmentComplete: (lessonId: string, segmentId: string, segmentIndex: number, accuracy: number) => void;
  setLessonLastIndex: (lessonId: string, segmentIndex: number) => void;

  // Exam Studio & Live AI Teacher
  recordExamAttempt: (summary: ExamAttemptSummary, mistakes: ExamMistakeRecord[]) => void;
  recordSwGradingAttempt: (item: SwGradingHistoryItem) => void;
  deleteSwGradingAttempt: (id: string) => void;
  updateTeacherSettings: (patch: Partial<TeacherSettings>) => void;
  clearExamMistake: (mistakeId: string) => void;
  toggleSavedExam: (examKey: string) => boolean;

  // Import / Export / Sync
  exportBackup: () => WordNestBackupV1;
  importBackup: (raw: unknown, mode: 'merge' | 'replace') => { imported: number; skipped: number };
  updateCloudSync: (patch: Partial<CloudSyncConfig>) => void;
}

const TRASH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function pruneExpiredTrash(entries: TrashEntry[]): TrashEntry[] {
  const cutoff = Date.now() - TRASH_TTL_MS;
  return entries.filter((e) => {
    if (!e?.deletedAt) return true;
    const ms = Date.parse(e.deletedAt);
    return !Number.isFinite(ms) || ms >= cutoff;
  });
}

function pruneExpiredTombstones(entries: DeletedTombstone[]): DeletedTombstone[] {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  return entries.filter((e) => {
    if (!e?.deletedAt) return true;
    const ms = Date.parse(e.deletedAt);
    return !Number.isFinite(ms) || ms >= cutoff;
  });
}

function finiteOrUndefined(val: unknown, min?: number, max?: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  let n = val;
  if (min !== undefined) n = Math.max(min, n);
  if (max !== undefined) n = Math.min(max, n);
  return n;
}

function normalizeImportedWord(raw: Partial<WordItem>): WordItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const wordStr = typeof raw.word === 'string' ? raw.word.trim() : '';
  const meaningStr = typeof raw.meaning === 'string' ? raw.meaning.trim() : '';
  if (!wordStr || !meaningStr) return null;

  const validTypes: WordType[] = ['noun', 'verb', 'adj', 'adv', 'phrase', 'other'];
  const validLevels: WordLevel[] = ['easy', 'medium', 'hard'];
  const legacyFolderId = (raw as { folderId?: string | null }).folderId;
  const folderIds = Array.from(
    new Set(
      Array.isArray(raw.folderIds)
        ? raw.folderIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : typeof legacyFolderId === 'string' && legacyFolderId.length > 0
          ? [legacyFolderId]
          : []
    )
  );

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : genId('w'),
    word: wordStr,
    phonetic: typeof raw.phonetic === 'string' ? raw.phonetic.trim() : '',
    meaning: meaningStr,
    example: typeof raw.example === 'string' ? raw.example.trim() : '',
    type: validTypes.includes(raw.type as WordType) ? (raw.type as WordType) : 'other',
    category: typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'Khác',
    level: validLevels.includes(raw.level as WordLevel) ? (raw.level as WordLevel) : 'medium',
    mastery: finiteOrUndefined(raw.mastery, 0, 3) ?? 0,
    known: finiteOrUndefined(raw.known, 0) ?? 0,
    seen: finiteOrUndefined(raw.seen, 0) ?? 0,
    folderIds,
    suspended: Boolean(raw.suspended),
    addedAt: typeof raw.addedAt === 'string' && raw.addedAt ? raw.addedAt : localDateKey(),
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : undefined,
    srsDue: typeof raw.srsDue === 'string' ? raw.srsDue : undefined,
    srsInterval: finiteOrUndefined(raw.srsInterval, 0, 36500),
    srsEase: finiteOrUndefined(raw.srsEase, 1.3, 3.0),
    srsReps: finiteOrUndefined(raw.srsReps, 0),
    srsLapses: finiteOrUndefined(raw.srsLapses, 0),
    srsStability: finiteOrUndefined(raw.srsStability, 0.1, 36500),
    srsDifficulty: finiteOrUndefined(raw.srsDifficulty, 1, 10),
    srsLastReview: typeof raw.srsLastReview === 'string' ? raw.srsLastReview : undefined,
    sourceVideoId: typeof raw.sourceVideoId === 'string' ? raw.sourceVideoId : undefined,
  };
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useWordNestStore = create<WordNestState>()(
  persist(
    (set, get) => ({
      activeTab: 'home',
      activeDictationLessonId: null,
      theme: 'light',
      words: INITIAL_EMPTY_WORDS,
      folders: [],
      trash: [],
      deletedItems: [],
      streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
      quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
      airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
      dailyGoal: 15,
      dailyMinutes: 30,
      studyGoalTrack: 'toeic_550',
      placementProfile: null,
      roadmapProgress: EMPTY_ROADMAP_PROGRESS,
      onboardingCompleted: false,
      seenTours: {},
      starterChecklistDismissed: false,
      learnerLevel: 'intermediate',
      customLessons: [],
      dictationProgress: {},
      examHistory: [],
      swGradingHistory: [],
      examMistakes: [],
      savedExamIds: [],
      teacherSettings: DEFAULT_TEACHER_SETTINGS,
      cloudSync: {
        enabled: false,
        autoSync: false,
        supabaseUrl: '',
        supabaseAnonKey: '',
        syncCode: '',
        lastSyncedAt: null,
      },
      activePlanTier: 'free',
      toast: null,

      setActiveTab: (tab) => set({ activeTab: tab }),
      openDictationLesson: (lessonId) =>
        set({ activeDictationLessonId: lessonId, activeTab: 'dictation' }),

      toggleTheme: () => {
        const next = get().theme === 'light' ? 'dark' : 'light';
        set({ theme: next });
      },
      setTheme: (theme) => set({ theme }),
      setActivePlanTier: (tier) => {
        if (get().activePlanTier !== tier) {
          clearStaticExamExplanationsCache();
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

      addWord: (input) => {
        const cleanWord = input.word.trim();
        const cleanMeaning = input.meaning.trim();
        if (!cleanWord || !cleanMeaning) {
          return { ok: false, error: 'Vui lòng nhập từ tiếng Anh và nghĩa tiếng Việt.' };
        }
        const state = get();
        const exists = state.words.some(
          (w) => w.word.toLowerCase() === cleanWord.toLowerCase()
        );
        if (exists) {
          return { ok: false, error: `Từ "${cleanWord}" đã có trong kho của bạn.` };
        }
        const wordGate = canAddFsrsWord(state.activePlanTier, state.words.length);
        if (!wordGate.allowed) {
          const msg =
            wordGate.reasonVi ||
            'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!';
          state.showToast(msg, 'error');
          return { ok: false, error: msg };
        }
        const newWord: WordItem = {
          id: genId('w'),
          word: cleanWord,
          phonetic: input.phonetic?.trim() || '',
          meaning: cleanMeaning,
          example: input.example?.trim() || '',
          type: input.type || (cleanWord.includes(' ') ? 'phrase' : 'other'),
          category: input.category?.trim() || (input.sourceVideoId ? 'YouTube' : 'Khác'),
          level: input.level || 'medium',
          mastery: 0,
          known: 0,
          seen: 0,
          folderIds: input.folderIds || [],
          addedAt: localDateKey(),
          updatedAt: new Date().toISOString(),
          sourceVideoId: input.sourceVideoId,
        };
        set((s) => ({ words: [newWord, ...s.words] }));
        return { ok: true, word: newWord };
      },

      bulkAddWords: (items, folderId) => {
        const state = get();
        const spec = getPlanEntitlements(state.activePlanTier);
        const remainingSlots = Number.isFinite(spec.maxFsrsWords)
          ? Math.max(0, spec.maxFsrsWords - state.words.length)
          : Number.POSITIVE_INFINITY;
        if (remainingSlots <= 0) {
          const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
          state.showToast(
            gate.reasonVi ||
              'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
            'error'
          );
          return { added: 0, skipped: items.length };
        }

        const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
        const toAdd: WordItem[] = [];
        const nowIso = new Date().toISOString();
        let skipped = 0;
        let hitPlanLimit = false;

        for (const item of items) {
          const cleanWord = (item.word || '').trim();
          const cleanMeaning = (item.meaning || '').trim();
          const key = cleanWord.toLowerCase();
          if (!key || !cleanMeaning || existingSet.has(key)) {
            skipped++;
            continue;
          }
          if (toAdd.length >= remainingSlots) {
            hitPlanLimit = true;
            skipped++;
            continue;
          }
          existingSet.add(key);
          toAdd.push({
            id: genId('w'),
            word: cleanWord,
            phonetic: (item.phonetic || '').trim(),
            meaning: cleanMeaning,
            example: (item.example || '').trim(),
            type: item.type,
            category: 'Nhập nhanh',
            level: 'medium',
            mastery: 0,
            known: 0,
            seen: 0,
            folderIds: folderId ? [folderId] : [],
            addedAt: localDateKey(),
            updatedAt: nowIso,
          });
        }

        if (toAdd.length) {
          set((s) => ({ words: [...toAdd, ...s.words] }));
        }
        if (hitPlanLimit) {
          get().showToast(
            `Đã đạt giới hạn ${spec.maxFsrsWords} từ FSRS của gói Trải Nghiệm (chỉ thêm ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!`,
            'error'
          );
        }
        return { added: toAdd.length, skipped };
      },

      importStarterPack: (packId) => {
        const pack = VOCAB_STARTER_PACKS.find((p) => p.id === packId);
        if (!pack) return { added: 0, skipped: 0, folderName: '' };

        const state = get();
        const spec = getPlanEntitlements(state.activePlanTier);
        const remainingSlots = Number.isFinite(spec.maxFsrsWords)
          ? Math.max(0, spec.maxFsrsWords - state.words.length)
          : Number.POSITIVE_INFINITY;
        if (remainingSlots <= 0) {
          const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
          state.showToast(
            gate.reasonVi ||
              'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
            'error'
          );
          return { added: 0, skipped: pack.words.length, folderName: pack.folderName };
        }

        let folder = get().folders.find(
          (f) => f.name.toLowerCase() === pack.folderName.toLowerCase()
        );
        if (!folder) {
          folder = get().createFolder(pack.folderName) || undefined;
        }
        const folderId = folder?.id;

        const existingSet = new Set(get().words.map((w) => w.word.toLowerCase()));
        const toAdd: WordItem[] = [];
        const nowIso = new Date().toISOString();
        let skipped = 0;
        let hitPlanLimit = false;

        for (const item of pack.words) {
          const key = item.word.trim().toLowerCase();
          if (!key || existingSet.has(key)) {
            skipped++;
            continue;
          }
          if (toAdd.length >= remainingSlots) {
            hitPlanLimit = true;
            skipped++;
            continue;
          }
          existingSet.add(key);
          toAdd.push({
            id: genId('w'),
            word: item.word.trim(),
            phonetic: item.phonetic.trim(),
            meaning: item.meaning.trim(),
            example: item.example.trim(),
            type: item.type,
            category: pack.category,
            level: item.level,
            mastery: 0,
            known: 0,
            seen: 0,
            folderIds: folderId ? [folderId] : [],
            addedAt: localDateKey(),
            updatedAt: nowIso,
          });
        }

        if (toAdd.length) {
          set((s) => ({ words: [...toAdd, ...s.words] }));
        }
        if (hitPlanLimit) {
          get().showToast(
            `Đã đạt mốc ${spec.maxFsrsWords} từ của gói Trải Nghiệm (nạp ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để mở trọn 2.000+ từ!`,
            'error'
          );
        }
        return { added: toAdd.length, skipped, folderName: pack.folderName };
      },

      importCuratedDeck: (meta, items, limit) => {
        const cleanFolderName = meta.folderName.trim() || 'Bộ từ tuyển chọn';
        const state = get();
        const existingSet = new Set(state.words.map((w) => w.word.trim().toLowerCase()));
        const candidates = items.filter((item) => {
          const key = item.word.trim().toLowerCase();
          return Boolean(key) && !existingSet.has(key);
        });

        const spec = getPlanEntitlements(state.activePlanTier);
        const remainingSlots = Number.isFinite(spec.maxFsrsWords)
          ? Math.max(0, spec.maxFsrsWords - state.words.length)
          : Number.POSITIVE_INFINITY;
        if (remainingSlots <= 0) {
          const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
          state.showToast(
            gate.reasonVi ||
              'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
            'error'
          );
          return {
            added: 0,
            skipped: items.length - candidates.length,
            remaining: candidates.length,
            folderName: cleanFolderName,
          };
        }

        let folder = get().folders.find(
          (f) => f.name.trim().toLowerCase() === cleanFolderName.toLowerCase()
        );
        if (!folder) {
          folder = get().createFolder(cleanFolderName) || undefined;
        }
        const folderId = folder?.id;

        const requestedTake =
          typeof limit === 'number' && Number.isFinite(limit) && limit > 0
            ? Math.min(candidates.length, Math.round(limit))
            : candidates.length;
        const maxToTake = Math.min(requestedTake, remainingSlots);
        const hitPlanLimit = Number.isFinite(remainingSlots) && requestedTake > remainingSlots;

        const toAdd: WordItem[] = [];
        const nowIso = new Date().toISOString();
        const today = localDateKey();

        for (let i = 0; i < maxToTake; i++) {
          const item = candidates[i];
          const key = item.word.trim().toLowerCase();
          if (existingSet.has(key)) continue;
          existingSet.add(key);
          toAdd.push({
            id: genId('w'),
            word: item.word.trim(),
            phonetic: item.phonetic.trim(),
            meaning: item.meaning.trim(),
            example: item.example.trim(),
            type: item.type,
            category: meta.category || 'Khác',
            level: item.level || 'easy',
            mastery: 0,
            known: 0,
            seen: 0,
            folderIds: folderId ? [folderId] : [],
            addedAt: today,
            updatedAt: nowIso,
          });
        }

        if (toAdd.length > 0) {
          set((s) => ({ words: [...toAdd, ...s.words] }));
        }
        if (hitPlanLimit) {
          get().showToast(
            `Đã chạm giới hạn ${spec.maxFsrsWords} từ FSRS của gói Trải Nghiệm (nạp ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để mở trọn 2.000+ từ!`,
            'error'
          );
        }

        const skipped = items.length - candidates.length;
        const remaining = Math.max(0, candidates.length - toAdd.length);
        return { added: toAdd.length, skipped, remaining, folderName: cleanFolderName };
      },

      updateWord: (id, patch) => {
        const nowIso = new Date().toISOString();
        set((s) => ({
          words: s.words.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: nowIso } : w)),
        }));
      },

      bulkUpdateWords: (patches) => {
        if (!patches.length) return;
        const patchMap = new Map<string, Partial<WordItem>>();
        for (const item of patches) {
          patchMap.set(item.id, item.patch);
        }
        const nowIso = new Date().toISOString();
        set((s) => ({
          words: s.words.map((w) => {
            const p = patchMap.get(w.id);
            return p ? { ...w, ...p, updatedAt: nowIso } : w;
          }),
        }));
      },

      deleteWordSoft: (id) => {
        const prevWords = get().words;
        const target = prevWords.find((w) => w.id === id);
        if (!target) return;

        const deletedAt = new Date().toISOString();
        const entry: TrashEntry = {
          kind: 'word',
          deletedAt,
          data: target,
        };
        const tombstone: DeletedTombstone = {
          kind: 'word',
          id: target.id,
          key: target.word.trim().toLowerCase(),
          deletedAt,
        };

        set((s) => ({
          words: s.words.filter((w) => w.id !== id),
          trash: [entry, ...s.trash],
          deletedItems: pruneExpiredTombstones([
            tombstone,
            ...s.deletedItems.filter((t) => !(t.kind === 'word' && t.id === target.id)),
          ]),
        }));

        get().showToast(`Đã chuyển "${target.word}" vào thùng rác`, 'default', () => {
          set((s) => {
            // Only undo if the item is still in trash (not permanently emptied) and not duplicated
            const stillInTrash = s.trash.some(
              (t) => t.kind === 'word' && (t.data as WordItem).id === target.id
            );
            if (!stillInTrash) return s;
            const normWord = target.word.trim().toLowerCase();
            if (s.words.some((w) => w.id !== target.id && w.word.trim().toLowerCase() === normWord)) {
              return s;
            }
            const restored: WordItem = { ...target, updatedAt: new Date().toISOString() };
            return {
              words: [restored, ...s.words.filter((w) => w.id !== target.id)],
              trash: s.trash.filter(
                (t) => !(t.kind === 'word' && (t.data as WordItem).id === target.id)
              ),
              deletedItems: s.deletedItems.filter(
                (t) => !(t.kind === 'word' && (t.id === target.id || t.key === normWord))
              ),
            };
          });
        });
      },

      toggleSuspendWord: (id) => {
        const nowIso = new Date().toISOString();
        set((s) => ({
          words: s.words.map((w) =>
            w.id === id ? { ...w, suspended: !w.suspended, updatedAt: nowIso } : w
          ),
        }));
      },

      markWordSeen: (id) => {
        const nowIso = new Date().toISOString();
        set((s) => ({
          words: s.words.map((w) =>
            w.id === id ? { ...w, seen: (w.seen || 0) + 1, updatedAt: nowIso } : w
          ),
        }));
      },

      reviewWordSrs: (id, rating) => {
        set((s) => ({
          words: s.words.map((w) => {
            if (w.id !== id) return w;
            const next = computeSrsNext(w, rating);
            return {
              ...w,
              srsDue: next.srsDue,
              srsInterval: next.srsInterval,
              srsEase: next.srsEase,
              srsReps: next.srsReps,
              srsStability: next.srsStability,
              srsDifficulty: next.srsDifficulty,
              srsLastReview: next.srsLastReview,
              srsLapses: rating === 'again' ? (w.srsLapses || 0) + 1 : w.srsLapses || 0,
              updatedAt: new Date().toISOString(),
              mastery: Math.max(0, Math.min(3, (w.mastery || 0) + next.masteryDelta)),
              known: rating !== 'again' ? (w.known || 0) + 1 : w.known || 0,
            };
          }),
        }));
        get().recordActivity();
        get().markDailyMissionDone('vocab');
      },

      recordSpellingResult: (id, correct) => {
        const nowIso = new Date().toISOString();
        const today = localDateKey();
        set((s) => ({
          words: s.words.map((w) => {
            if (w.id !== id) return w;
            const isDueOrNew = !w.srsDue || w.srsDue <= today;
            const srsPatch = isDueOrNew ? computeSrsNext(w, correct ? 'good' : 'again', today) : null;
            return {
              ...w,
              mastery: Math.max(0, Math.min(3, (w.mastery || 0) + (correct ? 1 : -1))),
              known: correct ? (w.known || 0) + 1 : w.known || 0,
              seen: (w.seen || 0) + 1,
              ...(srsPatch
                ? {
                    srsInterval: srsPatch.srsInterval,
                    srsEase: srsPatch.srsEase,
                    srsReps: srsPatch.srsReps,
                    srsDue: srsPatch.srsDue,
                    srsStability: srsPatch.srsStability,
                    srsDifficulty: srsPatch.srsDifficulty,
                    srsLastReview: srsPatch.srsLastReview,
                  }
                : {}),
              updatedAt: nowIso,
            };
          }),
        }));
        get().recordActivity();
      },

      createFolder: (name) => {
        const clean = name.trim();
        if (!clean) return null;
        const dup = get().folders.find((f) => f.name.trim().toLowerCase() === clean.toLowerCase());
        if (dup) return dup;
        const nowIso = new Date().toISOString();
        const folder: FolderItem = {
          id: genId('f'),
          name: clean,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        set((s) => ({ folders: [...s.folders, folder] }));
        return folder;
      },

      renameFolder: (id, name) => {
        const clean = name.trim();
        if (!clean) return;
        const dup = get().folders.some(
          (f) => f.id !== id && f.name.trim().toLowerCase() === clean.toLowerCase()
        );
        if (dup) return;
        const nowIso = new Date().toISOString();
        set((s) => ({
          folders: s.folders.map((f) =>
            f.id === id ? { ...f, name: clean, updatedAt: nowIso } : f
          ),
        }));
      },

      deleteFolderSoft: (id) => {
        const folder = get().folders.find((f) => f.id === id);
        if (!folder) return;
        const affectedWordIds = get()
          .words.filter((w) => w.folderIds.includes(id))
          .map((w) => w.id);

        const deletedAt = new Date().toISOString();
        const entry: TrashEntry = {
          kind: 'folder',
          deletedAt,
          data: folder,
          wordIds: affectedWordIds,
        };
        const tombstone: DeletedTombstone = {
          kind: 'folder',
          id: folder.id,
          deletedAt,
        };

        set((s) => ({
          folders: s.folders.filter((f) => f.id !== id),
          words: s.words.map((w) =>
            w.folderIds.includes(id)
              ? { ...w, folderIds: w.folderIds.filter((fid) => fid !== id), updatedAt: deletedAt }
              : w
          ),
          trash: [entry, ...s.trash],
          deletedItems: pruneExpiredTombstones([
            tombstone,
            ...s.deletedItems.filter((t) => !(t.kind === 'folder' && t.id === folder.id)),
          ]),
        }));

        get().showToast(`Đã xóa thư mục "${folder.name}"`, 'default', () => {
          const nowIso = new Date().toISOString();
          set((s) => {
            const stillInTrash = s.trash.some(
              (t) => t.kind === 'folder' && (t.data as FolderItem).id === id
            );
            if (!stillInTrash) return s;
            const restoredFolder: FolderItem = { ...folder, updatedAt: nowIso };
            return {
              folders: [...s.folders.filter((f) => f.id !== id), restoredFolder],
              words: s.words.map((w) =>
                affectedWordIds.includes(w.id) && !w.folderIds.includes(id)
                  ? { ...w, folderIds: [...w.folderIds, id], updatedAt: nowIso }
                  : w
              ),
              trash: s.trash.filter((t) => !(t.kind === 'folder' && (t.data as FolderItem).id === id)),
              deletedItems: s.deletedItems.filter(
                (t) => !(t.kind === 'folder' && t.id === id)
              ),
            };
          });
        });
      },

      setWordFolders: (wordId, folderIds) => {
        const nowIso = new Date().toISOString();
        const uniqueIds = Array.from(new Set(folderIds));
        set((s) => ({
          words: s.words.map((w) =>
            w.id === wordId ? { ...w, folderIds: uniqueIds, updatedAt: nowIso } : w
          ),
        }));
      },

      bulkAddWordsToFolder: (folderId, wordIds) => {
        const targetSet = new Set(wordIds);
        const nowIso = new Date().toISOString();
        let added = 0;
        set((s) => ({
          words: s.words.map((w) => {
            if (!targetSet.has(w.id) || w.folderIds.includes(folderId)) return w;
            added++;
            return { ...w, folderIds: [...w.folderIds, folderId], updatedAt: nowIso };
          }),
        }));
        return added;
      },

      restoreTrashEntry: (index) => {
        const entry = get().trash[index];
        if (!entry) return;
        const nowIso = new Date().toISOString();
        if (entry.kind === 'word') {
          const w = normalizeImportedWord(entry.data as WordItem);
          if (w) {
            const normWord = w.word.trim().toLowerCase();
            const dup = get().words.some(
              (x) => x.id !== w.id && x.word.trim().toLowerCase() === normWord
            );
            if (dup) {
              get().showToast(`Từ "${w.word}" đã tồn tại trong kho từ.`, 'error');
              return;
            }
            const validFolderIds = new Set(get().folders.map((f) => f.id));
            const cleanedWord: WordItem = {
              ...w,
              folderIds: w.folderIds.filter((fid) => validFolderIds.has(fid)),
              updatedAt: nowIso,
            };
            set((s) => ({
              words: [cleanedWord, ...s.words.filter((x) => x.id !== cleanedWord.id)],
              trash: s.trash.filter((_, i) => i !== index),
              deletedItems: s.deletedItems.filter(
                (t) => !(t.kind === 'word' && (t.id === cleanedWord.id || t.key === normWord))
              ),
            }));
            get().showToast(`Đã khôi phục từ "${cleanedWord.word}"`, 'success');
          }
        } else {
          const f = entry.data as FolderItem;
          const ids = entry.wordIds || [];
          const restoredFolder: FolderItem = { ...f, updatedAt: nowIso };
          set((s) => ({
            folders: [...s.folders.filter((x) => x.id !== f.id), restoredFolder],
            words: s.words.map((w) =>
              ids.includes(w.id) && !w.folderIds.includes(f.id)
                ? { ...w, folderIds: [...w.folderIds, f.id], updatedAt: nowIso }
                : w
            ),
            trash: s.trash.filter((_, i) => i !== index),
            deletedItems: s.deletedItems.filter((t) => !(t.kind === 'folder' && t.id === f.id)),
          }));
          get().showToast(`Đã khôi phục thư mục "${f.name}"`, 'success');
        }
      },

      emptyTrash: () => set({ trash: [] }),

      recordActivity: () => {
        const today = localDateKey();
        const result = computeUpdatedStreak(get().streak, today);
        set({ streak: result.next });
        if (result.usedFreeze) {
          get().showToast(
            `Khiên đóng băng đã bảo vệ chuỗi ${result.next.count} ngày học của bạn!`,
            'success'
          );
        } else if (result.earnedFreeze) {
          get().showToast(
            `Mốc ${result.next.count} ngày liên tiếp! Bạn nhận thêm 1 Khiên Đóng Băng Streak!`,
            'success'
          );
        }
      },

      recordQuizSession: (correct, total) => {
        const safeTotal = Number.isFinite(total) ? Math.max(0, Math.round(total)) : 0;
        const safeCorrect = Number.isFinite(correct)
          ? Math.max(0, Math.min(safeTotal, Math.round(correct)))
          : 0;
        const score = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
        set((s) => ({
          quizStats: {
            totalGames: s.quizStats.totalGames + 1,
            totalQuestions: s.quizStats.totalQuestions + safeTotal,
            totalCorrect: s.quizStats.totalCorrect + safeCorrect,
            bestScore: Math.max(s.quizStats.bestScore, score),
          },
        }));
        get().recordActivity();
      },

      recordAirCombatGame: (score, wave, wpm, destroyed) => {
        const sScore = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
        const sWave = Number.isFinite(wave) ? Math.max(0, Math.round(wave)) : 0;
        const sWpm = Number.isFinite(wpm) ? Math.max(0, Math.round(wpm)) : 0;
        const sDestroyed = Number.isFinite(destroyed) ? Math.max(0, Math.round(destroyed)) : 0;
        set((s) => ({
          airCombatStats: {
            gamesPlayed: s.airCombatStats.gamesPlayed + 1,
            bestScore: Math.max(s.airCombatStats.bestScore, sScore),
            bestWave: Math.max(s.airCombatStats.bestWave, sWave),
            bestWpm: Math.max(s.airCombatStats.bestWpm, sWpm),
            totalDestroyed: s.airCombatStats.totalDestroyed + sDestroyed,
          },
        }));
        if (sDestroyed > 0) get().recordActivity();
      },

      setDailyGoal: (goal) => {
        if (!Number.isFinite(goal)) return;
        set({ dailyGoal: Math.max(5, Math.min(100, Math.round(goal))) });
      },

      setStudyGoalTrack: (track) => set({ studyGoalTrack: track }),

      setDailyMinutes: (minutes) => set({ dailyMinutes: minutes }),

      savePlacementProfile: (profile) =>
        set((s) => ({
          placementProfile: profile,
          studyGoalTrack: profile ? profile.recommendedTrack : s.studyGoalTrack,
        })),

      markDailyMissionDone: (mission, dateKey) => {
        const key = dateKey || localDateKey();
        set((s) => {
          const prevList = s.roadmapProgress.dailyCompletedByDate[key] || [];
          if (prevList.includes(mission)) return s;
          return {
            roadmapProgress: {
              ...s.roadmapProgress,
              dailyCompletedByDate: {
                ...s.roadmapProgress.dailyCompletedByDate,
                [key]: [...prevList, mission],
              },
            },
          };
        });
      },

      toggleDailyMission: (mission, dateKey) => {
        const key = dateKey || localDateKey();
        set((s) => {
          const prevList = s.roadmapProgress.dailyCompletedByDate[key] || [];
          const exists = prevList.includes(mission);
          const nextList = exists
            ? prevList.filter((m) => m !== mission)
            : [...prevList, mission];
          return {
            roadmapProgress: {
              ...s.roadmapProgress,
              dailyCompletedByDate: {
                ...s.roadmapProgress.dailyCompletedByDate,
                [key]: nextList,
              },
            },
          };
        });
        get().recordActivity();
      },

      setCurrentRoadmapWeek: (track, week) => {
        const spec = getRoadmapForTrack(track);
        const clamped = Math.max(1, Math.min(spec.totalWeeks, Math.round(week)));
        set((s) => ({
          roadmapProgress: {
            ...s.roadmapProgress,
            currentWeekByTrack: {
              ...s.roadmapProgress.currentWeekByTrack,
              [track]: clamped,
            },
          },
        }));
      },

      completeRoadmapWeek: (track, week) => {
        const spec = getRoadmapForTrack(track);
        const clamped = Math.max(1, Math.min(spec.totalWeeks, Math.round(week)));
        set((s) => {
          const prevDone = s.roadmapProgress.completedWeeksByTrack[track] || [];
          const nextDone = prevDone.includes(clamped)
            ? prevDone
            : [...prevDone, clamped].sort((a, b) => a - b);
          const nextWeek = Math.min(spec.totalWeeks, clamped + 1);
          return {
            roadmapProgress: {
              ...s.roadmapProgress,
              completedWeeksByTrack: {
                ...s.roadmapProgress.completedWeeksByTrack,
                [track]: nextDone,
              },
              currentWeekByTrack: {
                ...s.roadmapProgress.currentWeekByTrack,
                [track]: nextWeek,
              },
            },
          };
        });
        get().recordActivity();
      },

      completeOnboarding: (level, dailyGoal, packIds, options) => {
        const nowIso = new Date().toISOString();
        const today = localDateKey();
        const state = get();
        const nextFolders = [...state.folders];
        const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
        const toAdd: WordItem[] = [];

        for (const packId of packIds) {
          const pack = VOCAB_STARTER_PACKS.find((p) => p.id === packId);
          if (!pack) continue;
          let folder = nextFolders.find(
            (f) => f.name.trim().toLowerCase() === pack.folderName.trim().toLowerCase()
          );
          if (!folder) {
            folder = {
              id: genId('f'),
              name: pack.folderName.trim(),
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            nextFolders.push(folder);
          }
          for (const item of pack.words) {
            const key = item.word.trim().toLowerCase();
            if (!key || existingSet.has(key)) continue;
            existingSet.add(key);
            toAdd.push({
              id: genId('w'),
              word: item.word.trim(),
              phonetic: item.phonetic.trim(),
              meaning: item.meaning.trim(),
              example: item.example.trim(),
              type: item.type,
              category: pack.category,
              level: item.level,
              mastery: 0,
              known: 0,
              seen: 0,
              folderIds: [folder.id],
              addedAt: today,
              updatedAt: nowIso,
            });
          }
        }

        const safeGoal = Number.isFinite(dailyGoal)
          ? Math.max(5, Math.min(100, Math.round(dailyGoal)))
          : 15;
        // Single atomic store commit avoids up to 9 consecutive full-JSON disk/IDB writes
        set((s) => ({
          folders: nextFolders,
          words: toAdd.length ? [...toAdd, ...s.words] : s.words,
          learnerLevel: level,
          dailyGoal: safeGoal,
          dailyMinutes: options?.dailyMinutes ?? s.dailyMinutes,
          studyGoalTrack: options?.studyGoalTrack ?? s.studyGoalTrack,
          placementProfile:
            options && 'placementProfile' in options
              ? options.placementProfile ?? null
              : s.placementProfile,
          onboardingCompleted: true,
        }));
        return { totalAdded: toAdd.length };
      },

      setOnboardingCompleted: (completed) => set({ onboardingCompleted: completed }),

      markTourSeen: (tourId) =>
        set((s) => ({
          seenTours: { ...s.seenTours, [tourId]: true },
        })),

      resetAllTours: () => set({ seenTours: {}, starterChecklistDismissed: false }),

      setStarterChecklistDismissed: (dismissed) => set({ starterChecklistDismissed: dismissed }),

      resetLearningProgress: () => {
        const nowIso = new Date().toISOString();
        set((s) => ({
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
            updatedAt: nowIso,
          })),
          streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
          quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
          airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
          dictationProgress: {},
          examHistory: [],
          examMistakes: [],
        }));
        get().showToast('Đã đặt lại toàn bộ tiến độ học tập', 'success');
      },

      addCustomLesson: (lesson) => {
        const nowIso = new Date().toISOString();
        const stampedLesson: DictationLesson = {
          ...lesson,
          addedAt:
            typeof lesson.addedAt === 'string' && lesson.addedAt.includes('T')
              ? lesson.addedAt
              : nowIso,
          updatedAt: nowIso,
        };
        const state = get();
        const isUpdatingExisting = state.customLessons.some(
          (l) =>
            l.id === stampedLesson.id ||
            (Boolean(stampedLesson.youtubeId) && l.youtubeId === stampedLesson.youtubeId)
        );
        if (!isUpdatingExisting) {
          const lessonGate = canAddCustomLesson(state.activePlanTier, state.customLessons.length);
          if (!lessonGate.allowed) {
            state.showToast(
              lessonGate.reasonVi ||
                'Gói Trải Nghiệm tạo tối đa 5 bài Nghe video YouTube. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!',
              'error'
            );
            return false;
          }
        }
        set((s) => ({
          customLessons: [
            stampedLesson,
            ...s.customLessons.filter(
              (l) =>
                l.id !== stampedLesson.id &&
                (!stampedLesson.youtubeId || l.youtubeId !== stampedLesson.youtubeId)
            ),
          ],
          deletedItems: s.deletedItems.filter(
            (t) =>
              !(
                t.kind === 'lesson' &&
                (t.id === stampedLesson.id ||
                  (stampedLesson.youtubeId && t.key === `yt:${stampedLesson.youtubeId}`))
              )
          ),
        }));
        return true;
      },

      deleteCustomLesson: (lessonId) => {
        const target = get().customLessons.find((l) => l.id === lessonId);
        if (target?.sourceType === 'audio') {
          if (target.audioUrl?.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(target.audioUrl);
            } catch {
              // Ignore
            }
          }
          void deleteLocalAudioBlob(lessonId);
        }
        const deletedAt = new Date().toISOString();
        const tombstone: DeletedTombstone = {
          kind: 'lesson',
          id: lessonId,
          key: target?.youtubeId ? `yt:${target.youtubeId}` : undefined,
          deletedAt,
        };
        set((s) => {
          const nextProgress = { ...s.dictationProgress };
          delete nextProgress[lessonId];
          return {
            customLessons: s.customLessons.filter((l) => l.id !== lessonId),
            dictationProgress: nextProgress,
            activeDictationLessonId:
              s.activeDictationLessonId === lessonId ? null : s.activeDictationLessonId,
            deletedItems: pruneExpiredTombstones([
              tombstone,
              ...s.deletedItems.filter((t) => !(t.kind === 'lesson' && t.id === lessonId)),
            ]),
          };
        });
      },

      updateLessonSegments: (lessonId, segments) => {
        const nowIso = new Date().toISOString();
        const validSegIds = new Set(segments.map((seg) => seg.id));
        set((s) => {
          const prevProg = s.dictationProgress[lessonId];
          const nextDictationProgress = prevProg
            ? {
                ...s.dictationProgress,
                [lessonId]: {
                  ...prevProg,
                  completedSegmentIds: prevProg.completedSegmentIds.filter((id) =>
                    validSegIds.has(id)
                  ),
                  lastSegmentIndex:
                    segments.length > 0
                      ? Math.min(prevProg.lastSegmentIndex, segments.length - 1)
                      : 0,
                },
              }
            : s.dictationProgress;
          return {
            customLessons: s.customLessons.map((l) =>
              l.id === lessonId
                ? { ...l, segments, segmentCount: segments.length, updatedAt: nowIso }
                : l
            ),
            dictationProgress: nextDictationProgress,
          };
        });
      },

      markDictationSegmentComplete: (lessonId, segmentId, segmentIndex, accuracy) => {
        const safeAcc = Number.isFinite(accuracy)
          ? Math.max(0, Math.min(100, Math.round(accuracy)))
          : 100;
        const safeIdx = Number.isFinite(segmentIndex) ? Math.max(0, Math.round(segmentIndex)) : 0;
        set((s) => {
          const prev = s.dictationProgress[lessonId] || {
            lessonId,
            completedSegmentIds: [],
            lastSegmentIndex: 0,
            lastPracticedAt: new Date().toISOString(),
            accuracySum: 0,
            attempts: 0,
          };
          const completed = prev.completedSegmentIds.includes(segmentId)
            ? prev.completedSegmentIds
            : [...prev.completedSegmentIds, segmentId];

          return {
            dictationProgress: {
              ...s.dictationProgress,
              [lessonId]: {
                ...prev,
                completedSegmentIds: completed,
                lastSegmentIndex: safeIdx,
                lastPracticedAt: new Date().toISOString(),
                accuracySum: (Number.isFinite(prev.accuracySum) ? prev.accuracySum : 0) + safeAcc,
                attempts: (Number.isFinite(prev.attempts) ? prev.attempts : 0) + 1,
              },
            },
          };
        });
        get().recordActivity();
        get().markDailyMissionDone('listening');
      },

      setLessonLastIndex: (lessonId, segmentIndex) => {
        const safeIdx = Number.isFinite(segmentIndex) ? Math.max(0, Math.round(segmentIndex)) : 0;
        set((s) => {
          const prev = s.dictationProgress[lessonId] || {
            lessonId,
            completedSegmentIds: [],
            lastSegmentIndex: 0,
            lastPracticedAt: new Date().toISOString(),
            accuracySum: 0,
            attempts: 0,
          };
          return {
            dictationProgress: {
              ...s.dictationProgress,
              [lessonId]: {
                ...prev,
                lastSegmentIndex: safeIdx,
                lastPracticedAt: new Date().toISOString(),
              },
            },
          };
        });
      },

      recordExamAttempt: (summary, mistakes) => {
        set((s) => {
          const nextHistory = [summary, ...s.examHistory].slice(0, 60);
          // Deduplicate mistakes by (examId, questionId) keeping newest entry, cap at 120
          const incomingKeys = new Set(mistakes.map((m) => `${m.examId}:${m.questionId}`));
          const keptOld = s.examMistakes.filter(
            (m) => !incomingKeys.has(`${m.examId}:${m.questionId}`)
          );
          const nextMistakes = [...mistakes, ...keptOld].slice(0, 120);
          return {
            examHistory: nextHistory,
            examMistakes: nextMistakes,
          };
        });
        get().recordActivity();
        get().markDailyMissionDone('exam');
      },

      recordSwGradingAttempt: (item) => {
        set((s) => ({
          swGradingHistory: [item, ...s.swGradingHistory.filter((x) => x.id !== item.id)].slice(
            0,
            60
          ),
        }));
        get().recordActivity();
        get().markDailyMissionDone('exam');
      },

      deleteSwGradingAttempt: (id) => {
        set((s) => ({
          swGradingHistory: s.swGradingHistory.filter((x) => x.id !== id),
        }));
      },

      updateTeacherSettings: (patch) => {
        set((s) => ({
          teacherSettings: {
            ...s.teacherSettings,
            ...patch,
            voicePresetV2113: true,
            voicePresetV2135: true,
            voicePresetV2136: true,
          },
        }));
      },

      clearExamMistake: (mistakeId) => {
        set((s) => ({
          examMistakes: s.examMistakes.filter((m) => m.id !== mistakeId),
        }));
      },

      toggleSavedExam: (examKey) => {
        const clean = String(examKey || '').trim();
        if (!clean) return false;
        const exists = get().savedExamIds.includes(clean);
        set((s) => ({
          savedExamIds: exists
            ? s.savedExamIds.filter((k) => k !== clean)
            : [clean, ...s.savedExamIds],
        }));
        return !exists;
      },

      exportBackup: () => {
        const s = get();
        return {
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
        };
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
        let incomingCustomLessons: DictationLesson[] | undefined;
        let incomingDictationProgress: Record<string, DictationLessonProgress> | undefined;
        let incomingExamHistory: ExamAttemptSummary[] | undefined;
        let incomingExamMistakes: ExamMistakeRecord[] | undefined;
        let incomingSavedExamIds: string[] | undefined;
        let incomingTeacherSettings: Partial<TeacherSettings> | undefined;

        if (Array.isArray(raw)) {
          rawWords = raw;
        } else if (raw && typeof raw === 'object') {
          const obj = raw as WordNestBackupV1;
          if (Array.isArray(obj.words)) rawWords = obj.words;
          if (Array.isArray(obj.folders)) {
            incomingFolders = obj.folders.filter(
              (f): f is FolderItem =>
                Boolean(f) && typeof f.id === 'string' && typeof f.name === 'string' && f.name.trim().length > 0
            );
          }
          if (Array.isArray(obj.trash)) incomingTrash = pruneExpiredTrash(obj.trash);
          if (Array.isArray(obj.deletedItems)) {
            incomingDeleted = pruneExpiredTombstones(obj.deletedItems);
          }
          if (obj.streak && typeof obj.streak === 'object') {
            incomingStreak = {
              count: finiteOrUndefined(obj.streak.count, 0) ?? 0,
              lastDate: typeof obj.streak.lastDate === 'string' ? obj.streak.lastDate : null,
              history:
                obj.streak.history && typeof obj.streak.history === 'object'
                  ? obj.streak.history
                  : {},
              freezes: finiteOrUndefined(obj.streak.freezes, 0, 3) ?? 1,
              frozenDates: Array.isArray(obj.streak.frozenDates)
                ? obj.streak.frozenDates.filter((d): d is string => typeof d === 'string')
                : [],
            };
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
          if (obj.dictationProgress && typeof obj.dictationProgress === 'object') {
            incomingDictationProgress = obj.dictationProgress;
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
              new Set(obj.savedExamIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
            );
          }
          if (obj.teacherSettings && typeof obj.teacherSettings === 'object') {
            incomingTeacherSettings = obj.teacherSettings;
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

          set((s) => ({
            words: dedupedWords,
            folders: incomingFolders ?? s.folders,
            trash: incomingTrash ?? s.trash,
            deletedItems: incomingDeleted ?? s.deletedItems,
            streak: incomingStreak ?? s.streak,
            quizStats: incomingQuizStats ?? s.quizStats,
            airCombatStats: incomingAirCombatStats ?? s.airCombatStats,
            dailyGoal: incomingDailyGoal ?? s.dailyGoal,
            customLessons: incomingCustomLessons ?? s.customLessons,
            dictationProgress: incomingDictationProgress ?? s.dictationProgress,
            examHistory: incomingExamHistory ?? s.examHistory,
            examMistakes: incomingExamMistakes ?? s.examMistakes,
            savedExamIds: incomingSavedExamIds ?? s.savedExamIds,
            teacherSettings: incomingTeacherSettings
              ? {
                  ...DEFAULT_TEACHER_SETTINGS,
                  ...migrateTeacherSettingsVoice(s.teacherSettings),
                  ...migrateTeacherSettingsVoice(incomingTeacherSettings),
                }
              : migrateTeacherSettingsVoice(s.teacherSettings),
          }));
          return { imported: dedupedWords.length, skipped: rawWords.length - dedupedWords.length };
        }

        // Conflict-free merge using mergeWordNestBackups so streak, quiz, dictation, folders & audio lessons merge cleanly
        const currentBackup = get().exportBackup();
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
          customLessons: incomingCustomLessons,
          dictationProgress: incomingDictationProgress,
          examHistory: incomingExamHistory,
          examMistakes: incomingExamMistakes,
          savedExamIds: incomingSavedExamIds,
          teacherSettings: incomingTeacherSettings,
        });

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
          streak: merged.streak ?? s.streak,
          quizStats: merged.quizStats ?? s.quizStats,
          airCombatStats: merged.airCombatStats ?? s.airCombatStats,
          dailyGoal: incomingDailyGoal ?? s.dailyGoal,
          customLessons: merged.customLessons
            ? merged.customLessons.map((l) =>
                l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l
              )
            : s.customLessons,
          dictationProgress: merged.dictationProgress ?? s.dictationProgress,
          examHistory: merged.examHistory ?? s.examHistory,
          examMistakes: merged.examMistakes ?? s.examMistakes,
          savedExamIds: merged.savedExamIds ?? s.savedExamIds,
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
        set((s) => ({ cloudSync: { ...s.cloudSync, ...patch } }));
      },
    }),
    {
      name: 'wordnest-v2-storage',
      storage: createJSONStorage(() => wordNestStateStorage),
      merge: (persistedState, currentState) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return currentState;
        }
        const persisted = persistedState as Partial<WordNestState>;
        const mergedWords = Array.isArray(persisted.words)
          ? persisted.words
              .map(normalizeImportedWord)
              .filter((x): x is WordItem => Boolean(x))
          : currentState.words;
        const mergedProgress: Record<string, DictationLessonProgress> = {
          ...currentState.dictationProgress,
        };
        if (
          persisted.dictationProgress &&
          typeof persisted.dictationProgress === 'object' &&
          !Array.isArray(persisted.dictationProgress)
        ) {
          for (const [lessonId, rawProg] of Object.entries(persisted.dictationProgress)) {
            if (!lessonId || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
              continue;
            }
            const p = rawProg as Partial<DictationLessonProgress>;
            mergedProgress[lessonId] = {
              lessonId: typeof p.lessonId === 'string' && p.lessonId ? p.lessonId : lessonId,
              completedSegmentIds: Array.isArray(p.completedSegmentIds)
                ? p.completedSegmentIds.filter((s): s is string => typeof s === 'string')
                : [],
              lastSegmentIndex:
                typeof p.lastSegmentIndex === 'number' && Number.isFinite(p.lastSegmentIndex)
                  ? Math.max(0, Math.round(p.lastSegmentIndex))
                  : 0,
              accuracySum:
                typeof p.accuracySum === 'number' && Number.isFinite(p.accuracySum)
                  ? Math.max(0, p.accuracySum)
                  : 0,
              attempts:
                typeof p.attempts === 'number' && Number.isFinite(p.attempts)
                  ? Math.max(0, Math.round(p.attempts))
                  : 0,
              lastPracticedAt:
                typeof p.lastPracticedAt === 'string' && p.lastPracticedAt
                  ? p.lastPracticedAt
                  : new Date().toISOString(),
            };
          }
        }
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
            ? { ...currentState.streak, ...persisted.streak }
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
            ? []
            : mergedWords;

        // Explicitly pick only persisted data slices (never spread arbitrary keys over store actions)
        return {
          ...currentState,
          theme: persisted.theme === 'dark' || persisted.theme === 'light' ? persisted.theme : currentState.theme,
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
          dailyMinutes:
            persisted.dailyMinutes === 15 ||
            persisted.dailyMinutes === 30 ||
            persisted.dailyMinutes === 45
              ? persisted.dailyMinutes
              : currentState.dailyMinutes,
          studyGoalTrack:
            persisted.studyGoalTrack === 'foundation' ||
            persisted.studyGoalTrack === 'toeic_550' ||
            persisted.studyGoalTrack === 'toeic_750' ||
            persisted.studyGoalTrack === 'toeic_900' ||
            persisted.studyGoalTrack === 'ielts_65'
              ? persisted.studyGoalTrack
              : currentState.studyGoalTrack,
          placementProfile:
            persisted.placementProfile &&
            typeof persisted.placementProfile === 'object' &&
            typeof persisted.placementProfile.score === 'number'
              ? persisted.placementProfile
              : currentState.placementProfile,
          roadmapProgress:
            persisted.roadmapProgress &&
            typeof persisted.roadmapProgress === 'object' &&
            !Array.isArray(persisted.roadmapProgress)
              ? {
                  currentWeekByTrack: persisted.roadmapProgress.currentWeekByTrack || {},
                  completedWeeksByTrack: persisted.roadmapProgress.completedWeeksByTrack || {},
                  dailyCompletedByDate: persisted.roadmapProgress.dailyCompletedByDate || {},
                }
              : currentState.roadmapProgress,
          seenTours:
            persisted.seenTours &&
            typeof persisted.seenTours === 'object' &&
            !Array.isArray(persisted.seenTours)
              ? persisted.seenTours
              : currentState.seenTours,
          starterChecklistDismissed:
            typeof persisted.starterChecklistDismissed === 'boolean'
              ? persisted.starterChecklistDismissed
              : currentState.starterChecklistDismissed,
          learnerLevel:
            persisted.learnerLevel === 'beginner' ||
            persisted.learnerLevel === 'intermediate' ||
            persisted.learnerLevel === 'advanced'
              ? persisted.learnerLevel
              : currentState.learnerLevel,
          cloudSync:
            persisted.cloudSync &&
            typeof persisted.cloudSync === 'object' &&
            !Array.isArray(persisted.cloudSync)
              ? { ...currentState.cloudSync, ...persisted.cloudSync }
              : currentState.cloudSync,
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
            ? {
                ...DEFAULT_TEACHER_SETTINGS,
                ...migrateTeacherSettingsVoice(persisted.teacherSettings),
                // One-time upgrade for legacy sessions stuck on foreign-accent 'andrew_multi' default
                voiceId:
                  !persisted.teacherSettings.voicePresetV28 &&
                  (!persisted.teacherSettings.voiceId ||
                    persisted.teacherSettings.voiceId === 'andrew_multi')
                    ? 'namminh_vi'
                    : persisted.teacherSettings.voiceId || 'namminh_vi',
                voicePresetV28: true,
              }
            : currentState.teacherSettings,
          onboardingCompleted:
            typeof persisted.onboardingCompleted === 'boolean'
              ? persisted.onboardingCompleted
              : hasExistingHistory
                ? true
                : currentState.onboardingCompleted,
        };
      },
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
        onboardingCompleted: state.onboardingCompleted,
        learnerLevel: state.learnerLevel,
        customLessons: state.customLessons.map((l) =>
          l.audioUrl?.startsWith('blob:') ? { ...l, audioUrl: undefined } : l
        ),
        dictationProgress: state.dictationProgress,
        examHistory: state.examHistory,
        swGradingHistory: state.swGradingHistory,
        examMistakes: state.examMistakes,
        savedExamIds: state.savedExamIds,
        teacherSettings: state.teacherSettings,
        cloudSync: state.cloudSync,
      }),
    }
  )
);

// Cross-tab synchronization: when another tab persists an update to IndexedDB/localStorage,
// immediately rehydrate this tab so stale tabs never overwrite newly added words or progress!
if (typeof window !== 'undefined') {
  subscribeCrossTabStorageSync((updatedKey) => {
    if (updatedKey === 'wordnest-v2-storage') {
      void useWordNestStore.persist.rehydrate();
    }
  });
}
