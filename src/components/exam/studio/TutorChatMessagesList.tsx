'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { TutorChatMessage } from '@/types/exam';
import { FsrsQuickSaveChip } from './FsrsQuickSaveChip';
import { TutorDiagnosticStrip } from './TutorDiagnosticStrip';
import {
  extractMiniQuizFromText,
  TutorMiniQuizCard,
  type TutorMiniQuizData,
} from './TutorMiniQuizCard';
import { InlineSpeakingBar } from './TutorThinkingIndicator';

const LEGACY_SPEAKING_PLACEHOLDER = 'Đang giảng & ghi bảng trọng tâm...';

interface ChoiceHighlightContext {
  userChoice?: string;
  correctAnswer?: string;
}

type TutorChatMessageWithExtras = TutorChatMessage & {
  isStreaming?: boolean;
  miniQuiz?: TutorMiniQuizData;
};

function normalizeLetter(raw?: string): string {
  return (raw || '').trim().toUpperCase().replace(/[()]/g, '');
}

function extractSaveableEnglishTerms(text: string): string[] {
  const matches = text.matchAll(/`([A-Za-z][A-Za-z\s'-]{1,28}[A-Za-z])`/g);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const term = m[1].trim();
    const low = term.toLowerCase();
    if (seen.has(low) || term.split(/\s+/).length > 4) continue;
    seen.add(low);
    out.push(term);
    if (out.length >= 3) break;
  }
  return out;
}

