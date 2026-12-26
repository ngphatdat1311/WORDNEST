'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { COPYRIGHT_YEAR, SUPPORT_EMAIL } from '@/lib/app-config';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';

interface LegacyDataSummary {
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
}

interface LoginGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  legacyDataSummary?: LegacyDataSummary | null;
  noticeBanner?: string | null;
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

const REMEMBER_USER_KEY = 'wn_remembered_username_v1';

const GOOGLE_AUTH_ERROR_VI: Record<string, string> = {
  google_not_configured:
    'Đăng nhập Google đang chờ gắn mã kết nối từ quản trị viên. Bạn có thể tạo tài khoản ngay bằng Email OTP phía dưới!',
  google_cancelled: 'Bạn đã hủy bước đăng nhập bằng Google.',
  google_state_mismatch: 'Phiên xác thực Google đã hết hạn. Vui lòng bấm lại nút Đăng nhập bằng Google.',
  google_email_unverified: 'Tài khoản Google này chưa xác minh địa chỉ email.',
};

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

function readInitialAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const code = new URLSearchParams(window.location.search).get('auth_error');
    if (!code) return null;
    return (
      GOOGLE_AUTH_ERROR_VI[code] ||
      'Đăng nhập Google chưa hoàn tất. Vui lòng thử lại hoặc dùng Email OTP.'
    );
  } catch {
    return null;
  }
}

