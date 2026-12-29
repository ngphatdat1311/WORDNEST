import type { StateCreator } from 'zustand';
import {
  AirCombatStats,
  CloudSyncConfig,
  DailyMissionKey,
  DailyStudyMinutes,
  DeletedTombstone,
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  JourneyNodeKey,
  LearnerLevel,
  LearningPreferences,
  NavTab,
  PlacementProfile,
  PreferredStudyMode,
  PrioritySkillFocus,
  QuizStats,
  RoadmapProgressState,
  SelfAssessedLevel,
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
import { sanitizeJourneyProgress } from '@/lib/game-journey';
import type { EffectivePlanTier } from '@/lib/plan-entitlements';
import { localDateKey } from '@/lib/srs';

export interface ToastState {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  undoAction?: () => void;
}

export interface UiSlice {
  activeTab: NavTab;
  activeDictationLessonId: string | null;
  examStudioActive: boolean;
  theme: 'light' | 'dark';
  activePlanTier: EffectivePlanTier;
  toast: ToastState | null;

  setActiveTab: (tab: NavTab) => void;
  setExamStudioActive: (active: boolean) => void;
  openDictationLesson: (lessonId: string | null) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setActivePlanTier: (tier: EffectivePlanTier) => void;
  showToast: (
    message: string,
    tone?: 'default' | 'success' | 'error',
    undoAction?: () => void
  ) => void;
  clearToast: () => void;
}

export interface VocabSlice {
  words: WordItem[];
  folders: FolderItem[];
  trash: TrashEntry[];
  deletedItems: DeletedTombstone[];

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
      level?: WordLevel;
      folderId?: string;
    }>,
    folderId?: string
  ) => { added: number; skipped: number; blockedByPlanLimit?: boolean };
  importStarterPack: (packId: string) => {
    added: number;
    skipped: number;
    folderName: string;
  };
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
  ) => {
    added: number;
    skipped: number;
    remaining: number;
    folderName: string;
    blockedByPlanLimit?: boolean;
  };
  updateWord: (id: string, patch: Partial<WordItem>) => void;
  bulkUpdateWords: (patches: Array<{ id: string; patch: Partial<WordItem> }>) => void;
  deleteWordSoft: (id: string) => void;
  toggleSuspendWord: (id: string) => void;
  markWordSeen: (id: string) => void;
  reviewWordSrs: (id: string, rating: SrsRating) => void;
  recordSpellingResult: (id: string, correct: boolean) => void;

  createFolder: (name: string) => FolderItem | null;
  renameFolder: (id: string, name: string) => void;
  deleteFolderSoft: (id: string) => void;
  setWordFolders: (wordId: string, folderIds: string[]) => void;
  bulkAddWordsToFolder: (folderId: string, wordIds: string[]) => number;
  restoreTrashEntry: (index: number) => void;
  emptyTrash: () => void;
}

export interface DictationSlice {
  customLessons: DictationLesson[];
  dictationProgress: Record<string, DictationLessonProgress>;

  addCustomLesson: (lesson: DictationLesson) => boolean;
  deleteCustomLesson: (lessonId: string) => void;
  updateLessonSegments: (lessonId: string, segments: DictationLesson['segments']) => void;
  markDictationSegmentComplete: (
    lessonId: string,
    segmentId: string,
    segmentIndex: number,
    accuracy: number
  ) => void;
  setLessonLastIndex: (lessonId: string, segmentIndex: number) => void;
}

export interface ExamSlice {
  examHistory: ExamAttemptSummary[];
  swGradingHistory: SwGradingHistoryItem[];
  examMistakes: ExamMistakeRecord[];
  savedExamIds: string[];
  teacherSettings: TeacherSettings;

  recordExamAttempt: (summary: ExamAttemptSummary, mistakes: ExamMistakeRecord[]) => void;
  recordPracticeMistakes: (mistakes: ExamMistakeRecord[]) => void;
  resolveMistakesFromPractice: (
    correctQuestionIds: string[],
    opts?: { examId?: string; isMistakeDrill?: boolean }
  ) => { newlyResolvedCount: number; progressedCount: number };
  recordSwGradingAttempt: (item: SwGradingHistoryItem) => void;
  deleteSwGradingAttempt: (id: string) => void;
  updateTeacherSettings: (patch: Partial<TeacherSettings>) => void;
  clearExamMistake: (mistakeId: string) => void;
  toggleSavedExam: (examKey: string) => boolean;
}

