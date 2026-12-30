'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  GraduationCap,
  Headphones,
  Loader2,
  Lock,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { isQuestionAnswerCorrect } from '@/lib/exam-catalog';
import { resolveMediaUrl } from '@/lib/media-url';
import { canViewStaticExplanation, type EffectivePlanTier } from '@/lib/plan-entitlements';
import {
  claimAudioChannel,
  isAbortPlaybackError,
  isAutoplayBlockedError,
  releaseAudioChannel,
} from '@/lib/audio-coordinator';
import { speakEnglish } from '@/lib/speech';
import {
  computeUnifiedTimeline,
  formatAudioClock,
  groupTracksIntoUnifiedTests,
  resolveGlobalSeek,
} from '@/lib/unified-exam-audio';
import type { ExamMode, ExamQuestion, PaperAnnotation } from '@/types/exam';

let activeMiniListeningAudio: HTMLAudioElement | null = null;

export function stopMiniListeningQuestionAudio(): void {
  if (!activeMiniListeningAudio) return;
  try {
    activeMiniListeningAudio.pause();
    activeMiniListeningAudio.currentTime = 0;
  } catch {
    // ignore cleanup error
  }
  activeMiniListeningAudio = null;
  releaseAudioChannel('exam_audio');
}

function playMiniListeningQuestionAudio(audioUrl: string | undefined, script: string): void {
  stopMiniListeningQuestionAudio();
  if (audioUrl && typeof Audio !== 'undefined') {
    try {
      const el = new Audio(audioUrl);
      activeMiniListeningAudio = el;
      claimAudioChannel('exam_audio', stopMiniListeningQuestionAudio);
      el.onended = () => {
        if (activeMiniListeningAudio === el) {
          activeMiniListeningAudio = null;
          releaseAudioChannel('exam_audio');
        }
      };
      el.onerror = () => {
        if (activeMiniListeningAudio === el) {
          activeMiniListeningAudio = null;
          releaseAudioChannel('exam_audio');
        }
      };
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          stopMiniListeningQuestionAudio();
          speakEnglish(script, 0.95);
        });
      }
      return;
    } catch {
      stopMiniListeningQuestionAudio();
      // fall through to browser speech
    }
  }
  speakEnglish(script, 0.95);
}

export interface InteractiveExamControls {
  questions: ExamQuestion[];
  answers: Record<string, string>;
  mode: ExamMode;
  activeQIndex: number;
  userStruckOpts: Record<string, boolean>;
  flagged: Record<string, boolean>;
  annotations: PaperAnnotation[];
  activePlanTier?: EffectivePlanTier;
  isCustomExam?: boolean;
  isListening?: boolean;
  examTitle?: string;
  audioUrl?: string;
  audioTracks?: Array<{ id: string; title: string; url: string }>;
  transcriptPdfUrl?: string;
  answerKeyPdfUrl?: string;
  /** Exact or estimated per-question timestamp ranges for Listening jump-to-question speaker buttons */
  questionAudioMap?: Record<number, { startSec: number; endSec: number; estimated?: boolean }>;
  /** Timed transcript segments loaded from JSON for the Script drawer (omitted in Mock mode) */
  timedSegments?: Array<{
    qStart: number;
    qEnd: number;
    part?: string | number;
    startSec: number;
    endSec: number;
    text: string;
  }>;
  /** Imperative seek/play request triggered when learner clicks a question's speaker button */
  audioSeekRequest?: {
    seq: number;
    startSec: number;
    endSec?: number;
    questionNumber: number;
    autoPlay: boolean;
    seekOnly?: boolean;
  } | null;
  /** Question number currently being played (or null if paused) */
  playingQuestionNumber?: number | null;
  onPlayQuestionAudio?: (questionNumber: number) => void;
  onOpenUpgrade?: () => void;
  onAudioPlayStateChange?: (playing: boolean) => void;
  onAudioTimeUpdate?: (info: {
    trackTitle: string;
    currentSec: number;
    durationSec: number;
    segmentUrl?: string;
    testIndex?: number;
  }) => void;
  onSelectQuestion: (idx: number) => void;
  onSelectAnswer: (idx: number, q: ExamQuestion, val: string) => void;
  onGapDraftChange: (idx: number, q: ExamQuestion, val: string) => void;
  onToggleStrike: (q: ExamQuestion, optId: string, optLabel: string) => void;
  onToggleFlag: (q: ExamQuestion) => void;
  onAskTeacherQuestion: (idx: number, q: ExamQuestion) => void;
}

interface InlineQuestionAnswerControlsProps {
  question: ExamQuestion;
  qIndex: number;
  controls: InteractiveExamControls;
}

function areQuestionOptionsEqual(
  a?: ExamQuestion['options'],
  b?: ExamQuestion['options']
): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].label !== b[i].label || a[i].text !== b[i].text) {
      return false;
    }
  }
  return true;
}

function areQuestionAnnotationsEqual(
  prevAnns: PaperAnnotation[],
  nextAnns: PaperAnnotation[],
  questionId: string
): boolean {
  if (prevAnns === nextAnns) return true;
  const prefix = `q_${questionId}_opt_`;
  const prevMatch = prevAnns.filter(
    (a) => (a.kind === 'circle' || a.kind === 'strikethrough') && a.anchorId.startsWith(prefix)
  );
  const nextMatch = nextAnns.filter(
    (a) => (a.kind === 'circle' || a.kind === 'strikethrough') && a.anchorId.startsWith(prefix)
  );
  if (prevMatch.length !== nextMatch.length) return false;
  for (let i = 0; i < prevMatch.length; i++) {
    if (prevMatch[i].kind !== nextMatch[i].kind || prevMatch[i].anchorId !== nextMatch[i].anchorId) {
      return false;
    }
  }
  return true;
}

