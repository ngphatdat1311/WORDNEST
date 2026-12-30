'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, BookOpen, Grid3X3, MessageCircle, Sparkles } from 'lucide-react';
import { stopAllAudioChannels } from '@/lib/audio-coordinator';
import { SKILL_TAG_LABELS_VI } from '@/lib/exam-catalog';
import { listExamDrafts, loadExamDraft } from '@/lib/exam-draft-storage';
import { GAME_JOURNEY_STAGE_MAP } from '@/lib/game-journey';
import {
  ACTIVE_JOURNEY_PRACTICE_STAGE_KEY,
  loadReturnToDraftExam,
} from '@/lib/knowledge-links';
import { isLeechWord } from '@/lib/srs';
import type { ExamMistakeRecord, ExamMode } from '@/types/exam';
import type { LearnerLevel, WordItem } from '@/types/wordnest';

export function buildStudioLearnerProfile(
  learnerLevel: LearnerLevel,
  words: WordItem[],
  examMistakes: ExamMistakeRecord[]
) {
  const leechWords = words
    .filter((w) => isLeechWord(w))
    .slice(0, 6)
    .map((w) => w.word);
  const skillCounts = new Map<string, number>();
  for (const m of examMistakes.slice(0, 40)) {
    for (const tag of m.skillTags || []) {
      skillCounts.set(tag, (skillCounts.get(tag) || 0) + 1);
    }
  }
  const weakSkills = Array.from(skillCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tag]) => SKILL_TAG_LABELS_VI[tag] || tag);
  return {
    level: learnerLevel,
    weakSkills,
    leechWords,
    recentMistakeCount: examMistakes.length,
  };
}

/**
 * If the learner launched this custom practice exam from Game Journey Node 3,
 * mark that stage's practice node complete upon submission and return the stage label.
 */
export function consumePendingJourneyPracticeStage(
  completeJourneyNode: (stageId: string, node: 'lesson' | 'listening' | 'practice') => void
): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const pendingStageId = window.sessionStorage.getItem(ACTIVE_JOURNEY_PRACTICE_STAGE_KEY);
    if (!pendingStageId) return null;
    window.sessionStorage.removeItem(ACTIVE_JOURNEY_PRACTICE_STAGE_KEY);
    const matchedStage = GAME_JOURNEY_STAGE_MAP[pendingStageId];
    if (!matchedStage) return null;
    completeJourneyNode(matchedStage.id, 'practice');
    return matchedStage.shortName;
  } catch {
    return null;
  }
}

interface ExamReturnToDraftBannerProps {
  isCustomExam: boolean;
  mode: ExamMode;
  onResumeDraftExam?: (examId: string, mode: 'tutor' | 'mock', questionId?: string) => void;
}

export function ExamReturnToDraftBanner({
  isCustomExam,
  mode,
  onResumeDraftExam,
}: ExamReturnToDraftBannerProps) {
  const returnableStandardDraft = useMemo(() => {
    if (!isCustomExam || typeof window === 'undefined') return null;
    const ctx = loadReturnToDraftExam();
    if (ctx) {
      const saved = loadExamDraft(ctx.examId);
      if (saved) {
        return {
          examId: saved.examId,
          examTitle: saved.examTitle,
          mode: saved.mode,
          answeredCount: saved.answeredCount,
          totalQuestions: saved.totalQuestions,
          questionId: ctx.questionId,
          explicitReturn: true,
        };
      }
    }
    const latest = listExamDrafts()[0];
    if (!latest) return null;
    return {
      examId: latest.examId,
      examTitle: latest.examTitle,
      mode: latest.mode,
      answeredCount: latest.answeredCount,
      totalQuestions: latest.totalQuestions,
      questionId: undefined,
      explicitReturn: false,
    };
  }, [isCustomExam]);

  if (
    !isCustomExam ||
    !returnableStandardDraft ||
    !onResumeDraftExam ||
    (!returnableStandardDraft.explicitReturn && mode !== 'review')
  ) {
    return null;
  }

  return (
    <div
      data-testid="studio-return-to-draft-bar"
      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 text-xs shrink-0"
      style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
    >
      <div className="min-w-0 truncate" style={{ color: 'var(--text)' }}>
        <strong style={{ color: 'var(--accent-text)' }}>Đề chuẩn đang làm dở:</strong>{' '}
        {returnableStandardDraft.examTitle} ({returnableStandardDraft.answeredCount}/
        {returnableStandardDraft.totalQuestions} câu đã lưu)
      </div>
      <button
        type="button"
        data-testid="btn-studio-return-to-draft"
        onClick={() => {
          stopAllAudioChannels();
          onResumeDraftExam(
            returnableStandardDraft.examId,
            returnableStandardDraft.mode,
            returnableStandardDraft.questionId
          );
        }}
        className="min-h-[34px] px-3 py-1 rounded-lg text-[11.5px] font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-90"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Quay lại đề đang làm</span>
      </button>
    </div>
  );
}

