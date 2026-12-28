export type ExamTrack =
  | 'ielts_academic'
  | 'ielts_general'
  | 'toeic_lr'
  | 'toeic_sw'
  | 'communication';
export type ExamSkill = 'reading' | 'listening' | 'speaking' | 'writing';
export type ExamMode = 'tutor' | 'mock' | 'review';
export type ExamOrigin = 'official_book' | 'ai_generated';
export type AiExamTargetLevel = '450-550' | '600-700' | '750-850' | '850-990';

export type ExamQuestionType = 'mcq' | 'tfng' | 'gap_fill' | 'matching' | 'short_answer';

export interface AnchoredSentence {
  anchorId: string;
  text: string;
  vi?: string;
}

export interface ExamPassage {
  id: string;
  label: string;
  title: string;
  subtitle?: string;
  paragraphs: Array<{
    id: string;
    heading?: string;
    sentences: AnchoredSentence[];
  }>;
}

export interface ExamVocabItem {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  type: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase';
  level: 'easy' | 'medium' | 'hard';
  topicTag?: string;
  /** Question numbers in this exam where this vocabulary item actually appears */
  appearsInQuestions?: number[];
}

export interface ExamPreStructure {
  id: string;
  title: string;
  pattern: string;
  trapVi: string;
  example: string;
}

export interface ExamQuestion {
  id: string;
  number: number;
  partLabel: string;
  passageId?: string;
  type: ExamQuestionType;
  prompt: string;
  options?: Array<{ id: string; label: string; text: string }>;
  correctAnswer: string;
  acceptedAnswers?: string[];
  hasAnswerKey?: boolean;
  questionPage?: number;
  evidencePage?: number;
  evidenceAnchorId?: string;
  evidenceQuote?: string;
  trapQuote?: string;
  trapNoteVi?: string;
  audioScript?: string;
  audioUrl?: string;
  skillTags: string[];
  topicTag?: string;
  grammarTag?: string;
  vocabTags?: string[];
  partTipVi?: string;
  socraticHintVi: string;
  explanationVi: string;
  theoryTitle?: string;
  theoryFormula?: string;
  theoryExample?: string;
}

export interface PdfOverlayHighlight {
  id: string;
  page: number; // 1-indexed
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  color: 'gold' | 'green' | 'blue' | 'red';
  kind: 'highlight' | 'underline';
  source: 'student' | 'teacher';
  label?: string;
}

export interface StudentPdfHighlight {
  id: string;
  page: number; // 1-indexed
  rects: Array<{ x: number; y: number; w: number; h: number }>; // normalized 0..1 clamped inside page
  text?: string;
  note?: string;
  color: 'gold' | 'green' | 'red' | 'blue';
  createdAt: string;
}

export interface StudentActivitySnapshot {
  activePage: number;
  highlights: Array<{
    page: number;
    color: 'gold' | 'green' | 'red' | 'blue';
    text?: string;
    note?: string;
  }>;
  eliminatedOptions: string[];
  flaggedNumbers: number[];
  recentActions: string[];
}

export interface ExamPaper {
  id: string;
  track: ExamTrack;
  skill?: ExamSkill;
  audioUrl?: string;
  audioTracks?: Array<{ id: string; title: string; url: string }>;
  latexUrl?: string;
  coverImageUrl?: string;
  bookGroup?: string;
  testNumber?: number;
  transcriptPdfUrl?: string;
  transcriptTextUrl?: string;
  transcriptSegmentsUrl?: string;
  answerKeyPdfUrl?: string;
  sourceGroup?: string;
  examOrigin?: ExamOrigin;
  targetLevel?: AiExamTargetLevel;
  isLibraryDriveExam?: boolean;
  title: string;
  subtitle: string;
  badge: string;
  durationMin: number;
  levelLabel: string;
  description: string;
  pdfUrl?: string;
  answerKeyJsonUrl?: string;
  pdfStorageId?: string;
  pdfPageCount?: number;
  pdfIsScanned?: boolean;
  ocrPagesText?: Record<number, string>;
  latexSource?: string;
  isCustomPdf?: boolean;
  createdAt?: string;
  passages: ExamPassage[];
  questions: ExamQuestion[];
  vocabHighlights: ExamVocabItem[];
  topicTags?: string[];
  grammarTags?: string[];
  preExamStructures?: ExamPreStructure[];
}

export interface ExamMistakeRecord {
  id: string;
  examId: string;
  examTitle: string;
  track: ExamTrack;
  questionId: string;
  questionNumber: number;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  skillTags: string[];
  explanationVi: string;
  createdAt: string;
  /** How many times the learner answered this question correctly in follow-up practice */
  resolvedCorrectCount?: number;
  /** ISO timestamp once the learner has conquered this mistake (>= 2 correct follow-ups) */
  resolvedAt?: string;
}

