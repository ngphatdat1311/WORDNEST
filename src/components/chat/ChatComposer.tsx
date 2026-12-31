'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  ImagePlus,
  Loader2,
  Paperclip,
  Reply,
  Send,
  Smile,
  Sparkles,
  Sticker,
  X,
} from 'lucide-react';
import { AI_GENERATED_EXAM_SPECS } from '@/lib/ai-generated-exams-meta';
import {
  CHAT_LIMITS,
  PENDING_CHAT_REF_STORAGE_KEY,
  sanitizeChatContentRef,
  type ChatContentRef,
  type ChatReplyQuote,
} from '@/lib/chat-types';
import { useWordNestStore } from '@/store/useWordNestStore';
import { compressChatImageFile } from './chat-image-utils';
import {
  CHAT_EMOJI_GROUPS,
  ChatStickerCard,
  encodeWordNestSticker,
  WORDNEST_STICKERS,
  type WordNestSticker,
} from './chat-stickers';

interface ChatComposerProps {
  conversationId?: string;
  disabled: boolean;
  disabledReason?: string | null;
  isOffline?: boolean;
  sending: boolean;
  replyTarget?: ChatReplyQuote | null;
  onCancelReply?: () => void;
  onNotifyError?: (msg: string) => void;
  onSend: (body: string, contentRef: ChatContentRef | null) => Promise<void>;
}

