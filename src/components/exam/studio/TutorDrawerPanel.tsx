'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileText, Flag, GraduationCap, Info, Volume2, VolumeX, X } from 'lucide-react';
import type { BuilderPracticePreset } from '@/lib/knowledge-links';
import { getPlanEntitlements, type EffectivePlanTier } from '@/lib/plan-entitlements';
import type {
  ActiveTheoryCard,
  AiExamTargetLevel,
  AvatarEmotion,
  ExamMode,
  ExamQuestion,
  TutorChatMessage,
} from '@/types/exam';
import { EducatorPortraitCard } from './EducatorPortraitCard';
import { MockOmrSheet } from './MockOmrSheet';
import { QuickExplanationCard, TutorTheoryCard } from './QuickExplanationCard';
import { formatQuestionNavLabel, type TutorFallbackNotice } from './studio-helpers';
import { TutorChatInputBar } from './TutorChatInputBar';
import { TutorChatMessagesList } from './TutorChatMessagesList';
import { TutorThinkingIndicator } from './TutorThinkingIndicator';

interface TutorDrawerPanelProps {
  visibleOnMobile: boolean;
  examId: string;
  targetLevel?: AiExamTargetLevel;
  questions: ExamQuestion[];
  currentQuestion: ExamQuestion;
  currentQuestionOrder: number;
  qIndex: number;
  answers: Record<string, string>;
  flagged?: Record<string, boolean>;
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
  onToggleMobilePane?: () => void;
  onHighlightEvidence?: (quote: string, questionNumber: number) => void;
  onPracticeSimilar?: (preset: BuilderPracticePreset) => void;
}

