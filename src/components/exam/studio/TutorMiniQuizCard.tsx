'use client';

import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from 'lucide-react';

export interface TutorMiniQuizOption {
  label: string;
  text: string;
}

export interface TutorMiniQuizData {
  question: string;
  options: TutorMiniQuizOption[];
  correctLabel?: string;
  explanation?: string;
}

const MINI_QUIZ_HEADER_RE =
  /^(?:#{1,4}\s*)?(?:⚡\s*)?(?:kiểm tra nhanh|thử nhanh|câu hỏi thử nhanh|câu tương tự|mini[\s-]?quiz|active recall)\b[:：]?\s*(.*)$/i;
const OPTION_LINE_RE = /^(?:[•\-*]\s*)?(?:\(([A-D])\)|([A-D])[.)])\s+(.+)$/;
const ANSWER_LINE_RE =
  /^(?:\*\*)?(?:đáp án(?:\s*đúng)?|chốt|key|answer)(?:\*\*)?\s*[:：]\s*(?:\*\*)?\(?([A-D])\)?(?:\*\*)?(?:\s*[—–\-.:]\s*(.*))?$/i;

/**
 * Extracts a structured 10-second Active Recall mini-quiz block from Cô My's
 * message if present (heading + 2..4 options A-D + optional answer line).
 */
export function extractMiniQuizFromText(text: string): {
  cleanedText: string;
  quiz: TutorMiniQuizData | null;
} {
  const lines = text.split('\n');
  let headerIdx = -1;
  let inlineQuestion = '';

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const m = trimmed.match(MINI_QUIZ_HEADER_RE);
    if (m) {
      headerIdx = i;
      inlineQuestion = (m[1] || '').trim();
      break;
    }
  }

  if (headerIdx < 0) return { cleanedText: text, quiz: null };

  const questionParts: string[] = inlineQuestion ? [inlineQuestion] : [];
  const options: TutorMiniQuizOption[] = [];
  let correctLabel: string | undefined;
  let explanation: string | undefined;
  let endIdx = headerIdx;

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (options.length >= 2) {
        endIdx = i;
        continue;
      }
      continue;
    }
    // Stop if another markdown section heading begins after options
    if (/^#{1,4}\s+/.test(trimmed) && options.length >= 2) {
      break;
    }

    const ansMatch = trimmed.match(ANSWER_LINE_RE);
    if (ansMatch) {
      correctLabel = ansMatch[1].toUpperCase();
      if (ansMatch[2]?.trim()) {
        explanation = ansMatch[2].trim();
      }
      endIdx = i;
      continue;
    }

    const optMatch = trimmed.match(OPTION_LINE_RE);
    if (optMatch) {
      const label = (optMatch[1] || optMatch[2] || '').toUpperCase();
      const optText = (optMatch[3] || '').trim();
      if (label && optText && !options.some((o) => o.label === label)) {
        options.push({ label, text: optText });
        endIdx = i;
        continue;
      }
    }

    if (options.length === 0) {
      questionParts.push(trimmed);
      endIdx = i;
    } else if (correctLabel && !explanation) {
      explanation = trimmed;
      endIdx = i;
    } else {
      break;
    }
  }

  if (options.length < 2 || options.length > 4) {
    return { cleanedText: text, quiz: null };
  }

  const question = questionParts.join(' ').trim() || 'Chọn đáp án đúng nhất:';
  const remainingLines = [...lines.slice(0, headerIdx), ...lines.slice(endIdx + 1)];
  const cleanedText = remainingLines.join('\n').trim();

  return {
    cleanedText,
    quiz: {
      question,
      options,
      correctLabel,
      explanation,
    },
  };
}

interface TutorMiniQuizCardProps {
  quiz: TutorMiniQuizData;
  className?: string;
}

/**
 * 10-Second Active Recall Card inside Cô My's chat bubble.
 * Grades instantly on the client (0đ API cost) with WCAG 44px touch targets on Mobile.
 */
export const TutorMiniQuizCard = React.memo(function TutorMiniQuizCard({
  quiz,
  className = '',
}: TutorMiniQuizCardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const hasKey = Boolean(quiz.correctLabel);
  const isCorrect = Boolean(selected && hasKey && selected === quiz.correctLabel);

  return (
    <div
      data-testid="tutor-mini-quiz-card"
      className={`mt-2.5 rounded-xl border p-3 space-y-2 ${className}`.trim()}
      style={{
        backgroundColor: 'var(--zone-tint)',
        borderColor: 'var(--tutor-border, var(--zone-border))',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide"
          style={{ color: 'var(--tutor-accent, var(--accent-text))' }}
        >
          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Thử nhanh 10 giây</span>
        </span>
        {selected && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-md border cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
            <span>Chọn lại</span>
          </button>
        )}
      </div>

      <p className="text-[12.5px] font-semibold leading-snug m-0" style={{ color: 'var(--text)' }}>
        {quiz.question}
      </p>

      <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Lựa chọn thử nhanh">
        {quiz.options.map((opt) => {
          const isPicked = selected === opt.label;
          const isRightOption = hasKey && quiz.correctLabel === opt.label;
          const showAsCorrect = Boolean(selected && isRightOption);
          const showAsWrong = Boolean(selected && isPicked && hasKey && !isRightOption);

          let bg = 'var(--card)';
          let border = 'var(--border)';
          let textCol = 'var(--text)';

          if (showAsCorrect) {
            bg = 'var(--green-soft)';
            border = 'var(--green-border)';
            textCol = 'var(--green-text)';
          } else if (showAsWrong) {
            bg = 'var(--red-soft)';
            border = 'var(--red-border)';
            textCol = 'var(--red-text)';
          } else if (isPicked) {
            bg = 'var(--accent-soft)';
            border = 'var(--accent)';
            textCol = 'var(--accent-text)';
          }

          return (
            <button
              key={opt.label}
              type="button"
              data-testid={`tutor-mini-quiz-opt-${opt.label}`}
              onClick={() => setSelected(opt.label)}
              aria-pressed={isPicked}
              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-90"
              style={{
                backgroundColor: bg,
                borderColor: border,
                color: textCol,
              }}
            >
              <span className="leading-snug">
                <strong className="font-bold mr-1.5">({opt.label})</strong>
                {opt.text}
              </span>
              {showAsCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
              {showAsWrong && <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <div
          data-testid="tutor-mini-quiz-feedback"
          role="status"
          aria-live="polite"
          className="rounded-lg border px-2.5 py-2 text-[11.5px] leading-snug"
          style={
            !hasKey
              ? {
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--zone-border)',
                  color: 'var(--accent-text)',
                }
              : isCorrect
                ? {
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--green-border)',
                    color: 'var(--green-text)',
                  }
                : {
                    backgroundColor: 'var(--red-soft)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
                  }
          }
        >
          {!hasKey ? (
            <span>
              Bạn đã chọn <strong>({selected})</strong> — nhắn đáp án này để Cô My chấm ngay nhé!
            </span>
          ) : isCorrect ? (
            <span>
              <strong>Chuẩn xác!</strong> Đáp án đúng là ({quiz.correctLabel}).
              {quiz.explanation ? ` ${quiz.explanation}` : ''}
            </span>
          ) : (
            <span>
              <strong>Suýt đúng!</strong> Đáp án đúng là ({quiz.correctLabel}).
              {quiz.explanation ? ` ${quiz.explanation}` : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
