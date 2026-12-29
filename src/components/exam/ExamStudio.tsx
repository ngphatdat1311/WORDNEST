'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { installMobileAudioUnlock, stopAllAudioChannels } from '@/lib/audio-coordinator';
import {
  gradeExamAttempt,
  isCustomExamPaper,
} from '@/lib/exam-catalog';
import {
  fetchExamAnswerKeysFromServer,
  submitAndReconcileExamAttempt,
} from '@/lib/exam-grading-client';
import {
  STATIC_EXAM_EXPLANATIONS,
  getStaticQuestionExplanation,
  loadStaticExamExplanations,
} from '@/lib/exam-static-explanations';
import type { BuilderPracticePreset } from '@/lib/knowledge-links';
import {
  buildStudioLearnerProfile,
  consumePendingJourneyPracticeStage,
  ExamMobilePaneToggle,
  ExamReturnToDraftBanner,
} from './studio/ExamReturnToDraftBanner';
import { canAccessExam, getPlanEntitlements } from '@/lib/plan-entitlements';
import { trackProductEvent } from '@/lib/observability.client';
import { TEACHER_PERSONAS } from '@/lib/teacher-defaults';
import { getContextualQuickPrompts } from '@/lib/tutor-quick-prompts';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  ActiveTheoryCard,
  AvatarEmotion,
  ExamAttemptSummary,
  ExamMode,
  ExamPaper,
  ExamQuestion,
  TeachingAction,
  TutorChatMessage,
  TutorConnectionStatus,
} from '@/types/exam';
import { ConfirmDialog } from '../ConfirmDialog';
import { ExamWorkspaceSkeleton } from '../LoadingSkeleton';
import { WordLookupPopover } from '../WordLookupPopover';
import type { InteractiveExamControls } from './InlineAnswerDock';
import type { PdfExamViewerHandle, PdfExtractedInfo } from './pdf/pdf-types';
import { WordPaperEditor } from './WordPaperEditor';