function areInlineQuestionControlsEqual(
  prev: InlineQuestionAnswerControlsProps,
  next: InlineQuestionAnswerControlsProps
): boolean {
  if (prev.qIndex !== next.qIndex) return false;

  const pq = prev.question;
  const nq = next.question;
  if (
    pq.id !== nq.id ||
    pq.number !== nq.number ||
    pq.type !== nq.type ||
    pq.correctAnswer !== nq.correctAnswer ||
    pq.hasAnswerKey !== nq.hasAnswerKey ||
    pq.audioScript !== nq.audioScript ||
    pq.audioUrl !== nq.audioUrl ||
    pq.explanationVi !== nq.explanationVi ||
    pq.theoryTitle !== nq.theoryTitle ||
    pq.theoryFormula !== nq.theoryFormula ||
    pq.trapNoteVi !== nq.trapNoteVi ||
    pq.topicTag !== nq.topicTag ||
    pq.grammarTag !== nq.grammarTag ||
    !areQuestionOptionsEqual(pq.options, nq.options)
  ) {
    return false;
  }

  const pc = prev.controls;
  const nc = next.controls;
  if (pc === nc) return true;

  if (
    pc.mode !== nc.mode ||
    pc.activePlanTier !== nc.activePlanTier ||
    pc.isCustomExam !== nc.isCustomExam ||
    pc.isListening !== nc.isListening ||
    pc.audioUrl !== nc.audioUrl ||
    pc.audioTracks !== nc.audioTracks ||
    (pc.activeQIndex === prev.qIndex) !== (nc.activeQIndex === next.qIndex) ||
    (pc.answers[pq.id] || '') !== (nc.answers[nq.id] || '') ||
    Boolean(pc.flagged[pq.id]) !== Boolean(nc.flagged[nq.id]) ||
    (pc.playingQuestionNumber === pq.number) !== (nc.playingQuestionNumber === nq.number) ||
    pc.questionAudioMap?.[pq.number] !== nc.questionAudioMap?.[nq.number]
  ) {
    return false;
  }

  // Check struck options ONLY for this question
  if (pc.userStruckOpts !== nc.userStruckOpts) {
    const optIds = (nq.options || [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }]).map(
      (o) => o.id
    );
    for (const optId of optIds) {
      const k = `${nq.id}_${optId}`;
      if (Boolean(pc.userStruckOpts[k]) !== Boolean(nc.userStruckOpts[k])) {
        return false;
      }
    }
  }

  if (!areQuestionAnnotationsEqual(pc.annotations, nc.annotations, nq.id)) {
    return false;
  }

  return (
    pc.onSelectQuestion === nc.onSelectQuestion &&
    pc.onSelectAnswer === nc.onSelectAnswer &&
    pc.onGapDraftChange === nc.onGapDraftChange &&
    pc.onToggleStrike === nc.onToggleStrike &&
    pc.onToggleFlag === nc.onToggleFlag &&
    pc.onAskTeacherQuestion === nc.onAskTeacherQuestion &&
    pc.onPlayQuestionAudio === nc.onPlayQuestionAudio
  );
}

/**
 * Compact interactive answer controls rendered DIRECTLY inside each question on the Word/LaTeX paper.
 * Tagged with data-wn-ui="true" so DOM text-highlight TreeWalkers skip these buttons cleanly.
 * Wrapped in React.memo with per-question comparison (T9-04) so answering 1 question does not re-render 100-200 siblings.
 */
