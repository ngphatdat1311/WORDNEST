'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearExamDraft,
  isEphemeralDraftExamId,
  loadExamDraft,
  saveExamDraft,
  type ExamDraftRecord,
} from '@/lib/exam-draft-storage';
import type {
  ExamMode,
  ExamQuestion,
  StudentPdfHighlight,
  WordPaperAnnotation,
} from '@/types/exam';
import { computeExamDurationSec } from './studio-helpers';

interface UseExamDraftParams {
  examId: string;
  examTitle: string;
  durationMin: number;
  /** MR-19: Optional safe total budget (seconds) when Listening audio exceeds durationMin * 60. */
  safeTotalDurationSec?: number;
  questions: ExamQuestion[];
  preferredQuestionId?: string;
  initialMode: 'tutor' | 'mock';
  mode: ExamMode;
  answers: Record<string, string>;
  flagged: Record<string, boolean>;
  userStruckOpts: Record<string, boolean>;
  wordAnnotations: WordPaperAnnotation[];
  studentHighlights: StudentPdfHighlight[];
  qIndex: number;
  setAnswers: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setFlagged: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setUserStruckOpts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setWordAnnotations: React.Dispatch<React.SetStateAction<WordPaperAnnotation[]>>;
  setStudentHighlights: React.Dispatch<React.SetStateAction<StudentPdfHighlight[]>>;
  setQIndex: React.Dispatch<React.SetStateAction<number>>;
  audioCurrentSecRef?: React.RefObject<number>;
  onRestoreAudioSec?: (sec: number) => void;
  /** MR-19 / R3-MED-2: Invoked whenever timerResetKey increments (draft resume/discard or retake). */
  onTimerReset?: () => void;
  showToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

export function useExamDraft({
  examId,
  examTitle,
  durationMin,
  safeTotalDurationSec,
  questions,
  preferredQuestionId,
  initialMode,
  mode,
  answers,
  flagged,
  userStruckOpts,
  wordAnnotations,
  studentHighlights,
  qIndex,
  setAnswers,
  setFlagged,
  setUserStruckOpts,
  setWordAnnotations,
  setStudentHighlights,
  setQIndex,
  audioCurrentSecRef,
  onRestoreAudioSec,
  onTimerReset,
  showToast,
}: UseExamDraftParams) {
  const totalExamSec = Math.max(
    60,
    Math.round(durationMin * 60),
    Number.isFinite(safeTotalDurationSec) ? Math.ceil(safeTotalDurationSec as number) : 0
  );
  const [pendingDraft, setPendingDraft] = useState<ExamDraftRecord | null>(() =>
    loadExamDraft(examId)
  );
  const [timerSeedSec, setTimerSeedSec] = useState<number>(totalExamSec);
  const [timerResetKey, setTimerResetKey] = useState<number>(0);
  const liveRemainingSecRef = useRef<number>(totalExamSec);
  const priorElapsedSecRef = useRef<number>(0);
  const sessionStartedAtRef = useRef<number>(0);
  const submittedRef = useRef<boolean>(false);

  useEffect(() => {
    submittedRef.current = false;
  }, [examId]);

  useEffect(() => {
    sessionStartedAtRef.current = Date.now();
  }, []);

  const latestRef = useRef({
    examId,
    examTitle,
    initialMode,
    mode,
    pendingDraft,
    answers,
    flagged,
    userStruckOpts,
    wordAnnotations,
    studentHighlights,
    qIndex,
    totalQuestions: questions.length,
  });

  useEffect(() => {
    latestRef.current = {
      examId,
      examTitle,
      initialMode,
      mode,
      pendingDraft,
      answers,
      flagged,
      userStruckOpts,
      wordAnnotations,
      studentHighlights,
      qIndex,
      totalQuestions: questions.length,
    };
  }, [
    examId,
    examTitle,
    initialMode,
    mode,
    pendingDraft,
    answers,
    flagged,
    userStruckOpts,
    wordAnnotations,
    studentHighlights,
    qIndex,
    questions.length,
  ]);

  const lastPeriodicCloudNotifyMsRef = useRef(0);
  const flushDraftNow = useCallback((opts?: { periodic?: boolean }) => {
    const cur = latestRef.current;
    if (cur.mode === 'review' || cur.pendingDraft || isEphemeralDraftExamId(cur.examId)) {
      return;
    }
    const answeredCount = Object.values(cur.answers).filter(
      (v) => String(v || '').trim().length > 0
    ).length;
    const liveAudioSec = Math.max(0, Math.floor(audioCurrentSecRef?.current || 0));
    const hasExtraMarks =
      cur.wordAnnotations.length > 0 ||
      cur.studentHighlights.length > 0 ||
      Object.values(cur.userStruckOpts).some(Boolean) ||
      Object.values(cur.flagged).some(Boolean) ||
      liveAudioSec >= 3;
    if (answeredCount === 0 && !hasExtraMarks) return;

    // LEARN-008: Periodic 3s timer/audio saves persist to localStorage immediately for refresh recovery,
    // but throttle cloud sync notification to >=30s so 3.5s/5s cloud sync debounces are NEVER starved.
    let shouldNotifySync = true;
    if (opts?.periodic) {
      const nowMs = Date.now();
      if (nowMs - lastPeriodicCloudNotifyMsRef.current < 30_000) {
        shouldNotifySync = false;
      } else {
        lastPeriodicCloudNotifyMsRef.current = nowMs;
      }
    } else {
      lastPeriodicCloudNotifyMsRef.current = Date.now();
    }

    saveExamDraft(
      {
        examId: cur.examId,
        examTitle: cur.examTitle,
        mode: cur.initialMode,
        answers: cur.answers,
        flagged: cur.flagged,
        userStruckOpts: cur.userStruckOpts,
        wordAnnotations: cur.wordAnnotations,
        studentHighlights: cur.studentHighlights,
        qIndex: cur.qIndex,
        remainingSec: liveRemainingSecRef.current,
        totalQuestions: cur.totalQuestions,
        ...(liveAudioSec > 0 ? { audioCurrentSec: liveAudioSec } : {}),
      },
      undefined,
      { notifySync: shouldNotifySync }
    );
  }, [audioCurrentSecRef]);

  const handleTimerTickSec = useCallback((sec: number) => {
    liveRemainingSecRef.current = sec;
  }, []);

  // Auto-save draft on every answer / flag / strike / annotation / highlight / question change
  useEffect(() => {
    flushDraftNow();
  }, [
    answers,
    flagged,
    userStruckOpts,
    wordAnnotations,
    studentHighlights,
    qIndex,
    mode,
    pendingDraft,
    examId,
    examTitle,
    questions.length,
    initialMode,
    flushDraftNow,
  ]);

  // Periodic timeLeftSec persistence + synchronous flush on pagehide / hidden tab (T4-10)
  useEffect(() => {
    if (mode === 'review' || pendingDraft || isEphemeralDraftExamId(examId)) return;

    // Periodic timeLeftSec & audioCurrentSec persistence (every 3s so bus commuters never lose audio timestamp — UX-205)
    const periodicTimer = window.setInterval(() => {
      flushDraftNow({ periodic: true });
    }, 3_000);

    const handlePageHide = () => {
      flushDraftNow();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDraftNow();
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(periodicTimer);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [mode, pendingDraft, examId, flushDraftNow]);

  // Flush final timer/audio position synchronously on unmount (e.g. switching to Chat or Journey tab)
  useEffect(() => {
    return () => {
      if (!submittedRef.current) {
        flushDraftNow();
      }
    };
  }, [flushDraftNow]);

  const handleResumeDraft = useCallback(() => {
    if (!pendingDraft) return;
    const preferredIdx = preferredQuestionId
      ? questions.findIndex((q) => q.id === preferredQuestionId)
      : -1;
    const restoredQIdx =
      preferredIdx >= 0
        ? preferredIdx
        : Math.min(Math.max(0, pendingDraft.qIndex), Math.max(0, questions.length - 1));
    setAnswers(pendingDraft.answers || {});
    setFlagged(pendingDraft.flagged || {});
    setUserStruckOpts(pendingDraft.userStruckOpts || {});
    setWordAnnotations(pendingDraft.wordAnnotations || []);
    setStudentHighlights(pendingDraft.studentHighlights || []);
    setQIndex(restoredQIdx);

    const nextRem = Math.max(
      1,
      Math.min(totalExamSec, pendingDraft.remainingSec || totalExamSec)
    );
    priorElapsedSecRef.current = Math.max(0, totalExamSec - nextRem);
    sessionStartedAtRef.current = Date.now();
    liveRemainingSecRef.current = nextRem;
    setTimerSeedSec(nextRem);
    setTimerResetKey((k) => k + 1);
    onTimerReset?.();
    const savedAudioSec =
      typeof pendingDraft.audioCurrentSec === 'number' && pendingDraft.audioCurrentSec > 0
        ? Math.floor(pendingDraft.audioCurrentSec)
        : 0;
    if (savedAudioSec > 0) {
      if (audioCurrentSecRef) audioCurrentSecRef.current = savedAudioSec;
      onRestoreAudioSec?.(savedAudioSec);
    }
    setPendingDraft(null);
    const audioSuffix =
      savedAudioSec > 0
        ? ` · Audio tại ${String(Math.floor(savedAudioSec / 60)).padStart(2, '0')}:${String(savedAudioSec % 60).padStart(2, '0')}`
        : '';
    showToast(
      `Đã khôi phục ${pendingDraft.answeredCount}/${questions.length} câu làm dở (Câu ${questions[restoredQIdx]?.number || restoredQIdx + 1}${audioSuffix}).`,
      'success'
    );
  }, [
    pendingDraft,
    questions,
    preferredQuestionId,
    totalExamSec,
    setAnswers,
    setFlagged,
    setUserStruckOpts,
    setWordAnnotations,
    setStudentHighlights,
    setQIndex,
    audioCurrentSecRef,
    onRestoreAudioSec,
    onTimerReset,
    showToast,
  ]);

  const handleDiscardDraft = useCallback(() => {
    clearExamDraft(examId);
    setPendingDraft(null);
    setAnswers({});
    setFlagged({});
    setUserStruckOpts({});
    setWordAnnotations([]);
    setStudentHighlights([]);
    setQIndex(0);
    priorElapsedSecRef.current = 0;
    sessionStartedAtRef.current = Date.now();
    liveRemainingSecRef.current = totalExamSec;
    setTimerSeedSec(totalExamSec);
    setTimerResetKey((k) => k + 1);
    onTimerReset?.();
    showToast('Đã xóa nháp cũ — bắt đầu làm lại từ đầu!', 'default');
  }, [
    examId,
    totalExamSec,
    setAnswers,
    setFlagged,
    setUserStruckOpts,
    setWordAnnotations,
    setStudentHighlights,
    setQIndex,
    onTimerReset,
    showToast,
  ]);

  const clearDraftOnSubmit = useCallback(() => {
    submittedRef.current = true;
    clearExamDraft(examId);
    setPendingDraft(null);
  }, [examId]);

  const getElapsedExamSec = useCallback(() => {
    const sessionElapsedSec =
      sessionStartedAtRef.current > 0
        ? Math.round((Date.now() - sessionStartedAtRef.current) / 1000)
        : 1;
    return computeExamDurationSec({
      priorElapsedSec: priorElapsedSecRef.current,
      sessionElapsedSec,
    });
  }, []);

  return {
    pendingDraft,
    timerSeedSec,
    timerResetKey,
    handleTimerTickSec,
    handleResumeDraft,
    handleDiscardDraft,
    clearDraftOnSubmit,
    getElapsedExamSec,
  };
}
