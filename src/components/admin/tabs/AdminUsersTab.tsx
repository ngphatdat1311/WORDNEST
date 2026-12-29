'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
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
import { ADMIN_SCOPE_META, resolveEffectiveAdminScopes } from '@/lib/admin-rbac';
import { formatBytes } from '@/lib/format';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import {
  formatAdminPlanLabel,
  formatAdminRoleLabel,
  formatDateTime,
  getInitials,
  maskEmailForAdmin,
  type AdminShowToast,
  type AdminUserRow,
} from './admin-types';

interface AdminUsersTabProps {
  currentUserId: string;
  isOwner?: boolean;
  canSupportUsers?: boolean;
  canOpenUserData?: boolean;
  initialStatusFilter?: 'all' | 'active' | 'disabled';
  loading: boolean;
  hasOverview: boolean;
  allUsers: AdminUserRow[];
  learners: AdminUserRow[];
  admins: AdminUserRow[];
  onEditUser: (user: AdminUserRow) => void;
  onInspectUser: (user: AdminUserRow) => void;
  onOpenUserData: (userId: string) => void;
  onResetPassword: (user: AdminUserRow) => void;
  onUserDeleted: (userId: string) => void;
  onRefreshAll: () => Promise<void>;
  showToast: AdminShowToast;
}

