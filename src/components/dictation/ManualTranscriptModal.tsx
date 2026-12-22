'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';

export interface ManualTranscriptModalProps {
  initialText: string;
  hasExistingSegments: boolean;
  isAudioLesson: boolean;
  youtubeId?: string;
  geminiApiKey?: string;
  aiTranscribing: boolean;
  onClose: () => void;
  onSaveText: (rawText: string) => void;
  onAiTranscribe: (overrideKey?: string) => Promise<void>;
}

export const ManualTranscriptModal = React.memo(function ManualTranscriptModal({
  initialText,
  hasExistingSegments,
  isAudioLesson,
  youtubeId,
  geminiApiKey,
  aiTranscribing,
  onClose,
  onSaveText,
  onAiTranscribe,
}: ManualTranscriptModalProps) {
  const [manualText, setManualText] = useState(initialText);
  const [inlineGeminiKey, setInlineGeminiKey] = useState('');
  const modalRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(true, modalRef);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Dán phụ đề thủ công"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl p-5 border shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif-display font-semibold text-lg">
            {!hasExistingSegments
              ? 'Tạo phụ đề & Vietsub cho video này'
              : 'Dán phụ đề / SRT thủ công'}
          </h3>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isAudioLesson && youtubeId && (
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                  AI nghe trực tiếp âm thanh video &amp; tự tạo phụ đề Anh – Việt
                </p>
                <p style={{ color: 'var(--text2)' }}>
                  Hoạt động kể cả khi video YouTube <strong>không bật phụ đề (CC)</strong>. AI sẽ tự nghe âm thanh, chia câu đúng mốc thời gian và dịch Vietsub chuẩn ngữ cảnh.
                </p>
              </div>
            </div>

            {!geminiApiKey?.trim() ? (
              <div className="space-y-2">
                <input
                  type="password"
                  aria-label="Gemini API Key"
                  value={inlineGeminiKey}
                  onChange={(e) => setInlineGeminiKey(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter' && !aiTranscribing) {
                      e.preventDefault();
                      void onAiTranscribe(inlineGeminiKey);
                    }
                  }}
                  placeholder="Dán Gemini API Key miễn phí (AIza...) — chỉ cần nhập 1 lần"
                  className="w-full rounded-xl px-3 py-2 text-xs border outline-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Lấy Gemini Key miễn phí (10 giây) →
                  </a>
                  <button
                    type="button"
                    disabled={aiTranscribing}
                    onClick={() => void onAiTranscribe(inlineGeminiKey)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {aiTranscribing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        AI đang nghe video (~15–30s)...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        {inlineGeminiKey.trim()
                          ? 'Lưu key & Tạo phụ đề AI ngay'
                          : 'Thử tạo bằng AI máy chủ'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={aiTranscribing}
                onClick={() => void onAiTranscribe()}
                className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {aiTranscribing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    AI đang nghe trực tiếp âm thanh video (~15–30 giây)...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    AI nghe video &amp; tạo phụ đề Anh – Việt ngay
                  </>
                )}
              </button>
            )}
          </div>
        )}

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
          Hoặc dán trực tiếp nội dung file <strong>.SRT, .VTT, .LRC</strong> (giữ nguyên timestamp chuẩn xác) hoặc lời thoại tiếng Anh mỗi dòng 1 câu:
        </p>
        <textarea
          rows={7}
          aria-label="Nội dung phụ đề SRT hoặc lời thoại tiếng Anh"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder={'Hello everyone, welcome back to my channel.\nToday we are going to talk about building better habits.'}
          className="w-full rounded-xl p-3 text-sm border outline-none"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm border cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => onSaveText(manualText)}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Lưu & Luyện ngay
          </button>
        </div>
      </div>
    </div>
  );
});
