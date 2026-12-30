import type { ExamPaper } from './exam.ts';

export interface WordNestCapturedWordItem {
  word: string;
  pageUrl?: string;
  ts?: number;
  context?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  capturedAt?: string;
}

export interface WordNestUpdaterProgress {
  percent: number;
  transferredBytes: number;
  totalBytes: number;
  bytesPerSecond: number;
}

export interface WordNestUpdaterState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'installing'
    | 'downloaded'
    | 'up-to-date'
    | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  releaseDate?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  downloadUrl?: string;
  supportsInAppInstall: boolean;
  /** When true on Desktop app, user must install the latest update before continuing */
  mandatory?: boolean;
  installStrategy?: 'electron-updater-silent' | 'linux-deb-pkexec' | 'darwin-zip-swap' | 'external';
  installHint?: string;
  progress?: WordNestUpdaterProgress;
  error?: string;
  manual?: boolean;
}

export interface WordNestDesktopStorageBridge {
  getItemSync: (key: string) => string | null;
  setItemSync?: (key: string, value: string) => boolean;
  setItem: (key: string, value: string) => Promise<boolean>;
  removeItem: (key: string) => Promise<boolean>;
}

export interface WordNestDesktopAccountBridge {
  beginSessionPurgeSync?: () => boolean;
  setActivePartition: (uidHash: string) => Promise<{ ok: boolean; uidHash?: string; error?: string }>;
  lockActivePartition: (opts?: {
    purgeSecrets?: boolean;
    purgePaidPacks?: boolean;
  }) => Promise<{ ok: boolean; locked?: boolean; error?: string }>;
  deleteUserPartition: (opts: {
    uidHash?: string;
    confirmDelete: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  getActivePartition: () => Promise<{ uidHash: string | null; locked: boolean } | null>;
  clearSessionHttpCache: () => Promise<{ ok: boolean; skipped?: boolean; error?: string }>;
}

export interface WordNestLegacyQuarantineSummary {
  wordCount: number;
  pdfCount: number;
  hasSecretsFile: boolean;
  totalFiles: number;
  totalBytes: number;
}

export interface WordNestLegacyQuarantineStatus {
  hasQuarantinedData: boolean;
  phase: string;
  dismissed: boolean;
  summary: WordNestLegacyQuarantineSummary;
}

export interface WordNestDesktopLegacyQuarantineBridge {
  getStatus: () => Promise<WordNestLegacyQuarantineStatus | null>;
  claim: (opts: {
    confirmedOwnerIdentifier: string;
    includeSecrets?: boolean;
    conflictPolicy?: 'abort' | 'non_destructive_merge';
  }) => Promise<{
    ok: boolean;
    phase?: string;
    code?: string;
    conflictingRelPaths?: string[];
    claimedFiles?: number;
    skippedFiles?: number;
    mergedImportPaths?: string[];
    error?: string;
  }>;
  dismiss: () => Promise<{ ok: boolean; error?: string }>;
  deletePermanent: (opts: {
    confirmed: boolean;
    confirmPhrase: string;
  }) => Promise<{ ok: boolean; phase?: string; code?: string; error?: string }>;
}

export interface WordNestDesktopExtensionBridge {
  drainPending?: () => Promise<WordNestCapturedWordItem[]>;
  getPairingToken?: () => Promise<string>;
  onCapture?: (cb: (item: WordNestCapturedWordItem) => void) => () => void;
}

export interface WordNestDesktopUpdaterBridge {
  getVersion?: () => Promise<string>;
  getState?: () => Promise<WordNestUpdaterState | null>;
  checkForUpdates?: () => Promise<WordNestUpdaterState | null>;
  downloadAndInstall?: () => Promise<{ ok: boolean; error?: string }>;
  installNow?: () => Promise<{ ok: boolean }>;
  openDownload?: () => Promise<{ ok: boolean; url?: string; error?: string }>;
  onStatus?: (cb: (state: WordNestUpdaterState) => void) => () => void;
}

export interface WordNestDesktopPdfExamsBridge {
  list: () => Promise<ExamPaper[]>;
  save: (paper: ExamPaper, bytes: Uint8Array) => Promise<{ ok: boolean; error?: string }>;
  loadBytes: (storageId: string) => Promise<Uint8Array | null>;
  remove: (examId: string, storageId?: string) => Promise<{ ok: boolean }>;
  updateMeta: (
    examId: string,
    patch: { latexSource?: string; ocrPageNumber?: number; ocrText?: string }
  ) => Promise<{ ok: boolean }>;
}

export interface WordNestDesktopTutorBridge {
  detect?: () => Promise<unknown>;
  startBridge?: () => Promise<unknown>;
  stopBridge?: () => Promise<unknown>;
}

export interface WordNestDesktopVaultBridge {
  getStatus: () => Promise<Record<string, unknown> | null>;
  pickDir: () => Promise<{ canceled: boolean; path?: string; error?: string }>;
  setup: (opts: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  backupNow: () => Promise<{ ok: boolean; error?: string }>;
  unlock: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  relock: () => Promise<{ ok: boolean; error?: string }>;
  restore: (opts: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  openFolder: () => Promise<{ ok: boolean; error?: string }>;
}

export interface WordNestDesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  storage?: WordNestDesktopStorageBridge;
  vault?: WordNestDesktopVaultBridge;
  account?: WordNestDesktopAccountBridge;
  legacyQuarantine?: WordNestDesktopLegacyQuarantineBridge;
  extension?: WordNestDesktopExtensionBridge;
  updater?: WordNestDesktopUpdaterBridge;
  pdfExams?: WordNestDesktopPdfExamsBridge;
  tutor?: WordNestDesktopTutorBridge;
}

export interface WordNestSpeechRecognitionEvent {
  results: ArrayLike<{
    isFinal?: boolean;
    [index: number]: { transcript: string };
  }>;
}

export interface WordNestSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: WordNestSpeechRecognitionEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type WordNestSpeechRecognitionCtor = new () => WordNestSpeechRecognitionInstance;

export interface WordNestYouTubePlayer {
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

export interface WordNestYouTubeNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: WordNestYouTubePlayer }) => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number; target?: WordNestYouTubePlayer }) => void;
      };
    }
  ) => WordNestYouTubePlayer;
  PlayerState?: { PLAYING: number; PAUSED: number; ENDED: number };
}

declare global {
  interface Window {
    wordnestDesktop?: WordNestDesktopBridge;
    webkitAudioContext?: typeof AudioContext;
    SpeechRecognition?: WordNestSpeechRecognitionCtor;
    webkitSpeechRecognition?: WordNestSpeechRecognitionCtor;
    YT?: WordNestYouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export {};
