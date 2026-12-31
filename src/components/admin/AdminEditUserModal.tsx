'use client';

import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CreditCard, Loader2, Save, Shield, UserCog, X } from 'lucide-react';
import {
  ADMIN_SCOPE_META,
  ALL_ADMIN_SCOPES,
  resolveEffectiveAdminScopes,
  type AdminScope,
} from '@/lib/admin-rbac';
import type { PlanTier, PublicAuthUser, UserRole } from '@/lib/auth-db.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { broadcastAdminLiveSync } from './admin-live-sync';

interface AdminEditUserModalProps {
  user: PublicAuthUser;
  isSelf: boolean;
  isOwner?: boolean;
  canManageEducatorRole?: boolean;
  canManageBilling?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  showToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

const PLAN_LABELS: Record<PlanTier, string> = {
  free: 'Trải Nghiệm (Miễn phí)',
  self_study: 'Tự Học (149k/năm)',
  pro: 'Gia Sư Pro (69k/tháng)',
  club: 'Lớp Học / CLB',
};

const QUICK_DURATION_DAYS = [7, 30, 90, 180, 365] as const;

function formatShortExpiry(iso: string | null | undefined): string {
  if (!iso) return 'Không có hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function makePlanIdempotencyKey(userId: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `wn_idem_plan_${crypto.randomUUID()}`;
  }
  return `wn_idem_plan_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function AdminEditUserModal({
  user,
  isSelf,
  isOwner = false,
  canManageEducatorRole = false,
  canManageBilling,
  onClose,
  onSaved,
  showToast,
}: AdminEditUserModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(true, dialogRef);
  useModalEscape(true, onClose);

  const effectiveCanManageBilling = canManageBilling ?? isOwner;
  const showPlanSection =
    (effectiveCanManageBilling || isOwner) && (isOwner || user.role !== 'admin' || isSelf);

  const initialScopes = useMemo<AdminScope[]>(
    () => (user.role === 'admin' ? resolveEffectiveAdminScopes(user) : ['support']),
    [user]
  );

  const [displayName, setDisplayName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email || '');
  const [emailVerified, setEmailVerified] = useState(Boolean(user.emailVerified));
  const [resetTwoFactor, setResetTwoFactor] = useState(false);
  const [role, setRole] = useState<UserRole>(user.role);
  const [disabled, setDisabled] = useState(Boolean(user.disabled));
  const [mustChangePassword, setMustChangePassword] = useState(Boolean(user.mustChangePassword));
  const [newPassword, setNewPassword] = useState('');
  const [adminScopes, setAdminScopes] = useState<AdminScope[]>(initialScopes);

  // Plan management state
  const currentPlanTier: PlanTier = user.planTier || 'free';
  const [planTier, setPlanTier] = useState<PlanTier>(currentPlanTier);
  const [updatePlanExplicit, setUpdatePlanExplicit] = useState(false);
  const [durationDays, setDurationDays] = useState<number>(30);
  const [planMode, setPlanMode] = useState<'set' | 'extend'>('set');
  const [clubName, setClubName] = useState<string>(user.clubName || '');
  const [planReason, setPlanReason] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planTierChanged = planTier !== currentPlanTier;
  const wantsPlanUpdate = showPlanSection && (planTierChanged || updatePlanExplicit);

  const toggleScope = (scope: AdminScope) => {
    setAdminScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((s) => s !== scope)
        : ALL_ADMIN_SCOPES.filter((s) => s === scope || prev.includes(s))
    );
  };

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

    if (wantsPlanUpdate) {
      if (planTier !== 'free') {
        const parsedDays = Number(durationDays);
        if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
          setError('Số ngày hiệu lực phải nằm trong khoảng 1 đến 3650 ngày.');
          return;
        }
      }
      if (planReason.trim().length < 5) {
        setError('Vui lòng nhập lý do cập nhật gói tài khoản (tối thiểu 5 ký tự).');
        return;
      }
    }

    const showScopesSection = isOwner && role === 'admin' && !isSelf;
    const normalizedInitialScopes =
      user.role === 'admin' ? resolveEffectiveAdminScopes(user) : [];
    const scopesChanged =
      showScopesSection &&
      (adminScopes.length !== normalizedInitialScopes.length ||
        adminScopes.some((s, idx) => s !== normalizedInitialScopes[idx]));

    const accountFieldChanged =
      displayName.trim() !== user.displayName ||
      email.trim().toLowerCase() !== (user.email || '').trim().toLowerCase() ||
      (isOwner && emailVerified !== Boolean(user.emailVerified)) ||
      (isOwner && resetTwoFactor) ||
      mustChangePassword !== Boolean(user.mustChangePassword) ||
      (!isSelf && (role !== user.role || disabled !== Boolean(user.disabled))) ||
      Boolean(newPassword) ||
      scopesChanged;

    setSaving(true);
    try {
      let didUpdateAccount = false;
      let planMessage = '';

      if (accountFieldChanged || !wantsPlanUpdate) {
        const payload: Record<string, unknown> = {
          displayName: displayName.trim(),
          mustChangePassword,
        };
        if (email.trim().toLowerCase() !== (user.email || '').trim().toLowerCase()) {
          payload.email = email.trim() || null;
        }
        if (isOwner && emailVerified !== Boolean(user.emailVerified)) {
          payload.emailVerified = emailVerified;
        }
        if (isOwner && resetTwoFactor) {
          payload.resetTwoFactor = true;
        }
        if (!isSelf) {
          payload.role = role;
          payload.disabled = disabled;
        }
        if (newPassword) {
          payload.newPassword = newPassword;
        }
        if (showScopesSection) {
          payload.adminScopes = adminScopes;
        }

        const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Không thể cập nhật tài khoản.');
        didUpdateAccount = true;
      }

      if (wantsPlanUpdate) {
        const idempotencyKey = makePlanIdempotencyKey(user.id);
        const planBody: Record<string, unknown> = {
          planTier,
          mode: planMode,
          reason: planReason.trim(),
          idempotencyKey,
        };
        if (planTier !== 'free') {
          planBody.durationDays = Math.round(Number(durationDays));
        }
        if (planTier === 'club' && clubName.trim()) {
          planBody.clubName = clubName.trim();
        }

        const planRes = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/plan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(planBody),
        });
        const planData = (await planRes.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (!planRes.ok || !planData.ok) {
          throw new Error(planData.error || 'Không thể cập nhật gói tài khoản.');
        }
        planMessage = planData.message || `Đã cập nhật gói ${PLAN_LABELS[planTier]} cho @${user.username}.`;
      }

      if (wantsPlanUpdate && didUpdateAccount) {
        showToast(`Đã cập nhật tài khoản và gói học cho @${user.username}.`, 'success');
      } else if (wantsPlanUpdate) {
        showToast(planMessage, 'success');
      } else {
        showToast(`Đã cập nhật thông tin tài khoản @${user.username}.`, 'success');
      }

      broadcastAdminLiveSync('all', 'edit-user-modal');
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
      aria-labelledby="admin-edit-user-title"
      data-testid="admin-edit-user-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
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
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h2 id="admin-edit-user-title" className="font-sans tracking-tight text-lg font-bold leading-tight">
                Chỉnh sửa tài khoản @{user.username}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Cập nhật tên, phân quyền, gói tài khoản, trạng thái và mật khẩu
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

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">
              Địa chỉ Email <span className="font-normal opacity-70">(hỗ trợ sửa email sai chính tả)</span>
            </label>
            <input
              type="email"
              data-testid="edit-user-email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hocvien@example.com (để trống để gỡ email)"
              className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
            {isOwner && (
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="edit-user-email-verified"
                    checked={emailVerified}
                    onChange={(e) => setEmailVerified(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-[var(--accent)] cursor-pointer"
                  />
                  <span style={{ color: 'var(--text2)' }}>Đã xác thực Email</span>
                </label>
                {user.totpEnabled && !isSelf && (
                  <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      data-testid="edit-user-reset-2fa"
                      checked={resetTwoFactor}
                      onChange={(e) => setResetTwoFactor(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-[var(--red)] cursor-pointer"
                    />
                    <span className="font-semibold" style={{ color: 'var(--red)' }}>
                      Gỡ 2FA khẩn cấp (khi mất thiết bị)
                    </span>
                  </label>
                )}
              </div>
            )}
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

          {/* Admin Scopes Matrix (Owner editing another Admin) */}
          {isOwner && role === 'admin' && !isSelf && (
            <div
              data-testid="edit-user-admin-scopes"
              className="rounded-xl border p-3.5 space-y-2.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Shield className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Phân quyền quản trị chi tiết (Admin Scopes)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_ADMIN_SCOPES.map((scope) => {
                  const meta = ADMIN_SCOPE_META[scope];
                  const checked = adminScopes.includes(scope);
                  return (
                    <label
                      key={scope}
                      className="flex items-start gap-2 rounded-lg border px-2.5 py-2 cursor-pointer select-none text-[11px]"
                      style={{
                        backgroundColor: checked ? 'var(--accent-soft)' : 'var(--card)',
                        borderColor: checked ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScope(scope)}
                        className="w-3.5 h-3.5 mt-0.5 rounded accent-[var(--accent)] cursor-pointer shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold leading-tight" style={{ color: 'var(--text)' }}>
                          {meta.label}
                        </span>
                        <span className="block text-[10px] leading-snug mt-0.5" style={{ color: 'var(--text3)' }}>
                          {meta.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Direct User Plan Management Section */}
          {showPlanSection && (
            <div
              data-testid="edit-user-plan-section"
              className="rounded-xl border p-3.5 space-y-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Gói tài khoản (Plan)
                </div>
                <span
                  className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: currentPlanTier === 'free' ? 'var(--bg2)' : 'var(--accent-soft)',
                    color: currentPlanTier === 'free' ? 'var(--text2)' : 'var(--accent-text)',
                  }}
                >
                  Đang dùng: {PLAN_LABELS[currentPlanTier]}
                  {currentPlanTier !== 'free' && user.planExpiresAt
                    ? ` · Hết hạn ${formatShortExpiry(user.planExpiresAt)}`
                    : ''}
                </span>
              </div>

              <div className="space-y-2">
                <select
                  data-testid="edit-user-plan-tier"
                  aria-label="Chọn gói tài khoản"
                  value={planTier}
                  onChange={(e) => {
                    const nextTier = e.target.value as PlanTier;
                    setPlanTier(nextTier);
                    if (nextTier === currentPlanTier) {
                      setUpdatePlanExplicit(false);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border text-xs font-medium outline-none"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <option value="free">Trải Nghiệm (Miễn phí)</option>
                  <option value="self_study">Tự Học (149k/năm)</option>
                  <option value="pro">Gia Sư Pro (69k/tháng)</option>
                  <option value="club">Lớp Học / CLB</option>
                </select>

                {!planTierChanged && planTier !== 'free' && (
                  <label className="flex items-center gap-2 text-[11.5px] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={updatePlanExplicit}
                      onChange={(e) => setUpdatePlanExplicit(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-[var(--accent)] cursor-pointer"
                    />
                    <span style={{ color: 'var(--text2)' }}>
                      Gia hạn / Chỉnh hạn gói hiện tại
                    </span>
                  </label>
                )}
              </div>

              {wantsPlanUpdate && planTier !== 'free' && (
                <div className="space-y-2.5 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                        Thời hạn áp dụng (ngày)
                      </label>
                      <div className="flex items-center gap-1 flex-wrap justify-end">
                        {QUICK_DURATION_DAYS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDurationDays(d)}
                            className="px-2 py-0.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: durationDays === d ? 'var(--accent-soft)' : 'var(--card)',
                              borderColor: durationDays === d ? 'var(--accent)' : 'var(--border)',
                              color: durationDays === d ? 'var(--accent-text)' : 'var(--text2)',
                            }}
                          >
                            {d} ngày
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      data-testid="edit-user-plan-days"
                      min={1}
                      max={3650}
                      value={durationDays}
                      onChange={(e) => setDurationDays(Number(e.target.value) || 1)}
                      className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPlanMode('set')}
                      className="h-9 px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: planMode === 'set' ? 'var(--accent-soft)' : 'var(--card)',
                        borderColor: planMode === 'set' ? 'var(--accent)' : 'var(--border)',
                        color: planMode === 'set' ? 'var(--accent-text)' : 'var(--text2)',
                      }}
                    >
                      Đặt hạn từ hôm nay
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanMode('extend')}
                      className="h-9 px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: planMode === 'extend' ? 'var(--accent-soft)' : 'var(--card)',
                        borderColor: planMode === 'extend' ? 'var(--accent)' : 'var(--border)',
                        color: planMode === 'extend' ? 'var(--accent-text)' : 'var(--text2)',
                      }}
                    >
                      Cộng dồn hạn cũ
                    </button>
                  </div>

                  {planTier === 'club' && (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                        Tên Lớp Học / CLB <span className="font-normal opacity-70">(tùy chọn)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={clubName}
                        onChange={(e) => setClubName(e.target.value)}
                        placeholder="VD: CLB Tiếng Anh Bách Khoa"
                        className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      />
                    </div>
                  )}
                </div>
              )}

              {wantsPlanUpdate && (
                <div className="space-y-1">
                  <label
                    htmlFor="edit-user-plan-reason"
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text)' }}
                  >
                    Lý do thay đổi gói <span style={{ color: 'var(--red)' }}>*</span>
                  </label>
                  <input
                    id="edit-user-plan-reason"
                    type="text"
                    data-testid="edit-user-plan-reason"
                    required
                    minLength={5}
                    maxLength={200}
                    value={planReason}
                    onChange={(e) => setPlanReason(e.target.value)}
                    placeholder="Nâng cấp Pro hỗ trợ học viên / Tặng gói Founders"
                    className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
              )}
            </div>
          )}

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
