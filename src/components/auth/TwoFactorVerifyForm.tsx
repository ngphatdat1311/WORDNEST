'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { trackProductEvent } from '@/lib/observability.client';
import { REMEMBER_USER_KEY, type TwoFactorChallenge } from './LoginPasswordForm';

interface TwoFactorVerifyFormProps {
  challenge: TwoFactorChallenge;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  setError: (msg: string | null) => void;
  onCancel: () => void;
  onLoginSuccess: (user: PublicAuthUser, storageMode: StorageBackendMode) => void;
}

export function TwoFactorVerifyForm({
  challenge,
  submitting,
  setSubmitting,
  setError,
  onCancel,
  onLoginSuccess,
}: TwoFactorVerifyFormProps) {
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);
  const totpInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => totpInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, []);

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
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
          challengeToken: challenge.challengeToken,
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
        if (challenge.rememberMe) {
          window.localStorage.setItem(REMEMBER_USER_KEY, data.user.username);
        } else {
          window.localStorage.removeItem(REMEMBER_USER_KEY);
        }
      } catch {
        // ignore storage errors
      }
      trackProductEvent('auth_login_completed', {
        method: 'password_2fa',
        role: data.user.role,
      });
      onLoginSuccess(data.user, data.storageMode || 'local_file');
    } catch {
      setError('Không thể kết nối máy chủ xác thực 2FA. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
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
            Tài khoản <strong>@{challenge.username}</strong> đã bật Authenticator 2FA.{' '}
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
            setTotpCode('');
            setError(null);
            onCancel();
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
  );
}
