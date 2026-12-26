'use client';

import React, { useMemo, useState } from 'react';
import {
  Database,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { formatBytes } from '@/lib/format';
import {
  formatDateTime,
  getInitials,
  type AdminShowToast,
  type AdminUserRow,
} from './admin-types';

interface AdminUsersTabProps {
  currentUserId: string;
  loading: boolean;
  hasOverview: boolean;
  allUsers: AdminUserRow[];
  learners: AdminUserRow[];
  admins: AdminUserRow[];
  onEditUser: (user: AdminUserRow) => void;
  onOpenUserData: (userId: string) => void;
  onResetPassword: (user: AdminUserRow) => void;
  onUserDeleted: (userId: string) => void;
  onRefreshAll: () => Promise<void>;
  showToast: AdminShowToast;
}

export function AdminUsersTab({
  currentUserId,
  loading,
  hasOverview,
  allUsers,
  learners,
  admins,
  onEditUser,
  onOpenUserData,
  onResetPassword,
  onUserDeleted,
  onRefreshAll,
  showToast,
}: AdminUsersTabProps) {
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'learner' | 'admin'>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'active' && u.disabled) return false;
      if (userStatusFilter === 'disabled' && !u.disabled) return false;
      if (q && !u.username.toLowerCase().includes(q) && !u.displayName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allUsers, userRoleFilter, userSearch, userStatusFilter]);

  const handleToggleDisable = async (u: AdminUserRow) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled: !u.disabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật trạng thái.');
      showToast(
        u.disabled ? `Đã mở khóa tài khoản ${u.username}.` : `Đã khóa tài khoản ${u.username}.`,
        'success'
      );
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.', 'error');
    }
  };

  const handleDeleteUser = async (u: AdminUserRow) => {
    if (!window.confirm(`Xóa vĩnh viễn tài khoản "${u.username}" và toàn bộ dữ liệu học của họ?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa tài khoản.');
      showToast(`Đã xóa tài khoản "${u.username}".`, 'success');
      onUserDeleted(u.id);
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa tài khoản.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div
        className="rounded-2xl border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            type="search"
            data-testid="admin-user-search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Tìm tài khoản theo tên hiển thị hoặc @username..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex rounded-xl border p-0.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'all', label: `Tất cả (${allUsers.length})` },
                { id: 'learner', label: `Học viên (${learners.length})` },
                { id: 'admin', label: `Admin (${admins.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setUserRoleFilter(opt.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: userRoleFilter === opt.id ? 'var(--accent)' : 'transparent',
                  color: userRoleFilter === opt.id ? '#fff' : 'var(--text2)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <select
            value={userStatusFilter}
            onChange={(e) => setUserStatusFilter(e.target.value as 'all' | 'active' | 'disabled')}
            className="h-9 px-2.5 rounded-xl border text-xs font-medium outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            aria-label="Lọc trạng thái tài khoản"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="disabled">Đang bị khóa</option>
          </select>
        </div>
      </div>

      {/* Users List */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {loading && !hasOverview ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
            <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách tài khoản...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-xs" style={{ color: 'var(--text3)' }}>
            Không tìm thấy tài khoản nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  data-testid={`admin-user-row-${u.username}`}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                      style={{
                        backgroundColor: u.role === 'admin' ? 'var(--accent)' : 'var(--bg2)',
                        color: u.role === 'admin' ? '#fff' : 'var(--accent-text)',
                      }}
                    >
                      {getInitials(u.displayName)}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{u.displayName}</span>
                        <code
                          className="text-xs px-2 py-0.5 rounded-md font-mono"
                          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                        >
                          @{u.username}
                        </code>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                          style={{
                            backgroundColor:
                              u.role === 'admin' ? 'var(--accent-soft)' : 'var(--green-soft)',
                            color: u.role === 'admin' ? 'var(--accent)' : 'var(--green)',
                          }}
                        >
                          {u.role === 'admin' ? (
                            <>
                              <Shield className="w-3 h-3" /> Quản trị viên
                            </>
                          ) : (
                            'Học viên'
                          )}
                        </span>
                        {u.role === 'admin' && u.totpEnabled && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                            style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803D' }}
                          >
                            <ShieldCheck className="w-2.5 h-2.5" />
                            2FA
                          </span>
                        )}
                        {u.mustChangePassword && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
                          >
                            Cần đổi MK
                          </span>
                        )}
                        {u.disabled && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: 'var(--red)' }}
                          >
                            Đã khóa
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] flex items-center gap-2.5 flex-wrap" style={{ color: 'var(--text3)' }}>
                        <span>{u.stats.wordsCount} từ vựng</span>
                        <span>·</span>
                        <span>{u.stats.examsCount} đề đã nộp</span>
                        <span>·</span>
                        <span>Streak {u.stats.streakCount} ngày</span>
                        <span>·</span>
                        <span>DB {formatBytes(u.stats.payloadBytes)}</span>
                        <span>·</span>
                        <span>Đăng nhập: {formatDateTime(u.lastLoginAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      data-testid={`admin-edit-user-${u.username}`}
                      onClick={() => onEditUser(u)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenUserData(u.id)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <Database className="w-3.5 h-3.5" />
                      Dữ liệu
                    </button>
                    <button
                      type="button"
                      onClick={() => onResetPassword(u)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Đổi MK
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleToggleDisable(u)}
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                        >
                          {u.disabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {u.disabled ? 'Mở' : 'Khóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(u)}
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--red)',
                          }}
                          title={`Xóa tài khoản ${u.username}`}
                          aria-label={`Xóa tài khoản ${u.username}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
