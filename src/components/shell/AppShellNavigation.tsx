'use client';

import React, { useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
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
  getMobileMoreActiveLabel,
  getMobileMoreNavEntriesByGroup,
  getMobilePrimaryNavEntries,
  getNavEntriesByGroup,
  isMobileMoreTabActive,
  isNavEntryActive,
  NAV_GROUPS,
  type LearnerNavEntry,
  type NavGroupKey,
} from '@/lib/app-navigation';
import type { PublicAuthUser } from '@/lib/auth-db.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import type { NavTab } from '@/types/wordnest';
import type { CapturedWordItem } from './useDesktopExtensionInbox';
import { prefetchTabView } from './useGlobalShortcuts';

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

const SIDEBAR_GROUPS_STORAGE_KEY = 'wn_sidebar_groups_v1';

function readCollapsedGroups(): Record<NavGroupKey, boolean> {
  const defaults: Record<NavGroupKey, boolean> = {
    study: false,
    skills: false,
    connect: false,
    personal: false,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_GROUPS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<NavGroupKey, boolean>>;
    return {
      study: Boolean(parsed.study),
      skills: Boolean(parsed.skills),
      connect: Boolean(parsed.connect),
      personal: Boolean(parsed.personal),
    };
  } catch {
    return defaults;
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
  hasAvailableUpdate: boolean;
  updateModalOpen: boolean;
  latestVersion?: string | null;
  onSelectTab: (tab: NavTab) => void;
  onBackToAdmin: () => void;
  onOpenPalette: () => void;
  onOpenUpdateModal: () => void;
  onOpenAccountModal: () => void;
  onOpenQuickHelp: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function DesktopSidebar({
  currentUser,
  primaryNavItems,
  activeTab,
  chatUnreadCount,
  journeyBadge,
  theme,
  hasAvailableUpdate,
  updateModalOpen,
  latestVersion,
  onSelectTab,
  onBackToAdmin,
  onOpenPalette,
  onOpenUpdateModal,
  onOpenAccountModal,
  onOpenQuickHelp,
  onToggleTheme,
  onLogout,
}: DesktopSidebarProps) {
  const [collapsed, setCollapsed] = useState<Record<NavGroupKey, boolean>>(() =>
    readCollapsedGroups()
  );

  const toggleGroup = (key: NavGroupKey) => {
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SIDEBAR_GROUPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage restrictions
        }
      }
      return next;
    });
  };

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

  const hasClassroomPortalAccess =
    currentUser.role === 'teacher' ||
    currentUser.role === 'club_leader' ||
    currentUser.role === 'admin';

  const renderTabButton = (item: {
    id: NavTab;
    testId: string;
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    iconKey?: LearnerNavEntry['iconKey'];
    active: boolean;
    badge?: string;
    badgeAccent?: boolean;
  }) => {
    const Icon = item.icon;
    const zoneDotColor = 'var(--accent)';
    return (
      <button
        key={item.testId}
        type="button"
        data-testid={item.testId}
        aria-current={item.active ? 'page' : undefined}
        onPointerEnter={() => prefetchTabView(item.id)}
        onFocus={() => prefetchTabView(item.id)}
        onClick={() => onSelectTab(item.id)}
        className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
          item.active ? 'font-semibold' : 'font-medium hover:bg-[var(--bg2)]'
        }`}
        style={{
          backgroundColor: item.active ? 'var(--accent-soft)' : 'transparent',
          color: item.active ? 'var(--accent-text)' : 'var(--text2)',
        }}
      >
        {item.active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-r-full"
            style={{ backgroundColor: zoneDotColor }}
          />
        )}
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className="w-[17px] h-[17px] shrink-0"
            style={{ color: item.active ? zoneDotColor : 'var(--text3)' }}
          />
          <span className="text-[13.5px] leading-tight truncate">{item.label}</span>
        </span>
        {item.badge ? (
          <span
            data-testid={item.testId === 'nav-messages' ? 'desktop-chat-unread-badge' : undefined}
            className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
            style={{
              backgroundColor: item.badgeAccent
                ? 'var(--accent)'
                : item.active
                  ? 'var(--card)'
                  : 'var(--bg2)',
              color: item.badgeAccent ? '#fff' : 'var(--accent-text)',
            }}
          >
            {item.badge}
          </span>
        ) : item.active ? (
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: zoneDotColor }}
          />
        ) : null}
      </button>
    );
  };

  const renderGroupSection = (
    key: NavGroupKey,
    label: string,
    hasActiveChild: boolean,
    children: React.ReactNode
  ) => {
    const isCollapsed = collapsed[key] && !hasActiveChild;
    return (
      <div className="space-y-0.5" data-testid={`sidebar-group-${key}`}>
        <button
          type="button"
          onClick={() => toggleGroup(key)}
          aria-expanded={!isCollapsed}
          className="w-full px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider rounded-lg cursor-pointer transition-colors hover:bg-black/[0.025]"
          style={{ color: 'var(--text3)' }}
        >
          <span>{label}</span>
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5 opacity-70" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          )}
        </button>
        {!isCollapsed && <div className="space-y-0.5">{children}</div>}
      </div>
    );
  };

  return (
    <aside
      className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r z-30"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* Brand (click returns to Home) */}
      <button
        type="button"
        onClick={() => onSelectTab('home')}
        title="Quay lại trang Hôm nay"
        className="w-full h-15 px-4 flex items-center border-b cursor-pointer text-left hover:bg-black/[0.015] transition-colors shrink-0"
        style={{ borderColor: 'var(--border)' }}
      >
        <BrandLogo size="sm" subtitle="Học tiếng Anh mỗi ngày" />
      </button>

      {/* Admin Return-to-Console Switcher */}
      {currentUser.role === 'admin' && (
        <div className="px-3 pt-3 shrink-0">
          <button
            type="button"
            data-testid="back-to-admin-portal-btn"
            onClick={onBackToAdmin}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 shadow-xs"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>Quay lại Cổng Admin</span>
          </button>
        </div>
      )}

      {/* Quick Search Trigger (Ctrl+K) */}
      <div className="px-3 pt-3 pb-1 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer hover:border-[var(--border2)]"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--text3)',
          }}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Tìm nhanh từ / bài...</span>
          </span>
          <kbd
            className="text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Grouped Navigation (Driven by LEARNER_NAV_REGISTRY SSOT) */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-3 space-y-4"
        aria-label="Điều hướng chính"
        data-testid="desktop-primary-nav"
      >
        {NAV_GROUPS.map((group) => {
          const entries = getNavEntriesByGroup(group.key);
          const hasActiveChild = entries.some((entry) => isNavEntryActive(entry, activeTab));
          return (
            <React.Fragment key={group.key}>
              {renderGroupSection(
                group.key,
                group.label,
                hasActiveChild,
                <>
                  {entries.map((entry) => {
                    const badgeMeta = badgeByTestId.get(entry.testId);
                    return renderTabButton({
                      id: entry.id,
                      testId: entry.testId,
                      label: entry.label,
                      icon: NAV_ICON_MAP[entry.iconKey],
                      iconKey: entry.iconKey,
                      active: isNavEntryActive(entry, activeTab),
                      badge: badgeMeta?.value,
                      badgeAccent: badgeMeta?.accent,
                    });
                  })}

                  {group.key === 'connect' && hasClassroomPortalAccess && (
                    <Link
                      href="/giao-vien"
                      data-testid="nav-classroom-portal"
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left font-medium transition-colors hover:bg-black/[0.03]"
                      style={{ color: 'var(--text2)' }}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Users className="w-[17px] h-[17px] shrink-0" style={{ color: 'var(--text3)' }} />
                        <span className="text-[13.5px] leading-tight truncate">Lớp học</span>
                      </span>
                    </Link>
                  )}
                </>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Minimized Update Pill */}
      {hasAvailableUpdate && !updateModalOpen && (
        <div className="px-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={onOpenUpdateModal}
            className="w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'var(--green-border)',
              color: 'var(--green-text)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold truncate">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Có bản mới v{latestVersion}</span>
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--green)] text-white shrink-0">
              Xem
            </span>
          </button>
        </div>
      )}

      {/* Quiet Footer Controls */}
      <div className="p-3 border-t space-y-2.5 shrink-0" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="desktop-account-profile-btn"
            onClick={onOpenAccountModal}
            className="flex-1 flex items-center gap-2.5 min-w-0 p-1.5 -m-1 rounded-xl text-left transition-colors hover:bg-black/[0.04] cursor-pointer"
            title="Mở Hồ sơ & Cài đặt tài khoản"
            aria-label="Mở Hồ sơ và Cài đặt tài khoản"
          >
            <div
              className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
            >
              {(currentUser.displayName || currentUser.username || 'H')
                .trim()
                .charAt(0)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-semibold truncate"
                data-testid="sidebar-user-display-name"
              >
                {currentUser.displayName}
              </div>
              <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                @{currentUser.username}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="desktop-quick-help-btn"
              onClick={onOpenQuickHelp}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
              title="Hướng dẫn nhanh"
              aria-label="Mở hướng dẫn nhanh"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
              title={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="pt-2 border-t flex items-center justify-between text-[11px] font-medium px-1"
          style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
        >
          <Link href="/gioi-thieu" className="hover:underline">
            Giới thiệu
          </Link>
          <Link href="/bang-gia" className="hover:underline">
            Bảng giá
          </Link>
          <Link href="/huong-dan" className="hover:underline">
            Hướng dẫn
          </Link>
        </div>
      </div>
    </aside>
  );
}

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

export function MobileTopHeader({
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
}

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
}

export function MobileBottomNav({
  currentUser,
  primaryNavItems,
  activeTab,
  chatUnreadCount,
  journeyBadge,
  theme = 'light',
  onSelectTab,
  onOpenAccountModal,
  onOpenQuickHelp,
  onToggleTheme,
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

  const moreSkillEntries = getMobileMoreNavEntriesByGroup('skills');
  const moreConnectEntries = getMobileMoreNavEntriesByGroup('connect');
  const morePersonalEntries = getMobileMoreNavEntriesByGroup('personal');

  const isMoreActive = isMobileMoreTabActive(activeTab);
  const moreActiveLabel = getMobileMoreActiveLabel(activeTab);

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
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="min-w-0">
                <h2 id="mobile-more-nav-title" className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  Thêm mục học &amp; Cá nhân
                </h2>
                <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                  Chọn nhanh kỹ năng, hướng dẫn hoặc giao diện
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
                    title={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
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

            <div className="space-y-3">
              {/* Nhóm 1: Luyện kỹ năng */}
              {moreSkillEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--text3)' }}>
                    Luyện kỹ năng
                  </div>
                  {moreSkillEntries.map((entry) => {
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
                            <span className="block text-sm font-semibold leading-tight">{entry.label}</span>
                            <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                              {entry.subtitle}
                            </span>
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Nhóm 2: Kết nối */}
              {moreConnectEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--text3)' }}>
                    Kết nối
                  </div>
                  {moreConnectEntries.map((entry) => {
                    const Icon = NAV_ICON_MAP[entry.iconKey];
                    const active = isNavEntryActive(entry, activeTab);
                    const isMessages = entry.id === 'messages';
                    return (
                      <button
                        key={entry.testId}
                        type="button"
                        data-testid={isMessages ? 'mobile-more-nav-messages' : `mobile-${entry.testId}`}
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
                            <span className="block text-sm font-semibold leading-tight">{entry.label}</span>
                            <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                              {entry.subtitle}
                            </span>
                          </span>
                        </span>
                        {isMessages && chatUnreadCount > 0 ? (
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white tabular-nums"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                          </span>
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Nhóm 3: Cá nhân */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--text3)' }}>
                  Cá nhân
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {morePersonalEntries.map((entry) => {
                    const Icon = NAV_ICON_MAP[entry.iconKey];
                    const active = isNavEntryActive(entry, activeTab);
                    return (
                      <button
                        key={entry.testId}
                        type="button"
                        data-testid={`mobile-${entry.testId}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => handlePickFromMore(entry.id)}
                        className="min-h-[52px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--accent-text)' : 'var(--text)',
                        }}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold leading-tight">{entry.label}</span>
                      </button>
                    );
                  })}
                  {(currentUser?.role === 'teacher' ||
                    currentUser?.role === 'club_leader' ||
                    currentUser?.role === 'admin') && (
                    <Link
                      href="/giao-vien"
                      data-testid="mobile-nav-teacher-portal"
                      onClick={() => setMoreOpen(false)}
                      className="min-h-[52px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    >
                      <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                      <span className="text-xs font-semibold leading-tight">Lớp học / CLB</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    data-testid="mobile-more-nav-settings"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenAccountModal();
                    }}
                    className="min-h-[52px] px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <Settings className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold leading-tight">Hồ sơ &amp; Cài đặt</span>
                  </button>
                </div>
              </div>
            </div>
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
              {chatUnreadCount > 0 && (
                <span
                  className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                </span>
              )}
            </div>
            <span className={isMoreActive || moreOpen ? 'font-semibold' : ''}>
              {moreActiveLabel}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}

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