interface PendingChatImage {
  dataUrl: string;
  width: number;
  height: number;
  approxBytes: number;
  fileName: string;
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

function formatImageSizeKB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const kb = Math.max(1, Math.round(bytes / 1024));
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(1)} MB`;
  }
  return `${kb} KB`;
}

function buildContentRefWithReply(
  baseRef: ChatContentRef | null,
  replyTarget: ChatReplyQuote | null | undefined
): ChatContentRef | null {
  if (baseRef) {
    return replyTarget ? { ...baseRef, replyTo: replyTarget } : baseRef;
  }
  if (replyTarget) {
    return {
      type: 'reply',
      id: replyTarget.messageId,
      title: replyTarget.senderName,
      subtitle: replyTarget.preview,
      replyTo: replyTarget,
    };
  }
  return null;
}

export function ChatComposer({
  conversationId,
  disabled,
  disabledReason,
  isOffline = false,
  sending,
  replyTarget = null,
  onCancelReply,
  onNotifyError,
  onSend,
}: ChatComposerProps) {
  const words = useWordNestStore((s) => s.words);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
  const [pendingImage, setPendingImage] = useState<PendingChatImage | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'word' | 'exam'>('word');
  const [expressionOpen, setExpressionOpen] = useState(false);
  const [expressionTab, setExpressionTab] = useState<'sticker' | 'emoji'>('sticker');
  const [emojiGroupId, setEmojiGroupId] = useState<string>(CHAT_EMOJI_GROUPS[0].id);
  const [wordQuery, setWordQuery] = useState('');
  const [selectedExamId, setSelectedExamId] = useState(AI_GENERATED_EXAM_SPECS[0]?.id || '');
  const [questionNumInput, setQuestionNumInput] = useState('');

  const anyTrayOpen = pickerOpen || expressionOpen;
  const replyMessageId = replyTarget?.messageId || null;

  // Auto-grow textarea between 1 and 4 rows based on content
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }, [text]);

  // Focus input smoothly when replying to a message
  useEffect(() => {
    if (!replyMessageId || disabled) return;
    textareaRef.current?.focus();
  }, [replyMessageId, disabled]);

  // Escape & outside-click dismissal for pop-up trays
  useEffect(() => {
    if (!anyTrayOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPickerOpen(false);
        setExpressionOpen(false);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target;
      if (
        composerRef.current &&
        target instanceof Node &&
        !composerRef.current.contains(target)
      ) {
        setPickerOpen(false);
        setExpressionOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [anyTrayOpen]);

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

  const reportImageError = (message: string) => {
    setImageError(message);
    onNotifyError?.(message);
  };

  const handleProcessImageFile = async (file: File | Blob, fileName?: string) => {
    if (disabled || sending || isCompressingImage) return;
    if (file.type && !file.type.startsWith('image/')) {
      reportImageError('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP hoặc GIF).');
      return;
    }

    setImageError(null);
    setPickerOpen(false);
    setExpressionOpen(false);
    setIsCompressingImage(true);
    try {
      const compressed = await compressChatImageFile(file, fileName);
      setPendingImage(compressed);
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể nén hình ảnh này. Vui lòng thử chọn ảnh khác nhẹ hơn.';
      reportImageError(msg);
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void handleProcessImageFile(file, file.name);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (disabled || sending || isCompressingImage) return;
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find(
      (item) => item.kind === 'file' && item.type.startsWith('image/')
    );
    if (imageItem) {
      const pastedFile = imageItem.getAsFile();
      if (pastedFile) {
        e.preventDefault();
        const fallbackName = pastedFile.name || `anh-dan-${Date.now()}.png`;
        void handleProcessImageFile(pastedFile, fallbackName);
      }
      return;
    }

    const files = Array.from(e.clipboardData?.files || []);
    const imageFile = files.find((f) => f.type.startsWith('image/'));
    if (imageFile) {
      e.preventDefault();
      void handleProcessImageFile(imageFile, imageFile.name || `anh-dan-${Date.now()}.png`);
    }
  };

  const handleSubmit = async () => {
    if (disabled || sending || isCompressingImage) return;
    const clean = text.trim();
    if (!clean && !pendingImage && !attachedRef) return;
    if (clean.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH) return;

    let bodyToSend = clean;
    let toSendRef: ChatContentRef | null;

    if (pendingImage) {
      toSendRef = {
        type: 'image',
        id: `img_${Date.now()}`,
        title: pendingImage.fileName || 'Hình ảnh',
        imageDataUrl: pendingImage.dataUrl,
        imageWidth: pendingImage.width,
        imageHeight: pendingImage.height,
        ...(replyTarget ? { replyTo: replyTarget } : {}),
      };
      bodyToSend = clean || '[Hình ảnh]';
    } else {
      toSendRef = buildContentRefWithReply(attachedRef, replyTarget);
      bodyToSend = clean || (attachedRef ? `Chia sẻ ${attachedRef.title}` : '');
    }

    const shouldCancelReply = Boolean(replyTarget);
    setText('');
    persistChatDraft(conversationId, '');
    setAttachedRef(null);
    setPendingImage(null);
    setImageError(null);
    setPickerOpen(false);
    setExpressionOpen(false);
    if (shouldCancelReply) {
      onCancelReply?.();
    }
    await onSend(bodyToSend, toSendRef);
  };

  const handleQuickLike = async () => {
    if (disabled || sending || isCompressingImage) return;
    const toSendRef = buildContentRefWithReply(attachedRef, replyTarget);
    const shouldCancelReply = Boolean(replyTarget);
    setAttachedRef(null);
    setPickerOpen(false);
    setExpressionOpen(false);
    if (shouldCancelReply) {
      onCancelReply?.();
    }
    await onSend('👍', toSendRef);
  };

  const handleInsertEmoji = (emoji: string) => {
    if (disabled) return;
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = `${text.slice(0, start)}${emoji}${text.slice(end)}`;
    if (next.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH) return;
    handleTextChange(next);
    window.requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const caret = start + emoji.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleSendSticker = async (sticker: WordNestSticker) => {
    if (disabled || sending || isCompressingImage) return;
    const toSendRef = buildContentRefWithReply(attachedRef, replyTarget);
    const shouldCancelReply = Boolean(replyTarget);
    setAttachedRef(null);
    setExpressionOpen(false);
    setPickerOpen(false);
    if (shouldCancelReply) {
      onCancelReply?.();
    }
    await onSend(encodeWordNestSticker(sticker.id), toSendRef);
  };

  const toggleExpressionTab = (tab: 'sticker' | 'emoji') => {
    setPickerOpen(false);
    if (expressionOpen && expressionTab === tab) {
      setExpressionOpen(false);
    } else {
      setExpressionTab(tab);
      setExpressionOpen(true);
    }
  };

  const toggleLearningPicker = () => {
    setExpressionOpen(false);
    setPickerOpen((v) => !v);
  };

  const activeEmojiGroup =
    CHAT_EMOJI_GROUPS.find((g) => g.id === emojiGroupId) || CHAT_EMOJI_GROUPS[0];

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
  const hasSendableContent = Boolean(text.trim()) || Boolean(pendingImage) || Boolean(attachedRef);
  const busy = sending || isCompressingImage;
  const stickerActive = expressionOpen && expressionTab === 'sticker';
  const emojiActive = expressionOpen && expressionTab === 'emoji';

  return (
    <div
      ref={composerRef}
      className="relative border-t shrink-0"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* Pop-up Sticker & Emoji Tray (Zalo PC floating popover) */}
      {expressionOpen && !disabled && (
        <div
          className="absolute bottom-full left-2 sm:left-3.5 mb-2 z-30 w-[calc(100%-1rem)] sm:w-[480px] max-w-[480px] max-h-[min(430px,64dvh)] overflow-y-auto rounded-2xl border p-3 space-y-2.5 shadow-lg"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)' }}
          data-testid="chat-expression-picker"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                data-testid="chat-tab-stickers"
                onClick={() => setExpressionTab('sticker')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor:
                    expressionTab === 'sticker' ? 'var(--accent-soft)' : 'var(--bg2)',
                  color: expressionTab === 'sticker' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Sticker Cú WordNest
              </button>
              <button
                type="button"
                data-testid="chat-tab-emojis"
                onClick={() => setExpressionTab('emoji')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor:
                    expressionTab === 'emoji' ? 'var(--accent-soft)' : 'var(--bg2)',
                  color: expressionTab === 'emoji' ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <Smile className="w-3.5 h-3.5 shrink-0" />
                Emoji
              </button>
            </div>
            <button
              type="button"
              onClick={() => setExpressionOpen(false)}
              aria-label="Đóng bảng Sticker và Emoji"
              className="p-1 rounded-lg cursor-pointer hover:bg-[var(--bg2)] transition-colors shrink-0"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {expressionTab === 'sticker' ? (
            <div className="space-y-1.5">
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 max-h-[340px] overflow-y-auto pr-0.5">
                {WORDNEST_STICKERS.map((sticker) => (
                  <button
                    key={sticker.id}
                    type="button"
                    data-testid={`chat-pick-sticker-${sticker.id}`}
                    disabled={busy}
                    onClick={() => void handleSendSticker(sticker)}
                    title={`Gửi sticker "${sticker.label}"`}
                    className="group p-1 rounded-xl text-center cursor-pointer transition-colors hover:bg-[var(--bg2)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  >
                    <ChatStickerCard sticker={sticker} compact />
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] px-0.5" style={{ color: 'var(--text3)' }}>
                Bấm chọn 1 sticker Cú WordNest để gửi ngay.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {CHAT_EMOJI_GROUPS.map((group) => {
                  const active = activeEmojiGroup.id === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setEmojiGroupId(group.id)}
                      className="px-2.5 py-1 rounded-full border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        borderColor: active ? 'var(--border2)' : 'transparent',
                        color: active ? 'var(--accent-text)' : 'var(--text3)',
                      }}
                    >
                      <span>{group.icon}</span>
                      <span>{group.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-8 gap-1 max-h-[220px] overflow-y-auto">
                {activeEmojiGroup.emojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleInsertEmoji(emoji)}
                    className="h-9 rounded-xl text-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-115 hover:bg-[var(--bg2)]"
                    aria-label={`Chèn biểu cảm ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pop-up Learning Attachment Picker */}
      {pickerOpen && !disabled && (
        <div
          className="absolute bottom-full left-2 sm:left-3.5 mb-2 z-30 w-[calc(100%-1rem)] sm:w-[460px] max-w-[460px] max-h-[min(360px,54dvh)] overflow-y-auto rounded-2xl border p-3 space-y-2.5 shadow-lg"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)' }}
          data-testid="chat-content-picker"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerTab('word')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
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
              className="p-1 rounded-lg cursor-pointer hover:bg-[var(--bg2)] transition-colors"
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
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      attachCustomWord();
                    }
                  }}
                  placeholder="Gõ từ tiếng Anh cần hỏi (VD: itinerary)..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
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
                      className="px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer transition-colors hover:bg-[var(--bg2)]"
                      style={{
                        backgroundColor: 'var(--bg)',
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
                  backgroundColor: 'var(--bg)',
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
                    backgroundColor: 'var(--bg)',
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

      {/* Hidden file picker for image upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled || isCompressingImage}
        onChange={handleFileInputChange}
      />

      {/* Zalo-style Top Action Toolbar Strip */}
      <div
        className="px-2 sm:px-3 py-1.5 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
          <button
            type="button"
            data-testid="chat-sticker-btn"
            disabled={disabled || busy}
            onClick={() => toggleExpressionTab('sticker')}
            title="Sticker WordNest"
            aria-label="Sticker WordNest"
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[var(--bg2)] disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: stickerActive ? 'var(--accent-soft)' : 'transparent',
              color: stickerActive ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            <Sticker className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            data-testid="chat-emoji-sticker-btn"
            disabled={disabled || busy}
            onClick={() => toggleExpressionTab('emoji')}
            title="Biểu cảm Emoji"
            aria-label="Biểu cảm Emoji"
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[var(--bg2)] disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: emojiActive ? 'var(--accent-soft)' : 'transparent',
              color: emojiActive ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            <Smile className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            data-testid="chat-image-upload-btn"
            disabled={disabled || busy}
            onClick={() => {
              setPickerOpen(false);
              setExpressionOpen(false);
              fileInputRef.current?.click();
            }}
            title="Gửi hình ảnh (hoặc Ctrl+V dán ảnh)"
            aria-label="Gửi hình ảnh"
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[var(--bg2)] disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ color: 'var(--text2)' }}
          >
            {isCompressingImage ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" />
            ) : (
              <ImagePlus className="w-[18px] h-[18px]" />
            )}
          </button>

          <span
            className="mx-1 h-4 w-px shrink-0"
            style={{ backgroundColor: 'var(--border)' }}
            aria-hidden="true"
          />

          <button
            type="button"
            data-testid="chat-attach-learning-btn"
            disabled={disabled || busy}
            onClick={toggleLearningPicker}
            title="Đính kèm từ vựng / đề thi"
            aria-label="Đính kèm bài học"
            className="h-8 px-2 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors hover:bg-[var(--bg2)] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium"
            style={{
              backgroundColor: pickerOpen ? 'var(--accent-soft)' : 'transparent',
              color: pickerOpen ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            <Paperclip className="w-[16px] h-[16px] shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Đính kèm bài học</span>
          </button>
        </div>

        <span
          className="hidden md:inline text-[11px] whitespace-nowrap shrink-0 select-none"
          style={{ color: 'var(--text3)' }}
        >
          Enter gửi · Shift+Enter xuống dòng
        </span>
      </div>

      {/* Main Composer Body */}
      <div className="px-2.5 sm:px-3.5 pt-2 pb-safe sm:pb-2.5 space-y-2">
        {disabledReason && !isOffline && (
          <div
            className="rounded-xl border px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            {disabledReason}
          </div>
        )}

        {/* Reply Quote Preview Bar */}
        {replyTarget && (
          <div
            data-testid="chat-reply-preview"
            className="rounded-xl border border-l-[3px] px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              borderLeftColor: 'var(--accent)',
            }}
          >
            <div className="flex items-start gap-2 min-w-0">
              <Reply
                className="w-3.5 h-3.5 mt-0.5 shrink-0"
                style={{ color: 'var(--accent-text)' }}
              />
              <div className="min-w-0">
                <p className="text-[11.5px] leading-snug truncate" style={{ color: 'var(--text2)' }}>
                  Đang trả lời{' '}
                  <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                    {replyTarget.senderName}
                  </span>
                </p>
                {replyTarget.preview && (
                  <p className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--text3)' }}>
                    {replyTarget.preview}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              data-testid="chat-cancel-reply-btn"
              onClick={() => onCancelReply?.()}
              aria-label="Hủy trả lời"
              title="Hủy trả lời"
              className="p-1 rounded-lg cursor-pointer hover:bg-[var(--bg2)] transition-colors shrink-0"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Learning Attachment Chip */}
        {attachedRef && (
          <div
            className="rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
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

        {/* Image Processing / Error Feedback */}
        {isCompressingImage && (
          <div
            className="rounded-xl border px-3 py-2 flex items-center gap-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Đang tối ưu hình ảnh trước khi gửi...</span>
          </div>
        )}

        {imageError && !onNotifyError && (
          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--red)',
              color: 'var(--red)',
            }}
          >
            <span className="min-w-0">{imageError}</span>
            <button
              type="button"
              onClick={() => setImageError(null)}
              aria-label="Đóng thông báo lỗi ảnh"
              className="p-0.5 rounded cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Pending Image Preview Strip */}
        {pendingImage && (
          <div
            data-testid="chat-pending-image"
            className="rounded-xl border p-2 flex items-center gap-2.5"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pendingImage.dataUrl}
              alt={pendingImage.fileName || 'Ảnh chờ gửi'}
              className="w-16 h-16 rounded-xl object-cover border shrink-0"
              style={{ borderColor: 'var(--border)' }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                {pendingImage.fileName || 'Hình ảnh'}
              </p>
              <p className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--text3)' }}>
                {formatImageSizeKB(pendingImage.approxBytes)}
                {pendingImage.width > 0 && pendingImage.height > 0
                  ? ` · ${pendingImage.width}×${pendingImage.height}`
                  : ''}
              </p>
              <p className="text-[10.5px] mt-0.5" style={{ color: 'var(--text3)' }}>
                Gõ chú thích hoặc nhấn Gửi để gửi ngay
              </p>
            </div>
            <button
              type="button"
              data-testid="chat-remove-pending-image-btn"
              onClick={() => setPendingImage(null)}
              aria-label="Xóa ảnh đính kèm"
              title="Xóa ảnh"
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--bg2)] transition-colors shrink-0 self-start"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Bottom Input Row */}
        <div className="flex items-end gap-2">
          <div className="flex-1 min-w-0 relative">
            <textarea
              ref={textareaRef}
              data-testid="chat-message-input"
              rows={1}
              disabled={disabled}
              maxLength={CHAT_LIMITS.MAX_MESSAGE_LENGTH}
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              onPaste={handlePaste}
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
                    : 'Nhập @, tin nhắn hoặc dán ảnh (Ctrl+V)...'
              }
              className="block w-full min-h-[38px] max-h-28 bg-transparent px-1 py-1.5 text-base sm:text-sm leading-snug resize-none overflow-y-auto focus:outline-none disabled:opacity-60"
              style={{ color: 'var(--text)' }}
            />
            {text.length > CHAT_LIMITS.MAX_MESSAGE_LENGTH - 300 && (
              <span
                className="absolute right-1 bottom-1 text-[10px] font-medium pointer-events-none tabular-nums"
                style={{ color: remaining < 0 ? 'var(--red)' : 'var(--text3)' }}
              >
                {remaining}
              </span>
            )}
          </div>

          {hasSendableContent || disabled ? (
            <button
              type="button"
              data-testid="chat-send-btn"
              disabled={disabled || busy || !hasSendableContent}
              onClick={() => void handleSubmit()}
              aria-label="Gửi tin nhắn"
              className="min-w-[40px] h-10 px-3 sm:px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Gửi</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="chat-quick-like-btn"
              disabled={disabled || busy}
              onClick={() => void handleQuickLike()}
              title="Gửi nhanh Thích (👍)"
              aria-label="Gửi nhanh Thích"
              className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer text-[22px] leading-none transition-transform duration-150 hover:scale-110 hover:bg-[var(--bg2)] active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span aria-hidden="true">👍</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
