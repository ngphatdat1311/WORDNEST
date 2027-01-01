'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ChevronsUpDown,
  CreditCard,
  Flag,
  Flame,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui';
import {
  getMobilePrimaryNavEntries,
  isNavEntryActive,
  LEARNER_NAV_REGISTRY,
  type LearnerNavEntry,
} from '@/lib/app-navigation';
import type { PublicAuthUser } from '@/lib/auth-db.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import type { NavTab } from '@/types/wordnest';
import type { CapturedWordItem } from './useDesktopExtensionInbox';
import { prefetchTabView } from './useGlobalShortcuts';
import { version as APP_VERSION } from '../../../package.json';

export interface PrimaryNavItem {
  id: NavTab;
  testId: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  match: boolean;
  badge?: string;
}

const NAV_ICON_MAP: Record<
  LearnerNavEntry['iconKey'],
  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
> = {
  home: Home,
  journey: Flag,
  exam: GraduationCap,
  vocab: BookOpen,
  dictation: Headphones,
  messages: MessageCircle,
  progress: BarChart3,
};

const DESKTOP_PRIMARY_TEST_IDS: readonly string[] = [
  'nav-home',
  'nav-journey',
  'nav-exam',
  'nav-vocab',
  'nav-dictation',
];

const DESKTOP_SECONDARY_TEST_IDS: readonly string[] = ['nav-progress', 'nav-messages'];

function getCompactPlanBadge(user: PublicAuthUser): { label: string; isPaid: boolean } {
  if (user.role === 'admin') return { label: 'Admin', isPaid: true };
  switch (user.planTier) {
    case 'pro':
      return { label: 'Pro', isPaid: true };
    case 'self_study':
      return { label: 'Tự học', isPaid: true };
    case 'club':
      return { label: 'CLB', isPaid: true };
    default:
      return { label: 'Miễn phí', isPaid: false };
  }
}

export function WordNestLogo({ size = 34 }: { size?: number }) {
  const gradId = `wnLogoGrad-${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 rounded-[9px] shadow-xs"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9C7F57" />
          <stop offset="1" stopColor="#6E5538" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#${gradId})`} />
      <path
        d="M22 36 C22 31 33 29 50 33 C67 29 78 31 78 36 L78 67 C78 62 67 60 50 64 C33 60 22 62 22 67 Z"
        fill="#FDFAF5"
      />
      <path d="M50 33 L50 64" stroke="#D8D0C0" strokeWidth="1.6" />
      <path
        d="M30 41 L42 38.5 M30 48 L42 46 M30 55 L41 53.5"
        stroke="#C8BFA8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M70 41 L58 38.5 M70 48 L58 46 M70 55 L59 53.5"
        stroke="#C8BFA8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
      <path d="M50 26 C54 22 55 17 53 12" stroke="#6F8F5C" strokeWidth="0.8" fill="none" />
    </svg>
  );
}