function renderInlineChatFormatting(
  line: string,
  choiceCtx?: ChoiceHighlightContext
): React.ReactNode {
  const picked = normalizeLetter(choiceCtx?.userChoice);
  const right = normalizeLetter(choiceCtx?.correctAnswer);
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\([A-D]\))/g);
  return parts.map((part, pIdx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={pIdx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2 && !part.startsWith('**')) {
      return (
        <em key={pIdx} className="italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1);
      // Long English sentences inside backticks look cramped in 11px monospace; render them as soft serif quotes!
      if (inner.length > 28) {
        return (
          <span
            key={pIdx}
            className="inline-block my-0.5 px-2 py-0.5 rounded-lg italic font-serif text-[13px] leading-relaxed border"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            “{inner}”
          </span>
        );
      }
      return (
        <code
          key={pIdx}
          className="px-1.5 py-0.5 rounded font-mono text-[11.5px] font-semibold"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          {inner}
        </code>
      );
    }
    if (/^\([A-D]\)$/.test(part)) {
      const letter = part.slice(1, 2);
      const isRight = Boolean(right && letter === right);
      const isWrongPicked = Boolean(picked && right && picked !== right && letter === picked);
      return (
        <span
          key={pIdx}
          className="inline-flex items-center justify-center px-1.5 py-0.2 mx-0.5 rounded-md text-[11px] font-extrabold align-baseline"
          style={
            isRight
              ? {
                  backgroundColor: 'var(--green-soft)',
                  color: 'var(--green-text)',
                }
              : isWrongPicked
                ? {
                    backgroundColor: 'var(--red-soft)',
                    color: 'var(--red-text)',
                  }
                : {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }
          }
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
  });
}

export function renderRichChatText(
  text: string,
  choiceCtx?: ChoiceHighlightContext
): React.ReactNode {
  const lines = text.split('\n');
  type BoardSection = {
    heading: string | null;
    kind: 'default' | 'answer' | 'tip' | 'expand';
    bodyLines: string[];
  };

  const classifyHeading = (h: string): BoardSection['kind'] => {
    const low = h.toLowerCase();
    if (/mẹo|tip|lưu ý|bẫy|tránh/i.test(low)) return 'tip';
    if (/mở rộng|từ vựng|paraphrase|cấu trúc|ăn điểm/i.test(low)) return 'expand';
    if (/chốt|đáp án|dẫn chứng|transcript|trọng tâm/i.test(low)) return 'answer';
    return 'default';
  };

  const sections: BoardSection[] = [];
  let current: BoardSection = { heading: null, kind: 'default', bodyLines: [] };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      if (current.heading || current.bodyLines.length > 0) sections.push(current);
      current = {
        heading: hMatch[1].trim(),
        kind: classifyHeading(hMatch[1]),
        bodyLines: [],
      };
    } else {
      current.bodyLines.push(trimmed);
    }
  }
  if (current.heading || current.bodyLines.length > 0) sections.push(current);

  const renderBodyLines = (bodyLines: string[]) => (
    <div className="space-y-1.5">
      {bodyLines.map((line, lIdx) => {
        if (/^---+$/.test(line)) {
          return (
            <hr
              key={lIdx}
              className="my-1.5 border-0 border-t"
              style={{ borderColor: 'var(--border)' }}
            />
          );
        }
        if (/^[•\-*+]\s+/.test(line)) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(line.replace(/^[•\-*+]\s+/, ''), choiceCtx)}
              </span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-0.5 text-[11px] font-bold tabular-nums shrink-0 min-w-[16px]"
                style={{ color: 'var(--accent-text)' }}
              >
                {numMatch[1]}.
              </span>
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(numMatch[2], choiceCtx)}
              </span>
            </div>
          );
        }
        return (
          <p key={lIdx} className="leading-relaxed text-[13px] m-0">
            {renderInlineChatFormatting(line, choiceCtx)}
          </p>
        );
      })}
    </div>
  );

  // Structured Whiteboard Card rendering when sections exist
  const hasStructuredBoard = sections.some((s) => s.heading !== null);
  if (!hasStructuredBoard) {
    return renderBodyLines(sections.flatMap((s) => s.bodyLines));
  }

  return (
    <div className="space-y-2.5">
      {sections.map((sec, sIdx) => {
        if (!sec.heading) {
          return <div key={sIdx}>{renderBodyLines(sec.bodyLines)}</div>;
        }
        if (sec.kind === 'tip') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderLeftColor: 'var(--gold)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--amber-text)' }}
              >
                {renderInlineChatFormatting(sec.heading, choiceCtx)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        if (sec.kind === 'expand') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderLeftColor: 'var(--green-border)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--green-text)' }}
              >
                {renderInlineChatFormatting(sec.heading, choiceCtx)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        return (
          <div
            key={sIdx}
            className="rounded-xl border px-3 py-2.5 space-y-1.5"
            style={{
              backgroundColor: 'var(--zone-tint)',
              borderColor: 'var(--zone-border)',
            }}
          >
            <div
              className="text-[11px] font-bold uppercase tracking-wide pb-1 border-b"
              style={{ color: 'var(--accent-text)', borderColor: 'var(--zone-border)' }}
            >
              {renderInlineChatFormatting(sec.heading, choiceCtx)}
            </div>
            {renderBodyLines(sec.bodyLines)}
          </div>
        );
      })}
    </div>
  );
}

interface TutorChatMessagesListProps {
  messages: TutorChatMessage[];
  voicePlayingMsgId: string | null;
  voiceLoadingMsgId: string | null;
  thinking?: boolean;
  userChoice?: string;
  correctAnswer?: string;
  currentQuestionId?: string;
  onPlayVoice: (msgId: string, script: string) => void;
  onStopVoice: () => void;
  onRetryInterrupted?: () => void;
}