export interface ExamAttemptSummary {
  id: string;
  examId: string;
  examTitle: string;
  track: ExamTrack;
  mode: 'tutor' | 'mock';
  correctCount: number;
  totalCount: number;
  answeredCount?: number;
  unkeyed?: boolean;
  scoreLabel: string; // e.g., "Band 7.5" or "TOEIC ~845"
  numericScore: number;
  durationSec: number;
  skillBreakdown: Record<string, { correct: number; total: number }>;
  completedAt: string;
}

export type TeacherPersonaId = 'mai' | 'minh' | 'alex';
export type TeacherVoiceId = 'namminh_vi' | 'hoaimy_vi' | 'andrew_multi' | 'brian_multi';
export type CompanionLevel = 'silent' | 'on_demand' | 'gentle' | 'active';
export type PedagogyStyle = 'socratic' | 'direct';
export type AvatarPlacement = 'follow' | 'pinned' | 'badge';
export type TutorBackendMode = 'auto' | 'antigravity_local' | 'local_openai' | 'gemini' | 'offline';
export type TutorSpeedProfile = 'fast' | 'deep';
export type ProactiveFrequency = 'low' | 'medium' | 'high';

export interface TeacherSettings {
  companionLevel: CompanionLevel;
  persona: TeacherPersonaId;
  voiceId?: TeacherVoiceId;
  tutorVoiceId?: string;
  voicePresetV28?: boolean;
  voicePresetV2113?: boolean;
  voicePresetV2135?: boolean;
  voicePresetV2136?: boolean;
  vieneuVoice?: string;
  voiceEnabled: boolean;
  /** Save Aoede TTS quota by auto-speaking only on Listening exams; Reading replies require 1-click speaker (UX-401) */
  aoedeSaveMode?: boolean;
  voiceRate: number; // 0.85..1.25
  autoAnnotate: boolean;
  avatarPlacement: AvatarPlacement;
  pedagogy: PedagogyStyle;
  proactiveFrequency: ProactiveFrequency;
  backendMode: TutorBackendMode;
  speedProfile: TutorSpeedProfile;
  localEndpoint: string; // e.g. http://127.0.0.1:41938 or http://127.0.0.1:11434/v1
  localModel: string; // optional model override for Ollama/LM Studio
}

export type AvatarEmotion =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'explaining'
  | 'encouraging'
  | 'celebrating';

export type TeachingAction =
  | { type: 'move_avatar'; anchorId: string; emotion?: AvatarEmotion }
  | { type: 'scroll_to'; anchorId: string }
  | {
      type: 'highlight';
      anchorId: string;
      quote: string;
      color: 'gold' | 'green' | 'blue' | 'red';
      label?: string;
    }
  | {
      type: 'underline';
      anchorId: string;
      quote: string;
      style?: 'solid' | 'wavy';
      color?: 'red' | 'accent' | 'blue';
    }
  | { type: 'circle'; anchorId: string; color?: 'green' | 'accent' }
  | { type: 'strikethrough'; anchorId: string }
  | {
      type: 'theory_card';
      anchorId: string;
      title: string;
      formula: string;
      example?: string;
    }
  | { type: 'speak'; text: string };

export interface PaperAnnotation {
  id: string;
  kind: 'highlight' | 'underline' | 'circle' | 'strikethrough';
  anchorId: string;
  quote?: string;
  color: 'gold' | 'green' | 'blue' | 'red' | 'accent';
  style?: 'solid' | 'wavy';
  label?: string;
}

export interface ActiveTheoryCard {
  id: string;
  anchorId: string;
  title: string;
  formula: string;
  example?: string;
}

export interface TutorChatMessage {
  id: string;
  role: 'student' | 'teacher';
  text: string;
  questionId?: string;
  spokenText?: string;
  replyChips?: string[];
  provider?: string;
  fallbackReason?: string;
  interrupted?: boolean;
  interruptedMessage?: string;
  latencyMs?: number;
  proactive?: boolean;
  createdAt: string;
}

export interface WordPaperAnnotation {
  id: string;
  kind: 'highlight' | 'bold' | 'underline' | 'strike' | 'note';
  color?: 'gold' | 'green' | 'red' | 'blue';
  text: string;
  note?: string;
  createdAt: string;
  /** Optional flat-text offset & surrounding snippet so replay lands on the exact occurrence */
  anchorOffset?: number;
  contextBefore?: string;
  contextAfter?: string;
}

export interface TutorConnectionStatus {
  checkedAt: string;
  activeProvider: 'antigravity_local' | 'local_openai' | 'gemini' | 'offline';
  antigravityBridgeReachable: boolean;
  antigravityCliInstalled: boolean;
  antigravitySdkInstalled: boolean;
  localOpenAiReachable: boolean;
  geminiConfigured: boolean;
  latencyMs: number | null;
  detailMessage: string;
}