// Code-split heavy PDF.js viewer & on-demand modals out of ExamStudio initial chunk (T9-02)
const PdfExamViewer = dynamic(
  () => import('./PdfExamViewer').then((m) => ({ default: m.PdfExamViewer })),
  {
    ssr: false,
    loading: () => (
      <ExamWorkspaceSkeleton variant="studio" label="Đang tải trình xem đề PDF..." />
    ),
  }
);
const ExamWarmupModal = dynamic(() => import('./ExamWarmupModal').then((m) => ({ default: m.ExamWarmupModal })), { ssr: false });
const AntigravityConnectionModal = dynamic(() => import('./AntigravityConnectionModal').then((m) => ({ default: m.AntigravityConnectionModal })), { ssr: false });
const QuestionReportModal = dynamic(() => import('./QuestionReportModal').then((m) => ({ default: m.QuestionReportModal })), { ssr: false });
const TeacherControlPanel = dynamic(() => import('./TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })), { ssr: false });
const BillingCheckoutModal = dynamic(() => import('../BillingCheckoutModal').then((m) => ({ default: m.BillingCheckoutModal })), { ssr: false });
import { useListeningMockAudioGuard } from './studio/ExamCountdownTimer';
import {
  ExamHeaderBar,
  ExamLockedGate,
  ExamWelcomeSplash,
} from './studio/ExamHeaderBar';
import {
  ExamDraftResumeModal,
  ExamResultSummaryBanner,
} from './studio/ExamResultSummaryBanner';
import {
  DEFAULT_STARTER_CHIPS,
  extractTeachingStateUpdate,
  formatClock,
  sanitizeQuestionsForMockMode,
} from './studio/studio-helpers';
import { TutorDrawerPanel } from './studio/TutorDrawerPanel';
import { useExamAnnotations } from './studio/useExamAnnotations';
import { useExamDraft } from './studio/useExamDraft';
import { useExamPaperResources } from './studio/useExamPaperResources';
import { useExamShortcuts } from './studio/useExamShortcuts';
import { useExamTutorTurn } from './studio/useExamTutorTurn';
import { useTutorVoice } from './studio/useTutorVoice';
import { AntiTabSwitchBanner, useAntiTabSwitchGuard } from './studio/useAntiTabSwitchGuard';

interface ExamStudioProps {
  exam: ExamPaper;
  initialMode: 'tutor' | 'mock';
  initialQuestionId?: string;
  initialPartNumber?: number;
  onBack: () => void;
  onMockSessionActiveChange?: (active: boolean) => void;
  externalLeaveRequestTick?: number;
  onPracticeSimilar?: (preset: BuilderPracticePreset) => void;
  onResumeDraftExam?: (examId: string, mode: 'tutor' | 'mock', questionId?: string) => void;
}

export function ExamStudio({
  exam: rawExam,
  initialMode,
  initialQuestionId,
  initialPartNumber,
  onBack,
  onMockSessionActiveChange,
  externalLeaveRequestTick = 0,
  onPracticeSimilar,
  onResumeDraftExam,
}: ExamStudioProps) {
  const [mode, setMode] = useState<ExamMode>(initialMode);
  const [isPaused, setIsPaused] = useState(false);
  const [activePartScope, setActivePartScope] = useState<{
    partNum: number;
    label: string;
    questionNumbers: number[];
  } | null>(null);
  const [staticKeyEntry, setStaticKeyEntry] = useState<{
    examId: string;
    map: Record<string, string>;
  } | null>(null);

  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const setActivePlanTier = useWordNestStore((s) => s.setActivePlanTier);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const isCustomExam = useMemo(() => isCustomExamPaper(rawExam), [rawExam]);
  const examAccess = useMemo(
    () => canAccessExam(activePlanTier, rawExam.id, { isCustomExam }),
    [activePlanTier, rawExam.id, isCustomExam]
  );

  // Fetch answer keys ONLY in Tutor/Review mode (never during Mock mode — T4-13 / MR-02)
  useEffect(() => {
    if (!examAccess.allowed || mode === 'mock') return;
    if (!rawExam.answerKeyJsonUrl && isCustomExam) return;
    let cancelled = false;
    const controller = new AbortController();
    const loadKeys = rawExam.answerKeyJsonUrl
      ? fetch(rawExam.answerKeyJsonUrl, { signal: controller.signal })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) =>
            data && typeof data === 'object'
              ? ((data.answers && typeof data.answers === 'object' ? data.answers : data) as Record<string, string>)
              : null
          )
      : fetchExamAnswerKeysFromServer(rawExam.id, { signal: controller.signal });
    loadKeys
      .then((map) => {
        if (!cancelled && map) setStaticKeyEntry({ examId: rawExam.id, map });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [examAccess.allowed, isCustomExam, rawExam.id, rawExam.answerKeyJsonUrl, mode]);

  const staticKeyMap = staticKeyEntry?.examId === rawExam.id ? staticKeyEntry.map : null;

  // Lazy-load 0đ Tier-1 static Vietnamese explanations from entitlement-gated `/api/exam-explanations`
  const [staticExplRevision, setStaticExplRevision] = useState(0);

  const exam = useMemo<ExamPaper>(() => {
    // Never inject cached static explanations into exam state while taking a Mock Exam (T4-13)
    const staticBank = mode === 'mock' ? undefined : STATIC_EXAM_EXPLANATIONS[rawExam.id];
    if (!staticKeyMap && !staticBank) return rawExam;
    return {
      ...rawExam,
      questions: rawExam.questions.map((q) => {
        const key = staticKeyMap?.[String(q.number)] ?? staticKeyMap?.[q.id];
        const expl = staticBank?.[q.number];
        if (!key && !expl) return q;
        return {
          ...q,
          ...(typeof key === 'string' && key.trim()
            ? { correctAnswer: key.trim(), hasAnswerKey: true }
            : {}),
          ...(expl
            ? {
                explanationVi: expl.explanationVi || q.explanationVi,
                evidenceQuote: expl.evidenceQuote || q.evidenceQuote,
                trapNoteVi: expl.trapNoteVi || q.trapNoteVi,
                theoryTitle: expl.theoryTitle || q.theoryTitle,
                theoryFormula: expl.theoryFormula || q.theoryFormula,
              }
            : {}),
        };
      }),
    };
    // staticExplRevision triggers re-hydration once lazy JSON finishes loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawExam, staticKeyMap, staticExplRevision, mode]);

  // Sanitized questions rendered in UI components during `mode === 'mock'` so neither keys nor explanations sit in UI props (T4-13)
  const displayQuestions = useMemo(
    () => (mode === 'mock' ? sanitizeQuestionsForMockMode(exam.questions) : exam.questions),
    [exam.questions, mode]
  );

  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const recordExamAttempt = useWordNestStore((s) => s.recordExamAttempt);
  const resolveMistakesFromPractice = useWordNestStore((s) => s.resolveMistakesFromPractice);
  const completeJourneyNode = useWordNestStore((s) => s.completeJourneyNode);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const showToast = useWordNestStore((s) => s.showToast);
  const setExamStudioActive = useWordNestStore((s) => s.setExamStudioActive);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const learnerLevel = useWordNestStore((s) => s.learnerLevel);
  const words = useWordNestStore((s) => s.words);
  const examMistakes = useWordNestStore((s) => s.examMistakes);

  // Compact persistent Learner Profile fed to Cô My
  const learnerProfile = useMemo(
    () => buildStudioLearnerProfile(learnerLevel, words, examMistakes),
    [learnerLevel, words, examMistakes]
  );

  // Workspace layout & fullscreen
  const [expandedWorkspace, setExpandedWorkspace] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [paperWidthPct, setPaperWidthPct] = useState(64);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // LaTeX, transcript segments & audio cue management
  const {
    latexSource,
    paperMode,
    setPaperMode,
    typesettingLatex,
    preloadedTranscriptRef,
    preloadedSegmentsRef,
    timedSegments,
    listeningStateRef,
    audioCurrentSecRef,
    questionAudioMap,
    audioSeekRequest,
    playingQuestionNumber,
    handlePlayQuestionAudio,
    handleRestoreAudioSec,
    stopQuestionAudio,
    handleAudioPlayStateChange,
    handleAudioTimeUpdate,
    handleRequestAiTypesetSync,
    handleUpdateLatexSourceSync,
    handleSwitchToPdf,
  } = useExamPaperResources({ exam, mode, showToast });

  // Fetch server-gated Tier-1 static explanations ONLY in `tutor` or `review` mode (never during `mock` test or locked exams)
  useEffect(() => {
    if (!examAccess.allowed || mode === 'mock') return;
    let cancelled = false;
    void loadStaticExamExplanations(rawExam.id, { planTier: activePlanTier }).then((loaded) => {
      if (!cancelled && loaded) {
        setStaticExplRevision((v) => v + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [rawExam.id, mode, activePlanTier, examAccess.allowed]);

  // Track funnel event once per exam session start (0 PII, non-blocking)
  const trackedStartKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!examAccess.allowed) return;
    const startKey = `${rawExam.id}::${initialMode}`;
    if (trackedStartKeyRef.current === startKey) return;
    trackedStartKeyRef.current = startKey;
    trackProductEvent('exam_started', {
      exam_id: rawExam.id,
      mode: initialMode,
      exam_track: rawExam.track || 'toeic',
      total_questions: rawExam.questions.length,
    });
  }, [rawExam.id, rawExam.track, rawExam.questions.length, initialMode, examAccess.allowed]);

  // Welcome splash
  const [showExamWelcome, setShowExamWelcome] = useState<boolean>(true);
  const [welcomeFading, setWelcomeFading] = useState<boolean>(false);

  useEffect(() => {
    if (!showExamWelcome) return;
    const fadeTimer = window.setTimeout(() => setWelcomeFading(true), 2000);
    const hideTimer = window.setTimeout(() => {
      setShowExamWelcome(false);
      setWelcomeFading(false);
    }, 2320);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [showExamWelcome]);

  const dismissExamWelcome = useCallback(() => {
    setWelcomeFading(true);
    window.setTimeout(() => {
      setShowExamWelcome(false);
      setWelcomeFading(false);
    }, 180);
  }, []);

  // Question & answer state
  const [qIndex, setQIndex] = useState(() => {
    if (!initialQuestionId) return 0;
    const found = exam.questions.findIndex((q) => q.id === initialQuestionId);
    return found >= 0 ? found : 0;
  });
  const [mobilePane, setMobilePane] = useState<'paper' | 'sheet'>('paper');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const answersRef = useRef(answers);
  const qIndexRef = useRef(qIndex);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    qIndexRef.current = qIndex;
  }, [qIndex]);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const handleAntiTabWarn = useCallback((count: number) => showToast(`Chế độ kiểm tra lớp học: đã ghi nhận ${count} lần rời khỏi tab làm bài.`, 'error'), [showToast]);
  const antiTabGuard = useAntiTabSwitchGuard({ examId: rawExam.id, active: mode !== 'review', onWarn: handleAntiTabWarn });

  // Unlock mobile iOS/Android audio autoplay on first gesture
  useEffect(() => {
    return installMobileAudioUnlock();
  }, []);

  // PDF, lookup, grading, modals & AI Tutor state
  const pdfViewerRef = useRef<PdfExamViewerHandle | null>(null);
  const [pdfInfo, setPdfInfo] = useState<PdfExtractedInfo | null>(null);
  const [ocrPagesText] = useState<Record<number, string>>(() => exam.ocrPagesText || {});
  const [scanningPage, setScanningPage] = useState<number | null>(null);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [lookupCtx, setLookupCtx] = useState<{ word: string; sentence: string } | null>(null);

  const submittedRef = useRef(false);
  const [attemptResult, setAttemptResult] = useState<{
    summary: ExamAttemptSummary;
    perQuestionCorrect: Record<string, boolean>;
  } | null>(null);
  const [vocabImported, setVocabImported] = useState(false);
  const [showShareResultModal, setShowShareResultModal] = useState(false);

  // Live AI Teacher state (portrait eye-blink & composer input isolated in leaf components per T9-04)
  const persona = TEACHER_PERSONAS.minh;
  const [theoryCard, setTheoryCard] = useState<ActiveTheoryCard | null>(null);
  const [avatarEmotion, setAvatarEmotion] = useState<AvatarEmotion>('encouraging');
  const [thinking, setThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState<TutorChatMessage[]>(() =>
    initialMode === 'tutor'
      ? [
          {
            id: 'greet',
            role: 'teacher',
            text: 'Chọn câu cần hỏi hoặc bôi đen đoạn trên đề, cô My giải thích ngay tại đây.',
            replyChips: DEFAULT_STARTER_CHIPS,
            proactive: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : []
  );

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [leaveMockConfirmOpen, setLeaveMockConfirmOpen] = useState(false);
  const [prevLeaveRequestTick, setPrevLeaveRequestTick] = useState(externalLeaveRequestTick);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);

  const hasActiveMockSession = mode === 'mock' && !attemptResult;
  if (externalLeaveRequestTick !== prevLeaveRequestTick) {
    setPrevLeaveRequestTick(externalLeaveRequestTick);
    if (hasActiveMockSession) {
      setLeaveMockConfirmOpen(true);
    }
  }

  const chatMessagesRef = useRef<TutorChatMessage[]>(chatMessages);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const seenPartsRef = useRef<Set<string>>(new Set());
  const answerChangeCountRef = useRef<Record<string, number>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  const currentQuestion: ExamQuestion = exam.questions[qIndex] || exam.questions[0];
  const currentQuestionRef = useRef(currentQuestion);
  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  const hasPdfSource = Boolean(exam.pdfUrl || exam.pdfStorageId);

  const appendTeacherMessage = useCallback((msg: TutorChatMessage) => {
    setChatMessages((prev) => [...prev.slice(-59), msg]);
  }, []);

  // Modular hooks: Voice TTS queue, Annotations/Marks, Draft Auto-save
  const {
    voicePlayingMsgId,
    voiceLoadingMsgId,
    stopTutorVoice,
    enqueueTutorVoiceClause,
    playTutorVoice,
  } = useTutorVoice({
    geminiApiKey,
    tutorVoiceId: teacherSettings.tutorVoiceId,
    voiceRate: teacherSettings.voiceRate,
  });

  const {
    flagged,
    setFlagged,
    userStruckOpts,
    setUserStruckOpts,
    pdfTeacherMarks,
    setPdfTeacherMarks,
    clearPdfTeacherMarks,
    studentHighlights,
    setStudentHighlights,
    wordAnnotations,
    setWordAnnotations,
    annotations,
    setAnnotations,
    pushStudentAction,
    buildStudentWorkspaceSnapshot,
    handleWordAnnotationCreated,
    handlePdfHighlightCreated,
    handlePdfHighlightNoteSaved,
    toggleOptionElimination,
    handleToggleFlag,
  } = useExamAnnotations({
    questions: exam.questions,
    currentQuestion,
    mode,
    companionLevel: teacherSettings.companionLevel,
    setAvatarEmotion,
    appendTeacherMessage,
  });

  // MR-19: Defensive Listening Mock Timer sync & audio playback guard
  const {
    listeningAudioGuardRef, safeListeningTotalDurationSec, waitingForAudioStart,
    handleStudioAudioPlayStateChange, handleStudioAudioTimeUpdate,
    shouldDeferAutoSubmitNow, resetListeningAudioGuard,
  } = useListeningMockAudioGuard({
    examId: exam.id,
    isListeningExam: exam.skill === 'listening',
    hasAudioSource: exam.skill === 'listening' && Boolean(exam.audioUrl || exam.audioTracks?.length),
    durationMin: exam.durationMin, mode, timedSegments,
    onAudioPlayStateChange: handleAudioPlayStateChange,
    onAudioTimeUpdate: handleAudioTimeUpdate,
  });

  const {
    pendingDraft, timerSeedSec, timerResetKey, handleTimerTickSec,
    handleResumeDraft, handleDiscardDraft, clearDraftOnSubmit, getElapsedExamSec,
  } = useExamDraft({
    examId: exam.id, examTitle: exam.title, durationMin: exam.durationMin,
    safeTotalDurationSec: safeListeningTotalDurationSec,
    questions: exam.questions, preferredQuestionId: initialQuestionId, initialMode, mode,
    answers, flagged, userStruckOpts, wordAnnotations, studentHighlights, qIndex,
    setAnswers, setFlagged, setUserStruckOpts, setWordAnnotations, setStudentHighlights, setQIndex,
    audioCurrentSecRef, onRestoreAudioSec: handleRestoreAudioSec,
    onTimerReset: resetListeningAudioGuard, showToast,
  });

  // Sync browser/OS Fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (fs) setExpandedWorkspace(true);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        setExpandedWorkspace(true);
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setExpandedWorkspace((v) => !v);
    }
  }, []);

  // Hide Mobile Bottom Navigation while ExamStudio is mounted to reclaim vertical reading space (T2-04)
  useEffect(() => {
    setExamStudioActive(true);
    return () => {
      setExamStudioActive(false);
    };
  }, [setExamStudioActive]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopAllAudioChannels();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Silent initial connection check
  useEffect(() => {
    const controller = new AbortController();
    const headers: Record<string, string> = {};
    const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
    if (cleanKey) headers['x-gemini-key'] = cleanKey;

    fetch(
      `/api/exam-tutor?action=status&localEndpoint=${encodeURIComponent(teacherSettings.localEndpoint || '')}`,
      { headers, signal: controller.signal }
    )
      .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
      .then((data) => {
        if (data && mountedRef.current) setConnStatus(data);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [geminiApiKey, teacherSettings.localEndpoint]);

  const autoAnnotate = teacherSettings.autoAnnotate;
  const applyTeachingActions = useCallback(
    (
      actions: TeachingAction[],
      opts: { replaceAnnotations?: boolean; question?: ExamQuestion }
    ) => {
      if (!actions.length) return;
      const parsed = extractTeachingStateUpdate(actions, autoAnnotate, opts.question);

      if (parsed.nextAnns.length > 0) {
        setAnnotations((prev) =>
          opts.replaceAnnotations ? parsed.nextAnns : [...prev, ...parsed.nextAnns]
        );
      }
      if (parsed.focusMarks.length > 0) {
        setPdfTeacherMarks(parsed.focusMarks);
      }
      if (parsed.nextTheory) setTheoryCard(parsed.nextTheory);
      if (parsed.nextEmotion) setAvatarEmotion(parsed.nextEmotion);
    },
    [autoAnnotate, setAnnotations, setPdfTeacherMarks]
  );

  // Tutor 1-on-1 NDJSON streaming & offline instant coach hook
  const {
    requestTeacherTurn,
    abortTutorTurn,
    retryLastTutorTurn,
    fallbackNotice,
    dismissFallbackNotice,
  } = useExamTutorTurn({
    exam,
    geminiApiKey,
    teacherSettings,
    learnerProfile,
    activePdfPage,
    ocrPagesText,
    pdfInfo,
    latexSource,
    paperMode,
    pdfViewerRef,
    preloadedTranscriptRef,
    preloadedSegmentsRef,
    listeningStateRef,
    chatMessagesRef,
    buildStudentWorkspaceSnapshot,
    applyTeachingActions,
    appendTeacherMessage,
    setChatMessages,
    setThinking,
    setAvatarEmotion,
    enqueueTutorVoiceClause,
    playTutorVoice,
    showToast,
  });

  const handleAskTeacherSelection = useCallback(
    (payload: { page?: number; quote: string; note?: string }) => {
      if (mode === 'mock') {
        showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Cô My nhé!', 'default');
        return;
      }
      const curQ = currentQuestionRef.current;
      const userPrompt = payload.note
        ? `Cô ơi mình vừa đánh dấu đoạn "${payload.quote}" và ghi chú "${payload.note}". Theo cô suy luận này ổn cho câu ${curQ.number} không?`
        : `Cô ơi mình vừa bôi đen đoạn "${payload.quote}" trên đề. Chỗ này liên quan sao tới câu ${curQ.number} vậy cô?`;

      pushStudentAction(`Hỏi Cô My về "${payload.quote.slice(0, 45)}"`);
      setMobilePane('sheet');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          role: 'student',
          text: userPrompt,
          createdAt: new Date().toISOString(),
        },
      ]);

      void requestTeacherTurn({
        trigger: mode === 'review' ? 'review' : 'student_ask',
        question: curQ,
        userAnswer: answersRef.current[curQ.id],
        studentMessage: userPrompt,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [mode, pushStudentAction, requestTeacherTurn, showToast]
  );

  const handleWordLookup = useCallback((word: string, sentence: string) => {
    setLookupCtx({ word, sentence });
  }, []);

  const handleScanPdfPage = useCallback(
    async (pageNumber: number, _imageBase64: string) => {
      void _imageBase64;
      setScanningPage(null);
      showToast(
        `Trang ${pageNumber} đã sẵn sàng — bạn có thể bôi đen trực tiếp hoặc chuyển sang bản Đề chuẩn LaTeX.`,
        'default'
      );
    },
    [showToast]
  );

  // Submit & grade exam
  const handleSubmitExam = useCallback(
    (autoSubmitted = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;

      // Immediately silence Listening audio, Cô My TTS, and any in-flight AI stream (T4-14)
      stopAllAudioChannels();
      stopQuestionAudio();
      stopTutorVoice();
      abortTutorTurn();

      const elapsedSec = getElapsedExamSec();
      const freeExplLimit = getPlanEntitlements(activePlanTier).staticExplanationFreeLimit;
      const maxExplanations = isCustomExam || !Number.isFinite(freeExplLimit) ? null : freeExplLimit;
      // Scope grading & mistake logging to ONLY the selected Part when practicing a single Part (UX-301)
      const scopedExam =
        activePartScope && activePartScope.questionNumbers.length > 0
          ? (() => {
              const allowedSet = new Set(activePartScope.questionNumbers);
              const partQs = exam.questions.filter((q) => allowedSet.has(q.number));
              return partQs.length > 0
                ? { ...exam, title: `${exam.title} · ${activePartScope.label}`, questions: partQs }
                : exam;
            })()
          : exam;
      const hasLocalKeys = scopedExam.questions.some((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim()));
      const finalizeGradedResult = (
        summary: ExamAttemptSummary,
        mistakes: ReturnType<typeof gradeExamAttempt>['mistakes'],
        perQuestionCorrect: Record<string, boolean>,
        hasKeyed: boolean
      ) => {
        recordExamAttempt(summary, mistakes);
        clearDraftOnSubmit();
        if (hasKeyed) {
          const correctIds = Object.entries(perQuestionCorrect).filter(([, ok]) => ok).map(([id]) => id);
          const resolved = resolveMistakesFromPractice(correctIds, { examId: scopedExam.id, isMistakeDrill: rawExam.id.startsWith('wn-mistake-') });
          if (resolved.newlyResolvedCount > 0) showToast(`Đã khắc phục hoàn toàn ${resolved.newlyResolvedCount} câu trong Sổ lỗi!`, 'success');
        }
        if (isCustomExam) {
          const completedStageName = consumePendingJourneyPracticeStage(completeJourneyNode);
          if (completedStageName) {
            showToast(`Hoàn thành Ải 3 (${completedStageName}) +30 XP!`, 'success');
          }
        }
        trackProductEvent('exam_submitted', { exam_id: exam.id, mode: initialMode, auto_submitted: autoSubmitted, correct_count: summary.correctCount, total_count: summary.totalCount, duration_sec: elapsedSec });
        setAttemptResult({ summary, perQuestionCorrect });
        setMode('review');
        const ratio = summary.totalCount > 0 ? summary.correctCount / summary.totalCount : 0;
        if (hasKeyed && ratio >= 0.7) confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 }, disableForReducedMotion: true });
        const wrapMsg = hasKeyed
          ? autoSubmitted
            ? `⏱️ **Hết giờ làm bài!** Bạn đạt **${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel})**.\n\nBấm vào bất kỳ câu nào bị sai bên Phiếu trả lời hoặc bấm **"Hỏi Cô My"** để mình gạch thẳng chỗ bẫy trên đề và chữa chi tiết nhé!`
            : `🎉 **Hoàn thành bài làm!** Bạn đúng **${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel})**.\n\nMuốn mình mổ xẻ câu nào trước thì bấm thẳng vào câu đó để xem dẫn chứng tô vàng & bẫy gạch đỏ ngay trên đề nhé!`
          : `✅ **Đã lưu phiếu trả lời (${summary.scoreLabel})!** Bấm vào câu nào bạn muốn chữa để mình phân tích trực tiếp trên đề nhé!`;
        setAvatarEmotion(hasKeyed && ratio >= 0.7 ? 'celebrating' : 'encouraging');
        appendTeacherMessage({ id: `sum_${Date.now()}`, role: 'teacher', text: wrapMsg, replyChips: ['Chữa giúp mình câu đang chọn chi tiết', 'Mình hay dính bẫy dạng nào nhất?'], proactive: true, createdAt: new Date().toISOString() });
      };
      if (hasLocalKeys && rawExam.isCustomPdf) {
        const local = gradeExamAttempt({ exam: scopedExam, answers: answersRef.current, mode: initialMode, durationSec: elapsedSec, maxExplanations });
        finalizeGradedResult(local.summary, local.mistakes, local.perQuestionCorrect, true);
        return;
      }
      void submitAndReconcileExamAttempt({ examId: scopedExam.id, examTitle: scopedExam.title, answers: answersRef.current, mode: initialMode, elapsedSec, questions: scopedExam.questions, isCustomExam }).then((outcome) => {
        if (outcome.kind === 'graded') {
          if (outcome.answerKeys && Object.keys(outcome.answerKeys).length > 0) setStaticKeyEntry({ examId: rawExam.id, map: outcome.answerKeys });
          finalizeGradedResult(outcome.summary, outcome.mistakes, outcome.perQuestionCorrect, outcome.hasKeyed);
        } else if (outcome.kind === 'queued_offline') {
          clearDraftOnSubmit();
          setMode('review');
          showToast('Đang ngoại tuyến — bài làm đã lưu an toàn, sẽ tự động chấm khi có mạng!', 'default');
          appendTeacherMessage({ id: `pending_${Date.now()}`, role: 'teacher', text: '📡 **Đã lưu bài làm chờ chấm trực tuyến!** Hệ thống sẽ tự động chấm điểm chính xác ngay khi có Internet trở lại.', proactive: true, createdAt: new Date().toISOString() });
        } else if (outcome.kind === 'plan_expired') {
          submittedRef.current = false;
          setShowUpgradeModal(true);
          showToast(outcome.error, 'error');
        } else if (hasLocalKeys) {
          const local = gradeExamAttempt({ exam: scopedExam, answers: answersRef.current, mode: initialMode, durationSec: elapsedSec, maxExplanations });
          finalizeGradedResult(local.summary, local.mistakes, local.perQuestionCorrect, true);
        } else {
          showToast(outcome.error, 'error');
          submittedRef.current = false;
        }
      });
    },
    [
      exam,
      activePartScope,
      initialMode,
      activePlanTier,
      isCustomExam,
      stopQuestionAudio,
      stopTutorVoice,
      abortTutorTurn,
      getElapsedExamSec,
      recordExamAttempt,
      resolveMistakesFromPractice,
      completeJourneyNode,
      clearDraftOnSubmit,
      appendTeacherMessage,
      rawExam.id,
      rawExam.isCustomPdf,
      showToast,
    ]
  );

  const handleSubmitExamRef = useRef(handleSubmitExam);
  useEffect(() => {
    handleSubmitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  // Guard accidental tab close / F5 while an unsubmitted Mock Exam is active (T3-03)
  useEffect(() => {
    onMockSessionActiveChange?.(hasActiveMockSession);
    if (!hasActiveMockSession || typeof window === 'undefined') {
      return () => {
        onMockSessionActiveChange?.(false);
      };
    }
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      onMockSessionActiveChange?.(false);
    };
  }, [hasActiveMockSession, onMockSessionActiveChange]);

  const handleAutoSubmitOnTimeUp = useCallback((): boolean => {
    if (shouldDeferAutoSubmitNow()) return false;
    if (!submittedRef.current) {
      setSubmitConfirmOpen(false);
      setLeaveMockConfirmOpen(false);
      handleSubmitExamRef.current(true);
    }
    return true;
  }, [shouldDeferAutoSubmitNow]);

  const handleManualSubmitExam = useCallback(() => {
    if (submittedRef.current) return;
    setSubmitConfirmOpen(true);
  }, []);

  const handleConfirmSubmitExam = useCallback(() => {
    setSubmitConfirmOpen(false);
    handleSubmitExam(false);
  }, [handleSubmitExam]);

  const exitExamStudioNow = useCallback(() => {
    setLeaveMockConfirmOpen(false);
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onBack();
  }, [onBack]);

  const handleRequestBack = useCallback(() => {
    if (mode === 'mock' && !submittedRef.current) {
      setLeaveMockConfirmOpen(true);
      return;
    }
    exitExamStudioNow();
  }, [mode, exitExamStudioNow]);

  // Proactive Companion Trigger #1: Entering a new Part
  useEffect(() => {
    if (mode !== 'tutor' || exam.isCustomPdf) return;
    if (
      teacherSettings.companionLevel === 'silent' ||
      teacherSettings.companionLevel === 'on_demand'
    ) {
      return;
    }

    const partKey = currentQuestion.partLabel;
    const isNewPart = !seenPartsRef.current.has(partKey);
    const shouldFire =
      teacherSettings.companionLevel === 'active'
        ? isNewPart || Boolean(currentQuestion.trapQuote)
        : isNewPart;

    if (!shouldFire) return;
    seenPartsRef.current.add(partKey);

    const delayMs = teacherSettings.proactiveFrequency === 'low' ? 900 : 250;
    const t = setTimeout(() => {
      void requestTeacherTurn({
        trigger: 'proactive_enter',
        question: currentQuestion,
        userAnswer: answersRef.current[currentQuestion.id],
        replaceAnnotations: true,
        recordInChat: true,
      });
    }, delayMs);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex, mode, teacherSettings.companionLevel]);

  // Auto-scroll conversation log to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length, thinking]);

  const handleGapDraftChange = useCallback(
    (idx: number, q: ExamQuestion, val: string) => {
      if (mode === 'review') return;
      if (idx !== qIndexRef.current) {
        abortTutorTurn();
        stopTutorVoice();
        setThinking(false);
        setAvatarEmotion('idle');
      }
      setQIndex(idx);
      setAnswers((prev) => ({ ...prev, [q.id]: val }));
    },
    [mode, abortTutorTurn, stopTutorVoice]
  );

  const handleSelectAnswer = useCallback(
    (idx: number, q: ExamQuestion, val: string) => {
      if (mode === 'review') return;
      if (idx !== qIndexRef.current) {
        abortTutorTurn();
        stopTutorVoice();
        setThinking(false);
        setAvatarEmotion('idle');
      }
      setQIndex(idx);
      setAnswers((prev) => ({ ...prev, [q.id]: val }));
      const changes = (answerChangeCountRef.current[q.id] || 0) + 1;
      answerChangeCountRef.current[q.id] = changes;
      if (val.trim()) {
        pushStudentAction(`Chọn "${val.trim()}" cho Câu ${q.number}`);
      }

      if (mode === 'tutor' && val.trim() && !exam.isCustomPdf) {
        const hasInstantTier1 = Boolean(getStaticQuestionExplanation(exam.id, q));
        if (teacherSettings.companionLevel === 'active' && !hasInstantTier1) {
          void requestTeacherTurn({
            trigger: 'after_answer',
            question: q,
            userAnswer: val,
            replaceAnnotations: true,
            recordInChat: true,
          });
        } else if (
          teacherSettings.companionLevel === 'gentle' &&
          changes === 3 &&
          !hasInstantTier1
        ) {
          void requestTeacherTurn({
            trigger: 'proactive_stuck',
            question: q,
            userAnswer: val,
            replaceAnnotations: false,
            recordInChat: true,
          });
        }
      }
    },
    [
      mode,
      exam.id,
      exam.isCustomPdf,
      teacherSettings.companionLevel,
      abortTutorTurn,
      stopTutorVoice,
      pushStudentAction,
      requestTeacherTurn,
    ]
  );

  useExamShortcuts({ questions: exam.questions, qIndex, mode, isPaused, onChangeIndex: setQIndex, onSelectAnswer: handleSelectAnswer, onToggleFlag: handleToggleFlag });

  // Smooth Draggable Split Divider handlers
  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsResizingSplit(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingSplit) return;
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setPaperWidthPct(Math.max(48, Math.min(78, Math.round(pct * 10) / 10)));
  };

  const handleSplitPointerUp = () => {
    if (isResizingSplit) setIsResizingSplit(false);
  };

  const selectQuestionRow = useCallback(
    (idx: number) => {
      const q = exam.questions[idx];
      if (!q) return;
      // T5-07: Immediately cancel in-flight NDJSON tutor stream & stop previous question voice on question switch
      abortTutorTurn();
      stopTutorVoice();
      setThinking(false);
      setAvatarEmotion('idle');
      setQIndex(idx);
      setTheoryCard(null);
      setAnnotations([]);

      if (paperMode === 'word') {
        const el = document.querySelector(`[data-question-number="${q.number}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (paperMode === 'pdf' && q.questionPage) {
        pdfViewerRef.current?.scrollToPage(
          mode === 'review' ? q.evidencePage || q.questionPage : q.questionPage
        );
      }
      // Note (T4-14): Never auto-call `/api/exam-tutor` on bare question click in review mode;
      // QuickExplanationCard already displays 0đ static explanations immediately, and Cô My is
      // invoked only when the learner explicitly asks.
    },
    [exam.questions, paperMode, mode, abortTutorTurn, stopTutorVoice, setAnnotations]
  );

  // Decoupled from composer input state (T9-04): receives text directly from TutorChatInputBar
  const handleSendStudentChat = useCallback(
    (rawText: string, targetQuestion?: ExamQuestion) => {
      const text = rawText.trim();
      if (!text) return;
      if (mode === 'mock') {
        showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Cô My nhé!', 'default');
        return;
      }

      let q = targetQuestion || currentQuestionRef.current;
      if (!targetQuestion) {
        const mentionedMatch = text.match(/(?:câu|cau|question|q\.?)\s*#?\s*(\d{1,3})\b/i);
        if (mentionedMatch) {
          const mNum = parseInt(mentionedMatch[1], 10);
          const mIdx = exam.questions.findIndex((item) => item.number === mNum);
          if (mIdx >= 0) {
            q = exam.questions[mIdx];
            if (mIdx !== qIndexRef.current) setQIndex(mIdx);
          }
        }
      }
      setMobilePane('sheet');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          role: 'student',
          text,
          createdAt: new Date().toISOString(),
        },
      ]);

      const audioCtx =
        listeningStateRef.current && exam.skill === 'listening'
          ? ` [Đang nghe Audio: "${listeningStateRef.current.trackTitle}" tại mốc ${formatClock(
              listeningStateRef.current.currentSec
            )}]`
          : '';

      void requestTeacherTurn({
        trigger: mode === 'review' ? 'review' : 'student_ask',
        question: q,
        userAnswer: answersRef.current[q.id],
        studentMessage: text + audioCtx,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [mode, exam.skill, exam.questions, listeningStateRef, requestTeacherTurn, showToast]
  );

  const handleAskTeacherQuestion = useCallback(
    (idx: number, q: ExamQuestion) => {
      selectQuestionRow(idx);
      if (exam.skill === 'listening') {
        const audioNote = listeningStateRef.current
          ? ` (đang nghe ${listeningStateRef.current.trackTitle} ở mốc ${formatClock(listeningStateRef.current.currentSec)})`
          : '';
        handleSendStudentChat(
          `Hướng dẫn chi tiết câu ${q.number}${audioNote}: đoạn băng nghe này nói gì và chọn đáp án nào vậy cô?`,
          q
        );
      } else {
        handleSendStudentChat(
          `Hướng dẫn chi tiết câu ${q.number}: câu này trong đề đọc giải thích thế nào và chọn đáp án nào vậy cô?`,
          q
        );
      }
    },
    [exam.skill, selectQuestionRow, listeningStateRef, handleSendStudentChat]
  );

  const interactiveExamControls = useMemo<InteractiveExamControls>(
    () => ({
      questions: displayQuestions,
      answers,
      mode,
      activeQIndex: qIndex,
      userStruckOpts,
      flagged,
      annotations,
      activePlanTier,
      isCustomExam,
      isListening: exam.skill === 'listening',
      examTitle: exam.title,
      audioUrl: exam.audioUrl,
      audioTracks: exam.audioTracks,
      transcriptPdfUrl: mode === 'mock' ? undefined : exam.transcriptPdfUrl,
      answerKeyPdfUrl: mode === 'mock' ? undefined : exam.answerKeyPdfUrl,
      questionAudioMap: mode === 'mock' ? undefined : questionAudioMap,
      timedSegments: mode === 'mock' ? undefined : timedSegments,
      audioSeekRequest,
      playingQuestionNumber,
      onPlayQuestionAudio: handlePlayQuestionAudio,
      onOpenUpgrade: () => setShowUpgradeModal(true),
      onAudioPlayStateChange: handleStudioAudioPlayStateChange,
      onAudioTimeUpdate: handleStudioAudioTimeUpdate,
      onSelectQuestion: selectQuestionRow,
      onSelectAnswer: handleSelectAnswer,
      onGapDraftChange: handleGapDraftChange,
      onToggleStrike: toggleOptionElimination,
      onToggleFlag: handleToggleFlag,
      onAskTeacherQuestion: handleAskTeacherQuestion,
    }),
    [
      displayQuestions,
      exam.skill,
      exam.title,
      exam.audioUrl,
      exam.audioTracks,
      exam.transcriptPdfUrl,
      exam.answerKeyPdfUrl,
      questionAudioMap,
      timedSegments,
      audioSeekRequest,
      playingQuestionNumber,
      handlePlayQuestionAudio,
      handleStudioAudioPlayStateChange,
      handleStudioAudioTimeUpdate,
      answers,
      mode,
      qIndex,
      userStruckOpts,
      flagged,
      annotations,
      activePlanTier,
      isCustomExam,
      selectQuestionRow,
      handleSelectAnswer,
      handleGapDraftChange,
      toggleOptionElimination,
      handleToggleFlag,
      handleAskTeacherQuestion,
    ]
  );

  const handleImportExamVocab = useCallback(() => {
    if (vocabImported || exam.vocabHighlights.length === 0) return;
    const folder = createFolder(exam.track === 'ielts_academic' ? 'IELTS Reading' : 'TOEIC LR');
    const res = bulkAddWords(
      exam.vocabHighlights.map((v) => ({
        word: v.word,
        phonetic: v.phonetic,
        meaning: v.meaning,
        example: v.example,
        type: v.type,
        level: v.level,
      })),
      folder?.id
    );
    setVocabImported(true);
    showToast(
      `Đã nạp ${res.added} từ học thuật vào thư mục "${folder?.name || 'Từ điển'}"!`,
      'success'
    );
  }, [vocabImported, exam.vocabHighlights, exam.track, createFolder, bulkAddWords, showToast]);

  const handleStopThinking = useCallback(() => {
    abortTutorTurn();
    stopTutorVoice();
    setThinking(false);
    setAvatarEmotion('idle');
  }, [abortTutorTurn, stopTutorVoice]);

  const handleHighlightEvidence = useCallback(
    (quote: string, questionNumber: number) => {
      const cleaned = quote.trim();
      if (!cleaned) return;
      setPdfTeacherMarks([
        { id: `ev-${questionNumber}`, quote: cleaned, color: 'gold', kind: 'highlight', label: `Dẫn chứng Q${questionNumber}`, questionNumber },
      ]);
    },
    [setPdfTeacherMarks]
  );

  const handleToggleVoiceEnabled = useCallback(() => {
    if (teacherSettings.voiceEnabled) {
      stopTutorVoice();
      updateTeacherSettings({ voiceEnabled: false });
    } else {
      updateTeacherSettings({ voiceEnabled: true });
    }
  }, [teacherSettings.voiceEnabled, stopTutorVoice, updateTeacherSettings]);

  const handleAskDeepCoMy = useCallback(
    (question: ExamQuestion, userChoice: string) => {
      void requestTeacherTurn({
        trigger: mode === 'review' ? 'review' : 'student_ask',
        question,
        userAnswer: userChoice || undefined,
        studentMessage: `Giải thích chi tiết giúp mình Câu ${question.number} và chỉ rõ bẫy cần tránh nhé!`,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [mode, requestTeacherTurn]
  );

  const handlePlayVoiceMessage = useCallback(
    (msgId: string, script: string) => {
      void playTutorVoice(msgId, script);
    },
    [playTutorVoice]
  );

  const handleDismissTheoryCard = useCallback(() => setTheoryCard(null), []);
  const handleOpenWarmup = useCallback(() => setShowWarmupModal(true), []);
  const handleOpenSettings = useCallback(() => setShowSettingsModal(true), []);
  const handleOpenReportModal = useCallback(() => setReportModalOpen(true), []);
  const handleToggleExpandedWorkspace = useCallback(() => setExpandedWorkspace((v) => !v), []);
  const handleToggleFullscreenClick = useCallback(() => void toggleFullscreen(), [toggleFullscreen]);
  const handleOpenShareModal = useCallback(() => setShowShareResultModal(true), []);
  const handleCloseShareModal = useCallback(() => setShowShareResultModal(false), []);
  const handleExtractedInfo = useCallback((info: PdfExtractedInfo) => setPdfInfo(info), []);
  const handleActivePageChange = useCallback((page: number) => setActivePdfPage(page), []);

  const answeredCount = useMemo(
    () => exam.questions.filter((q) => Boolean((answers[q.id] || '').trim())).length,
    [exam.questions, answers]
  );

  const latestTeacherMsg = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      if (chatMessages[i].role === 'teacher') return chatMessages[i];
    }
    return null;
  }, [chatMessages]);

  const contextualQuickPrompts = useMemo(
    () =>
      getContextualQuickPrompts({
        questionNumber: currentQuestion?.number,
        partLabel: currentQuestion?.partLabel,
        skillTags: currentQuestion?.skillTags,
        examId: exam.id,
        hasAnswered: Boolean(currentQuestion && answers[currentQuestion.id]),
        isReviewMode: mode === 'review',
      }),
    [currentQuestion, exam.id, answers, mode]
  );

  const activeReplyChips = useMemo(
    () =>
      latestTeacherMsg?.questionId === currentQuestion?.id &&
      latestTeacherMsg?.replyChips &&
      latestTeacherMsg.replyChips.length > 0
        ? latestTeacherMsg.replyChips
        : contextualQuickPrompts.length > 0
          ? contextualQuickPrompts
          : DEFAULT_STARTER_CHIPS,
    [latestTeacherMsg, currentQuestion?.id, contextualQuickPrompts]
  );

  const currentQuestionOrder = useMemo(
    () => Math.max(1, exam.questions.findIndex((q) => q.id === currentQuestion?.id) + 1),
    [exam.questions, currentQuestion?.id]
  );

  const handleActivePartChange = useCallback(
    (part: { partNum: number; label: string; questionNumbers: number[] } | null) => {
      setActivePartScope(part);
      if (part?.questionNumbers[0] && exam.skill === 'listening') {
        const cue = questionAudioMap[part.questionNumbers[0]];
        if (cue) handleRestoreAudioSec(cue.startSec);
      }
    },
    [exam.skill, questionAudioMap, handleRestoreAudioSec]
  );

  if (!examAccess.allowed) {
    return <ExamLockedGate reasonVi={examAccess.reasonVi} onBack={onBack} />;
  }

  return (
    <div
      data-testid="exam-studio-root"
      data-zone="exam"
      className={
        expandedWorkspace
          ? 'fixed inset-0 z-40 flex flex-col gap-1.5 sm:gap-2.5 p-2 sm:p-3 overflow-hidden'
          : 'fixed top-14 bottom-0 top-[var(--shell-header-h)] lg:top-0 lg:bottom-0 left-0 lg:left-[var(--shell-sidebar-w)] right-0 z-30 flex flex-col gap-1.5 sm:gap-2.5 p-2 sm:p-3 overflow-hidden'
      }
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {showExamWelcome && (
        <ExamWelcomeSplash
          badge={exam.badge}
          title={exam.title}
          totalQuestions={exam.questions.length}
          durationMin={exam.durationMin}
          mode={mode}
          fading={welcomeFading}
          onDismiss={dismissExamWelcome}
          onOpenWarmup={handleOpenWarmup}
        />
      )}

      <ExamHeaderBar
        badge={activePartScope ? `${exam.badge} · ${activePartScope.label}` : exam.badge}
        title={exam.title}
        mode={mode}
        paperMode={paperMode}
        hasPdfSource={hasPdfSource}
        answeredCount={answeredCount}
        totalQuestions={activePartScope?.questionNumbers.length || exam.questions.length}
        scoreLabel={attemptResult?.summary.scoreLabel}
        timerResetKey={timerResetKey}
        timerSeedSec={timerSeedSec}
        safeTotalDurationSec={safeListeningTotalDurationSec}
        waitingForAudioStart={waitingForAudioStart}
        listeningAudioGuardRef={listeningAudioGuardRef}
        isPaused={isPaused || Boolean(pendingDraft)}
        onTogglePause={() => {
          setIsPaused((prev) => {
            if (!prev) stopAllAudioChannels();
            return !prev;
          });
        }}
        expandedWorkspace={expandedWorkspace}
        isFullscreen={isFullscreen}
        onBack={handleRequestBack}
        onSetPaperMode={setPaperMode}
        onAutoSubmitOnTimeUp={handleAutoSubmitOnTimeUp}
        onTimerTickSec={handleTimerTickSec}
        onOpenWarmup={handleOpenWarmup}
        onToggleExpandedWorkspace={handleToggleExpandedWorkspace}
        onToggleFullscreen={handleToggleFullscreenClick}
        onOpenSettings={handleOpenSettings}
        onSubmitExam={handleManualSubmitExam}
      />

      <AntiTabSwitchBanner enabled={antiTabGuard.enabled && mode !== 'review'} switchCount={antiTabGuard.switchCount} />

      {mode === 'review' && attemptResult && (
        <ExamResultSummaryBanner
          badge={exam.badge}
          examTitle={exam.title}
          summary={attemptResult.summary}
          vocabHighlightsCount={exam.vocabHighlights.length}
          vocabImported={vocabImported}
          showShareResultModal={showShareResultModal}
          onOpenShareModal={handleOpenShareModal}
          onCloseShareModal={handleCloseShareModal}
          onImportVocab={handleImportExamVocab}
          onPracticeMistakes={() => {
            try {
              window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
            } catch {
              // ignore storage restrictions
            }
            handleRequestBack();
          }}
          onToast={showToast}
        />
      )}

      <ExamReturnToDraftBanner
        isCustomExam={isCustomExam}
        mode={mode}
        onResumeDraftExam={onResumeDraftExam}
      />

      <ExamMobilePaneToggle
        mobilePane={mobilePane}
        paperMode={paperMode}
        mode={mode}
        answeredCount={answeredCount}
        totalQuestions={exam.questions.length}
        onSelectPane={setMobilePane}
      />

      {/* ═══ MAIN RESIZABLE 2-PANE WORKSPACE ═══ */}
      <div
        ref={splitContainerRef}
        className={`flex flex-col lg:flex-row items-stretch flex-1 min-h-0 ${
          isResizingSplit ? 'select-none' : ''
        }`}
      >
        {/* LEFT PANE: WORD-STYLE LATEX EXAM PAPER / ORIGINAL PDF */}
        <section
          className={`min-h-0 h-full min-w-0 flex flex-col ${
            mobilePane === 'paper'
              ? 'flex flex-1 lg:flex-none lg:shrink-0 lg:basis-[var(--wn-paper-width)]'
              : 'hidden lg:flex lg:flex-none lg:shrink-0 lg:basis-[var(--wn-paper-width)]'
          }`}
          style={{ '--wn-paper-width': `${paperWidthPct}%` } as React.CSSProperties}
        >
          {paperMode === 'word' && !latexSource && typesettingLatex ? (
            <div
              className="flex flex-col items-center justify-center h-full rounded-2xl border p-8 text-center gap-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <Sparkles className="w-7 h-7 animate-pulse" style={{ color: 'var(--accent-text)' }} />
              <div className="space-y-1">
                <p className="text-sm font-bold">Đang tự động biên tập đề chuẩn LaTeX...</p>
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Hệ thống đang trích xuất &amp; dàn trang {exam.title} để bạn làm bài trực tiếp ngay
                  trên đề.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSwitchToPdf}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--text2)',
                }}
              >
                Mở ngay Bản gốc PDF
              </button>
            </div>
          ) : paperMode === 'word' && latexSource ? (
            <WordPaperEditor
              latexSource={latexSource}
              examTitle={exam.title}
              hasPdfOriginal={hasPdfSource}
              isCustomPdf={exam.isCustomPdf}
              typesetting={typesettingLatex}
              teacherMarks={pdfTeacherMarks}
              onClearTeacherMarks={clearPdfTeacherMarks}
              interactiveExam={interactiveExamControls}
              annotations={wordAnnotations}
              onAnnotationsChange={setWordAnnotations}
              onAnnotationCreated={handleWordAnnotationCreated}
              onSwitchToPdf={hasPdfSource ? handleSwitchToPdf : undefined}
              onRequestAiTypeset={exam.isCustomPdf ? handleRequestAiTypesetSync : undefined}
              onUpdateLatexSource={handleUpdateLatexSourceSync}
              onAskTeacherSelection={handleAskTeacherSelection}
              onWordLookup={handleWordLookup}
              initialPartNumber={initialPartNumber}
              onActivePartChange={handleActivePartChange}
            />
          ) : (
            <div className="flex flex-col h-full min-h-0">
              <div className="flex-1 min-h-0">
                <PdfExamViewer
                  viewerRef={pdfViewerRef}
                  pdfUrl={exam.pdfUrl}
                  pdfStorageId={exam.pdfStorageId}
                  pdfTitle={exam.title}
                  interactiveExam={interactiveExamControls}
                  studentHighlights={studentHighlights}
                  ocrPagesText={ocrPagesText}
                  scanningPage={scanningPage}
                  onStudentHighlightsChange={setStudentHighlights}
                  onHighlightCreated={handlePdfHighlightCreated}
                  onHighlightNoteSaved={handlePdfHighlightNoteSaved}
                  onAskTeacherSelection={handleAskTeacherSelection}
                  onScanPageRequest={handleScanPdfPage}
                  onExtractedInfo={handleExtractedInfo}
                  onActivePageChange={handleActivePageChange}
                />
              </div>
            </div>
          )}
        </section>

        {/* DRAGGABLE VERTICAL SPLIT HANDLE */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi độ rộng đề thi và phiếu trả lời"
          title="Kéo trái/phải để phóng rộng đề thi · Nhấp đúp để đặt lại"
          onPointerDown={handleSplitPointerDown}
          onPointerMove={handleSplitPointerMove}
          onPointerUp={handleSplitPointerUp}
          onPointerCancel={handleSplitPointerUp}
          onDoubleClick={() => setPaperWidthPct(66)}
          className="hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize group"
        >
          <div
            className="w-1 h-14 rounded-full transition-all group-hover:h-24"
            style={{ backgroundColor: isResizingSplit ? 'var(--accent)' : 'var(--border)' }}
          />
        </div>

        {/* RIGHT PANE: FULL-HEIGHT 1-ON-1 CHAT WITH CÔ MY */}
        <TutorDrawerPanel
          visibleOnMobile={mobilePane === 'sheet'}
          examId={exam.id}
          targetLevel={exam.targetLevel}
          questions={displayQuestions}
          currentQuestion={displayQuestions[qIndex] || displayQuestions[0]}
          currentQuestionOrder={currentQuestionOrder}
          qIndex={qIndex}
          answers={answers}
          flagged={flagged}
          answeredCount={answeredCount}
          mode={mode}
          activePlanTier={activePlanTier}
          isCustomExam={isCustomExam}
          staticExplRevision={staticExplRevision}
          personaName={persona.name}
          personaAccentColor={persona.accentColor}
          avatarEmotion={avatarEmotion}
          voiceEnabled={teacherSettings.voiceEnabled}
          thinking={thinking}
          chatMessages={chatMessages}
          theoryCard={theoryCard}
          voicePlayingMsgId={voicePlayingMsgId}
          voiceLoadingMsgId={voiceLoadingMsgId}
          activeReplyChips={activeReplyChips}
          fallbackNotice={fallbackNotice}
          geminiApiKey={geminiApiKey}
          chatEndRef={chatEndRef}
          onToggleVoiceEnabled={handleToggleVoiceEnabled}
          onSelectQuestionRow={selectQuestionRow}
          onOpenReportModal={handleOpenReportModal}
          onAskDeepCoMy={handleAskDeepCoMy}
          onPlayVoiceMessage={handlePlayVoiceMessage}
          onStopVoice={stopTutorVoice}
          onRetryInterrupted={retryLastTutorTurn}
          onDismissFallbackNotice={dismissFallbackNotice}
          onDismissTheoryCard={handleDismissTheoryCard}
          onSendMessage={handleSendStudentChat}
          onStopThinking={handleStopThinking}
          onEmotionChange={setAvatarEmotion}
          onSttThinkingChange={setThinking}
          onShowToast={showToast}
          onOpenUpgrade={() => setShowUpgradeModal(true)}
          onToggleMobilePane={() => setMobilePane((p) => (p === 'paper' ? 'sheet' : 'paper'))}
          onHighlightEvidence={handleHighlightEvidence}
          onPracticeSimilar={onPracticeSimilar}
        />
      </div>

      {/* Word Lookup Popover */}
      {lookupCtx && <WordLookupPopover word={lookupCtx.word} contextSentence={lookupCtx.sentence} onClose={() => setLookupCtx(null)} />}

      {/* Modals */}
      {pendingDraft && mode !== 'review' && (
        <ExamDraftResumeModal pendingDraft={pendingDraft} questions={exam.questions} onResume={handleResumeDraft} onDiscard={handleDiscardDraft} />
      )}

      {reportModalOpen && currentQuestion && (
        <QuestionReportModal
          examId={exam.id}
          examTitle={exam.title}
          questionId={currentQuestion.id}
          questionNumber={currentQuestion.number}
          onClose={() => setReportModalOpen(false)}
          onSubmitted={(qNum) => {
            setReportModalOpen(false);
            showToast(`Cảm ơn bạn! Đã ghi nhận báo lỗi cho Câu ${qNum}.`, 'success');
          }}
        />
      )}

      {showWarmupModal && <ExamWarmupModal exam={exam} onClose={() => setShowWarmupModal(false)} />}

      {showUpgradeModal && (
        <BillingCheckoutModal
          open={showUpgradeModal}
          initialSku="self_study_year"
          onClose={() => setShowUpgradeModal(false)}
          onActivated={async () => {
            try {
              const res = await fetch('/api/auth/me', { cache: 'no-store' });
              const data = res.ok ? ((await res.json()) as { effectivePlanTier?: typeof activePlanTier }) : null;
              const nextTier = data?.effectivePlanTier || 'self_study';
              setActivePlanTier(nextTier);
              if (await loadStaticExamExplanations(rawExam.id, { planTier: nextTier })) {
                setStaticExplRevision((v) => v + 1);
              }
            } catch { /* ignore */ }
          }}
        />
      )}

      {showSettingsModal && (
        <TeacherControlPanel
          open={showSettingsModal}
          settings={teacherSettings}
          onChange={updateTeacherSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showConnectModal && (
        <AntigravityConnectionModal
          open={showConnectModal}
          settings={teacherSettings}
          geminiApiKey={geminiApiKey}
          status={connStatus}
          onStatusUpdate={setConnStatus}
          onChangeSettings={updateTeacherSettings}
          onClose={() => setShowConnectModal(false)}
        />
      )}

      {/* T3-03: In-app Submit & Leave Mock Confirmation Dialogs */}
      <ConfirmDialog
        open={submitConfirmOpen && mode !== 'review'}
        variant={(activePartScope?.questionNumbers.length || exam.questions.length) - answeredCount > 0 ? 'warning' : 'primary'}
        title="Xác nhận nộp bài thi?"
        description={
          (activePartScope?.questionNumbers.length || exam.questions.length) - answeredCount > 0
            ? `Bạn đã trả lời ${answeredCount}/${activePartScope?.questionNumbers.length || exam.questions.length} câu (còn ${Math.max(0, (activePartScope?.questionNumbers.length || exam.questions.length) - answeredCount)} câu trống). Bạn chắc chắn muốn nộp bài?`
            : `Bạn đã trả lời đủ ${answeredCount}/${activePartScope?.questionNumbers.length || exam.questions.length} câu. Bạn chắc chắn muốn nộp bài để chấm điểm ngay?`
        }
        cancelLabel="Tiếp tục làm bài"
        confirmLabel="Xác nhận nộp bài"
        testId="exam-submit-confirm-dialog"
        onCancel={() => setSubmitConfirmOpen(false)}
        onConfirm={handleConfirmSubmitExam}
      />
      <ConfirmDialog
        open={leaveMockConfirmOpen && hasActiveMockSession}
        variant="warning"
        title="Thoát phòng thi thử?"
        description={`Bạn đang làm bài thi thử (${answeredCount}/${activePartScope?.questionNumbers.length || exam.questions.length} câu đã chọn) và chưa nộp bài. Bài làm đã được tự động lưu nháp tạm, nhưng đồng hồ đếm ngược sẽ dừng khi bạn rời phòng. Bạn chắc chắn muốn thoát?`}
        cancelLabel="Tiếp tục làm bài"
        confirmLabel="Thoát phòng thi"
        testId="exam-leave-mock-confirm-dialog"
        onCancel={() => setLeaveMockConfirmOpen(false)}
        onConfirm={exitExamStudioNow}
      />
    </div>
  );
}
