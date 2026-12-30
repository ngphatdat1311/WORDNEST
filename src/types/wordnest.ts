import type { ExamAttemptSummary, ExamMistakeRecord, TeacherSettings } from './exam';

export type WordType = 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'other';
export type WordLevel = 'easy' | 'medium' | 'hard';
export type LearnerLevel = 'beginner' | 'intermediate' | 'advanced';
export type StudyGoalTrack = 'foundation' | 'toeic_550' | 'toeic_750' | 'toeic_900' | 'ielts_65';
export type DailyStudyMinutes = 15 | 30 | 45;
export type PreferredStudyMode = 'guided_journey' | 'direct_exam' | 'balanced';
export type PrioritySkillFocus = 'listening' | 'vocab' | 'grammar_reading' | 'all_round';
export type SelfAssessedLevel = 'beginner' | 'elementary' | 'intermediate' | 'advanced' | 'unsure';

export interface LearningPreferences {
  preferredMode: PreferredStudyMode;
  prioritySkill: PrioritySkillFocus;
  selfAssessedLevel: SelfAssessedLevel;
  updatedAt?: string;
}

export interface PlacementProfile {
  score: number;
  total: number;
  listeningCorrect: number;
  listeningTotal: number;
  vocabCorrect: number;
  vocabTotal: number;
  grammarCorrect: number;
  grammarTotal: number;
  estimatedCefr: string;
  estimatedBandLabel: string;
  recommendedTrack: StudyGoalTrack;
  adviceVi: string;
  takenAt: string;
}

export type DailyMissionKey = 'vocab' | 'exam' | 'listening';

export type JourneyNodeKey = 'lesson' | 'listening' | 'practice' | 'boss';

export interface JourneyStageRecord {
  lessonDone?: boolean;
  listeningDone?: boolean;
  practiceDone?: boolean;
  bossCleared?: boolean;
  bossBestPct?: number; // 0..100
  bossStars?: 0 | 1 | 2 | 3;
  bossAttempts?: number;
  clearedAt?: string;
}

export interface JourneyProgressState {
  stages: Record<string, JourneyStageRecord>;
  xp: number;
  activeStageId?: string;
  /** Starting stage order (1..6) granted via placement test or selected goal track; earlier stages remain uncompleted unless actually cleared */
  entryStageOrder?: number;
}

