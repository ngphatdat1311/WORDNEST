'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Coins,
  FileJson,
  KeyRound,
  LayoutDashboard,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wand2,
} from 'lucide-react';
import {
  ADMIN_SCOPE_META,
  canAccessAdminSection,
  hasAdminScope,
  isAdminOwner,
  resolveEffectiveAdminScopes,
} from '@/lib/admin-rbac';
import { formatBytes } from '@/lib/format';
import type { PublicAiKey } from '@/lib/gemini-key-pool.server';
import type { AdminTelemetrySummary } from '@/lib/telemetry.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import { AdminGlobalSearchModal } from './admin/AdminGlobalSearchModal';
import { subscribeAdminLiveSync, useAdminLivePolling } from './admin/admin-live-sync';
import { AdminShellChrome, type AdminSidebarGroup } from './admin/AdminShellChrome';
import {
  AdminCreateUserModal,
  AdminResetPasswordModal,
} from './admin/AdminUserAccountModals';
import { ToastBanner } from './ui/ToastBanner';
import {
  fetchAdminOpsSnapshot,
  SECTION_META,
  type AdminOpsSnapshot,
  type AdminOverviewData,
  type AdminPortalShellProps,
  type AdminSection,
  type AdminUserRow,
  type SystemHealthData,
} from './admin/tabs/admin-types';

