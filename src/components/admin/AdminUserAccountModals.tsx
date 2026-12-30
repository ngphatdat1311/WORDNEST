'use client';

import React from 'react';
import { X } from 'lucide-react';
import type { AdminUserRow } from './tabs/admin-types';

interface AdminCreateUserModalProps {
  open: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  isOwner: boolean;
  creating: boolean;
  newUsername: string;
  newDisplayName: string;
  newPassword: string;
  newRole: 'learner' | 'admin';
  onUsernameChange: (v: string) => void;
  onDisplayNameChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onRoleChange: (v: 'learner' | 'admin') => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function AdminCreateUserModal({
  open,
  dialogRef,
  isOwner,
  creating,
  newUsername,
  newDisplayName,
  newPassword,
  newRole,
  onUsernameChange,
  onDisplayNameChange,
  onPasswordChange,
  onRoleChange,
  onSubmit,
  onClose,
}: AdminCreateUserModalProps) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-create-user-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <h2 id="admin-create-user-title" className="font-serif-display text-lg font-bold">
            Cấp tài khoản mới
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text3)' }}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Tên đăng nhập (không dấu)</label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => onUsernameChange(e.target.value)}
              placeholder="vd: hocvien4"
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tên hiển thị</label>
            <input
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => onDisplayNameChange(e.target.value)}
              placeholder="vd: Minh Anh"
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mật khẩu (tối thiểu 6 ký tự)</label>
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Nhập mật khẩu cấp cho tài khoản"
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Vai trò</label>
            <select
              value={newRole}
              onChange={(e) => onRoleChange(e.target.value === 'admin' ? 'admin' : 'learner')}
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <option value="learner">Học viên (vào giao diện học tập)</option>
              {isOwner && <option value="admin">Quản trị viên (vào cổng Admin hệ thống)</option>}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {creating ? 'Đang tạo...' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminResetPasswordModalProps {
  target: AdminUserRow | null;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  passwordVal: string;
  resetting: boolean;
  onPasswordChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function AdminResetPasswordModal({
  target,
  dialogRef,
  passwordVal,
  resetting,
  onPasswordChange,
  onSubmit,
  onClose,
}: AdminResetPasswordModalProps) {
  if (!target) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-reset-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <h2 id="admin-reset-password-title" className="font-serif-display text-lg font-bold">
            Đổi mật khẩu @{target.username}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text3)' }}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <input
            type="text"
            required
            minLength={6}
            value={passwordVal}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="Nhập mật khẩu mới (>= 6 ký tự)"
            className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={resetting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {resetting ? 'Đang lưu...' : 'Lưu mật khẩu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
