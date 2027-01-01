'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Lock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelLeftClose,
  Play,
  Save,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import type { ExamMode } from '@/types/exam';
import { ExamCountdownTimer, type ListeningMockAudioGuardState } from './ExamCountdownTimer';

interface ExamHeaderBarProps {
  badge: string;
  title: string;
  mode: ExamMode;
  paperMode: 'word' | 'pdf';
  hasPdfSource: boolean;
  answeredCount: number;
  totalQuestions: number;
  scoreLabel?: string;
  timerResetKey: number;
  timerSeedSec: number;
  safeTotalDurationSec?: number;
  waitingForAudioStart?: boolean;
  listeningAudioGuardRef?: React.RefObject<ListeningMockAudioGuardState | null>;
  isPaused?: boolean;
  onTogglePause?: () => void;
  expandedWorkspace: boolean;
  isFullscreen: boolean;
  zenMode?: boolean;
  onToggleZenMode?: () => void;
  onBack: () => void;
  onSetPaperMode: (next: 'word' | 'pdf') => void;
  onAutoSubmitOnTimeUp: () => boolean | void;
  onTimerTickSec: (sec: number) => void;
  onOpenWarmup: () => void;
  onToggleExpandedWorkspace: () => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onSubmitExam: () => void;
}

export const ExamHeaderBar = React.memo(function ExamHeaderBar({
  badge,
  title,
  mode,
  paperMode,
  hasPdfSource,
  answeredCount,
  totalQuestions,
  scoreLabel,
  timerResetKey,
  timerSeedSec,
  safeTotalDurationSec,
  waitingForAudioStart = false,
  listeningAudioGuardRef,
  isPaused = false,
  onTogglePause,
  expandedWorkspace,
  isFullscreen,
  zenMode = false,
  onToggleZenMode,
  onBack,
  onSetPaperMode,
  onAutoSubmitOnTimeUp,
  onTimerTickSec,
  onOpenWarmup,
  onToggleExpandedWorkspace,
  onToggleFullscreen,
  onOpenSettings,
  onSubmitExam,
}: ExamHeaderBarProps) {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const pauseDialogRef = useRef<HTMLDivElement | null>(null);
  const pauseOverlayOpen = Boolean(isPaused && mode !== 'review' && onTogglePause);
  useDialogA11y(pauseOverlayOpen, pauseDialogRef);
  useModalEscape(pauseOverlayOpen, () => onTogglePause?.());

  return (
    <div
      data-testid="exam-header-bar"
      data-zen-mode={zenMode ? 'true' : 'false'}
      className={`${
        zenMode ? 'rounded-xl px-2 sm:px-2.5 py-1 sm:py-1.5' : 'rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2'
      } border flex flex-col gap-1.5 shrink-0`}
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            data-testid="exam-back-btn"
            onClick={onBack}
            className="w-10 h-10 min-w-[40px] min-h-[40px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded-xl border inline-flex items-center justify-center hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label="Quay lại danh sách đề"
            title="Quay lại kho đề"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          {!zenMode && (
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 hidden md:inline-block max-w-[170px] truncate"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              title={badge}
            >
              {badge}
            </span>
          )}
          <h1 className="font-semibold text-xs sm:text-sm truncate min-w-0 flex-1" title={title}>
            {title}
          </h1>
          {/* Mobile Secondary Tools Toggle right on title row (< sm) */}
          {!zenMode && (
            <button
              type="button"
              data-testid="exam-header-mobile-tools-toggle"
              onClick={() => setMobileToolsOpen((v) => !v)}
              aria-expanded={mobileToolsOpen}
              aria-label="Mở công cụ phụ phòng thi"
              title="Công cụ phòng thi (Ôn từ, Cài đặt)"
              className="sm:hidden w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border inline-flex items-center justify-center hover:opacity-85 cursor-pointer shrink-0"
              style={{
                borderColor: mobileToolsOpen ? 'var(--accent)' : 'var(--border)',
                backgroundColor: mobileToolsOpen ? 'var(--accent-soft)' : 'var(--bg)',
                color: mobileToolsOpen ? 'var(--accent-text)' : 'var(--text2)',
              }}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          {/* Compact segmented LaTeX / PDF switch directly in Top Bar (>= sm) */}
          {!zenMode && hasPdfSource && (
            <div
              className="hidden sm:inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              role="group"
              aria-label="Chế độ hiển thị đề"
            >
              <button
                type="button"
                onClick={() => onSetPaperMode('word')}
                className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'word' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'word' ? '#fff' : 'var(--text2)',
                }}
              >
                Đề chuẩn
              </button>
              <button
                type="button"
                onClick={() => onSetPaperMode('pdf')}
                className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'pdf' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'pdf' ? '#fff' : 'var(--text2)',
                }}
              >
                PDF
              </button>
            </div>
          )}

          {!zenMode && mode !== 'review' && answeredCount > 0 && (
            <span
              data-testid="exam-draft-saved-pill"
              className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold"
              style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
              title="Bài làm được tự động lưu sau mỗi câu chọn — lỡ tải lại trang hay mất mạng vẫn giữ nguyên"
            >
              <Save className="w-3 h-3 shrink-0" />
              <span className="hidden xl:inline">Đã tự lưu nháp</span>
            </span>
          )}

          <ExamCountdownTimer
            key={timerResetKey}
            durationSec={timerSeedSec}
            safeTotalDurationSec={safeTotalDurationSec}
            mode={mode}
            paused={isPaused}
            waitingForAudioStart={waitingForAudioStart}
            listeningAudioGuardRef={listeningAudioGuardRef}
            onTogglePause={onTogglePause}
            onTimeUp={onAutoSubmitOnTimeUp}
            onTickSec={onTimerTickSec}
          />

          {onToggleZenMode && (
            <button
              type="button"
              data-testid="exam-zen-mode-toggle"
              aria-pressed={zenMode}
              onClick={onToggleZenMode}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 min-h-[36px] py-1.5 rounded-xl border text-[11px] font-semibold hover:opacity-85 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
              style={{
                borderColor: zenMode ? 'var(--accent)' : 'var(--border)',
                backgroundColor: zenMode ? 'var(--accent-soft)' : 'var(--bg)',
                color: zenMode ? 'var(--accent-text)' : 'var(--text)',
              }}
              title={
                zenMode
                  ? 'Thoát chế độ Phòng thi tập trung (Phím Z)'
                  : 'Bật chế độ Phòng thi tập trung tối đa (Phím Z)'
              }
              aria-label={
                zenMode
                  ? 'Thoát chế độ tập trung (Phím Z)'
                  : 'Bật chế độ tập trung (Phím Z)'
              }
            >
              {zenMode ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="sm:hidden">{zenMode ? 'Thoát' : 'Tập trung'}</span>
              <span className="hidden sm:inline">{zenMode ? 'Thoát tập trung' : 'Tập trung'}</span>
            </button>
          )}

          {!zenMode && (
            <button
              type="button"
              data-testid="btn-studio-warmup"
              onClick={onOpenWarmup}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 min-h-[36px] py-1.5 rounded-xl border text-[11px] font-semibold hover:opacity-85 transition-opacity cursor-pointer"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
              title="Ôn nhanh Từ vựng & Dạng câu trong đề (lưu vào sổ ôn tập)"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Ôn từ vựng</span>
            </button>
          )}

          {!zenMode && (
            <div
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border p-0.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <button
                type="button"
                onClick={onToggleExpandedWorkspace}
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
                style={{
                  backgroundColor: expandedWorkspace ? 'var(--accent-soft)' : 'transparent',
                  color: expandedWorkspace ? 'var(--accent-text)' : 'var(--text2)',
                }}
                title={expandedWorkspace ? 'Hiện lại thanh bên trái' : 'Ẩn thanh bên trái'}
                aria-label={expandedWorkspace ? 'Hiện lại thanh bên trái' : 'Ẩn thanh bên trái'}
              >
                {expandedWorkspace ? (
                  <PanelLeft className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
                style={{
                  backgroundColor: isFullscreen ? 'var(--accent-soft)' : 'transparent',
                  color: isFullscreen ? 'var(--accent-text)' : 'var(--text2)',
                }}
                title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình'}
                aria-label="Toàn màn hình"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
                style={{ color: 'var(--text2)' }}
                title="Cài đặt Cô My"
                aria-label="Cài đặt Cô My"
              >
                <Settings2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {mode !== 'review' ? (
            <button
              type="button"
              data-testid="exam-submit-btn"
              onClick={onSubmitExam}
              className="min-h-[40px] sm:min-h-[36px] px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Nộp bài ({answeredCount}/{totalQuestions})</span>
            </button>
          ) : (
            <span
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center text-xs font-bold px-3 py-1.5 rounded-xl"
              style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
            >
              {scoreLabel}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Mobile Secondary Actions Row (< sm) */}
      {!zenMode && mobileToolsOpen && (
        <div
          className="sm:hidden pt-1.5 border-t flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMobileToolsOpen(false);
              onOpenWarmup();
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            Ôn từ vựng
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileToolsOpen(false);
              onOpenSettings();
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text2)',
            }}
          >
            <Settings2 className="w-3.5 h-3.5 shrink-0" />
            Cài đặt Cô My
          </button>

          {hasPdfSource && (
            <div
              className="inline-flex items-center rounded-xl border p-0.5 text-xs font-bold shrink-0"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              role="group"
              aria-label="Chế độ hiển thị đề"
            >
              <button
                type="button"
                onClick={() => onSetPaperMode('word')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'word' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'word' ? '#fff' : 'var(--text2)',
                }}
              >
                Đề chuẩn
              </button>
              <button
                type="button"
                onClick={() => onSetPaperMode('pdf')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'pdf' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'pdf' ? '#fff' : 'var(--text2)',
                }}
              >
                PDF
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full-screen blurred Pause Curtain when timer is paused (UX-302) */}
      {pauseOverlayOpen && (
        <div
          data-testid="exam-paused-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exam-paused-modal-title"
          className="fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--backdrop)' }}
        >
          <div
            ref={pauseDialogRef}
            className="w-full max-w-sm rounded-3xl border p-6 text-center space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1">
              <div
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Đã tạm dừng đồng hồ
              </div>
              <h2 id="exam-paused-modal-title" className="font-serif-display text-xl font-bold pt-1">
                Đang tạm nghỉ giữa bài
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                Nội dung đề thi tạm ẩn và đồng hồ đã dừng lại. Toàn bộ đáp án đã chọn vẫn được lưu an toàn.
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-resume-paused-exam"
              onClick={onTogglePause}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-92"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tiếp tục làm bài</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export const ExamWelcomeSplash = React.memo(function ExamWelcomeSplash({
  badge,
  title,
  totalQuestions,
  durationMin,
  mode,
  fading,
  onDismiss,
  onOpenWarmup,
}: {
  badge: string;
  title: string;
  totalQuestions: number;
  durationMin: number;
  mode: ExamMode;
  fading: boolean;
  onDismiss: () => void;
  onOpenWarmup: () => void;
}) {
  const welcomeDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(!fading, welcomeDialogRef);
  useModalEscape(!fading, onDismiss);

  return (
    <div
      data-exam-welcome="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-welcome-title"
      onClick={onDismiss}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-opacity duration-200 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: 'var(--backdrop)' }}
    >
      <div
        ref={welcomeDialogRef}
        onClick={(e) => e.stopPropagation()}
        className="wn-splash-card w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4 cursor-default"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {badge}
        </div>
        <div className="space-y-1">
          <h2 id="exam-welcome-title" className="font-serif-display text-xl font-bold leading-snug" style={{ color: 'var(--text)' }}>
            Chúc bạn làm bài thật tốt!
          </h2>
          <p className="text-sm font-medium" style={{ color: 'var(--text2)' }}>
            {title}
          </p>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            {totalQuestions} câu · {durationMin} phút ·{' '}
            {mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My'}
          </p>
        </div>
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl text-sm font-bold text-white cursor-pointer hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Bắt đầu ngay
          </button>
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onOpenWarmup();
            }}
            className="w-full min-h-[40px] py-2 px-4 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Ôn nhanh Từ vựng &amp; Dạng câu trước
          </button>
          <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
            <div
              className="h-full w-full rounded-full wn-splash-progress"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

export const ExamLockedGate = React.memo(function ExamLockedGate({
  reasonVi,
  onBack,
}: {
  reasonVi?: string;
  onBack: () => void;
}) {
  return (
    <div
      data-testid="exam-studio-locked-gate"
      data-zone="exam"
      className="fixed top-[var(--shell-header-h)] bottom-0 lg:top-0 lg:bottom-0 left-0 lg:left-[var(--shell-sidebar-w)] right-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div
        className="w-full max-w-md rounded-3xl border p-6 text-center shadow-lg space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-serif-display text-lg font-bold" style={{ color: 'var(--text)' }}>
            Bộ đề này yêu cầu gói Tự Học trở lên
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {reasonVi ||
              'Gói Trải Nghiệm mở miễn phí bộ đề mẫu TOEIC 450–550 · Bộ 1. Nâng cấp gói Tự Học (149k/năm) để mở toàn bộ 14 Bộ Đề Thực Chiến (2.800 câu) & 200/200 lời giải chi tiết!'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
          <Link
            href="/bang-gia"
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            Mở khóa từ gói Tự Học
          </Link>
          <button
            type="button"
            onClick={onBack}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
          >
            Quay lại kho đề
          </button>
        </div>
      </div>
    </div>
  );
});