interface DesktopSidebarProps {
  currentUser: PublicAuthUser;
  primaryNavItems: PrimaryNavItem[];
  activeTab: NavTab;
  chatUnreadCount: number;
  journeyBadge?: string;
  theme: 'light' | 'dark';
  collapsed: boolean;
  hasAvailableUpdate: boolean;
  updateModalOpen: boolean;
  latestVersion?: string | null;
  onToggleCollapse: () => void;
  onSelectTab: (tab: NavTab) => void;
  onBackToAdmin: () => void;
  onOpenPalette: () => void;
  onOpenUpdateModal: () => void;
  onOpenAccountModal: () => void;
  onOpenQuickHelp: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export const DesktopSidebar = React.memo(function DesktopSidebar({
  currentUser,
  primaryNavItems,
  activeTab,
  chatUnreadCount,
  journeyBadge,
  theme,
  collapsed,
  hasAvailableUpdate,
  updateModalOpen,
  latestVersion,
  onToggleCollapse,
  onSelectTab,
  onBackToAdmin,
  onOpenPalette,
  onOpenUpdateModal,
  onOpenAccountModal,
  onOpenQuickHelp,
  onToggleTheme,
  onLogout,
}: DesktopSidebarProps) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const container = accountMenuContainerRef.current;
      if (container && !container.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const badgeByTestId = new Map<string, { value: string; accent?: boolean }>();
  for (const item of primaryNavItems) {
    if (item.badge) badgeByTestId.set(item.testId, { value: item.badge });
  }
  if (journeyBadge) {
    badgeByTestId.set('nav-journey', { value: journeyBadge });
  }
  if (chatUnreadCount > 0) {
    badgeByTestId.set('nav-messages', {
      value: chatUnreadCount > 99 ? '99+' : String(chatUnreadCount),
      accent: true,
    });
  }

  const entryByTestId = new Map<string, LearnerNavEntry>(
    LEARNER_NAV_REGISTRY.map((entry) => [entry.testId, entry])
  );

  const primaryClusterEntries = DESKTOP_PRIMARY_TEST_IDS.map((id) => entryByTestId.get(id)).filter(
    (entry): entry is LearnerNavEntry => Boolean(entry)
  );
  const secondaryClusterEntries = DESKTOP_SECONDARY_TEST_IDS.map((id) =>
    entryByTestId.get(id)
  ).filter((entry): entry is LearnerNavEntry => Boolean(entry));

  const hasClassroomPortalAccess =
    currentUser.role === 'teacher' ||
    currentUser.role === 'club_leader' ||
    currentUser.role === 'admin';

  const planBadge = getCompactPlanBadge(currentUser);
  const userInitial = (currentUser.displayName || currentUser.username || 'H')
    .trim()
    .charAt(0)
    .toUpperCase();

  const renderNavItem = (entry: LearnerNavEntry) => {
    const Icon = NAV_ICON_MAP[entry.iconKey];
    const active = isNavEntryActive(entry, activeTab);
    const badgeMeta = badgeByTestId.get(entry.testId);
    const isMessages = entry.testId === 'nav-messages';
    const numericBadge =
      badgeMeta?.value && /^\d+(\+)?$/.test(badgeMeta.value) ? badgeMeta.value : null;
    const tooltipText = badgeMeta ? `${entry.label} (${badgeMeta.value})` : entry.label;

    return (
      <button
        key={entry.testId}
        type="button"
        data-testid={entry.testId}
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? tooltipText : undefined}
        title={collapsed ? tooltipText : undefined}
        onPointerEnter={() => prefetchTabView(entry.id)}
        onFocus={() => prefetchTabView(entry.id)}
        onClick={() => onSelectTab(entry.id)}
        className={`relative w-full flex items-center rounded-xl text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
          collapsed
            ? 'justify-center h-10 w-10 mx-auto px-0'
            : 'justify-between gap-2.5 h-10 px-3'
        } ${active ? 'font-semibold' : 'font-medium hover:bg-[var(--bg2)]/70'}`}
        style={{
          backgroundColor: active ? 'var(--card)' : 'transparent',
          color: active ? 'var(--text)' : 'var(--text2)',
          boxShadow: active ? 'var(--shadow-sm)' : 'none',
        }}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        )}

        <span className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
          <Icon
            className="w-[18px] h-[18px] shrink-0 transition-colors"
            style={{ color: active ? 'var(--accent)' : 'var(--text3)' }}
          />
          {!collapsed && <span className="text-[13.5px] leading-tight truncate">{entry.label}</span>}
        </span>

        {!collapsed && badgeMeta?.value ? (
          <span
            data-testid={isMessages ? 'desktop-chat-unread-badge' : undefined}
            className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
            style={{
              backgroundColor: badgeMeta.accent
                ? 'var(--accent)'
                : active
                  ? 'var(--accent-soft)'
                  : 'var(--bg2)',
              color: badgeMeta.accent ? 'var(--accent-fg)' : 'var(--accent-text)',
            }}
          >
            {badgeMeta.value}
          </span>
        ) : null}

        {collapsed && badgeMeta?.value ? (
          numericBadge ? (
            <span
              data-testid={isMessages ? 'desktop-chat-unread-badge' : undefined}
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums"
              style={{
                backgroundColor: badgeMeta.accent ? 'var(--accent)' : 'var(--accent-soft)',
                color: badgeMeta.accent ? 'var(--accent-fg)' : 'var(--accent-text)',
              }}
            >
              {numericBadge}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          )
        ) : null}
      </button>
    );
  };

  return (
    <aside
      data-collapsed={collapsed ? 'true' : 'false'}
      className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r z-30 transition-[width] duration-200 ease-out ${
        collapsed ? 'lg:w-[72px]' : 'lg:w-[248px]'
      }`}
      style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
    >
      {/* Top Header (h-14): Compact Brand + Quick Search + Collapse Toggle */}
      <div
        className={`h-14 border-b flex items-center shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
        }`}
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          title="WordNest — Quay lại trang Hôm nay"
          aria-label="WordNest — Quay lại trang Hôm nay"
          className="inline-flex items-center min-w-0 rounded-lg p-1 cursor-pointer transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          <BrandLogo size="sm" showWordmark={!collapsed} />
        </button>

        {!collapsed && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenPalette}
              title="Tìm nhanh từ và bài học (Ctrl+K)"
              aria-label="Tìm nhanh từ và bài học (Ctrl+K)"
              className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              style={{ color: 'var(--text3)' }}
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="desktop-sidebar-collapse-btn"
              onClick={onToggleCollapse}
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
              aria-expanded={true}
              className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              style={{ color: 'var(--text3)' }}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Compact Utility Strip when Sidebar is Collapsed */}
      {collapsed && (
        <div
          className="px-2 py-2 border-b flex flex-col items-center gap-1.5 shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            data-testid="desktop-sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
            aria-expanded={false}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            style={{ color: 'var(--text2)' }}
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenPalette}
            title="Tìm nhanh từ và bài học (Ctrl+K)"
            aria-label="Tìm nhanh từ và bài học (Ctrl+K)"
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            style={{ color: 'var(--text3)' }}
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Clean 2-Cluster Navigation (No uppercase group headers, no collapsible chevrons) */}
      <nav
        className="flex-1 overflow-y-auto px-2.5 py-3"
        aria-label="Điều hướng chính"
        data-testid="desktop-primary-nav"
      >
        <div className="space-y-1">{primaryClusterEntries.map(renderNavItem)}</div>

        <div
          role="separator"
          className="my-3 mx-1.5 border-t"
          style={{ borderColor: 'var(--border)' }}
        />

        <div className="space-y-1">
          {secondaryClusterEntries.map(renderNavItem)}

          {hasClassroomPortalAccess && (
            <Link
              href="/giao-vien"
              data-testid="nav-classroom-portal"
              title={collapsed ? 'Lớp học' : undefined}
              aria-label={collapsed ? 'Lớp học' : undefined}
              className={`w-full flex items-center rounded-xl text-left font-medium transition-colors hover:bg-[var(--bg2)]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                collapsed
                  ? 'justify-center h-10 w-10 mx-auto px-0'
                  : 'justify-between gap-2.5 h-10 px-3'
              }`}
              style={{ color: 'var(--text2)' }}
            >
              <span className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
                <Users className="w-[18px] h-[18px] shrink-0" style={{ color: 'var(--text3)' }} />
                {!collapsed && <span className="text-[13.5px] leading-tight truncate">Lớp học</span>}
              </span>
            </Link>
          )}
        </div>
      </nav>

      {/* Update Pill / Subtle Version & Check Updates Button */}
      <div className="px-2.5 pb-2 shrink-0">
        {hasAvailableUpdate && !updateModalOpen ? (
          <button
            type="button"
            onClick={onOpenUpdateModal}
            title={`Có bản mới v${latestVersion} — Bấm để xem`}
            aria-label={`Có bản mới v${latestVersion}`}
            className={`rounded-xl border flex items-center transition-all hover:opacity-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              collapsed
                ? 'w-10 h-10 mx-auto justify-center'
                : 'w-full px-3 py-2 justify-between gap-2 text-left'
            }`}
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
              color: 'var(--green-text)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold truncate">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && <span className="truncate">Bản mới v{latestVersion}</span>}
            </span>
            {!collapsed && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--green)] text-white shrink-0">
                Xem
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            data-testid="desktop-check-updates-btn"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('wordnest:check-updates'));
              }
            }}
            title={`WordNest v${APP_VERSION} · Kiểm tra cập nhật`}
            aria-label={`WordNest phiên bản ${APP_VERSION}, bấm để kiểm tra cập nhật`}
            className={`rounded-xl border flex items-center transition-colors hover:bg-[var(--bg2)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              collapsed
                ? 'w-10 h-10 mx-auto justify-center'
                : 'w-full px-2.5 py-1.5 justify-center gap-1.5'
            }`}
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            {!collapsed && (
              <span className="text-[11px] font-medium truncate tabular-nums">
                v{APP_VERSION} · Kiểm tra cập nhật
              </span>
            )}
          </button>
        )}
      </div>

      {/* Single Unified Footer User Card + Account Popover (role="menu") */}
      <div
        ref={accountMenuContainerRef}
        className="relative p-2.5 border-t shrink-0"
        style={{ borderColor: 'var(--border)' }}
      >
        {accountMenuOpen && (
          <div
            role="menu"
            data-testid="desktop-account-popover"
            aria-label="Menu tài khoản và tiện ích"
            className={`absolute z-50 rounded-2xl border p-1.5 space-y-0.5 ${
              collapsed ? 'bottom-2 left-full ml-2 w-60' : 'bottom-full left-2.5 right-2.5 mb-2'
            }`}
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            {/* Compact user summary header inside menu */}
            <div className="px-2.5 py-2 border-b mb-1" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                  {currentUser.displayName}
                </span>
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: planBadge.isPaid ? 'var(--accent-soft)' : 'var(--bg2)',
                    color: planBadge.isPaid ? 'var(--accent-text)' : 'var(--text3)',
                  }}
                >
                  {planBadge.label}
                </span>
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                @{currentUser.username}
              </div>
            </div>

            {currentUser.role === 'admin' && (
              <button
                type="button"
                role="menuitem"
                data-testid="back-to-admin-portal-btn"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onBackToAdmin();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-left cursor-pointer transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>Quay lại Cổng Admin</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                onOpenAccountModal();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--bg2)]"
              style={{ color: 'var(--text)' }}
            >
              <Settings className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
              <span>Hồ sơ &amp; Cài đặt</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleTheme();
              }}
              aria-label="Đổi giao diện sáng/tối"
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--bg2)]"
              style={{ color: 'var(--text)' }}
            >
              <span className="inline-flex items-center gap-2.5">
                {theme === 'light' ? (
                  <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                ) : (
                  <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                )}
                <span>Giao diện</span>
              </span>
              <span
                className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                {theme === 'light' ? 'Sáng' : 'Tối'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="desktop-quick-help-btn"
              onClick={() => {
                setAccountMenuOpen(false);
                onOpenQuickHelp();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--bg2)]"
              style={{ color: 'var(--text)' }}
            >
              <HelpCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
              <span>Hướng dẫn nhanh</span>
            </button>

            <Link
              href="/bang-gia"
              role="menuitem"
              onClick={() => setAccountMenuOpen(false)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--bg2)]"
              style={{ color: 'var(--text)' }}
            >
              <CreditCard className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
              <span>Bảng giá &amp; Nâng cấp</span>
            </Link>

            <div
              role="separator"
              className="my-1 border-t"
              style={{ borderColor: 'var(--border)' }}
            />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                onLogout();
              }}
              aria-label="Đăng xuất"
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--red-soft)]"
              style={{ color: 'var(--red-text)' }}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          </div>
        )}

        <button
          type="button"
          data-testid="desktop-account-profile-btn"
          aria-haspopup="menu"
          aria-expanded={accountMenuOpen}
          onClick={() => setAccountMenuOpen((open) => !open)}
          title={
            collapsed
              ? `${currentUser.displayName} (${planBadge.label}) — Tài khoản & Cài đặt`
              : 'Mở menu tài khoản & cài đặt'
          }
          aria-label="Mở menu tài khoản và cài đặt"
          className={`w-full flex items-center rounded-xl text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
            collapsed
              ? 'justify-center h-10 w-10 mx-auto p-0 hover:bg-[var(--bg2)]/70'
              : 'gap-2.5 p-2 hover:bg-[var(--bg2)]/70'
          }`}
          style={{
            backgroundColor: accountMenuOpen ? 'var(--card)' : 'transparent',
            boxShadow: accountMenuOpen ? 'var(--shadow-sm)' : 'none',
          }}
        >
          <div
            className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            {userInitial}
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div
                  className="text-xs font-semibold truncate leading-tight"
                  data-testid="sidebar-user-display-name"
                  style={{ color: 'var(--text)' }}
                >
                  {currentUser.displayName}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.25 rounded-full shrink-0"
                    style={{
                      backgroundColor: planBadge.isPaid ? 'var(--accent-soft)' : 'var(--bg2)',
                      color: planBadge.isPaid ? 'var(--accent-text)' : 'var(--text3)',
                    }}
                  >
                    {planBadge.label}
                  </span>
                  <span className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                    @{currentUser.username}
                  </span>
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
            </>
          )}
        </button>
      </div>
    </aside>
  );
});

interface MobileTopHeaderProps {
  currentUser: PublicAuthUser;
  activeTab: NavTab;
  chatUnreadCount: number;
  effectiveStreak: number;
  theme: 'light' | 'dark';
  hasAvailableUpdate: boolean;
  updateModalOpen: boolean;
  latestVersion?: string | null;
  onSelectHome: () => void;
  onOpenMessages: () => void;
  onBackToAdmin: () => void;
  onOpenUpdateModal: () => void;
  onOpenQuickHelp: () => void;
  onOpenPalette: () => void;
  onOpenAccountModal: () => void;
  onToggleTheme: () => void;
}

export const MobileTopHeader = React.memo(function MobileTopHeader({
  currentUser,
  activeTab,
  chatUnreadCount,
  effectiveStreak,
  hasAvailableUpdate,
  updateModalOpen,
  latestVersion,
  onSelectHome,
  onOpenMessages,
  onBackToAdmin,
  onOpenUpdateModal,
  onOpenPalette,
  onOpenAccountModal,
}: MobileTopHeaderProps) {
  return (
    <header
      className="lg:hidden sticky top-0 z-30 h-14 px-3 sm:px-4 border-b flex items-center justify-between gap-2 backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--card) 92%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <button
        type="button"
        onClick={onSelectHome}
        className="flex items-center min-h-[40px] cursor-pointer shrink-0"
        aria-label="WordNest - Trang Hôm nay"
      >
        <BrandLogo size="sm" />
      </button>

      <div className="flex items-center gap-1.5">
        {currentUser.role === 'admin' && (
          <button
            type="button"
            onClick={onBackToAdmin}
            className="px-2.5 min-h-[40px] h-10 rounded-xl text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-label="Quay lại Cổng Admin"
          >
            <Shield className="w-3.5 h-3.5" />
            Admin
          </button>
        )}
        {hasAvailableUpdate && !updateModalOpen && (
          <button
            type="button"
            onClick={onOpenUpdateModal}
            className="px-2.5 min-h-[40px] rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
              color: 'var(--green-text)',
            }}
            aria-label="Xem bản cập nhật mới"
          >
            <Sparkles className="w-3 h-3" />
            v{latestVersion}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenPalette}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--bg2)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
          aria-label="Tìm nhanh từ và bài nghe"
          title="Tìm nhanh"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="mobile-nav-messages"
          aria-current={activeTab === 'messages' ? 'page' : undefined}
          onPointerEnter={() => prefetchTabView('messages')}
          onClick={onOpenMessages}
          className="relative w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          style={{
            backgroundColor: activeTab === 'messages' ? 'var(--accent)' : 'var(--bg2)',
            borderColor: activeTab === 'messages' ? 'var(--accent)' : 'var(--border)',
            color: activeTab === 'messages' ? '#fff' : 'var(--text2)',
          }}
          aria-label={activeTab === 'messages' ? 'Đang ở Tin nhắn' : 'Mở Tin nhắn'}
          title="Tin nhắn"
        >
          <MessageCircle className="w-4 h-4" />
          {chatUnreadCount > 0 && (
            <span
              data-testid="mobile-chat-unread-badge"
              className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums"
              style={{
                backgroundColor: activeTab === 'messages' ? 'var(--card)' : 'var(--accent)',
                color: activeTab === 'messages' ? 'var(--accent-text)' : '#fff',
              }}
            >
              {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
            </span>
          )}
        </button>

        {activeTab !== 'home' && (
          <div
            className="hidden sm:inline-flex items-center gap-1 px-2.5 h-10 rounded-full text-xs font-semibold border shrink-0"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            {effectiveStreak}
          </div>
        )}

        <button
          type="button"
          data-testid="mobile-account-profile-btn"
          onClick={onOpenAccountModal}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center text-xs font-bold cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
          aria-label="Mở Hồ sơ và Cài đặt tài khoản"
          title="Hồ sơ & Cài đặt tài khoản"
        >
          {(currentUser.displayName || currentUser.username || 'H')
            .trim()
            .charAt(0)
            .toUpperCase()}
        </button>
      </div>
    </header>
  );
});

interface MobileBottomNavProps {
  currentUser?: PublicAuthUser | null;
  primaryNavItems: PrimaryNavItem[];
  activeTab: NavTab;
  chatUnreadCount: number;
  journeyBadge?: string;
  theme?: 'light' | 'dark';
  onSelectTab: (tab: NavTab) => void;
  onOpenAccountModal: () => void;
  onOpenQuickHelp?: () => void;
  onToggleTheme?: () => void;
  onLogout?: () => void;
}

export const MobileBottomNav = React.memo(function MobileBottomNav({
  currentUser,
  primaryNavItems,
  activeTab,
  journeyBadge,
  theme = 'light',
  onSelectTab,
  onOpenAccountModal,
  onOpenQuickHelp,
  onToggleTheme,
  onLogout,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreSheetRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(moreOpen, moreSheetRef);
  useModalEscape(moreOpen, () => setMoreOpen(false));

  const badgeByTestId = new Map<string, string>();
  for (const item of primaryNavItems) {
    if (item.badge) badgeByTestId.set(item.testId, item.badge);
  }
  if (journeyBadge) {
    badgeByTestId.set('nav-journey', journeyBadge);
  }

  const coreTabs = getMobilePrimaryNavEntries().map((entry) => ({
    ...entry,
    icon: NAV_ICON_MAP[entry.iconKey],
    match: isNavEntryActive(entry, activeTab),
    badge: badgeByTestId.get(entry.testId),
  }));

  // Deduplicated Mobile "Thêm" sheet: excludes `messages` (already on MobileTopHeader)
  const moreStudyEntries = LEARNER_NAV_REGISTRY.filter(
    (entry) => entry.id === 'dictation' || entry.id === 'progress'
  );

  const isMoreActive = activeTab === 'dictation' || activeTab === 'progress';
  const moreActiveLabel =
    activeTab === 'dictation' ? 'Nghe chép' : activeTab === 'progress' ? 'Kết quả' : 'Thêm';

  const hasClassroomPortalAccess =
    currentUser?.role === 'teacher' ||
    currentUser?.role === 'club_leader' ||
    currentUser?.role === 'admin';

  const handlePickFromMore = (tab: NavTab) => {
    setMoreOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex items-end"
          style={{ backgroundColor: 'var(--backdrop)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-more-nav-title"
          onClick={() => setMoreOpen(false)}
        >
          <div
            ref={moreSheetRef}
            data-testid="mobile-more-nav-sheet"
            className="w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t p-4 pb-safe space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-2 pb-2.5 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <h2
                  id="mobile-more-nav-title"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--text)' }}
                >
                  Thêm mục học &amp; Tiện ích
                </h2>
                <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                  Nghe chép, kết quả học, cài đặt và giao diện
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenQuickHelp && (
                  <button
                    type="button"
                    data-testid="mobile-quick-help-btn"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenQuickHelp();
                    }}
                    className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                    aria-label="Mở hướng dẫn nhanh"
                    title="Hướng dẫn nhanh"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                )}
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                    aria-label="Đổi chế độ sáng tối"
                    title={
                      theme === 'light'
                        ? 'Chuyển sang giao diện tối'
                        : 'Chuyển sang giao diện sáng'
                    }
                  >
                    {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Đóng bảng mục thêm"
                  className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Study & Progress entries (deduplicated: no duplicate Tin nhắn) */}
            <div className="space-y-2">
              {moreStudyEntries.map((entry) => {
                const Icon = NAV_ICON_MAP[entry.iconKey];
                const active = isNavEntryActive(entry, activeTab);
                return (
                  <button
                    key={entry.testId}
                    type="button"
                    data-testid={`mobile-${entry.testId}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handlePickFromMore(entry.id)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent-text)' : 'var(--text)',
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4.5 h-4.5 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-tight">
                          {entry.label}
                        </span>
                        <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                          {entry.subtitle}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  </button>
                );
              })}

              {hasClassroomPortalAccess && (
                <Link
                  href="/giao-vien"
                  data-testid="mobile-nav-teacher-portal"
                  onClick={() => setMoreOpen(false)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Users
                      className="w-4.5 h-4.5 shrink-0"
                      style={{ color: 'var(--accent-text)' }}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">
                        Lớp học / CLB
                      </span>
                      <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                        Cổng quản lý lớp &amp; giao bài
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                </Link>
              )}
            </div>

            {/* Account, Theme, Guide & Pricing grid */}
            <div
              className="pt-2 border-t grid grid-cols-2 gap-2"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                data-testid="mobile-more-nav-settings"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenAccountModal();
                }}
                className="min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <Settings className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                <span className="text-xs font-semibold leading-tight">Hồ sơ &amp; Cài đặt</span>
              </button>

              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  ) : (
                    <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  )}
                  <span className="text-xs font-semibold leading-tight">
                    {theme === 'light' ? 'Giao diện tối' : 'Giao diện sáng'}
                  </span>
                </button>
              )}

              <Link
                href="/huong-dan"
                onClick={() => setMoreOpen(false)}
                className="min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <HelpCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                <span className="text-xs font-semibold leading-tight">Hướng dẫn</span>
              </Link>

              <Link
                href="/bang-gia"
                onClick={() => setMoreOpen(false)}
                className="min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <CreditCard className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                <span className="text-xs font-semibold leading-tight">Bảng giá</span>
              </Link>
            </div>

            {/* Compact App Version & Check Updates Button */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                data-testid="mobile-check-updates-btn"
                onClick={() => {
                  setMoreOpen(false);
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event('wordnest:check-updates'));
                  }
                }}
                aria-label={`WordNest phiên bản ${APP_VERSION}, bấm để kiểm tra cập nhật`}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border flex items-center justify-center gap-2 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text3)' }} />
                <span className="tabular-nums">v{APP_VERSION} · Kiểm tra cập nhật</span>
              </button>
            </div>

            {/* Separated Logout Action at bottom */}
            {onLogout && (
              <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  aria-label="Đăng xuất"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--red-soft)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
                  }}
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="Điều hướng di động"
        data-testid="mobile-primary-nav"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t pb-safe backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 95%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {coreTabs.map((tab) => {
            const Icon = tab.icon;
            const numericBadge = tab.badge && /^\d+$/.test(tab.badge) ? Number(tab.badge) : null;
            return (
              <button
                key={tab.testId}
                type="button"
                data-testid={`mobile-${tab.testId}`}
                aria-current={tab.match ? 'page' : undefined}
                onPointerEnter={() => prefetchTabView(tab.id)}
                onClick={() => {
                  setMoreOpen(false);
                  onSelectTab(tab.id);
                }}
                className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer"
                style={{ color: tab.match ? 'var(--accent-text)' : 'var(--text3)' }}
              >
                <div
                  className="relative px-3 py-1 rounded-full transition-colors"
                  style={{
                    backgroundColor: tab.match ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon className="w-4.5 h-4.5" />
                  {numericBadge !== null && numericBadge > 0 && (
                    <span
                      className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {numericBadge > 99 ? '99+' : numericBadge}
                    </span>
                  )}
                </div>
                <span className={tab.match ? 'font-semibold' : ''}>{tab.shortLabel}</span>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mobile-nav-more"
            aria-expanded={moreOpen}
            aria-current={isMoreActive ? 'page' : undefined}
            onClick={() => setMoreOpen((v) => !v)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer"
            style={{ color: isMoreActive || moreOpen ? 'var(--accent-text)' : 'var(--text3)' }}
          >
            <div
              className="relative px-3 py-1 rounded-full transition-colors"
              style={{
                backgroundColor: isMoreActive || moreOpen ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <LayoutGrid className="w-4.5 h-4.5" />
            </div>
            <span className={isMoreActive || moreOpen ? 'font-semibold' : ''}>
              {moreActiveLabel}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
});

interface ExtensionInboxBannerProps {
  items: CapturedWordItem[];
  onPickWord: (word: string) => void;
  onClearAll: () => void;
}

export function ExtensionInboxBanner({
  items,
  onPickWord,
  onClearAll,
}: ExtensionInboxBannerProps) {
  if (items.length === 0) return null;

  return (
    <div
      className="mb-4 rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--accent-soft)',
        borderColor: 'var(--border2)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className="font-semibold inline-flex items-center gap-1.5"
          style={{ color: 'var(--accent-text)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Hộp thư tiện ích ({items.length}):
        </span>
        {items.slice(0, 6).map((item) => (
          <button
            key={item.word}
            type="button"
            onClick={() => onPickWord(item.word)}
            className="px-2.5 py-1 rounded-full border font-medium cursor-pointer transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            title="Bấm để tra & lưu vào kho từ WordNest"
          >
            + {item.word}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onClearAll}
        className="text-[11px] font-medium underline cursor-pointer"
        style={{ color: 'var(--text3)' }}
      >
        Xóa hàng đợi
      </button>
    </div>
  );
}
