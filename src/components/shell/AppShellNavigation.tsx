'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import {
  Flame,
  HelpCircle,
  LogOut,
  MessageCircle,
  Moon,
  Search,
  Shield,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { PublicAuthUser } from '@/lib/auth-db.server';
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
  effectiveStreak: number;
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
  effectiveStreak,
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
  return (
    <aside
      className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r z-30"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* Brand */}
      <button
        type="button"
        onClick={() => onSelectTab('home')}
        className="w-full h-16 px-5 flex items-center gap-3 border-b cursor-pointer text-left"
        style={{ borderColor: 'var(--border)' }}
      >
        <WordNestLogo size={34} />
        <div>
          <div
            className="font-serif-display font-semibold text-lg leading-none"
            style={{ color: 'var(--accent-text)' }}
          >
            WordNest
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
            Học tiếng Anh
          </div>
        </div>
      </button>

      {/* Admin Return-to-Console Switcher */}
      {currentUser.role === 'admin' && (
        <div className="px-3 pt-3">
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
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={onOpenPalette}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer"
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

      {/* Primary 5-Item Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        aria-label="Điều hướng chính"
        data-testid="desktop-primary-nav"
      >
        {primaryNavItems.map((item) => {
          const Icon = item.icon;
          const active = item.match;
          return (
            <button
              key={item.testId}
              type="button"
              data-testid={item.testId}
              aria-current={active ? 'page' : undefined}
              onPointerEnter={() => prefetchTabView(item.id)}
              onFocus={() => prefetchTabView(item.id)}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                active ? 'font-semibold' : 'font-medium hover:bg-black/[0.025]'
              }`}
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                color: active ? 'var(--accent-text)' : 'var(--text2)',
              }}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className="w-4.5 h-4.5 shrink-0"
                  style={{ color: active ? 'var(--accent-text)' : 'var(--text3)' }}
                />
                <span className="min-w-0">
                  <span className="block text-[14px] leading-tight truncate">{item.label}</span>
                  <span
                    className="block text-[11px] font-normal leading-tight mt-0.5 truncate"
                    style={{
                      color: active ? 'var(--accent-text)' : 'var(--text3)',
                      opacity: active ? 0.85 : 1,
                    }}
                  >
                    {item.subtitle}
                  </span>
                </span>
              </span>
              {item.badge && (
                <span
                  className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
                  style={{
                    backgroundColor: active ? 'var(--card)' : 'var(--bg2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* In-App Learning Chat Entry (non-intrusive secondary destination below 5 core study tabs) */}
        <div className="pt-3 mt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            data-testid="nav-messages"
            aria-current={activeTab === 'messages' ? 'page' : undefined}
            onPointerEnter={() => prefetchTabView('messages')}
            onFocus={() => prefetchTabView('messages')}
            onClick={() => onSelectTab('messages')}
            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === 'messages' ? 'font-semibold' : 'font-medium hover:bg-black/[0.025]'
            }`}
            style={{
              backgroundColor: activeTab === 'messages' ? 'var(--accent-soft)' : 'transparent',
              color: activeTab === 'messages' ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            <span className="flex items-center gap-3 min-w-0">
              <MessageCircle
                className="w-4.5 h-4.5 shrink-0"
                style={{
                  color: activeTab === 'messages' ? 'var(--accent-text)' : 'var(--text3)',
                }}
              />
              <span className="min-w-0">
                <span className="block text-[14px] leading-tight truncate">Tin nhắn</span>
                <span
                  className="block text-[11px] font-normal leading-tight mt-0.5 truncate"
                  style={{
                    color: activeTab === 'messages' ? 'var(--accent-text)' : 'var(--text3)',
                    opacity: activeTab === 'messages' ? 0.85 : 1,
                  }}
                >
                  Hỗ trợ · Lớp học · Bạn bè
                </span>
              </span>
            </span>
            {chatUnreadCount > 0 && (
              <span
                data-testid="desktop-chat-unread-badge"
                className="text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Minimized Update Pill */}
      {hasAvailableUpdate && !updateModalOpen && (
        <div className="px-3 pb-2">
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

      {/* Footer Controls */}
      <div className="p-3 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2 px-0.5">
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
                Hồ sơ &amp; Cài đặt
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80 shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
            title="Đăng xuất"
            aria-label="Đăng xuất"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            {effectiveStreak} ngày
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="desktop-quick-help-btn"
              onClick={onOpenQuickHelp}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg2)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
              title="Hướng dẫn nhanh & Chỉ tay trên màn hình"
              aria-label="Mở hướng dẫn nhanh"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg2)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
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
  theme,
  hasAvailableUpdate,
  updateModalOpen,
  latestVersion,
  onSelectHome,
  onOpenMessages,
  onBackToAdmin,
  onOpenUpdateModal,
  onOpenQuickHelp,
  onOpenPalette,
  onOpenAccountModal,
  onToggleTheme,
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
        className="flex items-center gap-2 min-h-[40px] cursor-pointer shrink-0"
      >
        <WordNestLogo size={30} />
        <span
          className="font-serif-display font-semibold text-base sm:text-lg"
          style={{ color: 'var(--accent-text)' }}
        >
          WordNest
        </span>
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
          data-testid="mobile-nav-messages"
          onPointerEnter={() => prefetchTabView('messages')}
          onClick={onOpenMessages}
          className="relative w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: activeTab === 'messages' ? 'var(--accent-soft)' : 'var(--bg2)',
            borderColor: activeTab === 'messages' ? 'var(--border2)' : 'var(--border)',
            color: activeTab === 'messages' ? 'var(--accent-text)' : 'var(--text2)',
          }}
          aria-label="Mở Tin nhắn"
          title="Tin nhắn"
        >
          <MessageCircle className="w-4 h-4" />
          {chatUnreadCount > 0 && (
            <span
              data-testid="mobile-chat-unread-badge"
              className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="mobile-quick-help-btn"
          onClick={onOpenQuickHelp}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--bg2)',
            borderColor: 'var(--border)',
            color: 'var(--accent-text)',
          }}
          aria-label="Mở hướng dẫn nhanh"
          title="Hướng dẫn nhanh"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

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
        >
          <Search className="w-4 h-4" />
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

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--bg2)',
            borderColor: 'var(--border)',
            color: 'var(--accent-text)',
          }}
          aria-label="Đổi chế độ sáng tối"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  primaryNavItems: PrimaryNavItem[];
  onSelectTab: (tab: NavTab) => void;
}

export function MobileBottomNav({ primaryNavItems, onSelectTab }: MobileBottomNavProps) {
  return (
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
        {primaryNavItems.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.testId}
              type="button"
              data-testid={`mobile-${tab.testId}`}
              aria-current={tab.match ? 'page' : undefined}
              onPointerEnter={() => prefetchTabView(tab.id)}
              onClick={() => onSelectTab(tab.id)}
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
                {tab.badge && (
                  <span
                    className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {Number(tab.badge) > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </div>
              <span className={tab.match ? 'font-semibold' : ''}>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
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
