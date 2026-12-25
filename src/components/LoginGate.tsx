'use client';

import React, { useId, useRef, useState } from 'react';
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
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  User,
} from 'lucide-react';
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
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

const REMEMBER_USER_KEY = 'wn_remembered_username_v1';

export function LoginGate({
  theme,
  onToggleTheme,
  legacyDataSummary,
  onLoginSuccess,
}: LoginGateProps) {
  const gradId = `wnLoginLogo-${useId().replace(/:/g, '')}`;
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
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
          window.localStorage.setItem(REMEMBER_USER_KEY, data.user.username);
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

  return (
    <div
      data-testid="login-gate"
      className="min-h-dvh flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-8 relative"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top Bar: Quiet links + Theme Control */}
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
        {/* Left Editorial Column (Desktop — Airy Eucalyptus Mist Panel) */}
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
            Không gian tự học tiếng Anh thực chiến
          </div>
          <h1 className="font-serif-display text-4xl font-bold leading-[1.15] tracking-tight">
            Bàn học tiếng Anh của riêng bạn.
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Luyện Đề Thực Chiến, tự lắp đề theo chủ đề từ vựng đang yếu, ôn từ mỗi ngày và hỏi đáp trực tiếp cùng Cô My trong cùng một không gian gọn gàng.
          </p>

          <ul className="space-y-3 pt-1">
            {[
              'Đề Thực Chiến & Tự lắp đề kèm ôn từ vựng trước khi thi',
              'Cô My giải thích thẳng trọng tâm, nhớ mạch câu hỏi của bạn',
              'Tự động lưu Sổ từ, lịch sử điểm số và chuỗi ngày học',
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
            <span>Chưa có tài khoản?</span>
            <Link href="/bang-gia" className="font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
              Xem các gói học →
            </Link>
            <Link href="/huong-dan" className="hover:underline" style={{ color: 'var(--text2)' }}>
              Hướng dẫn 3 phút
            </Link>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="lg:col-span-6 w-full max-w-[430px] mx-auto lg:ml-auto lg:mr-0">
          <div
            className="rounded-3xl border p-6 sm:p-8 shadow-sm"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            {/* Card Header */}
            <div className="mb-6">
              <h2 className="font-serif-display text-2xl font-bold tracking-tight">
                Đăng nhập WordNest
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                Đăng nhập để đồng bộ Sổ từ vựng, lịch sử luyện đề và chuỗi ngày học trên mọi thiết bị.
              </p>
            </div>

          {/* Legacy Local Data Preservation Notice (upgrading from v2.8.5 or earlier) */}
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
                ) — sẽ tự động nạp &amp; đồng bộ vào tài khoản của bạn ngay sau khi đăng nhập.
              </div>
            )}

          {/* Login Form (Strictly NO Sign-Up!) or Admin 2FA Step */}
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
                  <div className="text-xs font-bold">
                    Xác thực 2 lớp (Chỉ dành cho Admin)
                  </div>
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

              {error && (
                <div
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border"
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
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="wn-login-username"
                className="block text-xs font-semibold"
                style={{ color: 'var(--text2)' }}
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text3)' }}
                />
                <input
                  id="wn-login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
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
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu được cấp"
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

            <div className="flex items-center justify-between pt-0.5">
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
                <span>Ghi nhớ đăng nhập (90 ngày)</span>
              </label>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border"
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

            <button
              type="submit"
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
          )}

          <p
            className="mt-5 text-center text-[11px] leading-relaxed"
            style={{ color: 'var(--text3)' }}
          >
            Quên mật khẩu hoặc cần cấp tài khoản học viên? Liên hệ{' '}
            <a href="mailto:support@wordnest.vn" className="underline" style={{ color: 'var(--text2)' }}>
              support@wordnest.vn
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
        © 2027 WordNest · Lưu tiến độ tự động theo tài khoản
      </div>
    </div>
  );
}
