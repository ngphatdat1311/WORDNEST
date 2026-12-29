'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Coins,
  ExternalLink,
  FileJson,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wand2,
  X,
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
import {
  fetchAdminOpsSnapshot,
  getInitials,
  SECTION_META,
  type AdminOpsSnapshot,
  type AdminOverviewData,
  type AdminPortalShellProps,
  type AdminSection,
  type AdminUserRow,
  type SystemHealthData,
} from './admin/tabs/admin-types';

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
  const gradId = `wnAdminLogo-${useId().replace(/:/g, '')}`;
  const showToast = useWordNestStore((s) => s.showToast);
  const toast = useWordNestStore((s) => s.toast);

  const [section, setSection] = useState<AdminSection>('overview');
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

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setCheckingHealth(true);
    try {
      applyAdminBundle(await fetchAdminBundle());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải hệ thống quản trị.', 'error');
    } finally {
      setLoading(false);
      setCheckingHealth(false);
    }
  }, [applyAdminBundle, fetchAdminBundle, showToast]);

  useEffect(() => {
    let active = true;
    void fetchAdminBundle()
      .then((bundle) => {
        if (active) applyAdminBundle(bundle);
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

  const sidebarGroups: Array<{
    title: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: string;
    }>;
  }> = [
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
        { id: 'system', label: 'Hệ thống & Nhật ký', icon: Settings },
      ],
    },
  ];

  const renderSidebarContent = (variant: 'desktop' | 'mobile') => {
    const logoGradId = `${gradId}-${variant}`;
    return (
      <div className="flex flex-col h-full">
        {/* Brand Block */}
        <div
          className="h-16 px-4 flex items-center justify-between gap-2 border-b shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => selectSection('overview')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <svg
              width={34}
              height={34}
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0 rounded-[9px] shadow-xs"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id={logoGradId}
                  x1="0"
                  y1="0"
                  x2="100"
                  y2="100"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0" stopColor="#9C7F57" />
                  <stop offset="1" stopColor="#6E5538" />
                </linearGradient>
              </defs>
              <rect width="100" height="100" rx="24" fill={`url(#${logoGradId})`} />
              <path
                d="M22 36 C22 31 33 29 50 33 C67 29 78 31 78 36 L78 67 C78 62 67 60 50 64 C33 60 22 62 22 67 Z"
                fill="#FDFAF5"
              />
              <path d="M50 33 L50 64" stroke="#D8D0C0" strokeWidth="1.6" />
              <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
            </svg>
            <div className="min-w-0">
              <div className="font-serif-display font-bold text-base leading-none truncate">
                WordNest
              </div>
              <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--text3)' }}>
                Cổng quản trị · {scopeSummaryLabel}
              </div>
            </div>
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--text3)' }}
              aria-label="Đóng menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation (filtered by server-verified Admin scopes) */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sidebarGroups
            .map((g) => ({
              ...g,
              items: g.items.filter((it) => canAccessAdminSection(currentUser, it.id)),
            }))
            .filter((g) => g.items.length > 0)
            .map((group) => (
            <div key={group.title}>
              <div
                className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text3)' }}
              >
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`admin-nav-${item.id}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => selectSection(item.id)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent-text)' : 'var(--text2)',
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 text-left">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="whitespace-normal leading-tight">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
                          style={{
                            backgroundColor: active ? 'var(--card)' : 'var(--bg2)',
                            color: active ? 'var(--accent-text)' : 'var(--text3)',
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Workspace Switcher + Account Footer */}
        <div className="p-3 border-t space-y-2.5 shrink-0" style={{ borderColor: 'var(--border)' }}>
          {onEnterLearnerMode && (
            <button
              type="button"
              data-testid="admin-enter-learner-mode"
              onClick={() => {
                setMobileMenuOpen(false);
                onEnterLearnerMode();
              }}
              className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <GraduationCap className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">Mở giao diện Học tập</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-65" />
            </button>
          )}

          <a
            href="/giao-vien"
            data-testid="admin-open-teacher-portal"
            className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">Cổng Giáo viên &amp; CLB</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-65" />
          </a>

          <div
            className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {getInitials(currentUser.displayName)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{currentUser.displayName}</div>
                <div className="text-[10px] truncate" style={{ color: 'var(--text3)' }}>
                  @{currentUser.username} · Admin
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleTheme}
                className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
                aria-label="Đổi giao diện sáng/tối"
                title="Đổi giao diện sáng/tối"
              >
                {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
                aria-label="Đăng xuất"
                title="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const activeMeta = SECTION_META[section];

  return (
    <div
      data-testid="admin-portal"
      className="min-h-dvh flex"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* ═══ DESKTOP FIXED LEFT SIDEBAR (>= lg) ═══ */}
      <aside
        className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 border-r z-30"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {renderSidebarContent('desktop')}
      </aside>

      {/* ═══ MOBILE DRAWER OVERLAY (< lg) ═══ */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative w-72 max-w-[84vw] h-full border-r shadow-2xl z-10"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {renderSidebarContent('mobile')}
          </aside>
        </div>
      )}

      {/* ═══ RIGHT MAIN CONTENT SHELL ═══ */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Minimal Sticky Top Header */}
        <header
          className="sticky top-0 z-20 h-16 border-b backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif-display font-bold text-base sm:text-lg leading-tight truncate">
                {activeMeta.title}
              </h1>
              <p className="hidden sm:block text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                {activeMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="admin-2fa-header-btn"
              onClick={() => setShowTwoFactorModal(true)}
              className="px-2.5 sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: currentAdminTotpEnabled
                  ? 'rgba(22,163,74,0.10)'
                  : 'var(--amber-soft)',
                borderColor: currentAdminTotpEnabled
                  ? 'rgba(22,163,74,0.35)'
                  : 'rgba(217,119,6,0.35)',
                color: currentAdminTotpEnabled ? 'var(--green-text)' : 'var(--amber-text)',
              }}
              title="Bảo mật 2 lớp (Authenticator 2FA) cho tài khoản Admin"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {currentAdminTotpEnabled ? '2FA: Đang bật' : 'Bật 2FA'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={loading || checkingHealth}
              className="w-9 sm:w-auto sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Làm mới dữ liệu & kiểm tra sức khỏe hệ thống"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading || checkingHealth ? 'animate-spin' : ''}`}
              />
              <span className="hidden md:inline">Làm mới</span>
            </button>

            {canSupportUsers && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="px-3 sm:px-3.5 h-9 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 shadow-xs"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Cấp tài khoản</span>
              </button>
            )}
          </div>
        </header>

        {/* ═══ MAIN CONTENT CANVAS ═══ */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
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
              onRefreshOverview={() => void refreshAll()}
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
        </main>
      </div>

      {/* ═══ CREATE USER MODAL ═══ */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-create-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            ref={createUserDialogRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 id="admin-create-user-title" className="font-serif-display text-lg font-bold">
                Cấp tài khoản mới
              </h2>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1.5 rounded-lg cursor-pointer hover:opacity-75" style={{ color: 'var(--text3)' }} aria-label="Đóng">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tên đăng nhập (không dấu)</label>
                <input type="text" required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="vd: hocvien4" className="w-full h-10 px-3 rounded-xl border text-sm outline-none" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tên hiển thị</label>
                <input type="text" required value={newDisplayName} onChange={(e) => setNewDisplayName(e.target.value)} placeholder="vd: Minh Anh" className="w-full h-10 px-3 rounded-xl border text-sm outline-none" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mật khẩu (tối thiểu 6 ký tự)</label>
                <input type="text" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Nhập mật khẩu cấp cho tài khoản" className="w-full h-10 px-3 rounded-xl border text-sm outline-none" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Vai trò</label>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value === 'admin' ? 'admin' : 'learner')} className="w-full h-10 px-3 rounded-xl border text-sm outline-none" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                  <option value="learner">Học viên (vào giao diện học tập)</option>
                  {isOwner && <option value="admin">Quản trị viên (vào cổng Admin hệ thống)</option>}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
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
      )}

      {/* ═══ FULL EDIT USER MODAL ═══ */}
      {editTarget && (
        <AdminEditUserModal
          user={editTarget}
          isSelf={editTarget.id === currentUser.id}
          isOwner={isOwner}
          canManageEducatorRole={canManageClasses}
          onClose={() => setEditTarget(null)}
          onSaved={refreshAll}
          showToast={showToast}
        />
      )}

      {/* ═══ RESET PASSWORD MODAL ═══ */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-reset-password-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setResetTarget(null)}
        >
          <div
            ref={resetPasswordDialogRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 id="admin-reset-password-title" className="font-serif-display text-lg font-bold">
                Đổi mật khẩu @{resetTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text3)' }}
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="text"
                required
                minLength={6}
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder="Nhập mật khẩu mới (>= 6 ký tự)"
                className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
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
      )}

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
          onRefreshAll={refreshAll}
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
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 w-max max-w-[92vw]"
        >
          <div
            className="rounded-2xl px-4 py-2.5 shadow-xl text-xs sm:text-sm font-medium"
            style={{
              backgroundColor:
                toast.tone === 'success'
                  ? 'var(--green)'
                  : toast.tone === 'error'
                    ? 'var(--red)'
                    : 'var(--text)',
              color: toast.tone === 'default' ? 'var(--bg)' : '#fff',
            }}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
