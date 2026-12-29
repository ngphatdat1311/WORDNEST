'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Crown,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Moon,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AccountPlanSummary,
  PublicAuthUser,
  UserDeviceRecord,
} from '@/lib/auth-db.server';
import {
  formatSyncClock,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
} from '@/lib/offline-sync-queue';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { PreferredStudyMode, PrioritySkillFocus } from '@/types/wordnest';
import { BillingCheckoutModal } from './BillingCheckoutModal';
import { ConfirmDialog } from './ConfirmDialog';
import { DesktopLegacyQuarantineSection } from './DesktopLegacyQuarantineSection';
import { PersonalGeminiKeyWizard } from './PersonalGeminiKeyWizard';

type AccountModalTab = 'plan' | 'security' | 'study' | 'advanced';

function getRoleSubtitle(role: PublicAuthUser['role']): string {
  switch (role) {
    case 'admin':
      return 'Quản trị viên';
    case 'teacher':
      return 'Giáo viên';
    case 'club_leader':
      return 'Chủ nhiệm CLB';
    default:
      return 'Tài khoản học viên';
  }
}

interface DeviceItem extends UserDeviceRecord {
  isCurrent?: boolean;
}

interface AccountProfileModalProps {
  open: boolean;
  user: PublicAuthUser;
  isOnline: boolean;
  syncState: OfflineSyncVisualState;
  syncMeta: OfflineSyncMeta;
  onClose: () => void;
  onUserUpdated: (user: PublicAuthUser) => void;
  onEditLearningPlan?: (startAtTest?: boolean) => void;
  onSyncNow: () => void;
  onLogout: () => void;
}

const DAILY_GOAL_PRESETS = [10, 15, 20, 30, 50];

const PREFERRED_MODE_LABEL: Record<PreferredStudyMode, string> = {
  guided_journey: 'Học theo Hành trình từng bước',
  direct_exam: 'Vào luyện đề TOEIC trực tiếp',
  balanced: 'Kết hợp linh hoạt',
};

const PRIORITY_SKILL_LABEL: Record<PrioritySkillFocus, string> = {
  all_round: 'Tổng hợp đều',
  listening: 'Nghe hiểu',
  vocab: 'Từ vựng',
  grammar_reading: 'Ngữ pháp & Đọc',
};

function formatDeviceTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Vừa hoạt động';
  const diffMin = Math.floor((Date.now() - dt.getTime()) / 60_000);
  if (diffMin < 2) return 'Đang hoạt động';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  return dt.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isMobileDevice(os: string): boolean {
  return /iPhone|iPad|Android/i.test(os);
}

