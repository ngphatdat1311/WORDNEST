'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  X,
} from 'lucide-react';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';

interface AdminTwoFactorModalProps {
  open: boolean;
  username: string;
  totpEnabled: boolean;
  recoveryCodesRemaining: number;
  onClose: () => void;
  onStatusChanged: () => Promise<void> | void;
  showToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

interface SetupPayload {
  setupToken: string;
  manualSecret: string;
  otpAuthUri: string;
  qrDataUrl: string;
  issuer: string;
  accountName: string;
}

export function AdminTwoFactorModal({
  open,
  username,
  totpEnabled,
  recoveryCodesRemaining,
  onClose,
  onStatusChanged,
  showToast,
}: AdminTwoFactorModalProps) {
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [setupData, setSetupData] = useState<SetupPayload | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Freshly generated backup recovery codes (shown once right after enable or regenerate)
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[] | null>(null);

  // Manage mode when 2FA is already ON ('idle' | 'regenerate' | 'disable')
  const [manageAction, setManageAction] = useState<'idle' | 'regenerate' | 'disable'>('idle');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);
  useModalEscape(open, onClose);

  if (!open || typeof document === 'undefined') return null;

  const startSetup = async () => {
    setError(null);
    setLoadingSetup(true);
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup' }),
      });
      const data = (await res.json()) as SetupPayload & { ok?: boolean; error?: string };
      if (!res.ok || !data.setupToken) {
        throw new Error(data.error || 'Không thể tạo mã QR Authenticator.');
      }
      setSetupData(data);
      setVerifyCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tạo mã thiết lập 2FA.');
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enable',
          setupToken: setupData.setupToken,
          code: verifyCode.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        recoveryCodes?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Mã 6 số không đúng.');
      }
      setFreshRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      setSetupData(null);
      setVerifyCode('');
      showToast('Đã bật xác thực 2 lớp (Authenticator 2FA) cho tài khoản Admin!', 'success');
      await onStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kích hoạt 2FA.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manageAction === 'idle') return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: manageAction === 'disable' ? 'disable' : 'regenerate_codes',
          password: confirmPassword,
          code: confirmCode.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        recoveryCodes?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Xác nhận không thành công.');
      }
      if (manageAction === 'regenerate') {
        setFreshRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
        showToast('Đã tạo 8 mã dự phòng mới (các mã cũ đã bị hủy).', 'success');
      } else {
        showToast('Đã tắt xác thực 2FA cho tài khoản Admin.', 'default');
      }
      setManageAction('idle');
      setConfirmPassword('');
      setConfirmCode('');
      await onStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác 2FA thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadRecoveryCodes = (codes: string[]) => {
    const content = [
      'WordNest Admin — Mã Dự Phòng Xác Thực 2 Lớp (2FA Recovery Codes)',
      `Tài khoản: @${username}`,
      `Ngày tạo: ${new Date().toLocaleString('vi-VN')}`,
      'Lưu ý: Mỗi mã chỉ sử dụng được ĐÚNG 1 LẦN khi bạn mất điện thoại chứa ứng dụng Authenticator.',
      '',
      ...codes.map((c, idx) => `${idx + 1}. ${c}`),
      '',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-admin-2fa-recovery-${username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return createPortal(
    <div
      data-zone="admin"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-2fa-modal-title"
      data-testid="admin-2fa-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--backdrop)', color: 'var(--text)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: totpEnabled ? 'var(--green-soft)' : 'var(--amber-soft)',
                color: totpEnabled ? 'var(--green-text)' : 'var(--amber-text)',
              }}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="admin-2fa-modal-title" className="font-sans tracking-tight text-lg font-bold leading-tight">
                Bảo mật 2 lớp Admin (Authenticator)
              </h2>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                Chỉ áp dụng cho tài khoản Quản trị viên (@{username}) · Không ảnh hưởng học viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer hover:opacity-75 shrink-0"
            style={{ color: 'var(--text3)', backgroundColor: 'var(--bg)' }}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ONE-TIME BACKUP RECOVERY CODES VIEW */}
        {freshRecoveryCodes && freshRecoveryCodes.length > 0 && (
          <div
            data-testid="admin-2fa-recovery-codes-box"
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
            }}
          >
            <div className="flex items-start gap-2 text-xs font-semibold" style={{ color: 'var(--green-text)' }}>
              <KeyRound className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Lưu lại 8 mã dự phòng bên dưới ngay bây giờ! Bộ mã này chỉ hiển thị DUY NHẤT 1 LẦN để mở khóa Admin nếu bạn đổi/mất điện thoại.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {freshRecoveryCodes.map((code) => (
                <div
                  key={code}
                  className="rounded-lg border px-3 py-2 text-center font-mono text-xs font-bold tracking-wider"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {code}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(freshRecoveryCodes.join('\n'));
                  setCopiedCodes(true);
                  setTimeout(() => setCopiedCodes(false), 2000);
                }}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {copiedCodes ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCodes ? 'Đã copy 8 mã' : 'Sao chép tất cả'}
              </button>
              <button
                type="button"
                onClick={() => downloadRecoveryCodes(freshRecoveryCodes)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <Download className="w-3.5 h-3.5" />
                Tải file .txt
              </button>
              <button
                type="button"
                onClick={() => setFreshRecoveryCodes(null)}
                className="ml-auto px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Tôi đã lưu an toàn
              </button>
            </div>
          </div>
        )}

        {/* STATUS WHEN 2FA IS OFF */}
        {!totpEnabled && !freshRecoveryCodes && (
          <div className="space-y-4">
            {!setupData ? (
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start gap-2.5 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  <Smartphone className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  <div>
                    Khi bật 2FA, mỗi lần đăng nhập vào tài khoản Admin <strong>@{username}</strong> sẽ yêu cầu thêm{' '}
                    <strong>mã 6 số</strong> từ <strong>Google Authenticator</strong>,{' '}
                    <strong>Microsoft Authenticator</strong> hoặc <strong>Authy</strong>. Các tài khoản học viên vẫn đăng nhập bình thường.
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="admin-2fa-start-setup-btn"
                  disabled={loadingSetup}
                  onClick={() => void startSetup()}
                  className="w-full h-10 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-92 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {loadingSetup ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang tạo mã QR bảo mật...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Bắt đầu thiết lập Authenticator 2FA
                    </>
                  )}
                </button>
              </div>
            ) : (
              <form onSubmit={handleEnable} className="space-y-4">
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="text-xs font-bold">
                    Bước 1: Quét mã QR bằng ứng dụng Authenticator
                  </div>
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-2.5 rounded-2xl bg-white border shadow-xs shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        data-testid="admin-2fa-qr-img"
                        src={setupData.qrDataUrl}
                        alt="Mã QR thiết lập Authenticator Admin"
                        width={180}
                        height={180}
                        className="w-[180px] h-[180px] block"
                      />
                    </div>
                    <div className="space-y-2 text-xs min-w-0 flex-1">
                      <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                        Mở <strong>Google Authenticator</strong> / <strong>Microsoft Authenticator</strong> /{' '}
                        <strong>Authy</strong> → Chọn <strong>Quét mã QR</strong>.
                      </p>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
                        Hoặc nhập khóa thủ công (Base32):
                      </div>
                      <div className="flex items-center gap-1.5">
                        <code
                          data-testid="admin-2fa-manual-secret"
                          className="flex-1 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold break-all select-all"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        >
                          {setupData.manualSecret}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(setupData.manualSecret.replace(/\s+/g, ''));
                            setCopiedSecret(true);
                            setTimeout(() => setCopiedSecret(false), 1800);
                          }}
                          className="p-2 rounded-lg border cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text2)',
                          }}
                          title="Copy khóa thủ công"
                        >
                          {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="wn-setup-totp-verify"
                    className="block text-xs font-bold"
                  >
                    Bước 2: Nhập mã 6 số hiện trên ứng dụng để kích hoạt
                  </label>
                  <input
                    id="wn-setup-totp-verify"
                    data-testid="admin-2fa-setup-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={8}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/[^\d\s-]/g, '').slice(0, 8))}
                    placeholder="000 000"
                    className="w-full h-11 px-4 rounded-xl border text-center font-mono text-base font-bold tracking-[0.28em] outline-none"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSetupData(null)}
                    className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    data-testid="admin-2fa-confirm-enable-btn"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    Xác nhận &amp; Bật 2FA
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* STATUS WHEN 2FA IS ON */}
        {totpEnabled && !freshRecoveryCodes && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderColor: 'var(--green-border)',
                color: 'var(--green-text)',
              }}
            >
              <div className="text-xs font-bold inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Authenticator 2FA đang BẬT cho Admin @{username}
              </div>
              <div className="text-[11px] opacity-90">
                Mã dự phòng còn lại: <strong>{recoveryCodesRemaining}/8</strong> mã chưa sử dụng.
              </div>
            </div>

            {manageAction === 'idle' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="admin-2fa-open-regenerate-btn"
                  onClick={() => {
                    setManageAction('regenerate');
                    setError(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tạo lại 8 mã dự phòng
                </button>
                <button
                  type="button"
                  data-testid="admin-2fa-open-disable-btn"
                  onClick={() => {
                    setManageAction('disable');
                    setError(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  Tắt 2FA Admin
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleManageSubmit}
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" style={{ color: manageAction === 'disable' ? 'var(--red)' : 'var(--amber-text)' }} />
                  {manageAction === 'disable'
                    ? 'Xác nhận tắt bảo mật 2FA Admin'
                    : 'Xác nhận tạo mới 8 mã dự phòng (mã cũ sẽ hết hiệu lực)'}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Mật khẩu Admin hiện tại</label>
                  <input
                    type="password"
                    data-testid="admin-2fa-manage-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập mật khẩu Admin"
                    className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    {manageAction === 'disable'
                      ? 'Mã 6 số Authenticator (hoặc mã dự phòng)'
                      : 'Mã 6 số Authenticator hiện tại'}
                  </label>
                  <input
                    type="text"
                    data-testid="admin-2fa-manage-code"
                    required
                    value={confirmCode}
                    onChange={(e) => setConfirmCode(e.target.value)}
                    placeholder={manageAction === 'disable' ? '000000 hoặc ABCD-EFGH' : '000000'}
                    className="w-full h-9 px-3 rounded-xl border text-xs font-mono outline-none"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setManageAction('idle');
                      setConfirmPassword('');
                      setConfirmCode('');
                      setError(null);
                    }}
                    className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    data-testid="admin-2fa-manage-submit"
                    disabled={submitting}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: manageAction === 'disable' ? 'var(--red)' : 'var(--accent)' }}
                  >
                    {submitting
                      ? 'Đang xử lý...'
                      : manageAction === 'disable'
                        ? 'Xác nhận tắt 2FA'
                        : 'Tạo lại 8 mã dự phòng'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--red-soft)',
              borderColor: 'var(--red-border)',
              color: 'var(--red-text)',
            }}
          >
            {error}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
