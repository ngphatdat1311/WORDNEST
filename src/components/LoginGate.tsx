'use client';

import React, { useId, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  Play,
  ShieldCheck,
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
  onReplayIntro: () => void;
  legacyDataSummary?: LegacyDataSummary | null;
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

const REMEMBER_USER_KEY = 'wn_remembered_username_v1';

export function LoginGate({
  theme,
  onToggleTheme,
  onReplayIntro,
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
        user?: PublicAuthUser;
        storageMode?: StorageBackendMode;
        error?: string;
      };
      if (!res.ok || !data.user) {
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

  return (
    <div
      data-testid="login-gate"
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Subtle Top-Right Controls */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onReplayIntro}
          className="px-3 h-9 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
          title="Xem lại hiệu ứng mở ứng dụng"
        >
          <Play className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span className="hidden sm:inline">Xem lại intro</span>
        </button>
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

      {/* Soft Decorative Background Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full blur-3xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, var(--accent-soft) 0%, transparent 72%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[410px]"
      >
        <div
          className="rounded-3xl border p-6 sm:p-8 shadow-xl"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-7">
            <svg
              width={56}
              height={56}
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
              className="rounded-2xl shadow-md mb-4"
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

            <h1 className="font-serif-display text-2xl font-bold tracking-tight">
              Đăng nhập WordNest
            </h1>
            <div
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--green)' }} />
              Tài khoản nội bộ · Cấp bởi Quản trị viên
            </div>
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

          {/* Login Form (Strictly NO Sign-Up!) */}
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
                  placeholder="Ví dụ: hocvien1 hoặc admin"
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

          <p
            className="mt-5 text-center text-[11px] leading-relaxed"
            style={{ color: 'var(--text3)' }}
          >
            Ứng dụng không mở đăng ký công khai. Liên hệ Admin để được cấp hoặc đặt lại mật khẩu.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
