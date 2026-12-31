'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Cloud,
  ExternalLink,
  GraduationCap,
  HardDrive,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { canAccessAdminSection } from '@/lib/admin-rbac';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { BrandLogo } from '../ui/BrandLogo';
import {
  getInitials,
  type AdminPortalShellProps,
  type AdminSection,
} from './tabs/admin-types';

export interface AdminSidebarItem {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  badge?: string;
}

export interface AdminSidebarGroup {
  title: string;
  items: AdminSidebarItem[];
}

export interface AdminShellChromeProps {
  currentUser: AdminPortalShellProps['currentUser'];
  theme: AdminPortalShellProps['theme'];
  onToggleTheme: AdminPortalShellProps['onToggleTheme'];
  onLogout: AdminPortalShellProps['onLogout'];
  onEnterLearnerMode?: AdminPortalShellProps['onEnterLearnerMode'];
  section: AdminSection;
  activeMeta: { title: string; subtitle: string };
  sidebarGroups: AdminSidebarGroup[];
  mobileMenuOpen: boolean;
  onSetMobileMenuOpen: (open: boolean) => void;
  onSelectSection: (section: AdminSection) => void;
  storageMode?: string;
  isOwner: boolean;
  scopeSummaryLabel: string;
  liveMaintenanceOn: boolean;
  currentAdminTotpEnabled: boolean;
  loading: boolean;
  checkingHealth: boolean;
  canSupportUsers: boolean;
  onOpenGlobalSearch: () => void;
  onOpenTwoFactorModal: () => void;
  onRefreshAll: () => void;
  onOpenCreateModal: () => void;
  children: React.ReactNode;
}

