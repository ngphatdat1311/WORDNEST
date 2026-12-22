'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Headphones,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { isQuestionAnswerCorrect } from '@/lib/exam-catalog';
import { speakEnglish } from '@/lib/speech';
import type { ExamMode, ExamQuestion, PaperAnnotation } from '@/types/exam';

export interface InteractiveExamControls {
  questions: ExamQuestion[];
  answers: Record<string, string>;
  mode: ExamMode;
  activeQIndex: number;
  userStruckOpts: Record<string, boolean>;
  flagged: Record<string, boolean>;
  annotations: PaperAnnotation[];
  isListening?: boolean;
  audioUrl?: string;
  audioTracks?: Array<{ id: string; title: string; url: string }>;
  transcriptPdfUrl?: string;
  answerKeyPdfUrl?: string;
  onAudioTimeUpdate?: (info: { trackTitle: string; currentSec: number; durationSec: number }) => void;
  onSelectQuestion: (idx: number) => void;
  onSelectAnswer: (idx: number, q: ExamQuestion, val: string) => void;
  onGapDraftChange: (idx: number, q: ExamQuestion, val: string) => void;
  onToggleStrike: (q: ExamQuestion, optId: string, optLabel: string) => void;
  onToggleFlag: (q: ExamQuestion) => void;
  onAskTeacherQuestion: (idx: number, q: ExamQuestion) => void;
}

/**
 * Compact interactive answer controls rendered DIRECTLY inside each question on the Word/LaTeX paper.
 * Tagged with data-wn-ui="true" so DOM text-highlight TreeWalkers skip these buttons cleanly.
 */
