'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { loadStaticExamExplanations } from '@/lib/exam-static-explanations';
import type { PlanTier } from '@/lib/auth/auth-types';
import type {
  ExamAttemptSummary,
  ExamMode,
  ExamPaper,
  ExamQuestion,
  TeacherSettings,
  TutorConnectionStatus,
} from '@/types/exam';
import type { ExamDraftRecord } from '@/lib/exam-draft-storage';
import { ConfirmDialog } from '../../ConfirmDialog';
import { WordLookupPopover } from '../../WordLookupPopover';
import { ExamWelcomeSplash } from './ExamHeaderBar';
import { ExamDraftResumeModal, ExamResultSummaryBanner } from './ExamResultSummaryBanner';
import { ExamMobilePaneToggle, ExamReturnToDraftBanner } from './ExamReturnToDraftBanner';
import { AntiTabSwitchBanner } from './useAntiTabSwitchGuard';

// Code-split on-demand modals out of ExamStudio initial chunk (T9-02)
const ExamWarmupModal = dynamic(
  () => import('../ExamWarmupModal').then((m) => ({ default: m.ExamWarmupModal })),
  { ssr: false }
);
const AntigravityConnectionModal = dynamic(
  () => import('../AntigravityConnectionModal').then((m) => ({ default: m.AntigravityConnectionModal })),
  { ssr: false }
);
const QuestionReportModal = dynamic(
  () => import('../QuestionReportModal').then((m) => ({ default: m.QuestionReportModal })),
  { ssr: false }
);
const TeacherControlPanel = dynamic(
  () => import('../TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })),
  { ssr: false }
);
const BillingCheckoutModal = dynamic(
  () => import('../../BillingCheckoutModal').then((m) => ({ default: m.BillingCheckoutModal })),
  { ssr: false }
);

export function useExamStudioChromeState() {
  const [expandedWorkspace, setExpandedWorkspace] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [paperWidthPct, setPaperWidthPct] = useState(64);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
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

  const handleToggleExpandedWorkspace = useCallback(() => setExpandedWorkspace((v) => !v), []);
  const handleToggleFullscreenClick = useCallback(() => void toggleFullscreen(), [toggleFullscreen]);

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

  return {
    expandedWorkspace,
    isFullscreen,
    paperWidthPct,
    setPaperWidthPct,
    isResizingSplit,
    splitContainerRef,
    showExamWelcome,
    welcomeFading,
    dismissExamWelcome,
    handleToggleExpandedWorkspace,
    handleToggleFullscreenClick,
    handleSplitPointerDown,
    handleSplitPointerMove,
    handleSplitPointerUp,
  };
}

export interface ExamStudioTopBannersProps {
  showExamWelcome: boolean;
  welcomeFading: boolean;
  onDismissExamWelcome: () => void;
  onOpenWarmup: () => void;
  badge: string;
  examTitle: string;
  totalQuestions: number;
  durationMin: number;
  mode: ExamMode;
  antiTabEnabled: boolean;
  antiTabSwitchCount: number;
  attemptSummary: ExamAttemptSummary | null;
  vocabHighlightsCount: number;
  vocabImported: boolean;
  showShareResultModal: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  onImportVocab: () => void;
  onPracticeMistakes: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
  isCustomExam: boolean;
  onResumeDraftExam?: (examId: string, mode: 'tutor' | 'mock', questionId?: string) => void;
  mobilePane: 'paper' | 'sheet';
  paperMode: 'word' | 'pdf';
  answeredCount: number;
  onSelectMobilePane: (pane: 'paper' | 'sheet') => void;
}

export function ExamStudioTopBanners({
  showExamWelcome,
  welcomeFading,
  onDismissExamWelcome,
  onOpenWarmup,
  badge,
  examTitle,
  totalQuestions,
  durationMin,
  mode,
  antiTabEnabled,
  antiTabSwitchCount,
  attemptSummary,
  vocabHighlightsCount,
  vocabImported,
  showShareResultModal,
  onOpenShareModal,
  onCloseShareModal,
  onImportVocab,
  onPracticeMistakes,
  onToast,
  isCustomExam,
  onResumeDraftExam,
  mobilePane,
  paperMode,
  answeredCount,
  onSelectMobilePane,
}: ExamStudioTopBannersProps) {
  return (
    <>
      {showExamWelcome && (
        <ExamWelcomeSplash
          badge={badge}
          title={examTitle}
          totalQuestions={totalQuestions}
          durationMin={durationMin}
          mode={mode}
          fading={welcomeFading}
          onDismiss={onDismissExamWelcome}
          onOpenWarmup={onOpenWarmup}
        />
      )}

      <AntiTabSwitchBanner enabled={antiTabEnabled && mode !== 'review'} switchCount={antiTabSwitchCount} />

      {mode === 'review' && attemptSummary && (
        <ExamResultSummaryBanner
          badge={badge}
          examTitle={examTitle}
          summary={attemptSummary}
          vocabHighlightsCount={vocabHighlightsCount}
          vocabImported={vocabImported}
          showShareResultModal={showShareResultModal}
          onOpenShareModal={onOpenShareModal}
          onCloseShareModal={onCloseShareModal}
          onImportVocab={onImportVocab}
          onPracticeMistakes={onPracticeMistakes}
          onToast={onToast}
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
        totalQuestions={totalQuestions}
        onSelectPane={onSelectMobilePane}
      />
    </>
  );
}

export interface ExamStudioModalsProps {
  exam: ExamPaper;
  rawExamId: string;
  mode: ExamMode;
  currentQuestion?: ExamQuestion;
  answeredCount: number;
  scopedQuestionCount: number;
  lookupCtx: { word: string; sentence: string } | null;
  onCloseLookup: () => void;
  pendingDraft: ExamDraftRecord | null;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
  reportModalOpen: boolean;
  onCloseReportModal: () => void;
  onShowToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
  showWarmupModal: boolean;
  onCloseWarmupModal: () => void;
  showUpgradeModal: boolean;
  onCloseUpgradeModal: () => void;
  onPlanActivated: (nextTier: PlanTier, loadedExpl: boolean) => void;
  showSettingsModal: boolean;
  teacherSettings: TeacherSettings;
  onUpdateTeacherSettings: (patch: Partial<TeacherSettings>) => void;
  onCloseSettingsModal: () => void;
  showConnectModal: boolean;
  geminiApiKey?: string;
  connStatus: TutorConnectionStatus | null;
  onConnStatusUpdate: (status: TutorConnectionStatus | null) => void;
  onCloseConnectModal: () => void;
  submitConfirmOpen: boolean;
  onCancelSubmitConfirm: () => void;
  onConfirmSubmitExam: () => void;
  leaveMockConfirmOpen: boolean;
  hasActiveMockSession: boolean;
  onCancelLeaveMock: () => void;
  onConfirmLeaveMock: () => void;
}

export function ExamStudioModals({
  exam,
  rawExamId,
  mode,
  currentQuestion,
  answeredCount,
  scopedQuestionCount,
  lookupCtx,
  onCloseLookup,
  pendingDraft,
  onResumeDraft,
  onDiscardDraft,
  reportModalOpen,
  onCloseReportModal,
  onShowToast,
  showWarmupModal,
  onCloseWarmupModal,
  showUpgradeModal,
  onCloseUpgradeModal,
  onPlanActivated,
  showSettingsModal,
  teacherSettings,
  onUpdateTeacherSettings,
  onCloseSettingsModal,
  showConnectModal,
  geminiApiKey,
  connStatus,
  onConnStatusUpdate,
  onCloseConnectModal,
  submitConfirmOpen,
  onCancelSubmitConfirm,
  onConfirmSubmitExam,
  leaveMockConfirmOpen,
  hasActiveMockSession,
  onCancelLeaveMock,
  onConfirmLeaveMock,
}: ExamStudioModalsProps) {
  const remainingUnanswered = scopedQuestionCount - answeredCount;

  return (
    <>
      {/* Word Lookup Popover */}
      {lookupCtx && (
        <WordLookupPopover
          word={lookupCtx.word}
          contextSentence={lookupCtx.sentence}
          onClose={onCloseLookup}
        />
      )}

      {/* Draft Resume Modal */}
      {pendingDraft && mode !== 'review' && (
        <ExamDraftResumeModal
          pendingDraft={pendingDraft}
          questions={exam.questions}
          onResume={onResumeDraft}
          onDiscard={onDiscardDraft}
        />
      )}

      {/* Question Report Modal */}
      {reportModalOpen && currentQuestion && (
        <QuestionReportModal
          examId={exam.id}
          examTitle={exam.title}
          questionId={currentQuestion.id}
          questionNumber={currentQuestion.number}
          onClose={onCloseReportModal}
          onSubmitted={(qNum) => {
            onCloseReportModal();
            onShowToast(`Cảm ơn bạn! Đã ghi nhận báo lỗi cho Câu ${qNum}.`, 'success');
          }}
        />
      )}

      {/* Warmup Modal */}
      {showWarmupModal && <ExamWarmupModal exam={exam} onClose={onCloseWarmupModal} />}

      {/* In-place Upgrade Checkout Modal */}
      {showUpgradeModal && (
        <BillingCheckoutModal
          open={showUpgradeModal}
          initialSku="self_study_year"
          onClose={onCloseUpgradeModal}
          onActivated={async () => {
            try {
              const res = await fetch('/api/auth/me', { cache: 'no-store' });
              const data = res.ok ? ((await res.json()) as { effectivePlanTier?: PlanTier }) : null;
              const nextTier: PlanTier = data?.effectivePlanTier || 'self_study';
              const loadedExpl = await loadStaticExamExplanations(rawExamId, { planTier: nextTier });
              onPlanActivated(nextTier, loadedExpl);
            } catch {
              /* ignore */
            }
          }}
        />
      )}

      {/* Teacher Settings Modal */}
      {showSettingsModal && (
        <TeacherControlPanel
          open={showSettingsModal}
          settings={teacherSettings}
          onChange={onUpdateTeacherSettings}
          onClose={onCloseSettingsModal}
        />
      )}

      {/* Antigravity Connection Modal */}
      {showConnectModal && (
        <AntigravityConnectionModal
          open={showConnectModal}
          settings={teacherSettings}
          geminiApiKey={geminiApiKey}
          status={connStatus}
          onStatusUpdate={onConnStatusUpdate}
          onChangeSettings={onUpdateTeacherSettings}
          onClose={onCloseConnectModal}
        />
      )}

      {/* T3-03: In-app Submit & Leave Mock Confirmation Dialogs */}
      <ConfirmDialog
        open={submitConfirmOpen && mode !== 'review'}
        variant={remainingUnanswered > 0 ? 'warning' : 'primary'}
        title="Xác nhận nộp bài thi?"
        description={
          remainingUnanswered > 0
            ? `Bạn đã trả lời ${answeredCount}/${scopedQuestionCount} câu (còn ${Math.max(0, remainingUnanswered)} câu trống). Bạn chắc chắn muốn nộp bài?`
            : `Bạn đã trả lời đủ ${answeredCount}/${scopedQuestionCount} câu. Bạn chắc chắn muốn nộp bài để chấm điểm ngay?`
        }
        cancelLabel="Tiếp tục làm bài"
        confirmLabel="Xác nhận nộp bài"
        testId="exam-submit-confirm-dialog"
        onCancel={onCancelSubmitConfirm}
        onConfirm={onConfirmSubmitExam}
      />
      <ConfirmDialog
        open={leaveMockConfirmOpen && hasActiveMockSession}
        variant="warning"
        title="Thoát phòng thi thử?"
        description={`Bạn đang làm bài thi thử (${answeredCount}/${scopedQuestionCount} câu đã chọn) và chưa nộp bài. Bài làm đã được tự động lưu nháp tạm, nhưng đồng hồ đếm ngược sẽ dừng khi bạn rời phòng. Bạn chắc chắn muốn thoát?`}
        cancelLabel="Tiếp tục làm bài"
        confirmLabel="Thoát phòng thi"
        testId="exam-leave-mock-confirm-dialog"
        onCancel={onCancelLeaveMock}
        onConfirm={onConfirmLeaveMock}
      />
    </>
  );
}