export interface RoadmapSlice {
  streak: StreakData;
  quizStats: QuizStats;
  airCombatStats: AirCombatStats;
  dailyGoal: number;
  dailyMinutes: DailyStudyMinutes;
  studyGoalTrack: StudyGoalTrack;
  learningPreferences: LearningPreferences | null;
  placementProfile: PlacementProfile | null;
  roadmapProgress: RoadmapProgressState;
  onboardingCompleted: boolean;
  seenTours: Record<string, boolean>;
  starterChecklistDismissed: boolean;
  learnerLevel: LearnerLevel;

  recordActivity: () => void;
  recordQuizSession: (correct: number, total: number) => void;
  recordAirCombatGame: (score: number, wave: number, wpm: number, destroyed: number) => void;
  setDailyGoal: (goal: number) => void;
  setStudyGoalTrack: (track: StudyGoalTrack) => void;
  setDailyMinutes: (minutes: DailyStudyMinutes) => void;
  setLearningPreferences: (prefs: LearningPreferences | null) => void;
  savePlacementProfile: (profile: PlacementProfile | null) => void;
  markDailyMissionDone: (mission: DailyMissionKey, dateKey?: string) => void;
  toggleDailyMission: (mission: DailyMissionKey, dateKey?: string) => void;
  setCurrentRoadmapWeek: (track: StudyGoalTrack, week: number) => void;
  completeRoadmapWeek: (track: StudyGoalTrack, week: number) => void;
  setActiveJourneyStage: (stageId: string) => void;
  completeJourneyNode: (stageId: string, node: Exclude<JourneyNodeKey, 'boss'>) => void;
  recordJourneyBossResult: (
    stageId: string,
    correct: number,
    total: number
  ) => { cleared: boolean; pct: number; stars: 0 | 1 | 2 | 3; xpEarned: number };
  completeOnboarding: (
    level: LearnerLevel,
    dailyGoal: number,
    packIds: string[],
    options?: {
      studyGoalTrack?: StudyGoalTrack;
      dailyMinutes?: DailyStudyMinutes;
      placementProfile?: PlacementProfile | null;
      learningPreferences?: LearningPreferences | null;
    }
  ) => { totalAdded: number };
  setOnboardingCompleted: (completed: boolean) => void;
  markTourSeen: (tourId: string) => void;
  resetAllTours: () => void;
  setStarterChecklistDismissed: (dismissed: boolean) => void;
}

export interface SettingsSlice {
  settingsUpdatedAt?: string;
  progressResetAt?: string;
  cloudSync: CloudSyncConfig;

  resetLearningProgress: () => void;
  exportBackup: () => WordNestBackupV1;
  importBackup: (raw: unknown, mode: 'merge' | 'replace') => { imported: number; skipped: number };
  updateCloudSync: (patch: Partial<CloudSyncConfig>) => void;
}

export type WordNestState = UiSlice &
  VocabSlice &
  DictationSlice &
  ExamSlice &
  RoadmapSlice &
  SettingsSlice;

export type WordNestSliceCreator<T> = StateCreator<WordNestState, [], [], T>;

export function genId(prefix = 'w'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function isUntouchedLegacySeedWords(words: WordItem[]): boolean {
  return (
    words.length > 0 &&
    words.every((w) => typeof w.id === 'string' && w.id.startsWith('w_def_'))
  );
}

const TRASH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export function pruneExpiredTrash(entries: TrashEntry[]): TrashEntry[] {
  const cutoff = Date.now() - TRASH_TTL_MS;
  return entries.filter((e) => {
    if (!e?.deletedAt) return true;
    const ms = Date.parse(e.deletedAt);
    return !Number.isFinite(ms) || ms >= cutoff;
  });
}

export function pruneExpiredTombstones(entries: DeletedTombstone[]): DeletedTombstone[] {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  return entries.filter((e) => {
    if (!e?.deletedAt) return true;
    const ms = Date.parse(e.deletedAt);
    return !Number.isFinite(ms) || ms >= cutoff;
  });
}

export function finiteOrUndefined(val: unknown, min?: number, max?: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  let n = val;
  if (min !== undefined) n = Math.max(min, n);
  if (max !== undefined) n = Math.min(max, n);
  return n;
}

const ISO_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STUDY_TRACKS = new Set<StudyGoalTrack>([
  'foundation',
  'toeic_550',
  'toeic_750',
  'toeic_900',
  'ielts_65',
]);
const VALID_DAILY_MISSIONS = new Set<DailyMissionKey>(['vocab', 'exam', 'listening']);

export function sanitizeStreakHistory(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, number> = {};
  for (const [dateKey, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!ISO_DATE_KEY_RE.test(dateKey)) continue;
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) continue;
    clean[dateKey] = Math.round(val);
  }
  return clean;
}

