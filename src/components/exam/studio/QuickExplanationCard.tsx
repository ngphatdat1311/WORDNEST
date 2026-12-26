'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Lightbulb, Lock, Sparkles, X } from 'lucide-react';
import { isQuestionAnswerCorrect } from '@/lib/exam-catalog';
import { getStaticQuestionExplanation } from '@/lib/exam-static-explanations';
import { canViewStaticExplanation, type EffectivePlanTier } from '@/lib/plan-entitlements';
import type { ActiveTheoryCard, ExamMode, ExamQuestion } from '@/types/exam';

interface QuickExplanationCardProps {
  examId: string;
  question: ExamQuestion;
  questionOrder: number;
  userChoice: string;
  mode: ExamMode;
  activePlanTier: EffectivePlanTier;
  isCustomExam: boolean;
  staticExplRevision: number;
  thinking: boolean;
  onAskCoMy: (question: ExamQuestion, userChoice: string) => void;
  onOpenUpgrade?: () => void;
}

export const QuickExplanationCard = React.memo(function QuickExplanationCard({
  examId,
  question,
  questionOrder,
  userChoice,
  mode,
  activePlanTier,
  isCustomExam,
  staticExplRevision,
  thinking,
  onAskCoMy,
  onOpenUpgrade,
}: QuickExplanationCardProps) {
  const trimmedChoice = userChoice.trim();
  const showTier1 = mode === 'review' || Boolean(trimmedChoice);
  if (!showTier1) return null;

  const explGate = canViewStaticExplanation(activePlanTier, questionOrder, {
    isCustomExam,
  });
  const staticExpl = explGate.allowed ? getStaticQuestionExplanation(examId, question) : null;
  const hasKey = question.hasAnswerKey !== false && Boolean((question.correctAnswer || '').trim());
  const isCorrectChoice = hasKey && isQuestionAnswerCorrect(question, trimmedChoice);
  const canRevealAnswerBadge = hasKey && (explGate.allowed || mode === 'review');

  return (
    <div
      data-testid="tier1-static-explanation-card"
      data-expl-rev={staticExplRevision}
      className="rounded-2xl border p-3.5 space-y-2 text-xs"
      style={{
        backgroundColor: 'var(--bg)',
        borderColor: canRevealAnswerBadge
          ? isCorrectChoice
            ? 'rgba(22,163,74,0.35)'
            : 'rgba(220,38,38,0.3)'
          : 'var(--border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <CheckCircle2 className="w-3 h-3" />
            Giải nhanh · Câu {question.number}
          </span>
          {canRevealAnswerBadge && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: isCorrectChoice
                  ? 'rgba(22,163,74,0.12)'
                  : 'rgba(220,38,38,0.1)',
                color: isCorrectChoice ? '#15803D' : '#B91C1C',
              }}
            >
              Đáp án: {question.correctAnswer}
              {trimmedChoice ? ` · Bạn chọn: ${trimmedChoice}` : ''}
            </span>
          )}
        </div>
        <button
          type="button"
          data-testid="btn-tier2-ask-co-my"
          disabled={thinking}
          onClick={() => onAskCoMy(question, trimmedChoice)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Sparkles className="w-3 h-3" />
          Hỏi sâu thêm Cô My
        </button>
      </div>

      {!explGate.allowed ? (
        <div
          data-testid="free-explanation-gate"
          className="flex flex-col items-center justify-center p-3.5 text-center gap-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
          }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--accent-text)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            Lời giải chi tiết từ câu {explGate.freePreviewLimit + 1}
          </div>
          <p className="text-[11px] leading-snug max-w-[280px]" style={{ color: 'var(--text2)' }}>
            Bạn vẫn làm &amp; chấm điểm đúng/sai trọn 100 câu miễn phí. Nâng cấp{' '}
            <strong>Tự Học (149k/năm)</strong> hoặc <strong>Gia Sư Pro</strong> để mở đủ
            200/200 câu giải thích &amp; bẫy đề.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onOpenUpgrade ? (
              <button
                type="button"
                data-testid="btn-free-gate-open-checkout"
                onClick={onOpenUpgrade}
                className="px-3.5 py-2 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Mở khóa ngay tại đây →
              </button>
            ) : (
              <Link
                href="/bang-gia"
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Xem gói nâng cấp →
              </Link>
            )}
            {onOpenUpgrade && (
              <Link
                href="/bang-gia"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] font-semibold underline hover:opacity-80"
                style={{ color: 'var(--text3)' }}
              >
                So sánh gói ↗
              </Link>
            )}
          </div>
        </div>
      ) : staticExpl ? (
        <div className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text)' }}>
          <p>{staticExpl.explanationVi}</p>
          {(staticExpl.theoryTitle || staticExpl.theoryFormula) && (
            <div
              data-testid="tier1-grammar-rule"
              className="px-2.5 py-1.5 rounded-lg border text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
            >
              {staticExpl.theoryTitle && (
                <span className="font-bold">Ngữ pháp: {staticExpl.theoryTitle}</span>
              )}
              {staticExpl.theoryFormula && (
                <code className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-black/5">
                  {staticExpl.theoryFormula}
                </code>
              )}
            </div>
          )}
          {staticExpl.evidenceQuote && (
            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] italic"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              Dẫn chứng: &ldquo;{staticExpl.evidenceQuote}&rdquo;
            </div>
          )}
          {staticExpl.trapNoteVi && (
            <div
              className="px-2.5 py-1.5 rounded-lg text-[11px] flex items-start gap-1.5"
              style={{ backgroundColor: 'rgba(245,158,11,0.1)', color: 'var(--text)' }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>
                <strong className="text-amber-700">Bẫy hay gặp:</strong> {staticExpl.trapNoteVi}
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
          {hasKey
            ? `Đáp án chuẩn của Câu ${question.number} là ${question.correctAnswer}. Nếu vẫn còn băn khoăn, bấm "Hỏi sâu thêm Cô My" ở góc trên để cô phân tích cặn kẽ.`
            : `Bấm "Hỏi sâu thêm Cô My" để cô soi ngữ cảnh và chốt đáp án chi tiết cho Câu ${question.number}.`}
        </p>
      )}
    </div>
  );
});

export const TutorTheoryCard = React.memo(function TutorTheoryCard({
  theoryCard,
  onDismiss,
}: {
  theoryCard: ActiveTheoryCard;
  onDismiss: () => void;
}) {
  return (
    <div
      className="rounded-2xl border p-3 space-y-1"
      style={{
        borderColor: 'rgba(59,130,246,0.35)',
        backgroundColor: 'rgba(59,130,246,0.06)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: '#2563EB' }}>
          <Lightbulb className="w-3.5 h-3.5" />
          {theoryCard.title}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          aria-label="Đóng thẻ lý thuyết"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-xs font-mono font-semibold whitespace-pre-line">{theoryCard.formula}</p>
      {theoryCard.example && (
        <p className="text-[11px] italic" style={{ color: 'var(--text3)' }}>
          VD: {theoryCard.example}
        </p>
      )}
    </div>
  );
});