export function AccountProfileModal({
  open,
  user,
  isOnline,
  syncState,
  syncMeta,
  onClose,
  onUserUpdated,
  onEditLearningPlan,
  onSyncNow,
  onLogout,
}: AccountProfileModalProps) {
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const setDailyGoal = useWordNestStore((s) => s.setDailyGoal);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const dailyMinutes = useWordNestStore((s) => s.dailyMinutes);
  const learningPreferences = useWordNestStore((s) => s.learningPreferences);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const theme = useWordNestStore((s) => s.theme);
  const toggleTheme = useWordNestStore((s) => s.toggleTheme);
  const showToast = useWordNestStore((s) => s.showToast);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [profileReloadTick, setProfileReloadTick] = useState(0);
  const [plan, setPlan] = useState<AccountPlanSummary | null>(null);
  const [voiceQuota, setVoiceQuota] = useState<{ aoedeUsed: number; aoedeLimit: number } | null>(null);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [maxDevices, setMaxDevices] = useState(2);

  // Display name editor
  const [displayName, setDisplayName] = useState(user.displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);

  // Password change form
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revealPasswords, setRevealPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Active modal tab & Device revoke confirmation
  const [activeTab, setActiveTab] = useState<AccountModalTab>('plan');
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [pendingRevokeDevice, setPendingRevokeDevice] = useState<DeviceItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setLoadingProfile(true);
      setProfileError(false);
      setDisplayName(user.displayName);
      setActiveTab('plan');
      setPendingRevokeDevice(null);
    }
  }

  useDialogA11y(open, dialogRef);
  // T3-05: Only close AccountProfileModal on Escape when BillingCheckoutModal child is NOT open
  // (ConfirmDialog also registers on the LIFO capture-phase useModalEscape stack above this modal)
  useModalEscape(open && !checkoutOpen, onClose);

  useEffect(() => {
    if (!open) return;
    let active = true;

    void fetch('/api/auth/profile', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          ok?: boolean;
          user?: PublicAuthUser;
          plan?: AccountPlanSummary;
          voiceQuota?: { aoedeUsed: number; aoedeLimit: number };
          devices?: DeviceItem[];
          maxDevices?: number;
        };
      })
      .then((data) => {
        if (!active) return;
        if (!data?.ok) {
          setProfileError(true);
          return;
        }
        setProfileError(false);
        if (data.plan) setPlan(data.plan);
        if (data.voiceQuota) setVoiceQuota(data.voiceQuota);
        if (Array.isArray(data.devices)) setDevices(data.devices);
        if (typeof data.maxDevices === 'number') setMaxDevices(data.maxDevices);
      })
      .catch(() => {
        // Offline / network failure: never spoof Pro quota, mark error cleanly
        if (active) setProfileError(true);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [open, profileReloadTick]);

  if (!open || typeof document === 'undefined') return null;

  const trimmedName = displayName.trim();
  const canSaveName =
    trimmedName.length >= 2 && trimmedName.length <= 60 && trimmedName !== user.displayName && !savingName;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveName) return;
    setSavingName(true);
    setNameFeedback(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: trimmedName }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: PublicAuthUser;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.user) {
        setNameFeedback({ type: 'err', text: data.error || 'Chưa lưu được tên hiển thị.' });
        return;
      }
      onUserUpdated(data.user);
      try {
        window.localStorage.setItem('wn_share_card_name', data.user.displayName);
      } catch {
        // ignore storage errors
      }
      setNameFeedback({ type: 'ok', text: 'Đã cập nhật tên hiển thị thành công!' });
      showToast(`Đã đổi tên hiển thị thành "${data.user.displayName}"`, 'success');
    } catch {
      setNameFeedback({
        type: 'err',
        text: 'Không có kết nối mạng. Vui lòng thử lại khi có Wi-Fi/4G.',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!currentPassword) {
      setPasswordFeedback({ type: 'err', text: 'Vui lòng nhập mật khẩu hiện tại.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'err', text: 'Mật khẩu mới cần ít nhất 6 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'err', text: 'Mật khẩu nhập lại chưa khớp.' });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: PublicAuthUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPasswordFeedback({ type: 'err', text: data.error || 'Chưa đổi được mật khẩu.' });
        return;
      }
      if (data.user) onUserUpdated(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'ok',
        text: data.message || 'Đã đổi mật khẩu thành công!',
      });
      showToast('Đã đổi mật khẩu tài khoản thành công!', 'success');
    } catch {
      setPasswordFeedback({
        type: 'err',
        text: 'Không có kết nối mạng. Vui lòng thử lại khi kết nối ổn định.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    setRevokingDeviceId(deviceId);
    try {
      const res = await fetch('/api/auth/devices', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devices?: DeviceItem[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Chưa thể đăng xuất thiết bị kia.', 'error');
        return;
      }
      if (Array.isArray(data.devices)) {
        setDevices(data.devices);
      } else {
        setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      }
      showToast('Đã đăng xuất thiết bị kia khỏi tài khoản!', 'success');
      setPendingRevokeDevice(null);
    } catch {
      showToast('Không có kết nối mạng để đăng xuất thiết bị kia.', 'error');
    } finally {
      setRevokingDeviceId(null);
    }
  };

  // T3-05: Never hardcode fallback to Gia Sư Pro / 600/600 when entitlements are loading or offline
  const fallbackTier = resolveEffectivePlanTier(user);
  const fallbackEntitlement = getPlanEntitlements(fallbackTier);
  const resolvedTier = plan?.tier || fallbackEntitlement.tier;
  const resolvedLabel = plan?.label || fallbackEntitlement.label;
  const resolvedBadge = plan?.badgeText || fallbackEntitlement.badgeText;
  const resolvedExpiresAt = plan?.expiresAt || user.planExpiresAt || null;
  const resolvedCanUsePersonalKey = plan
    ? plan.canUsePersonalKey
    : fallbackEntitlement.canUsePersonalGeminiKey;
  const remainingQuota = plan ? Math.max(0, plan.tutorQuotaLimit - plan.tutorQuotaUsed) : null;
  const quotaPct =
    plan && plan.tutorQuotaLimit > 0 && remainingQuota !== null
      ? Math.min(100, Math.round((remainingQuota / plan.tutorQuotaLimit) * 100))
      : 0;
  const handleRetryLoadProfile = () => {
    setLoadingProfile(true);
    setProfileError(false);
    setProfileReloadTick((v) => v + 1);
  };

  return createPortal(
    <>
      <div
        className="fixed inset-0 m-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-profile-title"
        data-testid="account-profile-modal"
      >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border2)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="shrink-0 px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl border flex items-center justify-center text-base font-bold shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
            >
              {(user.displayName || user.username || 'H').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 id="account-profile-title" className="text-base sm:text-lg font-bold truncate">
                Hồ sơ &amp; Cài đặt tài khoản
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                <p className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                  @{user.username} · {getRoleSubtitle(user.role)}
                </p>
                <button
                  type="button"
                  data-testid="copy-profile-username-btn"
                  onClick={() => {
                    const handle = `@${user.username}`;
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(handle).then(() => {
                        setCopiedHandle(true);
                        showToast(`Đã sao chép mã kết bạn ${handle}`, 'success');
                        window.setTimeout(() => setCopiedHandle(false), 1800);
                      });
                    }
                  }}
                  title="Sao chép mã WordNest để chia sẻ kết bạn"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-85 shrink-0"
                  style={{
                    backgroundColor: 'var(--bg2)',
                    borderColor: 'var(--border)',
                    color: copiedHandle ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {copiedHandle ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHandle ? 'Đã chép' : 'Chép mã'}</span>
                </button>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tài khoản"
            data-testid="close-account-profile-btn"
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80 shrink-0"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sticky 4-Tab Navigation Bar */}
        <div
          role="tablist"
          aria-label="Danh mục cài đặt tài khoản"
          data-testid="account-profile-tabs"
          className="shrink-0 px-4 sm:px-6 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            borderColor: 'var(--border)',
          }}
        >
          {(
            [
              { id: 'plan', label: 'Gói & Hạn mức', icon: Crown },
              { id: 'security', label: 'Tài khoản & Bảo mật', icon: ShieldCheck },
              { id: 'study', label: 'Học tập & Đồng bộ', icon: Target },
              { id: 'advanced', label: 'Nâng cao', icon: Settings2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`account-tab-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--accent)' : 'var(--card)',
                  borderColor: isActive ? 'var(--accent)' : 'var(--border)',
                  color: isActive ? '#fff' : 'var(--text2)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* TAB 1: Plan & Cô My Quota + Classroom Shortcut */}
          {activeTab === 'plan' && (
          <>
          {/* 1. Plan & Cô My Quota */}
          <section
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            {loadingProfile && !plan ? (
              <div data-testid="profile-plan-skeleton" className="space-y-3 animate-pulse">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                    <div
                      className="w-9 h-9 rounded-xl shrink-0"
                      style={{ backgroundColor: 'var(--bg2)' }}
                    />
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-36 rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                        <div className="h-4 w-12 rounded-full" style={{ backgroundColor: 'var(--bg2)' }} />
                      </div>
                      <div className="h-3 w-56 max-w-full rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-28 rounded-xl" style={{ backgroundColor: 'var(--bg2)' }} />
                    <div className="h-8 w-24 rounded-xl" style={{ backgroundColor: 'var(--bg2)' }} />
                  </div>
                </div>
                <div
                  className="rounded-xl p-3 border space-y-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3.5 w-44 rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                    <div className="h-3.5 w-24 rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                  </div>
                  <div className="h-2 w-full rounded-full" style={{ backgroundColor: 'var(--bg2)' }} />
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      <Crown className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold" data-testid="profile-plan-label">
                          {resolvedLabel}
                        </span>
                        <span
                          data-testid="profile-plan-badge"
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor:
                              resolvedTier === 'free' ? 'var(--bg2)' : 'var(--green-soft)',
                            color:
                              resolvedTier === 'free' ? 'var(--text2)' : 'var(--green-text)',
                          }}
                        >
                          {resolvedBadge}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                        {resolvedExpiresAt
                          ? `Hạn sử dụng: ${new Date(resolvedExpiresAt).toLocaleDateString('vi-VN')}`
                          : resolvedTier === 'free'
                            ? 'Gói Trải Nghiệm miễn phí · Mở bộ đề mẫu TOEIC 450–550 & tối đa 100 từ trong sổ ôn tập'
                            : 'Đang mở khóa đầy đủ 12 Bộ Đề TOEIC Thực Chiến (2.400 câu) & 2.000+ từ vựng'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="profile-open-checkout-btn"
                      onClick={() => setCheckoutOpen(true)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-xl text-white transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Nâng cấp / Mã CLB
                    </button>
                    <Link
                      href="/bang-gia"
                      onClick={onClose}
                      className="text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--bg2)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      Xem bảng giá →
                    </Link>
                  </div>
                </div>

                <div
                  className="rounded-xl p-3 border space-y-1.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  {user.role === 'admin' ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text2)' }}>
                          <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                          Lượt hỏi Gia sư 1-1 Cô My còn lại
                        </span>
                        <span className="font-bold tabular-nums shrink-0" style={{ color: 'var(--accent-text)' }}>
                          Không giới hạn
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: '100%', backgroundColor: 'var(--green)' }}
                        />
                      </div>
                    </>
                  ) : plan && remainingQuota !== null ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text2)' }}>
                          <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                          Lượt hỏi Gia sư 1-1 Cô My còn lại
                        </span>
                        <span
                          data-testid="profile-quota-value"
                          className="font-bold tabular-nums shrink-0"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          {remainingQuota} / {plan.tutorQuotaLimit} lượt/{plan.tutorQuotaPeriod}
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${quotaPct}%`,
                            backgroundColor: 'var(--green)',
                          }}
                        />
                      </div>
                      {voiceQuota && (plan.tier === 'pro' || plan.tier === 'club') && (
                        <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                          Giọng Aoede cao cấp: đã dùng {Math.min(voiceQuota.aoedeUsed, voiceQuota.aoedeLimit)} / {voiceQuota.aoedeLimit} lượt (sau {voiceQuota.aoedeLimit} lượt tự chuyển mượt sang giọng Hoài My không gián đoạn).
                        </p>
                      )}
                    </>
                  ) : (
                    <div
                      data-testid="profile-quota-error"
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--gold)' }} />
                        <div className="space-y-0.5">
                          <div className="font-semibold" style={{ color: 'var(--text)' }}>
                            {profileError || !isOnline
                              ? 'Không thể tải hạn mức AI lúc này'
                              : 'Chưa có dữ liệu hạn mức AI'}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                            Hạn mức mặc định gói {fallbackEntitlement.shortLabel}:{' '}
                            {fallbackEntitlement.tutorQuotaLimit} lượt/{fallbackEntitlement.tutorQuotaPeriod}.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="profile-quota-retry-btn"
                        onClick={handleRetryLoadProfile}
                        className="px-3 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 shrink-0"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border2)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        <RefreshCw className="w-3 h-3" />
                        Thử lại
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* 3. Classroom & Club Portal Shortcut */}
          <section
            data-testid="profile-classroom-portal-card"
            className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <GraduationCap className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text)' }}>
                  {user.role === 'teacher' || user.role === 'club_leader' || user.role === 'admin'
                    ? 'Cổng Quản lý Lớp học & CLB'
                    : 'Tham gia Lớp học / CLB'}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {user.role === 'teacher' || user.role === 'club_leader' || user.role === 'admin'
                    ? 'Tạo mã lớp 6 ký tự, nhập danh sách CSV, giao bài tập tuần và theo dõi tiến độ lớp.'
                    : 'Nhập mã lớp 6 ký tự từ giáo viên hoặc Ban Chủ Nhiệm CLB để vào lớp học chung.'}
                </p>
              </div>
            </div>
            <Link
              href="/giao-vien"
              onClick={onClose}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
            >
              <span>
                {user.role === 'teacher' || user.role === 'club_leader' || user.role === 'admin'
                  ? 'Mở Cổng Giáo viên →'
                  : 'Nhập mã lớp →'}
              </span>
            </Link>
          </section>
          </>
          )}

          {/* TAB 2: Profile, Password & Active Devices */}
          {activeTab === 'security' && (
          <>
          {/* 2. Profile & Password */}
          <section
            className="rounded-2xl border p-4 sm:p-5 space-y-4"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <User className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Thông tin cá nhân &amp; Bảo mật
            </div>

            <form onSubmit={handleSaveName} className="space-y-2">
              <label htmlFor="profile-display-name" className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                Tên hiển thị (hiện trên góc màn hình &amp; Thẻ Chứng Nhận thành tích)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="profile-display-name"
                  data-testid="profile-display-name-input"
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setNameFeedback(null);
                  }}
                  maxLength={60}
                  placeholder="Nhập tên bạn muốn hiển thị..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="submit"
                  data-testid="profile-save-name-btn"
                  disabled={!canSaveName}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {savingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Lưu tên
                </button>
              </div>
              {nameFeedback && (
                <p
                  data-testid="profile-name-feedback"
                  className="text-xs font-medium"
                  style={{ color: nameFeedback.type === 'ok' ? 'var(--green-text)' : 'var(--red)' }}
                >
                  {nameFeedback.text}
                </p>
              )}
            </form>

            <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                data-testid="profile-toggle-password-btn"
                onClick={() => {
                  setShowPasswordForm((v) => !v);
                  setPasswordFeedback(null);
                }}
                className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showPasswordForm ? 'Ẩn khung đổi mật khẩu' : 'Đổi mật khẩu đăng nhập'}
              </button>

              {showPasswordForm && (
                <form
                  onSubmit={handleSavePassword}
                  className="mt-3 p-3.5 rounded-2xl border space-y-2.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                      Đổi mật khẩu mới (tối thiểu 6 ký tự)
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealPasswords((v) => !v)}
                      className="text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      style={{ color: 'var(--text3)' }}
                    >
                      {revealPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {revealPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    </button>
                  </div>
                  <input
                    type={revealPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Mật khẩu hiện tại"
                    autoComplete="current-password"
                    className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type={revealPasswords ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mật khẩu mới"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                    <input
                      type={revealPasswords ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>
                  {passwordFeedback && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: passwordFeedback.type === 'ok' ? 'var(--green-text)' : 'var(--red)' }}
                    >
                      {passwordFeedback.text}
                    </p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Cập nhật mật khẩu
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* 3. Active Devices (Max 2) */}
          <section
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Thiết bị đang đăng nhập
              </div>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                {devices.length || 1} / {maxDevices} thiết bị
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
              Mỗi tài khoản hỗ trợ đăng nhập đồng thời tối đa {maxDevices} thiết bị (ví dụ: 1 máy tính + 1 điện thoại) để bảo vệ tiến độ học.
            </p>

            {loadingProfile ? (
              <div className="space-y-2 animate-pulse" aria-label="Đang tải danh sách thiết bị">
                <div
                  className="rounded-xl border px-3.5 py-3 flex items-center gap-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="w-8 h-8 rounded-xl shrink-0" style={{ backgroundColor: 'var(--bg2)' }} />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-36 rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                    <div className="h-3 w-24 rounded-lg" style={{ backgroundColor: 'var(--bg2)' }} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2" data-testid="profile-devices-list">
                {(devices.length > 0
                  ? devices
                  : [
                      {
                        id: 'current-offline',
                        userId: user.id,
                        deviceLabel: 'Thiết bị hiện tại',
                        browser: 'Trình duyệt',
                        os: 'Máy hiện tại',
                        lastActiveAt: new Date().toISOString(),
                        createdAt: new Date().toISOString(),
                        isCurrent: true,
                      },
                    ]
                ).map((dev) => {
                  const Mobile = isMobileDevice(dev.os);
                  return (
                    <div
                      key={dev.id}
                      data-testid="profile-device-row"
                      className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: dev.isCurrent ? 'var(--green-border)' : 'var(--border)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: dev.isCurrent ? 'var(--green-soft)' : 'var(--bg2)',
                            color: dev.isCurrent ? 'var(--green-text)' : 'var(--text2)',
                          }}
                        >
                          {Mobile ? <Smartphone className="w-4 h-4" /> : <Laptop className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-[13px] font-semibold truncate">{dev.deviceLabel}</span>
                            {dev.isCurrent && (
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                              >
                                Thiết bị này
                              </span>
                            )}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                            Hoạt động: {formatDeviceTime(dev.lastActiveAt)}
                          </div>
                        </div>
                      </div>

                      {!dev.isCurrent && (
                        <button
                          type="button"
                          data-testid="revoke-other-device-btn"
                          disabled={revokingDeviceId === dev.id}
                          onClick={() => setPendingRevokeDevice(dev)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50 shrink-0"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border2)',
                            color: 'var(--red)',
                          }}
                        >
                          {revokingDeviceId === dev.id ? 'Đang thoát...' : 'Đăng xuất thiết bị kia'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          </>
          )}

          {/* TAB 3: Study Preferences & Offline Sync */}
          {activeTab === 'study' && (
          <>
          {/* 4. Study Preferences & Offline Sync */}
          <section
            className="rounded-2xl border p-4 sm:p-5 space-y-4"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Tùy chỉnh học tập &amp; Đồng bộ dữ liệu
            </div>

            {/* Learning Plan & Starting Point Card */}
            <div
              data-testid="profile-learning-plan-card"
              className="rounded-2xl border p-3.5 sm:p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Compass className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold">
                      Lộ trình &amp; Điểm bắt đầu của bạn
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      WordNest dùng thiết lập này để gợi ý bài học và đề thi phù hợp nhất.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div
                  className="rounded-xl border px-3 py-2"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                    Mục tiêu hiện tại
                  </div>
                  <div className="font-semibold mt-0.5">
                    {STUDY_GOAL_TRACK_MAP[studyGoalTrack]?.shortTitle || 'TOEIC 550+'}
                  </div>
                </div>
                <div
                  className="rounded-xl border px-3 py-2"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                    Cách học ưu tiên
                  </div>
                  <div className="font-semibold mt-0.5">
                    {PREFERRED_MODE_LABEL[learningPreferences?.preferredMode ?? 'balanced']}
                  </div>
                </div>
                <div
                  className="rounded-xl border px-3 py-2"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                    Kỹ năng ưu tiên
                  </div>
                  <div className="font-semibold mt-0.5">
                    {PRIORITY_SKILL_LABEL[learningPreferences?.prioritySkill ?? 'all_round']}
                  </div>
                </div>
                <div
                  className="rounded-xl border px-3 py-2"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                    Quỹ thời gian &amp; Kiểm tra đầu vào
                  </div>
                  <div className="font-semibold mt-0.5">
                    {dailyMinutes} phút/ngày ·{' '}
                    {placementProfile ? placementProfile.estimatedCefr : 'Chưa làm test 3 phút'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="profile-edit-learning-plan-btn"
                  onClick={() => {
                    if (onEditLearningPlan) {
                      onEditLearningPlan(false);
                      return;
                    }
                    onClose();
                    window.dispatchEvent(
                      new CustomEvent('wordnest:open-onboarding', {
                        detail: { startAtTest: false },
                      })
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Đổi mục tiêu &amp; cách học
                </button>
                {!placementProfile && (
                  <button
                    type="button"
                    data-testid="profile-start-placement-btn"
                    onClick={() => {
                      if (onEditLearningPlan) {
                        onEditLearningPlan(true);
                        return;
                      }
                      onClose();
                      window.dispatchEvent(
                        new CustomEvent('wordnest:open-onboarding', {
                          detail: { startAtTest: true },
                        })
                      );
                    }}
                    className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    Làm test đầu vào 3 phút
                  </button>
                )}
              </div>
            </div>

            {/* Daily Goal */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--text2)' }}>
                  Mục tiêu ôn thẻ từ mỗi ngày
                </span>
                <span className="font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {dailyGoal} từ / ngày
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {DAILY_GOAL_PRESETS.map((val) => {
                  const active = dailyGoal === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      data-testid={`profile-goal-${val}`}
                      onClick={() => {
                        setDailyGoal(val);
                        showToast(`Đã đặt mục tiêu mới: ${val} từ mỗi ngày!`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {val} từ
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                Chế độ giao diện đọc bài
              </span>
              <div
                className="inline-flex rounded-xl border p-1 gap-1"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  data-testid="profile-theme-light"
                  onClick={() => {
                    if (theme !== 'light') toggleTheme();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: theme === 'light' ? 'var(--card)' : 'transparent',
                    color: theme === 'light' ? 'var(--accent-text)' : 'var(--text3)',
                  }}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Sáng (Giấy ấm)
                </button>
                <button
                  type="button"
                  data-testid="profile-theme-dark"
                  onClick={() => {
                    if (theme !== 'dark') toggleTheme();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: theme === 'dark' ? 'var(--card)' : 'transparent',
                    color: theme === 'dark' ? 'var(--accent-text)' : 'var(--text3)',
                  }}
                >
                  <Moon className="w-3.5 h-3.5" />
                  Tối (Dịu mắt)
                </button>
              </div>
            </div>

            {/* Sync status row */}
            <div
              className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2 text-xs">
                {!isOnline ? (
                  <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--gold)' }} />
                ) : syncState === 'syncing' ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" style={{ color: 'var(--accent-text)' }} />
                ) : (
                  <Cloud className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
                )}
                <div>
                  <div className="font-semibold">
                    {!isOnline
                      ? 'Đang học ngoại tuyến (lưu an toàn trên máy)'
                      : syncState === 'syncing'
                        ? 'Đang đồng bộ lên đám mây...'
                        : 'Đồng bộ đám mây đang bật'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    Lần đồng bộ gần nhất: {formatSyncClock(syncMeta.lastSyncedAt)}
                    {syncMeta.pendingMutations > 0 ? ` · ${syncMeta.pendingMutations} thay đổi chờ gửi` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="profile-sync-now-btn"
                disabled={!isOnline || syncState === 'syncing'}
                onClick={onSyncNow}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                {syncState === 'syncing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : syncState === 'synced_recently' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Đồng bộ ngay
              </button>
            </div>
          </section>
          </>
          )}

          {/* TAB 4: Advanced Settings (Personal Gemini Key & Desktop Quarantine) */}
          {activeTab === 'advanced' && (
          <>
          {/* 5. Optional Personal Gemini Key Setup */}
          <PersonalGeminiKeyWizard canUsePersonalKey={resolvedCanUsePersonalKey} defaultCollapsed={false} />

          <DesktopLegacyQuarantineSection
            open={open}
            currentUsername={user.username}
            onToast={showToast}
          />
          </>
          )}
        </div>

        {/* Footer */}
        <div
          className="shrink-0 px-5 sm:px-6 py-3.5 border-t flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--red)',
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            Đăng xuất tài khoản
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Xong
          </button>
        </div>
      </div>
      </div>

      {checkoutOpen && (
        <BillingCheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          onActivated={() => {
            void fetch('/api/auth/me', { cache: 'no-store' })
              .then(async (r) => (r.ok ? r.json() : null))
              .then((d: { user?: PublicAuthUser } | null) => {
                if (d?.user) onUserUpdated(d.user);
              })
              .catch(() => {});
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingRevokeDevice)}
        testId="confirm-revoke-device-dialog"
        variant="danger"
        title="Đăng xuất thiết bị từ xa?"
        description="Thiết bị này sẽ bị ngắt phiên đăng nhập ngay lập tức và cần đăng nhập lại nếu muốn tiếp tục sử dụng WordNest."
        details={
          pendingRevokeDevice ? (
            <div className="space-y-1">
              <div className="font-semibold" style={{ color: 'var(--text)' }}>
                {pendingRevokeDevice.deviceLabel}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Hoạt động gần nhất: {formatDeviceTime(pendingRevokeDevice.lastActiveAt)}
              </div>
            </div>
          ) : undefined
        }
        confirmLabel="Xác nhận đăng xuất"
        cancelLabel="Giữ nguyên"
        loading={Boolean(pendingRevokeDevice && revokingDeviceId === pendingRevokeDevice.id)}
        onConfirm={() => {
          if (pendingRevokeDevice) {
            void handleRevokeDevice(pendingRevokeDevice.id);
          }
        }}
        onCancel={() => setPendingRevokeDevice(null)}
      />
    </>,
    document.body
  );
}
