'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Square } from 'lucide-react';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import type { AvatarEmotion, ExamMode } from '@/types/exam';

export const MAX_CHAT_MIC_RECORD_SEC = 60;
const CHAT_MIC_WARN_REMAINING_SEC = 10;

interface TutorChatInputBarProps {
  mode: ExamMode;
  questionNumber: number;
  thinking: boolean;
  accentColor: string;
  activeReplyChips: string[];
  geminiApiKey?: string;
  onSendMessage: (text: string) => void;
  onStopThinking: () => void;
  onEmotionChange: (emotion: AvatarEmotion) => void;
  onSttThinkingChange: (thinking: boolean) => void;
  onShowToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

/**
 * Isolated Tutor Chat Input + Quick Chips + Voice Mic bar (T9-04):
 * Owns `chatInput` and `listeningMic` state locally so typing every character in Cô My's chat
 * NEVER re-renders ExamStudio, WordPaperEditor, or PdfExamViewer!
 */
export const TutorChatInputBar = React.memo(function TutorChatInputBar({
  mode,
  questionNumber,
  thinking,
  accentColor,
  activeReplyChips,
  geminiApiKey,
  onSendMessage,
  onStopThinking,
  onEmotionChange,
  onSttThinkingChange,
  onShowToast,
}: TutorChatInputBarProps) {
  const [chatInput, setChatInput] = useState('');
  const [listeningMic, setListeningMic] = useState(false);
  const [micRecordSec, setMicRecordSec] = useState(0);

  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const sttAbortRef = useRef<AbortController | null>(null);
  const speechRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const micTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStartingMicRef = useRef(false);
  const micSessionTokenRef = useRef(0);
  const discardNextMicRef = useRef(false);
  const mountedRef = useRef(true);

  const clearMicTimer = useCallback(() => {
    if (micTimerRef.current) {
      clearInterval(micTimerRef.current);
      micTimerRef.current = null;
    }
  }, []);

  const stopAllMicTracks = useCallback(
    (extraStream?: MediaStream | null) => {
      clearMicTimer();
      const streams = new Set<MediaStream>();
      if (extraStream) streams.add(extraStream);
      if (mediaStreamRef.current) streams.add(mediaStreamRef.current);
      streams.forEach((stream) => {
        try {
          stream.getTracks().forEach((track) => {
            try {
              track.stop();
            } catch {
              // Ignore track stop errors
            }
          });
        } catch {
          // Ignore stream errors
        }
      });
      mediaStreamRef.current = null;
    },
    [clearMicTimer]
  );

  const abortActiveMicSession = useCallback(() => {
    micSessionTokenRef.current += 1;
    isStartingMicRef.current = false;
    discardNextMicRef.current = true;
    clearMicTimer();
    try {
      speechRecRef.current?.abort?.();
      speechRecRef.current?.stop();
    } catch {
      // Ignore
    }
    speechRecRef.current = null;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore
    }
    mediaRecorderRef.current = null;
    stopAllMicTracks();
    if (mountedRef.current) {
      setListeningMic(false);
      setMicRecordSec(0);
    }
  }, [clearMicTimer, stopAllMicTracks]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sttAbortRef.current?.abort();
      abortActiveMicSession();
    };
  }, [abortActiveMicSession]);

  // Cancel stale chat mic recording & in-flight STT if learner switches to a different question
  const prevQuestionNumRef = useRef(questionNumber);
  useEffect(() => {
    if (prevQuestionNumRef.current !== questionNumber) {
      prevQuestionNumRef.current = questionNumber;
      sttAbortRef.current?.abort();
      if (listeningMic || isStartingMicRef.current) {
        abortActiveMicSession();
        onEmotionChange('idle');
      }
    }
  }, [questionNumber, listeningMic, abortActiveMicSession, onEmotionChange]);

  // Auto-grow textarea height smoothly up to ~4 lines (96px)
  useEffect(() => {
    const el = chatInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [chatInput]);

  const submitCurrentInput = useCallback(() => {
    if (thinking) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    onSendMessage(trimmed);
  }, [thinking, chatInput, onSendMessage]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      submitCurrentInput();
    },
    [submitCurrentInput]
  );

  const handleVoiceMicInput = useCallback(async () => {
    if (mode === 'mock') return;

    // Toggle OFF cleanly if already listening (either Web Speech OR MediaRecorder STT)
    if (listeningMic) {
      clearMicTimer();
      discardNextMicRef.current = false;
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // Ignore
        }
        speechRecRef.current = null;
        setListeningMic(false);
        setMicRecordSec(0);
        onEmotionChange('idle');
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          mediaRecorderRef.current = null;
          stopAllMicTracks();
          setListeningMic(false);
          setMicRecordSec(0);
          onEmotionChange('idle');
        }
        return;
      }
      stopAllMicTracks();
      setListeningMic(false);
      setMicRecordSec(0);
      return;
    }

    if (isStartingMicRef.current) return;

    const isElectronDesktop =
      typeof window !== 'undefined' && Boolean(window.wordnestDesktop?.isDesktop);

    const SpeechRec =
      typeof window !== 'undefined' && !isElectronDesktop
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    // On Electron Desktop (where Chromium lacks Google Speech API keys) or browsers without Web Speech,
    // use MediaRecorder -> /api/tutor-stt (Gemini Bilingual VI+EN audio transcription)!
    if (!SpeechRec) {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        onShowToast('Thiết bị hiện tại chưa hỗ trợ Micro — bạn gõ chat với Cô My nhé!', 'default');
        return;
      }
      isStartingMicRef.current = true;
      const sessionToken = ++micSessionTokenRef.current;
      discardNextMicRef.current = false;
      let acquiredStream: MediaStream | null = null;
      try {
        acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!mountedRef.current || micSessionTokenRef.current !== sessionToken) {
          stopAllMicTracks(acquiredStream);
          return;
        }
        mediaStreamRef.current = acquiredStream;
        const chunks: BlobPart[] = [];
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = preferredMime
          ? new MediaRecorder(acquiredStream, { mimeType: preferredMime })
          : new MediaRecorder(acquiredStream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onerror = () => {
          stopAllMicTracks(acquiredStream);
          if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
          if (!mountedRef.current) return;
          setListeningMic(false);
          setMicRecordSec(0);
          onEmotionChange('idle');
          onShowToast('Lỗi thu âm Micro — đã tự động tắt Micro an toàn.', 'error');
        };

        recorder.onstop = async () => {
          stopAllMicTracks(acquiredStream);
          if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
          if (!mountedRef.current || discardNextMicRef.current) {
            discardNextMicRef.current = false;
            return;
          }
          setListeningMic(false);
          setMicRecordSec(0);
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size < 400) {
            onEmotionChange('idle');
            return;
          }

          sttAbortRef.current?.abort();
          const controller = new AbortController();
          sttAbortRef.current = controller;
          onSttThinkingChange(true);
          onEmotionChange('thinking');
          try {
            const form = new FormData();
            form.append('audio', blob, 'question.webm');
            const headers: Record<string, string> = {};
            const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
            if (cleanKey) headers['x-gemini-key'] = cleanKey;

            const sttTimeout = createTimeoutAbortSignal(18_000);
            const sttCombined = combineAbortSignals([controller.signal, sttTimeout.signal]);
            let res: Response;
            try {
              res = await fetch('/api/tutor-stt', {
                method: 'POST',
                headers,
                body: form,
                signal: sttCombined.signal,
              });
            } finally {
              sttCombined.cleanup();
              sttTimeout.cleanup();
            }
            const data = (await res.json().catch(() => null)) as {
              transcript?: string;
              error?: string;
            } | null;
            if (!mountedRef.current || controller.signal.aborted) return;
            if (!res.ok) {
              onSttThinkingChange(false);
              onEmotionChange('idle');
              onShowToast(data?.error || 'Không thể nhận diện giọng nói lúc này.', 'error');
              return;
            }
            const spoken = (data?.transcript || '').trim();
            onSttThinkingChange(false);
            onEmotionChange('idle');
            if (spoken) {
              // UX-402: Put voice transcript into editable input so learner can review/fix before sending
              setChatInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
              setTimeout(() => chatInputRef.current?.focus(), 30);
              onShowToast('Đã ghi nhận giọng nói vào ô chat — kiểm tra lại rồi bấm Gửi nhé!', 'default');
            } else {
              onShowToast('Chưa nghe rõ giọng nói — bạn nói gần mic hơn một chút nhé!', 'default');
            }
          } catch (err) {
            if (
              controller.signal.aborted ||
              (err instanceof DOMException && err.name === 'AbortError')
            ) {
              return;
            }
            if (mountedRef.current) {
              onSttThinkingChange(false);
              onEmotionChange('idle');
              onShowToast('Lỗi kết nối nhận diện giọng nói.', 'error');
            }
          } finally {
            if (sttAbortRef.current === controller) sttAbortRef.current = null;
          }
        };

        setMicRecordSec(0);
        setListeningMic(true);
        onEmotionChange('listening');
        onShowToast(
          `Đang thu âm câu hỏi song ngữ Việt–Anh (tối đa ${MAX_CHAT_MIC_RECORD_SEC}s) — bấm lại nút Micro để gửi cho Cô My!`,
          'default'
        );
        clearMicTimer();
        micTimerRef.current = setInterval(() => {
          setMicRecordSec((prev) => {
            const next = prev + 1;
            if (next === MAX_CHAT_MIC_RECORD_SEC - CHAT_MIC_WARN_REMAINING_SEC) {
              onShowToast(
                `Còn ${CHAT_MIC_WARN_REMAINING_SEC} giây trước khi tự dừng Micro (tối đa ${MAX_CHAT_MIC_RECORD_SEC}s).`,
                'default'
              );
            }
            if (next >= MAX_CHAT_MIC_RECORD_SEC) {
              clearMicTimer();
              try {
                if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                  mediaRecorderRef.current.stop();
                } else {
                  stopAllMicTracks(acquiredStream);
                  if (mountedRef.current) setListeningMic(false);
                }
              } catch {
                stopAllMicTracks(acquiredStream);
                if (mountedRef.current) setListeningMic(false);
              }
              return MAX_CHAT_MIC_RECORD_SEC;
            }
            return next;
          });
        }, 1000);
        recorder.start();
      } catch {
        stopAllMicTracks(acquiredStream);
        mediaRecorderRef.current = null;
        if (mountedRef.current) {
          setListeningMic(false);
          setMicRecordSec(0);
          onEmotionChange('idle');
          onShowToast('Không mở được Micro (hãy kiểm tra quyền truy cập Micro của máy).', 'error');
        }
      } finally {
        if (micSessionTokenRef.current === sessionToken) {
          isStartingMicRef.current = false;
        }
      }
      return;
    }

    setListeningMic(true);
    onEmotionChange('listening');
    try {
      const rec = new SpeechRec();
      speechRecRef.current = rec;
      rec.lang = 'vi-VN';
      rec.interimResults = true;
      rec.onresult = (e) => {
        if (!mountedRef.current) return;
        let interim = '';
        let finalText = '';
        for (let i = 0; i < e.results.length; i++) {
          const item = e.results[i];
          const text = item?.[0]?.transcript || '';
          if (item?.isFinal) finalText += text;
          else interim += text;
        }
        if (interim.trim()) {
          setChatInput(interim.trim());
        }
        if (finalText.trim()) {
          speechRecRef.current = null;
          setListeningMic(false);
          onEmotionChange('idle');
          // UX-402: Fill input box for review instead of auto-sending garbled speech
          setChatInput(finalText.trim());
          setTimeout(() => chatInputRef.current?.focus(), 30);
          onShowToast('Đã chép giọng nói vào ô nhập — chỉnh lại từ tiếng Anh (nếu cần) rồi bấm Gửi!', 'default');
        }
      };
      rec.onerror = (ev) => {
        speechRecRef.current = null;
        if (!mountedRef.current) return;
        setListeningMic(false);
        onEmotionChange('idle');
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          onShowToast('Trình duyệt chưa được cấp quyền Micro.', 'error');
        } else if (code === 'network') {
          onShowToast(
            'Dịch vụ nhận diện giọng nói trình duyệt đang gián đoạn — hãy thử gõ chat nhé.',
            'error'
          );
        } else if (code && code !== 'aborted' && code !== 'no-speech') {
          onShowToast('Chưa nhận diện được giọng nói, bạn thử lại nhé!', 'default');
        }
      };
      rec.onend = () => {
        speechRecRef.current = null;
        if (mountedRef.current) setListeningMic(false);
      };
      rec.start();
    } catch {
      speechRecRef.current = null;
      setListeningMic(false);
      onEmotionChange('idle');
    }
  }, [
    mode,
    listeningMic,
    geminiApiKey,
    clearMicTimer,
    stopAllMicTracks,
    onEmotionChange,
    onSttThinkingChange,
    onShowToast,
  ]);

  return (
    <div
      className="px-3 pb-3 pt-2 border-t space-y-2 shrink-0"
      style={{ borderColor: 'var(--zone-border)', backgroundColor: 'var(--zone-tint)' }}
    >
      <div
        className="flex flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        style={{ flexWrap: 'nowrap' }}
      >
        {activeReplyChips.slice(0, 3).map((chip) => (
          <button
            key={chip}
            type="button"
            data-testid="tutor-quick-prompt-chip"
            disabled={thinking}
            onClick={() => onSendMessage(chip)}
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 min-h-[34px] sm:min-h-[30px] rounded-xl border hover:opacity-85 transition-opacity disabled:opacity-50 cursor-pointer shrink-0 whitespace-normal text-left leading-snug"
            style={{
              borderColor: 'var(--zone-border)',
              backgroundColor: 'var(--card)',
              color: 'var(--accent-text)',
              whiteSpace: 'nowrap',
            }}
          >
            {chip}
          </button>
        ))}
      </div>

      {listeningMic && (
        <div
          data-testid="tutor-mic-timer-banner"
          className="flex items-center justify-between text-[11px] px-2.5 py-1 rounded-lg border tabular-nums"
          style={{
            borderColor:
              MAX_CHAT_MIC_RECORD_SEC - micRecordSec <= CHAT_MIC_WARN_REMAINING_SEC
                ? 'var(--red)'
                : 'var(--red-border)',
            backgroundColor: 'var(--red-soft)',
            color: 'var(--red-text)',
          }}
        >
          <span className="font-semibold">
            Đang thu âm · {micRecordSec}s / {MAX_CHAT_MIC_RECORD_SEC}s
          </span>
          <div className="flex items-center gap-2">
            <span>
              {MAX_CHAT_MIC_RECORD_SEC - micRecordSec <= CHAT_MIC_WARN_REMAINING_SEC
                ? `Sắp tự dừng (còn ${Math.max(0, MAX_CHAT_MIC_RECORD_SEC - micRecordSec)}s)`
                : 'Bấm Micro để dừng'}
            </span>
            <button
              type="button"
              data-testid="btn-cancel-mic-recording"
              onClick={() => {
                abortActiveMicSession();
                onEmotionChange('idle');
                onShowToast('Đã hủy thu âm.', 'default');
              }}
              className="px-2 py-0.5 rounded-md border font-semibold cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--red-border)', backgroundColor: 'var(--card)', color: 'var(--red-text)' }}
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-1.5">
        <button
          type="button"
          onClick={() => void handleVoiceMicInput()}
          className="inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-xl border transition-colors shrink-0 cursor-pointer"
          style={{
            borderColor: listeningMic ? 'var(--red-border)' : 'var(--zone-border)',
            backgroundColor: listeningMic ? 'var(--red-soft)' : 'var(--card)',
            color: listeningMic ? 'var(--red-text)' : accentColor || 'var(--accent-text)',
          }}
          title={
            listeningMic
              ? `Đang thu âm (${micRecordSec}s/${MAX_CHAT_MIC_RECORD_SEC}s) — bấm để dừng`
              : 'Nhập câu hỏi bằng Micro'
          }
          aria-label="Nhập câu hỏi bằng Micro"
        >
          {listeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <textarea
          ref={chatInputRef}
          rows={1}
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submitCurrentInput();
            }
          }}
          placeholder={`Hỏi Cô My về câu ${questionNumber}...`}
          className="flex-1 min-h-[40px] sm:min-h-[36px] max-h-[96px] py-2 sm:py-1.5 px-3 rounded-xl border text-base sm:text-xs leading-relaxed outline-none resize-none overflow-y-auto"
          style={{
            borderColor: 'var(--zone-border)',
            backgroundColor: 'var(--card)',
            color: 'var(--text)',
          }}
        />
        {thinking ? (
          <button
            type="button"
            onClick={onStopThinking}
            className="h-10 w-10 sm:h-9 sm:w-9 rounded-xl border shrink-0 inline-flex items-center justify-center cursor-pointer hover:opacity-85"
            style={{
              borderColor: 'var(--zone-border)',
              backgroundColor: 'var(--card)',
              color: 'var(--red-text)',
            }}
            title="Dừng trả lời"
            aria-label="Dừng trả lời"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!chatInput.trim()}
            className="h-10 w-10 sm:h-9 sm:w-9 rounded-xl text-white disabled:opacity-45 shrink-0 inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-label="Gửi tin nhắn"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        )}
      </form>
    </div>
  );
});