export function AdminShellChrome({
  currentUser,
  theme,
  onToggleTheme,
  onLogout,
  onEnterLearnerMode,
  section,
  activeMeta,
  sidebarGroups,
  mobileMenuOpen,
  onSetMobileMenuOpen,
  onSelectSection,
  storageMode,
  isOwner,
  scopeSummaryLabel,
  liveMaintenanceOn,
  currentAdminTotpEnabled,
  loading,
  checkingHealth,
  canSupportUsers,
  onOpenGlobalSearch,
  onOpenTwoFactorModal,
  onRefreshAll,
  onOpenCreateModal,
  children,
}: AdminShellChromeProps) {
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  useDialogA11y(mobileMenuOpen, mobileDrawerRef);
  useModalEscape(mobileMenuOpen, () => onSetMobileMenuOpen(false));

  const renderSidebarContent = () => {
    return (
      <div className="flex flex-col h-full">
        {/* Brand Block */}
        <div
          className="h-14 px-3.5 flex items-center justify-between gap-2 border-b shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer rounded-lg p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            <BrandLogo size="sm" showWordmark={false} />
            <div className="min-w-0">
              <div className="font-serif-display font-bold tracking-tight text-base leading-none truncate">
                WordNest
              </div>
              <div className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--text3)' }}>
                Admin Console
              </div>
            </div>
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => onSetMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--text3)' }}
              aria-label="Đóng menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation (filtered by server-verified Admin scopes — unified with Learner Sidebar Option 1) */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-4">
          {sidebarGroups
            .map((g) => ({
              ...g,
              items: g.items.filter((it) => canAccessAdminSection(currentUser, it.id)),
            }))
            .filter((g) => g.items.length > 0)
            .map((group) => (
              <div key={group.title}>
                <div
                  className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text3)' }}
                >
                  {group.title}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`admin-nav-${item.id}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onSelectSection(item.id)}
                        className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                          active ? 'font-semibold' : 'font-medium hover:bg-[var(--bg2)]/70'
                        }`}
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
                        <span className="flex items-center gap-2.5 min-w-0 text-left">
                          <Icon
                            className="w-4 h-4 shrink-0"
                            style={{ color: active ? 'var(--accent)' : 'var(--text3)' }}
                          />
                          <span className="whitespace-normal leading-tight">{item.label}</span>
                        </span>
                        {item.badge !== undefined && (
                          <span
                            className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
                            style={{
                              backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg2)',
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
        <div className="p-2.5 border-t space-y-2 shrink-0" style={{ borderColor: 'var(--border)' }}>
          {onEnterLearnerMode && (
            <button
              type="button"
              data-testid="admin-enter-learner-mode"
              onClick={() => {
                onSetMobileMenuOpen(false);
                onEnterLearnerMode();
              }}
              className="w-full px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--bg2)]/60"
              style={{
                backgroundColor: 'var(--card)',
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

          <Link
            href="/giao-vien"
            data-testid="admin-open-teacher-portal"
            className="w-full px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors hover:bg-[var(--bg2)]/60"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">Cổng Giáo viên &amp; CLB</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-65" />
          </Link>

          <div
            className="rounded-xl border p-2 flex items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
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
                className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg2)]"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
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
                className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--red-soft)]"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border)',
                  color: 'var(--red-text)',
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

  return (
    <>
      {/* ═══ DESKTOP FIXED LEFT SIDEBAR (>= lg) ═══ */}
      <aside
        className="hidden lg:block lg:w-[248px] lg:fixed lg:inset-y-0 border-r z-30"
        style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
      >
        {renderSidebarContent()}
      </aside>

      {/* ═══ MOBILE DRAWER OVERLAY (< lg) ═══ */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
        >
          <div
            className="fixed inset-0 backdrop-blur-xs"
            style={{ backgroundColor: 'var(--backdrop)' }}
            onClick={() => onSetMobileMenuOpen(false)}
          />
          <aside
            ref={mobileDrawerRef}
            className="relative w-72 max-w-[84vw] h-full border-r shadow-2xl z-10 overflow-y-auto"
            style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* ═══ RIGHT MAIN CONTENT SHELL ═══ */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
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
              onClick={() => onSetMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-sans font-bold tracking-tight text-base sm:text-lg leading-tight truncate">
                  {activeMeta.title}
                </h1>
                <span
                  data-testid="admin-env-pill"
                  className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold shrink-0"
                  style={{
                    backgroundColor: storageMode === 'cloudflare_d1' ? 'var(--green-soft)' : 'var(--bg2)',
                    borderColor: storageMode === 'cloudflare_d1' ? 'var(--green-border)' : 'var(--border)',
                    color: storageMode === 'cloudflare_d1' ? 'var(--green-text)' : 'var(--text2)',
                  }}
                >
                  {storageMode === 'cloudflare_d1' ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                  {storageMode === 'cloudflare_d1' ? 'Cloudflare D1' : 'Local DB'}
                </span>
                <span
                  data-testid="admin-scope-pill"
                  className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold shrink-0 max-w-[200px] truncate"
                  style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--zone-border)', color: 'var(--accent-text)' }}
                  title={`Phạm vi quyền: ${scopeSummaryLabel}`}
                >
                  <Shield className="w-3 h-3 shrink-0" />
                  <span className="truncate">{isOwner ? 'Owner' : scopeSummaryLabel}</span>
                </span>
              </div>
              <p className="hidden sm:block text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                {activeMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {liveMaintenanceOn && (
              <button
                type="button"
                onClick={() => onSelectSection('config')}
                className="hidden sm:inline-flex px-2.5 h-9 rounded-xl border text-[11px] font-bold items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--red-soft)',
                  borderColor: 'var(--red-border)',
                  color: 'var(--red-text)',
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                BẢO TRÌ ĐANG BẬT
              </button>
            )}
            <button
              type="button"
              data-testid="admin-global-search-btn"
              onClick={onOpenGlobalSearch}
              className="px-2.5 h-9 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text3)',
              }}
              title="Tìm nhanh phân khu hoặc tài khoản (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Tìm nhanh</span>
              <kbd
                className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded font-mono"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                Ctrl K
              </kbd>
            </button>
            <button
              type="button"
              data-testid="admin-2fa-header-btn"
              onClick={onOpenTwoFactorModal}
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
              onClick={onRefreshAll}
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
                onClick={onOpenCreateModal}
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
        <main
          id="main-content"
          tabIndex={-1}
          className={
            section === 'messages'
              ? 'flex-1 w-full px-4 sm:px-5 py-4 flex flex-col gap-4 min-h-0'
              : 'flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5'
          }
        >
          {children}
        </main>
      </div>
    </>
  );
}