export interface RoadmapProgressState {
  currentWeekByTrack: Partial<Record<StudyGoalTrack, number>>;
  completedWeeksByTrack: Partial<Record<StudyGoalTrack, number[]>>;
  dailyCompletedByDate: Record<string, DailyMissionKey[]>;
  journey?: JourneyProgressState;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';
export type DictationMode = 'tap' | 'blanks' | 'full';
export type NavTab =
  | 'home'
  | 'journey'
  | 'dictation'
  | 'exam'
  | 'flashcard'
  | 'quiz'
  | 'spelling'
  | 'game'
  | 'wordlist'
  | 'add'
  | 'progress'
  | 'messages'
  | 'admin';

export interface WordItem {
  id: string;
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  type: WordType;
  category: string;
  level: WordLevel;
  mastery: number; // 0..3
  known: number;
  seen: number;
  folderIds: string[];
  suspended?: boolean;
  addedAt?: string;
  updatedAt?: string; // ISO timestamp used for conflict-free 2-way sync merge
  // SRS / FSRS fields (compatible with WordNest v1 SM-2 & FSRS v5)
  srsDue?: string; // YYYY-MM-DD
  srsInterval?: number; // days
  srsEase?: number; // legacy SM-2 ease (kept for compatibility, default 2.5)
  srsReps?: number;
  srsLapses?: number; // times rated 'again' (used for leech detection)
  srsStability?: number; // FSRS memory stability S (days until R drops to 90%)
  srsDifficulty?: number; // FSRS card difficulty D in [1..10]
  srsLastReview?: string; // YYYY-MM-DD of last SRS review (for exact retrievability R)
  srsUpdatedAt?: string; // ISO timestamp of latest FSRS review mutation (LEARN-002)
  sourceVideoId?: string;
}

export interface FolderItem {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DeletedTombstone {
  kind: 'word' | 'folder' | 'lesson' | 'saved_exam' | 'exam_mistake' | 'sw_grading';
  id: string;
  key?: string; // normalized word text, youtubeId, savedExamId, or examId:questionId for cross-device matching
  deletedAt: string;
}

export interface TrashEntry {
  kind: 'word' | 'folder';
  deletedAt: string;
  data: WordItem | FolderItem;
  wordIds?: string[];
}

export interface StreakData {
  count: number;
  lastDate: string | null; // YYYY-MM-DD
  history: Record<string, number>; // YYYY-MM-DD -> activity count
  freezes?: number; // available Streak Freeze shields (starts at 1, +1 per 7-day milestone, max 3)
  frozenDates?: string[]; // dates automatically protected by Streak Freeze
}

export interface QuizStats {
  totalGames: number;
  totalQuestions: number;
  totalCorrect: number;
  bestScore: number; // 0..100
}

export interface AirCombatStats {
  gamesPlayed: number;
  bestScore: number;
  bestWave: number;
  bestWpm: number;
  totalDestroyed: number;
}

export type VietsubSource = 'youtube' | 'ai' | 'google' | 'mymemory' | 'manual';

export interface TranscriptSegment {
  id: string;
  start: number; // seconds
  end: number; // seconds
  text: string;
  vi?: string; // optional Vietnamese translation
  viSource?: VietsubSource; // provenance of Vietnamese translation
}

export interface DictationLesson {
  id: string;
  youtubeId: string;
  sourceType?: 'youtube' | 'audio';
  audioUrl?: string; // blob URL for uploaded local MP3/audio files
  accent?: 'US' | 'UK' | 'AU' | 'CA';
  title: string;
  channel: string;
  category: 'business' | 'shorts' | 'ted' | 'ielts' | 'daily' | 'music' | 'science' | 'custom';
  level: WordLevel;
  durationSec: number;
  thumbnail: string;
  description?: string;
  segments: TranscriptSegment[];
  segmentCount?: number;
  viewsCount?: number;
  viewsFormatted?: string;
  isCustom?: boolean;
  addedAt: string;
  updatedAt?: string;
}

export interface DictationLessonProgress {
  lessonId: string;
  completedSegmentIds: string[];
  lastSegmentIndex: number;
  lastPracticedAt: string;
  accuracySum: number;
  attempts: number;
}

export interface CloudSyncConfig {
  enabled: boolean;
  autoSync?: boolean;
  authMode?: 'account' | 'code';
  supabaseUrl: string;
  supabaseAnonKey: string;
  syncCode: string;
  userEmail?: string;
  userId?: string;
  accessToken?: string;
  refreshToken?: string;
  geminiApiKey?: string;
  lastSyncedAt: string | null;
}

export interface LookupResult {
  word: string;
  phonetic: string;
  audioUrl?: string;
  meaning: string;
  altMeanings: string[];
  type: WordType;
  examples: string[];
  exampleVi?: string;
  level: WordLevel;
  cefr?: string;
}

export interface SwGradingHistoryItem {
  id: string;
  skill: 'speaking' | 'writing';
  promptId: string;
  taskLabel: string;
  topic: string;
  questionOrPrompt: string;
  userSubmission: string;
  wordCount?: number;
  estimatedBand: number;
  criteria: {
    c1Label: string;
    c1: number;
    c2Label: string;
    c2: number;
    c3Label: string;
    c3: number;
    c4Label: string;
    c4: number;
  };
  mentorReplyVi: string;
  tipsOrStrengthsVi?: string[];
  fixes?: Array<{ original: string; upgraded: string; reasonVi: string }>;
  band8Upgrade?: string;
  followUpQuestion?: string;
  createdAt: string;
}

export interface WordNestBackupV1 {
  version?: number | string;
  exportedAt?: string;
  words: Partial<WordItem>[];
  folders?: FolderItem[];
  trash?: TrashEntry[];
  deletedItems?: DeletedTombstone[];
  streak?: StreakData;
  quizStats?: QuizStats;
  airCombatStats?: AirCombatStats;
  dailyGoal?: number;
  studyGoalTrack?: StudyGoalTrack;
  dailyMinutes?: DailyStudyMinutes;
  learningPreferences?: LearningPreferences | null;
  placementProfile?: PlacementProfile | null;
  roadmapProgress?: RoadmapProgressState;
  customLessons?: DictationLesson[];
  dictationProgress?: Record<string, DictationLessonProgress>;
  examHistory?: ExamAttemptSummary[];
  swGradingHistory?: SwGradingHistoryItem[];
  examMistakes?: ExamMistakeRecord[];
  savedExamIds?: string[];
  teacherSettings?: Partial<TeacherSettings>;
  seenTours?: Record<string, boolean>;
  starterChecklistDismissed?: boolean;
  onboardingCompleted?: boolean;
  learnerLevel?: LearnerLevel;
  settingsUpdatedAt?: string;
  /** Monotonic ISO timestamp of the latest explicit `resetLearningProgress()` so Cloud Sync never resurrects pre-reset progress */
  progressResetAt?: string;
  /** Synced unfinished exam drafts across devices (UX-304) */
  examDrafts?: Record<string, unknown>;
  /** Synced 6-game Vocab Arcade profile & scoreboard across devices (UX-304) */
  arcadeSync?: {
    profile?: Record<string, unknown>;
    scoreBoard?: Record<string, Record<string, unknown>>;
  };
}
