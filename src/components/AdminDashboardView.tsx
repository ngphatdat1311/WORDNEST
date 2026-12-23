'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  FileJson,
  GraduationCap,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { AuditLogEntry, PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { useWordNestStore } from '@/store/useWordNestStore';

interface AdminUserRow extends PublicAuthUser {
  stats: {
    wordsCount: number;
    examsCount: number;
    lessonsCount: number;
    streakCount: number;
    payloadBytes: number;
    syncedAt: string | null;
  };
}

interface AdminOverviewData {
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  users: AdminUserRow[];
  totals: {
    totalUsers: number;
    activeUsers: number;
    totalWords: number;
    totalExams: number;
    totalLessons: number;
    totalBytes: number;
  };
  auditLogs: AuditLogEntry[];
}

type AdminSubTab = 'users' | 'database' | 'cloud';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Chưa có';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function AdminDashboardView({ currentUser }: { currentUser: PublicAuthUser }) {
  const showToast = useWordNestStore((s) => s.showToast);
  const [subTab, setSubTab] = useState<AdminSubTab>('users');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);

  // Create user modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'learner' | 'admin'>('learner');
  const [creating, setCreating] = useState(false);

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetting, setResetting] = useState(false);

  // Database explorer state
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [jsonLoading, setJsonLoading] = useState(false);
  const [jsonSaving, setJsonSaving] = useState(false);
  const [jsonEditorText, setJsonEditorText] = useState('');
  const [jsonMeta, setJsonMeta] = useState<{ updatedAt: string | null; payloadBytes: number } | null>(null);
  const fileImportRef = useRef<HTMLInputElement | null>(null);

  // Copy D1 commands feedback
  const [copiedD1, setCopiedD1] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const data = (await res.json()) as AdminOverviewData & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể tải dữ liệu Admin.');
      setOverview(data);
      setSelectedUserId((prev) => prev || data.users[0]?.id || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải dữ liệu quản trị.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/overview', { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json()) as AdminOverviewData & { error?: string };
        if (!active) return;
        if (!res.ok) throw new Error(data.error || 'Không thể tải dữ liệu Admin.');
        setOverview(data);
        setSelectedUserId((prev) => prev || data.users[0]?.id || '');
      })
      .catch((err) => {
        if (!active) return;
        showToast(err instanceof Error ? err.message : 'Lỗi tải dữ liệu quản trị.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const loadUserJson = useCallback(
    async (userId: string) => {
      if (!userId) return;
      setJsonLoading(true);
      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/data`, {
          cache: 'no-store',
        });
        const data = (await res.json()) as {
          payload?: unknown;
          updatedAt?: string | null;
          stats?: { payloadBytes: number };
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Không thể đọc dữ liệu người dùng.');
        setJsonEditorText(
          data.payload ? JSON.stringify(data.payload, null, 2) : JSON.stringify({ words: [], examHistory: [] }, null, 2)
        );
        setJsonMeta({
          updatedAt: data.updatedAt || null,
          payloadBytes: data.stats?.payloadBytes || 0,
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Lỗi đọc JSON từ DB.', 'error');
      } finally {
        setJsonLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (subTab !== 'database' || !selectedUserId) return;
    let active = true;
    void fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          payload?: unknown;
          updatedAt?: string | null;
          stats?: { payloadBytes: number };
          error?: string;
        };
        if (!active) return;
        if (!res.ok) throw new Error(data.error || 'Không thể đọc dữ liệu người dùng.');
        setJsonEditorText(
          data.payload ? JSON.stringify(data.payload, null, 2) : JSON.stringify({ words: [], examHistory: [] }, null, 2)
        );
        setJsonMeta({
          updatedAt: data.updatedAt || null,
          payloadBytes: data.stats?.payloadBytes || 0,
        });
      })
      .catch((err) => {
        if (!active) return;
        showToast(err instanceof Error ? err.message : 'Lỗi đọc JSON từ DB.', 'error');
      })
      .finally(() => {
        if (active) setJsonLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subTab, selectedUserId, showToast]);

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
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo tài khoản.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleDisable = async (u: AdminUserRow) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled: !u.disabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể đổi trạng thái tài khoản.');
      showToast(
        u.disabled ? `Đã mở khóa tài khoản ${u.username}.` : `Đã khóa tài khoản ${u.username}.`,
        'success'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.', 'error');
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
      showToast(`Đã cập nhật mật khẩu mới cho "${resetTarget.username}".`, 'success');
      setResetTarget(null);
      setResetPasswordVal('');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteUser = async (u: AdminUserRow) => {
    if (!window.confirm(`Xóa vĩnh viễn tài khoản "${u.username}" và toàn bộ dữ liệu học của họ?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa tài khoản.');
      showToast(`Đã xóa tài khoản "${u.username}".`, 'success');
      if (selectedUserId === u.id) setSelectedUserId('');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa tài khoản.', 'error');
    }
  };

  const handleSaveUserJson = async () => {
    if (!selectedUserId) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonEditorText);
    } catch {
      showToast('Cú pháp JSON không hợp lệ. Vui lòng kiểm tra lại trước khi lưu.', 'error');
      return;
    }
    setJsonSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: parsed }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể lưu JSON vào DB.');
      showToast('Đã ghi dữ liệu mới vào Database thành công!', 'success');
      await Promise.all([loadOverview(), loadUserJson(selectedUserId)]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu dữ liệu DB.', 'error');
    } finally {
      setJsonSaving(false);
    }
  };

  const handleResetUserProgress = async () => {
    if (!selectedUserId) return;
    const target = overview?.users.find((u) => u.id === selectedUserId);
    if (!window.confirm(`Đặt lại (xóa sạch) dữ liệu học trên DB của "${target?.username || selectedUserId}"?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể reset dữ liệu.');
      showToast('Đã đặt lại dữ liệu DB của tài khoản này.', 'success');
      await Promise.all([loadOverview(), loadUserJson(selectedUserId)]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đặt lại dữ liệu.', 'error');
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setJsonEditorText(JSON.stringify(parsed, null, 2));
      showToast('Đã nạp file JSON vào trình chỉnh sửa. Bấm "Lưu vào DB" để áp dụng.', 'default');
    } catch {
      showToast('File chọn không phải JSON hợp lệ.', 'error');
    }
  };

  const handleDownloadUserJson = () => {
    const target = overview?.users.find((u) => u.id === selectedUserId);
    const blob = new Blob([jsonEditorText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-${target?.username || 'user'}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const d1Commands = `cd cloudflare/d1-worker
npx wrangler login
npx wrangler d1 create wordnest-db
npx wrangler d1 execute wordnest-db --remote --file=./schema.sql
npx wrangler secret put WORKER_SECRET
npx wrangler deploy`;

  const selectedUser = overview?.users.find((u) => u.id === selectedUserId) || null;
  const adminRecord = overview?.users.find((u) => u.id === currentUser.id);

  return (
    <div data-testid="admin-dashboard" className="space-y-5">
      {/* ═══ HEADER BAR ═══ */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-serif-display text-xl font-bold leading-tight">
                Quản trị Database &amp; Tài khoản
              </h1>
              <span
                data-testid="admin-storage-badge"
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{
                  backgroundColor:
                    overview?.storageMode === 'cloudflare_d1'
                      ? 'rgba(22,163,74,0.12)'
                      : 'var(--bg2)',
                  color:
                    overview?.storageMode === 'cloudflare_d1' ? '#15803D' : 'var(--text2)',
                }}
              >
                {overview?.storageMode === 'cloudflare_d1' ? (
                  <>
                    <Cloud className="w-3 h-3" /> Cloudflare D1 (5GB Free)
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3 h-3" /> Local DB (Sẵn sàng nối D1)
                  </>
                )}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Cấp tài khoản nội bộ (không đăng ký công khai), quản lý dữ liệu học và sao lưu toàn hệ thống.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <a
            href="/api/admin/export-all"
            className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Sao lưu toàn DB
          </a>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Cấp tài khoản
          </button>
        </div>
      </div>

      {/* Default Admin Password Security Reminder */}
      {adminRecord?.mustChangePassword && (
        <div
          className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'rgba(217,119,6,0.09)',
            borderColor: 'rgba(217,119,6,0.3)',
            color: '#B45309',
          }}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Tài khoản <strong>admin</strong> đang dùng mật khẩu khởi tạo mặc định. Nên đổi mật khẩu riêng ngay!
          </span>
          <button
            type="button"
            onClick={() => {
              setResetTarget(adminRecord);
              setResetPasswordVal('');
            }}
            className="px-3 py-1 rounded-lg font-semibold text-white cursor-pointer"
            style={{ backgroundColor: '#B45309' }}
          >
            Đổi mật khẩu Admin
          </button>
        </div>
      )}

      {/* ═══ KPI STRIP ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Tài khoản hệ thống',
            value: overview ? `${overview.totals.activeUsers}/${overview.totals.totalUsers}` : '—',
            sub: 'Đang hoạt động',
            icon: Users,
          },
          {
            label: 'Tổng từ vựng lưu DB',
            value: overview ? overview.totals.totalWords.toLocaleString('vi-VN') : '—',
            sub: 'Cộng dồn mọi học viên',
            icon: BookOpen,
          },
          {
            label: 'Tổng lượt nộp đề',
            value: overview ? overview.totals.totalExams.toLocaleString('vi-VN') : '—',
            sub: `${overview?.totals.totalLessons || 0} bài nghe YouTube`,
            icon: GraduationCap,
          },
          {
            label: 'Dung lượng dữ liệu',
            value: overview ? formatBytes(overview.totals.totalBytes) : '—',
            sub: overview?.storageMode === 'cloudflare_d1' ? 'Hạn mức 5 GB D1' : 'JSON DB cục bộ',
            icon: Database,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border p-3.5 sm:p-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                  {card.label}
                </span>
                <Icon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              </div>
              <div className="font-serif-display text-xl sm:text-2xl font-bold">{card.value}</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* ═══ SUB-TAB SWITCHER ═══ */}
      <div
        className="p-1 rounded-2xl border inline-flex flex-wrap gap-1"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {(
          [
            { id: 'users', label: 'Tài khoản học viên', icon: Users },
            { id: 'database', label: 'Quản lý dữ liệu DB', icon: FileJson },
            { id: 'cloud', label: 'Cloudflare D1 & Nhật ký', icon: Cloud },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text2)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ═══ TAB 1: USER MANAGEMENT ═══ */}
      {subTab === 'users' && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {loading && !overview ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách tài khoản...
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {(overview?.users || []).map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <div
                    key={u.id}
                    data-testid={`admin-user-row-${u.username}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{u.displayName}</span>
                        <code
                          className="text-xs px-2 py-0.5 rounded-md font-mono"
                          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                        >
                          @{u.username}
                        </code>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor:
                              u.role === 'admin' ? 'var(--accent-soft)' : 'var(--green-soft)',
                            color: u.role === 'admin' ? 'var(--accent)' : 'var(--green)',
                          }}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Học viên'}
                        </span>
                        {u.disabled && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: 'var(--red)' }}
                          >
                            Đã khóa
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] flex items-center gap-3 flex-wrap" style={{ color: 'var(--text3)' }}>
                        <span>{u.stats.wordsCount} từ vựng</span>
                        <span>·</span>
                        <span>{u.stats.examsCount} đề đã nộp</span>
                        <span>·</span>
                        <span>Streak {u.stats.streakCount} ngày</span>
                        <span>·</span>
                        <span>DB {formatBytes(u.stats.payloadBytes)}</span>
                        <span>·</span>
                        <span>Đăng nhập: {formatDateTime(u.lastLoginAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId(u.id);
                          setSubTab('database');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        <Database className="w-3.5 h-3.5" />
                        Xem DB
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(u);
                          setResetPasswordVal('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Đổi MK
                      </button>
                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleDisable(u)}
                            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                          >
                            {u.disabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            {u.disabled ? 'Mở' : 'Khóa'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(u)}
                            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--red)',
                            }}
                            title={`Xóa tài khoản ${u.username}`}
                            aria-label={`Xóa tài khoản ${u.username}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══ TAB 2: DATABASE EXPLORER ═══ */}
      {subTab === 'database' && (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <label htmlFor="admin-db-user-select" className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                Chọn bản ghi người dùng:
              </label>
              <select
                id="admin-db-user-select"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="h-9 px-3 rounded-xl border text-xs font-semibold outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {(overview?.users || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName} (@{u.username}) — {u.stats.wordsCount} từ, {u.stats.examsCount} đề
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={fileImportRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileImportRef.current?.click()}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                Nạp file JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadUserJson}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <Download className="w-3.5 h-3.5" />
                Tải JSON
              </button>
              <button
                type="button"
                onClick={() => void handleResetUserProgress()}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset tiến độ
              </button>
              <button
                type="button"
                disabled={jsonSaving || jsonLoading}
                onClick={() => void handleSaveUserJson()}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {jsonSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Lưu vào DB
              </button>
            </div>
          </div>

          {selectedUser && (
            <div className="text-[11px] flex items-center gap-3 flex-wrap" style={{ color: 'var(--text3)' }}>
              <span>User ID: <code>{selectedUser.id}</code></span>
              <span>·</span>
              <span>Dung lượng: {formatBytes(jsonMeta?.payloadBytes || 0)}</span>
              <span>·</span>
              <span>Cập nhật gần nhất: {formatDateTime(jsonMeta?.updatedAt || null)}</span>
            </div>
          )}

          {jsonLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
              <Loader2 className="w-4 h-4 animate-spin" /> Đang tải bản ghi JSON...
            </div>
          ) : (
            <textarea
              data-testid="admin-json-editor"
              value={jsonEditorText}
              onChange={(e) => setJsonEditorText(e.target.value)}
              spellCheck={false}
              rows={16}
              className="w-full rounded-xl border p-3.5 font-mono text-xs leading-relaxed outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          )}
        </div>
      )}

      {/* ═══ TAB 3: CLOUDFLARE D1 & AUDIT LOGS ═══ */}
      {subTab === 'cloud' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-sm inline-flex items-center gap-2">
                <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Kết nối Cloudflare D1 (5GB Miễn phí)
              </h2>
              {overview?.storageMode !== 'cloudflare_d1' && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(d1Commands);
                    setCopiedD1(true);
                    setTimeout(() => setCopiedD1(false), 1800);
                  }}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  {copiedD1 ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedD1 ? 'Đã copy' : 'Copy lệnh'}
                </button>
              )}
            </div>
            {overview?.storageMode === 'cloudflare_d1' ? (
              <div
                className="rounded-xl border p-3.5 text-xs space-y-1.5"
                style={{
                  backgroundColor: 'rgba(22,163,74,0.08)',
                  borderColor: 'rgba(22,163,74,0.25)',
                  color: '#15803D',
                }}
              >
                <div className="font-semibold">✓ Đang hoạt động ổn định trên Cloudflare D1</div>
                <div className="text-[11px] opacity-90 break-all">
                  Worker Endpoint: <code className="font-mono">{overview.d1WorkerUrl}</code>
                </div>
                <div className="text-[11px] opacity-85">
                  Hạn mức 5GB miễn phí vĩnh viễn · Không tự ngủ đông · Tự động tách dữ liệu riêng theo từng tài khoản.
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Hiện đang chạy Local DB (data/wordnest-auth-db.json). Để chuyển sang Cloudflare D1 miễn phí 5GB không ngủ đông, chạy 6 lệnh dưới đây rồi thêm WORDNEST_D1_WORKER_URL &amp; WORDNEST_D1_API_SECRET vào .env.local:
                </p>
                <pre
                  className="rounded-xl border p-3 text-[11px] font-mono overflow-x-auto leading-relaxed"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {d1Commands}
                </pre>
              </>
            )}
          </div>

          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h2 className="font-semibold text-sm">Nhật ký hoạt động gần đây</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(overview?.auditLogs || []).length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text3)' }}>Chưa có nhật ký.</p>
              ) : (
                (overview?.auditLogs || []).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border px-3 py-2 text-xs space-y-0.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        @{log.actor} · <code className="font-mono text-[11px]">{log.action}</code>
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text3)' }}>
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
                      {log.detail}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ CREATE USER MODAL ═══ */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-lg font-bold">Cấp tài khoản mới</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text3)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tên đăng nhập (không dấu)</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="vd: hocvien4"
                  className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tên hiển thị</label>
                <input
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="vd: Minh Anh"
                  className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mật khẩu (tối thiểu 6 ký tự)</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu cấp cho học viên"
                  className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Vai trò</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value === 'admin' ? 'admin' : 'learner')}
                  className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <option value="learner">Học viên (chỉ học &amp; đồng bộ tiến độ cá nhân)</option>
                  <option value="admin">Quản trị viên (Admin quản lý toàn DB)</option>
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

      {/* ═══ RESET PASSWORD MODAL ═══ */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-lg font-bold">
                Đổi mật khẩu @{resetTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text3)' }}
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
    </div>
  );
}