function formatSyncClock(date = new Date()): string {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function AdminPanelLoading() {
  return (
    <div
      className="py-16 flex flex-col items-center justify-center gap-2.5"
      style={{ color: 'var(--text3)' }}
    >
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
      <span className="text-xs font-medium">Đang tải phân khu quản trị...</span>
    </div>
  );
}

// Lazy-load admin domain tabs & modals so AdminPortalShell remains slim and fast
const AdminAiPromptPanel = dynamic(
  () => import('./admin/AdminAiPromptPanel').then((m) => ({ default: m.AdminAiPromptPanel })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminCommercialCockpit = dynamic(
  () =>
    import('./admin/AdminCommercialCockpit').then((m) => ({
      default: m.AdminCommercialCockpit,
    })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminEditUserModal = dynamic(
  () => import('./admin/AdminEditUserModal').then((m) => ({ default: m.AdminEditUserModal })),
  { ssr: false }
);
const AdminTwoFactorModal = dynamic(
  () => import('./admin/AdminTwoFactorModal').then((m) => ({ default: m.AdminTwoFactorModal })),
  { ssr: false }
);
const AdminUserInspectorModal = dynamic(
  () =>
    import('./admin/tabs/AdminUserInspectorModal').then((m) => ({
      default: m.AdminUserInspectorModal,
    })),
  { ssr: false }
);
const AdminOverviewTab = dynamic(
  () => import('./admin/tabs/AdminOverviewTab').then((m) => ({ default: m.AdminOverviewTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminUsersTab = dynamic(
  () => import('./admin/tabs/AdminUsersTab').then((m) => ({ default: m.AdminUsersTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminAiKeysTab = dynamic(
  () => import('./admin/tabs/AdminAiKeysTab').then((m) => ({ default: m.AdminAiKeysTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminTelemetryTab = dynamic(
  () => import('./admin/tabs/AdminTelemetryTab').then((m) => ({ default: m.AdminTelemetryTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminDatabaseTab = dynamic(
  () => import('./admin/tabs/AdminDatabaseTab').then((m) => ({ default: m.AdminDatabaseTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminSystemConfigTab = dynamic(
  () =>
    import('./admin/tabs/AdminSystemConfigTab').then((m) => ({
      default: m.AdminSystemConfigTab,
    })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const AdminSystemTab = dynamic(
  () => import('./admin/tabs/AdminSystemTab').then((m) => ({ default: m.AdminSystemTab })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);
const ChatView = dynamic(
  () => import('./ChatView').then((m) => ({ default: m.ChatView })),
  { ssr: false, loading: () => <AdminPanelLoading /> }
);

export function AdminPortalShell({
  currentUser,
  theme,
  onToggleTheme,
  onLogout,
  onEnterLearnerMode,
}: AdminPortalShellProps) {
  const showToast = useWordNestStore((s) => s.showToast);
  const toast = useWordNestStore((s) => s.toast);

  const [section, setSection] = useState<AdminSection>(() => {
    try {
      const saved = typeof window !== 'undefined' ? (window.sessionStorage.getItem('wn_admin_section_v1') as AdminSection | null) : null;
      return saved && saved in SECTION_META && canAccessAdminSection(currentUser, saved) ? saved : 'overview';
    } catch { return 'overview'; }
  });
  useEffect(() => { try { window.sessionStorage.setItem('wn_admin_section_v1', section); } catch {} }, [section]);
  const [navTarget, setNavTarget] = useState<{
    commercialTab?: 'revenue' | 'coupons' | 'feedback' | 'waitlist';
    orderFilter?: 'all' | 'paid' | 'pending';
    userStatus?: 'all' | 'active' | 'disabled';
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [aiKeys, setAiKeys] = useState<PublicAiKey[]>([]);
  const [telemetry, setTelemetry] = useState<AdminTelemetrySummary | null>(null);
  const [opsSnapshot, setOpsSnapshot] = useState<AdminOpsSnapshot | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [liveMaintenanceOn, setLiveMaintenanceOn] = useState(false);
  const [liveBannerOn, setLiveBannerOn] = useState(false);
  const [liveAutoSync, setLiveAutoSync] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [manualSyncing, setManualSyncing] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    fetch('/api/system-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { maintenanceMode?: { enabled?: boolean }; systemBanner?: { enabled?: boolean } } | null) => {
        if (!d) return;
        setLiveMaintenanceOn(Boolean(d.maintenanceMode?.enabled));
        setLiveBannerOn(Boolean(d.systemBanner?.enabled));
      })
      .catch(() => {});
  }, []);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [inspectTarget, setInspectTarget] = useState<AdminUserRow | null>(null);

  // Create account modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const createUserDialogRef = useRef<HTMLDivElement | null>(null);
  const resetPasswordDialogRef = useRef<HTMLDivElement | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'learner' | 'admin'>('learner');
  const [creating, setCreating] = useState(false);

  // Edit user & Reset password & 2FA modals
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  useDialogA11y(showCreateModal, createUserDialogRef);
  useModalEscape(showCreateModal, () => setShowCreateModal(false));
  useDialogA11y(Boolean(resetTarget), resetPasswordDialogRef);
  useModalEscape(Boolean(resetTarget), () => setResetTarget(null));
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetting, setResetting] = useState(false);
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);

  const isOwner = useMemo(() => isAdminOwner(currentUser), [currentUser]);
  const canViewAiKeys = useMemo(() => hasAdminScope(currentUser, 'sys_ops'), [currentUser]);
  const canViewTelemetry = useMemo(() => hasAdminScope(currentUser, ['sys_ops', 'billing_ops']), [currentUser]);
  const canSupportUsers = useMemo(() => hasAdminScope(currentUser, 'support'), [currentUser]);
  const canOpenUserData = useMemo(() => hasAdminScope(currentUser, ['support', 'sys_ops']), [currentUser]);
  const canViewBilling = useMemo(() => hasAdminScope(currentUser, 'billing_ops'), [currentUser]);
  const canViewContent = useMemo(() => hasAdminScope(currentUser, 'content_ops'), [currentUser]);
  const canManageClasses = useMemo(() => hasAdminScope(currentUser, 'class_ops'), [currentUser]);
  const canViewChatReports = useMemo(() => hasAdminScope(currentUser, ['support', 'class_ops', 'content_ops']), [currentUser]);
  const canViewUsers = useMemo(() => hasAdminScope(currentUser, ['support', 'class_ops', 'billing_ops']), [currentUser]);
  const canViewAuditLogs = useMemo(() => hasAdminScope(currentUser, ['sys_ops', 'support', 'owner']), [currentUser]);
  const scopeSummaryLabel = useMemo(() => {
    const scopes = resolveEffectiveAdminScopes(currentUser);
    return scopes.includes('owner')
      ? 'Chủ hệ thống'
      : scopes.map((s) => ADMIN_SCOPE_META[s]?.shortLabel || s).join(' · ') || 'Hạn chế';
  }, [currentUser]);
  const opsFetchFlags = useMemo(
    () => ({ canCommercial: canViewBilling || canViewContent, canChatReports: canViewChatReports, canClasses: canManageClasses }),
    [canViewBilling, canViewContent, canViewChatReports, canManageClasses]
  );

  const fetchAdminBundle = useCallback(async () => {
    const [ovRes, hlRes, keyRes, telRes, ops] = await Promise.all([
      fetch('/api/admin/overview', { cache: 'no-store' }),
      fetch('/api/admin/system-health', { cache: 'no-store' }),
      canViewAiKeys ? fetch('/api/admin/ai-keys', { cache: 'no-store' }) : Promise.resolve(null),
      canViewTelemetry
        ? fetch('/api/admin/telemetry', { cache: 'no-store' })
        : Promise.resolve(null),
      fetchAdminOpsSnapshot(opsFetchFlags),
    ]);
    const ovData = (await ovRes.json()) as AdminOverviewData & { error?: string };
    if (!ovRes.ok) throw new Error(ovData.error || 'Không thể tải dữ liệu Admin.');
    const hlData = hlRes.ok ? ((await hlRes.json()) as SystemHealthData) : null;
    const kd = keyRes && keyRes.ok ? ((await keyRes.json()) as { keys?: PublicAiKey[] }) : null;
    const telData = telRes && telRes.ok ? ((await telRes.json()) as AdminTelemetrySummary) : null;
    return { ovData, hlData, keys: Array.isArray(kd?.keys) ? kd.keys : null, telData, ops };
  }, [canViewAiKeys, canViewTelemetry, opsFetchFlags]);

  const applyAdminBundle = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchAdminBundle>>) => {
      setOverview(bundle.ovData);
      setOpsSnapshot(bundle.ops);
      const firstLearner =
        bundle.ovData.users.find((u) => u.role === 'learner') || bundle.ovData.users[0];
      setSelectedUserId((prev) => prev || firstLearner?.id || '');
      if (bundle.hlData) setHealth(bundle.hlData);
      if (bundle.keys) setAiKeys(bundle.keys);
      if (bundle.telData) setTelemetry(bundle.telData);
    },
    []
  );

  const refreshAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true;
      if (!silent) {
        setLoading(true);
        setCheckingHealth(true);
      }
      try {
        applyAdminBundle(await fetchAdminBundle());
        setLastSyncedAt(formatSyncClock());
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'Lỗi tải hệ thống quản trị.', 'error');
        }
      } finally {
        if (!silent) {
          setLoading(false);
          setCheckingHealth(false);
        }
      }
    },
    [applyAdminBundle, fetchAdminBundle, showToast]
  );

  useAdminLivePolling({
    enabled: liveAutoSync,
    intervalMs: 15_000,
    onPoll: () => refreshAll({ silent: true }),
  });

  useEffect(() => {
    return subscribeAdminLiveSync(() => {
      void refreshAll({ silent: true });
    });
  }, [refreshAll]);

  const handleManualSyncNow = async () => {
    if (manualSyncing) return;
    setManualSyncing(true);
    try {
      await refreshAll({ silent: true });
    } finally {
      setManualSyncing(false);
    }
  };

  useEffect(() => {
    let active = true;
    void fetchAdminBundle()
      .then((bundle) => {
        if (active) {
          applyAdminBundle(bundle);
          setLastSyncedAt(formatSyncClock());
        }
      })
      .catch((err) => {
        if (active) showToast(err instanceof Error ? err.message : 'Lỗi tải dữ liệu quản trị.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyAdminBundle, fetchAdminBundle, showToast]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername,
          displayName: newDisplayName || newUsername,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể tạo tài khoản.');
      showToast(`Đã cấp tài khoản "${newUsername.trim().toLowerCase()}" thành công.`, 'success');
      setShowCreateModal(false);
      setNewUsername('');
      setNewDisplayName('');
      setNewPassword('');
      setNewRole('learner');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo tài khoản.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(resetTarget.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: resetPasswordVal }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể đổi mật khẩu.');
      showToast(`Đã cập nhật mật khẩu mới cho "@${resetTarget.username}".`, 'success');
      setResetTarget(null);
      setResetPasswordVal('');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const allUsers = useMemo(() => overview?.users || [], [overview]);
  const learners = useMemo(() => allUsers.filter((u) => u.role === 'learner'), [allUsers]);
  const admins = useMemo(() => allUsers.filter((u) => u.role === 'admin'), [allUsers]);
  const adminRecord = admins.find((u) => u.id === currentUser.id);
  const currentAdminTotpEnabled = Boolean(
    adminRecord ? adminRecord.totpEnabled : currentUser.totpEnabled
  );
  const currentAdminRecoveryCount = adminRecord
    ? adminRecord.totpRecoveryCount
    : currentUser.totpRecoveryCount;

  const selectSection = useCallback(
    (
      next: AdminSection,
      opts?: {
        commercialTab?: 'revenue' | 'coupons' | 'feedback' | 'waitlist';
        orderFilter?: 'all' | 'paid' | 'pending';
        userStatus?: 'all' | 'active' | 'disabled';
      }
    ) => {
      if (!canAccessAdminSection(currentUser, next)) {
        showToast('Tài khoản quản trị hiện tại chưa được cấp quyền truy cập phân khu này.', 'error');
        return;
      }
      setNavTarget(opts || null);
      setSection(next);
      setMobileMenuOpen(false);
    },
    [currentUser, showToast]
  );

  const handleOpenUserData = useCallback(
    (userId: string) => {
      setSelectedUserId(userId);
      selectSection('database');
    },
    [selectSection]
  );

  const sidebarGroups: AdminSidebarGroup[] = [
    {
      title: 'Vận hành hằng ngày',
      items: [
        { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
        { id: 'commercial', label: 'Doanh thu & Bán hàng', icon: Coins },
        { id: 'messages', label: 'Tin nhắn hỗ trợ', icon: MessageCircle },
        {
          id: 'users',
          label: 'Học viên & Tài khoản',
          icon: Users,
          badge: overview ? String(overview.totals.totalUsers) : undefined,
        },
        {
          id: 'telemetry',
          label: 'Lưu lượng & Dung lượng',
          icon: BarChart3,
          badge:
            telemetry?.dailyQuota?.alerts && telemetry.dailyQuota.alerts.length > 0
              ? `${telemetry.dailyQuota.alerts.length} !`
              : undefined,
        },
      ],
    },
    {
      title: 'Nội dung & Cô My',
      items: [
        {
          id: 'ai_keys',
          label: 'Khóa Gemini chung',
          icon: KeyRound,
          badge: String(aiKeys.length),
        },
        { id: 'prompts', label: 'Mẫu biên soạn đề thi', icon: Wand2 },
      ],
    },
    {
      title: 'Kỹ thuật & Bảo mật',
      items: [
        {
          id: 'database',
          label: 'Dữ liệu & Sao lưu JSON',
          icon: FileJson,
          badge: overview ? formatBytes(overview.totals.totalBytes) : undefined,
        },
        {
          id: 'config',
          label: 'Cấu hình & Thông báo',
          icon: SlidersHorizontal,
          badge: liveMaintenanceOn ? 'BẢO TRÌ' : liveBannerOn ? 'TB' : undefined,
        },
        { id: 'system', label: 'Hệ thống & Nhật ký', icon: Settings },
      ],
    },
  ];

  const activeMeta = SECTION_META[section];

  return (
    <div
      data-testid="admin-portal"
      data-zone="admin"
      className="min-h-dvh flex"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <AdminShellChrome
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onEnterLearnerMode={onEnterLearnerMode}
        section={section}
        activeMeta={activeMeta}
        sidebarGroups={sidebarGroups}
        mobileMenuOpen={mobileMenuOpen}
        onSetMobileMenuOpen={setMobileMenuOpen}
        onSelectSection={selectSection}
        storageMode={overview?.storageMode}
        isOwner={isOwner}
        scopeSummaryLabel={scopeSummaryLabel}
        liveMaintenanceOn={liveMaintenanceOn}
        currentAdminTotpEnabled={currentAdminTotpEnabled}
        loading={loading}
        checkingHealth={checkingHealth}
        canSupportUsers={canSupportUsers}
        onOpenGlobalSearch={() => {
          setGlobalSearchQuery('');
          setGlobalSearchOpen(true);
        }}
        onOpenTwoFactorModal={() => setShowTwoFactorModal(true)}
        onRefreshAll={() => void refreshAll()}
        onOpenCreateModal={() => setShowCreateModal(true)}
      >
          {/* Real-Time Live Auto-Sync Strip */}
          <div
            data-testid="admin-live-sync-bar"
            className="rounded-2xl border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  {liveAutoSync && (
                    <span
                      className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full opacity-75"
                      style={{ backgroundColor: 'var(--green)' }}
                    />
                  )}
                  <span
                    className="relative inline-flex h-2 w-2 rounded-full"
                    style={{ backgroundColor: liveAutoSync ? 'var(--green)' : 'var(--text3)' }}
                  />
                </span>
                {liveAutoSync
                  ? 'Đang cập nhật trực tiếp (15s)'
                  : 'Đã tạm dừng tự động cập nhật'}
              </span>
              {lastSyncedAt && (
                <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                  · Cập nhật lúc {lastSyncedAt}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="admin-live-sync-toggle"
                aria-pressed={liveAutoSync}
                onClick={() => setLiveAutoSync((prev) => !prev)}
                className="px-2.5 py-1.5 min-h-[30px] rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                style={{
                  backgroundColor: liveAutoSync ? 'var(--green-soft)' : 'var(--bg)',
                  borderColor: liveAutoSync ? 'var(--green-border)' : 'var(--border)',
                  color: liveAutoSync ? 'var(--green-text)' : 'var(--text2)',
                }}
              >
                {liveAutoSync ? (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    Tạm dừng
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    Bật lại
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={manualSyncing}
                onClick={() => void handleManualSyncNow()}
                className="px-2.5 py-1.5 min-h-[30px] rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors hover:opacity-85 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <RefreshCw
                  className={`w-3 h-3 ${manualSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Làm mới ngay
              </button>
            </div>
          </div>

          {/* Default Admin Password Reminder */}
          {adminRecord?.mustChangePassword && (
            <div
              className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'rgba(217,119,6,0.35)',
                color: 'var(--amber-text)',
              }}
            >
              <div className="flex items-start sm:items-center gap-2 font-medium leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Tài khoản <strong>admin</strong> đang được đánh dấu cần đổi mật khẩu bảo mật.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(adminRecord);
                  setResetPasswordVal('');
                }}
                className="self-start sm:self-auto px-3.5 py-2 min-h-[36px] rounded-xl font-semibold text-white cursor-pointer shrink-0 hover:opacity-90"
                style={{ backgroundColor: '#B45309' }}
              >
                Đổi mật khẩu Admin
              </button>
            </div>
          )}

          {/* Compact 2FA Reminder Banner */}
          {section === 'overview' && !loading && !currentAdminTotpEnabled && (
            <div
              data-testid="admin-2fa-reminder-banner"
              className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'rgba(217,119,6,0.35)',
              }}
            >
              <div className="flex items-start sm:items-center gap-2.5 font-medium leading-relaxed">
                <ShieldCheck
                  className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0"
                  style={{ color: 'var(--amber-text)' }}
                />
                <span>
                  Tài khoản Admin <strong>@{currentUser.username}</strong> chưa bật{' '}
                  <strong>xác thực 2 lớp (Authenticator 2FA)</strong>. Bật ngay để bảo vệ cổng quản
                  trị (học viên không bị ảnh hưởng).
                </span>
              </div>
              <button
                type="button"
                data-testid="admin-2fa-banner-setup-btn"
                onClick={() => setShowTwoFactorModal(true)}
                className="self-start sm:self-auto px-3.5 py-2 min-h-[36px] rounded-xl font-semibold text-white cursor-pointer shrink-0 hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Thiết lập 2FA ngay
              </button>
            </div>
          )}

          {/* Daily AI Quota Notify-Only Alert Strip on Overview */}
          {section === 'overview' &&
            telemetry?.dailyQuota?.alerts &&
            telemetry.dailyQuota.alerts.length > 0 && (
              <div
                data-testid="admin-overview-quota-alert"
                className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                style={{
                  backgroundColor: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                    ? 'rgba(220,38,38,0.08)'
                    : 'rgba(217,119,6,0.08)',
                  borderColor: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                    ? 'rgba(220,38,38,0.3)'
                    : 'rgba(217,119,6,0.32)',
                }}
              >
                <div className="flex items-start sm:items-center gap-2.5 leading-relaxed">
                  <Bell
                    className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0"
                    style={{
                      color: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                        ? 'var(--red)'
                        : 'var(--amber-text)',
                    }}
                  />
                  <div>
                    <span className="font-semibold">{telemetry.dailyQuota.alerts[0].title}</span>
                    {telemetry.dailyQuota.alerts.length > 1 && (
                      <span className="ml-1.5" style={{ color: 'var(--text3)' }}>
                        (+{telemetry.dailyQuota.alerts.length - 1} thông báo khác)
                      </span>
                    )}
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text2)' }}>
                      Hôm nay:{' '}
                      <strong>
                        {telemetry.dailyQuota.system.tokensUsed.toLocaleString('vi-VN')} /{' '}
                        {telemetry.dailyQuota.system.tokensLimit.toLocaleString('vi-VN')} token
                      </strong>{' '}
                      ({telemetry.dailyQuota.system.tokensPct}%) · Chỉ thông báo, không chặn học
                      viên.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectSection('telemetry')}
                  className="self-start sm:self-auto px-3.5 py-2 min-h-[36px] rounded-xl font-semibold border cursor-pointer shrink-0 hover:opacity-85"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  Xem hạn mức ngày
                </button>
              </div>
            )}

          {/* ═══ LAZY-LOADED DOMAIN SECTIONS ═══ */}
          {section === 'overview' && (
            <AdminOverviewTab
              overview={overview}
              health={health}
              opsSnapshot={opsSnapshot}
              aiKeys={aiKeys}
              allUsers={allUsers}
              learners={learners}
              admins={admins}
              canViewUsers={canViewUsers}
              canSupportUsers={canSupportUsers}
              canOpenUserData={canOpenUserData}
              canViewBilling={canViewBilling}
              canViewContent={canViewContent}
              canViewChatReports={canViewChatReports}
              canViewAiKeys={canViewAiKeys}
              canViewTelemetry={canViewTelemetry}
              onSelectSection={selectSection}
              onOpenCreateModal={() => setShowCreateModal(true)}
              onEditUser={setEditTarget}
              onInspectUser={setInspectTarget}
              onOpenUserData={handleOpenUserData}
            />
          )}

          {section === 'commercial' && (
            <AdminCommercialCockpit
              key={`com-${navTarget?.commercialTab || 'def'}-${navTarget?.orderFilter || 'all'}`}
              users={allUsers.map((u) => ({ id: u.id, username: u.username, displayName: u.displayName, role: u.role, planTier: u.planTier }))}
              canBilling={canViewBilling}
              canContent={canViewContent}
              initialSubTab={navTarget?.commercialTab}
              initialOrderFilter={navTarget?.orderFilter}
              onNotify={(msg, tone) => showToast(msg, tone === 'err' ? 'error' : 'success')}
              onRefreshOverview={() => void refreshAll({ silent: true })}
            />
          )}

          {section === 'messages' && <ChatView currentUser={currentUser} embeddedInAdmin />}

          {section === 'users' && (
            <AdminUsersTab
              key={`usr-${navTarget?.userStatus || 'all'}`}
              currentUserId={currentUser.id}
              isOwner={isOwner}
              canSupportUsers={canSupportUsers}
              canOpenUserData={canOpenUserData}
              initialStatusFilter={navTarget?.userStatus}
              loading={loading}
              hasOverview={Boolean(overview)}
              allUsers={allUsers}
              learners={learners}
              admins={admins}
              onEditUser={setEditTarget}
              onInspectUser={setInspectTarget}
              onOpenUserData={handleOpenUserData}
              onResetPassword={(u) => { setResetTarget(u); setResetPasswordVal(''); }}
              onUserDeleted={(id) => { if (selectedUserId === id) setSelectedUserId(''); }}
              onRefreshAll={refreshAll}
              showToast={showToast}
            />
          )}

          {section === 'ai_keys' && (
            <AdminAiKeysTab
              aiKeys={aiKeys}
              setAiKeys={setAiKeys}
              onRefreshAll={refreshAll}
              showToast={showToast}
            />
          )}

          {section === 'telemetry' && (
            <AdminTelemetryTab
              telemetry={telemetry}
              setTelemetry={setTelemetry}
              canEditQuota={canViewAiKeys}
              showToast={showToast}
            />
          )}

          {section === 'prompts' && (
            <AdminAiPromptPanel onCopied={(msg) => showToast(msg, 'success')} />
          )}

          {section === 'database' && (
            <AdminDatabaseTab
              allUsers={allUsers}
              selectedUserId={selectedUserId}
              canMutateDatabase={isOwner}
              onSelectUserId={setSelectedUserId}
              onRefreshAll={refreshAll}
              showToast={showToast}
            />
          )}

          {section === 'config' && (
            <AdminSystemConfigTab
              isOwner={isOwner}
              showToast={showToast}
              onConfigChanged={(cfg) => {
                setLiveMaintenanceOn(cfg.maintenanceMode.enabled);
                setLiveBannerOn(cfg.systemBanner.enabled);
              }}
            />
          )}

          {section === 'system' && (
            <AdminSystemTab
              currentUsername={currentUser.username}
              currentAdminTotpEnabled={currentAdminTotpEnabled}
              currentAdminRecoveryCount={currentAdminRecoveryCount}
              adminRecord={adminRecord}
              overview={overview}
              health={health}
              checkingHealth={checkingHealth}
              canConfigureD1={isOwner}
              canViewAuditLogs={canViewAuditLogs}
              onOpenTwoFactorModal={() => setShowTwoFactorModal(true)}
              onResetAdminPassword={(admin) => {
                setResetTarget(admin);
                setResetPasswordVal('');
              }}
              onRefreshAll={refreshAll}
              showToast={showToast}
            />
          )}
      </AdminShellChrome>

      {/* ═══ GLOBAL SEARCH (Ctrl+K) MODAL ═══ */}
      <AdminGlobalSearchModal
        open={globalSearchOpen}
        query={globalSearchQuery}
        onQueryChange={setGlobalSearchQuery}
        onClose={() => setGlobalSearchOpen(false)}
        currentUser={currentUser}
        navItems={sidebarGroups.flatMap((g) => g.items)}
        allUsers={allUsers}
        canViewUsers={canViewUsers}
        onSelectSection={selectSection}
        onInspectUser={setInspectTarget}
      />

      {/* ═══ CREATE USER MODAL ═══ */}
      <AdminCreateUserModal
        open={showCreateModal}
        dialogRef={createUserDialogRef}
        isOwner={isOwner}
        creating={creating}
        newUsername={newUsername}
        newDisplayName={newDisplayName}
        newPassword={newPassword}
        newRole={newRole}
        onUsernameChange={setNewUsername}
        onDisplayNameChange={setNewDisplayName}
        onPasswordChange={setNewPassword}
        onRoleChange={setNewRole}
        onSubmit={handleCreateUser}
        onClose={() => setShowCreateModal(false)}
      />

      {/* ═══ FULL EDIT USER MODAL ═══ */}
      {editTarget && (
        <AdminEditUserModal
          user={editTarget}
          isSelf={editTarget.id === currentUser.id}
          isOwner={isOwner}
          canManageEducatorRole={canManageClasses}
          canManageBilling={canViewBilling}
          onClose={() => setEditTarget(null)}
          onSaved={() => refreshAll({ silent: true })}
          showToast={showToast}
        />
      )}

      {/* ═══ RESET PASSWORD MODAL ═══ */}
      <AdminResetPasswordModal
        target={resetTarget}
        dialogRef={resetPasswordDialogRef}
        passwordVal={resetPasswordVal}
        resetting={resetting}
        onPasswordChange={setResetPasswordVal}
        onSubmit={handleResetPassword}
        onClose={() => setResetTarget(null)}
      />

      {/* ═══ READ-ONLY USER INSPECTOR & DEVICE SUPPORT MODAL ═══ */}
      {inspectTarget && (
        <AdminUserInspectorModal
          user={inspectTarget}
          opsSnapshot={opsSnapshot}
          auditLogs={overview?.auditLogs || []}
          canManageDevices={canSupportUsers}
          canEditUser={canSupportUsers && (isOwner || inspectTarget.role !== 'admin')}
          canOpenUserData={canOpenUserData}
          onClose={() => setInspectTarget(null)}
          onEditUser={setEditTarget}
          onOpenUserData={handleOpenUserData}
          onRefreshAll={() => refreshAll({ silent: true })}
          showToast={showToast}
        />
      )}

      {/* ═══ ADMIN 2FA AUTHENTICATOR MODAL ═══ */}
      {showTwoFactorModal && (
        <AdminTwoFactorModal
          open={showTwoFactorModal}
          username={currentUser.username}
          totpEnabled={currentAdminTotpEnabled}
          recoveryCodesRemaining={currentAdminRecoveryCount}
          onClose={() => setShowTwoFactorModal(false)}
          onStatusChanged={refreshAll}
          showToast={showToast}
        />
      )}

      {/* ═══ TOAST NOTIFICATION ═══ */}
      <ToastBanner toast={toast} placement="center" />
    </div>
  );
}
