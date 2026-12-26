'use client';

import React, { useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import { useWordNestStore } from '@/store/useWordNestStore';

interface ChecklistStep {
  id: string;
  label: string;
  done: boolean;
  actionLabel: string;
  onAction: () => void;
}

export function StarterChecklistCard() {
  const words = useWordNestStore((s) => s.words);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const onboardingCompleted = useWordNestStore((s) => s.onboardingCompleted);
  const dismissed = useWordNestStore((s) => s.starterChecklistDismissed);
  const setDismissed = useWordNestStore((s) => s.setStarterChecklistDismissed);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);

  const reviewedCount = useMemo(
    () => words.filter((w) => (w.seen || 0) > 0).length,
    [words]
  );

  const dictationDoneCount = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (acc, p) => acc + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  const steps = useMemo<ChecklistStep[]>(
    () => [
      {
        id: 'step-placement',
        label: 'Đo trình độ đầu vào & chọn mục tiêu học',
        done: Boolean(placementProfile) || onboardingCompleted,
        actionLabel: 'Làm test 3p',
        onAction: () => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: true } })
            );
          }
        },
      },
      {
        id: 'step-deck',
        label: 'Nạp bộ từ vựng khởi đầu vào sổ ôn FSRS',
        done: words.length > 0,
        actionLabel: 'Mở bộ từ sẵn',
        onAction: () => {
          if (typeof window !== 'undefined') {
            try {
              window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
            } catch {
              // ignore
            }
            window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
          }
          setActiveTab('flashcard');
        },
      },
      {
        id: 'step-review',
        label: 'Lật ôn ít nhất 3 thẻ từ vựng đầu tiên',
        done: reviewedCount >= 3,
        actionLabel: 'Ôn thẻ ngay',
        onAction: () => setActiveTab('flashcard'),
      },
      {
        id: 'step-exam',
        label: 'Thử 1 bài Luyện đề hoặc Đi chợ tự lắp đề',
        done: examHistory.length > 0,
        actionLabel: 'Mở phòng thi',
        onAction: () => setActiveTab('exam'),
      },
      {
        id: 'step-video',
        label: 'Nghe chép 1 câu video ngắn đầu tiên',
        done: dictationDoneCount > 0,
        actionLabel: 'Nghe video',
        onAction: () => setActiveTab('dictation'),
      },
    ],
    [
      placementProfile,
      onboardingCompleted,
      words.length,
      reviewedCount,
      examHistory.length,
      dictationDoneCount,
      setActiveTab,
    ]
  );

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
  const pct = Math.round((completedCount / steps.length) * 100);

  if (dismissed) return null;

  return (
    <section
      data-testid="starter-checklist-card"
      className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: allDone ? 'var(--green-soft)' : 'var(--accent-soft)',
                color: allDone ? 'var(--green-text)' : 'var(--accent-text)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              {allDone ? 'Hoàn thành 5/5 bước làm quen!' : `5 bước làm quen WordNest · ${completedCount}/5`}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text2)' }}>
            {allDone
              ? 'Bạn đã nắm vững toàn bộ vòng tròn học tập của WordNest. Bạn có thể thu gọn khung này để bàn học thoáng hơn.'
              : 'Đi lần lượt 5 bước nhỏ này để làm chủ toàn bộ cách học trên WordNest trong buổi đầu tiên.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="checklist-launch-tour-btn"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('wordnest:start-tour', { detail: { tourId: 'home' } })
                );
              }
            }}
            className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chỉ tay 30s</span>
          </button>

          <button
            type="button"
            data-testid="checklist-dismiss-btn"
            onClick={() => setDismissed(true)}
            aria-label="Ẩn bảng 5 bước làm quen"
            title="Ẩn khung này"
            className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: allDone ? 'var(--green)' : 'var(--accent)',
          }}
        />
      </div>

      {/* 5 Actionable Steps */}
      <div className="grid grid-cols-1 gap-1.5">
        {steps.map((step, idx) => (
          <div
            key={step.id}
            data-testid={step.id}
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5"
            style={{
              backgroundColor: step.done ? 'var(--bg)' : 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 border"
                style={{
                  backgroundColor: step.done ? 'var(--green)' : 'var(--bg)',
                  borderColor: step.done ? 'var(--green)' : 'var(--border2)',
                  color: step.done ? '#fff' : 'var(--text3)',
                }}
              >
                {step.done ? <Check className="w-3 h-3" /> : idx + 1}
              </span>
              <span
                className={`text-xs truncate ${step.done ? 'line-through opacity-70' : 'font-medium'}`}
                style={{ color: step.done ? 'var(--text3)' : 'var(--text)' }}
              >
                {step.label}
              </span>
            </div>

            {!step.done && (
              <button
                type="button"
                onClick={step.onAction}
                className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
