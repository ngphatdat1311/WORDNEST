'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ByokVisualSteps } from '@/components/ByokVisualSteps';
import { getPlanEntitlements } from '@/lib/plan-entitlements';
import { useWordNestStore } from '@/store/useWordNestStore';

/**
 * Extracts a clean Google AI Studio API key (`AIza...` or `AQ....`) even if the user
 * accidentally copied surrounding labels, quotes, or whitespace (UX-401).
 */
export function extractGeminiApiKey(raw: string): string {
  const trimmed = String(raw || '').trim();
  const match = trimmed.match(/\b(AIza[0-9A-Za-z_-]{20,60}|AQ\.[0-9A-Za-z._-]{20,120})\b/);
  if (match?.[1]) return match[1];
  return trimmed.replace(/^["'`\s]+|["'`\s]+$/g, '');
}

interface PersonalGeminiKeyWizardProps {
  canUsePersonalKey?: boolean;
  defaultCollapsed?: boolean;
}

export function PersonalGeminiKeyWizard({
  canUsePersonalKey,
  defaultCollapsed = false,
}: PersonalGeminiKeyWizardProps) {
  const savedKey = useWordNestStore((s) => s.cloudSync.geminiApiKey || '');
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);
  const showToast = useWordNestStore((s) => s.showToast);

  const effectiveCanUsePersonalKey =
    canUsePersonalKey ?? getPlanEntitlements(activePlanTier).canUsePersonalGeminiKey;

  const [expanded, setExpanded] = useState(!defaultCollapsed);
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
    const clean = extractGeminiApiKey(draftKey);
    if (clean !== draftKey) setDraftKey(clean);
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
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <KeyRound className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold">
                Khóa Gemini cá nhân (Tùy chọn)
              </h3>
              {savedKey && (
                <span
                  data-testid="personal-key-active-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold"
                  style={{
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--green-border)',
                    color: 'var(--green-text)',
                  }}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  Đã gắn khóa
                </span>
              )}
            </div>
            <p className="text-[11.5px] leading-snug" style={{ color: 'var(--text3)' }}>
              {effectiveCanUsePersonalKey
                ? 'Hỏi Cô My không giới hạn bằng khóa miễn phí Google AI Studio (không bắt buộc).'
                : 'Dành cho gói Tự Học (149k/năm) & Gia Sư Pro muốn hỏi Cô My không giới hạn.'}
            </p>
          </div>
        </div>
        {defaultCollapsed && (
          <button
            type="button"
            data-testid="personal-key-toggle-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <span>{expanded ? 'Thu gọn' : 'Thiết lập (60s)'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {expanded && (
        <>
          {/* 3-Step Visual 60-Second Guide with Red Arrows & Set-up-billing warning (UX-401) */}
          <ByokVisualSteps compact />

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
                    setDraftKey(extractGeminiApiKey(e.target.value));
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
                  className="min-w-[40px] min-h-[40px] sm:min-w-[32px] sm:min-h-[32px] absolute right-0.5 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed"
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
                className="h-10 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed shrink-0 hover:opacity-92 transition-opacity"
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
                  className="h-10 min-w-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-85 shrink-0"
                  style={{
                    backgroundColor: 'var(--red-soft)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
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
                    status.tone === 'green' ? 'var(--green-soft)' : 'var(--red-soft)',
                  borderColor:
                    status.tone === 'green' ? 'var(--green-border)' : 'var(--red-border)',
                  color: status.tone === 'green' ? 'var(--green-text)' : 'var(--red-text)',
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
        </>
      )}
    </section>
  );
}
