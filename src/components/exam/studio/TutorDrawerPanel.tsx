'use client';

import React from 'react';
import { Flag, GraduationCap, Info, Loader2, Volume2, VolumeX, X } from 'lucide-react';
import type { EffectivePlanTier } from '@/lib/plan-entitlements';
import type {
  ActiveTheoryCard,
  AvatarEmotion,
  ExamMode,
  ExamQuestion,
  TutorChatMessage,
} from '@/types/exam';
import { EducatorPortraitCard } from './EducatorPortraitCard';
import { QuickExplanationCard, TutorTheoryCard } from './QuickExplanationCard';
import { formatQuestionNavLabel, type TutorFallbackNotice } from './studio-helpers';
import { TutorChatInputBar } from './TutorChatInputBar';
import { TutorChatMessagesList } from './TutorChatMessagesList';

interface TutorDrawerPanelProps {
  visibleOnMobile: boolean;
  examId: string;
  questions: ExamQuestion[];
  currentQuestion: ExamQuestion;
  currentQuestionOrder: number;
  qIndex: number;
  answers: Record<string, string>;
  answeredCount: number;
  mode: ExamMode;
  activePlanTier: EffectivePlanTier;
  isCustomExam: boolean;
  staticExplRevision: number;
  personaName: string;
  personaAccentColor: string;
  avatarEmotion: AvatarEmotion;
  voiceEnabled: boolean;
  thinking: boolean;
  chatMessages: TutorChatMessage[];
  theoryCard: ActiveTheoryCard | null;
  voicePlayingMsgId: string | null;
  voiceLoadingMsgId: string | null;
  activeReplyChips: string[];
  fallbackNotice?: TutorFallbackNotice | null;
  geminiApiKey?: string;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  onToggleVoiceEnabled: () => void;
  onSelectQuestionRow: (idx: number) => void;
  onOpenReportModal: () => void;
  onAskDeepCoMy: (question: ExamQuestion, userChoice: string) => void;
  onPlayVoiceMessage: (msgId: string, script: string) => void;
  onStopVoice: () => void;
  onRetryInterrupted?: () => void;
  onDismissFallbackNotice?: () => void;
  onDismissTheoryCard: () => void;
  onSendMessage: (text: string) => void;
  onStopThinking: () => void;
  onEmotionChange: (emotion: AvatarEmotion) => void;
  onSttThinkingChange: (thinking: boolean) => void;
  onShowToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
  onOpenUpgrade?: () => void;
}

