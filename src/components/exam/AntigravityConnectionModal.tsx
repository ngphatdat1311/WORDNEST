'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  Terminal,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useDialogA11y } from '@/lib/use-focus-trap';
import type {
  TeacherSettings,
  TutorBackendMode,
  TutorConnectionStatus,
  TutorSpeedProfile,
} from '@/types/exam';

interface DesktopTutorBridgeApi {
  detect: () => Promise<{
    antigravityCliInstalled: boolean;
    antigravitySdkInstalled: boolean;
    antigravityBridgeReachable: boolean;
    localOpenAiReachable: boolean;
    latencyMs: number | null;
  } | null>;
  startBridge: () => Promise<{ ok: boolean; error?: string; latencyMs?: number }>;
  stopBridge: () => Promise<{ ok: boolean }>;
}

function getDesktopTutorApi(): DesktopTutorBridgeApi | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    wordnestDesktop?: { tutor?: DesktopTutorBridgeApi };
  };
  return w.wordnestDesktop?.tutor || null;
}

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
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [checking, setChecking] = useState(false);
  const [startingBridge, setStartingBridge] = useState(false);
  const [bridgeMsg, setBridgeMsg] = useState('');
  const [copiedCmd, setCopiedCmd] = useState('');
  const mountedRef = useRef(true);
  const checkAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onStatusUpdateRef = useRef(onStatusUpdate);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onStatusUpdateRef.current = onStatusUpdate;
    onCloseRef.current = onClose;
  });

  useDialogA11y(open, dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      checkAbortRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const runCheck = useCallback(async () => {
    checkAbortRef.current?.abort();
    const controller = new AbortController();
    checkAbortRef.current = controller;
    setChecking(true);
    setBridgeMsg('');
    try {
      const headers: Record<string, string> = {};
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const qs = new URLSearchParams({
        action: 'status',
        localEndpoint: settings.localEndpoint || '',
      });

      const [apiRes, desktopDetect] = await Promise.all([
        fetch(`/api/exam-tutor?${qs.toString()}`, {
          headers,
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        })
          .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
          .catch(() => null),
        getDesktopTutorApi()?.detect().catch(() => null) ?? Promise.resolve(null),
      ]);

      if (!mountedRef.current || controller.signal.aborted) return;
      if (apiRes) {
        onStatusUpdateRef.current({
          ...apiRes,
          antigravityCliInstalled:
            desktopDetect?.antigravityCliInstalled ?? apiRes.antigravityCliInstalled,
          antigravitySdkInstalled:
            desktopDetect?.antigravitySdkInstalled ?? apiRes.antigravitySdkInstalled,
          antigravityBridgeReachable:
            apiRes.antigravityBridgeReachable || Boolean(desktopDetect?.antigravityBridgeReachable),
          localOpenAiReachable:
            apiRes.localOpenAiReachable || Boolean(desktopDetect?.localOpenAiReachable),
        });
      }
    } finally {
      if (mountedRef.current && checkAbortRef.current === controller) {
        checkAbortRef.current = null;
        setChecking(false);
      }
    }
  }, [geminiApiKey, settings.localEndpoint]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void runCheck();
    }, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, runCheck]);

  if (!open) return null;

  const desktopApi = getDesktopTutorApi();

  const handleCopy = (cmd: string) => {
    void navigator.clipboard
      ?.writeText(cmd)
      .then(() => {
        if (!mountedRef.current) return;
        setCopiedCmd(cmd);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setCopiedCmd('');
        }, 1800);
      })
      .catch(() => {});
  };

  const handleStartBridge = async () => {
    if (!desktopApi) return;
    setStartingBridge(true);
    setBridgeMsg('');
    try {
      const res = await desktopApi.startBridge();
      if (!mountedRef.current) return;
      if (res.ok) {
        setBridgeMsg('Đã khởi động cầu nối Antigravity Local thành công!');
        await runCheck();
      } else {
        setBridgeMsg(res.error || 'Chưa khởi động được cầu nối Antigravity.');
      }
    } catch {
      if (mountedRef.current) setBridgeMsg('Lỗi khi khởi động cầu nối Antigravity.');
    } finally {
      if (mountedRef.current) setStartingBridge(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Kết nối Antigravity Local & Cấu hình AI Giáo viên"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-6 py-4 border-b flex items-center justify-between sticky top-0 z-10"
          style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
            <div>
              <h2 className="font-serif-display text-lg font-semibold">
                Kết nối Antigravity Local &amp; Bộ não Giáo viên AI
              </h2>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Kiểm tra trạng thái Antigravity trên máy và chọn hồ sơ tốc độ tối ưu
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

        <div className="p-6 space-y-5">
          {/* Live Status Banner */}
          <div
            className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: status?.antigravityBridgeReachable
                ? 'var(--green-soft)'
                : 'var(--bg)',
              borderColor: status?.antigravityBridgeReachable
                ? 'var(--green)'
                : 'var(--border)',
            }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {status?.antigravityBridgeReachable ? (
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--green-text)' }} />
                ) : (
                  <WifiOff className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                )}
                <span>
                  {status?.antigravityBridgeReachable
                    ? `Antigravity Local đã kết nối (${status.latencyMs ?? 1}ms)`
                    : status?.localOpenAiReachable
                      ? `Local LLM (Ollama/LM Studio) đã sẵn sàng (${status.latencyMs ?? 1}ms)`
                      : status?.geminiConfigured
                        ? 'Antigravity Local chưa bật · Đang sẵn sàng dùng Gemini Fast'
                        : 'Antigravity Local chưa bật · Đang chạy Offline Smart Coach (0ms)'}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                {status?.detailMessage || 'Bấm "Kiểm tra kết nối" để quét môi trường trên máy.'}
              </p>
            </div>

            <button
              type="button"
              disabled={checking}
              onClick={() => void runCheck()}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
            >
              {checking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Kiểm tra kết nối
            </button>
          </div>

          {/* 3-Step Antigravity Local Checklist & Guide */}
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Hướng dẫn kết nối Antigravity Local (2 bước)
              </h3>
              {desktopApi && !status?.antigravityBridgeReachable && (
                <button
                  type="button"
                  disabled={startingBridge}
                  onClick={() => void handleStartBridge()}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {startingBridge ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  Tự khởi động Bridge
                </button>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <div className="font-semibold">
                    Bước 1: Cài Antigravity Python SDK trên máy{' '}
                    {status?.antigravitySdkInstalled && (
                      <span className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                        (Đã cài ✓)
                      </span>
                    )}
                  </div>
                  <code className="text-[11px] font-mono block mt-0.5 truncate" style={{ color: 'var(--text2)' }}>
                    pip install google-antigravity
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('pip install google-antigravity')}
                  className="px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Copy className="w-3 h-3" />
                  {copiedCmd === 'pip install google-antigravity' ? 'Đã chép' : 'Chép'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <div className="font-semibold">
                    Bước 2: Mở cầu nối cục bộ (chỉ chạy read-only an toàn trên 127.0.0.1)
                  </div>
                  <code className="text-[11px] font-mono block mt-0.5 truncate" style={{ color: 'var(--text2)' }}>
                    python3 scripts/antigravity-tutor-bridge.py --port 41938
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('python3 scripts/antigravity-tutor-bridge.py --port 41938')}
                  className="px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Copy className="w-3 h-3" />
                  {copiedCmd.includes('antigravity-tutor-bridge') ? 'Đã chép' : 'Chép'}
                </button>
              </div>
            </div>

            {bridgeMsg && (
              <p className="text-xs font-medium" style={{ color: 'var(--accent-text)' }}>
                {bridgeMsg}
              </p>
            )}
          </div>

          {/* Speed vs Deep Profile */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text3)' }}>
              <Gauge className="w-3.5 h-3.5" />
              Hồ sơ tốc độ &amp; độ sâu phân tích
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'fast',
                    title: '⚡ Tốc độ mượt trong lúc làm bài',
                    desc: 'Nhắc chủ động 0ms + ưu tiên model nhẹ (~1s), giảng súc tích 1–2 câu không làm gián đoạn sinh viên.',
                  },
                  {
                    id: 'deep',
                    title: '🧠 Phân tích chuyên sâu',
                    desc: 'Ưu tiên Antigravity Local / Reasoning phân tích sâu bẫy ngữ pháp, paraphrase & mở thẻ công thức.',
                  },
                ] as Array<{ id: TutorSpeedProfile; title: string; desc: string }>
              ).map((p) => {
                const active = settings.speedProfile === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeSettings({ speedProfile: p.id })}
                    className="p-3.5 rounded-2xl border text-left cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="text-xs font-semibold">{p.title}</div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {p.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Backend Priority & Local Endpoint */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                <Zap className="w-3.5 h-3.5 inline mr-1" style={{ color: 'var(--accent-text)' }} />
                Chế độ chọn bộ não AI
              </label>
              <select
                aria-label="Chế độ chọn bộ não AI"
                value={settings.backendMode}
                onChange={(e) =>
                  onChangeSettings({ backendMode: e.target.value as TutorBackendMode })
                }
                className="w-full rounded-xl px-3 py-2 text-xs border outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <option value="auto">Tự động (Antigravity Local → Gemini → Offline)</option>
                <option value="antigravity_local">Ưu tiên Antigravity Local (127.0.0.1:41938)</option>
                <option value="local_openai">Ollama / LM Studio Local (/v1)</option>
                <option value="gemini">Gemini Flash (nhanh trên Web/Desktop)</option>
                <option value="offline">Chỉ dùng Offline Smart Coach (0ms)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Địa chỉ Local Bridge (chỉ chấp nhận 127.0.0.1 / localhost)
              </label>
              <input
                type="text"
                value={settings.localEndpoint}
                onChange={(e) => onChangeSettings({ localEndpoint: e.target.value })}
                placeholder="http://127.0.0.1:41938"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
            </div>
          </div>
        </div>

        <div
          className="px-6 py-3.5 border-t flex justify-end"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
