'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  GraduationCap,
  History,
  Loader2,
  MailCheck,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { PlanTier } from '@/lib/auth-db.server';
import { AdminReasonConfirmDialog } from './AdminReasonConfirmDialog';
import { broadcastAdminLiveSync, subscribeAdminLiveSync } from './admin-live-sync';
import { TIER_LABELS_VI, type AdminUserOption, formatShortTime } from './commercial/commercial-shared';

interface AdminClassSummary {
  id: string;
  name: string;
  clubName: string;
  joinCode: string;
  ownerUserId: string;
  ownerName: string;
  seatLimit: number;
  activeMembersCount: number;
  revokedMembersCount: number;
  assignmentsCount: number;
  createdAt: string;
}

interface PaginatedAuditItem {
  id: string;
  actor: string;
  action: string;
  target?: string;
  detail: string;
  createdAt: string;
}

interface AdminOperationsToolkitCardProps {
  users: AdminUserOption[];
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onRefreshAll?: () => void;
}

type ToolkitTab = 'bulk_users' | 'classes' | 'audit_email';

export function AdminOperationsToolkitCard({
  users,
  onNotify,
  onRefreshAll,
}: AdminOperationsToolkitCardProps) {
  const [tab, setTab] = useState<ToolkitTab>('bulk_users');

  // ── 1. Bulk User Actions state ──
  const [bulkSearch, setBulkSearch] = useState('');
  const [bulkPlanFilter, setBulkPlanFilter] = useState<'all' | PlanTier>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<'grant_plan' | 'disable' | 'enable'>('grant_plan');
  const [bulkPlanTier, setBulkPlanTier] = useState<PlanTier>('pro');
  const [bulkDays, setBulkDays] = useState<number>(30);
  const [bulkMode, setBulkMode] = useState<'set' | 'extend'>('extend');
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [bulkRunning, setBulkRunning] = useState(false);

  const nonAdminUsers = useMemo(() => users.filter((u) => u.role !== 'admin'), [users]);
  const filteredBulkUsers = useMemo(() => {
    const q = bulkSearch.trim().toLowerCase();
    return nonAdminUsers.filter((u) => {
      if (bulkPlanFilter !== 'all' && (u.planTier || 'free') !== bulkPlanFilter) return false;
      if (q && !`${u.displayName} ${u.username}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [nonAdminUsers, bulkPlanFilter, bulkSearch]);

  const toggleSelectUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllFiltered = () => {
    const visibleIds = filteredBulkUsers.slice(0, 100).map((u) => u.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])).slice(0, 100));
    }
  };

  const executeBulkAction = async (reason: string) => {
    setBulkRunning(true);
    try {
      const res = await fetch('/api/admin/users/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIds: selectedIds,
          action: bulkAction,
          planTier: bulkPlanTier,
          durationDays: bulkDays,
          mode: bulkMode,
          reason,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể thực hiện thao tác hàng loạt.', 'err');
        return;
      }
      setConfirmBulkOpen(false);
      setSelectedIds([]);
      onNotify(data.message || 'Đã xử lý hàng loạt thành công!', 'ok');
      broadcastAdminLiveSync('all', 'ops-toolkit-bulk-users');
      onRefreshAll?.();
    } catch {
      onNotify('Lỗi mạng khi chạy thao tác hàng loạt.', 'err');
    } finally {
      setBulkRunning(false);
    }
  };

  // ── 2. Platform Classes / CLB state ──
  const [classes, setClasses] = useState<AdminClassSummary[]>([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [pendingDeleteClass, setPendingDeleteClass] = useState<AdminClassSummary | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);

  const loadClasses = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true;
    if (!silent) {
      setClassesLoading(true);
      setClassesError(null);
    }
    try {
      const res = await fetch('/api/admin/classes', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        classes?: AdminClassSummary[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        if (!silent) {
          setClassesError(data.error || 'Không thể tải danh sách lớp học.');
        }
        return;
      }
      setClassesError(null);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
    } catch {
      if (!silent) {
        setClassesError('Lỗi kết nối khi tải danh sách lớp học.');
      }
    } finally {
      if (!silent) {
        setClassesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (tab !== 'classes') return;
    let active = true;
    fetch('/api/admin/classes', { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          classes?: AdminClassSummary[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.ok) {
          setClassesError(data.error || 'Không thể tải danh sách lớp học.');
          return;
        }
        setClassesError(null);
        setClasses(Array.isArray(data.classes) ? data.classes : []);
      })
      .catch(() => {
        if (active) setClassesError('Lỗi kết nối khi tải danh sách lớp học.');
      });
    return () => {
      active = false;
    };
  }, [tab]);

  const executeDeleteClass = async (reason: string) => {
    if (!pendingDeleteClass) return;
    setDeletingClass(true);
    try {
      const res = await fetch('/api/admin/classes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId: pendingDeleteClass.id, reason }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể xóa lớp học.', 'err');
        return;
      }
      setPendingDeleteClass(null);
      onNotify(data.message || 'Đã xóa lớp học thành công.', 'ok');
      broadcastAdminLiveSync('classes', 'ops-toolkit-delete-class');
      await loadClasses({ silent: true });
    } catch {
      onNotify('Lỗi mạng khi xóa lớp học.', 'err');
    } finally {
      setDeletingClass(false);
    }
  };

  // ── 3. Paginated Full Audit Log Explorer + Resend Email Test ──
  const [auditQuery, setAuditQuery] = useState('');
  const [auditResultFilter, setAuditResultFilter] = useState<'all' | 'ok' | 'denied' | 'failed'>('all');
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditItems, setAuditItems] = useState<PaginatedAuditItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const loadAuditPage = useCallback(
    async (pageNum: number, q: string, result: string, opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true;
      if (!silent) {
        setAuditLoading(true);
      }
      try {
        const pageSize = 20;
        const offset = Math.max(0, (pageNum - 1) * pageSize);
        const params = new URLSearchParams({
          limit: String(pageSize),
          offset: String(offset),
        });
        if (q.trim()) params.set('q', q.trim());
        if (result !== 'all') params.set('result', result);
        const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, { cache: 'no-store' });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          logs?: Array<{
            id: string;
            actor: string;
            action: string;
            target?: string;
            detail: string;
            at?: string;
            createdAt?: string;
          }>;
          total?: number;
        };
        if (res.ok && data.ok) {
          const mapped: PaginatedAuditItem[] = (Array.isArray(data.logs) ? data.logs : []).map((row) => ({
            id: row.id,
            actor: row.actor,
            action: row.action,
            target: row.target,
            detail: row.detail,
            createdAt: row.createdAt || row.at || '',
          }));
          setAuditItems(mapped);
          setAuditTotal(Number(data.total || 0));
        }
      } finally {
        if (!silent) {
          setAuditLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    return subscribeAdminLiveSync((detail) => {
      if (tab === 'classes' && (detail.scope === 'all' || detail.scope === 'classes')) {
        void loadClasses({ silent: true });
      } else if (tab === 'audit_email') {
        void loadAuditPage(auditPage, auditQuery, auditResultFilter, { silent: true });
      }
    });
  }, [tab, auditPage, auditQuery, auditResultFilter, loadClasses, loadAuditPage]);

  useEffect(() => {
    if (tab !== 'audit_email') return;
    let active = true;
    const pageSize = 20;
    const offset = Math.max(0, (auditPage - 1) * pageSize);
    const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) });
    if (auditQuery.trim()) params.set('q', auditQuery.trim());
    if (auditResultFilter !== 'all') params.set('result', auditResultFilter);
    fetch(`/api/admin/audit-logs?${params.toString()}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          logs?: Array<{
            id: string;
            actor: string;
            action: string;
            target?: string;
            detail: string;
            at?: string;
            createdAt?: string;
          }>;
          total?: number;
        };
        if (!active) return;
        if (res.ok && data.ok) {
          const mapped: PaginatedAuditItem[] = (Array.isArray(data.logs) ? data.logs : []).map((row) => ({
            id: row.id,
            actor: row.actor,
            action: row.action,
            target: row.target,
            detail: row.detail,
            createdAt: row.createdAt || row.at || '',
          }));
          setAuditItems(mapped);
          setAuditTotal(Number(data.total || 0));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, auditPage, auditQuery, auditResultFilter]);

  const handleSendDiagnosticEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await fetch('/api/admin/email-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: testEmailTo.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể gửi email kiểm tra.', 'err');
        return;
      }
      onNotify(data.message || 'Đã gửi email kiểm tra thành công!', 'ok');
    } catch {
      onNotify('Lỗi mạng khi gửi email kiểm tra.', 'err');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const totalAuditPages = Math.max(1, Math.ceil(auditTotal / 20));

  return (
    <div
      data-testid="admin-operations-toolkit-card"
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold">Công cụ Điều hành Nâng cao (Super Admin Toolkit)</h3>
          <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
            Thao tác hàng loạt học viên, quản lý toàn bộ lớp CLB, tra cứu toàn bộ nhật ký kiểm toán &amp; kiểm tra Resend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'bulk_users', label: 'Thao tác hàng loạt', icon: Users },
              { id: 'classes', label: 'Toàn bộ Lớp / CLB', icon: GraduationCap },
              { id: 'audit_email', label: 'Nhật ký DB & Test Mail', icon: History },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`admin-toolkit-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ TAB 1: BULK USER ACTIONS ═══ */}
      {tab === 'bulk_users' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <div className="relative md:col-span-2">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text3)' }}
              />
              <input
                type="search"
                value={bulkSearch}
                onChange={(e) => setBulkSearch(e.target.value)}
                placeholder="Lọc học viên theo tên, @username, email..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <select
              value={bulkPlanFilter}
              onChange={(e) => setBulkPlanFilter(e.target.value as 'all' | PlanTier)}
              className="h-9 px-3 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="all">Tất cả gói ({nonAdminUsers.length})</option>
              <option value="free">Trải Nghiệm</option>
              <option value="self_study">Tự Học</option>
              <option value="pro">Gia Sư Pro</option>
              <option value="club">Lớp Học / CLB</option>
            </select>
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Chọn / Bỏ chọn nhóm ({filteredBulkUsers.length})
            </button>
          </div>

          <div
            className="max-h-48 overflow-y-auto rounded-xl border divide-y"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {filteredBulkUsers.length === 0 ? (
              <div className="p-4 text-center text-xs" style={{ color: 'var(--text3)' }}>
                Không có học viên nào khớp bộ lọc.
              </div>
            ) : (
              filteredBulkUsers.slice(0, 100).map((u) => {
                const checked = selectedIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:opacity-90"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectUser(u.id)}
                        className="w-3.5 h-3.5 rounded accent-[var(--accent)]"
                      />
                      <span className="font-semibold truncate">{u.displayName}</span>
                      <span className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                        @{u.username}
                      </span>
                    </span>
                    <span
                      className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--card)', color: 'var(--text2)' }}
                    >
                      {TIER_LABELS_VI[u.planTier || 'free']}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div
            className="rounded-xl border p-3 flex flex-wrap items-center gap-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <span className="text-xs font-bold">Đã chọn: {selectedIds.length}</span>
            <select
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value as 'grant_plan' | 'disable' | 'enable')}
              className="h-9 px-2.5 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="grant_plan">Bật / Gia hạn gói</option>
              <option value="disable">Khóa đăng nhập hàng loạt</option>
              <option value="enable">Mở khóa hàng loạt</option>
            </select>
            {bulkAction === 'grant_plan' && (
              <>
                <select
                  value={bulkPlanTier}
                  onChange={(e) => setBulkPlanTier(e.target.value as PlanTier)}
                  className="h-9 px-2.5 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <option value="pro">Gia Sư Pro</option>
                  <option value="self_study">Tự Học</option>
                  <option value="club">Lớp Học / CLB</option>
                  <option value="free">Hạ về Miễn phí</option>
                </select>
                {bulkPlanTier !== 'free' && (
                  <>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={bulkDays}
                      onChange={(e) => setBulkDays(Number(e.target.value) || 7)}
                      className="w-20 h-9 px-2.5 rounded-xl border text-xs outline-none"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      aria-label="Số ngày áp dụng"
                    />
                    <select
                      value={bulkMode}
                      onChange={(e) => setBulkMode(e.target.value as 'set' | 'extend')}
                      className="h-9 px-2.5 rounded-xl border text-xs outline-none"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <option value="extend">Cộng dồn hạn cũ</option>
                      <option value="set">Đặt từ hôm nay</option>
                    </select>
                  </>
                )}
              </>
            )}
            <button
              type="button"
              disabled={selectedIds.length === 0 || bulkRunning}
              data-testid="admin-bulk-execute-btn"
              onClick={() => setConfirmBulkOpen(true)}
              className="ml-auto h-9 px-4 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Áp dụng cho {selectedIds.length} tài khoản
            </button>
          </div>
        </div>
      )}

      {/* ═══ TAB 2: ALL CLASSES / CLB MANAGER ═══ */}
      {tab === 'classes' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
              Tổng số lớp học / CLB trên hệ thống: {classes.length}
            </span>
            <button
              type="button"
              disabled={classesLoading}
              onClick={() => void loadClasses()}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              {classesLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Làm mới
            </button>
          </div>
          {classesError && (
            <div className="text-xs font-medium" style={{ color: 'var(--red)' }}>
              {classesError}
            </div>
          )}
          {classes.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--text3)' }}>
              Chưa có lớp học / CLB nào được tạo trên hệ thống.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                    <th className="py-2 pr-3 font-semibold">Tên lớp / CLB</th>
                    <th className="py-2 pr-3 font-semibold">Chủ lớp</th>
                    <th className="py-2 pr-3 font-semibold">Mã vào lớp</th>
                    <th className="py-2 pr-3 font-semibold">Sĩ số</th>
                    <th className="py-2 pr-3 font-semibold">Bài tập</th>
                    <th className="py-2 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {classes.map((cls) => (
                    <tr key={cls.id}>
                      <td className="py-2 pr-3">
                        <div className="font-semibold">{cls.name}</div>
                        <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                          {cls.clubName}
                        </div>
                      </td>
                      <td className="py-2 pr-3">{cls.ownerName}</td>
                      <td className="py-2 pr-3 font-mono font-bold">{cls.joinCode}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {cls.activeMembersCount} / {cls.seatLimit}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{cls.assignmentsCount}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteClass(cls)}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                        >
                          <Trash2 className="w-3 h-3" />
                          Xóa lớp
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══ TAB 3: FULL PAGINATED AUDIT LOGS + RESEND EMAIL TEST ═══ */}
      {tab === 'audit_email' && (
        <div className="space-y-4">
          <div
            className="rounded-xl border p-3.5 flex flex-wrap items-center gap-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <MailCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span className="text-xs font-bold">Kiểm tra gửi Email (Resend):</span>
            <input
              type="email"
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              placeholder="Nhập email nhận thử (bỏ trống = email tài khoản Admin)..."
              className="flex-1 min-w-[220px] h-9 px-3 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              disabled={sendingTestEmail}
              data-testid="admin-resend-test-btn"
              onClick={() => void handleSendDiagnosticEmail()}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {sendingTestEmail && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Gửi mail kiểm tra
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text3)' }}
                />
                <input
                  type="search"
                  value={auditQuery}
                  onChange={(e) => {
                    setAuditQuery(e.target.value);
                    setAuditPage(1);
                  }}
                  placeholder="Tra cứu toàn bộ nhật ký kiểm toán trong DB..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
              <select
                value={auditResultFilter}
                onChange={(e) => {
                  setAuditResultFilter(e.target.value as 'all' | 'ok' | 'denied' | 'failed');
                  setAuditPage(1);
                }}
                className="h-9 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <option value="all">Mọi kết quả</option>
                <option value="ok">Thành công (ok)</option>
                <option value="denied">Bị chặn (denied)</option>
                <option value="failed">Thất bại (failed)</option>
              </select>
              <button
                type="button"
                disabled={auditLoading}
                onClick={() => void loadAuditPage(auditPage, auditQuery, auditResultFilter)}
                className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                {auditLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Tải lại
              </button>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {auditItems.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--text3)' }}>
                  Không có bản ghi nhật ký nào khớp điều kiện.
                </p>
              ) : (
                auditItems.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">@{log.actor}</span>{' '}
                      <code
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--card)', color: 'var(--accent-text)' }}
                      >
                        {log.action}
                      </code>
                      <div className="mt-0.5" style={{ color: 'var(--text2)' }}>
                        {log.detail}
                      </div>
                    </div>
                    <span className="shrink-0 tabular-nums text-[10px]" style={{ color: 'var(--text3)' }}>
                      {formatShortTime(log.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1" style={{ color: 'var(--text3)' }}>
              <span>
                Tổng cộng: <strong>{auditTotal}</strong> bản ghi · Trang {auditPage}/{totalAuditPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={auditPage <= 1}
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  ← Trước
                </button>
                <button
                  type="button"
                  disabled={auditPage >= totalAuditPages}
                  onClick={() => setAuditPage((p) => Math.min(totalAuditPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  Sau →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminReasonConfirmDialog
        open={confirmBulkOpen}
        title={`Xác nhận thực hiện hàng loạt trên ${selectedIds.length} tài khoản?`}
        description="Mọi thay đổi sẽ được áp dụng ngay và ghi nhận đầy đủ vào nhật ký kiểm toán."
        confirmLabel="Xác nhận áp dụng"
        reasonPlaceholder="Ví dụ: Tặng +7 ngày Pro đền bù bảo trì / khóa nhóm tài khoản spam..."
        loading={bulkRunning}
        testId="admin-bulk-confirm-dialog"
        onCancel={() => setConfirmBulkOpen(false)}
        onConfirm={(reason) => void executeBulkAction(reason)}
      />

      <AdminReasonConfirmDialog
        open={Boolean(pendingDeleteClass)}
        title={pendingDeleteClass ? `Xóa lớp học "${pendingDeleteClass.name}"?` : 'Xóa lớp học?'}
        description="Toàn bộ danh sách thành viên và bài tập gắn với lớp này sẽ bị xóa vĩnh viễn."
        confirmLabel="Xác nhận xóa lớp"
        reasonPlaceholder="Ví dụ: Lớp thử nghiệm không còn sử dụng / lớp vi phạm quy định..."
        loading={deletingClass}
        testId="admin-delete-class-confirm-dialog"
        onCancel={() => setPendingDeleteClass(null)}
        onConfirm={(reason) => void executeDeleteClass(reason)}
      />
    </div>
  );
}