export function InlineQuestionAnswerControls({
  question,
  qIndex,
  controls,
}: {
  question: ExamQuestion;
  qIndex: number;
  controls: InteractiveExamControls;
}) {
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

  const userVal = answers[question.id] || '';
  const isActive = activeQIndex === qIndex;
  const hasKey = question.hasAnswerKey !== false && Boolean(question.correctAnswer.trim());
  const isCorrect =
    mode === 'review' && hasKey ? isQuestionAnswerCorrect(question, userVal) : null;
  const isFlagged = Boolean(flagged[question.id]);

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
            onClick={(e) => {
              e.stopPropagation();
              speakEnglish(question.audioScript!, 0.95);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#2563EB' }}
            title={`Nghe Audio Câu ${question.number}`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Nghe câu {question.number}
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
            style={{ borderColor: isActive ? '#1E5648' : '#D1D5DB' }}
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
                className="px-2.5 h-7 rounded-lg text-[11px] font-bold border transition-all cursor-pointer active:scale-[0.97]"
                style={{
                  borderColor:
                    isRightOpt || aiCircled
                      ? '#16A34A'
                      : isWrongPick
                        ? '#DC2626'
                        : selected
                          ? '#1E5648'
                          : '#D1D5DB',
                  backgroundColor: isRightOpt
                    ? '#16A34A'
                    : isWrongPick
                      ? '#DC2626'
                      : selected
                        ? '#1E5648'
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
                        ? 'px-2.5 py-1.5 text-left flex items-center gap-2 text-xs'
                        : 'min-w-[36px] h-7 px-2.5 text-xs justify-center inline-flex items-center'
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
                              ? '#1E5648'
                              : '#D1D5DB',
                      backgroundColor: isRightOpt
                        ? '#16A34A'
                        : isWrongPick
                          ? '#DC2626'
                          : selected
                            ? '#1E5648'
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
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Đúng</span>
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                <span className="text-rose-600">
                  Đáp án: <strong className="text-emerald-700">{question.correctAnswer}</strong>
                </span>
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {mode !== 'review' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFlag(question);
            }}
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-semibold hover:opacity-80 cursor-pointer"
            style={{
              color: isFlagged ? '#D97706' : '#6B7280',
              backgroundColor: isFlagged ? 'rgba(245,158,11,0.14)' : 'transparent',
            }}
            title="Cắm cờ câu phân vân"
          >
            <Flag className="w-3 h-3" />
          </button>
        )}
        {mode !== 'mock' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAskTeacherQuestion(qIndex, question);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer bg-white"
            style={{ borderColor: '#D1D5DB', color: '#1E5648' }}
            title={`Hỏi Thầy Tấn Tài giải thích & gạch đề Câu ${question.number}`}
          >
            <Sparkles className="w-3 h-3" />
            Hỏi Thầy
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Continuous Listening Audio Bar — streams full authentic MP3 tracks back-to-back without interrupting,
 * supports playback speed, track switching, and reports live timestamp to Thầy Tấn Tài!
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
  const [rate, setRate] = useState(1.0);
  const [trackIdx, setTrackIdx] = useState(0);

  const tracks = controls.audioTracks && controls.audioTracks.length > 0
    ? controls.audioTracks
    : controls.audioUrl
      ? [{ id: 'main', title: 'Full Audio', url: controls.audioUrl }]
      : [];

  const activeTrack = tracks[trackIdx] || tracks[0];

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate, trackIdx]);

  // Release decoded audio buffer cleanly on unmount so switching exams never leaks MP3 memory
  useEffect(() => {
    const el = audioRef.current;
    return () => {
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
  }, []);

  if (tracks.length === 0) return null;

  return (
    <div
      data-listening-bar="true"
      className="border-b px-3 py-2 flex items-center justify-between gap-2 flex-wrap shrink-0"
      style={{
        borderColor: 'rgba(37, 99, 235, 0.28)',
        backgroundColor: 'rgba(239, 246, 255, 0.92)',
      }}
    >
      <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 shrink-0">
          <Headphones className="w-4 h-4" />
          Audio liên tục
        </span>

        {tracks.length > 1 && (
          <select
            value={trackIdx}
            onChange={(e) => setTrackIdx(Number(e.target.value))}
            aria-label="Chọn file Audio Test"
            className="h-8 max-w-[180px] px-2 rounded-lg border border-blue-200 bg-white text-xs font-semibold text-neutral-800 outline-none cursor-pointer"
          >
            {tracks.map((t, i) => (
              <option key={t.id} value={i}>
                {t.title}
              </option>
            ))}
          </select>
        )}

        <audio
          ref={audioRef}
          key={activeTrack.url}
          controls
          preload="metadata"
          src={activeTrack.url}
          onLoadedMetadata={(e) => {
            e.currentTarget.playbackRate = rate;
          }}
          onTimeUpdate={(e) => {
            controls.onAudioTimeUpdate?.({
              trackTitle: activeTrack.title,
              currentSec: Math.floor(e.currentTarget.currentTime || 0),
              durationSec: Math.floor(e.currentTarget.duration || 0),
            });
          }}
          onEnded={() => {
            if (trackIdx + 1 < tracks.length) {
              setTrackIdx((i) => i + 1);
              setTimeout(() => {
                audioRef.current?.play().catch(() => {});
              }, 120);
            }
          }}
          className="h-8 flex-1 min-w-[210px] max-w-[360px]"
        />

        <div className="inline-flex items-center rounded-lg border border-blue-200 bg-white p-0.5 text-[11px] font-mono shrink-0">
          {[0.85, 1.0, 1.15, 1.25].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRate(r)}
              className="px-1.5 py-0.5 rounded cursor-pointer font-semibold"
              style={{
                backgroundColor: rate === r ? '#2563EB' : 'transparent',
                color: rate === r ? '#fff' : '#374151',
              }}
            >
              {r}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {controls.transcriptPdfUrl && (
          <a
            href={controls.transcriptPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-white text-blue-800 border-blue-200 hover:opacity-85"
          >
            <ExternalLink className="w-3 h-3" />
            Transcript PDF
          </a>
        )}
        {controls.answerKeyPdfUrl && (
          <a
            href={controls.answerKeyPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-white text-emerald-700 border-emerald-200 hover:opacity-85"
          >
            <ExternalLink className="w-3 h-3" />
            Đáp án PDF
          </a>
        )}
        {onToggleTranscript && (
          <button
            type="button"
            onClick={onToggleTranscript}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-white text-blue-800 border-blue-200 hover:opacity-85 cursor-pointer"
          >
            {showTranscript ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showTranscript ? 'Ẩn Script' : 'Hiện Script'}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Sleek Inline Answer Dock docked right at the bottom of the PDF Exam Viewer
 * so students can tick A/B/C/D, TRUE/FALSE/NOT GIVEN, or fill blanks directly on the PDF pane!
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
      className="border-t px-3 py-2 space-y-2 shrink-0"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
    >
      {/* Clean Single-Row Question Navigator (Prev/Next + scrollable strip for 100-question tests) */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={controls.activeQIndex <= 0}
          onClick={() => controls.onSelectQuestion(Math.max(0, controls.activeQIndex - 1))}
          className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-35 hover:opacity-80 cursor-pointer"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          aria-label="Câu trước"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-1 overflow-x-auto flex-1 py-0.5">
          {controls.questions.map((item, idx) => {
            const isActive = idx === controls.activeQIndex;
            const answered = Boolean((controls.answers[item.id] || '').trim());
            const itemHasKey = item.hasAnswerKey !== false && Boolean(item.correctAnswer.trim());
            const ok =
              controls.mode === 'review' && itemHasKey
                ? isQuestionAnswerCorrect(item, controls.answers[item.id] || '')
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => controls.onSelectQuestion(idx)}
                className="min-w-[28px] h-7 px-1.5 rounded-lg text-[11px] font-bold border shrink-0 transition-all cursor-pointer tabular-nums"
                style={{
                  borderColor: isActive
                    ? 'var(--accent)'
                    : ok === true
                      ? '#16A34A'
                      : ok === false
                        ? '#DC2626'
                        : answered
                          ? 'var(--accent)'
                          : 'var(--border)',
                  backgroundColor:
                    ok === true
                      ? '#16A34A'
                      : ok === false
                        ? '#DC2626'
                        : isActive
                          ? 'var(--accent)'
                          : answered
                            ? 'var(--accent-soft)'
                            : 'var(--bg)',
                  color: ok !== null || isActive ? '#fff' : answered ? 'var(--accent)' : 'var(--text2)',
                }}
              >
                {item.number}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={controls.activeQIndex >= controls.questions.length - 1}
          onClick={() =>
            controls.onSelectQuestion(
              Math.min(controls.questions.length - 1, controls.activeQIndex + 1)
            )
          }
          className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 disabled:opacity-35 hover:opacity-80 cursor-pointer"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          aria-label="Câu tiếp theo"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Active question quick-tick row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="text-xs font-bold px-2 py-1 rounded-lg"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            Câu {q.number}
          </span>

          {q.audioScript && (
            <button
              type="button"
              onClick={() => speakEnglish(q.audioScript!, 0.95)}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: '#2563EB' }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Nghe
            </button>
          )}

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
                  className="h-8 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer"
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
                  className="h-8 min-w-[38px] px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer"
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
                <span className="text-emerald-600">✓ Đúng</span>
              ) : (
                <span className="text-rose-600">✗ Đáp án: {q.correctAnswer}</span>
              )}
            </span>
          )}
        </div>

        {controls.mode !== 'mock' && (
          <button
            type="button"
            onClick={() => controls.onAskTeacherQuestion(controls.activeQIndex, q)}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-bold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hỏi Thầy câu {q.number}
          </button>
        )}
      </div>
    </div>
  );
}
