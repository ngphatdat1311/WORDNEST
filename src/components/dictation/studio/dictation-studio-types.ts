import type { RefObject } from 'react';
import {
  evaluatePerWordDictation,
  isDictationWordMatch,
  tokenizeSentence,
} from '@/lib/dictation-engine';
import type { VietsubEntry } from '@/lib/vietsub-cache';
import type { DictationLesson, DictationMode, TranscriptSegment } from '@/types/wordnest';
import type { YouTubePlayerErrorInfo } from './useYouTubeDictationPlayer';

export type DictationToken = ReturnType<typeof tokenizeSentence>[number];
export type PerWordEvalResult = ReturnType<typeof evaluatePerWordDictation>;

export type YTPlayer = import('@/types/window').WordNestYouTubePlayer;

export const SPEED_OPTIONS = [0.65, 0.75, 0.85, 1, 1.15, 1.25] as const;
export const PART_SIZE = 25;

export interface ScrambledChipItem {
  id: string;
  token: DictationToken;
}

export interface DictationPlayerStudioProps {
  lesson: DictationLesson;
  onBack: () => void;
  onUpdateSessionAudioSegments: (lessonId: string, segs: TranscriptSegment[]) => void;
  loadingAudio?: boolean;
}

export function formatSrtTimestamp(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const totalMs = Math.round(safe * 1000);
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function serializeSegmentsToSrt(segments: TranscriptSegment[]): string {
  return segments
    .map(
      (seg, i) =>
        `${i + 1}\n${formatSrtTimestamp(seg.start)} --> ${formatSrtTimestamp(seg.end)}\n${seg.text}`
    )
    .join('\n\n');
}

export function findNextEditableFullSlotIndex(
  tokens: DictationToken[],
  fromIdx: number,
  wordsSnapshot: string[]
): number | null {
  for (let i = fromIdx + 1; i < tokens.length; i++) {
    if (!isDictationWordMatch(wordsSnapshot[i] || '', tokens[i].normalized)) {
      return i;
    }
  }
  return null;
}

export function findPrevEditableFullSlotIndex(
  tokens: DictationToken[],
  fromIdx: number,
  wordsSnapshot: string[]
): number | null {
  for (let i = fromIdx - 1; i >= 0; i--) {
    if (!isDictationWordMatch(wordsSnapshot[i] || '', tokens[i].normalized)) {
      return i;
    }
  }
  return null;
}

export function computeSentenceAccuracy(params: {
  mode: DictationMode;
  blankCount: number;
  tokenCount: number;
  struggledCount: number;
  wrongTaps: number;
  overrideAccuracy?: number;
}): number {
  if (typeof params.overrideAccuracy === 'number') {
    return params.overrideAccuracy;
  }
  const totalTargets = Math.max(
    1,
    params.mode === 'blanks' ? params.blankCount : params.tokenCount
  );
  const penalties = params.struggledCount + params.wrongTaps;
  return Math.max(40, Math.round(((totalTargets - penalties) / totalTargets) * 100));
}

export interface DictationHeaderBarProps {
  lesson: DictationLesson;
  isAudioLesson: boolean;
  loadingAudio: boolean;
  segIndex: number;
  currentSeg: TranscriptSegment | undefined;
  compactVideo: boolean;
  focusMode: boolean;
  maskVideoSubtitles: boolean;
  suspectBrokenTranscript: boolean;
  studioLoadBusy: boolean;
  refreshingFull: boolean;
  aiTranscribing: boolean;
  studioLoadProgress: number;
  studioLoadStage: string;
  studioLoadElapsed: number;
  totalParts: number;
  activePart: number | 'all';
  isPlaying: boolean;
  autoLoop: boolean;
  autoAdvance: boolean;
  playbackRate: number;
  completedNow: boolean;
  revealed: boolean;
  geminiApiKey?: string;
  playerError?: YouTubePlayerErrorInfo | null;
  playerHostRef: RefObject<HTMLDivElement | null>;
  audioRef: RefObject<HTMLAudioElement | null>;
  onBack: () => void;
  onRetryLoadPlayer?: () => void;
  onSpeakCurrentSegmentTts?: () => void;
  onToggleMaskVideoSubtitles: () => void;
  onRefreshFullTranscript: () => void;
  onTriggerAiTranscribe: () => void;
  onShareLesson: () => void;
  onToggleFocusMode: () => void;
  onToggleCompactVideo: () => void;
  onToggleTranscriptDrawer: () => void;
  onOpenManualEdit: () => void;
  onCancelStudioLoad: () => void;
  onSelectPart: (part: number | 'all') => void;
  onAudioPlay: () => void;
  onAudioPause: () => void;
  onAudioEnded: () => void;
  onPrevSegment: () => void;
  onTogglePlayPause: () => void;
  onRewindTwoSeconds: () => void;
  onNextSegment: () => void;
  onToggleAutoLoop: () => void;
  onToggleAutoAdvance: () => void;
  onCyclePlaybackRate: () => void;
}

export interface DictationTypingAreaProps {
  lesson: DictationLesson;
  isAudioLesson: boolean;
  segIndex: number;
  currentSeg: TranscriptSegment | undefined;
  mode: DictationMode;
  tokens: DictationToken[];
  blankIndices: number[];
  scrambledChips: ScrambledChipItem[];
  savedWordNorms: Set<string>;
  completedIds: Set<string>;
  fullWords: string[];
  fullEval: PerWordEvalResult;
  activeFullIdx: number | null;
  imeGuardEnabled: boolean;
  /** Explicit Vietnamese IME recovery mode: Telex, VNI, or Off (UX-404) */
  imeMode: 'telex' | 'vni' | 'off';
  /** Toggle automatic focus advance on word match (UX-404) */
  autoJumpWord: boolean;
  struggledWords: string[];
  blankInputs: Record<number, string>;
  tappedChipIds: string[];
  wrongChipId: string | null;
  revealed: boolean;
  completedNow: boolean;
  showVi: boolean;
  showShadowing: boolean;
  playbackRate: number;
  isPlaying: boolean;
  aiTranscribing: boolean;
  viCacheReady: boolean;
  loadingVi: boolean;
  retranslatingAi: boolean;
  editingVi: boolean;
  editViDraft: string;
  currentViEntry: VietsubEntry | null;
  currentVi: string;
  onChangeMode: (mode: DictationMode) => void;
  onToggleImeGuard: () => void;
  onChangeImeMode: (mode: 'telex' | 'vni' | 'off') => void;
  onToggleAutoJumpWord: () => void;
  onReplayAudioSlow: () => void;
  onSetActiveFullIdx: (updater: number | null | ((cur: number | null) => number | null)) => void;
  onFullWordChange: (
    idx: number,
    rawVal: string,
    selectionStart?: number | null,
    inputEl?: HTMLInputElement | null,
    lastKey?: string | null
  ) => void;
  onBlankInputChange: (
    idx: number,
    rawVal: string,
    selectionStart?: number | null,
    inputEl?: HTMLInputElement | null,
    lastKey?: string | null
  ) => void;
  onChipTap: (chipId: string, tokenNormalized: string) => void;
  onFocusFullSlot: (targetIdx: number, caret?: 'start' | 'end') => void;
  onFindNextEditableFullSlot: (fromIdx: number, wordsSnapshot: string[]) => number | null;
  onFindPrevEditableFullSlot: (fromIdx: number, wordsSnapshot: string[]) => number | null;
  onPlaySegment: () => void;
  onTogglePlayPause: () => void;
  onRewindTwoSeconds: () => void;
  onNextSegment: () => void;
  onHint: () => void;
  onToggleReveal: () => void;
  onToggleVi: () => void;
  onToggleShadowing: () => void;
  onLookupWord: (word: string) => void;
  onTriggerAiTranscribe: () => void;
  onOpenManualModal: () => void;
  onChangeEditViDraft: (value: string) => void;
  onStartEditVi: () => void;
  onCancelEditVi: () => void;
  onSaveManualVi: () => void;
  onRetryVietsub: () => void;
  onRetranslateVietsubAi: () => void;
}

export interface DictationTranscriptDrawerProps {
  segments: TranscriptSegment[];
  activePart: number | 'all';
  partSize: number;
  segIndex: number;
  completedIds: Set<string>;
  progressPct: number;
  open: boolean;
  onClose: () => void;
  onSelectSegment: (originalIndex: number, seg: TranscriptSegment) => void;
}
