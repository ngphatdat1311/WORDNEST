'use client';

import React from 'react';
import { ArrowRight, Flag, GraduationCap, SlidersHorizontal } from 'lucide-react';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { useWordNestStore } from '@/store/useWordNestStore';
import { JourneyMapCard } from './JourneyMapCard';

export function JourneyView() {
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const dailyMinutes = useWordNestStore((s) => s.dailyMinutes);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);

  const trackMeta = STUDY_GOAL_TRACK_MAP[studyGoalTrack];

  const handleOpenGoalEditor = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: false } })
      );
    }
  };

  const handleOpenStandardExams = () => {
    try {
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
    } catch {
      // ignore storage errors
    }
    setActiveTab('exam');
  };

  return (
    <div className="space-y-5" data-testid="journey-page-view">
      <header
        className="pb-4 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-3.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Flag className="w-3 h-3" />
              Học từng bước có hướng dẫn
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
              {trackMeta?.shortTitle || 'TOEIC 550+'} · {dailyMinutes} phút/ngày
            </span>
          </div>
          <h1 className="font-serif-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight">
            Hành trình 6 Chặng
          </h1>
          <p className="text-xs sm:text-sm max-w-xl" style={{ color: 'var(--text2)' }}>
            Đi qua từng chặng kiến thức, luyện nghe, thực hành và vượt Boss 10 câu. Bạn cũng có thể vào làm Đề TOEIC chuẩn bất cứ lúc nào.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            data-testid="journey-edit-goal-btn"
            onClick={handleOpenGoalEditor}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Đổi mục tiêu</span>
          </button>
          <button
            type="button"
            data-testid="journey-open-exams-btn"
            onClick={handleOpenStandardExams}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Mở Đề TOEIC chuẩn</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <JourneyMapCard />
    </div>
  );
}
