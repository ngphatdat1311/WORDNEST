'use client';

import React from 'react';

function PulseBar({ className }: { className: string }) {
  return (
    <div
      className={`rounded-xl animate-pulse ${className}`}
      style={{ backgroundColor: 'var(--bg2)' }}
    />
  );
}

/**
 * General page skeleton (Dictation / Progress / Secondary views)
 */
export function PageViewSkeleton({ label = 'Đang tải nội dung...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="page-view-skeleton"
      className="space-y-6 py-2"
    >
      <span className="sr-only">{label}</span>
      {/* Editorial header skeleton */}
      <div
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-2.5 flex-1">
          <PulseBar className="h-8 w-52 max-w-[70%]" />
          <PulseBar className="h-4 w-80 max-w-[90%]" />
        </div>
        <div className="flex items-center gap-2">
          <PulseBar className="h-9 w-24" />
          <PulseBar className="h-9 w-28" />
        </div>
      </div>

      {/* Main cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <PulseBar className="h-5 w-20 rounded-full" />
              <PulseBar className="h-4 w-14" />
            </div>
            <PulseBar className="h-5 w-4/5" />
            <PulseBar className="h-3.5 w-full" />
            <PulseBar className="h-3.5 w-2/3" />
            <div className="pt-2 flex items-center gap-2">
              <PulseBar className="h-9 flex-1" />
              <PulseBar className="h-9 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Exam library or 2-pane ExamStudio skeleton
 */
export function ExamWorkspaceSkeleton({
  variant = 'catalog',
  label = 'Đang tải không gian luyện đề...',
}: {
  variant?: 'catalog' | 'studio' | 'compact';
  label?: string;
}) {
  if (variant === 'compact') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="exam-workspace-skeleton"
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <span className="sr-only">{label}</span>
        <div className="flex items-center justify-between gap-3">
          <PulseBar className="h-6 w-48" />
          <PulseBar className="h-8 w-24" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <PulseBar className="h-24 w-full rounded-2xl" />
          <PulseBar className="h-24 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (variant === 'studio') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="exam-workspace-skeleton"
        className="space-y-3 py-1"
      >
        <span className="sr-only">{label}</span>
        {/* Studio top bar skeleton */}
        <div
          className="rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <PulseBar className="h-9 w-9 shrink-0" />
            <PulseBar className="h-5 w-20 hidden sm:block" />
            <PulseBar className="h-5 w-52 max-w-[60%]" />
          </div>
          <div className="flex items-center gap-2">
            <PulseBar className="h-9 w-20" />
            <PulseBar className="h-9 w-28" />
          </div>
        </div>
        {/* 2-pane paper + tutor skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[62dvh]">
          <div
            className="lg:col-span-8 rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <PulseBar className="h-6 w-56" />
            <PulseBar className="h-4 w-full" />
            <PulseBar className="h-4 w-11/12" />
            <PulseBar className="h-4 w-4/5" />
            <div className="pt-3 space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <PulseBar key={i} className="h-11 w-full" />
              ))}
            </div>
          </div>
          <div
            className="lg:col-span-4 rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2.5">
              <PulseBar className="h-10 w-10 rounded-full shrink-0" />
              <div className="space-y-1.5 flex-1">
                <PulseBar className="h-4 w-28" />
                <PulseBar className="h-3 w-36" />
              </div>
            </div>
            <PulseBar className="h-24 w-full rounded-2xl" />
            <PulseBar className="h-20 w-full rounded-2xl" />
            <PulseBar className="h-10 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="exam-workspace-skeleton"
      className="space-y-6 py-1"
    >
      <span className="sr-only">{label}</span>
      {/* Header */}
      <div
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-2">
          <PulseBar className="h-8 w-40" />
          <PulseBar className="h-4 w-72 max-w-[90%]" />
        </div>
        <PulseBar className="h-9 w-9" />
      </div>

      {/* 4-tab underline strip */}
      <div className="flex items-center gap-3 border-b pb-2.5" style={{ borderColor: 'var(--border)' }}>
        <PulseBar className="h-6 w-28" />
        <PulseBar className="h-6 w-32" />
        <PulseBar className="h-6 w-28" />
        <PulseBar className="h-6 w-20" />
      </div>

      {/* Filter pills + search */}
      <div className="flex flex-wrap items-center gap-2">
        <PulseBar className="h-10 flex-1 min-w-[200px]" />
        <PulseBar className="h-10 w-24" />
        <PulseBar className="h-10 w-24" />
      </div>

      {/* Book cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-2xl border p-4 space-y-3.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex gap-3.5">
              <PulseBar className="h-28 w-20 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <PulseBar className="h-4 w-24 rounded-full" />
                <PulseBar className="h-5 w-full" />
                <PulseBar className="h-3.5 w-4/5" />
              </div>
            </div>
            <div className="flex gap-2">
              <PulseBar className="h-9 flex-1" />
              <PulseBar className="h-9 flex-1" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Vocabulary Hub / sub-view skeleton
 */
export function VocabHubSkeleton({
  compact = false,
  label = 'Đang tải trung tâm từ vựng...',
}: {
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="vocab-hub-skeleton"
      className="space-y-5 py-1"
    >
      <span className="sr-only">{label}</span>
      {!compact && (
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-2">
              <PulseBar className="h-8 w-52" />
              <PulseBar className="h-4 w-72 max-w-[85%]" />
            </div>
            <PulseBar className="h-9 w-28" />
          </div>
          <div
            className="grid grid-cols-4 sm:flex sm:gap-3 border-b pb-2.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <PulseBar className="h-6 w-20 sm:w-28" />
            <PulseBar className="h-6 w-20 sm:w-28" />
            <PulseBar className="h-6 w-20 sm:w-28" />
            <PulseBar className="h-6 w-20 sm:w-24" />
          </div>
        </div>
      )}

      {/* Control card + content skeleton */}
      <div
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PulseBar className="h-8 w-44" />
          <PulseBar className="h-8 w-32" />
        </div>
        <PulseBar className="h-2.5 w-full rounded-full" />
        <div className="space-y-2.5 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="space-y-1.5 flex-1">
                <PulseBar className="h-4 w-36" />
                <PulseBar className="h-3.5 w-56 max-w-[80%]" />
              </div>
              <PulseBar className="h-8 w-20 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Admin Commercial Cockpit / Admin Portal skeleton
 */
export function AdminCockpitSkeleton({
  compact = false,
  label = 'Đang tải bảng điều khiển quản trị...',
}: {
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="admin-cockpit-skeleton"
      className="space-y-6 py-1"
    >
      <span className="sr-only">{label}</span>
      {!compact && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between">
                  <PulseBar className="h-3.5 w-28" />
                  <PulseBar className="h-4 w-4 rounded-md" />
                </div>
                <PulseBar className="h-7 w-32" />
                <PulseBar className="h-3 w-44 max-w-full" />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <PulseBar className="h-9 w-36" />
              <PulseBar className="h-9 w-32" />
              <PulseBar className="h-9 w-28" />
              <PulseBar className="h-9 w-32" />
            </div>
            <PulseBar className="h-9 w-28" />
          </div>
        </>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div
          className="xl:col-span-2 rounded-2xl border p-5 space-y-3.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <PulseBar className="h-5 w-44" />
            <PulseBar className="h-7 w-36" />
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="py-2 border-b last:border-b-0 flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <PulseBar className="h-4 w-24" />
              <PulseBar className="h-4 w-36 flex-1 max-w-[200px]" />
              <PulseBar className="h-4 w-20" />
              <PulseBar className="h-7 w-24" />
            </div>
          ))}
        </div>
        <div
          className="rounded-2xl border p-5 space-y-3.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <PulseBar className="h-5 w-40" />
          <PulseBar className="h-3.5 w-full" />
          <PulseBar className="h-10 w-full" />
          <div className="grid grid-cols-2 gap-2">
            <PulseBar className="h-10 w-full" />
            <PulseBar className="h-10 w-full" />
          </div>
          <PulseBar className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
