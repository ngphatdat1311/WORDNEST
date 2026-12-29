'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, GraduationCap, Paperclip, Send, X } from 'lucide-react';
import { AI_GENERATED_EXAM_SPECS } from '@/lib/ai-generated-exams-meta';
import {
  CHAT_LIMITS,
  PENDING_CHAT_REF_STORAGE_KEY,
  sanitizeChatContentRef,
  type ChatContentRef,
} from '@/lib/chat-types';
import { useWordNestStore } from '@/store/useWordNestStore';

interface ChatComposerProps {
  conversationId?: string;
  disabled: boolean;
  disabledReason?: string | null;
  isOffline?: boolean;
  sending: boolean;
  onSend: (body: string, contentRef: ChatContentRef | null) => Promise<void>;
}

const DRAFT_STORAGE_PREFIX = 'wn_chat_draft_';
const MAX_TEXTAREA_HEIGHT_PX = 112; // ~4 rows
const memoryDrafts = new Map<string, string>();

function readChatDraft(conversationId?: string): string {
  if (!conversationId) return '';
  if (memoryDrafts.has(conversationId)) {
    return memoryDrafts.get(conversationId) || '';
  }
  if (typeof window === 'undefined') return '';
  try {
    const stored = window.sessionStorage.getItem(`${DRAFT_STORAGE_PREFIX}${conversationId}`);
    if (stored) {
      memoryDrafts.set(conversationId, stored);
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return '';
}

function persistChatDraft(conversationId: string | undefined, value: string): void {
  if (!conversationId) return;
  if (!value) {
    memoryDrafts.delete(conversationId);
  } else {
    memoryDrafts.set(conversationId, value);
  }
  if (typeof window === 'undefined') return;
  try {
    const key = `${DRAFT_STORAGE_PREFIX}${conversationId}`;
    if (!value) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function ChatComposer({
  conversationId,
  disabled,
  disabledReason,
  isOffline = false,
  sending,
  onSend,
}: ChatComposerProps) {
  const words = useWordNestStore((s) => s.words);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [text, setText] = useState(() => readChatDraft(conversationId));
  const [attachedRef, setAttachedRef] = useState<ChatContentRef | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(PENDING_CHAT_REF_STORAGE_KEY);
      if (!raw) return null;
      window.sessionStorage.removeItem(PENDING_CHAT_REF_STORAGE_KEY);
      return sanitizeChatContentRef(JSON.parse(raw));
    } catch {
      return null;
    }
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'word' | 'exam'>('word');
  const [wordQuery, setWordQuery] = useState('');
  const [selectedExamId, setSelectedExamId] = useState(AI_GENERATED_EXAM_SPECS[0]?.id || '');
  const [questionNumInput, setQuestionNumInput] = useState('');

  // Auto-grow textarea between 1 and 4 rows based on content
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }, [text]);

  const matchedWords = useMemo(() => {
    const q = wordQuery.trim().toLowerCase();
    const list = q
      ? words.filter(
          (w) =>
            w.word.toLowerCase().includes(q) ||
            (w.meaning || '').toLowerCase().includes(q)
        )
      : words;
    return list.slice(0, 8);
  }, [words, wordQuery]);

  const handleTextChange = (nextValue: string) => {
    setText(nextValue);
    persistChatDraft(conversationId, nextValue);
  };

  const handleSubmit = async () => {
    const clean = text.trim();
    if (!clean || disabled || sending) return;
    if (clean.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH) return;
    const toSendRef = attachedRef;
    setText('');
    persistChatDraft(conversationId, '');
    setAttachedRef(null);
    setPickerOpen(false);
    await onSend(clean, toSendRef);
  };

  const attachCustomWord = () => {
    const w = wordQuery.trim();
    if (!w) return;
    setAttachedRef({
      type: 'word',
      id: w.toLowerCase(),
      title: `Từ vựng: ${w}`,
      word: w,
    });
    setPickerOpen(false);
  };

  const attachExam = () => {
    const spec = AI_GENERATED_EXAM_SPECS.find((e) => e.id === selectedExamId);
    if (!spec) return;
    const parsedQ = questionNumInput.trim() ? Number(questionNumInput.trim()) : NaN;
    if (Number.isInteger(parsedQ) && parsedQ >= 1 && parsedQ <= 200) {
      setAttachedRef({
        type: 'exam_question',
        id: `${spec.id}#q${parsedQ}`,
        title: `${spec.bookGroup} · Câu ${parsedQ}`,
        subtitle: spec.badge,
        examId: spec.id,
        questionNumber: parsedQ,
      });
    } else {
      setAttachedRef({
        type: 'exam',
        id: spec.id,
        title: spec.title,
        subtitle: spec.badge,
        examId: spec.id,
      });
    }
    setQuestionNumInput('');
    setPickerOpen(false);
  };

  const remaining = CHAT_LIMITS.MAX_MESSAGE_LENGTH - text.length;

  return (
    <div
      className="border-t px-2.5 sm:px-3.5 pt-2.5 pb-safe sm:pb-3 space-y-2 shrink-0"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {disabledReason && !isOffline && (
        <div
          className="rounded-xl border px-3 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg2)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
        >
          {disabledReason}
        </div>
      )}

      {pickerOpen && !disabled && (
        <div
          className="rounded-xl border p-3 space-y-2.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
          data-testid="chat-content-picker"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerTab('word')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: pickerTab === 'word' ? 'var(--accent-soft)' : 'var(--bg2)',
                  color: pickerTab === 'word' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Từ vựng
              </button>
              <button
                type="button"
                onClick={() => setPickerTab('exam')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: pickerTab === 'exam' ? 'var(--accent-soft)' : 'var(--bg2)',
                  color: pickerTab === 'exam' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Đề thi / Câu hỏi
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Đóng đính kèm bài học"
              className="p-1 rounded-lg cursor-pointer"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {pickerTab === 'word' ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={wordQuery}
                  onChange={(e) => setWordQuery(e.target.value)}
                  placeholder="Gõ từ tiếng Anh cần hỏi (VD: itinerary)..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  disabled={!wordQuery.trim()}
                  onClick={attachCustomWord}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Đính kèm từ
                </button>
              </div>
              {matchedWords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {matchedWords.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAttachedRef({
                          type: 'word',
                          id: item.word.toLowerCase(),
                          title: `Từ vựng: ${item.word}`,
                          subtitle: item.meaning || undefined,
                          word: item.word,
                        });
                        setPickerOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    >
                      {item.word}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {AI_GENERATED_EXAM_SPECS.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={questionNumInput}
                  onChange={(e) => setQuestionNumInput(e.target.value)}
                  placeholder="Số câu (không bắt buộc, VD: 105)"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  onClick={attachExam}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Đính kèm đề
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {attachedRef && (
        <div
          className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {attachedRef.type === 'word' ? (
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="font-semibold truncate">{attachedRef.title}</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachedRef(null)}
            aria-label="Gỡ đính kèm"
            className="p-0.5 rounded cursor-pointer hover:opacity-80 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          data-testid="chat-attach-learning-btn"
          disabled={disabled}
          onClick={() => setPickerOpen((v) => !v)}
          title="Đính kèm từ vựng / đề thi"
          aria-label="Đính kèm từ vựng hoặc đề thi"
          className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-45"
          style={{
            backgroundColor: pickerOpen ? 'var(--accent-soft)' : 'var(--bg)',
            borderColor: pickerOpen ? 'var(--border2)' : 'var(--border)',
            color: pickerOpen ? 'var(--accent-text)' : 'var(--text2)',
          }}
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0 relative">
          <textarea
            ref={textareaRef}
            data-testid="chat-message-input"
            rows={1}
            disabled={disabled}
            maxLength={CHAT_LIMITS.MAX_MESSAGE_LENGTH}
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              isOffline
                ? 'Mất mạng — chờ kết nối lại'
                : disabled
                  ? disabledReason || 'Không có quyền nhắn tin trong cuộc trò chuyện này'
                  : 'Nhập tin nhắn...'
            }
            className="block w-full min-h-[40px] max-h-28 rounded-2xl border px-3.5 py-2 text-base sm:text-sm leading-snug resize-none overflow-y-auto focus:outline-none disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
          {text.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH - 300 && (
            <span
              className="absolute right-2.5 bottom-1.5 text-[10px] font-medium pointer-events-none"
              style={{ color: remaining < 0 ? 'var(--red)' : 'var(--text3)' }}
            >
              {remaining}
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid="chat-send-btn"
          disabled={disabled || sending || !text.trim()}
          onClick={() => void handleSubmit()}
          aria-label="Gửi tin nhắn"
          className="min-w-[40px] min-h-[40px] h-10 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Gửi</span>
        </button>
      </div>
    </div>
  );
}