export function sanitizeStreakData(raw: unknown, fallback?: StreakData): StreakData {
  const base: StreakData = fallback || {
    count: 0,
    lastDate: null,
    history: {},
    freezes: 1,
    frozenDates: [],
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<StreakData>;
  const rawLastDate =
    typeof obj.lastDate === 'string' && ISO_DATE_KEY_RE.test(obj.lastDate) ? obj.lastDate : null;
  return {
    count: Math.round(finiteOrUndefined(obj.count, 0) ?? base.count),
    lastDate: obj.lastDate === null ? null : (rawLastDate ?? base.lastDate),
    history: sanitizeStreakHistory(obj.history),
    freezes: Math.round(finiteOrUndefined(obj.freezes, 0, 3) ?? (base.freezes ?? 1)),
    frozenDates: Array.isArray(obj.frozenDates)
      ? Array.from(
          new Set(
            obj.frozenDates.filter(
              (d): d is string => typeof d === 'string' && ISO_DATE_KEY_RE.test(d)
            )
          )
        )
      : (base.frozenDates || []),
  };
}

export function sanitizeDictationProgress(raw: unknown): Record<string, DictationLessonProgress> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, DictationLessonProgress> = {};
  for (const [lessonId, rawProg] of Object.entries(raw as Record<string, unknown>)) {
    if (!lessonId || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
      continue;
    }
    const p = rawProg as Partial<DictationLessonProgress>;
    const completedSegmentIds = Array.isArray(p.completedSegmentIds)
      ? Array.from(new Set(p.completedSegmentIds.filter((x): x is string => typeof x === 'string')))
      : [];
    clean[lessonId] = {
      lessonId: typeof p.lessonId === 'string' && p.lessonId.trim() ? p.lessonId : lessonId,
      completedSegmentIds,
      lastSegmentIndex: Math.round(finiteOrUndefined(p.lastSegmentIndex, 0) ?? 0),
      accuracySum: finiteOrUndefined(p.accuracySum, 0) ?? 0,
      attempts: Math.round(finiteOrUndefined(p.attempts, 0) ?? 0),
      lastPracticedAt:
        typeof p.lastPracticedAt === 'string' && p.lastPracticedAt
          ? p.lastPracticedAt
          : new Date().toISOString(),
    };
  }
  return clean;
}

export function sanitizeStudyGoalTrack(raw: unknown): StudyGoalTrack | undefined {
  return typeof raw === 'string' && VALID_STUDY_TRACKS.has(raw as StudyGoalTrack)
    ? (raw as StudyGoalTrack)
    : undefined;
}

export function sanitizeDailyMinutes(raw: unknown): DailyStudyMinutes | undefined {
  return raw === 15 || raw === 30 || raw === 45 ? raw : undefined;
}

export function sanitizePlacementProfile(raw: unknown): PlacementProfile | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const p = raw as Partial<PlacementProfile>;
  const score = finiteOrUndefined(p.score, 0);
  const total = finiteOrUndefined(p.total, 0);
  const recommendedTrack = sanitizeStudyGoalTrack(p.recommendedTrack);
  if (score === undefined || total === undefined || !recommendedTrack) return undefined;
  return {
    score: Math.round(score),
    total: Math.round(total),
    listeningCorrect: Math.round(finiteOrUndefined(p.listeningCorrect, 0) ?? 0),
    listeningTotal: Math.round(finiteOrUndefined(p.listeningTotal, 0) ?? 0),
    vocabCorrect: Math.round(finiteOrUndefined(p.vocabCorrect, 0) ?? 0),
    vocabTotal: Math.round(finiteOrUndefined(p.vocabTotal, 0) ?? 0),
    grammarCorrect: Math.round(finiteOrUndefined(p.grammarCorrect, 0) ?? 0),
    grammarTotal: Math.round(finiteOrUndefined(p.grammarTotal, 0) ?? 0),
    estimatedCefr: typeof p.estimatedCefr === 'string' ? p.estimatedCefr : '',
    estimatedBandLabel: typeof p.estimatedBandLabel === 'string' ? p.estimatedBandLabel : '',
    recommendedTrack,
    adviceVi: typeof p.adviceVi === 'string' ? p.adviceVi : '',
    takenAt:
      typeof p.takenAt === 'string' && p.takenAt ? p.takenAt : new Date().toISOString(),
  };
}

