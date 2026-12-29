'use client';

import React from 'react';
import { ArrowRight, Flag, GraduationCap, SlidersHorizontal } from 'lucide-react';
import { Badge, Button, PageHeader } from '@/components/ui';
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
      <PageHeader
        bottomBorder
        eyebrow={
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone="accent" size="md" icon={<Flag className="w-3 h-3" />}>
              Học từng bước có hướng dẫn
            </Badge>
            <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
              {trackMeta?.shortTitle || 'TOEIC 550+'} · {dailyMinutes} phút/ngày
            </span>
          </div>
        }
        title="Hành trình 6 Chặng"
        subtitle={
          <span className="block max-w-xl">
            Học từng chặng, vượt Boss 10 câu để mở chặng tiếp theo — hoặc mở Đề TOEIC chuẩn bất cứ lúc nào.
          </span>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="secondary"
              size="md"
              data-testid="journey-edit-goal-btn"
              onClick={handleOpenGoalEditor}
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            >
              Đổi mục tiêu
            </Button>
            <Button
              variant="soft"
              size="md"
              data-testid="journey-open-exams-btn"
              onClick={handleOpenStandardExams}
              leftIcon={<GraduationCap className="w-3.5 h-3.5" />}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Mở Đề TOEIC chuẩn
            </Button>
          </div>
        }
      />

      <JourneyMapCard embeddedInPage />
    </div>
  );
}
