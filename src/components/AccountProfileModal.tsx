'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Crown,
  Download,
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
  Trash2,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';
import type {
  AccountPlanSummary,
  PublicAuthUser,
  UserDeviceRecord,
} from '@/lib/auth-db.server';
import { isAnalyticsOptedOut, setAnalyticsOptOut } from '@/lib/observability.client';
import {
  formatSyncClock,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
} from '@/lib/offline-sync-queue';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import {
  PREFERRED_STUDY_MODE_LABELS as PREFERRED_MODE_LABEL,
  PRIORITY_SKILL_FOCUS_LABELS as PRIORITY_SKILL_LABEL,
} from '@/lib/ui-labels-vi';
import { useWordNestStore } from '@/store/useWordNestStore';
import { BillingCheckoutModal } from './BillingCheckoutModal';
import { ConfirmDialog } from './ConfirmDialog';
import { DesktopLegacyQuarantineSection } from './DesktopLegacyQuarantineSection';
import { PersonalGeminiKeyWizard } from './PersonalGeminiKeyWizard';
import { version as APP_VERSION } from '../../package.json';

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
  const [refreshingDevices, setRefreshingDevices] = useState(false);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [pendingRevokeDevice, setPendingRevokeDevice] = useState<DeviceItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Personal data rights (PRIV-06 export & PRIV-02 self-delete/anonymize)
  const [exportingData, setExportingData] = useState(false);
  const [analyticsOptedOut, setAnalyticsOptedOutState] = useState<boolean>(() => isAnalyticsOptedOut());
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // App version & inline update check state
  const [updateCheckStatus, setUpdateCheckStatus] = useState<
    'idle' | 'checking' | 'up-to-date' | 'available' | 'error'
  >('idle');
  const [updateCheckInfo, setUpdateCheckInfo] = useState<{
    currentVersion: string;
    latestVersion?: string;
    message?: string;
  } | null>(null);
  const updateCheckMountedRef = useRef(true);
  useEffect(() => {
    updateCheckMountedRef.current = true;
    return () => {
      updateCheckMountedRef.current = false;
    };
  }, []);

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
      setAnalyticsOptedOutState(isAnalyticsOptedOut());
      setDeleteModalOpen(false);
      setDeleteStep(1);
      setDeleteConfirmText('');
      setDeletePassword('');
      setDeleteConfirmEmail('');
      setDeleteError(null);
      setUpdateCheckStatus('idle');
      setUpdateCheckInfo(null);
    }
  }

  useDialogA11y(open, dialogRef);
  // T3-05: Only close AccountProfileModal on Escape when BillingCheckoutModal child is NOT open
  // (ConfirmDialog & delete-account dialog register above this modal on the LIFO capture-phase useModalEscape stack)
  useModalEscape(open && !checkoutOpen, onClose);
  useModalEscape(deleteModalOpen, () => {
    if (!deletingAccount) setDeleteModalOpen(false);
  });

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

  const handleRefreshDevices = async () => {
    if (refreshingDevices) return;
    setRefreshingDevices(true);
    try {
      const res = await fetch('/api/auth/devices', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        devices?: DeviceItem[];
        maxDevices?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Chưa tải được danh sách thiết bị lúc này.', 'error');
        return;
      }
      if (Array.isArray(data.devices)) setDevices(data.devices);
      if (typeof data.maxDevices === 'number') setMaxDevices(data.maxDevices);
    } catch {
      showToast('Không có kết nối mạng để làm mới danh sách thiết bị.', 'error');
    } finally {
      setRefreshingDevices(false);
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

  const isGoogleLinked = Boolean(user.googleSub);

  const handleExportPersonalData = async () => {
    if (exportingData) return;
    setExportingData(true);
    try {
      const res = await fetch('/api/auth/export', { cache: 'no-store' });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(errData.error || 'Không thể tải xuống dữ liệu cá nhân lúc này.', 'error');
        return;
      }
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const fallbackName = `wordnest-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      const filename = filenameMatch?.[1] || fallbackName;
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      showToast('Đã tải xuống bản sao dữ liệu cá nhân (JSON)!', 'success');
    } catch {
      showToast('Không có kết nối mạng để tải xuống dữ liệu cá nhân.', 'error');
    } finally {
      setExportingData(false);
    }
  };

  const openDeleteAccountDialog = () => {
    setDeleteStep(1);
    setDeleteConfirmText('');
    setDeletePassword('');
    setDeleteConfirmEmail('');
    setDeleteError(null);
    setDeleteModalOpen(true);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletingAccount) return;
    setDeleteError(null);
    const normalizedPhrase = deleteConfirmText.trim().toUpperCase();
    if (normalizedPhrase !== 'XOA TAI KHOAN') {
      setDeleteError('Vui lòng nhập chính xác cụm từ "XOA TAI KHOAN".');
      return;
    }
    if (isGoogleLinked) {
      if (!deleteConfirmEmail.trim()) {
        setDeleteError('Vui lòng nhập địa chỉ email của tài khoản Google để xác nhận.');
        return;
      }
    } else if (!deletePassword) {
      setDeleteError('Vui lòng nhập mật khẩu hiện tại để xác nhận.');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch('/api/auth/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation: normalizedPhrase,
          ...(isGoogleLinked
            ? { confirmEmail: deleteConfirmEmail.trim().toLowerCase() }
            : { password: deletePassword }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setDeleteError(data.error || 'Chưa thể xóa tài khoản lúc này. Vui lòng thử lại.');
        return;
      }
      try {
        window.localStorage.removeItem('wn_share_card_name');
      } catch {
        // ignore storage errors
      }
      setDeleteModalOpen(false);
      onClose();
      showToast(data.message || 'Đã xóa và ẩn danh hóa tài khoản thành công.', 'success');
      window.location.replace(new URL('/', window.location.origin).href);
    } catch {
      setDeleteError('Không có kết nối mạng. Vui lòng thử lại khi kết nối ổn định.');
    } finally {
      setDeletingAccount(false);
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

  const isDesktopApp = typeof window !== 'undefined' && Boolean(window.wordnestDesktop);
  const currentAppVersion = String(APP_VERSION || '3.6.3');

  const handleCheckAppUpdates = async () => {
    if (updateCheckStatus === 'checking') return;
    setUpdateCheckStatus('checking');
    setUpdateCheckInfo(null);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('wordnest:check-updates'));
    }

    try {
      const desktopUpdater =
        typeof window !== 'undefined' ? window.wordnestDesktop?.updater : undefined;
      if (desktopUpdater?.checkForUpdates) {
        const res = await desktopUpdater.checkForUpdates();
        if (!updateCheckMountedRef.current) return;
        const ver = res?.currentVersion || currentAppVersion;
        if (
          res?.status === 'available' ||
          res?.status === 'downloaded' ||
          res?.status === 'downloading' ||
          res?.status === 'installing'
        ) {
          setUpdateCheckStatus('available');
          setUpdateCheckInfo({
            currentVersion: ver,
            latestVersion: res.latestVersion || ver,
          });
        } else if (res?.status === 'error') {
          setUpdateCheckStatus('error');
          setUpdateCheckInfo({
            currentVersion: ver,
            message: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
          });
        } else {
          setUpdateCheckStatus('up-to-date');
          setUpdateCheckInfo({ currentVersion: ver });
        }
        return;
      }

      const res = await fetch('/api/updates?force=1', { cache: 'no-store' });
      if (!updateCheckMountedRef.current) return;
      if (!res.ok) {
        setUpdateCheckStatus('error');
        setUpdateCheckInfo({
          currentVersion: currentAppVersion,
          message: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
        });
        return;
      }
      const data = (await res.json()) as {
        currentVersion?: string;
        latestVersion?: string;
        hasUpdate?: boolean;
      };
      if (!updateCheckMountedRef.current) return;
      const ver = data.currentVersion || currentAppVersion;
      if (data.hasUpdate && data.latestVersion) {
        setUpdateCheckStatus('available');
        setUpdateCheckInfo({
          currentVersion: ver,
          latestVersion: data.latestVersion,
        });
      } else {
        setUpdateCheckStatus('up-to-date');
        setUpdateCheckInfo({ currentVersion: ver });
      }
    } catch {
      if (!updateCheckMountedRef.current) return;
      setUpdateCheckStatus('error');
      setUpdateCheckInfo({
        currentVersion: currentAppVersion,
        message: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.',
      });
    }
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
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={onClose}
            aria-label="Đóng hộp thoại tài khoản"
            data-testid="close-account-profile-btn"
            className="shrink-0"
            style={{ backgroundColor: 'var(--bg2)' }}
          >
            <X className="w-4 h-4" />
          </Button>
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
                        {(() => {
                          const expMs = resolvedExpiresAt ? Date.parse(resolvedExpiresAt) : NaN;
                          const isExpiredPaid = resolvedTier === 'free' && Number.isFinite(expMs);
                          if (isExpiredPaid) {
                            return `Gói trả phí đã hết hạn ngày ${new Date(expMs).toLocaleDateString('vi-VN')} · Toàn bộ từ vựng & lịch sử làm bài của bạn vẫn được giữ nguyên. Gia hạn để mở khóa lại 14 bộ đề & Cô My Pro.`;
                          }
                          if (resolvedExpiresAt) {
                            return `Hạn sử dụng: ${new Date(resolvedExpiresAt).toLocaleDateString('vi-VN')}`;
                          }
                          return resolvedTier === 'free'
                            ? 'Gói Trải Nghiệm miễn phí · Mở bộ đề mẫu TOEIC 450–550 & tối đa 100 từ trong sổ ôn tập'
                            : 'Đang mở khóa đầy đủ 14 Bộ Đề TOEIC Thực Chiến (2.800 câu) & 2.000+ từ vựng';
                        })()}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      data-testid="profile-open-checkout-btn"
                      onClick={() => setCheckoutOpen(true)}
                    >
                      Nâng cấp / Mã CLB
                    </Button>
                    <ButtonLink
                      href="/bang-gia"
                      onClick={onClose}
                      variant="secondary"
                      size="sm"
                      style={{
                        backgroundColor: 'var(--bg2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      Xem bảng giá →
                    </ButtonLink>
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
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        data-testid="profile-quota-retry-btn"
                        onClick={handleRetryLoadProfile}
                        leftIcon={<RefreshCw className="w-3 h-3" />}
                        className="shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Thử lại
                      </Button>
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
            <ButtonLink
              href="/giao-vien"
              onClick={onClose}
              variant="secondary"
              size="md"
              className="shrink-0 text-xs"
              style={{
                backgroundColor: 'var(--bg)',
                color: 'var(--accent-text)',
              }}
            >
              <span>
                {user.role === 'teacher' || user.role === 'club_leader' || user.role === 'admin'
                  ? 'Mở Cổng Giáo viên →'
                  : 'Nhập mã lớp →'}
              </span>
            </ButtonLink>
          </section>

          {/* 4. App Version & Updates */}
          <section
            data-testid="profile-app-version-card"
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--card)', color: 'var(--accent)' }}
                >
                  <Sparkles className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text)' }}>
                      Phiên bản ứng dụng &amp; Cập nhật
                    </span>
                    <span
                      data-testid="profile-app-version-badge"
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      v{updateCheckInfo?.currentVersion || currentAppVersion}
                    </span>
                  </div>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text3)' }}>
                    {isDesktopApp
                      ? 'WordNest bản máy tính · Dữ liệu học tập luôn được giữ nguyên khi cập nhật.'
                      : 'WordNest trên trình duyệt · Kiểm tra phiên bản mới nhất bất cứ lúc nào.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  data-testid="btn-check-updates-profile"
                  disabled={updateCheckStatus === 'checking'}
                  loading={updateCheckStatus === 'checking'}
                  onClick={() => void handleCheckAppUpdates()}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {updateCheckStatus === 'checking' ? 'Đang kiểm tra...' : 'Kiểm tra cập nhật'}
                </Button>
              </div>
            </div>

            {updateCheckStatus === 'up-to-date' && (
              <div
                role="status"
                data-testid="profile-update-status-uptodate"
                className="rounded-xl px-3 py-2 border flex items-center gap-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--green-soft)',
                  borderColor: 'var(--green-border)',
                  color: 'var(--green-text)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Bạn đang dùng phiên bản mới nhất (v{updateCheckInfo?.currentVersion || currentAppVersion}).
                </span>
              </div>
            )}

            {updateCheckStatus === 'available' && updateCheckInfo?.latestVersion && (
              <div
                role="status"
                data-testid="profile-update-status-available"
                className="rounded-xl px-3 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                  Đã có WordNest v{updateCheckInfo.latestVersion} mới!
                </span>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(new Event('wordnest:check-updates'));
                    }
                  }}
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                >
                  Xem &amp; cập nhật lên v{updateCheckInfo.latestVersion}
                </Button>
              </div>
            )}

            {updateCheckStatus === 'error' && (
              <div
                role="alert"
                data-testid="profile-update-status-error"
                className="rounded-xl px-3 py-2 border flex items-center gap-2 text-xs"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--gold)' }} />
                <span>
                  {updateCheckInfo?.message ||
                    'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.'}
                </span>
              </div>
            )}

            {!isDesktopApp && (
              <div
                className="pt-2 border-t flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Muốn học ổn định, mở nhanh ngay trên màn hình máy tính?
                </span>
                <ButtonLink
                  href="/tai-ung-dung"
                  onClick={onClose}
                  variant="ghost"
                  size="sm"
                  data-testid="profile-download-desktop-link"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  className="shrink-0 text-xs font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Tải bản cài đặt cho máy tính
                </ButtonLink>
              </div>
            )}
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
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  data-testid="profile-save-name-btn"
                  disabled={!canSaveName}
                  loading={savingName}
                  leftIcon={<Check className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  Lưu tên
                </Button>
              </div>
              {nameFeedback && (
                <p
                  data-testid="profile-name-feedback"
                  role={nameFeedback.type === 'ok' ? 'status' : 'alert'}
                  className="text-xs font-medium"
                  style={{ color: nameFeedback.type === 'ok' ? 'var(--green-text)' : 'var(--red-text)' }}
                >
                  {nameFeedback.text}
                </p>
              )}
            </form>

            <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="profile-toggle-password-btn"
                onClick={() => {
                  setShowPasswordForm((v) => !v);
                  setPasswordFeedback(null);
                }}
                leftIcon={<KeyRound className="w-3.5 h-3.5" />}
                className="px-2 hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                {showPasswordForm ? 'Ẩn khung đổi mật khẩu' : 'Đổi mật khẩu đăng nhập'}
              </Button>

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
                    aria-label="Mật khẩu hiện tại"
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
                      aria-label="Mật khẩu mới"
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
                      aria-label="Nhập lại mật khẩu mới"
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
                      role={passwordFeedback.type === 'ok' ? 'status' : 'alert'}
                      className="text-xs font-medium"
                      style={{ color: passwordFeedback.type === 'ok' ? 'var(--green-text)' : 'var(--red-text)' }}
                    >
                      {passwordFeedback.text}
                    </p>
                  )}
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={savingPassword}
                    >
                      Cập nhật mật khẩu
                    </Button>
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Thiết bị đang đăng nhập
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      devices.length >= maxDevices ? 'var(--amber-soft)' : 'var(--bg2)',
                    color:
                      devices.length >= maxDevices ? 'var(--amber-text)' : 'var(--text2)',
                  }}
                >
                  {devices.length || 1} / {maxDevices} thiết bị
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="profile-refresh-devices-btn"
                  disabled={!isOnline || refreshingDevices}
                  loading={refreshingDevices}
                  onClick={() => void handleRefreshDevices()}
                  leftIcon={<RefreshCw className="w-3 h-3" />}
                  className="px-2 h-7 text-[11px]"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Làm mới
                </Button>
              </div>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
              Mỗi tài khoản hỗ trợ đăng nhập đồng thời tối đa {maxDevices} thiết bị (ví dụ: 1 máy tính + 1 điện thoại) để bảo vệ tiến độ học.
            </p>
            {devices.length >= maxDevices && (
              <div
                data-testid="profile-devices-limit-hint"
                className="rounded-xl border px-3 py-2 text-[11.5px] leading-snug"
                style={{
                  backgroundColor: 'var(--amber-soft)',
                  borderColor: 'var(--amber-border)',
                  color: 'var(--amber-text)',
                }}
              >
                Tài khoản đã dùng đủ {maxDevices}/{maxDevices} thiết bị. Nếu muốn đăng nhập thêm máy mới, hãy bấm <strong>&ldquo;Đăng xuất máy này&rdquo;</strong> ở một thiết bị cũ bên dưới để nhường chỗ ngay lập tức.
              </div>
            )}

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
                            {dev.browser && dev.os && dev.deviceLabel !== `${dev.browser} · ${dev.os}`
                              ? `${dev.browser} · ${dev.os} · `
                              : ''}
                            Hoạt động: {formatDeviceTime(dev.lastActiveAt)}
                          </div>
                        </div>
                      </div>

                      {!dev.isCurrent && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-testid="revoke-other-device-btn"
                          loading={revokingDeviceId === dev.id}
                          onClick={() => setPendingRevokeDevice(dev)}
                          className="shrink-0"
                          style={{
                            backgroundColor: 'var(--red-soft)',
                            borderColor: 'var(--red-border)',
                            color: 'var(--red-text)',
                          }}
                        >
                          {revokingDeviceId === dev.id ? 'Đang thoát...' : 'Đăng xuất máy này'}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Personal Data Rights (PRIV-06 export & PRIV-02 delete/anonymize) */}
          <section
            data-testid="profile-privacy-rights-section"
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Quyền dữ liệu cá nhân (Luật 91/2025 &amp; NĐ 13)
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              Bạn có quyền tải xuống bản sao dữ liệu cá nhân hoặc yêu cầu xóa &amp; ẩn danh hóa tài khoản bất cứ lúc nào theo{' '}
              <a
                href="/chinh-sach-bao-mat"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
                style={{ color: 'var(--accent-text)' }}
              >
                Chính sách bảo mật
              </a>
              .
            </p>
            <label
              htmlFor="profile-analytics-opt-out"
              data-testid="profile-analytics-privacy-toggle"
              className="flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs leading-relaxed cursor-pointer"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <span className="min-w-0 space-y-1">
                <span className="flex flex-wrap items-center gap-2">
                  <strong style={{ color: 'var(--text)' }}>
                    Chia sẻ dữ liệu cải thiện ứng dụng (ẩn danh)
                  </strong>
                  <span
                    className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: analyticsOptedOut ? 'var(--bg2)' : 'var(--green-soft)',
                      color: analyticsOptedOut ? 'var(--text3)' : 'var(--green-text)',
                    }}
                  >
                    {analyticsOptedOut ? 'Đang tắt · Riêng tư' : 'Đang bật · Ẩn danh'}
                  </span>
                </span>
                <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                  Chỉ ghi nhận tốc độ tải trang và nút bấm ẩn danh — không bao giờ ghi email, mật khẩu hay dữ liệu cá nhân. Tự động tôn trọng Do Not Track / Global Privacy Control của trình duyệt.
                </span>
              </span>
              <span className="relative inline-flex items-center shrink-0 mt-0.5">
                <input
                  id="profile-analytics-opt-out"
                  data-testid="profile-analytics-opt-out-checkbox"
                  type="checkbox"
                  role="switch"
                  aria-checked={!analyticsOptedOut}
                  checked={!analyticsOptedOut}
                  onChange={(e) => {
                    const shareEnabled = e.target.checked;
                    setAnalyticsOptOut(!shareEnabled);
                    const effectiveOptOut = isAnalyticsOptedOut();
                    setAnalyticsOptedOutState(effectiveOptOut);
                    showToast(
                      !shareEnabled
                        ? 'Đã tắt chia sẻ dữ liệu cải thiện ứng dụng ẩn danh.'
                        : effectiveOptOut
                          ? 'Đã lưu lựa chọn; trình duyệt của bạn vẫn đang bật Do Not Track / Global Privacy Control.'
                          : 'Đã bật chia sẻ dữ liệu cải thiện ứng dụng ẩn danh.',
                      'default'
                    );
                  }}
                  className="sr-only peer"
                />
                <span
                  aria-hidden="true"
                  className="w-10 h-6 rounded-full transition-colors flex items-center px-0.5"
                  style={{
                    backgroundColor: !analyticsOptedOut ? 'var(--accent)' : 'var(--border2)',
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full bg-white shadow-xs transition-transform"
                    style={{
                      transform: !analyticsOptedOut ? 'translateX(16px)' : 'translateX(0px)',
                    }}
                  />
                </span>
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <Button
                type="button"
                variant="secondary"
                size="md"
                data-testid="profile-export-data-btn"
                loading={exportingData}
                onClick={() => void handleExportPersonalData()}
                leftIcon={<Download className="w-3.5 h-3.5" />}
                style={{ backgroundColor: 'var(--bg)' }}
              >
                {exportingData
                  ? 'Đang tạo tệp JSON...'
                  : 'Tải xuống bản sao dữ liệu cá nhân (JSON)'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                data-testid="profile-open-delete-account-btn"
                onClick={openDeleteAccountDialog}
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                style={{
                  backgroundColor: 'var(--red-soft)',
                  borderColor: 'var(--red-border)',
                  color: 'var(--red-text)',
                }}
              >
                Yêu cầu xóa vĩnh viễn tài khoản
              </Button>
            </div>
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
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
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
                >
                  Đổi mục tiêu &amp; cách học
                </Button>
                {!placementProfile && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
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
                  >
                    Làm test đầu vào 3 phút
                  </Button>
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
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="profile-sync-now-btn"
                disabled={!isOnline || syncState === 'syncing'}
                loading={syncState === 'syncing'}
                onClick={onSyncNow}
                leftIcon={
                  syncState === 'synced_recently' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )
                }
                style={{ color: 'var(--accent-text)' }}
              >
                Đồng bộ ngay
              </Button>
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
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              onClose();
              onLogout();
            }}
            leftIcon={<LogOut className="w-3.5 h-3.5" />}
            style={{
              backgroundColor: 'var(--red-soft)',
              borderColor: 'var(--red-border)',
              color: 'var(--red-text)',
            }}
          >
            Đăng xuất tài khoản
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onClose}
          >
            Xong
          </Button>
        </div>
      </div>
      </div>

      {checkoutOpen && (
        <BillingCheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          onActivated={() => {
            setProfileReloadTick((v) => v + 1);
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

      {deleteModalOpen && (
        <div
          className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-dialog-title"
          data-testid="delete-account-dialog"
          onClick={() => {
            if (!deletingAccount) setDeleteModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--red-border)',
              color: 'var(--text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
                >
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="delete-account-dialog-title" className="text-base font-bold">
                    {deleteStep === 1
                      ? 'Xóa vĩnh viễn tài khoản?'
                      : 'Xác nhận danh tính & xóa'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    Bước {deleteStep} / 2 · Không thể hoàn tác
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={deletingAccount}
                aria-label="Đóng hộp thoại xóa tài khoản"
                onClick={() => setDeleteModalOpen(false)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {deleteStep === 1 ? (
              <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                <div
                  className="rounded-2xl border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--red-soft)', borderColor: 'var(--red-border)' }}
                >
                  <p className="font-semibold" style={{ color: 'var(--red-text)' }}>
                    Trước khi tiếp tục, vui lòng lưu ý:
                  </p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Thông tin cá nhân (tên hiển thị, email, liên kết Google, thiết bị đăng nhập) và toàn bộ dữ liệu học tập sẽ bị <strong>xóa/ẩn danh ngay lập tức</strong>.
                    </li>
                    <li>
                      Bạn sẽ không thể đăng nhập lại hoặc khôi phục tài khoản, từ vựng FSRS và lịch sử làm bài.
                    </li>
                    <li>
                      Chứng từ giao dịch thanh toán PayOS (nếu có) đã được ẩn danh hoàn toàn và được lưu trữ theo <strong>Luật Kế toán (10 năm)</strong>.
                    </li>
                  </ul>
                </div>
                <p>
                  Mẹo: Bạn nên tải bản sao dữ liệu JSON trước khi xóa tài khoản nếu muốn giữ lại lịch sử học của mình.
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setDeleteModalOpen(false)}
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    data-testid="delete-account-next-step-btn"
                    onClick={() => setDeleteStep(2)}
                    style={{
                      backgroundColor: 'var(--red-soft)',
                      borderColor: 'var(--red-border)',
                      color: 'var(--red-text)',
                    }}
                  >
                    Tôi hiểu, tiếp tục xác nhận
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleDeleteAccount} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="wn-delete-confirm-phrase"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text2)' }}
                  >
                    Nhập chính xác cụm từ <code className="font-mono font-bold">XOA TAI KHOAN</code>
                  </label>
                  <input
                    id="wn-delete-confirm-phrase"
                    data-testid="delete-account-confirm-text"
                    type="text"
                    autoComplete="off"
                    value={deleteConfirmText}
                    onChange={(e) => {
                      setDeleteConfirmText(e.target.value);
                      if (deleteError) setDeleteError(null);
                    }}
                    placeholder="XOA TAI KHOAN"
                    className="w-full h-11 px-3.5 rounded-xl border text-sm font-mono uppercase outline-none"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  />
                </div>

                {isGoogleLinked ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wn-delete-confirm-email"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Nhập địa chỉ email của tài khoản Google này để xác nhận
                    </label>
                    <input
                      id="wn-delete-confirm-email"
                      data-testid="delete-account-email-input"
                      type="email"
                      autoComplete="email"
                      value={deleteConfirmEmail}
                      onChange={(e) => {
                        setDeleteConfirmEmail(e.target.value);
                        if (deleteError) setDeleteError(null);
                      }}
                      placeholder={user.email || 'email@gmail.com'}
                      className="w-full h-11 px-3.5 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wn-delete-confirm-password"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Nhập mật khẩu hiện tại để xác nhận
                    </label>
                    <input
                      id="wn-delete-confirm-password"
                      data-testid="delete-account-password-input"
                      type="password"
                      autoComplete="current-password"
                      value={deletePassword}
                      onChange={(e) => {
                        setDeletePassword(e.target.value);
                        if (deleteError) setDeleteError(null);
                      }}
                      placeholder="Nhập mật khẩu hiện tại"
                      className="w-full h-11 px-3.5 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>
                )}

                {deleteError && (
                  <p
                    role="alert"
                    data-testid="delete-account-error"
                    className="text-xs font-medium"
                    style={{ color: 'var(--red-text)' }}
                  >
                    {deleteError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={deletingAccount}
                    onClick={() => {
                      setDeleteStep(1);
                      setDeleteError(null);
                    }}
                  >
                    ← Quay lại
                  </Button>
                  <Button
                    type="submit"
                    variant="outline"
                    size="md"
                    loading={deletingAccount}
                    disabled={
                      deletingAccount ||
                      deleteConfirmText.trim().toUpperCase() !== 'XOA TAI KHOAN' ||
                      (isGoogleLinked ? !deleteConfirmEmail.trim() : !deletePassword)
                    }
                    data-testid="delete-account-submit-btn"
                    style={{
                      backgroundColor: 'var(--red-soft)',
                      borderColor: 'var(--red-border)',
                      color: 'var(--red-text)',
                    }}
                  >
                    {deletingAccount ? 'Đang xóa & ẩn danh...' : 'Xác nhận xóa vĩnh viễn'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
