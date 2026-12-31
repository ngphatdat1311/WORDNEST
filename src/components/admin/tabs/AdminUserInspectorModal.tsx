'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  CreditCard,
  Database,
  GraduationCap,
  Laptop,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { AuditLogEntry } from '@/lib/auth-db.server';
import { formatBytes, formatVnd } from '@/lib/format';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import { broadcastAdminLiveSync } from '../admin-live-sync';
import {
  formatAdminPlanLabel,
  formatAdminRoleLabel,
  formatDateTime,
  getInitials,
  maskEmailForAdmin,
  type AdminOpsSnapshot,
  type AdminShowToast,
  type AdminUserRow,
} from './admin-types';

interface MinimalAdminDevice {
  id: string;
  deviceLabel: string;
  browser: string;
  os: string;
  lastActiveAt: string;
  createdAt: string;
}

interface AdminUserQuotaRow {
  periodKey: string;
  metric: string;
  used: number;
  updatedAt?: string;
  bucket: 'tutor_turn' | 'aoede_tts' | 'util_ai' | 'yt_dictation' | 'sw_grading';
  isCurrentPeriod: boolean;
}

interface AdminUserOrderItem {
  id: string;
  orderCode: string;
  planTier: string;
  durationDays: number;
  finalAmountVnd: number;
  status: string;
  createdAt: string;
  paidAt?: string | null;
}

const QUOTA_BUCKET_LABELS: Record<AdminUserQuotaRow['bucket'], string> = {
  tutor_turn: 'Lượt hỏi Cô My',
  aoede_tts: 'Giọng Aoede',
  util_ai: 'AI Tiện ích (tra/dịch)',
  yt_dictation: 'YouTube Dictation AI',
  sw_grading: 'Chấm Nói / Viết',
};

interface AdminUserInspectorModalProps {
  user: AdminUserRow | null;
  opsSnapshot: AdminOpsSnapshot | null;
  auditLogs: AuditLogEntry[];
  canManageDevices?: boolean;
  canEditUser?: boolean;
  canOpenUserData?: boolean;
  onClose: () => void;
  onEditUser: (user: AdminUserRow) => void;
  onOpenUserData: (userId: string) => void;
  onRefreshAll?: () => Promise<void>;
  showToast?: AdminShowToast;
}

