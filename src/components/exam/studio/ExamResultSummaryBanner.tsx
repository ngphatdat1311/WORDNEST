'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, ChevronDown, ChevronUp, Crown, RotateCcw, Save, Share2 } from 'lucide-react';
import { ShareableResultCardModal } from '@/components/ShareableResultCardModal';
import { SKILL_TAG_LABELS_VI } from '@/lib/exam-catalog';
import type { ExamDraftRecord } from '@/lib/exam-draft-storage';
import { trackFunnelEvent } from '@/lib/observability-funnel';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamAttemptSummary, ExamQuestion } from '@/types/exam';
import { formatClock } from './studio-helpers';

interface ExamResultSummaryBannerProps {
  badge?: string;
  examTitle: string;
  summary: ExamAttemptSummary;
  vocabHighlightsCount: number;
  vocabImported: boolean;
  showShareResultModal: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  onImportVocab: () => void;
  mistakeVocabCount?: number;
  mistakeVocabSaved?: boolean;
  onSaveMistakeVocab?: () => void;
  onPracticeMistakes?: () => void;
  onOpenUpgrade?: () => void;
  onToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

export const ExamResultSummaryBanner = React.memo(function ExamResultSummaryBanner({
  badge,
  examTitle,
  summary,
  vocabHighlightsCount,
  vocabImported,
  showShareResultModal,
  onOpenShareModal,
  onCloseShareModal,
  onImportVocab,
  mistakeVocabCount,
  mistakeVocabSaved,
  onSaveMistakeVocab,
  onPracticeMistakes,
  onOpenUpgrade,
  onToast,
}: ExamResultSummaryBannerProps) {
  const wrongCount = Math.max(0, summary.totalCount - summary.correctCount);
  const [collapsed, setCollapsed] = useState(false);
  const [localVocabSaved, setLocalVocabSaved] = useState(false);
  const [localMistakeVocabSaved, setLocalMistakeVocabSaved] = useState(false);
  const plan = useWordNestStore((s) => s.activePlanTier);
  const isFreePlan = plan === 'free';
  const trackedFreeSubmitRef = useRef(false);

  const isVocabSaved = vocabImported || localVocabSaved;
  const isMistakeSaved = Boolean(mistakeVocabSaved) || localMistakeVocabSaved;
  const resolvedMistakeVocabCount =
    typeof mistakeVocabCount === 'number' ? Math.max(0, mistakeVocabCount) : 0;
  const showDedicatedMistakeVocabBtn =
    Boolean(onSaveMistakeVocab) &&
    !summary.unkeyed &&
    (resolvedMistakeVocabCount > 0 || wrongCount > 0);

  const handleImportVocabClick = () => {
    if (isVocabSaved) return;
    setLocalVocabSaved(true);
    onImportVocab();
  };

  const handleSaveMistakeVocabClick = () => {
    if (isMistakeSaved || !onSaveMistakeVocab) return;
    setLocalMistakeVocabSaved(true);
    onSaveMistakeVocab();
    onToast(
      resolvedMistakeVocabCount > 0
        ? `Đã lưu ${resolvedMistakeVocabCount} từ vựng từ câu sai vào Sổ từ FSRS!`
        : 'Đã lưu từ vựng từ các câu sai vào Sổ từ FSRS!',
      'success'
    );
  };

  useEffect(() => {
    if (!isFreePlan || trackedFreeSubmitRef.current) return;
    trackedFreeSubmitRef.current = true;
    trackFunnelEvent('funnel_free_exam_submit', {
      mode: summary.mode,
      total_questions: summary.totalCount,
      correct_count: summary.correctCount,
      unkeyed: Boolean(summary.unkeyed),
    });
  }, [isFreePlan, summary.mode, summary.totalCount, summary.correctCount, summary.unkeyed]);
  return (
    <>
      <div
        className={`rounded-2xl border px-4 ${collapsed ? 'py-1.5' : 'py-2.5'} flex flex-wrap items-center justify-between gap-2.5 shrink-0`}
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <span className="font-serif-display text-base sm:text-lg font-bold" style={{ color: 'var(--accent-text)' }}>
            {summary.scoreLabel}
          </span>
          <span className="text-xs" style={{ color: 'var(--text2)' }}>
            {summary.unkeyed ? (
              <>
                Chưa có bộ đáp án tự chấm — mở PDF Đáp án hoặc hỏi Cô My đối chiếu ·{' '}
                {formatClock(summary.durationSec)}
              </>
            ) : (
              <>
                Đúng <strong>{summary.correctCount}/{summary.totalCount}</strong> ·{' '}
                {formatClock(summary.durationSec)}
              </>
            )}
          </span>
          {!collapsed && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(summary.skillBreakdown)
                .slice(0, 4)
                .map(([tag, stat]) => {
                  const ok = stat.correct === stat.total;
                  return (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded-md font-medium"
                      style={{
                        backgroundColor: ok ? 'var(--green-soft)' : 'var(--red-soft)',
                        color: ok ? 'var(--green-text)' : 'var(--red-text)',
                      }}
                    >
                      {SKILL_TAG_LABELS_VI[tag] || tag} {stat.correct}/{stat.total}
                    </span>
                  );
                })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!collapsed && (
            <>
              <button
                type="button"
                data-testid="btn-studio-share-card"
                onClick={onOpenShareModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Share2 className="w-3.5 h-3.5" />
                Tải Thẻ Thành Tích
              </button>
              {!summary.unkeyed && wrongCount > 0 && onPracticeMistakes && (
                <button
                  type="button"
                  data-testid="btn-studio-practice-mistakes"
                  onClick={onPracticeMistakes}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer hover:opacity-90"
                  style={{
                    borderColor: 'var(--amber-border)',
                    backgroundColor: 'var(--amber-soft)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Luyện lại lỗi sai
                </button>
              )}
              {showDedicatedMistakeVocabBtn && (
                <button
                  type="button"
                  data-testid="btn-save-mistake-vocab-fsrs"
                  disabled={isMistakeSaved}
                  onClick={handleSaveMistakeVocabClick}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-75 cursor-pointer hover:opacity-90"
                  style={{
                    borderColor: isMistakeSaved ? 'var(--green-border)' : 'var(--accent)',
                    backgroundColor: isMistakeSaved ? 'var(--green-soft)' : 'var(--accent-soft)',
                    color: isMistakeSaved ? 'var(--green-text)' : 'var(--accent-text)',
                  }}
                >
                  {isMistakeSaved ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isMistakeSaved
                      ? resolvedMistakeVocabCount > 0
                        ? `Đã lưu ${resolvedMistakeVocabCount} từ câu sai vào FSRS`
                        : 'Đã lưu từ câu sai vào FSRS'
                      : resolvedMistakeVocabCount > 0
                        ? `Lưu ${resolvedMistakeVocabCount} từ câu sai vào FSRS`
                        : 'Lưu từ câu sai vào FSRS'}
                  </span>
                </button>
              )}
              {vocabHighlightsCount > 0 && (
                <button
                  type="button"
                  data-testid={
                    showDedicatedMistakeVocabBtn
                      ? 'btn-save-exam-vocab-fsrs'
                      : 'btn-save-mistake-vocab-fsrs'
                  }
                  disabled={isVocabSaved}
                  onClick={handleImportVocabClick}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-75 cursor-pointer hover:opacity-90"
                  style={{
                    borderColor: isVocabSaved ? 'var(--green-border)' : 'var(--accent)',
                    backgroundColor: isVocabSaved ? 'var(--green-soft)' : 'var(--accent-soft)',
                    color: isVocabSaved ? 'var(--green-text)' : 'var(--accent-text)',
                  }}
                >
                  {isVocabSaved ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isVocabSaved
                      ? `Đã lưu ${vocabHighlightsCount} từ vào Sổ từ FSRS`
                      : !summary.unkeyed && wrongCount > 0 && !showDedicatedMistakeVocabBtn
                        ? `Lưu ${vocabHighlightsCount} từ vào FSRS (${wrongCount} câu sai)`
                        : `Lưu ${vocabHighlightsCount} từ vào Sổ từ FSRS`}
                  </span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            title={collapsed ? 'Mở rộng bảng kết quả' : 'Thu gọn để đọc đề rộng hơn'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{collapsed ? 'Chi tiết' : 'Thu gọn'}</span>
          </button>
        </div>
      </div>

      {isFreePlan && !collapsed && (
        <div
          data-testid="exam-result-soft-paywall"
          className="rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <p className="text-xs font-medium leading-snug" style={{ color: 'var(--text)' }}>
              Mở trọn 14 Bộ Đề Thực Chiến (2.800 câu) &amp; lời giải chi tiết chỉ từ{' '}
              <strong style={{ color: 'var(--accent-text)' }}>149k/năm</strong>
            </p>
          </div>
          {onOpenUpgrade ? (
            <button
              type="button"
              data-testid="btn-exam-result-soft-paywall-cta"
              onClick={() => {
                trackFunnelEvent('funnel_paywall_hit', { trigger: 'exam_result_soft_paywall' });
                onOpenUpgrade();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white shrink-0 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Xem gói nâng cấp
            </button>
          ) : (
            <a
              href="/bang-gia"
              data-testid="btn-exam-result-soft-paywall-cta"
              onClick={() => {
                trackFunnelEvent('funnel_paywall_hit', { trigger: 'exam_result_soft_paywall' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white shrink-0 hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Xem gói nâng cấp
            </a>
          )}
        </div>
      )}

      <ShareableResultCardModal
        open={showShareResultModal}
        data={{
          badgeText: badge || 'WORDNEST TOEIC',
          headline: 'KẾT QUẢ HOÀN THÀNH BÀI THI',
          scoreBig: summary.scoreLabel.replace(/^TOEIC\s*(?:Listening|Reading)?\s*/i, ''),
          scoreUnit: summary.unkeyed
            ? `Hoàn thành ${summary.answeredCount}/${summary.totalCount} câu`
            : `Đúng ${summary.correctCount}/${summary.totalCount} câu (${Math.round(
                (summary.correctCount / Math.max(1, summary.totalCount)) * 100
              )}%)`,
          subtitle: examTitle,
          metrics: [
            {
              label: 'Câu làm đúng',
              value: `${summary.correctCount}/${summary.totalCount}`,
            },
            { label: 'Thời gian', value: formatClock(summary.durationSec) },
            { label: 'Chế độ', value: summary.mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My' },
          ],
          defaultLearnerName: 'Học viên WordNest',
        }}
        onClose={onCloseShareModal}
        onToast={onToast}
      />
    </>
  );
});

export const ExamDraftResumeModal = React.memo(function ExamDraftResumeModal({
  pendingDraft,
  questions,
  onResume,
  onDiscard,
}: {
  pendingDraft: ExamDraftRecord;
  questions: ExamQuestion[];
  onResume: () => void;
  onDiscard: () => void;
}) {
  const safeIdx = Math.min(pendingDraft.qIndex, Math.max(0, questions.length - 1));
  const resumeQNum = questions[safeIdx]?.number || pendingDraft.qIndex + 1;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(true, dialogRef);
  useModalEscape(true, onResume);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'var(--backdrop)' }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-draft-resume-title"
        data-testid="exam-draft-resume-modal"
        className="w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-1.5">
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Save className="w-3.5 h-3.5" />
            Phát hiện bài làm dở tự động lưu
          </span>
          <h2 id="exam-draft-resume-title" className="font-serif-display text-lg font-bold leading-snug">
            Tiếp tục từ Câu {resumeQNum}?
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            Bạn đã làm <strong>{pendingDraft.answeredCount}/{questions.length} câu</strong> (còn{' '}
            <strong>{formatClock(pendingDraft.remainingSec)}</strong>). Toàn bộ đáp án đã chọn vẫn
            được giữ nguyên.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            data-testid="btn-resume-exam-draft"
            onClick={onResume}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-92"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Tiếp tục làm bài ({pendingDraft.answeredCount} câu)
          </button>
          <button
            type="button"
            data-testid="btn-discard-exam-draft"
            onClick={onDiscard}
            className="py-2.5 px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Làm lại từ đầu
          </button>
        </div>
      </div>
    </div>
  );
});
