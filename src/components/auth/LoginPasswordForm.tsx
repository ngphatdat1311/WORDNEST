'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { Button, getButtonClassName, getButtonStyle } from '@/components/ui';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { trackProductEvent } from '@/lib/observability.client';
import { trackFunnelEvent } from '@/lib/observability-funnel';

export const REMEMBER_USER_KEY = 'wn_remembered_username_v1';

export const GOOGLE_AUTH_ERROR_VI: Record<string, string> = {
  google_not_configured:
    'Đăng nhập Google đang chờ gắn mã kết nối từ quản trị viên. Bạn có thể tạo tài khoản ngay bằng Email OTP phía dưới!',
  google_cancelled: 'Bạn đã hủy bước đăng nhập bằng Google.',
  google_state_mismatch:
    'Phiên xác thực Google đã hết hạn. Vui lòng bấm lại nút Đăng nhập bằng Google.',
  google_email_unverified: 'Tài khoản Google này chưa xác minh địa chỉ email.',
  admin_google_blocked:
    'Tài khoản quản trị viên không được phép đăng nhập bằng Google. Vui lòng dùng mật khẩu và mã 2FA.',
};

export interface TwoFactorChallenge {
  challengeToken: string;
  username: string;
  displayName: string;
  rememberMe: boolean;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface GoogleOAuthSectionProps {
  mode: 'login' | 'register';
  googleEnabled: boolean;
  onDisabledClick: () => void;
}

export function GoogleOAuthSection({
  mode,
  googleEnabled,
}: GoogleOAuthSectionProps) {
  if (!googleEnabled) return null;

  const label =
    mode === 'register' ? 'Đăng ký nhanh bằng Google (1 chạm)' : 'Tiếp tục bằng Google';

  return (
    <div className="mb-4">
      <a
        href="/api/auth/google/start"
        data-testid="google-oauth-btn"
        className={getButtonClassName({
          variant: 'secondary',
          size: 'lg',
          fullWidth: true,
          className: 'gap-2.5 text-xs sm:text-sm',
        })}
        style={getButtonStyle('secondary', { backgroundColor: 'var(--bg)' })}
      >
        <GoogleIcon />
        {label}
      </a>

      <p
        data-testid="google-oauth-legal-note"
        className="mt-2 text-[11px] leading-relaxed text-center"
        style={{ color: 'var(--text3)' }}
      >
        {mode === 'register'
          ? 'Khi tạo tài khoản mới bằng Google, bạn đồng ý với '
          : 'Khi tiếp tục bằng Google (hoặc tạo tài khoản mới), bạn đồng ý với '}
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
        </a>
        {mode === 'register'
          ? ' (xác nhận từ đủ 16 tuổi hoặc có sự đồng ý của cha mẹ/người giám hộ).'
          : '.'}
      </p>

      <div className="relative my-4 flex items-center justify-center">
        <div className="w-full border-t" style={{ borderColor: 'var(--border)' }} />
        <span
          className="px-3 text-[11px] font-medium shrink-0"
          style={{ backgroundColor: 'var(--card)', color: 'var(--text3)' }}
        >
          hoặc bằng email
        </span>
        <div className="w-full border-t" style={{ borderColor: 'var(--border)' }} />
      </div>
    </div>
  );
}

interface LoginPasswordFormProps {
  username: string;
  onUsernameChange: (value: string) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  setError: (msg: string | null) => void;
  setSuccessMessage: (msg: string | null) => void;
  onForgotPassword: () => void;
  onTwoFactorRequired: (challenge: TwoFactorChallenge) => void;
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

export function LoginPasswordForm({
  username,
  onUsernameChange,
  showPassword,
  onToggleShowPassword,
  submitting,
  setSubmitting,
  setError,
  setSuccessMessage,
  onForgotPassword,
  onTwoFactorRequired,
  onLoginSuccess,
}: LoginPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập (hoặc email) và mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password, rememberMe }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        requiresTwoFactor?: boolean;
        challengeToken?: string;
        username?: string;
        displayName?: string;
        rememberMe?: boolean;
        user?: PublicAuthUser;
        storageMode?: StorageBackendMode;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
        return;
      }
      if (data.requiresTwoFactor && data.challengeToken) {
        onTwoFactorRequired({
          challengeToken: data.challengeToken,
          username: data.username || trimmedUser,
          displayName: data.displayName || trimmedUser,
          rememberMe: data.rememberMe !== false,
        });
        return;
      }
      if (!data.user) {
        setError(data.error || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
        return;
      }
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_USER_KEY, data.user.email || data.user.username);
        } else {
          window.localStorage.removeItem(REMEMBER_USER_KEY);
        }
      } catch {
        // ignore storage errors
      }
      trackProductEvent('auth_login_completed', {
        method: 'password',
        role: data.user.role,
      });
      trackFunnelEvent('funnel_login', {
        method: 'password',
        role: data.user.role,
      });
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ đăng nhập. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" data-testid="login-form">
      <div className="space-y-1.5">
        <label
          htmlFor="wn-login-username"
          className="block text-xs font-semibold"
          style={{ color: 'var(--text2)' }}
        >
          Email hoặc tên đăng nhập
        </label>
        <div className="relative">
          <User
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            id="wn-login-username"
            data-testid="login-username-input"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={username}
            onChange={(e) => onUsernameChange(e.target.value)}
            placeholder="Email hoặc tên đăng nhập"
            className="w-full h-11 pl-10 pr-3.5 rounded-xl border text-sm outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="wn-login-password"
          className="block text-xs font-semibold"
          style={{ color: 'var(--text2)' }}
        >
          Mật khẩu
        </label>
        <div className="relative">
          <Lock
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            id="wn-login-password"
            data-testid="login-password-input"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="w-full h-11 pl-10 pr-12 rounded-xl border text-sm outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
          <button
            type="button"
            onClick={onToggleShowPassword}
            className="w-10 h-10 min-w-[40px] min-h-[40px] absolute right-0.5 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text3)' }}
            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between pt-0.5 gap-2">
        <label
          htmlFor="wn-login-remember"
          className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none"
          style={{ color: 'var(--text2)' }}
        >
          <input
            id="wn-login-remember"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
          />
          <span>Ghi nhớ (90 ngày)</span>
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onForgotPassword}
          className="px-2 text-xs font-semibold hover:underline"
          style={{ color: 'var(--accent-text)' }}
        >
          Quên mật khẩu?
        </Button>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={submitting}
        data-testid="login-submit-btn"
        className="mt-1 shadow-sm"
      >
        {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
      </Button>
    </form>
  );
}
