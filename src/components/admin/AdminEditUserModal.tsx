'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Save, UserCog, X } from 'lucide-react';
import type { PublicAuthUser, UserRole } from '@/lib/auth-db.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';

interface AdminEditUserModalProps {
  user: PublicAuthUser;
  isSelf: boolean;
  isOwner?: boolean;
  canManageEducatorRole?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  showToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export function AdminEditUserModal({
  user,
  isSelf,
  isOwner = false,
  canManageEducatorRole = false,
  onClose,
  onSaved,
  showToast,
}: AdminEditUserModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(true, dialogRef);
  useModalEscape(true, onClose);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [role, setRole] = useState<UserRole>(user.role);
  const [disabled, setDisabled] = useState(Boolean(user.disabled));
  const [mustChangePassword, setMustChangePassword] = useState(Boolean(user.mustChangePassword));
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) {
      setError('Tên hiển thị không được để trống.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        displayName: displayName.trim(),
        mustChangePassword,
      };
      if (!isSelf) {
        payload.role = role;
        payload.disabled = disabled;
      }
      if (newPassword) {
        payload.newPassword = newPassword;
      }

      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật tài khoản.');
      showToast(`Đã cập nhật thông tin tài khoản @${user.username}.`, 'success');
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật tài khoản.');
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-zone="admin"
      role="dialog"
      aria-modal="true"
      data-testid="admin-edit-user-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--backdrop)', color: 'var(--text)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-sans tracking-tight text-lg font-bold leading-tight">
                Chỉnh sửa tài khoản @{user.username}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Cập nhật tên, phân quyền, trạng thái và mật khẩu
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Tên hiển thị</label>
            <input
              type="text"
              data-testid="edit-user-displayname"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Vai trò hệ thống</label>
              <select
                data-testid="edit-user-role"
                disabled={isSelf}
                value={role}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'admin' || v === 'teacher' || v === 'club_leader' || v === 'learner') {
                    setRole(v);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none disabled:opacity-60"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <option value="learner">Học viên</option>
                {(canManageEducatorRole || isOwner || user.role === 'teacher') && (
                  <option value="teacher">Giáo viên</option>
                )}
                {(canManageEducatorRole || isOwner || user.role === 'club_leader') && (
                  <option value="club_leader">Chủ nhiệm CLB</option>
                )}
                {(isOwner || user.role === 'admin') && (
                  <option value="admin">Quản trị viên (Admin)</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Trạng thái truy cập</label>
              <select
                data-testid="edit-user-status"
                disabled={isSelf}
                value={disabled ? 'locked' : 'active'}
                onChange={(e) => setDisabled(e.target.value === 'locked')}
                className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none disabled:opacity-60"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <option value="active">Đang hoạt động</option>
                <option value="locked">Tạm khóa đăng nhập</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Đặt lại mật khẩu mới <span className="font-normal opacity-70">(bỏ trống nếu giữ nguyên)</span>
            </label>
            <input
              type="text"
              data-testid="edit-user-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập tối thiểu 6 ký tự để đổi mật khẩu"
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={mustChangePassword}
              onChange={(e) => setMustChangePassword(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
            />
            <span style={{ color: 'var(--text2)' }}>
              Đánh dấu cần đổi mật khẩu (hiện nhắc nhở bảo mật)
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'rgba(220,38,38,0.08)',
                borderColor: 'rgba(220,38,38,0.25)',
                color: 'var(--red)',
              }}
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="edit-user-save-btn"
              disabled={saving}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
