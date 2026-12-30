'use client';

import React, { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { canAccessAdminSection } from '@/lib/admin-rbac';
import type { PublicAuthUser } from '@/lib/auth-db.server';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { SECTION_META, type AdminSection, type AdminUserRow } from './tabs/admin-types';

export interface AdminSidebarNavItem {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

interface AdminGlobalSearchModalProps {
  open: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  onClose: () => void;
  currentUser: PublicAuthUser;
  navItems: AdminSidebarNavItem[];
  allUsers: AdminUserRow[];
  canViewUsers: boolean;
  onSelectSection: (section: AdminSection) => void;
  onInspectUser: (user: AdminUserRow) => void;
}

export function AdminGlobalSearchModal({
  open,
  query,
  onQueryChange,
  onClose,
  currentUser,
  navItems,
  allUsers,
  canViewUsers,
  onSelectSection,
  onInspectUser,
}: AdminGlobalSearchModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogA11y(open, panelRef);
  useModalEscape(open, onClose);
  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedSections = navItems
    .filter((it) => canAccessAdminSection(currentUser, it.id))
    .filter((it) => {
      if (!q) return true;
      const meta = SECTION_META[it.id];
      return (
        it.label.toLowerCase().includes(q) ||
        meta.title.toLowerCase().includes(q) ||
        meta.subtitle.toLowerCase().includes(q)
      );
    });

  const matchedUsers = canViewUsers
    ? allUsers
        .filter((u) => {
          if (!q) return false;
          return (
            u.username.toLowerCase().includes(q) ||
            u.displayName.toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh quản trị"
      data-testid="admin-global-search-modal"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Tìm phân khu quản trị hoặc tài khoản (tên, @username, email)..."
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg cursor-pointer"
            style={{ color: 'var(--text3)' }}
            aria-label="Đóng tìm nhanh"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-3 space-y-3 text-xs">
          <div>
            <div
              className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text3)' }}
            >
              Phân khu quản trị ({matchedSections.length})
            </div>
            <div className="space-y-0.5">
              {matchedSections.map((it) => {
                const Icon = it.icon;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(it.id);
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer hover:opacity-85"
                    style={{ backgroundColor: 'var(--bg)' }}
                  >
                    <span style={{ color: 'var(--accent-text)' }}>
                      <Icon className="w-4 h-4 shrink-0" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{it.label}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                        {SECTION_META[it.id].subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {matchedUsers.length > 0 && (
            <div>
              <div
                className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text3)' }}
              >
                Tài khoản khớp ({matchedUsers.length})
              </div>
              <div className="space-y-0.5">
                {matchedUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onInspectUser(u);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left cursor-pointer hover:opacity-85"
                    style={{ backgroundColor: 'var(--bg)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{u.displayName}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                        @{u.username} · {u.role}
                      </div>
                    </div>
                    <span
                      className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      Xem hồ sơ
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