export const TutorDrawerPanel = React.memo(function TutorDrawerPanel({
  visibleOnMobile,
  examId,
  targetLevel,
  questions,
  currentQuestion,
  currentQuestionOrder,
  qIndex,
  answers,
  flagged = {},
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
  onToggleMobilePane,
  onHighlightEvidence,
  onPracticeSimilar,
}: TutorDrawerPanelProps) {
  const [showMobileRecap, setShowMobileRecap] = useState(false);
  const isMockMode = mode === 'mock';
  const isSpeaking = Boolean(voicePlayingMsgId || voiceLoadingMsgId);
  const currentUserChoice = currentQuestion ? (answers[currentQuestion.id] || '').trim() : '';
  const currentCorrectAnswer =
    currentQuestion && currentQuestion.hasAnswerKey !== false
      ? (currentQuestion.correctAnswer || '').trim()
      : '';
  const hasStartedTutorChat =
    Boolean(thinking) ||
    chatMessages.some(
      (m) =>
        m.questionId === currentQuestion?.id &&
        (m.role === 'student' || (m.role === 'teacher' && !m.proactive))
    );
  const planSpec = getPlanEntitlements(activePlanTier);
  const planPillLabel = geminiApiKey?.trim()
    ? '🔑 Khóa riêng'
    : planSpec.shortLabel;
  const planPillTooltip = geminiApiKey?.trim()
    ? 'Đang dùng khóa Gemini cá nhân — không trừ lượt gói'
    : Number.isFinite(planSpec.tutorQuotaLimit)
      ? `Đang dùng gói ${planSpec.label} (${planSpec.tutorQuotaLimit} lượt Cô My/${planSpec.tutorQuotaPeriod})`
      : `Đang dùng gói ${planSpec.label}`;
  const hasRealRecapText = Boolean(
    currentQuestion &&
      currentQuestion.prompt &&
      !/Xem trực tiếp trên đề thi/i.test(currentQuestion.prompt)
  );

  return (
    <>
      <section
        data-teacher-chat-pane="true"
        data-zone={isMockMode ? undefined : 'tutor'}
        className={`flex-1 flex flex-col min-h-0 h-full min-w-0 lg:min-w-[340px] lg:max-w-[480px] ${
          visibleOnMobile ? 'flex' : 'hidden lg:flex'
        }`}
      >
      <div
        className="flex-1 rounded-2xl border flex flex-col min-h-0 overflow-hidden"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: isMockMode ? 'var(--border)' : 'var(--zone-border)',
        }}
      >
        {/* Teacher Header + Compact Question Jump Progress Bar */}
        <div
          className="px-3.5 py-2.5 border-b space-y-2 shrink-0"
          style={{
            borderColor: isMockMode ? 'var(--border)' : 'var(--zone-border)',
            backgroundColor: isMockMode ? 'var(--bg)' : 'var(--zone-tint)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <EducatorPortraitCard
              persona="mai"
              name={personaName}
              accentColor={personaAccentColor}
              emotion={avatarEmotion}
              speaking={isSpeaking}
              thinking={thinking}
              subtitle={isMockMode ? 'Phiếu tô đáp án OMR' : 'Gia sư 1-1 · Sẵn sàng'}
              size={38}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              {!isMockMode && (
                <span
                  data-testid="tutor-key-mode-pill"
                  className="hidden sm:inline-flex items-center gap-1 text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full border"
                  style={
                    geminiApiKey?.trim()
                      ? {
                          backgroundColor: 'var(--green-soft)',
                          borderColor: 'var(--green-border)',
                          color: 'var(--green-text)',
                        }
                      : {
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--zone-border)',
                          color: 'var(--text3)',
                        }
                  }
                  title={planPillTooltip}
                >
                  {planPillLabel}
                </span>
              )}
              {onToggleMobilePane && visibleOnMobile && (
                <button
                  type="button"
                  data-testid="mobile-back-to-paper-btn"
                  onClick={onToggleMobilePane}
                  className="lg:hidden min-h-[44px] min-w-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent)',
                    color: '#fff',
                  }}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Về đề</span>
                </button>
              )}
              {!isMockMode && (
                <button
                  type="button"
                  onClick={onToggleVoiceEnabled}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 text-[10.5px] sm:text-[10px] font-semibold px-2.5 sm:px-2 py-1 rounded-lg border cursor-pointer transition-colors"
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
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> : <VolumeX className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                  <span className="hidden xs:inline sm:inline">{voiceEnabled ? 'Giọng bật' : 'Giọng tắt'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Compact, zero-clip Question Navigator & Progress Bar (44px touch targets on Mobile — UX-201) */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                disabled={qIndex <= 0}
                onClick={() => onSelectQuestionRow(Math.max(0, qIndex - 1))}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center text-base sm:text-sm disabled:opacity-35 hover:opacity-80 cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Câu trước"
              >
                ‹
              </button>
              <select
                value={qIndex}
                onChange={(e) => onSelectQuestionRow(Number(e.target.value))}
                aria-label="Nhảy tới câu hỏi"
                className="min-h-[44px] sm:min-h-0 sm:h-7 px-2 rounded-lg border text-xs sm:text-[11px] font-bold outline-none cursor-pointer tabular-nums max-w-[172px] sm:max-w-none"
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
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center text-base sm:text-sm disabled:opacity-35 hover:opacity-80 cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                aria-label="Câu tiếp theo"
              >
                ›
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="btn-report-question"
                onClick={onOpenReportModal}
                title={`Báo lỗi Câu ${currentQuestion?.number || qIndex + 1}`}
                aria-label={`Báo lỗi Câu ${currentQuestion?.number || qIndex + 1}`}
                className="inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 px-2 py-1 rounded-lg border text-[10.5px] font-semibold hover:opacity-85 cursor-pointer"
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
                className="text-[11px] font-semibold tabular-nums whitespace-nowrap"
                style={{ color: 'var(--text3)' }}
              >
                Đã làm <strong style={{ color: 'var(--accent-text)' }}>{answeredCount}</strong>/
                {questions.length}
              </span>
            </div>
          </div>
        </div>

        {/* Main 1-on-1 Dialogue Feed (or 100-Q OMR Sheet in Mock mode — UX-302) */}
        {mode === 'mock' ? (
          <MockOmrSheet
            questions={questions}
            answers={answers}
            flagged={flagged}
            activeQIndex={qIndex}
            onSelectQuestion={onSelectQuestionRow}
          />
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
                    <div className="space-y-1.5">
                      <span>{fallbackNotice.message}</span>
                      {fallbackNotice.tone === 'warning' &&
                        /lượt|quota|giới hạn|nâng cấp/i.test(fallbackNotice.message) && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {onOpenUpgrade ? (
                              <button
                                type="button"
                                data-testid="btn-quota-banner-open-upgrade"
                                onClick={onOpenUpgrade}
                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:opacity-90 cursor-pointer"
                                style={{ backgroundColor: 'var(--accent)' }}
                              >
                                Xem gói Gia Sư Pro →
                              </button>
                            ) : (
                              <a
                                href="/bang-gia"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:opacity-90"
                                style={{ backgroundColor: 'var(--accent)' }}
                              >
                                Xem gói Gia Sư Pro ↗
                              </a>
                            )}
                          </div>
                        )}
                    </div>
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

              {/* Mobile-Only Collapsible Question Recap so learners see Câu X while talking to Cô My (UX-203) */}
              {currentQuestion && hasRealRecapText && (
                <div
                  data-testid="mobile-question-recap"
                  className="lg:hidden rounded-2xl border overflow-hidden text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setShowMobileRecap((v) => !v)}
                    aria-expanded={showMobileRecap}
                    className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="font-semibold inline-flex items-center gap-1.5 truncate" style={{ color: 'var(--accent-text)' }}>
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Xem lại đề Câu {currentQuestion.number}
                        {currentUserChoice ? ` · Bạn chọn ${currentUserChoice}` : ''}
                      </span>
                    </span>
                    {showMobileRecap ? (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
                    )}
                  </button>
                  {showMobileRecap && (
                    <div
                      className="px-3 pb-2.5 pt-1 border-t space-y-1.5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {currentQuestion.prompt && (
                        <p className="leading-relaxed font-medium" style={{ color: 'var(--text)' }}>
                          {currentQuestion.prompt}
                        </p>
                      )}
                      {currentQuestion.options && currentQuestion.options.length > 0 && (
                        <div className="grid grid-cols-1 gap-1 pt-0.5">
                          {currentQuestion.options.map((opt) => (
                            <div
                              key={opt.id}
                              className="text-[11px] px-2 py-1 rounded-lg border"
                              style={{
                                backgroundColor:
                                  currentUserChoice === opt.id ? 'var(--accent-soft)' : 'var(--card)',
                                borderColor:
                                  currentUserChoice === opt.id ? 'var(--accent)' : 'var(--border)',
                                color: 'var(--text2)',
                              }}
                            >
                              <strong style={{ color: 'var(--text)' }}>({opt.label})</strong>{' '}
                              {opt.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Tier 1 — Instant Static Vietnamese Explanation (0đ API) */}
              <QuickExplanationCard
                examId={examId}
                targetLevel={targetLevel}
                question={currentQuestion}
                questionOrder={currentQuestionOrder}
                userChoice={answers[currentQuestion.id] || ''}
                mode={mode}
                activePlanTier={activePlanTier}
                isCustomExam={isCustomExam}
                staticExplRevision={staticExplRevision}
                thinking={thinking}
                hasStartedTutorChat={hasStartedTutorChat}
                onAskCoMy={onAskDeepCoMy}
                onQuickAskPrompt={onSendMessage}
                onOpenUpgrade={onOpenUpgrade}
                onHighlightEvidence={onHighlightEvidence}
                onPracticeSimilar={onPracticeSimilar}
              />

              <TutorChatMessagesList
                messages={chatMessages}
                voicePlayingMsgId={voicePlayingMsgId}
                voiceLoadingMsgId={voiceLoadingMsgId}
                thinking={thinking}
                userChoice={currentUserChoice}
                correctAnswer={currentCorrectAnswer}
                currentQuestionId={currentQuestion?.id}
                onPlayVoice={onPlayVoiceMessage}
                onStopVoice={onStopVoice}
                onRetryInterrupted={onRetryInterrupted}
              />

              {/* Theory Formula Card right inside Chat */}
              {theoryCard && (
                <TutorTheoryCard theoryCard={theoryCard} onDismiss={onDismissTheoryCard} />
              )}

              {thinking && (
                <TutorThinkingIndicator
                  questionNumber={currentQuestion?.number}
                  userChoice={currentUserChoice}
                />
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

      {/* Non-overlapping docked Mobile bottom-thumb bar below Paper pane (never covers reading text or question buttons) */}
      {onToggleMobilePane && mode !== 'mock' && !visibleOnMobile && (
        <div
          data-zone="tutor"
          className="lg:hidden shrink-0 pt-1.5"
          style={{ backgroundColor: 'var(--bg)' }}
        >
          <button
            type="button"
            data-testid="mobile-thumb-tutor-fab"
            onClick={onToggleMobilePane}
            aria-label={`Mở Cô My & Giải thích Câu ${currentQuestion?.number || qIndex + 1}`}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-transform"
            style={{
              backgroundColor: 'var(--zone-tint)',
              borderColor: 'var(--zone-border)',
              color: 'var(--accent-text)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Xem lời giải &amp; Hỏi Cô My · Câu {currentQuestion?.number || qIndex + 1}</span>
            </span>
            <span
              className="px-2 py-0.5 rounded-lg text-[11px] font-semibold text-white shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Mở
            </span>
          </button>
        </div>
      )}
    </>
  );
});
