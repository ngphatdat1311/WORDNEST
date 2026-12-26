'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { getPlanEntitlements } from '@/lib/plan-entitlements';
import { useWordNestStore } from '@/store/useWordNestStore';

interface PersonalGeminiKeyWizardProps {
  canUsePersonalKey?: boolean;
}

export function PersonalGeminiKeyWizard({
  canUsePersonalKey,
}: PersonalGeminiKeyWizardProps) {
  const savedKey = useWordNestStore((s) => s.cloudSync.geminiApiKey || '');
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);
  const showToast = useWordNestStore((s) => s.showToast);

  const effectiveCanUsePersonalKey =
    canUsePersonalKey ?? getPlanEntitlements(activePlanTier).canUsePersonalGeminiKey;

  const [draftKey, setDraftKey] = useState(savedKey);
  const [revealKey, setRevealKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    tone: 'green' | 'red';
    message: string;
    latencyMs?: number;
  } | null>(null);

  const handleTestAndSave = async () => {
    if (!effectiveCanUsePersonalKey) {
      setStatus({
        tone: 'red',
        message:
          'Gói Trải Nghiệm chưa hỗ trợ gắn khóa Gemini cá nhân. Nâng cấp gói Tự Học (149k/năm) hoặc Gia Sư Pro để hỏi Cô My không giới hạn nhé!',
      });
      return;
    }
    const clean = draftKey.trim();
    if (!clean) {
      setStatus({
        tone: 'red',
        message: 'Vui lòng dán mã khóa Gemini API (bắt đầu bằng "AIza...") trước khi kiểm tra.',
      });
      return;
    }

    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/ai/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        messageVi?: string;
        error?: string;
      };
      if (data.ok) {
        updateCloudSync({ geminiApiKey: clean });
        setStatus({
          tone: 'green',
          latencyMs: data.latencyMs,
          message:
            data.messageVi ||
            'Khóa Gemini hợp lệ và đang hoạt động! Đã lưu an toàn trên máy bạn.',
        });
        showToast('Đã gắn & xác nhận khóa Gemini cá nhân thành công!', 'success');
      } else {
        setStatus({
          tone: 'red',
          latencyMs: data.latencyMs,
          message:
            data.messageVi ||
            data.error ||
            'Khóa chưa hợp lệ. Hãy kiểm tra lại mã vừa sao chép từ Google AI Studio.',
        });
      }
    } catch {
      setStatus({
        tone: 'red',
        message: 'Không thể kết nối kiểm tra khóa lúc này. Kiểm tra lại Wi-Fi/4G và thử lại.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleRemoveKey = () => {
    setDraftKey('');
    setStatus(null);
    updateCloudSync({ geminiApiKey: '' });
    showToast('Đã gỡ khóa Gemini cá nhân. Hệ thống sẽ dùng lại hạn mức gói của bạn.', 'default');
  };

  return (
    <section
      data-testid="personal-gemini-key-wizard"
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">
              Gắn khóa Gemini cá nhân trong 60 giây (Tùy chọn)
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
              {effectiveCanUsePersonalKey
                ? 'Hỏi Cô My không giới hạn bằng khóa miễn phí của chính Google AI Studio — không trừ lượt gói.'
                : 'Dành cho học viên gói Tự Học (149k/năm) & Gia Sư Pro muốn hỏi Cô My không giới hạn khi hết lượt.'}
            </p>
          </div>
        </div>
        {savedKey && (
          <span
            data-testid="personal-key-active-badge"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold"
            style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
          >
            <CheckCircle2 className="w-3 h-3" />
            Đã gắn khóa cá nhân
          </span>
        )}
      </div>

      {/* 3-Step Visual 60-Second Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div
          className="rounded-xl border p-3 space-y-1.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              Bước 1 · 15 giây
            </span>
          </div>
          <p className="text-xs font-semibold">Mở Google AI Studio</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Đăng nhập bằng Gmail thường của bạn (miễn phí 100%, không cần thẻ ngân hàng).
          </p>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline pt-0.5"
            style={{ color: 'var(--accent-text)' }}
          >
            Mở trang lấy khóa
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div
          className="rounded-xl border p-3 space-y-1.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <span
            className="inline-block text-[10.5px] font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            Bước 2 · 20 giây
          </span>
          <p className="text-xs font-semibold">Bấm &ldquo;Create API Key&rdquo;</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Chọn dự án mặc định rồi bấm <strong>Copy</strong> đoạn mã bắt đầu bằng <code>AIza...</code> (hoặc <code>AQ....</code>).
          </p>
        </div>

        <div
          className="rounded-xl border p-3 space-y-1.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <span
            className="inline-block text-[10.5px] font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            Bước 3 · 10 giây
          </span>
          <p className="text-xs font-semibold">Dán &amp; Bấm kiểm tra</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Dán vào ô bên dưới rồi bấm <strong>Kiểm tra khóa ngay</strong> — đèn xanh sáng là dùng ngay!
          </p>
        </div>
      </div>

      {/* Input + Green/Red Test Button */}
      <div className="space-y-2.5">
        {!effectiveCanUsePersonalKey && (
          <div
            data-testid="personal-key-upgrade-notice"
            className="rounded-xl border px-3.5 py-2.5 text-xs leading-snug"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
          >
            Tính năng gắn khóa Gemini cá nhân mở khóa từ gói <strong>Tự Học (149k/năm)</strong> hoặc{' '}
            <strong>Gia Sư Pro</strong> trở lên.
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <input
              type={revealKey ? 'text' : 'password'}
              data-testid="personal-gemini-key-input"
              value={draftKey}
              disabled={!effectiveCanUsePersonalKey}
              onChange={(e) => {
                setDraftKey(e.target.value);
                setStatus(null);
              }}
              placeholder={
                effectiveCanUsePersonalKey
                  ? 'Dán mã khóa Gemini của bạn (AIza...)'
                  : 'Cần gói Tự Học hoặc Gia Sư Pro để gắn khóa cá nhân'
              }
              autoComplete="off"
              spellCheck={false}
              className="w-full h-10 pl-3.5 pr-10 rounded-xl border text-xs sm:text-sm font-mono outline-none disabled:opacity-55 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            />
            <button
              type="button"
              disabled={!effectiveCanUsePersonalKey}
              onClick={() => setRevealKey((v) => !v)}
              aria-label={revealKey ? 'Ẩn mã khóa' : 'Hiện mã khóa'}
              className="w-8 h-8 absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ color: 'var(--text3)' }}
            >
              {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            type="button"
            data-testid="verify-personal-key-btn"
            disabled={testing || !effectiveCanUsePersonalKey}
            onClick={() => void handleTestAndSave()}
            className="h-10 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {testing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Đang kiểm tra...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Kiểm tra khóa ngay
              </>
            )}
          </button>
          {savedKey && (
            <button
              type="button"
              data-testid="remove-personal-key-btn"
              onClick={handleRemoveKey}
              title="Gỡ khóa cá nhân"
              aria-label="Gỡ khóa cá nhân"
              className="h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-85 shrink-0"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--red)',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Live Green / Red Indicator */}
        {status && (
          <div
            role="status"
            data-testid="personal-key-status"
            data-tone={status.tone}
            className="rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
            style={{
              backgroundColor:
                status.tone === 'green' ? 'var(--green-soft)' : 'rgba(220, 38, 38, 0.08)',
              borderColor:
                status.tone === 'green' ? 'var(--green-border)' : 'rgba(220, 38, 38, 0.28)',
              color: status.tone === 'green' ? 'var(--green-text)' : 'var(--red)',
            }}
          >
            {status.tone === 'green' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{status.message}</span>
          </div>
        )}

        <p className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text3)' }}>
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
          Khóa cá nhân chỉ lưu cục bộ trên trình duyệt của bạn, WordNest tuyệt đối không chia sẻ cho bất kỳ ai khác.
        </p>
      </div>
    </section>
  );
}