export const InlineQuestionAnswerControls = React.memo(function InlineQuestionAnswerControls({
  question,
  qIndex,
  controls,
}: InlineQuestionAnswerControlsProps) {
  const {
    answers,
    mode,
    activeQIndex,
    userStruckOpts,
    flagged,
    annotations,
    onSelectQuestion,
    onSelectAnswer,
    onGapDraftChange,
    onToggleStrike,
    onToggleFlag,
    onAskTeacherQuestion,
  } = controls;

  const [showQuickExplanation, setShowQuickExplanation] = useState(false);

  const userVal = answers[question.id] || '';
  const isActive = activeQIndex === qIndex;
  const hasKey = question.hasAnswerKey !== false && Boolean(question.correctAnswer.trim());
  const isCorrect =
    mode === 'review' && hasKey ? isQuestionAnswerCorrect(question, userVal) : null;
  const isFlagged = Boolean(flagged[question.id]);
  const explGate = canViewStaticExplanation(controls.activePlanTier || 'free', qIndex + 1, {
    isCustomExam: controls.isCustomExam,
  });
  const hasStaticExplanation = Boolean(
    question.explanationVi?.trim() || question.theoryFormula?.trim() || question.trapNoteVi?.trim()
  );
  const canToggleQuickExplain = hasStaticExplanation || !explGate.allowed;
  const explanationVisible =
    explGate.allowed &&
    hasStaticExplanation &&
    (mode === 'review' || (mode === 'tutor' && showQuickExplanation));
  const lockedExplanationVisible =
    !explGate.allowed && (mode === 'review' || (mode === 'tutor' && showQuickExplanation));

  return (
    <div
      data-wn-ui="true"
      onClick={(e) => {
        e.stopPropagation();
        onSelectQuestion(qIndex);
      }}
      className="mt-2 mb-1 px-2.5 py-2 rounded-xl border font-sans flex flex-wrap items-center justify-between gap-2 select-none transition-colors"
      style={{
        borderColor: isActive
          ? 'rgba(30, 86, 72, 0.45)'
          : isCorrect === true
            ? 'rgba(22, 163, 74, 0.4)'
            : isCorrect === false
              ? 'rgba(220, 38, 38, 0.4)'
              : '#E5E7EB',
        backgroundColor: isActive
          ? 'rgba(30, 86, 72, 0.06)'
          : isCorrect === true
            ? 'rgba(22, 163, 74, 0.05)'
            : isCorrect === false
              ? 'rgba(220, 38, 38, 0.05)'
              : '#F9FAFB',
      }}
    >
      <div className="flex items-center gap-1.5 flex-wrap">
        {question.audioScript && (
          <button
            type="button"
            data-testid={`btn-mini-listening-play-${question.number}`}
            onClick={(e) => {
              e.stopPropagation();
              playMiniListeningQuestionAudio(question.audioUrl, question.audioScript!);
            }}
            data-audio-src={question.audioUrl || ''}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--blue)' }}
            aria-label={`Nghe câu hỏi ${question.number}`}
            title={`Nghe câu hỏi ${question.number}`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Nghe câu hỏi
          </button>
        )}

        {question.type === 'gap_fill' ? (
          <input
            type="text"
            value={userVal}
            disabled={mode === 'review'}
            onFocus={() => onSelectQuestion(qIndex)}
            onChange={(e) => onGapDraftChange(qIndex, question, e.target.value)}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v) onSelectAnswer(qIndex, question, v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const v = e.currentTarget.value.trim();
                if (v) onSelectAnswer(qIndex, question, v);
              }
            }}
            placeholder={`Nhập đáp án câu ${question.number}...`}
            className="h-8 w-52 px-2.5 rounded-lg border text-xs font-semibold outline-none bg-white text-neutral-900"
            style={{ borderColor: isActive ? 'var(--accent)' : '#D1D5DB' }}
          />
        ) : question.type === 'tfng' ? (
          (['TRUE', 'FALSE', 'NOT GIVEN'] as const).map((optId) => {
            const selected = userVal === optId;
            const optAnchor = `q_${question.id}_opt_${optId}`;
            const aiCircled = annotations.some(
              (a) => a.kind === 'circle' && a.anchorId === optAnchor
            );
            const isRightOpt = mode === 'review' && hasKey && question.correctAnswer === optId;
            const isWrongPick =
              mode === 'review' && hasKey && selected && question.correctAnswer !== optId;

            return (
              <button
                key={optId}
                type="button"
                disabled={mode === 'review'}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnswer(qIndex, question, optId);
                }}
                className="px-3 min-h-[40px] sm:min-h-0 sm:h-8 rounded-lg text-[11px] font-bold border transition-all cursor-pointer active:scale-[0.97]"
                style={{
                  borderColor:
                    isRightOpt || aiCircled
                      ? '#16A34A'
                      : isWrongPick
                        ? '#DC2626'
                        : selected
                          ? 'var(--accent)'
                          : '#D1D5DB',
                  backgroundColor: isRightOpt
                    ? '#16A34A'
                    : isWrongPick
                      ? '#DC2626'
                      : selected
                        ? 'var(--accent)'
                        : '#FFFFFF',
                  color: isRightOpt || isWrongPick || selected ? '#FFFFFF' : '#1F2937',
                }}
              >
                {optId}
              </button>
            );
          })
        ) : (() => {
          const opts =
            question.options || [
              { id: 'A', label: 'A', text: 'A' },
              { id: 'B', label: 'B', text: 'B' },
              { id: 'C', label: 'C', text: 'C' },
              { id: 'D', label: 'D', text: 'D' },
            ];
          const hasFullText = opts.some(
            (o) => o.text && o.text.trim() !== o.label && !/^\([A-D]\)\s*Listen/i.test(o.text)
          );
          return (
            <div className={hasFullText ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full' : 'flex items-center gap-1.5 flex-wrap'}>
              {opts.map((opt) => {
                const selected = userVal === opt.id;
                const strikeKey = `${question.id}_${opt.id}`;
                const optAnchor = `q_${question.id}_opt_${opt.id}`;
                const aiStruck = annotations.some(
                  (a) => a.kind === 'strikethrough' && a.anchorId === optAnchor
                );
                const aiCircled = annotations.some(
                  (a) => a.kind === 'circle' && a.anchorId === optAnchor
                );
                const isStruck = Boolean(userStruckOpts[strikeKey]) || aiStruck;
                const isRightOpt = mode === 'review' && hasKey && question.correctAnswer === opt.id;
                const isWrongPick =
                  mode === 'review' && hasKey && selected && question.correctAnswer !== opt.id;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={mode === 'review'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.shiftKey) {
                        onToggleStrike(question, opt.id, opt.label);
                      } else {
                        onSelectAnswer(qIndex, question, opt.id);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleStrike(question, opt.id, opt.label);
                    }}
                    title="Bấm chọn đáp án · Chuột phải hoặc Shift+Click để gạch loại"
                    className={`${
                      hasFullText
                        ? 'px-3 py-2 min-h-[44px] sm:min-h-[40px] text-left flex items-center gap-2 text-[13px]'
                        : 'min-w-[44px] min-h-[40px] sm:min-w-[40px] sm:min-h-[36px] px-3 text-[13px] justify-center inline-flex items-center'
                    } rounded-lg font-medium border transition-all cursor-pointer active:scale-[0.98] ${
                      isStruck ? 'line-through opacity-40' : ''
                    }`}
                    style={{
                      borderColor:
                        isRightOpt || aiCircled
                          ? '#16A34A'
                          : isWrongPick
                            ? '#DC2626'
                            : selected
                              ? 'var(--accent)'
                              : '#D1D5DB',
                      backgroundColor: isRightOpt
                        ? '#16A34A'
                        : isWrongPick
                          ? '#DC2626'
                          : selected
                            ? 'var(--accent)'
                            : '#FFFFFF',
                      color: isRightOpt || isWrongPick || selected ? '#FFFFFF' : '#1F2937',
                    }}
                  >
                    <span className="font-bold shrink-0">{opt.label}</span>
                    {hasFullText && <span className="leading-snug">{opt.text}</span>}
                  </button>
                );
              })}
            </div>
          );
        })()}

        {mode === 'review' && hasKey && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold ml-1">
            {isCorrect ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                <span style={{ color: 'var(--green-text)' }}>Đúng</span>
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5" style={{ color: 'var(--red-text)' }} />
                <span style={{ color: 'var(--red-text)' }}>
                  Đáp án: <strong style={{ color: 'var(--green-text)' }}>{question.correctAnswer}</strong>
                </span>
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {controls.isListening &&
          mode !== 'mock' &&
          controls.onPlayQuestionAudio &&
          (controls.audioUrl || (controls.audioTracks && controls.audioTracks.length > 0)) &&
          (() => {
            const cue = controls.questionAudioMap?.[question.number];
            if (!cue) return null;
            const isThisPlaying = controls.playingQuestionNumber === question.number;
            return (
              <button
                type="button"
                data-question-audio-btn={question.number}
                onClick={(e) => {
                  e.stopPropagation();
                  controls.onPlayQuestionAudio?.(question.number);
                }}
                className="w-10 h-10 min-w-[40px] min-h-[40px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer shrink-0 hover:opacity-85"
                style={{
                  borderColor: isThisPlaying ? 'var(--accent)' : '#E2E8F0',
                  backgroundColor: isThisPlaying ? 'var(--accent)' : '#FFFFFF',
                  color: isThisPlaying ? '#FFFFFF' : 'var(--accent)',
                }}
                aria-label={
                  isThisPlaying
                    ? `Tạm dừng Câu ${question.number}`
                    : cue.estimated
                      ? `Nhảy tới khoảng Câu ${question.number} (~${formatAudioClock(cue.startSec)})`
                      : `Nghe Câu ${question.number} (${formatAudioClock(cue.startSec)})`
                }
                title={
                  isThisPlaying
                    ? `Tạm dừng Câu ${question.number}`
                    : cue.estimated
                      ? `Nhảy tới khoảng Câu ${question.number} (~${formatAudioClock(cue.startSec)})`
                      : `Nghe Câu ${question.number} (${formatAudioClock(cue.startSec)})`
                }
              >
                {isThisPlaying ? (
                  <Pause className="w-3.5 h-3.5 animate-pulse" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            );
          })()}
        {mode !== 'review' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFlag(question);
            }}
            className="inline-flex items-center justify-center gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-semibold hover:opacity-80 cursor-pointer"
            style={{
              color: isFlagged ? '#D97706' : '#6B7280',
              backgroundColor: isFlagged ? 'rgba(245,158,11,0.14)' : 'transparent',
            }}
            title="Cắm cờ câu phân vân"
          >
            <Flag className="w-3 h-3" />
          </button>
        )}
        {mode === 'tutor' && canToggleQuickExplain && (
          <button
            type="button"
            data-testid={`btn-quick-explain-${question.number}`}
            onClick={(e) => {
              e.stopPropagation();
              setShowQuickExplanation((v) => !v);
            }}
            className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
            style={{
              borderColor: showQuickExplanation ? 'var(--accent)' : '#D1D5DB',
              backgroundColor: showQuickExplanation ? 'var(--accent-soft)' : '#FFFFFF',
              color: explGate.allowed ? 'var(--accent-text)' : '#6B7280',
            }}
            title={
              explGate.allowed
                ? 'Xem lời giải nhanh tiếng Việt & bẫy đề (không tốn lượt AI)'
                : `Lời giải từ câu ${explGate.freePreviewLimit + 1} yêu cầu gói Tự Học trở lên`
            }
          >
            {explGate.allowed ? <BookOpen className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {showQuickExplanation ? 'Ẩn giải thích' : 'Giải thích'}
          </button>
        )}
        {mode !== 'mock' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAskTeacherQuestion(qIndex, question);
            }}
            className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--teal-text)' }}
            title={`Hỏi Cô My giải thích & gạch đề Câu ${question.number}`}
          >
            <GraduationCap className="w-3 h-3" />
            Hỏi Cô My
          </button>
        )}
      </div>

      {/* Locked upgrade prompt for Free tier questions > 15 (NEVER renders real explanation text into DOM) */}
      {lockedExplanationVisible && (
        <div
          data-testid={`static-explanation-locked-${question.number}`}
          className="w-full mt-1.5 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: 'var(--text2)' }}>
            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              Lời giải chi tiết từ câu {explGate.freePreviewLimit + 1} mở từ gói Tự Học (149k/năm).
            </span>
          </div>
          {controls.onOpenUpgrade ? (
            <button
              type="button"
              onClick={controls.onOpenUpgrade}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Mở khóa ngay tại đây →
            </button>
          ) : (
            <Link
              href="/bang-gia"
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Xem gói nâng cấp →
            </Link>
          )}
        </div>
      )}

      {/* Revealed Mini-Listening spoken script once submitted (review) or explanation is opened */}
      {question.audioScript && (mode === 'review' || explanationVisible) && (
        <div
          data-testid={`mini-listening-script-${question.number}`}
          className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] leading-relaxed select-text"
          style={{
            borderColor: '#BFDBFE',
            backgroundColor: '#EFF6FF',
            color: '#1E3A8A',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <strong className="font-bold">Lời thoại câu hỏi:</strong> &ldquo;{question.audioScript}&rdquo;
        </div>
      )}

      {/* Tier-1 Static Vietnamese Explanation + Formula + Trap Note (hidden on >=lg when right-rail QuickExplanationCard is already showing this active answered/reviewed question to prevent duplicate blocks) */}
      {explanationVisible && (
        <div
          data-testid={`static-explanation-${question.number}`}
          className={`w-full mt-1.5 pt-2 border-t text-xs space-y-1.5 select-text ${
            isActive && (Boolean(userVal) || mode === 'review') ? 'lg:hidden' : ''
          }`}
          style={{ borderColor: '#E5E7EB', color: '#1F2937' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            {hasKey && (
              <span
                className="px-2 py-0.5 rounded-md text-[10.5px] font-bold"
                style={{ backgroundColor: '#DCFCE7', color: '#166534' }}
              >
                Đáp án: {question.correctAnswer}
              </span>
            )}
            {question.topicTag && (
              <span
                className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold"
                style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8' }}
              >
                {question.topicTag}
              </span>
            )}
            {question.grammarTag && (
              <span
                className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold"
                style={{ backgroundColor: '#F3E8FF', color: '#6D28D9' }}
              >
                {question.grammarTag}
              </span>
            )}
          </div>
          {question.explanationVi && (
            <p className="leading-relaxed text-[12px]">
              <strong style={{ color: 'var(--green-text)' }}>Giải thích:</strong> {question.explanationVi}
            </p>
          )}
          {(question.theoryTitle || question.theoryFormula) && (
            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              {question.theoryTitle && (
                <div className="font-bold" style={{ color: 'var(--text)' }}>
                  {question.theoryTitle}
                </div>
              )}
              {question.theoryFormula && (
                <div className="font-mono mt-0.5" style={{ color: 'var(--accent-text)' }}>
                  {question.theoryFormula}
                </div>
              )}
            </div>
          )}
          {question.trapNoteVi && (
            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug flex items-start gap-1.5"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'var(--amber-border)',
                color: 'var(--amber-text)',
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
              <span>
                <strong>Bẫy đề:</strong> {question.trapNoteVi}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}, areInlineQuestionControlsEqual);

/**
 * Continuous Listening Audio Bar — streams full authentic MP3 tracks back-to-back without interrupting,
 * supports playback speed, track switching, and reports live timestamp to Cô My!
 */
export function ListeningAudioBar({
  controls,
  showTranscript,
  onToggleTranscript,
}: {
  controls: InteractiveExamControls;
  showTranscript?: boolean;
  onToggleTranscript?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoPlayNextRef = useRef(false);
  const pendingSeekSecRef = useRef<number | null>(null);
  const [rate, setRate] = useState(1.0);
  const [muted, setMuted] = useState(false);
  const [testIdx, setTestIdx] = useState(0);
  const [segIdx, setSegIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [localCurrentSec, setLocalCurrentSec] = useState(0);
  const [knownDurations, setKnownDurations] = useState<Record<number, number>>({});
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const unifiedTests = useMemo(() => {
    const rawTracks =
      controls.audioTracks && controls.audioTracks.length > 0
        ? controls.audioTracks.map((t) => ({
            ...t,
            url: resolveMediaUrl(t.url) || t.url,
          }))
        : controls.audioUrl
          ? [{ id: 'main', title: 'Full Audio', url: resolveMediaUrl(controls.audioUrl) || controls.audioUrl }]
          : [];
    return groupTracksIntoUnifiedTests(rawTracks, 'Full Audio');
  }, [controls.audioTracks, controls.audioUrl]);

  const safeTestIdx = Math.min(testIdx, Math.max(0, unifiedTests.length - 1));
  const activeTest = unifiedTests[safeTestIdx];
  const segments = useMemo(() => activeTest?.segments || [], [activeTest]);
  const safeSegIdx = Math.min(segIdx, Math.max(0, segments.length - 1));
  const activeSegment = segments[safeSegIdx];
  const nextSegment = safeSegIdx + 1 < segments.length ? segments[safeSegIdx + 1] : null;
  const isMergedStream = segments.length > 1;
  const effectiveSegmentSrc = activeSegment
    ? retryNonce > 0
      ? (() => {
          const [baseUrl, hashPart] = activeSegment.url.split('#');
          const sep = baseUrl.includes('?') ? '&' : '?';
          return `${baseUrl}${sep}retry=${retryNonce}${hashPart !== undefined ? `#${hashPart}` : ''}`;
        })()
      : activeSegment.url
    : '';

  const timeline = useMemo(
    () =>
      computeUnifiedTimeline(
        knownDurations,
        segments.length,
        segments.length >= 40 ? 48 : segments.length >= 4 ? 660 : 2700
      ),
    [knownDurations, segments.length]
  );

  const globalCurrentSec = (timeline.offsets[safeSegIdx] || 0) + localCurrentSec;
  const globalDurationSec = Math.max(timeline.totalSec, globalCurrentSec, 1);

  const applyPendingSeekIfReady = useCallback((el: HTMLAudioElement) => {
    if (pendingSeekSecRef.current === null || el.readyState < 1) return;
    const desired = Math.max(0, pendingSeekSecRef.current);
    const hasDuration = Number.isFinite(el.duration) && el.duration > 0;
    const target = hasDuration ? Math.min(Math.max(0, el.duration - 0.1), desired) : desired;
    pendingSeekSecRef.current = null;
    try {
      el.currentTime = target;
      setLocalCurrentSec(target);
    } catch {
      pendingSeekSecRef.current = desired;
    }
  }, []);

  const seekElementSafely = useCallback((el: HTMLAudioElement, targetSec: number) => {
    const safeSec = Math.max(0, targetSec);
    // On iOS Safari, setting currentTime before loadedmetadata (readyState < 1) fails or resets to 00:00
    if (el.readyState < 1) {
      pendingSeekSecRef.current = safeSec;
      queueMicrotask(() => setLocalCurrentSec(safeSec));
      if (el.networkState === 0) {
        try {
          el.load();
        } catch {
          // Ignore load error
        }
      }
      return;
    }
    const hasDuration = Number.isFinite(el.duration) && el.duration > 0;
    const clampedTarget = hasDuration ? Math.min(Math.max(0, el.duration - 0.1), safeSec) : safeSec;
    pendingSeekSecRef.current = null;
    try {
      el.currentTime = clampedTarget;
    } catch {
      pendingSeekSecRef.current = safeSec;
    }
    queueMicrotask(() => setLocalCurrentSec(clampedTarget));
  }, []);

  const safePlayAudio = useCallback(
    (el: HTMLAudioElement) => {
      el.playbackRate = rate;
      el.muted = muted;
      claimAudioChannel('exam_audio', () => {
        audioRef.current?.pause();
      });
      let playPromise: Promise<void> | undefined;
      try {
        playPromise = el.play();
      } catch (err: unknown) {
        if (!isAbortPlaybackError(err)) {
          setIsPlaying(false);
          releaseAudioChannel('exam_audio');
          if (isAutoplayBlockedError(err)) {
            setPlaybackNotice(
              'Trình duyệt trên thiết bị cần bạn bấm trực tiếp nút Phát để mở âm thanh.'
            );
          }
        }
        return;
      }
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setAudioError(null);
            setPlaybackNotice(null);
          })
          .catch((err: unknown) => {
            if (isAbortPlaybackError(err)) return;
            setIsPlaying(false);
            releaseAudioChannel('exam_audio');
            if (isAutoplayBlockedError(err)) {
              setPlaybackNotice(
                'Trình duyệt trên thiết bị cần bạn bấm trực tiếp nút Phát để mở âm thanh.'
              );
            }
          });
      }
    },
    [muted, rate]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.muted = muted;
    }
  }, [rate, muted, effectiveSegmentSrc]);

  // Seamlessly auto-play next merged segment or retry reload
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !effectiveSegmentSrc) return;
    el.playbackRate = rate;
    el.muted = muted;
    if (autoPlayNextRef.current) {
      autoPlayNextRef.current = false;
      safePlayAudio(el);
    }
  }, [effectiveSegmentSrc, rate, muted, safePlayAudio]);

  // Handle per-question speaker button seek & play requests (auto-stops or A-B loops at endSec — UX-105)
  const lastSeekSeqRef = useRef<number>(0);
  const activeClipRangeRef = useRef<{ startSec: number; endSec: number } | null>(null);
  const [loopActiveClip, setLoopActiveClip] = useState(false);
  const loopActiveClipRef = useRef(false);
  useEffect(() => {
    loopActiveClipRef.current = loopActiveClip;
  }, [loopActiveClip]);
  useEffect(() => {
    const req = controls.audioSeekRequest;
    if (!req || req.seq === lastSeekSeqRef.current) return;
    lastSeekSeqRef.current = req.seq;
    const el = audioRef.current;
    if (!el) return;
    if (!req.autoPlay) {
      activeClipRangeRef.current = null;
      if (req.seekOnly && req.startSec > 0) {
        const clampedRestore = Math.max(0, Math.min(globalDurationSec, req.startSec));
        if (!isMergedStream) {
          seekElementSafely(el, clampedRestore);
        } else {
          const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
            clampedRestore,
            timeline.offsets,
            timeline.durations
          );
          if (nextSeg === safeSegIdx) {
            seekElementSafely(el, localSec);
          } else {
            pendingSeekSecRef.current = localSec;
            autoPlayNextRef.current = false;
            queueMicrotask(() => {
              setLocalCurrentSec(localSec);
              setSegIdx(nextSeg);
            });
          }
        }
        return;
      }
      el.pause();
      return;
    }
    activeClipRangeRef.current =
      typeof req.endSec === 'number' && Number.isFinite(req.endSec) && req.endSec > req.startSec
        ? { startSec: Math.max(0, req.startSec), endSec: req.endSec }
        : null;
    const hasKnownDuration = isMergedStream || (el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0);
    const clamped = hasKnownDuration
      ? Math.max(0, Math.min(globalDurationSec, req.startSec))
      : Math.max(0, req.startSec);
    if (!isMergedStream) {
      if (el.readyState < 1) {
        pendingSeekSecRef.current = clamped;
        autoPlayNextRef.current = true;
        return;
      }
      seekElementSafely(el, clamped);
      safePlayAudio(el);
      return;
    }
    const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
      clamped,
      timeline.offsets,
      timeline.durations
    );
    if (nextSeg === safeSegIdx) {
      seekElementSafely(el, localSec);
      safePlayAudio(el);
    } else {
      pendingSeekSecRef.current = localSec;
      autoPlayNextRef.current = true;
      queueMicrotask(() => {
        setLocalCurrentSec(localSec);
        setSegIdx(nextSeg);
      });
    }
  }, [
    controls.audioSeekRequest,
    globalDurationSec,
    isMergedStream,
    safePlayAudio,
    safeSegIdx,
    seekElementSafely,
    timeline.durations,
    timeline.offsets,
  ]);

  const onAudioPlayStateChangeRef = useRef(controls.onAudioPlayStateChange);
  useEffect(() => {
    onAudioPlayStateChangeRef.current = controls.onAudioPlayStateChange;
  }, [controls.onAudioPlayStateChange]);

  useEffect(() => {
    onAudioPlayStateChangeRef.current?.(isPlaying);
  }, [isPlaying]);

  // Web Media Session API (UX-205): lock-screen controls & metadata on mobile commuters
  const seekGlobalRef = useRef<(targetSec: number) => void>(() => {});
  const globalCurrentSecRef = useRef<number>(0);
  useEffect(() => {
    globalCurrentSecRef.current = globalCurrentSec;
  }, [globalCurrentSec]);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeTest) return;
    try {
      const ms = navigator.mediaSession;
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: controls.examTitle || activeTest.label || 'WordNest TOEIC Listening',
          artist: 'WordNest · Phòng Luyện Đề',
          album: activeTest.label || 'TOEIC Listening',
        });
      }
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => {
        const el = audioRef.current;
        if (el && el.paused) safePlayAudio(el);
      });
      ms.setActionHandler('pause', () => {
        audioRef.current?.pause();
      });
      ms.setActionHandler('seekbackward', (details) => {
        const offset = details?.seekOffset ?? 5;
        seekGlobalRef.current(globalCurrentSecRef.current - offset);
      });
      ms.setActionHandler('seekforward', (details) => {
        const offset = details?.seekOffset ?? 5;
        seekGlobalRef.current(globalCurrentSecRef.current + offset);
      });
      ms.setActionHandler('seekto', (details) => {
        if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          seekGlobalRef.current(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported MediaSession handlers
    }
    return () => {
      try {
        const ms = navigator.mediaSession;
        ms.setActionHandler('play', null);
        ms.setActionHandler('pause', null);
        ms.setActionHandler('seekbackward', null);
        ms.setActionHandler('seekforward', null);
        ms.setActionHandler('seekto', null);
        ms.metadata = null;
        ms.playbackState = 'none';
      } catch {
        // Ignore cleanup error
      }
    };
  }, [activeTest, controls.examTitle, isPlaying, safePlayAudio]);

  // Release decoded audio buffer & audio channel cleanly on segment change / retry / unmount
  useEffect(() => {
    const el = audioRef.current;
    return () => {
      releaseAudioChannel('exam_audio');
      stopMiniListeningQuestionAudio();
      if (el) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          // Ignore cleanup error
        }
      }
    };
  }, [effectiveSegmentSrc]);

  const handleSeekGlobal = useCallback(
    (targetGlobalSec: number) => {
      activeClipRangeRef.current = null;
      const clamped = Math.max(0, Math.min(globalDurationSec, targetGlobalSec));
      if (!isMergedStream) {
        if (audioRef.current) {
          seekElementSafely(audioRef.current, clamped);
        }
        return;
      }
      const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
        clamped,
        timeline.offsets,
        timeline.durations
      );
      if (nextSeg === safeSegIdx && audioRef.current) {
        seekElementSafely(audioRef.current, localSec);
      } else {
        pendingSeekSecRef.current = localSec;
        autoPlayNextRef.current = isPlaying;
        setLocalCurrentSec(localSec);
        setSegIdx(nextSeg);
      }
    },
    [
      globalDurationSec,
      isMergedStream,
      isPlaying,
      safeSegIdx,
      seekElementSafely,
      timeline.durations,
      timeline.offsets,
    ]
  );

  useEffect(() => {
    seekGlobalRef.current = handleSeekGlobal;
  }, [handleSeekGlobal]);

  if (!activeTest || !activeSegment) return null;

  const handleSwitchTest = (nextIdx: number) => {
    if (audioRef.current) audioRef.current.pause();
    releaseAudioChannel('exam_audio');
    autoPlayNextRef.current = false;
    pendingSeekSecRef.current = null;
    setAudioError(null);
    setPlaybackNotice(null);
    setRetryNonce(0);
    setTestIdx(nextIdx);
    setSegIdx(0);
    setIsPlaying(false);
    setIsBuffering(false);
    setLocalCurrentSec(0);
    setKnownDurations({});
  };

  const handleRetryAudio = () => {
    setAudioError(null);
    setPlaybackNotice(null);
    setIsBuffering(true);
    if (localCurrentSec > 0) {
      pendingSeekSecRef.current = localCurrentSec;
    }
    autoPlayNextRef.current = true;
    setRetryNonce((n) => n + 1);
  };

  const handleTogglePlay = () => {
    activeClipRangeRef.current = null;
    if (audioError) {
      handleRetryAudio();
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      setPlaybackNotice(null);
      if (pendingSeekSecRef.current !== null && el.readyState >= 1) {
        applyPendingSeekIfReady(el);
      }
      safePlayAudio(el);
    } else {
      el.pause();
    }
  };

  const pct = Math.min(100, Math.max(0, (globalCurrentSec / globalDurationSec) * 100));

  return (
    <div
      data-listening-bar="true"
      data-unified-audio="true"
      className="border-b px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1.5 shrink-0"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--blue-soft)',
      }}
    >
      {/* Hidden primary & gapless next-segment preloader audio elements */}
      <audio
        ref={audioRef}
        key={`${activeSegment.url}#${retryNonce}`}
        playsInline
        preload="metadata"
        src={effectiveSegmentSrc}
        onLoadStart={() => setIsBuffering(true)}
        onCanPlay={(e) => {
          setIsBuffering(false);
          setAudioError(null);
          applyPendingSeekIfReady(e.currentTarget);
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setAudioError(null);
          setPlaybackNotice(null);
          setIsPlaying(true);
          claimAudioChannel('exam_audio', () => {
            audioRef.current?.pause();
          });
        }}
        onPause={() => {
          setIsPlaying(false);
          releaseAudioChannel('exam_audio');
        }}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setAudioError('Không tải được file nghe. Kiểm tra kết nối mạng rồi bấm Thử lại nhé.');
          releaseAudioChannel('exam_audio');
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          el.playbackRate = rate;
          el.muted = muted;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setKnownDurations((prev) =>
              prev[safeSegIdx] === el.duration ? prev : { ...prev, [safeSegIdx]: el.duration }
            );
          }
          applyPendingSeekIfReady(el);
        }}
        onTimeUpdate={(e) => {
          const cur = e.currentTarget.currentTime || 0;
          const globalSec = (timeline.offsets[safeSegIdx] || 0) + cur;
          setLocalCurrentSec(cur);
          const activeRange = activeClipRangeRef.current;
          if (activeRange && globalSec >= activeRange.endSec - 0.15) {
            if (loopActiveClipRef.current) {
              const targetStart = Math.max(0, activeRange.startSec);
              if (!isMergedStream) {
                seekElementSafely(e.currentTarget, targetStart);
              } else {
                const { segIdx: loopSeg, localSec: loopLocal } = resolveGlobalSeek(
                  targetStart,
                  timeline.offsets,
                  timeline.durations
                );
                if (loopSeg === safeSegIdx) {
                  seekElementSafely(e.currentTarget, loopLocal);
                } else {
                  pendingSeekSecRef.current = loopLocal;
                  autoPlayNextRef.current = true;
                  setLocalCurrentSec(loopLocal);
                  setSegIdx(loopSeg);
                }
              }
            } else {
              activeClipRangeRef.current = null;
              e.currentTarget.pause();
            }
          }
          controls.onAudioTimeUpdate?.({
            trackTitle: activeTest.label,
            currentSec: Math.floor(globalSec),
            durationSec: Math.floor(globalDurationSec),
            segmentUrl: activeSegment.url,
            testIndex: safeTestIdx,
          });
        }}
        onEnded={() => {
          if (safeSegIdx + 1 < segments.length) {
            autoPlayNextRef.current = true;
            pendingSeekSecRef.current = 0;
            setLocalCurrentSec(0);
            setSegIdx((i) => i + 1);
          } else {
            setIsPlaying(false);
            releaseAudioChannel('exam_audio');
          }
        }}
        className="hidden"
      />
      {nextSegment && (
        <audio
          key={`preload-${nextSegment.url}`}
          preload="auto"
          src={nextSegment.url}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              const nextIdx = safeSegIdx + 1;
              setKnownDurations((prev) => (prev[nextIdx] === d ? prev : { ...prev, [nextIdx]: d }));
            }
          }}
          className="hidden"
          aria-hidden="true"
        />
      )}

      <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full min-w-0 flex-nowrap overflow-x-auto">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 flex-nowrap">
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold shrink-0"
            style={{ color: 'var(--blue-text)' }}
            title={
              isMergedStream
                ? `Audio tổng gộp liền mạch (${activeTest.label})`
                : `Audio đề nghe (${activeTest.label})`
            }
          >
            <Headphones className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Audio</span>
          </span>

          {/* Only show Test selector when a book bundles multiple distinct full Tests (never per-question tracks!) */}
          {unifiedTests.length > 1 && (
            <select
              value={safeTestIdx}
              onChange={(e) => handleSwitchTest(Number(e.target.value))}
              aria-label="Chọn bài nghe theo Test"
              className="h-10 sm:h-8 max-w-[96px] sm:max-w-[118px] px-1.5 sm:px-2 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {unifiedTests.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.label}
                </option>
              ))}
            </select>
          )}

          {/* Primary Play/Pause tap target (>= 40x40 on Mobile, crisp 32x32 on Desktop) */}
          <button
            type="button"
            onClick={handleTogglePlay}
            data-testid="unified-audio-play"
            aria-label={isPlaying ? 'Tạm dừng Audio' : 'Phát Audio'}
            className="w-10 h-10 min-w-[40px] min-h-[40px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full flex items-center justify-center text-white shrink-0 cursor-pointer hover:opacity-90 shadow-xs"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current" />
            ) : (
              <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current ml-0.5" />
            )}
          </button>

          {/* Unified Single-Timeline Scrubber (Mobile shows -5s/+5s + tall touch scrubber — UX-201) */}
          <div
            className="flex items-center gap-1 sm:gap-1.5 flex-1 min-w-0 max-w-[440px] h-10 sm:h-8 px-1.5 sm:px-2 rounded-full border"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              data-testid="exam-audio-back-mobile"
              onClick={() => handleSeekGlobal(globalCurrentSec - 5)}
              aria-label="Lùi 5 giây"
              title="Lùi 5 giây"
              className="inline-flex sm:hidden min-w-[32px] min-h-[36px] items-center justify-center rounded-full hover:bg-black/5 cursor-pointer shrink-0 text-[10px] font-bold tabular-nums"
              style={{ color: 'var(--text2)' }}
            >
              -5s
            </button>
            <button
              type="button"
              onClick={() => handleSeekGlobal(globalCurrentSec - 10)}
              aria-label="Lùi 10 giây"
              title="Lùi 10 giây"
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              <RotateCcw className="w-3 h-3" />
            </button>

            <span
              className="text-[10.5px] sm:text-[11px] font-mono tabular-nums shrink-0 select-none"
              style={{ color: 'var(--text2)' }}
            >
              {formatAudioClock(globalCurrentSec)}
            </span>

            <div className="relative flex-1 min-w-[36px] flex items-center py-2">
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.round(globalDurationSec))}
                value={Math.min(Math.round(globalDurationSec), Math.round(globalCurrentSec))}
                onChange={(e) => handleSeekGlobal(Number(e.target.value))}
                aria-label="Thanh thời gian Audio đề thi"
                className="w-full h-2.5 sm:h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
                style={{
                  background: `linear-gradient(to right, var(--accent) ${pct}%, var(--bg3) ${pct}%)`,
                }}
              />
            </div>

            <span
              className="hidden xs:inline sm:inline text-[10.5px] sm:text-[11px] font-mono tabular-nums shrink-0 select-none"
              style={{ color: 'var(--text3)' }}
              title={isMergedStream ? 'Tổng thời lượng toàn bài nghe' : 'Thời lượng bài nghe'}
            >
              {formatAudioClock(globalDurationSec)}
            </span>

            <button
              type="button"
              data-testid="exam-audio-fwd-mobile"
              onClick={() => handleSeekGlobal(globalCurrentSec + 5)}
              aria-label="Tua tới 5 giây"
              title="Tua tới 5 giây"
              className="inline-flex sm:hidden min-w-[32px] min-h-[36px] items-center justify-center rounded-full hover:bg-black/5 cursor-pointer shrink-0 text-[10px] font-bold tabular-nums"
              style={{ color: 'var(--text2)' }}
            >
              +5s
            </button>
            <button
              type="button"
              onClick={() => handleSeekGlobal(globalCurrentSec + 10)}
              aria-label="Tua tới 10 giây"
              title="Tua tới 10 giây"
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              <RotateCw className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <select
            value={rate}
            data-testid="exam-audio-speed-select"
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label="Tốc độ phát Audio"
            title="Tốc độ phát Audio"
            className="min-w-[44px] min-h-[40px] h-10 sm:min-h-0 sm:h-8 px-1.5 rounded-lg border text-[11px] font-mono font-bold outline-none cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--blue-text)',
            }}
          >
            {[0.8, 1.0, 1.2].map((r) => (
              <option key={r} value={r}>
                {r.toFixed(1)}x
              </option>
            ))}
          </select>
        </div>

        {controls.mode !== 'mock' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLoopActiveClip((v) => !v)}
              data-testid="exam-audio-ab-loop"
              aria-pressed={loopActiveClip}
              aria-label={loopActiveClip ? 'Tắt lặp đoạn câu đang nghe' : 'Bật lặp đoạn câu đang nghe (A–B Loop)'}
              title={loopActiveClip ? 'Đang bật lặp đoạn câu (A–B Loop)' : 'Lặp lại đoạn câu khi bấm loa từng câu (A–B Loop)'}
              className="hidden sm:inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border text-[11px] font-semibold hover:bg-[var(--card-hover)] transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: loopActiveClip ? 'var(--blue)' : 'var(--card)',
                borderColor: loopActiveClip ? 'var(--blue)' : 'var(--border)',
                color: loopActiveClip ? '#fff' : 'var(--text2)',
              }}
            >
              <Repeat className="w-3 h-3 shrink-0" />
              <span className="hidden xl:inline">Lặp đoạn</span>
            </button>
            {!onToggleTranscript && controls.transcriptPdfUrl && (
              <a
                href={controls.transcriptPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 min-w-[40px] min-h-[40px] h-10 sm:min-w-0 sm:min-h-0 sm:h-8 rounded-lg border text-[11px] font-semibold hover:opacity-85 shrink-0"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--blue-text)',
                }}
                title="Mở file Transcript PDF"
              >
                <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span>Script</span>
              </a>
            )}
            {controls.answerKeyPdfUrl && (
              <a
                href={controls.answerKeyPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 px-2 h-8 rounded-lg border text-[11px] font-semibold hover:opacity-85 shrink-0"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--green-text)',
                }}
                title="Mở file Đáp án PDF"
              >
                <ExternalLink className="w-3 h-3" />
                Đáp án
              </a>
            )}
            {onToggleTranscript && (
              <button
                type="button"
                onClick={onToggleTranscript}
                className="inline-flex items-center justify-center gap-1 px-2 min-w-[40px] min-h-[40px] h-10 sm:min-w-0 sm:min-h-0 sm:h-8 rounded-lg border text-[11px] font-semibold hover:bg-[var(--card-hover)] transition-colors cursor-pointer shrink-0"
                style={{
                  backgroundColor: showTranscript ? 'var(--blue-soft)' : 'var(--card)',
                  borderColor: showTranscript ? 'var(--blue-border)' : 'var(--border)',
                  color: showTranscript ? 'var(--blue-text)' : 'var(--text2)',
                }}
                aria-label={showTranscript ? 'Ẩn Script đối chiếu' : 'Hiện Script đối chiếu'}
                title={showTranscript ? 'Ẩn Script đối chiếu' : 'Hiện Script đối chiếu'}
              >
                {showTranscript ? (
                  <EyeOff className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                ) : (
                  <Eye className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                )}
                <span>{showTranscript ? 'Ẩn' : 'Script'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {audioError && (
        <div
          role="alert"
          data-testid="listening-audio-error"
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium"
          style={{
            borderColor: 'var(--red-border)',
            backgroundColor: 'var(--red-soft)',
            color: 'var(--red-text)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--red-text)' }} />
            <span>{audioError}</span>
          </span>
          <button
            type="button"
            data-testid="listening-audio-retry"
            onClick={handleRetryAudio}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold text-white shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--red)' }}
          >
            <RotateCw className="w-3 h-3" />
            Thử lại
          </button>
        </div>
      )}

      {!audioError && playbackNotice && (
        <div
          role="status"
          data-testid="listening-audio-notice"
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
          style={{
            borderColor: 'var(--blue-border)',
            backgroundColor: 'var(--blue-soft)',
            color: 'var(--blue-text)',
          }}
        >
          <span>{playbackNotice}</span>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-white shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Play className="w-3 h-3 fill-current" />
            Phát
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Clean, single-row Top Answer Bar placed right below the PDF Toolbar (away from OS Taskbar!)
 * Uses a crisp Prev / Dropdown / Next question selector + spacious A/B/C/D buttons to prevent misclicks.
 */
export function PdfInlineAnswerDock({
  controls,
}: {
  controls: InteractiveExamControls;
}) {
  const q = controls.questions[controls.activeQIndex] || controls.questions[0];
  if (!q) return null;

  const userVal = controls.answers[q.id] || '';
  const hasKey = q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim());
  const isCorrect =
    controls.mode === 'review' && hasKey ? isQuestionAnswerCorrect(q, userVal) : null;

  return (
    <div
      data-pdf-answer-dock="true"
      className="border-b px-3 py-2 flex items-center justify-between gap-3 flex-wrap shrink-0"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
    >
      {/* Left: Misclick-proof Prev / Question Select / Next */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={controls.activeQIndex <= 0}
          onClick={() => controls.onSelectQuestion(Math.max(0, controls.activeQIndex - 1))}
          className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-35 hover:opacity-80 cursor-pointer"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          aria-label="Câu trước"
          title="Câu trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <select
          value={controls.activeQIndex}
          onChange={(e) => controls.onSelectQuestion(Number(e.target.value))}
          aria-label="Chọn câu hỏi"
          className="h-8 px-2.5 rounded-lg border text-xs font-bold outline-none cursor-pointer tabular-nums"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-text)',
          }}
        >
          {controls.questions.map((item, idx) => {
            const ans = (controls.answers[item.id] || '').trim();
            return (
              <option key={item.id} value={idx}>
                Câu {item.number}{ans ? ` (${ans})` : ''}
              </option>
            );
          })}
        </select>

        <button
          type="button"
          disabled={controls.activeQIndex >= controls.questions.length - 1}
          onClick={() =>
            controls.onSelectQuestion(
              Math.min(controls.questions.length - 1, controls.activeQIndex + 1)
            )
          }
          className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-35 hover:opacity-80 cursor-pointer"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          aria-label="Câu tiếp theo"
          title="Câu tiếp theo"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Spacious, well-separated Answer Buttons */}
      <div className="flex items-center gap-2 flex-wrap">
        {q.type === 'gap_fill' ? (
          <input
            type="text"
            value={userVal}
            disabled={controls.mode === 'review'}
            onChange={(e) => controls.onGapDraftChange(controls.activeQIndex, q, e.target.value)}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v) controls.onSelectAnswer(controls.activeQIndex, q, v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const v = e.currentTarget.value.trim();
                if (v) controls.onSelectAnswer(controls.activeQIndex, q, v);
                if (controls.activeQIndex + 1 < controls.questions.length) {
                  controls.onSelectQuestion(controls.activeQIndex + 1);
                }
              }
            }}
            placeholder={`Điền đáp án câu ${q.number}...`}
            className="h-8 w-48 px-2.5 rounded-lg border text-xs font-semibold outline-none"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text)',
            }}
          />
        ) : q.type === 'tfng' ? (
          (['TRUE', 'FALSE', 'NOT GIVEN'] as const).map((optId) => {
            const selected = userVal === optId;
            const isRight = controls.mode === 'review' && hasKey && q.correctAnswer === optId;
            const isWrong = controls.mode === 'review' && hasKey && selected && q.correctAnswer !== optId;
            return (
              <button
                key={optId}
                type="button"
                disabled={controls.mode === 'review'}
                onClick={() => controls.onSelectAnswer(controls.activeQIndex, q, optId)}
                className="min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer"
                style={{
                  borderColor: isRight ? '#16A34A' : isWrong ? '#DC2626' : selected ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: isRight ? '#16A34A' : isWrong ? '#DC2626' : selected ? 'var(--accent)' : 'var(--bg)',
                  color: isRight || isWrong || selected ? '#fff' : 'var(--text)',
                }}
              >
                {optId}
              </button>
            );
          })
        ) : (
          (
            q.options || [
              { id: 'A', label: 'A', text: 'A' },
              { id: 'B', label: 'B', text: 'B' },
              { id: 'C', label: 'C', text: 'C' },
              { id: 'D', label: 'D', text: 'D' },
            ]
          ).map((opt) => {
            const selected = userVal === opt.id;
            const isRight = controls.mode === 'review' && hasKey && q.correctAnswer === opt.id;
            const isWrong = controls.mode === 'review' && hasKey && selected && q.correctAnswer !== opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={controls.mode === 'review'}
                onClick={() => controls.onSelectAnswer(controls.activeQIndex, q, opt.id)}
                className="min-h-[40px] min-w-[44px] sm:min-h-0 sm:min-w-[40px] sm:h-8 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer"
                style={{
                  borderColor: isRight ? '#16A34A' : isWrong ? '#DC2626' : selected ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: isRight ? '#16A34A' : isWrong ? '#DC2626' : selected ? 'var(--accent)' : 'var(--bg)',
                  color: isRight || isWrong || selected ? '#fff' : 'var(--text)',
                }}
              >
                {opt.label}
              </button>
            );
          })
        )}

        {controls.mode === 'review' && hasKey && (
          <span className="text-xs font-bold ml-1">
            {isCorrect ? (
              <span style={{ color: 'var(--green-text)' }}>✓ Đúng</span>
            ) : (
              <span style={{ color: 'var(--red-text)' }}>✗ Đáp án: {q.correctAnswer}</span>
            )}
          </span>
        )}
      </div>

      {/* Right: Separated Ask Teacher CTA */}
      {controls.mode !== 'mock' && (
        <button
          type="button"
          onClick={() => controls.onAskTeacherQuestion(controls.activeQIndex, q)}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-bold text-white cursor-pointer hover:opacity-90 shrink-0"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Hỏi Cô My câu {q.number}
        </button>
      )}
    </div>
  );
}
