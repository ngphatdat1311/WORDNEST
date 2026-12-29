'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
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
  const dismissed = useWordNestStore((s) => s.starterChecklistDismissed);
  const setDismissed = useWordNestStore((s) => s.setStarterChecklistDismissed);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const [expanded, setExpanded] = useState(false);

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
        done: Boolean(placementProfile),
        actionLabel: 'Test đầu vào 3 phút',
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
        label: 'Nạp bộ từ vựng khởi đầu vào sổ ôn tập',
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
        label: 'Thử 1 Đề TOEIC chuẩn hoặc bài Luyện theo chủ đề',
        done: examHistory.length > 0,
        actionLabel: 'Mở phòng thi',
        onAction: () => setActiveTab('exam'),
      },
      {
        id: 'step-video',
        label: 'Nghe chép 1 câu ngắn đầu tiên',
        done: dictationDoneCount > 0,
        actionLabel: 'Nghe chép',
        onAction: () => setActiveTab('dictation'),
      },
    ],
    [
      placementProfile,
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
  const nextStep = steps.find((s) => !s.done) || null;

  if (dismissed) return null;

  return (
    <section
      data-testid="starter-checklist-card"
      className="rounded-2xl border p-3.5 sm:p-4 space-y-3"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: allDone ? 'var(--green-border)' : 'var(--zone-border)',
      }}
    >
      {/* Compact 1-Row Collapsible Header (saves vertical scroll on 390px Mobile — UX-202) */}
      <div className="flex items-center justify-between gap-2.5">
        <button
          type="button"
          data-testid="checklist-toggle-expand-btn"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex-1 min-w-0 min-h-[40px] flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
            style={{
              backgroundColor: allDone ? 'var(--green-soft)' : 'var(--accent-soft)',
              color: allDone ? 'var(--green-text)' : 'var(--accent-text)',
            }}
          >
            <Sparkles className="w-3 h-3" />
            {allDone ? 'Xong 5/5 bước' : `Làm quen · ${completedCount}/5`}
          </span>
          <span className="text-xs font-medium truncate" style={{ color: 'var(--text2)' }}>
            {nextStep ? `Tiếp theo: ${nextStep.label}` : 'Bạn đã hoàn thành đủ 5 bước khởi đầu!'}
          </span>
          <span className="shrink-0" style={{ color: 'var(--text3)' }}>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {nextStep && !expanded && (
            <button
              type="button"
              onClick={nextStep.onAction}
              className="min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
            >
              <span>{nextStep.actionLabel}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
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
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold items-center gap-1 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Chỉ tay 30s</span>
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

      {/* 5 Actionable Steps (Expandable on demand — UX-201 >=40px tap target on Mobile) */}
      {expanded && (
        <div className="grid grid-cols-1 gap-1.5 pt-0.5">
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
                  className="min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <span>{step.actionLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
