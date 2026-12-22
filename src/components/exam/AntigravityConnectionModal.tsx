'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  TeacherSettings,
  TutorBackendMode,
  TutorConnectionStatus,
} from '@/types/exam';

interface AntigravityConnectionModalProps {
  open: boolean;
  settings: TeacherSettings;
  geminiApiKey?: string;
  status: TutorConnectionStatus | null;
  onStatusUpdate: (next: TutorConnectionStatus) => void;
  onChangeSettings: (patch: Partial<TeacherSettings>) => void;
  onClose: () => void;
}

export function AntigravityConnectionModal({
  open,
  settings,
  geminiApiKey,
  status,
  onStatusUpdate,
  onChangeSettings,
  onClose,
}: AntigravityConnectionModalProps) {
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [keyDraft, setKeyDraft] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const mountedRef = useRef(true);
  const checkAbortRef = useRef<AbortController | null>(null);
  const onStatusUpdateRef = useRef(onStatusUpdate);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onStatusUpdateRef.current = onStatusUpdate;
    onCloseRef.current = onClose;
  });

  const effectiveKeyDraft = keyDraft !== null ? keyDraft : geminiApiKey || '';

  useDialogA11y(open, dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      checkAbortRef.current?.abort();
    };
  }, []);

  const runCheck = useCallback(
    async (overrideKey?: string) => {
      checkAbortRef.current?.abort();
      const controller = new AbortController();
      checkAbortRef.current = controller;
      setChecking(true);
      try {
        const headers: Record<string, string> = {};
        const rawKey = overrideKey !== undefined ? overrideKey : geminiApiKey || '';
        const cleanKey = rawKey.replace(/[^\x21-\x7E]/g, '').trim();
        if (cleanKey) headers['x-gemini-key'] = cleanKey;

        const apiRes = await fetch(
          `/api/exam-tutor?endpoint=${encodeURIComponent(settings.localEndpoint)}`,
          {
            method: 'GET',
            headers,
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4500)]),
          }
        )
          .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
          .catch(() => null);

        if (!mountedRef.current || controller.signal.aborted) return null;
        if (apiRes) {
          onStatusUpdateRef.current(apiRes);
          return apiRes;
        }
        return null;
      } finally {
        if (mountedRef.current) setChecking(false);
      }
    },
    [geminiApiKey, settings.localEndpoint]
  );

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      void runCheck();
    }, 0);
    return () => clearTimeout(timer);
  }, [open, runCheck]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  const isGeminiReady = Boolean(status?.geminiConfigured || status?.activeProvider === 'gemini');

  const handleSaveAndTest = async () => {
    const clean = effectiveKeyDraft.replace(/[^\x21-\x7E]/g, '').trim();
    if (clean && (clean.length < 20 || (!clean.startsWith('AIza') && !clean.startsWith('AQ.')))) {
      setFeedback({
        tone: 'err',
        text: 'Mã API Key của Google Gemini phải bắt đầu bằng "AIza..." hoặc "AQ...." (từ 20 ký tự trở lên).',
      });
      return;
    }

    updateCloudSync({ geminiApiKey: clean });
    if (clean && settings.backendMode === 'offline') {
      onChangeSettings({ backendMode: 'auto' });
    }
    setFeedback(null);

    const res = await runCheck(clean);
    if (!mountedRef.current) return;

    if (!clean) {
      setFeedback({ tone: 'ok', text: 'Đã xóa API Key. App chuyển về chế độ Offline.' });
    } else if (res?.geminiConfigured) {
      setFeedback({
        tone: 'ok',
        text: 'Kết nối thành công! Thầy Tấn Tài đã sẵn sàng tự động chạy Flash ↔ Pro.',
      });
    } else {
      setFeedback({
        tone: 'ok',
        text: 'Đã lưu API Key. Bạn có thể chat trực tiếp với Thầy Tấn Tài ngay bây giờ.',
      });
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Kết nối Gemini AI"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between sticky top-0 z-10"
          style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif-display text-base font-bold leading-tight">
                Kết nối Gemini AI
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Tự động chọn ⚡ Flash (nhanh) hoặc 🧠 Pro (chuyên sâu)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Status Pill */}
          <div
            className="rounded-2xl px-4 py-3 border flex items-center justify-between gap-3"
            style={{
              backgroundColor: isGeminiReady ? 'var(--green-soft)' : 'var(--bg)',
              borderColor: isGeminiReady ? 'var(--green)' : 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
              {isGeminiReady ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
              ) : (
                <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--gold)' }} />
              )}
              <span className="truncate">
                {isGeminiReady
                  ? 'AI đã sẵn sàng (Tự động Flash ↔ Pro)'
                  : 'Chưa gắn Gemini API Key (đang Offline)'}
              </span>
            </div>

            <button
              type="button"
              disabled={checking}
              onClick={() => void runCheck()}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              {checking ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              Kiểm tra
            </button>
          </div>

          {/* Gemini API Key Input */}
          <div className="space-y-2">
            <label
              htmlFor="gemini-api-key-input"
              className="text-xs font-semibold flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              Gemini API Key
            </label>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="gemini-api-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={effectiveKeyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveAndTest();
                  }}
                  placeholder="Dán mã AIza... hoặc AQ.... vào đây"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full h-10 rounded-xl pl-3 pr-9 text-xs font-mono border outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Ẩn API Key' : 'Hiện API Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--text2)' }}
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <button
                type="button"
                disabled={checking}
                onClick={() => void handleSaveAndTest()}
                className="h-10 px-4 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50 shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Lưu &amp; Bật AI
              </button>
            </div>

            {feedback && (
              <p
                className="text-xs font-medium"
                style={{ color: feedback.tone === 'ok' ? 'var(--green-text)' : '#DC2626' }}
              >
                {feedback.text}
              </p>
            )}
          </div>

          {/* 3-Step Visual Setup Guide */}
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold">Hướng dẫn lấy API Key miễn phí (30 giây)</h3>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:opacity-90 shrink-0"
                style={{ backgroundColor: '#1E5648' }}
              >
                Mở Google AI Studio
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <ol className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li className="flex items-start gap-2.5">
                <span
                  className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  1
                </span>
                <span>
                  Bấm <strong>Mở Google AI Studio</strong> ở trên và đăng nhập bằng tài khoản Gmail
                  của bạn.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  2
                </span>
                <span>
                  Bấm nút <strong>Create API Key</strong> (Tạo khóa API) rồi sao chép khóa bắt đầu
                  bằng <code className="px-1 py-0.5 rounded bg-black/5 font-mono text-[11px]">AIza...</code> hoặc{' '}
                  <code className="px-1 py-0.5 rounded bg-black/5 font-mono text-[11px]">AQ....</code>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  3
                </span>
                <span>
                  Dán vào ô <strong>Gemini API Key</strong> phía trên → bấm{' '}
                  <strong>Lưu &amp; Bật AI</strong> là dùng ngay!
                </span>
              </li>
            </ol>

            <p className="text-[11px] pt-1 border-t" style={{ color: 'var(--text3)', borderColor: 'var(--border)' }}>
              Key được lưu an toàn ngay trên máy của bạn. Không cần chọn model thủ công — app tự
              dùng <strong>Flash</strong> cho câu nhanh và nâng lên <strong>Pro</strong> cho câu
              phân tích sâu.
            </p>
          </div>

          {/* Collapsible Advanced Options (hidden by default to keep UI clean) */}
          <div className="border-t pt-3" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--text3)' }}
            >
              <span>Tùy chọn nâng cao (Ollama / Local LLM / Offline)</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
              />
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                    Chế độ kết nối
                  </label>
                  <select
                    aria-label="Chế độ kết nối AI"
                    value={settings.backendMode}
                    onChange={(e) =>
                      onChangeSettings({ backendMode: e.target.value as TutorBackendMode })
                    }
                    className="w-full rounded-xl px-2.5 py-2 text-xs border outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <option value="auto">Tự động (Khuyên dùng)</option>
                    <option value="gemini">Chỉ dùng Gemini AI</option>
                    <option value="local_openai">Ollama / LM Studio Local</option>
                    <option value="offline">Chỉ dùng Offline (0ms)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                    Local Endpoint (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={settings.localEndpoint}
                    onChange={(e) => onChangeSettings({ localEndpoint: e.target.value })}
                    placeholder="http://127.0.0.1:11434/v1"
                    className="w-full rounded-xl px-2.5 py-2 text-xs font-mono border outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
