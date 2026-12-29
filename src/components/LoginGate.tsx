'use client';

import React, { useEffect, useId, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Moon, Sparkles, Sun } from 'lucide-react';
import { COPYRIGHT_YEAR, SUPPORT_EMAIL } from '@/lib/app-config';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { CUSTOM_BANK_STATS } from '@/lib/custom-question-bank-meta';
import {
  GOOGLE_AUTH_ERROR_VI,
  GoogleOAuthSection,
  LoginPasswordForm,
  REMEMBER_USER_KEY,
  type TwoFactorChallenge,
} from './auth/LoginPasswordForm';

const RegisterOtpForm = dynamic(
  () => import('./auth/RegisterOtpForm').then((m) => ({ default: m.RegisterOtpForm })),
  { ssr: false }
);
const ForgotPasswordOtpForm = dynamic(
  () =>
    import('./auth/ForgotPasswordOtpForm').then((m) => ({
      default: m.ForgotPasswordOtpForm,
    })),
  { ssr: false }
);
const TwoFactorVerifyForm = dynamic(
  () =>
    import('./auth/TwoFactorVerifyForm').then((m) => ({
      default: m.TwoFactorVerifyForm,
    })),
  { ssr: false }
);
const QuickTrialModal = dynamic(
  () =>
    import('./auth/QuickTrialModal').then((m) => ({
      default: m.QuickTrialModal,
    })),
  { ssr: false }
);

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
  const [emailOtpEnabled, setEmailOtpEnabled] = useState<boolean>(true);
  const [webAuthUrl, setWebAuthUrl] = useState<string>('https://wordnest.io.vn/?login=1');

  const [username, setUsername] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(REMEMBER_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [showPassword, setShowPassword] = useState(false);

  // Shared status
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(() => noticeBanner || readInitialAuthError());
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Admin-only 2FA Authenticator challenge step
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<TwoFactorChallenge | null>(null);
  const [quickTrialOpen, setQuickTrialOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch('/api/auth/providers', { cache: 'no-store' })
      .then(async (res) =>
        res.ok
          ? ((await res.json()) as {
              googleEnabled?: boolean;
              emailOtpEnabled?: boolean;
              webAuthUrl?: string;
            })
          : null
      )
      .then((data) => {
        if (active && data) {
          setGoogleEnabled(Boolean(data.googleEnabled));
          if (typeof data.emailOtpEnabled === 'boolean') {
            setEmailOtpEnabled(data.emailOtpEnabled);
          }
          if (typeof data.webAuthUrl === 'string' && /^https?:\/\//i.test(data.webAuthUrl)) {
            setWebAuthUrl(data.webAuthUrl);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const switchTab = (next: AuthTab) => {
    setAuthTab(next);
    setError(null);
    setSuccessMessage(null);
  };

  const handleGoogleDisabledClick = () => {
    setError(null);
    setSuccessMessage(null);
    if (!googleEnabled) {
      setError(GOOGLE_AUTH_ERROR_VI.google_not_configured);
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
          <nav className="flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text2)' }} aria-label="Liên kết công khai">
            <Link href="/gioi-thieu" className="px-2 sm:px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
              Giới thiệu
            </Link>
            <Link href="/bang-gia" className="px-2 sm:px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
              Bảng giá
            </Link>
            <Link href="/huong-dan" className="hidden sm:inline-block px-2.5 py-1.5 rounded-lg hover:bg-black/[0.03]">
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
      <div className="wn-login-enter w-full max-w-5xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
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
            Tạo tài khoản miễn phí trong 30 giây để làm Test đầu vào 3 phút, học theo Hành trình 6 Chặng hoặc vào thẳng 12 Bộ Đề Thực Chiến TOEIC (2.400 câu) cùng Cô My 1-1.
          </p>

          <ul className="space-y-3 pt-1">
            {[
              'Hành trình 6 Chặng đi từng bước gọn nhẹ & 12 Bộ Đề Thực Chiến TOEIC (450 → 990)',
              `Ngân hàng ${CUSTOM_BANK_STATS.total} câu Luyện theo chủ đề, Nghe chép video & 2.000+ từ vựng sẵn`,
              'Lời giải chi tiết tiếng Việt, Cô My kèm 1-1 & Tin nhắn lớp học đồng bộ mọi thiết bị',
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
              <h1 className="lg:hidden font-serif-display text-2xl font-bold tracking-tight">
                {twoFactorChallenge
                  ? 'Xác thực 2 lớp Admin'
                  : authTab === 'login'
                    ? 'Đăng nhập WordNest'
                    : authTab === 'register'
                      ? 'Tạo tài khoản miễn phí'
                      : 'Đặt lại mật khẩu'}
              </h1>
              <h2 className="hidden lg:block font-serif-display text-2xl font-bold tracking-tight">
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
                      ? emailOtpEnabled
                        ? 'Trải nghiệm miễn phí ngay — chỉ cần xác thực email bằng mã 6 số.'
                        : 'Tạo tài khoản mới an toàn trên cổng web chính thức rồi quay lại đăng nhập trên Desktop.'
                      : emailOtpEnabled
                        ? 'Nhập email đã đăng ký để nhận mã xác thực 6 số đặt lại mật khẩu mới.'
                        : 'Đặt lại mật khẩu an toàn trên cổng web chính thức rồi quay lại đăng nhập trên Desktop.'}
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
                    backgroundColor: 'var(--green-soft)',
                    borderColor: 'var(--green-border)',
                    color: 'var(--green-text)',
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
              <GoogleOAuthSection
                mode={authTab}
                googleEnabled={googleEnabled}
                onDisabledClick={handleGoogleDisabledClick}
              />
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

            {/* Active Auth Flow */}
            {twoFactorChallenge ? (
              <TwoFactorVerifyForm
                challenge={twoFactorChallenge}
                submitting={submitting}
                setSubmitting={setSubmitting}
                setError={setError}
                onCancel={() => setTwoFactorChallenge(null)}
                onLoginSuccess={onLoginSuccess}
              />
            ) : authTab === 'login' ? (
              <LoginPasswordForm
                username={username}
                onUsernameChange={setUsername}
                showPassword={showPassword}
                onToggleShowPassword={() => setShowPassword((v) => !v)}
                submitting={submitting}
                setSubmitting={setSubmitting}
                setError={setError}
                setSuccessMessage={setSuccessMessage}
                onForgotPassword={() => switchTab('forgot')}
                onTwoFactorRequired={setTwoFactorChallenge}
                onLoginSuccess={onLoginSuccess}
              />
            ) : (authTab === 'register' || authTab === 'forgot') && !emailOtpEnabled ? (
              <div
                data-testid="desktop-web-auth-redirect"
                className="rounded-2xl border p-4 space-y-3 text-center"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border2)',
                }}
              >
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {authTab === 'register'
                    ? 'Để bảo vệ an toàn email và không lưu khóa máy chủ trên ứng dụng Desktop, việc tạo tài khoản mới qua mã OTP 6 số được thực hiện trực tiếp trên cổng web chính thức của WordNest.'
                    : 'Để bảo vệ an toàn tài khoản, việc đặt lại mật khẩu qua mã OTP 6 số được thực hiện trực tiếp trên cổng web chính thức của WordNest.'}
                </p>
                <a
                  href={webAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="desktop-web-auth-link"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {authTab === 'register'
                    ? 'Mở WordNest Web để đăng ký miễn phí →'
                    : 'Mở WordNest Web để đặt lại mật khẩu →'}
                </a>
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className="text-xs font-medium underline cursor-pointer"
                  style={{ color: 'var(--text2)' }}
                >
                  Đã có tài khoản? Quay lại đăng nhập trên Desktop
                </button>
              </div>
            ) : authTab === 'register' ? (
              <RegisterOtpForm
                showPassword={showPassword}
                submitting={submitting}
                setSubmitting={setSubmitting}
                setError={setError}
                setSuccessMessage={setSuccessMessage}
                onLoginSuccess={onLoginSuccess}
              />
            ) : (
              <ForgotPasswordOtpForm
                showPassword={showPassword}
                submitting={submitting}
                setSubmitting={setSubmitting}
                setError={setError}
                setSuccessMessage={setSuccessMessage}
                onResetComplete={(email, msg) => {
                  setUsername(email);
                  setAuthTab('login');
                  setSuccessMessage(msg);
                }}
              />
            )}

            {!twoFactorChallenge && (
              <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  data-testid="login-quick-trial-btn"
                  onClick={() => setQuickTrialOpen(true)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Thử 5 câu TOEIC miễn phí (không cần đăng ký)</span>
                </button>
              </div>
            )}

            <p
              className="mt-4 text-center text-[11px] leading-relaxed"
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
      </div>

      <div className="w-full max-w-5xl mx-auto text-center text-[11px]" style={{ color: 'var(--text3)' }}>
        © {COPYRIGHT_YEAR} WordNest · Lưu tiến độ tự động theo tài khoản
      </div>

      {quickTrialOpen && (
        <QuickTrialModal
          open={quickTrialOpen}
          onClose={() => setQuickTrialOpen(false)}
          onProceedToSignup={() => {
            setQuickTrialOpen(false);
            switchTab('register');
          }}
        />
      )}
    </div>
  );
}