interface ExamMobilePaneToggleProps {
  mobilePane: 'paper' | 'sheet';
  paperMode: 'word' | 'pdf';
  mode?: ExamMode;
  answeredCount: number;
  totalQuestions: number;
  onSelectPane: (pane: 'paper' | 'sheet') => void;
}

export function ExamMobilePaneToggle({
  mobilePane,
  paperMode,
  mode = 'tutor',
  answeredCount,
  totalQuestions,
  onSelectPane,
}: ExamMobilePaneToggleProps) {
  const isMock = mode === 'mock';
  return (
    <div className="flex lg:hidden gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => onSelectPane('paper')}
        aria-pressed={mobilePane === 'paper'}
        className="flex-1 min-h-[40px] py-1.5 px-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
        style={{
          borderColor: mobilePane === 'paper' ? 'var(--accent)' : 'var(--border)',
          backgroundColor: mobilePane === 'paper' ? 'var(--accent-soft)' : 'var(--card)',
          color: mobilePane === 'paper' ? 'var(--accent-text)' : 'var(--text2)',
        }}
      >
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span>{paperMode === 'pdf' ? 'Đề thi (PDF)' : 'Đề thi'}</span>
      </button>
      <button
        type="button"
        onClick={() => onSelectPane('sheet')}
        aria-pressed={mobilePane === 'sheet'}
        aria-label={
          isMock
            ? `Mở Phiếu tô OMR (đã làm ${answeredCount}/${totalQuestions} câu)`
            : `Mở Cô My và Lời giải (đã làm ${answeredCount}/${totalQuestions} câu)`
        }
        className="flex-1 min-h-[40px] py-1.5 px-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
        style={{
          borderColor: mobilePane === 'sheet' ? 'var(--accent)' : 'var(--border)',
          backgroundColor: mobilePane === 'sheet' ? 'var(--accent-soft)' : 'var(--card)',
          color: mobilePane === 'sheet' ? 'var(--accent-text)' : 'var(--text2)',
        }}
      >
        {isMock ? (
          <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isMock ? 'Phiếu tô OMR' : 'Cô My & Lời giải'}</span>
      </button>
    </div>
  );
}

export function ExamPaperStatusCard({
  mode,
  examTitle,
  hasPdfSource,
  errorMessage,
  onSwitchToPdf,
  onRetry,
}: {
  mode: 'loading' | 'error';
  examTitle: string;
  hasPdfSource: boolean;
  errorMessage?: string | null;
  onSwitchToPdf: () => void;
  onRetry: () => void;
}) {
  if (mode === 'loading') {
    return (
      <div
        className="flex flex-col items-center justify-center h-full rounded-2xl border p-8 text-center gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <Sparkles className="w-7 h-7 animate-pulse" style={{ color: 'var(--accent-text)' }} />
        <div className="space-y-1">
          <p className="text-sm font-bold">Đang tự động biên tập đề chuẩn LaTeX...</p>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Hệ thống đang trích xuất &amp; dàn trang {examTitle} để bạn làm bài trực tiếp ngay trên đề.
          </p>
        </div>
        {hasPdfSource && (
          <button
            type="button"
            onClick={onSwitchToPdf}
            className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text2)',
            }}
          >
            Mở ngay Bản gốc PDF
          </button>
        )}
      </div>
    );
  }
  return (
    <div
      role="alert"
      data-testid="exam-latex-error-state"
      className="flex flex-col items-center justify-center h-full rounded-2xl border p-8 text-center gap-3"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <AlertTriangle className="w-7 h-7" style={{ color: 'var(--red-text)' }} />
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>
          Không thể tải nội dung đề thi
        </p>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
          {errorMessage || 'Đã xảy ra sự cố khi tải nội dung đề. Vui lòng thử tải lại.'}
        </p>
      </div>
      <button
        type="button"
        data-testid="exam-latex-retry-btn"
        onClick={onRetry}
        className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        Thử tải lại đề
      </button>
    </div>
  );
}