export const TutorChatMessagesList = React.memo(function TutorChatMessagesList({
  messages,
  voicePlayingMsgId,
  voiceLoadingMsgId,
  thinking,
  userChoice,
  correctAnswer,
  currentQuestionId,
  onPlayVoice,
  onStopVoice,
  onRetryInterrupted,
}: TutorChatMessagesListProps) {
  const addWord = useWordNestStore((s) => s.addWord);
  const existingWords = useWordNestStore((s) => s.words);
  const showToast = useWordNestStore((s) => s.showToast);
  const [ratedByMsgId, setRatedByMsgId] = useState<Record<string, 'up' | 'down'>>({});
  const [savedTerms, setSavedTerms] = useState<Record<string, boolean>>({});
  const [savingTerms, setSavingTerms] = useState<Record<string, boolean>>({});

  const handleQuickSaveTerm = async (term: string) => {
    const low = term.toLowerCase();
    if (savingTerms[low]) return;
    const already = existingWords.some((w) => w.word.toLowerCase() === low);
    if (already) {
      setSavedTerms((p) => ({ ...p, [low]: true }));
      showToast(`"${term}" đã có sẵn trong Sổ từ của bạn.`, 'default');
      return;
    }

    setSavingTerms((p) => ({ ...p, [low]: true }));
    let phonetic = '';
    let meaning = 'Từ rút ra cùng Cô My (bấm tra chi tiết trong Sổ từ)';
    let example = '';
    let wordType: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'other' = 'other';
    let level: 'easy' | 'medium' | 'hard' = 'medium';

    const controller = new AbortController();
    const timeoutId =
      typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 4500) : null;
    try {
      const res = await fetch(`/api/lookup?word=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      });
      if (res.ok) {
        const lookup = (await res.json().catch(() => null)) as {
          phonetic?: string;
          meaning?: string;
          examples?: string[];
          type?: string;
          level?: string;
        } | null;
        if (lookup && !('error' in lookup)) {
          if (typeof lookup.phonetic === 'string' && lookup.phonetic.trim()) {
            phonetic = lookup.phonetic.trim();
          }
          if (typeof lookup.meaning === 'string' && lookup.meaning.trim()) {
            meaning = lookup.meaning.trim();
          }
          if (Array.isArray(lookup.examples) && typeof lookup.examples[0] === 'string') {
            example = lookup.examples[0].trim();
          }
          if (
            lookup.type === 'noun' ||
            lookup.type === 'verb' ||
            lookup.type === 'adj' ||
            lookup.type === 'adv' ||
            lookup.type === 'phrase'
          ) {
            wordType = lookup.type;
          }
          if (lookup.level === 'easy' || lookup.level === 'medium' || lookup.level === 'hard') {
            level = lookup.level;
          }
        }
      }
    } catch {
      // Graceful fallback to default meaning if lookup times out or fails offline
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      setSavingTerms((p) => {
        const next = { ...p };
        delete next[low];
        return next;
      });
    }

    const res = addWord({
      word: term,
      phonetic,
      meaning,
      example,
      type: wordType,
      level,
    });
    if (res.ok) {
      setSavedTerms((p) => ({ ...p, [low]: true }));
      showToast(
        phonetic
          ? `Đã lưu "${term}" (${phonetic}) vào Sổ từ ôn tập!`
          : `Đã lưu "${term}" vào Sổ từ ôn tập!`,
        'success'
      );
    } else if (res.error) {
      showToast(res.error, 'error');
    }
  };

  const firstCurrentQuestionTeacherId = React.useMemo(() => {
    const found = messages.find(
      (m) =>
        m.role === 'teacher' &&
        !m.proactive &&
        (!currentQuestionId || !m.questionId || m.questionId === currentQuestionId)
    );
    return found?.id ?? null;
  }, [messages, currentQuestionId]);

  const lastTeacherMsgId = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'teacher') return messages[i].id;
    }
    return null;
  }, [messages]);

  return (
    <>
      {messages.map((rawMsg) => {
        const msg = rawMsg as TutorChatMessageWithExtras;
        const isTeacher = msg.role === 'teacher';
        const isPlaceholderText =
          isTeacher && msg.text.trim() === LEGACY_SPEAKING_PLACEHOLDER;
        const isStreaming =
          isTeacher &&
          (Boolean(msg.isStreaming) ||
            isPlaceholderText ||
            (msg.id === lastTeacherMsgId &&
              !msg.latencyMs &&
              !msg.provider &&
              !msg.interrupted &&
              (Boolean(thinking) ||
                voicePlayingMsgId === msg.id ||
                voiceLoadingMsgId === msg.id)));

        const matchesCurrentQ =
          !currentQuestionId || !msg.questionId || msg.questionId === currentQuestionId;
        const choiceCtx: ChoiceHighlightContext | undefined =
          isTeacher && matchesCurrentQ ? { userChoice, correctAnswer } : undefined;
        const showDiagnosticStrip =
          isTeacher && matchesCurrentQ && msg.id === firstCurrentQuestionTeacherId;

        const parsedQuiz =
          isTeacher && !isPlaceholderText && !isStreaming
            ? msg.miniQuiz
              ? { cleanedText: msg.text, quiz: msg.miniQuiz }
              : extractMiniQuizFromText(msg.text || '')
            : { cleanedText: msg.text || '', quiz: null };

        return (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
          >
            {/* Unified Message Shell (Zero Layout Shift — never swaps shell when ### headings stream in) */}
            <div
              className={
                isTeacher
                  ? 'w-full rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm leading-relaxed border border-l-[3px]'
                  : 'max-w-[88%] rounded-2xl rounded-tr-md px-3.5 py-2.5 text-sm leading-relaxed'
              }
              style={
                isTeacher
                  ? {
                      backgroundColor: 'var(--card)',
                      color: 'var(--text)',
                      borderColor: 'var(--border)',
                      borderLeftColor: 'var(--tutor-accent, var(--accent))',
                    }
                  : {
                      backgroundColor: 'var(--accent)',
                      color: '#fff',
                      border: 'none',
                    }
              }
            >
              {isTeacher && (
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full text-[9px] font-bold inline-flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: 'var(--tutor-accent, var(--accent))' }}
                      aria-hidden="true"
                    >
                      M
                    </span>
                    <span
                      className="text-[10.5px] font-bold tracking-wide"
                      style={{ color: 'var(--tutor-accent, var(--accent-text))' }}
                    >
                      Cô My · Gia sư AI
                    </span>
                  </div>
                  {isStreaming && !isPlaceholderText && (
                    <InlineSpeakingBar compact bars={4} />
                  )}
                </div>
              )}

              {showDiagnosticStrip && (
                <TutorDiagnosticStrip
                  userChoice={userChoice}
                  correctAnswer={correctAnswer}
                />
              )}

              <div className="break-words">
                {isPlaceholderText ? (
                  <InlineSpeakingBar label="Cô My đang giảng & ghi bảng..." />
                ) : (
                  <>
                    {renderRichChatText(parsedQuiz.cleanedText, choiceCtx)}
                    {isStreaming && (
                      <span
                        data-testid="tutor-streaming-caret"
                        aria-hidden="true"
                        className="inline-block w-1.5 h-3.5 ml-1 align-middle rounded-xs bg-[var(--tutor-accent)] motion-safe:animate-pulse"
                      />
                    )}
                  </>
                )}
              </div>

              {parsedQuiz.quiz && <TutorMiniQuizCard quiz={parsedQuiz.quiz} />}

              {isTeacher && msg.interrupted ? (
                <div
                  data-testid="tutor-stream-interrupted-banner"
                  className="mt-2.5 rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
                  style={{
                    backgroundColor: 'var(--amber-soft)',
                    borderColor: 'var(--gold)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {msg.interruptedMessage ||
                        'Kết nối tới Cô My bị gián đoạn giữa chừng.'}
                    </span>
                  </span>
                  {onRetryInterrupted ? (
                    <button
                      type="button"
                      data-testid="tutor-stream-retry-btn"
                      disabled={thinking}
                      onClick={onRetryInterrupted}
                      className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] sm:min-h-[30px] rounded-lg border text-[11px] font-bold cursor-pointer hover:opacity-85 disabled:opacity-50 shrink-0"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--gold)',
                        color: 'var(--amber-text)',
                      }}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Thử lại
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Quick 1-click Save Vocab chips from Cô My's highlighted English terms (UX-402) */}
              {isTeacher &&
                !isPlaceholderText &&
                (() => {
                  const terms = extractSaveableEnglishTerms(msg.text || '');
                  if (terms.length === 0) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {terms.map((term) => {
                        const low = term.toLowerCase();
                        const isSaved =
                          Boolean(savedTerms[low]) ||
                          existingWords.some((w) => w.word.toLowerCase() === low);
                        const isSaving = Boolean(savingTerms[low]);
                        return (
                          <FsrsQuickSaveChip
                            key={low}
                            variant="tier2"
                            word={term}
                            isSaved={isSaved}
                            isSaving={isSaving}
                            onSave={() => void handleQuickSaveTerm(term)}
                            testId="tutor-quick-save-vocab"
                          />
                        );
                      })}
                    </div>
                  );
                })()}

              {isTeacher &&
              (msg.spokenText ||
                voicePlayingMsgId === msg.id ||
                voiceLoadingMsgId === msg.id ||
                msg.latencyMs) ? (
                <div
                  className="mt-2 pt-1.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {msg.spokenText ||
                  voicePlayingMsgId === msg.id ||
                  voiceLoadingMsgId === msg.id ? (
                    <button
                      type="button"
                      onClick={() =>
                        voicePlayingMsgId === msg.id || voiceLoadingMsgId === msg.id
                          ? onStopVoice()
                          : msg.spokenText && onPlayVoice(msg.id, msg.spokenText)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[40px] sm:min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85 transition-colors"
                      style={{
                        borderColor:
                          voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--border)',
                        backgroundColor:
                          voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--card)',
                        color: voicePlayingMsgId === msg.id ? '#fff' : 'var(--text2)',
                      }}
                      title="Nghe lời cô My giảng trực tiếp (không đọc lại bảng ghi)"
                    >
                      {voiceLoadingMsgId === msg.id ? (
                        <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                      ) : voicePlayingMsgId === msg.id ? (
                        <>
                          <InlineSpeakingBar compact bars={3} inverted />
                          <Square className="w-2.5 h-2.5 fill-current" />
                        </>
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      {voicePlayingMsgId === msg.id
                        ? 'Đang giảng · Dừng'
                        : voiceLoadingMsgId === msg.id
                          ? 'Đang vào giọng...'
                          : 'Nghe cô giảng'}
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="tutor-rate-up"
                      onClick={() => {
                        setRatedByMsgId((p) => ({ ...p, [msg.id]: 'up' }));
                        showToast('Cảm ơn bạn đã đánh giá! Cô My sẽ giữ phong cách giải này.', 'success');
                      }}
                      aria-label="Lời giải dễ hiểu"
                      title="Lời giải dễ hiểu"
                      className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-md border cursor-pointer hover:opacity-85"
                      style={{
                        borderColor: ratedByMsgId[msg.id] === 'up' ? 'var(--green)' : 'var(--border)',
                        backgroundColor: ratedByMsgId[msg.id] === 'up' ? 'var(--green-soft)' : 'transparent',
                        color: ratedByMsgId[msg.id] === 'up' ? 'var(--green-text)' : 'var(--text3)',
                      }}
                    >
                      <ThumbsUp className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="tutor-rate-down"
                      onClick={() => {
                        setRatedByMsgId((p) => ({ ...p, [msg.id]: 'down' }));
                        showToast('Đã ghi nhận góp ý — bạn có thể hỏi tiếp để Cô My giải kỹ hơn nhé!', 'default');
                      }}
                      aria-label="Chưa rõ lắm"
                      title="Chưa rõ lắm"
                      className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-md border cursor-pointer hover:opacity-85"
                      style={{
                        borderColor: ratedByMsgId[msg.id] === 'down' ? 'var(--red)' : 'var(--border)',
                        backgroundColor: ratedByMsgId[msg.id] === 'down' ? 'var(--red-soft)' : 'transparent',
                        color: ratedByMsgId[msg.id] === 'down' ? 'var(--red-text)' : 'var(--text3)',
                      }}
                    >
                      <ThumbsDown className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                    </button>
                    {msg.latencyMs ? (
                      <span className="text-[10px] tabular-nums ml-0.5" style={{ color: 'var(--text3)' }}>
                        {msg.latencyMs < 1000
                          ? `${msg.latencyMs}ms`
                          : `${(msg.latencyMs / 1000).toFixed(1)}s`}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      {messages.some((m) => m.role === 'teacher') && (
        <p
          data-testid="tutor-ai-disclosure"
          className="text-[10.5px] leading-relaxed text-center pt-1 px-2"
          style={{ color: 'var(--text3)' }}
        >
          Phản hồi của Cô My do AI hỗ trợ, chỉ mang tính tham khảo học tập.
        </p>
      )}
    </>
  );
});
