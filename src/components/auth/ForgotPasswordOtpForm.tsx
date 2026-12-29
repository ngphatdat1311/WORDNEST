'use client';

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Mail, Send, Sparkles } from 'lucide-react';

interface ForgotPasswordOtpFormProps {
  showPassword: boolean;
  onToggleShowPassword?: () => void;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  setError: (msg: string | null) => void;
  setSuccessMessage: (msg: string | null) => void;
  onResetComplete: (email: string, message: string) => void;
}

export function ForgotPasswordOtpForm({
  showPassword,
  onToggleShowPassword,
  submitting,
  setSubmitting,
  setError,
  setSuccessMessage,
  onResetComplete,
}: ForgotPasswordOtpFormProps) {
  const [localShowPassword, setLocalShowPassword] = useState(showPassword);
  const isPasswordVisible = onToggleShowPassword ? showPassword : localShowPassword;
  const togglePasswordVisibility = () => {
    if (onToggleShowPassword) onToggleShowPassword();
    else setLocalShowPassword((v) => !v);
  };
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotDevOtp, setForgotDevOtp] = useState<string | null>(null);
  const [forgotCooldown, setForgotCooldown] = useState(0);

  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setForgotCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotCooldown]);

  const handleRequestForgotOtp = async () => {
    setError(null);
    setSuccessMessage(null);
    const email = forgotEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Vui lòng nhập địa chỉ email đã đăng ký tài khoản.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devOtpPreview?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Chưa thể gửi mã đặt lại mật khẩu.');
        return;
      }
      setForgotOtpSent(true);
      setForgotCooldown(60);
      setForgotDevOtp(data.devOtpPreview || null);
      setSuccessMessage(
        data.message || 'Đã gửi mã đặt lại mật khẩu 6 số tới hộp thư của bạn.'
      );
    } catch {
      setError('Mạng đang chập chờn. Vui lòng thử lại sau giây lát.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotOtpSent) {
      await handleRequestForgotOtp();
      return;
    }
    setError(null);
    setSuccessMessage(null);
    if (!/^\d{6}$/.test(forgotOtpCode.trim())) {
      setError('Vui lòng nhập đúng mã xác thực 6 chữ số.');
      return;
    }
    if (forgotNewPassword.length < 6) {
      setError('Mật khẩu mới cần dài tối thiểu 6 ký tự.');
      return;
    }

    setSubmitting(true);
    try {
      const email = forgotEmail.trim().toLowerCase();
      const res = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          code: forgotOtpCode.trim(),
          newPassword: forgotNewPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(
          data.error || 'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã 6 số.'
        );
        return;
      }
      setForgotOtpCode('');
      setForgotNewPassword('');
      setForgotOtpSent(false);
      setForgotDevOtp(null);
      onResetComplete(
        email,
        data.message ||
          'Đã đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.'
      );
    } catch {
      setError('Không thể kết nối máy chủ đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleCompleteForgotReset} className="space-y-3.5" data-testid="forgot-form">
      <div className="space-y-1.5">
        <label
          htmlFor="wn-forgot-email"
          className="block text-xs font-semibold"
          style={{ color: 'var(--text2)' }}
        >
          Email đã đăng ký tài khoản
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Mail
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              id="wn-forgot-email"
              data-testid="forgot-email-input"
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => {
                setForgotEmail(e.target.value);
                if (forgotOtpSent) {
                  setForgotOtpSent(false);
                  setForgotDevOtp(null);
                }
              }}
              placeholder="email@gmail.com"
              className="w-full h-11 pl-10 pr-3 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>
          <button
            type="button"
            data-testid="forgot-send-otp-btn"
            disabled={submitting || forgotCooldown > 0}
            onClick={() => void handleRequestForgotOtp()}
            className="px-3.5 h-11 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <Send className="w-3.5 h-3.5" />
            {forgotCooldown > 0 ? `${forgotCooldown}s` : forgotOtpSent ? 'Gửi lại' : 'Gửi mã'}
          </button>
        </div>
      </div>

      {forgotDevOtp && (
        <div
          data-testid="forgot-dev-otp-preview"
          className="rounded-xl px-3.5 py-2.5 border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Mã đặt lại (nội bộ): <strong className="font-mono text-sm">{forgotDevOtp}</strong>
          </span>
          <button
            type="button"
            onClick={() => setForgotOtpCode(forgotDevOtp)}
            className="text-[11px] font-bold underline cursor-pointer shrink-0"
          >
            Điền nhanh
          </button>
        </div>
      )}

      {forgotOtpSent && (
        <>
          <div className="space-y-1.5">
            <label
              htmlFor="wn-forgot-otp"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text2)' }}
            >
              Mã xác thực 6 số
            </label>
            <input
              id="wn-forgot-otp"
              data-testid="forgot-otp-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={forgotOtpCode}
              onChange={(e) => setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full h-11 px-4 rounded-xl border text-center font-mono text-base font-bold tracking-[0.28em] outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="wn-forgot-new-password"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text2)' }}
            >
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <input
                id="wn-forgot-new-password"
                data-testid="forgot-new-password-input"
                type={isPasswordVisible ? 'text' : 'password'}
                required
                minLength={6}
                value={forgotNewPassword}
                onChange={(e) => setForgotNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới"
                className="w-full h-11 pl-3.5 pr-11 rounded-xl border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="button"
                data-testid="forgot-toggle-password-btn"
                onClick={togglePasswordVisibility}
                aria-label={isPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={isPasswordVisible}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)]"
                style={{ color: 'var(--text3)' }}
              >
                {isPasswordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </>
      )}

      <button
        type="submit"
        data-testid="forgot-submit-btn"
        disabled={submitting}
        className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer shadow-sm"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang xử lý...
          </>
        ) : forgotOtpSent ? (
          'Đặt lại mật khẩu & Đăng xuất máy cũ'
        ) : (
          'Gửi mã đặt lại mật khẩu 6 số'
        )}
      </button>
    </form>
  );
}
