'use client';

import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, Mail, Sparkles } from 'lucide-react';
import { POLICY_VERSION } from '@/lib/app-config';
import { BILLING_SKUS } from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';

const TRACK_OPTIONS = [
  { value: 'toeic_450', label: 'TOEIC 450–550 (Mất gốc / Nền tảng)' },
  { value: 'toeic_600', label: 'TOEIC 600–700 (Đủ chuẩn ra trường)' },
  { value: 'toeic_750', label: 'TOEIC 750–850 (Khá–Giỏi xin việc)' },
  { value: 'toeic_850', label: 'TOEIC 850–990 (Chuyên sâu)' },
  { value: 'club_group', label: 'Lớp Học / CLB Tiếng Anh Đại Học' },
];

export function EarlyBirdWaitlistCard({ source = 'gioi_thieu' }: { source?: string }) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [targetTrack, setTargetTrack] = useState('toeic_600');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus({ type: 'error', message: 'Bạn nhập giúp WordNest địa chỉ email nhé.' });
      return;
    }
    if (!acceptedPolicy) {
      setStatus({
        type: 'error',
        message: 'Bạn vui lòng tích đồng ý với Chính sách bảo mật trước khi đăng ký nhận ưu đãi nhé.',
      });
      return;
    }
    setSubmitting(true);
    setStatus({ type: 'idle' });
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          fullName: fullName.trim(),
          targetTrack,
          source,
          acceptedPrivacyPolicy: true,
          privacyPolicyVersion: POLICY_VERSION,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatus({
          type: 'error',
          message: data.error || 'Chưa thể ghi nhận email lúc này. Bạn thử lại sau nhé.',
        });
      } else {
        setStatus({
          type: 'success',
          message:
            data.message ||
            'Đã ghi nhận email thành công! WordNest sẽ gửi mã ưu đãi Founders sớm nhất tới hộp thư của bạn.',
        });
        setEmail('');
        setFullName('');
        setAcceptedPolicy(false);
      }
    } catch {
      setStatus({ type: 'error', message: 'Mạng đang chập chờn, bạn thử bấm gửi lại nhé.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="rounded-3xl border p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center shadow-xs"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
      }}
      data-testid="waitlist-section"
    >
      <div className="lg:col-span-6 space-y-3">
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.12em]"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ưu đãi mở bán sớm · 300 suất Founders</span>
        </div>
        <h2 className="font-serif-display text-2xl sm:text-3xl font-bold leading-snug">
          Nhận mã giảm giá Founders &amp; Lộ trình TOEIC 30 ngày miễn phí
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
          Để lại email để nhận mã giảm giá Founders cho gói{' '}
          <strong>Tự Học ({formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm)</strong> hoặc{' '}
          <strong>Gia Sư Pro ({formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng)</strong> và nhận thông báo khi WordNest bổ sung thêm bộ đề mới. Cam kết không gửi thư rác.
        </p>
      </div>

      <div className="lg:col-span-6">
        {status.type === 'success' ? (
          <div
            className="rounded-2xl border p-5 space-y-2.5"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
            }}
            data-testid="waitlist-success"
          >
            <div className="flex items-center gap-2 font-semibold text-sm" style={{ color: 'var(--green-text)' }}>
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Đã giữ suất ưu đãi thành công!</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              {status.message}
            </p>
            <button
              type="button"
              onClick={() => setStatus({ type: 'idle' })}
              className="text-xs font-semibold underline cursor-pointer"
              style={{ color: 'var(--accent-text)' }}
            >
              Đăng ký thêm email khác
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>
                  Email của bạn *
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text3)' }}
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@gmail.com"
                    data-testid="waitlist-email-input"
                    className="w-full h-11 pl-9 pr-3 rounded-xl border text-sm outline-none focus:ring-2"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>
                  Tên gọi (tùy chọn)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Minh Anh"
                  data-testid="waitlist-name-input"
                  className="w-full h-11 px-3 rounded-xl border text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>
                Mục tiêu hiện tại
              </label>
              <select
                value={targetTrack}
                onChange={(e) => setTargetTrack(e.target.value)}
                data-testid="waitlist-track-select"
                className="w-full h-11 px-3 rounded-xl border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                {TRACK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <label
              htmlFor="wn-waitlist-privacy"
              className="flex items-start gap-2.5 text-[11.5px] leading-relaxed cursor-pointer select-none"
              style={{ color: 'var(--text2)' }}
            >
              <input
                id="wn-waitlist-privacy"
                type="checkbox"
                checked={acceptedPolicy}
                onChange={(e) => {
                  setAcceptedPolicy(e.target.checked);
                  if (status.type === 'error') setStatus({ type: 'idle' });
                }}
                data-testid="waitlist-privacy-checkbox"
                className="mt-0.5 w-4 h-4 rounded shrink-0 accent-[var(--accent)] cursor-pointer"
              />
              <span>
                Tôi đồng ý để WordNest gửi thông tin ưu đãi và xử lý email theo{' '}
                <a
                  href="/chinh-sach-bao-mat"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Chính sách bảo mật
                </a>
                .
              </span>
            </label>

            {status.type === 'error' && status.message && (
              <p className="text-xs font-medium" style={{ color: 'var(--red)' }}>
                {status.message}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !acceptedPolicy}
              data-testid="waitlist-submit-btn"
              className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang gửi...</span>
                </>
              ) : (
                <>
                  <span>Giữ suất ưu đãi Founders</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
