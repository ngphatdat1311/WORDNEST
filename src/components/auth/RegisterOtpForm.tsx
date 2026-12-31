'use client';

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Mail, Send, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui';
import { POLICY_VERSION } from '@/lib/app-config';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { trackProductEvent } from '@/lib/observability.client';
import { trackFunnelEvent } from '@/lib/observability-funnel';
import { REMEMBER_USER_KEY } from './LoginPasswordForm';

interface RegisterOtpFormProps {
  showPassword: boolean;
  onToggleShowPassword?: () => void;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  setError: (msg: string | null) => void;
  setSuccessMessage: (msg: string | null) => void;
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

const OTP_DRAFT_STORAGE_KEY = 'wn_register_otp_draft_v1';

interface RegisterOtpDraft {
  email?: string;
  displayName?: string;
  otpSent?: boolean;
}

function readRegisterOtpDraft(): RegisterOtpDraft {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(OTP_DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as RegisterOtpDraft;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function RegisterOtpForm({
  showPassword,
  onToggleShowPassword,
  submitting,
  setSubmitting,
  setError,
  setSuccessMessage,
  onLoginSuccess,
}: RegisterOtpFormProps) {
  const initialDraft = readRegisterOtpDraft();
  const [localShowPassword, setLocalShowPassword] = useState(showPassword);
  const isPasswordVisible = onToggleShowPassword ? showPassword : localShowPassword;
  const togglePasswordVisibility = () => {
    if (onToggleShowPassword) onToggleShowPassword();
    else setLocalShowPassword((v) => !v);
  };
  const [regEmail, setRegEmail] = useState(initialDraft.email || '');
  const [regDisplayName, setRegDisplayName] = useState(initialDraft.displayName || '');
  const [regPassword, setRegPassword] = useState('');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(Boolean(initialDraft.otpSent && initialDraft.email));
  const [regDevOtp, setRegDevOtp] = useState<string | null>(null);
  const [regCooldown, setRegCooldown] = useState(0);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  // Persist email/displayName/otpSent to sessionStorage so switching to Gmail app on Mobile never wipes the form (UX-204)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        OTP_DRAFT_STORAGE_KEY,
        JSON.stringify({
          email: regEmail,
          displayName: regDisplayName,
          otpSent: regOtpSent,
        })
      );
    } catch {
      // ignore storage restrictions
    }
  }, [regEmail, regDisplayName, regOtpSent]);

  useEffect(() => {
    if (regCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setRegCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [regCooldown]);

  const handleRequestRegisterOtp = async () => {
    setError(null);
    setSuccessMessage(null);
    const email = regEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ (ví dụ: tenban@gmail.com).');
      return;
    }
    if (!acceptedPolicy) {
      setError('Vui lòng tích đồng ý Điều khoản sử dụng và Chính sách bảo mật trước khi đăng ký.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, displayName: regDisplayName.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devOtpPreview?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Không thể gửi mã xác thực tới email này.');
        return;
      }
      setRegOtpSent(true);
      setRegCooldown(60);
      setRegDevOtp(data.devOtpPreview || null);
      setSuccessMessage(data.message || 'Đã gửi mã xác thực 6 số tới email của bạn.');
    } catch {
      setError('Mạng đang chập chờn. Vui lòng thử gửi lại mã.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtpSent) {
      await handleRequestRegisterOtp();
      return;
    }
    setError(null);
    setSuccessMessage(null);
    if (regDisplayName.trim().length < 2) {
      setError('Vui lòng nhập tên hiển thị (tối thiểu 2 ký tự).');
      return;
    }
    if (regPassword.length < 6) {
      setError('Mật khẩu cần dài tối thiểu 6 ký tự.');
      return;
    }
    if (!/^\d{6}$/.test(regOtpCode.trim())) {
      setError('Vui lòng nhập đúng mã xác thực 6 chữ số trong email.');
      return;
    }
    if (!acceptedPolicy) {
      setError('Vui lòng tích đồng ý Điều khoản sử dụng và Chính sách bảo mật trước khi đăng ký.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail.trim().toLowerCase(),
          code: regOtpCode.trim(),
          displayName: regDisplayName.trim(),
          password: regPassword,
          acceptedPrivacyPolicy: true,
          privacyPolicyVersion: POLICY_VERSION,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: PublicAuthUser;
        storageMode?: StorageBackendMode;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.user) {
        setError(data.error || 'Chưa thể tạo tài khoản. Vui lòng kiểm tra lại mã OTP.');
        return;
      }
      try {
        window.localStorage.setItem(REMEMBER_USER_KEY, data.user.email || data.user.username);
        window.sessionStorage.removeItem(OTP_DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      trackProductEvent('auth_signup_completed', {
        method: 'email_otp',
      });
      trackFunnelEvent('funnel_signup', {
        method: 'email_otp',
      });
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ để hoàn tất đăng ký.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleCompleteRegister} className="space-y-3.5" data-testid="register-form">
      <div className="space-y-1.5">
        <label
          htmlFor="wn-reg-email"
          className="block text-xs font-semibold"
          style={{ color: 'var(--text2)' }}
        >
          Email của bạn
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Mail
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              id="wn-reg-email"
              data-testid="register-email-input"
              type="email"
              required
              value={regEmail}
              onChange={(e) => {
                setRegEmail(e.target.value);
                if (regOtpSent) {
                  setRegOtpSent(false);
                  setRegDevOtp(null);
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
          <Button
            type="button"
            variant="soft"
            size="lg"
            data-testid="register-send-otp-btn"
            disabled={submitting || regCooldown > 0}
            onClick={() => void handleRequestRegisterOtp()}
            leftIcon={<Send className="w-3.5 h-3.5" />}
            className="shrink-0 px-3.5 text-xs"
          >
            {regCooldown > 0 ? `${regCooldown}s` : regOtpSent ? 'Gửi lại' : 'Gửi mã'}
          </Button>
        </div>
      </div>

      {regDevOtp && (
        <div
          data-testid="register-dev-otp-preview"
          className="rounded-xl px-3.5 py-2.5 border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Chế độ thử nghiệm nội bộ — Mã OTP:{' '}
            <strong className="font-mono text-sm">{regDevOtp}</strong>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setRegOtpCode(regDevOtp)}
            className="shrink-0 px-2 text-[11px] font-bold underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Điền nhanh
          </Button>
        </div>
      )}

      {regOtpSent && (
        <>
          <div className="space-y-1.5">
            <label
              htmlFor="wn-reg-otp"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text2)' }}
            >
              Mã xác thực 6 số (trong hộp thư)
            </label>
            <input
              id="wn-reg-otp"
              data-testid="register-otp-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={regOtpCode}
              onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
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
              htmlFor="wn-reg-name"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text2)' }}
            >
              Tên hiển thị của bạn
            </label>
            <input
              id="wn-reg-name"
              data-testid="register-name-input"
              type="text"
              required
              maxLength={60}
              value={regDisplayName}
              onChange={(e) => setRegDisplayName(e.target.value)}
              placeholder="VD: Minh Anh"
              className="w-full h-11 px-3.5 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="wn-reg-password"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text2)' }}
            >
              Tạo mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <input
                id="wn-reg-password"
                data-testid="register-password-input"
                type={isPasswordVisible ? 'text' : 'password'}
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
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
                data-testid="register-toggle-password-btn"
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

      <label
        htmlFor="wn-reg-privacy"
        className="flex items-start gap-2.5 text-[11.5px] leading-relaxed cursor-pointer select-none"
        style={{ color: 'var(--text2)' }}
      >
        <input
          id="wn-reg-privacy"
          type="checkbox"
          checked={acceptedPolicy}
          onChange={(e) => {
            setAcceptedPolicy(e.target.checked);
            if (e.target.checked) setError(null);
          }}
          data-testid="register-privacy-checkbox"
          className="mt-0.5 w-4 h-4 rounded shrink-0 accent-[var(--accent)] cursor-pointer"
        />
        <span>
          Tôi đã đọc và đồng ý với{' '}
          <a
            href="/dieu-khoan"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Điều khoản sử dụng
          </a>{' '}
          và{' '}
          <a
            href="/chinh-sach-bao-mat"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Chính sách bảo mật
          </a>{' '}
          của WordNest (xác nhận từ đủ 16 tuổi hoặc có sự đồng ý của cha mẹ/người giám hộ).
        </span>
      </label>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={submitting}
        disabled={submitting || !acceptedPolicy}
        data-testid="register-submit-btn"
        className="shadow-sm"
      >
        {submitting
          ? 'Đang xử lý...'
          : regOtpSent
          ? 'Xác nhận & Tạo tài khoản miễn phí'
          : 'Nhận mã xác thực 6 số qua Email'}
      </Button>
    </form>
  );
}
