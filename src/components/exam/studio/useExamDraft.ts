'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearExamDraft,
  loadExamDraft,
  saveExamDraft,
  type ExamDraftRecord,
} from '@/lib/exam-draft-storage';
import type { ExamMode, ExamQuestion } from '@/types/exam';

interface UseExamDraftParams {
  examId: string;
  examTitle: string;
  durationMin: number;
  questions: ExamQuestion[];
  initialMode: 'tutor' | 'mock';
  mode: ExamMode;
  answers: Record<string, string>;
  flagged: Record<string, boolean>;
  qIndex: number;
  setAnswers: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setFlagged: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setQIndex: React.Dispatch<React.SetStateAction<number>>;
  showToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

export function useExamDraft({
  examId,
  examTitle,
  durationMin,
  questions,
  initialMode,
  mode,
  answers,
  flagged,
  qIndex,
  setAnswers,
  setFlagged,
  setQIndex,
  showToast,
}: UseExamDraftParams) {
  const [pendingDraft, setPendingDraft] = useState<ExamDraftRecord | null>(() =>
    loadExamDraft(examId)
  );
  const [timerSeedSec, setTimerSeedSec] = useState<number>(durationMin * 60);
  const [timerResetKey, setTimerResetKey] = useState<number>(0);
  const liveRemainingSecRef = useRef<number>(durationMin * 60);

  const handleTimerTickSec = useCallback((sec: number) => {
    liveRemainingSecRef.current = sec;
  }, []);

  // Auto-save draft on every answer / flag / question change while taking the exam
  useEffect(() => {
    if (mode === 'review' || pendingDraft) return;
    const count = Object.values(answers).filter((v) => String(v || '').trim().length > 0).length;
    if (count === 0) return;
    saveExamDraft({
      examId,
      examTitle,
      mode: initialMode,
      answers,
      flagged,
      qIndex,
      remainingSec: liveRemainingSecRef.current,
      totalQuestions: questions.length,
    });
  }, [answers, flagged, qIndex, mode, pendingDraft, examId, examTitle, questions.length, initialMode]);

  const handleResumeDraft = useCallback(() => {
    if (!pendingDraft) return;
    const restoredQIdx = Math.min(
      Math.max(0, pendingDraft.qIndex),
      Math.max(0, questions.length - 1)
    );
    setAnswers(pendingDraft.answers || {});
    setFlagged(pendingDraft.flagged || {});
    setQIndex(restoredQIdx);
    const nextRem = Math.max(30, pendingDraft.remainingSec || durationMin * 60);
    liveRemainingSecRef.current = nextRem;
    setTimerSeedSec(nextRem);
    setTimerResetKey((k) => k + 1);
    setPendingDraft(null);
    showToast(
      `Đã khôi phục ${pendingDraft.answeredCount}/${questions.length} câu làm dở (Câu ${questions[restoredQIdx]?.number || restoredQIdx + 1}).`,
      'success'
    );
  }, [pendingDraft, questions, durationMin, setAnswers, setFlagged, setQIndex, showToast]);

  const handleDiscardDraft = useCallback(() => {
    clearExamDraft(examId);
    setPendingDraft(null);
    setAnswers({});
    setFlagged({});
    setQIndex(0);
    liveRemainingSecRef.current = durationMin * 60;
    setTimerSeedSec(durationMin * 60);
    setTimerResetKey((k) => k + 1);
    showToast('Đã xóa nháp cũ — bắt đầu làm lại từ đầu!', 'default');
  }, [examId, durationMin, setAnswers, setFlagged, setQIndex, showToast]);

  const clearDraftOnSubmit = useCallback(() => {
    clearExamDraft(examId);
    setPendingDraft(null);
  }, [examId]);

  return {
    pendingDraft,
    timerSeedSec,
    timerResetKey,
    handleTimerTickSec,
    handleResumeDraft,
    handleDiscardDraft,
    clearDraftOnSubmit,
  };
}