export function AdminUsersTab({
  currentUserId,
  isOwner = true,
  canSupportUsers = true,
  canOpenUserData = true,
  initialStatusFilter = 'all',
  loading,
  hasOverview,
  allUsers,
  learners,
  admins,
  onEditUser,
  onInspectUser,
  onOpenUserData,
  onResetPassword,
  onUserDeleted,
  onRefreshAll,
  showToast,
}: AdminUsersTabProps) {
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<
    'all' | 'learner' | 'teacher' | 'club_leader' | 'admin'
  >('all');
  const [userPlanFilter, setUserPlanFilter] = useState<
    'all' | 'free' | 'self_study' | 'pro' | 'club'
  >('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'disabled'>(
    initialStatusFilter
  );
  const [page, setPage] = useState(1);
  const [pendingToggleDisableUser, setPendingToggleDisableUser] = useState<AdminUserRow | null>(null);
  const [togglingDisable, setTogglingDisable] = useState(false);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<AdminUserRow | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  const USERS_PER_PAGE = 25;

  const teachersCount = useMemo(
    () => allUsers.filter((u) => u.role === 'teacher').length,
    [allUsers]
  );
  const clubLeadersCount = useMemo(
    () => allUsers.filter((u) => u.role === 'club_leader').length,
    [allUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userPlanFilter !== 'all' && (u.planTier || 'free') !== userPlanFilter) return false;
      if (userStatusFilter === 'active' && u.disabled) return false;
      if (userStatusFilter === 'disabled' && !u.disabled) return false;
      if (q) {
        const hay = `${u.username} ${u.displayName} ${u.email || ''} ${u.clubName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allUsers, userPlanFilter, userRoleFilter, userSearch, userStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * USERS_PER_PAGE;
    return filteredUsers.slice(start, start + USERS_PER_PAGE);
  }, [filteredUsers, safePage]);

  const executeToggleDisable = async (reason: string, idempotencyKey: string) => {
    if (!pendingToggleDisableUser) return;
    const u = pendingToggleDisableUser;
    setTogglingDisable(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ disabled: !u.disabled, reason }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật trạng thái.');
      showToast(
        u.disabled ? `Đã mở khóa tài khoản ${u.username}.` : `Đã khóa tài khoản ${u.username}.`,
        'success'
      );
      setPendingToggleDisableUser(null);
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.', 'error');
    } finally {
      setTogglingDisable(false);
    }
  };

  const executeDeleteUser = async (reason: string, idempotencyKey: string) => {
    if (!pendingDeleteUser) return;
    setDeletingUser(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(pendingDeleteUser.id)}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ reason }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa tài khoản.');
      showToast(`Đã xóa tài khoản "${pendingDeleteUser.username}".`, 'success');
      const deletedId = pendingDeleteUser.id;
      setPendingDeleteUser(null);
      onUserDeleted(deletedId);
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa tài khoản.', 'error');
    } finally {
      setDeletingUser(false);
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
            onChange={(e) => {
              setUserSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên, @username, email hoặc tên CLB..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex flex-wrap rounded-xl border p-0.5 min-h-[36px] items-center"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'all', label: `Tất cả (${allUsers.length})` },
                { id: 'learner', label: `Học viên (${learners.length})` },
                { id: 'teacher', label: `Giáo viên (${teachersCount})` },
                { id: 'club_leader', label: `CLB (${clubLeadersCount})` },
                { id: 'admin', label: `Admin (${admins.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setUserRoleFilter(opt.id);
                  setPage(1);
                }}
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
          <a
            href="/api/admin/export-csv?resource=users"
            download
            data-testid="admin-users-export-csv"
            className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 hover:opacity-85 shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
          >
            Xuất CSV
          </a>
          <select
            value={userPlanFilter}
            onChange={(e) => {
              setUserPlanFilter(
                e.target.value as 'all' | 'free' | 'self_study' | 'pro' | 'club'
              );
              setPage(1);
            }}
            className="h-9 px-2.5 rounded-xl border text-xs font-medium outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            aria-label="Lọc theo gói dịch vụ"
          >
            <option value="all">Mọi gói</option>
            <option value="free">Trải Nghiệm</option>
            <option value="self_study">Tự Học</option>
            <option value="pro">Gia Sư Pro</option>
            <option value="club">Lớp Học / CLB</option>
          </select>
          <select
            value={userStatusFilter}
            onChange={(e) => {
              setUserStatusFilter(e.target.value as 'all' | 'active' | 'disabled');
              setPage(1);
            }}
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
            {paginatedUsers.map((u) => {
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
                              u.role === 'admin'
                                ? 'var(--accent-soft)'
                                : u.role === 'teacher' || u.role === 'club_leader'
                                  ? 'var(--wood-soft)'
                                  : 'var(--green-soft)',
                            color:
                              u.role === 'admin'
                                ? 'var(--accent)'
                                : u.role === 'teacher' || u.role === 'club_leader'
                                  ? 'var(--wood)'
                                  : 'var(--green)',
                          }}
                        >
                          {u.role === 'admin' && <Shield className="w-3 h-3" />}
                          {formatAdminRoleLabel(u.role)}
                        </span>
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                        >
                          {formatAdminPlanLabel(u.planTier)}
                        </span>
                        {u.clubName && (
                          <span
                            className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--bg)', color: 'var(--text3)' }}
                          >
                            {u.clubName}
                          </span>
                        )}
                        {u.role === 'admin' && (
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                          >
                            {resolveEffectiveAdminScopes(u)
                              .map((s) => ADMIN_SCOPE_META[s]?.shortLabel || s)
                              .join(' · ') || 'Chưa cấp nhóm'}
                          </span>
                        )}
                        {u.role === 'admin' && u.totpEnabled && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                            style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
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
                        <span>{maskEmailForAdmin(u.email)}</span>
                        <span>·</span>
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
                      data-testid={`admin-inspect-user-${u.username}`}
                      onClick={() => onInspectUser(u)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Hồ sơ
                    </button>
                    {canSupportUsers && (isOwner || u.role !== 'admin' || isSelf) && (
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
                    )}
                    {canOpenUserData && (
                      <button
                        type="button"
                        onClick={() => onOpenUserData(u.id)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        <Database className="w-3.5 h-3.5" />
                        Dữ liệu
                      </button>
                    )}
                    {canSupportUsers && (isOwner || u.role !== 'admin' || isSelf) && (
                      <button
                        type="button"
                        onClick={() => onResetPassword(u)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Đổi MK
                      </button>
                    )}
                    {!isSelf && canSupportUsers && (isOwner || u.role !== 'admin') && (
                      <button
                        type="button"
                        data-testid={`admin-toggle-disable-${u.username}`}
                        onClick={() => setPendingToggleDisableUser(u)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: u.disabled ? 'var(--green-text)' : 'var(--amber-text)',
                        }}
                      >
                        {u.disabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {u.disabled ? 'Mở khóa' : 'Khóa'}
                      </button>
                    )}
                    {!isSelf && isOwner && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteUser(u)}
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
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {filteredUsers.length > USERS_PER_PAGE && (
          <div
            data-testid="admin-users-pagination"
            className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
          >
            <span style={{ color: 'var(--text3)' }} className="tabular-nums">
              Hiển thị {(safePage - 1) * USERS_PER_PAGE + 1}–
              {Math.min(safePage * USERS_PER_PAGE, filteredUsers.length)} / {filteredUsers.length} tài khoản
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </button>
              <span className="px-2 font-semibold tabular-nums" style={{ color: 'var(--text2)' }}>
                Trang {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <AdminReasonConfirmDialog
        open={Boolean(pendingToggleDisableUser)}
        variant={pendingToggleDisableUser?.disabled ? 'primary' : 'warning'}
        title={
          pendingToggleDisableUser?.disabled
            ? `Mở khóa tài khoản @${pendingToggleDisableUser?.username || ''}?`
            : `Khóa đăng nhập tài khoản @${pendingToggleDisableUser?.username || ''}?`
        }
        description={
          pendingToggleDisableUser?.disabled
            ? 'Tài khoản này sẽ được phép đăng nhập và tiếp tục sử dụng WordNest bình thường.'
            : 'Tài khoản này sẽ bị chặn đăng nhập ngay lập tức cho tới khi Quản trị viên mở khóa lại.'
        }
        confirmLabel={pendingToggleDisableUser?.disabled ? 'Xác nhận mở khóa' : 'Xác nhận khóa'}
        reasonPlaceholder={
          pendingToggleDisableUser?.disabled
            ? 'Ví dụ: Đã xác minh danh tính và mở khóa theo yêu cầu hỗ trợ...'
            : 'Ví dụ: Vi phạm nội quy cộng đồng / tạm khóa theo yêu cầu bảo mật...'
        }
        loading={togglingDisable}
        testId="admin-toggle-disable-user-confirm"
        onCancel={() => setPendingToggleDisableUser(null)}
        onConfirm={executeToggleDisable}
      />

      <AdminReasonConfirmDialog
        open={Boolean(pendingDeleteUser)}
        title={`Xóa vĩnh viễn tài khoản @${pendingDeleteUser?.username || ''}?`}
        description="Thao tác này không thể hoàn tác. Tài khoản, thiết bị và toàn bộ dữ liệu học liên quan sẽ bị xóa khỏi hệ thống."
        confirmLabel="Xóa vĩnh viễn"
        reasonPlaceholder="Ví dụ: Học viên yêu cầu xóa tài khoản hoặc tài khoản thử nghiệm cần dọn..."
        loading={deletingUser}
        testId="admin-delete-user-confirm"
        onCancel={() => setPendingDeleteUser(null)}
        onConfirm={executeDeleteUser}
      />
    </div>
  );
}