export function AdminUserInspectorModal({
  user,
  opsSnapshot,
  auditLogs,
  canManageDevices = true,
  canEditUser = true,
  canOpenUserData = true,
  onClose,
  onEditUser,
  onOpenUserData,
  onRefreshAll,
  showToast,
}: AdminUserInspectorModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(Boolean(user), dialogRef);

  const [devicesLoadedForId, setDevicesLoadedForId] = useState<string | null>(null);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MinimalAdminDevice[]>([]);
  const [canForceRevoke, setCanForceRevoke] = useState(false);
  const [sessionPolicyNote, setSessionPolicyNote] = useState('');
  const [revokingDevice, setRevokingDevice] = useState(false);
  const [pendingDeviceRevoke, setPendingDeviceRevoke] = useState<
    | { mode: 'single'; device: MinimalAdminDevice }
    | { mode: 'all' }
    | null
  >(null);

  // AI Quota inspection & reset state
  const [quotasLoading, setQuotasLoading] = useState(false);
  const [quotasForbidden, setQuotasForbidden] = useState(false);
  const [quotasError, setQuotasError] = useState<string | null>(null);
  const [quotas, setQuotas] = useState<AdminUserQuotaRow[]>([]);
  const [quotaDayKey, setQuotaDayKey] = useState('');
  const [quotaMonthKey, setQuotaMonthKey] = useState('');
  const [pendingQuotaResetScope, setPendingQuotaResetScope] = useState<'today' | 'month' | null>(null);
  const [resettingQuota, setResettingQuota] = useState(false);

  // User PayOS Order History state
  const [userOrders, setUserOrders] = useState<AdminUserOrderItem[]>([]);
  const [ordersForbidden, setOrdersForbidden] = useState(false);

  useEffect(() => {
    const targetUserId = user?.id;
    if (!targetUserId) return;
    let active = true;
    fetch(`/api/admin/users/${encodeURIComponent(targetUserId)}/orders`, { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          setOrdersForbidden(true);
          setUserOrders([]);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          orders?: AdminUserOrderItem[];
        };
        if (!active) return;
        setOrdersForbidden(false);
        setUserOrders(Array.isArray(data.orders) ? data.orders : []);
      })
      .catch(() => {
        if (active) setUserOrders([]);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const loadUserQuotas = useCallback(async (targetUserId: string) => {
    setQuotasLoading(true);
    setQuotasError(null);
    setQuotasForbidden(false);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUserId)}/quota-reset`, {
        cache: 'no-store',
      });
      if (res.status === 403) {
        setQuotasForbidden(true);
        setQuotas([]);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        quotas?: AdminUserQuotaRow[];
        dayKey?: string;
        monthKey?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể tải hạn mức AI.');
      }
      setQuotas(Array.isArray(data.quotas) ? data.quotas : []);
      setQuotaDayKey(data.dayKey || '');
      setQuotaMonthKey(data.monthKey || '');
    } catch (err) {
      setQuotasError(err instanceof Error ? err.message : 'Lỗi tải hạn mức AI.');
    } finally {
      setQuotasLoading(false);
    }
  }, []);

  useEffect(() => {
    const targetUserId = user?.id;
    if (!targetUserId) return;
    let active = true;
    fetch(`/api/admin/users/${encodeURIComponent(targetUserId)}/quota-reset`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          setQuotasForbidden(true);
          setQuotas([]);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          quotas?: AdminUserQuotaRow[];
          dayKey?: string;
          monthKey?: string;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.ok) {
          setQuotasError(data.error || 'Không thể tải hạn mức AI.');
          return;
        }
        setQuotasError(null);
        setQuotasForbidden(false);
        setQuotas(Array.isArray(data.quotas) ? data.quotas : []);
        setQuotaDayKey(data.dayKey || '');
        setQuotaMonthKey(data.monthKey || '');
      })
      .catch((err) => {
        if (!active) return;
        setQuotasError(err instanceof Error ? err.message : 'Lỗi tải hạn mức AI.');
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const executeQuotaReset = async (reason: string) => {
    if (!user || !pendingQuotaResetScope) return;
    setResettingQuota(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/quota-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: pendingQuotaResetScope, reason }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể reset hạn mức AI.');
      }
      setPendingQuotaResetScope(null);
      showToast?.(data.message || 'Đã reset hạn mức AI thành công.', 'success');
      broadcastAdminLiveSync('users', 'user-inspector-quota-reset');
      await loadUserQuotas(user.id);
      if (onRefreshAll) await onRefreshAll();
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Lỗi reset hạn mức AI.', 'error');
    } finally {
      setResettingQuota(false);
    }
  };

  const loadUserDevices = async (targetUserId: string) => {
    setDevicesLoading(true);
    setDevicesError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUserId)}/devices`, {
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devices?: MinimalAdminDevice[];
        canForceRevokeSessions?: boolean;
        sessionPolicyNote?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể tải danh sách thiết bị.');
      }
      setDevices(Array.isArray(data.devices) ? data.devices : []);
      setCanForceRevoke(Boolean(data.canForceRevokeSessions));
      setSessionPolicyNote(data.sessionPolicyNote || '');
      setDevicesLoadedForId(targetUserId);
    } catch (err) {
      setDevicesError(err instanceof Error ? err.message : 'Lỗi tải danh sách thiết bị.');
    } finally {
      setDevicesLoading(false);
    }
  };

  const executeDeviceRevoke = async (reason: string, idempotencyKey: string) => {
    if (!user || !pendingDeviceRevoke) return;
    setRevokingDevice(true);
    try {
      const payload =
        pendingDeviceRevoke.mode === 'all'
          ? { revokeAll: true, reason }
          : { deviceId: pendingDeviceRevoke.device.id, reason };
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/devices`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devices?: MinimalAdminDevice[];
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể đăng xuất thiết bị.');
      }
      setDevices(Array.isArray(data.devices) ? data.devices : []);
      setPendingDeviceRevoke(null);
      showToast?.(data.message || 'Đã đăng xuất thiết bị thành công.', 'success');
      broadcastAdminLiveSync('users', 'user-inspector-device-revoke');
      if (onRefreshAll) await onRefreshAll();
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Lỗi đăng xuất thiết bị.', 'error');
    } finally {
      setRevokingDevice(false);
    }
  };

  useModalEscape(Boolean(user) && !pendingDeviceRevoke && !pendingQuotaResetScope, onClose);

  const relatedClasses = useMemo(() => {
    if (!user || !opsSnapshot?.classes?.length) return { owned: [], enrolled: [] };
    const normEmail = (user.email || '').trim().toLowerCase();
    const owned = opsSnapshot.classes.filter((c) => c.ownerUserId === user.id);
    const enrolled = opsSnapshot.classes.filter(
      (c) =>
        c.ownerUserId !== user.id &&
        c.members.some(
          (m) =>
            m.status === 'active' &&
            (m.userId === user.id || (normEmail && m.email.toLowerCase() === normEmail))
        )
    );
    return { owned, enrolled };
  }, [user, opsSnapshot]);

  const relatedAuditLogs = useMemo(() => {
    if (!user) return [];
    const uname = user.username.toLowerCase();
    const uid = user.id.toLowerCase();
    return auditLogs
      .filter((log) => {
        const hay = `${log.actor} ${log.target || ''} ${log.detail}`.toLowerCase();
        return hay.includes(uname) || hay.includes(uid);
      })
      .slice(0, 8);
  }, [user, auditLogs]);

  if (!user || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-zone="admin"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-user-inspector-title"
      data-testid="admin-user-inspector-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 backdrop-blur-[2px]"
      style={{ backgroundColor: 'var(--backdrop)', color: 'var(--text)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                backgroundColor: user.role === 'admin' ? 'var(--accent)' : 'var(--accent-soft)',
                color: user.role === 'admin' ? '#fff' : 'var(--accent-text)',
              }}
            >
              {getInitials(user.displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="admin-user-inspector-title"
                  className="font-sans tracking-tight text-lg font-bold truncate"
                >
                  {user.displayName}
                </h2>
                <span
                  className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {formatAdminRoleLabel(user.role)}
                </span>
                {user.disabled ? (
                  <span
                    className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
                  >
                    Đang khóa
                  </span>
                ) : (
                  <span
                    className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                  >
                    Hoạt động
                  </span>
                )}
              </div>
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text3)' }}>
                @{user.username} · {maskEmailForAdmin(user.email)}
                {user.emailVerified ? ' (đã xác thực)' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer hover:opacity-75 shrink-0"
            style={{ color: 'var(--text3)', backgroundColor: 'var(--bg)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Read-Only Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Privacy Notice */}
          <div
            className="rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-[11px]"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span>
              Chế độ <strong>hồ sơ tổng hợp chỉ đọc</strong>: chỉ hiển thị số liệu cần thiết để hỗ trợ, không tự mở nội dung tin nhắn riêng tư hay ghi chú cá nhân.
            </span>
          </div>

          {/* Subscription & Account Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                <CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Gói dịch vụ &amp; Câu lạc bộ
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Gói hiện tại: <strong style={{ color: 'var(--text)' }}>{formatAdminPlanLabel(user.planTier)}</strong>
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Hạn gói: <strong>{user.planExpiresAt ? formatDateTime(user.planExpiresAt) : 'Không giới hạn / Free'}</strong>
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Đơn vị / CLB: <strong>{user.clubName || 'Tự học cá nhân'}</strong>
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Tài khoản &amp; Bảo mật
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Tạo tài khoản: <strong>{formatDateTime(user.createdAt)}</strong>
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Đăng nhập gần nhất: <strong>{formatDateTime(user.lastLoginAt)}</strong>
              </div>
              <div style={{ color: 'var(--text2)' }}>
                Bảo mật: <strong>{user.totpEnabled ? 'Đã bật 2FA' : 'Mật khẩu / Google'}</strong>
                {user.mustChangePassword ? ' · Yêu cầu đổi mật khẩu' : ''}
              </div>
            </div>
          </div>

          {/* Learning Summary Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Từ vựng đã lưu', value: user.stats.wordsCount.toLocaleString('vi-VN') },
              { label: 'Đề đã nộp', value: user.stats.examsCount.toLocaleString('vi-VN') },
              { label: 'Chuỗi ngày học', value: `${user.stats.streakCount} ngày` },
              { label: 'Dung lượng đồng bộ', value: formatBytes(user.stats.payloadBytes) },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                  {m.label}
                </div>
                <div className="font-sans text-lg font-bold mt-0.5 tabular-nums wn-metric">
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          {/* Classrooms / Clubs */}
          <div
            className="rounded-xl border p-3.5 space-y-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
              <GraduationCap className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              Lớp học &amp; CLB liên quan
            </div>
            {relatedClasses.owned.length === 0 && relatedClasses.enrolled.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Tài khoản này chưa quản lý hoặc tham gia lớp học nào.
              </p>
            ) : (
              <div className="space-y-1.5">
                {relatedClasses.owned.map((c) => (
                  <div
                    key={`own-${c.id}`}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <span className="font-medium">
                      Chủ lớp: <strong>{c.name}</strong> ({c.clubName})
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text3)' }}>
                      {c.joinCode} · {c.activeMembersCount}/{c.seatLimit} ghế
                    </span>
                  </div>
                ))}
                {relatedClasses.enrolled.map((c) => (
                  <div
                    key={`enr-${c.id}`}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <span className="font-medium">
                      Học viên lớp: <strong>{c.name}</strong> ({c.clubName})
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      GV: {c.ownerName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Quota Inspection & Reset */}
          {!quotasForbidden && (
            <div
              className="rounded-xl border p-3.5 space-y-2.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              data-testid="admin-inspector-quota-section"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                  Hạn mức AI Cô My (Quota)
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    disabled={quotasLoading}
                    onClick={() => void loadUserQuotas(user.id)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    {quotasLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    Làm mới
                  </button>
                  <button
                    type="button"
                    disabled={resettingQuota}
                    data-testid="admin-reset-quota-today-btn"
                    onClick={() => setPendingQuotaResetScope('today')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset lượt hôm nay
                  </button>
                  <button
                    type="button"
                    disabled={resettingQuota}
                    data-testid="admin-reset-quota-month-btn"
                    onClick={() => setPendingQuotaResetScope('month')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--red)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset lượt tháng này
                  </button>
                </div>
              </div>

              {quotasError && (
                <div className="text-[11px] font-medium" style={{ color: 'var(--red)' }}>
                  {quotasError}
                </div>
              )}

              {quotasLoading && quotas.length === 0 ? (
                <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text3)' }}>
                  <Loader2 className="w-3 h-3 animate-spin" /> Đang tải thống kê lượt AI...
                </div>
              ) : quotas.length === 0 ? (
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Học viên chưa sử dụng lượt AI nào trong kỳ hiện tại.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {quotas
                    .filter((q) => q.isCurrentPeriod)
                    .concat(quotas.filter((q) => !q.isCurrentPeriod).slice(0, 4))
                    .map((q) => {
                      const periodTag =
                        q.periodKey === quotaDayKey ||
                        q.periodKey === `util:${quotaDayKey}` ||
                        q.periodKey === `ytai:${quotaDayKey}`
                          ? 'Hôm nay'
                          : q.periodKey === quotaMonthKey
                            ? 'Tháng này'
                            : q.periodKey;
                      return (
                        <div
                          key={`${q.periodKey}:${q.metric}`}
                          className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{QUOTA_BUCKET_LABELS[q.bucket]}</div>
                            <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                              {periodTag}
                            </div>
                          </div>
                          <span className="font-bold tabular-nums shrink-0" style={{ color: 'var(--accent-text)' }}>
                            {q.used} lượt
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* User PayOS Order History */}
          {!ordersForbidden && (
            <div
              className="rounded-xl border p-3.5 space-y-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              data-testid="admin-inspector-orders-section"
            >
              <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                <CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Lịch sử đơn hàng PayOS ({userOrders.length})
              </div>
              {userOrders.length === 0 ? (
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Tài khoản này chưa phát sinh đơn hàng thanh toán nào.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {userOrders.slice(0, 12).map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold">#{ord.orderCode}</span>{' '}
                        <span style={{ color: 'var(--text2)' }}>
                          · {formatAdminPlanLabel((ord.planTier as 'free' | 'self_study' | 'pro' | 'club') || 'free')} ({ord.durationDays} ngày)
                        </span>
                        <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                          {formatDateTime(ord.paidAt || ord.createdAt)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold tabular-nums">{formatVnd(ord.finalAmountVnd)}</div>
                        <span
                          className="inline-block px-1.5 py-0.5 rounded-full text-[9.5px] font-bold"
                          style={{
                            backgroundColor:
                              ord.status === 'paid'
                                ? 'var(--green-soft)'
                                : ord.status === 'pending'
                                  ? 'var(--accent-soft)'
                                  : 'var(--bg2)',
                            color:
                              ord.status === 'paid'
                                ? 'var(--green-text)'
                                : ord.status === 'pending'
                                  ? 'var(--accent-text)'
                                  : 'var(--text3)',
                          }}
                        >
                          {ord.status === 'paid'
                            ? 'Đã thanh toán'
                            : ord.status === 'pending'
                              ? 'Chờ CK'
                              : ord.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Devices & Active Sessions (Support / Owner — minimal metadata only) */}
          {canManageDevices && (
            <div
              className="rounded-xl border p-3.5 space-y-2.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              data-testid="admin-inspector-devices-section"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                  <Laptop className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                  Thiết bị &amp; Phiên đăng nhập
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={devicesLoading}
                    data-testid="admin-load-devices-btn"
                    onClick={() => void loadUserDevices(user.id)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    {devicesLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    {devicesLoadedForId === user.id ? 'Làm mới thiết bị' : 'Xem thiết bị đang dùng'}
                  </button>
                  {devicesLoadedForId === user.id && canForceRevoke && devices.length > 0 && (
                    <button
                      type="button"
                      disabled={revokingDevice}
                      data-testid="admin-revoke-all-devices-btn"
                      onClick={() => setPendingDeviceRevoke({ mode: 'all' })}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--red)' }}
                    >
                      <LogOut className="w-3 h-3" />
                      Đăng xuất tất cả
                    </button>
                  )}
                </div>
              </div>

              {devicesError && (
                <div className="text-[11px] font-medium" style={{ color: 'var(--red)' }}>
                  {devicesError}
                </div>
              )}

              {devicesLoadedForId !== user.id ? (
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Bấm <strong>Xem thiết bị đang dùng</strong> để kiểm tra tối thiểu tên trình duyệt, hệ điều hành và thời gian hoạt động (có ghi nhật ký kiểm toán, không xem token/mật khẩu).
                </p>
              ) : (
                <div className="space-y-2">
                  {sessionPolicyNote && (
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {sessionPolicyNote}
                    </p>
                  )}
                  {devices.length === 0 ? (
                    <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      Tài khoản này chưa có thiết bị hoạt động nào được ghi nhận.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {devices.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2 flex-wrap"
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[11.5px] truncate">{d.deviceLabel}</div>
                            <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                              {d.browser} · {d.os} · Hoạt động: {formatDateTime(d.lastActiveAt)}
                            </div>
                          </div>
                          {canForceRevoke && (
                            <button
                              type="button"
                              disabled={revokingDevice}
                              onClick={() => setPendingDeviceRevoke({ mode: 'single', device: d })}
                              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                            >
                              <LogOut className="w-3 h-3" />
                              Đăng xuất máy này
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Recent Audit Trail for this User */}
          <div
            className="rounded-xl border p-3.5 space-y-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
              <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              Dấu vết quản trị gần đây ({relatedAuditLogs.length})
            </div>
            {relatedAuditLogs.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Chưa có bản ghi nhật ký gần đây liên quan tới tài khoản này.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {relatedAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border px-2.5 py-2 flex items-start justify-between gap-2 text-[11px]"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">@{log.actor}</span>{' '}
                      <code
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--accent-text)' }}
                      >
                        {log.action}
                      </code>
                      <div className="mt-0.5" style={{ color: 'var(--text2)' }}>
                        {log.detail}
                      </div>
                    </div>
                    <span className="shrink-0 tabular-nums text-[10px]" style={{ color: 'var(--text3)' }}>
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-2 flex-wrap shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
            Đồng bộ lần cuối: {formatDateTime(user.stats.syncedAt)}
          </span>
          <div className="flex items-center gap-2">
            {canEditUser && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditUser(user);
                }}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <Pencil className="w-3.5 h-3.5" />
                Chỉnh sửa tài khoản
              </button>
            )}
            {canOpenUserData && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUserData(user.id);
                }}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Database className="w-3.5 h-3.5" />
                Mở Dữ liệu JSON
              </button>
            )}
          </div>
        </div>
      </div>

      <AdminReasonConfirmDialog
        open={Boolean(pendingQuotaResetScope)}
        title={
          pendingQuotaResetScope === 'month'
            ? `Reset lượt AI tháng này cho @${user.username}?`
            : `Reset lượt AI hôm nay cho @${user.username}?`
        }
        description={
          pendingQuotaResetScope === 'month'
            ? 'Toàn bộ bộ đếm lượt Cô My / Aoede / Chấm Nói-Viết trong tháng hiện tại của tài khoản này sẽ về 0.'
            : 'Toàn bộ bộ đếm lượt Cô My / Tiện ích / YouTube AI trong ngày hôm nay của tài khoản này sẽ về 0.'
        }
        confirmLabel="Xác nhận reset lượt AI"
        reasonPlaceholder="Ví dụ: Bù lượt do sự cố mạng / hỗ trợ học viên kiểm tra bài..."
        loading={resettingQuota}
        testId="admin-reset-quota-confirm"
        onCancel={() => setPendingQuotaResetScope(null)}
        onConfirm={(reason) => void executeQuotaReset(reason)}
      />

      <AdminReasonConfirmDialog
        open={Boolean(pendingDeviceRevoke)}
        title={
          pendingDeviceRevoke?.mode === 'all'
            ? `Đăng xuất toàn bộ thiết bị của @${user.username}?`
            : `Đăng xuất thiết bị của @${user.username}?`
        }
        description={
          pendingDeviceRevoke?.mode === 'all'
            ? 'Tất cả phiên đang mở trên các máy của tài khoản này sẽ bị kết thúc ở lần tải tiếp theo.'
            : `Thiết bị "${pendingDeviceRevoke?.device.deviceLabel || ''}" sẽ bị đăng xuất khỏi tài khoản này.`
        }
        confirmLabel={
          pendingDeviceRevoke?.mode === 'all' ? 'Đăng xuất tất cả' : 'Đăng xuất thiết bị này'
        }
        reasonPlaceholder="Ví dụ: Học viên báo quên đăng xuất trên máy tính công cộng..."
        loading={revokingDevice}
        testId="admin-revoke-device-confirm"
        onCancel={() => setPendingDeviceRevoke(null)}
        onConfirm={executeDeviceRevoke}
      />
    </div>,
    document.body
  );
}