export const TutorDrawerPanel = React.memo(function TutorDrawerPanel({
  visibleOnMobile,
  examId,
  questions,
  currentQuestion,
  currentQuestionOrder,
  qIndex,
  answers,
  answeredCount,
  mode,
  activePlanTier,
  isCustomExam,
  staticExplRevision,
  personaName,
  personaAccentColor,
  avatarEmotion,
  voiceEnabled,
  thinking,
  chatMessages,
  theoryCard,
  voicePlayingMsgId,
  voiceLoadingMsgId,
  activeReplyChips,
  fallbackNotice,
  geminiApiKey,
  chatEndRef,
  onToggleVoiceEnabled,
  onSelectQuestionRow,
  onOpenReportModal,
  onAskDeepCoMy,
  onPlayVoiceMessage,
  onStopVoice,
  onRetryInterrupted,
  onDismissFallbackNotice,
  onDismissTheoryCard,
  onSendMessage,
  onStopThinking,
  onEmotionChange,
  onSttThinkingChange,
  onShowToast,
  onOpenUpgrade,
}: TutorDrawerPanelProps) {
  return (
    <section
      data-teacher-chat-pane="true"
      className={`flex-1 flex flex-col min-h-0 h-full min-w-0 ${
        visibleOnMobile ? 'flex' : 'hidden lg:flex'
      }`}
    >
      <div
        className="flex-1 rounded-2xl border flex flex-col min-h-0 overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Teacher Header + Compact Question Jump Progress Bar */}
        <div
          className="px-3.5 py-2.5 border-b space-y-2 shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <EducatorPortraitCard
              persona="minh"
              name={personaName}
              accentColor={personaAccentColor}
              emotion={avatarEmotion}
              mouthLevel={0}
              size={38}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleVoiceEnabled}
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg border cursor-pointer transition-colors"
                style={{
                  borderColor: voiceEnabled ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: voiceEnabled ? 'var(--accent-soft)' : 'var(--card)',
                  color: voiceEnabled ? 'var(--accent-text)' : 'var(--text3)',
                }}
                title={
                  voiceEnabled
                    ? 'Đang bật giọng giảng trực tiếp (bấm để tắt tự phát)'
                    : 'Đang tắt tự phát giọng giảng (bấm để bật)'
                }
              >
                {voiceEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                {voiceEnabled ? 'Giọng bật' : 'Giọng tắt'}
              </button>
            </div>
          </div>

          {/* Compact, zero-clip Question Navigator & Progress Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={qIndex <= 0}
                onClick={() => onSelectQuestionRow(Math.max(0, qIndex - 1))}
                className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Câu trước"
              >
                ‹
              </button>
              <select
                value={qIndex}
                onChange={(e) => onSelectQuestionRow(Number(e.target.value))}
                aria-label="Nhảy tới câu hỏi"
                className="h-7 px-2 rounded-lg border text-[11px] font-bold outline-none cursor-pointer tabular-nums"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                {questions.map((q, idx) => {
                  const ans = (answers[q.id] || '').trim();
                  const lastQNum = questions[questions.length - 1]?.number;
                  return (
                    <option key={q.id} value={idx}>
                      {formatQuestionNavLabel(q.number, idx, questions.length, lastQNum)}
                      {ans ? ` · ${ans}` : ''}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                disabled={qIndex >= questions.length - 1}
                onClick={() => onSelectQuestionRow(Math.min(questions.length - 1, qIndex + 1))}
                className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Câu tiếp theo"
              >
                ›
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="btn-report-question"
                onClick={onOpenReportModal}
                title={`Báo lỗi Câu ${currentQuestion?.number || qIndex + 1}`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-semibold hover:opacity-85 cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text3)',
                }}
              >
                <Flag className="w-3 h-3" />
                <span className="hidden sm:inline">Báo lỗi</span>
              </button>
              <span
                className="text-[11px] font-semibold tabular-nums"
                style={{ color: 'var(--text3)' }}
              >
                Đã làm <strong style={{ color: 'var(--accent-text)' }}>{answeredCount}</strong>/
                {questions.length}
              </span>
            </div>
          </div>
        </div>

        {/* Main 1-on-1 Dialogue Feed */}
        {mode === 'mock' ? (
          <div
            className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 text-xs"
            style={{ color: 'var(--text3)' }}
          >
            <GraduationCap className="w-8 h-8 opacity-50" />
            <p className="font-semibold" style={{ color: 'var(--text2)' }}>
              Đang ở chế độ Thi Thử chuẩn phòng thi
            </p>
            <p>
              Chọn đáp án trực tiếp trên đề bên trái. Nộp bài xong để chữa từng câu cùng Cô My nhé!
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3 space-y-2.5">
              {fallbackNotice && (
                <div
                  data-testid="tutor-fallback-banner"
                  className="rounded-xl border px-3 py-2 flex items-start justify-between gap-2 text-[11.5px] leading-snug"
                  style={{
                    backgroundColor:
                      fallbackNotice.tone === 'warning'
                        ? 'var(--amber-soft)'
                        : 'var(--accent-soft)',
                    borderColor:
                      fallbackNotice.tone === 'warning' ? 'var(--gold)' : 'var(--accent)',
                    color:
                      fallbackNotice.tone === 'warning'
                        ? 'var(--amber-text)'
                        : 'var(--accent-text)',
                  }}
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{fallbackNotice.message}</span>
                  </div>
                  {onDismissFallbackNotice ? (
                    <button
                      type="button"
                      onClick={onDismissFallbackNotice}
                      aria-label="Đóng thông báo chế độ trợ giảng"
                      className="p-0.5 rounded hover:opacity-75 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              )}

              {/* Tier 1 — Instant Static Vietnamese Explanation (0đ API) */}
              <QuickExplanationCard
                examId={examId}
                question={currentQuestion}
                questionOrder={currentQuestionOrder}
                userChoice={answers[currentQuestion.id] || ''}
                mode={mode}
                activePlanTier={activePlanTier}
                isCustomExam={isCustomExam}
                staticExplRevision={staticExplRevision}
                thinking={thinking}
                onAskCoMy={onAskDeepCoMy}
                onOpenUpgrade={onOpenUpgrade}
              />

              <TutorChatMessagesList
                messages={chatMessages}
                voicePlayingMsgId={voicePlayingMsgId}
                voiceLoadingMsgId={voiceLoadingMsgId}
                thinking={thinking}
                onPlayVoice={onPlayVoiceMessage}
                onStopVoice={onStopVoice}
                onRetryInterrupted={onRetryInterrupted}
              />

              {/* Theory Formula Card right inside Chat */}
              {theoryCard && (
                <TutorTheoryCard theoryCard={theoryCard} onDismiss={onDismissTheoryCard} />
              )}

              {thinking && (
                <div className="flex justify-start">
                  <div
                    className="rounded-2xl px-3.5 py-2 text-xs border inline-flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text3)',
                    }}
                  >
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin"
                      style={{ color: personaAccentColor }}
                    />
                    <span>Đang xem câu hỏi...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Isolated Quick Chips + Text/Mic Input (T9-04) */}
            <TutorChatInputBar
              mode={mode}
              questionNumber={currentQuestion.number}
              thinking={thinking}
              accentColor={personaAccentColor}
              activeReplyChips={activeReplyChips}
              geminiApiKey={geminiApiKey}
              onSendMessage={onSendMessage}
              onStopThinking={onStopThinking}
              onEmotionChange={onEmotionChange}
              onSttThinkingChange={onSttThinkingChange}
              onShowToast={onShowToast}
            />
          </>
        )}
      </div>
    </section>
  );
});