export function LoginGate({
  theme,
  onToggleTheme,
  legacyDataSummary,
  noticeBanner,
  onLoginSuccess,
}: LoginGateProps) {
  const gradId = `wnLoginLogo-${useId().replace(/:/g, '')}`;
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [googleEnabled, setGoogleEnabled] = useState<boolean>(false);

  // Login tab state
  const [username, setUsername] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(REMEMBER_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Self-signup OTP state
  const [regEmail, setRegEmail] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regDevOtp, setRegDevOtp] = useState<string | null>(null);
  const [regCooldown, setRegCooldown] = useState(0);

  // Forgot password OTP state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotDevOtp, setForgotDevOtp] = useState<string | null>(null);
  const [forgotCooldown, setForgotCooldown] = useState(0);

  // Shared status
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(() => noticeBanner || readInitialAuthError());
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Admin-only 2FA Authenticator challenge step
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<{
    challengeToken: string;
    username: string;
    displayName: string;
    rememberMe: boolean;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);
  const totpInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/auth/providers', { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as { googleEnabled?: boolean }) : null))
      .then((data) => {
        if (active && data) {
          setGoogleEnabled(Boolean(data.googleEnabled));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (regCooldown <= 0 && forgotCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setRegCooldown((c) => (c > 0 ? c - 1 : 0));
      setForgotCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [regCooldown, forgotCooldown]);

  const switchTab = (next: AuthTab) => {
    setAuthTab(next);
    setError(null);
    setSuccessMessage(null);
  };

  const handleGoogleClick = () => {
    setError(null);
    setSuccessMessage(null);
    if (!googleEnabled) {
      setError(GOOGLE_AUTH_ERROR_VI.google_not_configured);
    }
  };

  // ─── LOGIN SUBMIT ──────────────────────────────────────────────────────────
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
        setTwoFactorChallenge({
          challengeToken: data.challengeToken,
          username: data.username || trimmedUser,
          displayName: data.displayName || trimmedUser,
          rememberMe: data.rememberMe !== false,
        });
        setTotpCode('');
        setUseRecoveryMode(false);
        setTimeout(() => totpInputRef.current?.focus(), 60);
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
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ đăng nhập. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── ADMIN 2FA SUBMIT ──────────────────────────────────────────────────────
  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge) return;
    setError(null);
    const cleaned = totpCode.trim();
    if (!cleaned) {
      setError(
        useRecoveryMode
          ? 'Vui lòng nhập mã dự phòng (dạng XXXX-XXXX).'
          : 'Vui lòng nhập mã 6 số từ ứng dụng Authenticator.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: twoFactorChallenge.challengeToken,
          code: cleaned,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: PublicAuthUser;
        storageMode?: StorageBackendMode;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || 'Mã xác thực không chính xác. Vui lòng thử lại.');
        return;
      }
      try {
        if (twoFactorChallenge.rememberMe) {
          window.localStorage.setItem(REMEMBER_USER_KEY, data.user.username);
        } else {
          window.localStorage.removeItem(REMEMBER_USER_KEY);
        }
      } catch {
        // ignore storage errors
      }
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ xác thực 2FA. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── REGISTER OTP FLOW ─────────────────────────────────────────────────────
  const handleRequestRegisterOtp = async () => {
    setError(null);
    setSuccessMessage(null);
    const email = regEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ (ví dụ: tenban@gmail.com).');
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
      } catch {
        // ignore
      }
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ để hoàn tất đăng ký.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── FORGOT PASSWORD OTP FLOW ──────────────────────────────────────────────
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
      setSuccessMessage(data.message || 'Đã gửi mã đặt lại mật khẩu 6 số tới hộp thư của bạn.');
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
      const res = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim().toLowerCase(),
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
        setError(data.error || 'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã 6 số.');
        return;
      }
      setUsername(forgotEmail.trim().toLowerCase());
      setPassword('');
      setForgotOtpCode('');
      setForgotNewPassword('');
      setForgotOtpSent(false);
      setForgotDevOtp(null);
      setAuthTab('login');
      setSuccessMessage(
        data.message || 'Đã đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.'
      );
    } catch {
      setError('Không thể kết nối máy chủ đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="login-gate"
      className="min-h-dvh flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-8 relative"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top Bar */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-3">
        <Link href="/gioi-thieu" className="inline-flex items-center gap-2.5">
          <svg
            width={32}
            height={32}
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            className="rounded-[9px] shrink-0"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#9C7F57" />
                <stop offset="1" stopColor="#6E5538" />
              </linearGradient>
            </defs>
            <rect width="100" height="100" rx="24" fill={`url(#${gradId})`} />
            <path
              d="M22 36 C22 31 33 29 50 33 C67 29 78 31 78 36 L78 67 C78 62 67 60 50 64 C33 60 22 62 22 67 Z"
              fill="#FDFAF5"
            />
            <path d="M50 33 L50 64" stroke="#D8D0C0" strokeWidth="1.6" />
            <path
              d="M30 41 L42 38.5 M30 48 L42 46 M30 55 L41 53.5 M70 41 L58 38.5 M70 48 L58 46 M70 55 L59 53.5"
              stroke="#C8BFA8"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
          </svg>
          <span className="font-serif-display font-semibold text-lg tracking-tight">WordNest</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav className="hidden sm:flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text2)' }}>
            <Link href="/gioi-thieu" className="px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
              Giới thiệu
            </Link>
            <Link href="/bang-gia" className="px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
              Bảng giá
            </Link>
            <Link href="/huong-dan" className="px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
              Hướng dẫn
            </Link>
          </nav>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
            aria-label="Đổi giao diện sáng/tối"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main 2-Column Editorial Layout */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-5xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
      >
        {/* Left Editorial Column */}
        <div
          className="hidden lg:block lg:col-span-6 rounded-3xl border p-8 xl:p-10 space-y-6"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
          }}
        >
          <div
            className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ backgroundColor: 'var(--card)', color: 'var(--accent-text)' }}
          >
            Tự học TOEIC &amp; Từ vựng thực chiến
          </div>
          <h1 className="font-serif-display text-4xl font-bold leading-[1.15] tracking-tight">
            Bàn học tiếng Anh của riêng bạn.
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Tạo tài khoản miễn phí trong 30 giây để đo trình độ 3 phút, nhận lộ trình TOEIC cá nhân hóa, luyện 5 Bộ Đề Thực Chiến và hỏi đáp 1-1 cùng Cô My.
          </p>

          <ul className="space-y-3 pt-1">
            {[
              '5 Bộ Đề Thực Chiến TOEIC (450 → 990) kèm lời giải tiếng Việt chi tiết',
              'Ngân hàng 300 câu Đi chợ Tự lắp đề & 2.000+ từ vựng FSRS v5 có sẵn',
              'Cô My giải thích ngắn gọn đúng trọng tâm, tự đồng bộ trên mọi thiết bị',
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--text)' }}>
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div
            className="pt-4 border-t flex items-center gap-4 text-xs font-medium"
            style={{ borderColor: 'var(--border2)', color: 'var(--text2)' }}
          >
            <span>Bắt đầu miễn phí ngay hôm nay</span>
            <Link href="/bang-gia" className="font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
              So sánh các gói →
            </Link>
            <Link href="/huong-dan" className="hover:underline" style={{ color: 'var(--text2)' }}>
              Hướng dẫn 3 phút
            </Link>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-[440px] mx-auto lg:ml-auto lg:mr-0">
          <div
            className="rounded-3xl border p-6 sm:p-7 shadow-sm"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            {/* 3-Tab Switcher (hidden during Admin 2FA step) */}
            {!twoFactorChallenge && (
              <div
                role="tablist"
                aria-label="Chế độ tài khoản"
                className="grid grid-cols-3 p-1 rounded-2xl border mb-5 gap-1"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {(
                  [
                    { id: 'login', label: 'Đăng nhập', shortLabel: 'Đăng nhập', testId: 'auth-tab-login' },
                    { id: 'register', label: 'Tạo tài khoản', shortLabel: 'Đăng ký', testId: 'auth-tab-register' },
                    { id: 'forgot', label: 'Quên mật khẩu', shortLabel: 'Quên MK', testId: 'auth-tab-forgot' },
                  ] as const
                ).map((t) => {
                  const active = authTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={t.testId}
                      onClick={() => switchTab(t.id)}
                      className="py-2 px-1.5 sm:px-2 rounded-xl text-[11.5px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: active ? 'var(--card)' : 'transparent',
                        color: active ? 'var(--accent-text)' : 'var(--text3)',
                        boxShadow: active ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
                      }}
                    >
                      <span className="sm:hidden">{t.shortLabel}</span>
                      <span className="hidden sm:inline">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Card Header */}
            <div className="mb-5">
              <h2 className="font-serif-display text-2xl font-bold tracking-tight">
                {twoFactorChallenge
                  ? 'Xác thực 2 lớp Admin'
                  : authTab === 'login'
                    ? 'Đăng nhập WordNest'
                    : authTab === 'register'
                      ? 'Tạo tài khoản miễn phí'
                      : 'Đặt lại mật khẩu'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                {twoFactorChallenge
                  ? 'Nhập mã từ ứng dụng Authenticator để tiếp tục vào cổng quản trị.'
                  : authTab === 'login'
                    ? 'Đăng nhập bằng Email, tên đăng nhập hoặc Google để đồng bộ tiến độ học.'
                    : authTab === 'register'
                      ? 'Trải nghiệm miễn phí ngay — chỉ cần xác thực email bằng mã 6 số.'
                      : 'Nhập email đã đăng ký để nhận mã xác thực 6 số đặt lại mật khẩu mới.'}
              </p>
            </div>

            {/* Legacy Local Data Preservation Notice */}
            {legacyDataSummary &&
              (legacyDataSummary.wordsCount > 0 ||
                legacyDataSummary.examsCount > 0 ||
                legacyDataSummary.lessonsCount > 0) && (
                <div
                  data-testid="legacy-data-notice"
                  className="mb-4 rounded-xl px-3.5 py-2.5 text-[11px] leading-relaxed border"
                  style={{
                    backgroundColor: 'rgba(22, 163, 74, 0.08)',
                    borderColor: 'rgba(22, 163, 74, 0.25)',
                    color: '#15803D',
                  }}
                >
                  <strong>✓ Giữ nguyên dữ liệu bản cũ trên máy</strong> (
                  {legacyDataSummary.wordsCount} từ vựng
                  {legacyDataSummary.examsCount > 0 ? ` · ${legacyDataSummary.examsCount} đề đã làm` : ''}
                  {legacyDataSummary.lessonsCount > 0 ? ` · ${legacyDataSummary.lessonsCount} bài nghe` : ''}
                  ) — sẽ tự động đồng bộ vào tài khoản của bạn sau khi đăng nhập.
                </div>
              )}

            {/* 1-Click Google Button (Login & Register tabs) */}
            {!twoFactorChallenge && (authTab === 'login' || authTab === 'register') && (
              <div className="mb-4">
                {googleEnabled ? (
                  <a
                    href="/api/auth/google/start"
                    data-testid="google-oauth-btn"
                    className="w-full h-11 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  >
                    <GoogleIcon />
                    {authTab === 'register' ? 'Đăng ký nhanh bằng Google (1 chạm)' : 'Tiếp tục bằng Google'}
                  </a>
                ) : (
                  <button
                    type="button"
                    data-testid="google-oauth-btn"
                    onClick={handleGoogleClick}
                    className="w-full h-11 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  >
                    <GoogleIcon />
                    {authTab === 'register' ? 'Đăng ký nhanh bằng Google (1 chạm)' : 'Tiếp tục bằng Google'}
                  </button>
                )}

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
            )}

            {/* Shared Success Banner */}
            {successMessage && (
              <div
                role="status"
                data-testid="auth-success-banner"
                className="mb-4 rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border"
                style={{
                  backgroundColor: 'var(--green-soft)',
                  borderColor: 'var(--green-border)',
                  color: 'var(--green-text)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Shared Error Banner */}
            {error && (
              <div
                role="alert"
                data-testid="auth-error-banner"
                className="mb-4 rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border"
                style={{
                  backgroundColor: 'rgba(220, 38, 38, 0.08)',
                  borderColor: 'rgba(220, 38, 38, 0.25)',
                  color: 'var(--red)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* ═══ STEP A: ADMIN 2FA CHALLENGE ═══ */}
            {twoFactorChallenge ? (
              <form
                data-testid="admin-2fa-step"
                onSubmit={handleVerifyTwoFactor}
                className="space-y-4"
              >
                <div
                  className="rounded-2xl border p-3.5 flex items-start gap-3"
                  style={{
                    backgroundColor: 'var(--bg2)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {useRecoveryMode ? (
                      <KeyRound className="w-4 h-4" />
                    ) : (
                      <Smartphone className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Xác thực 2 lớp (Chỉ dành cho Admin)</div>
                    <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--text2)' }}>
                      Tài khoản <strong>@{twoFactorChallenge.username}</strong> đã bật Authenticator 2FA.{' '}
                      {useRecoveryMode
                        ? 'Nhập 1 mã dự phòng chưa dùng (dạng XXXX-XXXX).'
                        : 'Mở Google Authenticator / Microsoft Authenticator / Authy và nhập mã 6 số.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="wn-admin-totp-code"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text2)' }}
                  >
                    {useRecoveryMode ? 'Mã dự phòng 2FA' : 'Mã xác thực 6 số (Authenticator)'}
                  </label>
                  <input
                    ref={totpInputRef}
                    id="wn-admin-totp-code"
                    data-testid="admin-2fa-code-input"
                    name="totpCode"
                    type="text"
                    inputMode={useRecoveryMode ? 'text' : 'numeric'}
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={useRecoveryMode ? 12 : 8}
                    required
                    value={totpCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTotpCode(
                        useRecoveryMode
                          ? val.toUpperCase()
                          : val.replace(/[^\d\s-]/g, '').slice(0, 8)
                      );
                    }}
                    placeholder={useRecoveryMode ? 'ABCD-EFGH' : '000 000'}
                    className="w-full h-12 px-4 rounded-xl border text-center font-mono text-lg font-bold tracking-[0.28em] outline-none transition-colors"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorChallenge(null);
                      setTotpCode('');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--text3)' }}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Đổi tài khoản
                  </button>
                  <button
                    type="button"
                    data-testid="admin-2fa-toggle-recovery"
                    onClick={() => {
                      setUseRecoveryMode((v) => !v);
                      setTotpCode('');
                      setError(null);
                      setTimeout(() => totpInputRef.current?.focus(), 40);
                    }}
                    className="font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {useRecoveryMode ? 'Dùng mã 6 số Authenticator' : 'Dùng mã dự phòng'}
                  </button>
                </div>

                <button
                  type="submit"
                  data-testid="admin-2fa-submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer shadow-sm"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang xác minh mã...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Xác nhận &amp; Vào cổng Admin
                    </>
                  )}
                </button>
              </form>
            ) : authTab === 'login' ? (
              /* ═══ TAB 1: LOGIN ═══ */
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
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="tenban@gmail.com hoặc tên đăng nhập"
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
                      placeholder="Nhập mật khẩu của bạn"
                      className="w-full h-11 pl-10 pr-11 rounded-xl border text-sm outline-none transition-colors"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80"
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
                  <button
                    type="button"
                    onClick={() => switchTab('forgot')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Quên mật khẩu?
                  </button>
                </div>

                <button
                  type="submit"
                  data-testid="login-submit-btn"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer shadow-sm mt-1"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang xác thực...
                    </>
                  ) : (
                    'Đăng nhập'
                  )}
                </button>
              </form>
            ) : authTab === 'register' ? (
              /* ═══ TAB 2: SELF-SIGNUP EMAIL OTP ═══ */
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
                        placeholder="tenban@gmail.com"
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
                      data-testid="register-send-otp-btn"
                      disabled={submitting || regCooldown > 0}
                      onClick={() => void handleRequestRegisterOtp()}
                      className="px-3.5 h-11 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {regCooldown > 0 ? `${regCooldown}s` : regOtpSent ? 'Gửi lại' : 'Gửi mã'}
                    </button>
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
                      Chế độ thử nghiệm nội bộ — Mã OTP: <strong className="font-mono text-sm">{regDevOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setRegOtpCode(regDevOtp)}
                      className="text-[11px] font-bold underline cursor-pointer shrink-0"
                    >
                      Điền nhanh
                    </button>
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
                        placeholder="Ví dụ: Nguyễn Minh Anh"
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
                      <input
                        id="wn-reg-password"
                        data-testid="register-password-input"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Nhập mật khẩu mới"
                        className="w-full h-11 px-3.5 rounded-xl border text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  data-testid="register-submit-btn"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer shadow-sm"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang xử lý...
                    </>
                  ) : regOtpSent ? (
                    'Xác nhận & Tạo tài khoản miễn phí'
                  ) : (
                    'Nhận mã xác thực 6 số qua Email'
                  )}
                </button>
              </form>
            ) : (
              /* ═══ TAB 3: FORGOT PASSWORD OTP ═══ */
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
                        placeholder="tenban@gmail.com"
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
                      <input
                        id="wn-forgot-new-password"
                        data-testid="forgot-new-password-input"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Nhập mật khẩu mới"
                        className="w-full h-11 px-3.5 rounded-xl border text-sm outline-none"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      />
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
            )}

            <p
              className="mt-5 text-center text-[11px] leading-relaxed"
              style={{ color: 'var(--text3)' }}
            >
              Cần hỗ trợ nhanh? Liên hệ{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline" style={{ color: 'var(--text2)' }}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>

          {/* Mobile Quick Links */}
          <div
            className="lg:hidden mt-5 flex items-center justify-center gap-4 text-xs font-medium"
            style={{ color: 'var(--text2)' }}
          >
            <Link href="/gioi-thieu" className="hover:underline">
              Giới thiệu
            </Link>
            <span style={{ color: 'var(--border2)' }}>·</span>
            <Link href="/bang-gia" className="hover:underline">
              Bảng giá
            </Link>
            <span style={{ color: 'var(--border2)' }}>·</span>
            <Link href="/huong-dan" className="hover:underline">
              Hướng dẫn
            </Link>
          </div>
        </div>
      </motion.div>

      <div className="w-full max-w-5xl mx-auto text-center text-[11px]" style={{ color: 'var(--text3)' }}>
        © {COPYRIGHT_YEAR} WordNest · Lưu tiến độ tự động theo tài khoản
      </div>
    </div>
  );
}