export function sanitizeRoadmapProgress(raw: unknown): RoadmapProgressState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<RoadmapProgressState>;
  const currentWeekByTrack: Partial<Record<StudyGoalTrack, number>> = {};
  const completedWeeksByTrack: Partial<Record<StudyGoalTrack, number[]>> = {};
  const dailyCompletedByDate: Record<string, DailyMissionKey[]> = {};

  if (
    obj.currentWeekByTrack &&
    typeof obj.currentWeekByTrack === 'object' &&
    !Array.isArray(obj.currentWeekByTrack)
  ) {
    for (const [trackKey, weekVal] of Object.entries(obj.currentWeekByTrack)) {
      if (!VALID_STUDY_TRACKS.has(trackKey as StudyGoalTrack)) continue;
      const safeWeek = finiteOrUndefined(weekVal, 1);
      if (safeWeek !== undefined) {
        currentWeekByTrack[trackKey as StudyGoalTrack] = Math.round(safeWeek);
      }
    }
  }

  if (
    obj.completedWeeksByTrack &&
    typeof obj.completedWeeksByTrack === 'object' &&
    !Array.isArray(obj.completedWeeksByTrack)
  ) {
    for (const [trackKey, weeks] of Object.entries(obj.completedWeeksByTrack)) {
      if (!VALID_STUDY_TRACKS.has(trackKey as StudyGoalTrack) || !Array.isArray(weeks)) continue;
      const cleanWeeks = Array.from(
        new Set(
          weeks
            .map((w) => finiteOrUndefined(w, 1))
            .filter((w): w is number => w !== undefined)
            .map((w) => Math.round(w))
        )
      ).sort((a, b) => a - b);
      completedWeeksByTrack[trackKey as StudyGoalTrack] = cleanWeeks;
    }
  }

  if (
    obj.dailyCompletedByDate &&
    typeof obj.dailyCompletedByDate === 'object' &&
    !Array.isArray(obj.dailyCompletedByDate)
  ) {
    for (const [dateKey, missions] of Object.entries(obj.dailyCompletedByDate)) {
      if (!ISO_DATE_KEY_RE.test(dateKey) || !Array.isArray(missions)) continue;
      const cleanMissions = Array.from(
        new Set(
          missions.filter(
            (m): m is DailyMissionKey =>
              typeof m === 'string' && VALID_DAILY_MISSIONS.has(m as DailyMissionKey)
          )
        )
      );
      dailyCompletedByDate[dateKey] = cleanMissions;
    }
  }

  const journey = sanitizeJourneyProgress(obj.journey);

  return {
    currentWeekByTrack,
    completedWeeksByTrack,
    dailyCompletedByDate,
    ...(journey ? { journey } : {}),
  };
}

export function sanitizeSwGradingHistory(raw: unknown): SwGradingHistoryItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (item): item is SwGradingHistoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        typeof (item as Partial<SwGradingHistoryItem>).id === 'string' &&
        ((item as Partial<SwGradingHistoryItem>).skill === 'speaking' ||
          (item as Partial<SwGradingHistoryItem>).skill === 'writing') &&
        typeof (item as Partial<SwGradingHistoryItem>).promptId === 'string' &&
        typeof (item as Partial<SwGradingHistoryItem>).estimatedBand === 'number' &&
        Number.isFinite((item as Partial<SwGradingHistoryItem>).estimatedBand)
    )
    .slice(0, 60);
}

export function sanitizeSeenTours(raw: unknown): Record<string, boolean> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const clean: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!key) continue;
    if (typeof val === 'boolean') {
      clean[key] = val;
    }
  }
  return clean;
}

const VALID_PREFERRED_MODES = new Set<PreferredStudyMode>([
  'guided_journey',
  'direct_exam',
  'balanced',
]);
const VALID_PRIORITY_SKILLS = new Set<PrioritySkillFocus>([
  'listening',
  'vocab',
  'grammar_reading',
  'all_round',
]);
const VALID_SELF_LEVELS = new Set<SelfAssessedLevel>([
  'beginner',
  'elementary',
  'intermediate',
  'advanced',
  'unsure',
]);

export function sanitizeLearningPreferences(raw: unknown): LearningPreferences | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<LearningPreferences>;
  const preferredMode: PreferredStudyMode = VALID_PREFERRED_MODES.has(
    obj.preferredMode as PreferredStudyMode
  )
    ? (obj.preferredMode as PreferredStudyMode)
    : 'balanced';
  const prioritySkill: PrioritySkillFocus = VALID_PRIORITY_SKILLS.has(
    obj.prioritySkill as PrioritySkillFocus
  )
    ? (obj.prioritySkill as PrioritySkillFocus)
    : 'all_round';
  const selfAssessedLevel: SelfAssessedLevel = VALID_SELF_LEVELS.has(
    obj.selfAssessedLevel as SelfAssessedLevel
  )
    ? (obj.selfAssessedLevel as SelfAssessedLevel)
    : 'unsure';
  return {
    preferredMode,
    prioritySkill,
    selfAssessedLevel,
    ...(typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? { updatedAt: obj.updatedAt.trim() }
      : {}),
  };
}

export function normalizeImportedWord(raw: Partial<WordItem>): WordItem | null {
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
