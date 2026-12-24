'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  Database,
  Download,
  FileJson,
  GraduationCap,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { AuditLogEntry, PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import type { PublicAiKey } from '@/lib/gemini-key-pool.server';
import type { AdminTelemetrySummary } from '@/lib/telemetry.server';
import { useWordNestStore } from '@/store/useWordNestStore';
import { AdminAiPromptPanel } from './admin/AdminAiPromptPanel';
import { AdminTwoFactorModal } from './admin/AdminTwoFactorModal';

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

interface SystemHealthData {
  checkedAt: string;
  storageMode: StorageBackendMode;
  d1WorkerUrl: string | null;
  d1Status: { reachable: boolean; latencyMs: number | null; detail: string };
  ai: {
    serverGeminiConfigured: boolean;
    totalKeys?: number;
    enabledKeys?: number;
    healthyKeys?: number;
  };
  catalog: {
    version: string;
    totalExams: number;
    keyedExams: number;
    unkeyedExams: number;
    latexExams: number;
    audioExams: number;
  };
  runtime: {
    nodeVersion: string;
    uptimeSec: number;
    rssMb: number;
    heapUsedMb: number;
  };
}

type AdminSection = 'overview' | 'users' | 'telemetry' | 'ai_keys' | 'prompts' | 'database' | 'system';

interface AdminPortalShellProps {
  currentUser: PublicAuthUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
}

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

export function AdminPortalShell({
  currentUser,
  theme,
  onToggleTheme,
  onLogout,
}: AdminPortalShellProps) {
  const gradId = `wnAdminLogo-${useId().replace(/:/g, '')}`;
  const showToast = useWordNestStore((s) => s.showToast);
  const toast = useWordNestStore((s) => s.toast);

  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Create account modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'learner' | 'admin'>('learner');
  const [creating, setCreating] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetting, setResetting] = useState(false);

  // Admin-only 2FA Authenticator modal
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);

  // Quick Cloudflare D1 Desktop Connector
  const [d1UrlInput, setD1UrlInput] = useState('');
  const [d1SecretInput, setD1SecretInput] = useState('');
  const [connectingD1, setConnectingD1] = useState(false);

  // Database explorer
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [jsonLoading, setJsonLoading] = useState(false);
  const [jsonSaving, setJsonSaving] = useState(false);
  const [jsonEditorText, setJsonEditorText] = useState('');
  const [jsonMeta, setJsonMeta] = useState<{ updatedAt: string | null; payloadBytes: number } | null>(null);
  const fileImportRef = useRef<HTMLInputElement | null>(null);

  const [copiedD1, setCopiedD1] = useState(false);

  // Shared Gemini AI Key Pool & Token/DB Telemetry state
  const [aiKeys, setAiKeys] = useState<PublicAiKey[]>([]);
  const [telemetry, setTelemetry] = useState<AdminTelemetrySummary | null>(null);
  const [checkingKeys, setCheckingKeys] = useState(false);
  const [checkingSingleKeyId, setCheckingSingleKeyId] = useState<string | null>(null);
  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeySecret, setNewKeySecret] = useState('');
  const [addingKey, setAddingKey] = useState(false);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setCheckingHealth(true);
    try {
      const [ovRes, hlRes, keyRes, telRes] = await Promise.all([
        fetch('/api/admin/overview', { cache: 'no-store' }),
        fetch('/api/admin/system-health', { cache: 'no-store' }),
        fetch('/api/admin/ai-keys', { cache: 'no-store' }),
        fetch('/api/admin/telemetry', { cache: 'no-store' }),
      ]);
      const ovData = (await ovRes.json()) as AdminOverviewData & { error?: string };
      if (!ovRes.ok) throw new Error(ovData.error || 'Không thể tải dữ liệu Admin.');
      setOverview(ovData);
      const firstLearner = ovData.users.find((u) => u.role === 'learner') || ovData.users[0];
      setSelectedUserId((prev) => prev || firstLearner?.id || '');
      if (hlRes.ok) {
        setHealth((await hlRes.json()) as SystemHealthData);
      }
      if (keyRes.ok) {
        const kd = (await keyRes.json()) as { keys?: PublicAiKey[] };
        if (Array.isArray(kd.keys)) setAiKeys(kd.keys);
      }
      if (telRes.ok) {
        setTelemetry((await telRes.json()) as AdminTelemetrySummary);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải hệ thống quản trị.', 'error');
    } finally {
      setLoading(false);
      setCheckingHealth(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch('/api/admin/overview', { cache: 'no-store' }),
      fetch('/api/admin/system-health', { cache: 'no-store' }),
      fetch('/api/admin/ai-keys', { cache: 'no-store' }),
      fetch('/api/admin/telemetry', { cache: 'no-store' }),
    ])
      .then(async ([ovRes, hlRes, keyRes, telRes]) => {
        const ovData = (await ovRes.json()) as AdminOverviewData & { error?: string };
        if (!active) return;
        if (!ovRes.ok) throw new Error(ovData.error || 'Không thể tải dữ liệu Admin.');
        setOverview(ovData);
        const firstLearner = ovData.users.find((u) => u.role === 'learner') || ovData.users[0];
        setSelectedUserId((prev) => prev || firstLearner?.id || '');
        if (hlRes.ok) {
          setHealth((await hlRes.json()) as SystemHealthData);
        }
        if (keyRes.ok) {
          const kd = (await keyRes.json()) as { keys?: PublicAiKey[] };
          if (Array.isArray(kd.keys)) setAiKeys(kd.keys);
        }
        if (telRes.ok) {
          setTelemetry((await telRes.json()) as AdminTelemetrySummary);
        }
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

  useEffect(() => {
    if (section !== 'database' || !selectedUserId) return;
    let active = true;
    void fetch(`/api/admin/users/${encodeURIComponent(selectedUserId)}/data`, { cache: 'no-store' })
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
          data.payload
            ? JSON.stringify(data.payload, null, 2)
            : JSON.stringify({ words: [], examHistory: [] }, null, 2)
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
  }, [section, selectedUserId, showToast]);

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

  const handleToggleDisable = async (u: AdminUserRow) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled: !u.disabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật trạng thái.');
      showToast(
        u.disabled ? `Đã mở khóa tài khoản ${u.username}.` : `Đã khóa tài khoản ${u.username}.`,
        'success'
      );
      await refreshAll();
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
      await refreshAll();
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
      await refreshAll();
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
      setJsonEditorText(JSON.stringify({ words: [], examHistory: [] }, null, 2));
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đặt lại dữ liệu.', 'error');
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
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

  const handleCheckAllAiKeys = async () => {
    setCheckingKeys(true);
    try {
      const res = await fetch('/api/admin/ai-keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        keys?: PublicAiKey[];
        healthyCount?: number;
        checkedCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Không thể kiểm tra Gemini Keys.');
      if (Array.isArray(data.keys)) setAiKeys(data.keys);
      showToast(
        `Đã kiểm tra xong: ${data.healthyCount ?? 0}/${data.checkedCount ?? 0} Gemini Pro Key hoạt động tốt!`,
        'success'
      );
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kiểm tra Gemini Key.', 'error');
    } finally {
      setCheckingKeys(false);
    }
  };

  const handleCheckSingleAiKey = async (id: string) => {
    setCheckingSingleKeyId(id);
    try {
      const res = await fetch('/api/admin/ai-keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json()) as { keys?: PublicAiKey[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể kiểm tra Key này.');
      if (Array.isArray(data.keys)) setAiKeys(data.keys);
      showToast('Đã cập nhật trạng thái trực tiếp của Key.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kiểm tra Key.', 'error');
    } finally {
      setCheckingSingleKeyId(null);
    }
  };

  const handleAddAiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingKey(true);
    try {
      const res = await fetch('/api/admin/ai-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newKeyLabel || `Gemini Pro #${aiKeys.length + 1}`, apiKey: newKeySecret }),
      });
      const data = (await res.json()) as { key?: PublicAiKey; error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể thêm Key mới.');
      showToast(
        data.key?.lastStatus === 'ok'
          ? `Đã thêm "${data.key.label}" — kiểm tra live thành công (${data.key.lastLatencyMs}ms)!`
          : `Đã thêm "${data.key?.label || 'Key mới'}" (trạng thái: ${data.key?.lastStatus || 'unknown'}).`,
        data.key?.lastStatus === 'ok' ? 'success' : 'default'
      );
      setShowAddKeyModal(false);
      setNewKeyLabel('');
      setNewKeySecret('');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm Gemini Key.', 'error');
    } finally {
      setAddingKey(false);
    }
  };

  const handleToggleAiKey = async (k: PublicAiKey) => {
    try {
      const res = await fetch(`/api/admin/ai-keys/${encodeURIComponent(k.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !k.enabled }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể đổi trạng thái Key.');
      showToast(k.enabled ? `Đã tạm tắt ${k.label}.` : `Đã bật lại ${k.label}.`, 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật Key.', 'error');
    }
  };

  const handleDeleteAiKey = async (k: PublicAiKey) => {
    if (!window.confirm(`Xóa key "${k.label}" (${k.maskedKey}) khỏi kho dùng chung?`)) return;
    try {
      const res = await fetch(`/api/admin/ai-keys/${encodeURIComponent(k.id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa Key.');
      showToast(`Đã xóa ${k.label}.`, 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa Key.', 'error');
    }
  };

  const handleConnectD1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d1UrlInput.trim() || !d1SecretInput.trim()) return;
    setConnectingD1(true);
    try {
      const res = await fetch('/api/admin/d1-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workerUrl: d1UrlInput.trim(),
          workerSecret: d1SecretInput.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; usersCount?: number; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || 'Không thể kết nối Cloudflare D1.');
      setD1SecretInput('');
      showToast(
        `Đã kết nối Cloudflare D1 thành công (${data.usersCount ?? 0} tài khoản)! Đang tải lại kho Key & DB...`,
        'success'
      );
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối Cloudflare D1.', 'error');
    } finally {
      setConnectingD1(false);
    }
  };

  const d1Commands = `cd cloudflare/d1-worker
npx wrangler login
npx wrangler d1 create wordnest-db
npx wrangler d1 execute wordnest-db --remote --file=./schema.sql
npx wrangler secret put WORKER_SECRET
npx wrangler deploy`;

  const learners = (overview?.users || []).filter((u) => u.role === 'learner');
  const admins = (overview?.users || []).filter((u) => u.role === 'admin');
  const adminRecord = admins.find((u) => u.id === currentUser.id);
  const currentAdminTotpEnabled = Boolean(
    adminRecord ? adminRecord.totpEnabled : currentUser.totpEnabled
  );
  const currentAdminRecoveryCount = adminRecord
    ? adminRecord.totpRecoveryCount
    : currentUser.totpRecoveryCount;
  const selectedUser = (overview?.users || []).find((u) => u.id === selectedUserId) || null;

  const navItems: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Tổng quan & Hệ thống', icon: Activity },
    { id: 'telemetry', label: 'Token AI & Dung lượng DB', icon: BarChart3 },
    { id: 'users', label: `Tài khoản (${overview?.totals.totalUsers ?? 0})`, icon: Users },
    { id: 'ai_keys', label: `Gemini AI Keys (${aiKeys.length})`, icon: Sparkles },
    { id: 'prompts', label: 'Prompt Gen Đề AI', icon: Wand2 },
    { id: 'database', label: 'Dữ liệu Database', icon: FileJson },
    { id: 'system', label: 'Cloudflare D1 & Nhật ký', icon: Server },
  ];

  return (
    <div
      data-testid="admin-portal"
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* ═══ DEDICATED ADMIN TOP NAVIGATION BAR ═══ */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <svg
              width={34}
              height={34}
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
              <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
            </svg>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif-display font-bold text-base sm:text-lg leading-none">
                  WordNest Admin
                </span>
                <span
                  data-testid="admin-storage-badge"
                  className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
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
                      <Cloud className="w-3 h-3" /> Cloudflare D1
                    </>
                  ) : (
                    <>
                      <HardDrive className="w-3 h-3" /> Local DB
                    </>
                  )}
                </span>
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                Bảng điều khiển hệ thống · @{currentUser.username}
              </div>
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
                color: currentAdminTotpEnabled ? '#15803D' : 'var(--amber-text)',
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
              className="px-2.5 sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Kiểm tra & làm mới toàn hệ thống"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || checkingHealth ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Kiểm tra</span>
            </button>
            <a
              href="/api/admin/export-all"
              className="px-2.5 sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              title="Sao lưu toàn bộ Database (.json)"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sao lưu DB</span>
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
              aria-label="Đổi giao diện sáng/tối"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="px-2.5 sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              aria-label="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* ═══ MAIN ADMIN CANVAS ═══ */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Default Admin Password Security Reminder */}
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
                Tài khoản <strong>admin</strong> đang dùng mật khẩu khởi tạo mặc định. Bạn nên đổi mật khẩu riêng ngay.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setResetTarget(adminRecord);
                setResetPasswordVal('');
              }}
              className="self-start sm:self-auto px-3.5 py-2 min-h-[36px] rounded-xl font-semibold text-white cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
              style={{ backgroundColor: '#B45309' }}
            >
              Đổi mật khẩu Admin
            </button>
          </div>
        )}

        {/* Admin-only 2FA Authenticator Security Reminder */}
        {!loading && !currentAdminTotpEnabled && (
          <div
            data-testid="admin-2fa-reminder-banner"
            className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'rgba(217,119,6,0.35)',
            }}
          >
            <div className="flex items-start sm:items-center gap-2.5 font-medium leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: 'var(--amber-text)' }} />
              <span>
                Tài khoản Admin <strong>@{currentUser.username}</strong> chưa bật{' '}
                <strong>xác thực 2 lớp (Authenticator 2FA)</strong>. Bật ngay để yêu cầu mã 6 số mỗi khi đăng nhập Admin (học viên không bị ảnh hưởng).
              </span>
            </div>
            <button
              type="button"
              data-testid="admin-2fa-banner-setup-btn"
              onClick={() => setShowTwoFactorModal(true)}
              className="self-start sm:self-auto px-3.5 py-2 min-h-[36px] rounded-xl font-semibold text-white cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Thiết lập 2FA ngay
            </button>
          </div>
        )}

        {/* Navigation Tabs + Quick Action */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div
            className="p-1 pr-6 rounded-2xl border flex items-center gap-1 overflow-x-auto no-scrollbar scroll-fade-x max-w-full"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="px-3 py-2 min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="self-start lg:self-auto px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 shadow-xs"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Cấp tài khoản học viên
          </button>
        </div>

        {/* ═══ SECTION 1: SYSTEM OVERVIEW & HEALTH DIAGNOSTICS ═══ */}
        {section === 'overview' && (
          <div className="space-y-5">
            {/* Top 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: 'Học viên hoạt động',
                  value: overview
                    ? `${learners.filter((u) => !u.disabled).length}/${learners.length}`
                    : '—',
                  sub: `${admins.length} tài khoản Admin`,
                  icon: Users,
                },
                {
                  label: 'Kho đề thi chung',
                  value: health ? `${health.catalog.totalExams} bộ đề` : '—',
                  sub: health
                    ? `${health.catalog.keyedExams} có đáp án · ${health.catalog.latexExams} LaTeX`
                    : 'Đang kiểm tra...',
                  icon: GraduationCap,
                },
                {
                  label: 'Dữ liệu học đã đồng bộ',
                  value: overview
                    ? `${overview.totals.totalWords.toLocaleString('vi-VN')} từ`
                    : '—',
                  sub: `${overview?.totals.totalExams || 0} lượt thi · ${overview?.totals.totalLessons || 0} bài nghe`,
                  icon: BookOpen,
                },
                {
                  label: 'Dung lượng Database',
                  value: overview ? formatBytes(overview.totals.totalBytes) : '—',
                  sub:
                    overview?.storageMode === 'cloudflare_d1'
                      ? 'Cloudflare D1 · Hạn mức 5 GB'
                      : 'Local JSON DB',
                  icon: Database,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="rounded-2xl border p-4"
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

            {/* Live System Health Checks */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-semibold text-sm inline-flex items-center gap-2">
                  <Activity className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Kiểm tra sức khỏe hệ thống (Live Diagnostics)
                </h2>
                <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Kiểm tra lúc: {formatDateTime(health?.checkedAt || null)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    title: 'Database chung',
                    ok:
                      health?.storageMode === 'cloudflare_d1'
                        ? Boolean(health.d1Status.reachable)
                        : Boolean(health),
                    status:
                      health?.storageMode === 'cloudflare_d1'
                        ? health.d1Status.detail
                        : 'Local DB hoạt động',
                    icon: Database,
                  },
                  {
                    title: 'Động cơ Gemini AI',
                    ok: Boolean(health?.ai.serverGeminiConfigured),
                    status:
                      health?.ai.totalKeys && health.ai.totalKeys > 0
                        ? `${health.ai.healthyKeys ?? health.ai.enabledKeys}/${health.ai.totalKeys} Gemini Pro Key sẵn sàng`
                        : health?.ai.serverGeminiConfigured
                          ? 'Đã cấu hình GEMINI_API_KEY'
                          : 'Chưa có Gemini API Key dùng chung',
                    icon: Sparkles,
                  },
                  {
                    title: 'Kho đề & Đáp án sách',
                    ok: Boolean(health && health.catalog.latexExams === health.catalog.totalExams),
                    status: health
                      ? `v${health.catalog.version} · ${health.catalog.keyedExams}/${health.catalog.totalExams} có key`
                      : 'Đang kiểm tra...',
                    icon: GraduationCap,
                  },
                  {
                    title: 'Máy chủ ứng dụng',
                    ok: Boolean(health),
                    status: health
                      ? `${health.runtime.nodeVersion} · RAM ${health.runtime.rssMb}MB`
                      : 'Đang kiểm tra...',
                    icon: Cpu,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-xl border p-3.5 space-y-1.5"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                          {item.title}
                        </span>
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: item.ok ? '#15803D' : '#B45309' }}
                        />
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
                        {item.status}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Learner Snapshot Table */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div
                className="px-4 py-3 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <h2 className="font-semibold text-sm">Tiến độ các tài khoản học viên</h2>
                <button
                  type="button"
                  onClick={() => setSection('users')}
                  className="px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center cursor-pointer hover:underline transition-colors"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Quản lý chi tiết →
                </button>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {learners.map((u) => (
                  <div
                    key={u.id}
                    data-testid={`admin-user-row-${u.username}`}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{u.displayName}</span>
                        <code
                          className="text-[11px] px-1.5 py-0.5 rounded font-mono"
                          style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                        >
                          @{u.username}
                        </code>
                        {u.disabled && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: 'var(--red)' }}
                          >
                            Đã khóa
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                        {u.stats.wordsCount} từ vựng · {u.stats.examsCount} đề đã nộp · Streak{' '}
                        {u.stats.streakCount} ngày · DB {formatBytes(u.stats.payloadBytes)} · Đăng nhập:{' '}
                        {formatDateTime(u.lastLoginAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setSection('database');
                      }}
                      className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <Database className="w-3.5 h-3.5" />
                      Mở DB
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══ SECTION 2: FULL USER MANAGEMENT ═══ */}
        {section === 'users' && (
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
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                            style={{
                              backgroundColor:
                                u.role === 'admin' ? 'var(--accent-soft)' : 'var(--green-soft)',
                              color: u.role === 'admin' ? 'var(--accent)' : 'var(--green)',
                            }}
                          >
                            {u.role === 'admin' ? (
                              <>
                                <Shield className="w-3 h-3" /> Quản trị hệ thống
                              </>
                            ) : (
                              'Học viên'
                            )}
                          </span>
                          {u.role === 'admin' && u.totpEnabled && (
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                              style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803D' }}
                            >
                              <ShieldCheck className="w-2.5 h-2.5" />
                              2FA
                            </span>
                          )}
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
                          {u.role === 'learner' ? (
                            <>
                              <span>{u.stats.wordsCount} từ vựng</span>
                              <span>·</span>
                              <span>{u.stats.examsCount} đề đã nộp</span>
                              <span>·</span>
                              <span>Streak {u.stats.streakCount} ngày</span>
                              <span>·</span>
                              <span>DB {formatBytes(u.stats.payloadBytes)}</span>
                              <span>·</span>
                            </>
                          ) : (
                            <>
                              <span>Tài khoản vận hành &amp; cấu hình hệ thống</span>
                              <span>·</span>
                            </>
                          )}
                          <span>Đăng nhập: {formatDateTime(u.lastLoginAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {u.role === 'learner' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserId(u.id);
                              setSection('database');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                          >
                            <Database className="w-3.5 h-3.5" />
                            Xem DB
                          </button>
                        )}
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

        {/* ═══ SECTION 2B: SHARED GEMINI PRO AI KEY POOL ═══ */}
        {section === 'ai_keys' && (
          <div
            data-testid="admin-ai-keys-panel"
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div
              className="p-4 sm:p-5 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <h2 className="font-semibold text-sm inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Cụm Gemini Pro API Key Dùng Chung ({aiKeys.filter((k) => k.enabled).length}/{aiKeys.length} đang bật)
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                  Tất cả học viên dùng chung và tự động xoay vòng qua các key đang bật (tự chuyển dự phòng khi chạm hạn mức).
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={checkingKeys || aiKeys.length === 0}
                  onClick={() => void handleCheckAllAiKeys()}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingKeys ? 'animate-spin' : ''}`} />
                  {checkingKeys ? 'Đang kiểm tra...' : 'Kiểm tra toàn bộ Key'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddKeyModal(true)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm Key mới
                </button>
              </div>
            </div>

            {aiKeys.length === 0 ? (
              <div className="py-12 text-center text-xs" style={{ color: 'var(--text3)' }}>
                Chưa có Gemini API Key nào trong kho dùng chung. Bấm &ldquo;Thêm Key mới&rdquo; để nạp ngay.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {aiKeys.map((k) => {
                  const isCheckingThis = checkingSingleKeyId === k.id || checkingKeys;
                  const statusBadge =
                    k.lastStatus === 'ok'
                      ? {
                          label: `✓ Hoạt động${k.lastLatencyMs ? ` · ${k.lastLatencyMs}ms` : ''}`,
                          bg: 'rgba(22,163,74,0.12)',
                          color: '#15803D',
                        }
                      : k.lastStatus === 'rate_limited'
                        ? { label: '⚠ Hết hạn mức (429)', bg: 'rgba(217,119,6,0.12)', color: '#B45309' }
                        : k.lastStatus === 'invalid' || k.lastStatus === 'error'
                          ? { label: '✕ Key lỗi / Hết hạn', bg: 'rgba(220,38,38,0.12)', color: 'var(--red)' }
                          : { label: 'Chưa kiểm tra', bg: 'var(--bg2)', color: 'var(--text3)' };
                  return (
                    <div
                      key={k.id}
                      data-testid={`admin-ai-key-${k.id}`}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border)', opacity: k.enabled ? 1 : 0.6 }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{k.label}</span>
                          <code
                            className="text-xs px-2 py-0.5 rounded-md font-mono"
                            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                          >
                            {k.maskedKey}
                          </code>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: statusBadge.bg, color: statusBadge.color }}
                          >
                            {statusBadge.label}
                          </span>
                          {!k.enabled && (
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                            >
                              Đang tắt
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] flex items-center gap-3 flex-wrap" style={{ color: 'var(--text3)' }}>
                          <span>Định dạng: {k.keyFormat}</span>
                          <span>·</span>
                          <span>Kiểm tra gần nhất: {formatDateTime(k.lastCheckedAt)}</span>
                          {k.lastError && (
                            <>
                              <span>·</span>
                              <span style={{ color: 'var(--red)' }}>{k.lastError.slice(0, 90)}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isCheckingThis}
                          onClick={() => void handleCheckSingleAiKey(k.id)}
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          <RefreshCw className={`w-3 h-3 ${isCheckingThis ? 'animate-spin' : ''}`} />
                          Test
                        </button>
                        {k.source === 'database' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleToggleAiKey(k)}
                              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-85"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                            >
                              {k.enabled ? 'Tắt' : 'Bật'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAiKey(k)}
                              className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--red)' }}
                              aria-label={`Xóa ${k.label}`}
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

        {/* ═══ SECTION: TOKEN AI & DATABASE SIZE / GROWTH MONITOR ═══ */}
        {section === 'telemetry' && (
          <div data-testid="admin-telemetry-section" className="space-y-5">
            {/* Top 4 Telemetry KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div
                className="rounded-2xl border p-4 space-y-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                  Tổng Token AI toàn hệ thống
                </div>
                <div className="font-serif-display text-2xl font-bold tabular-nums">
                  {(telemetry?.tokens.allTime.totalTokens || 0).toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Hôm nay: <strong>{(telemetry?.tokens.today.totalTokens || 0).toLocaleString('vi-VN')}</strong> · 7 ngày:{' '}
                  <strong>{(telemetry?.tokens.last7Days.totalTokens || 0).toLocaleString('vi-VN')}</strong>
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                  Input / Output · Lượt gọi AI
                </div>
                <div className="font-serif-display text-2xl font-bold tabular-nums">
                  {(telemetry?.tokens.allTime.requests || 0).toLocaleString('vi-VN')} lượt
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  In: {(telemetry?.tokens.allTime.promptTokens || 0).toLocaleString('vi-VN')} · Out:{' '}
                  {(telemetry?.tokens.allTime.completionTokens || 0).toLocaleString('vi-VN')}
                  {telemetry?.tokens.allTime.avgLatencyMs ? ` · ~${(telemetry.tokens.allTime.avgLatencyMs / 1000).toFixed(1)}s` : ''}
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-1.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                  Tổng kích thước Database
                </div>
                <div className="font-serif-display text-2xl font-bold tabular-nums">
                  {formatBytes(telemetry?.database.totalBytes || 0)}
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(1, Math.min(100, telemetry?.database.quotaPct || 0))}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Hạn mức Cloudflare D1: <strong>5 GB</strong> ({(telemetry?.database.quotaPct || 0).toFixed(4)}%)
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                  Biến động dung lượng (24h)
                </div>
                <div
                  className="font-serif-display text-2xl font-bold tabular-nums"
                  style={{
                    color:
                      telemetry?.database.growthStatus === 'high'
                        ? 'var(--red)'
                        : telemetry?.database.growthStatus === 'growing'
                          ? 'var(--amber-text)'
                          : 'var(--green-text)',
                  }}
                >
                  {(telemetry?.database.growthDeltaBytes || 0) >= 0 ? '+' : ''}
                  {formatBytes(Math.abs(telemetry?.database.growthDeltaBytes || 0))}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Trạng thái:{' '}
                  <strong>
                    {telemetry?.database.growthStatus === 'high'
                      ? 'Tăng nhanh (cần kiểm tra)'
                      : telemetry?.database.growthStatus === 'growing'
                        ? 'Đang tăng nhẹ bình thường'
                        : 'Ổn định'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Per-Account Token Usage Table */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-serif-display font-bold text-base">
                    Đo Token AI theo từng tài khoản
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                    Ghi nhận trực tiếp từ usageMetadata của Google Gemini cho từng lượt hỏi đề, chấm bài &amp; tra từ.
                  </p>
                </div>
                <span
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  {telemetry?.tokens.byUser.length || 0} tài khoản
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                      <th className="py-2 pr-3 font-semibold">Tài khoản</th>
                      <th className="py-2 px-2 font-semibold text-right">Lượt AI</th>
                      <th className="py-2 px-2 font-semibold text-right">Input</th>
                      <th className="py-2 px-2 font-semibold text-right">Output</th>
                      <th className="py-2 px-2 font-semibold text-right">Tổng Token</th>
                      <th className="py-2 px-2 font-semibold text-right">Hôm nay</th>
                      <th className="py-2 pl-2 font-semibold">Tỷ trọng &amp; Model</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(telemetry?.tokens.byUser || []).map((row) => (
                      <tr key={row.userId} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{row.displayName}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                            @{row.username}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">{row.requests.toLocaleString('vi-VN')}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--text2)' }}>
                          {row.promptTokens.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--text2)' }}>
                          {row.completionTokens.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                          {row.totalTokens.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--accent-text)' }}>
                          {row.todayTokens.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 pl-2 min-w-[160px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, row.sharePct)}%`,
                                  backgroundColor: 'var(--accent)',
                                }}
                              />
                            </div>
                            <span className="text-[11px] tabular-nums w-10 text-right">{row.sharePct}%</span>
                          </div>
                          {row.lastModel && (
                            <div className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text3)' }}>
                              {row.lastModel} · {formatDateTime(row.lastUsedAt)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per-Account Database Storage Size & Growth Table */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-serif-display font-bold text-base">
                    Kích thước &amp; Tăng trưởng Database theo từng tài khoản
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                    Dữ liệu học viên: <strong>{formatBytes(telemetry?.database.userProgressBytes || 0)}</strong> · Metadata &amp; Nhật ký:{' '}
                    <strong>{formatBytes(telemetry?.database.metadataEstimateBytes || 0)}</strong>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                      <th className="py-2 pr-3 font-semibold">Tài khoản</th>
                      <th className="py-2 px-2 font-semibold text-right">Từ vựng / Đề / Nghe</th>
                      <th className="py-2 px-2 font-semibold text-right">Dung lượng hiện tại</th>
                      <th className="py-2 px-2 font-semibold text-right">Biến động (24h)</th>
                      <th className="py-2 pl-2 font-semibold">Tỷ trọng DB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(telemetry?.database.byUser || []).map((row) => (
                      <tr key={row.userId} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{row.displayName}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                            @{row.username} · {row.role === 'admin' ? 'Admin' : 'Học viên'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--text2)' }}>
                          {row.wordsCount} từ · {row.examsCount} đề · {row.lessonsCount} bài
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                          {formatBytes(row.payloadBytes)}
                        </td>
                        <td
                          className="py-2.5 px-2 text-right font-semibold tabular-nums"
                          style={{
                            color:
                              row.deltaBytes > 50 * 1024
                                ? 'var(--amber-text)'
                                : row.deltaBytes > 0
                                  ? 'var(--green-text)'
                                  : 'var(--text3)',
                          }}
                        >
                          {row.deltaBytes === 0
                            ? '0 B (Ổn định)'
                            : `${row.deltaBytes > 0 ? '+' : '-'}${formatBytes(Math.abs(row.deltaBytes))}`}
                        </td>
                        <td className="py-2.5 pl-2 min-w-[150px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, row.sharePct)}%`,
                                  backgroundColor: '#0F766E',
                                }}
                              />
                            </div>
                            <span className="text-[11px] tabular-nums w-10 text-right">{row.sharePct}%</span>
                          </div>
                          {row.updatedAt && (
                            <div className="text-[10px] mt-0.5" style={{ color: 'var(--text3)' }}>
                              Đồng bộ: {formatDateTime(row.updatedAt)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per-Feature Token Breakdown */}
            {(telemetry?.tokens.byEndpoint || []).length > 0 && (
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-2.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <h3 className="font-serif-display font-bold text-sm">Phân bổ Token theo tính năng AI</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {telemetry!.tokens.byEndpoint.map((ep) => (
                    <div
                      key={ep.endpoint}
                      className="rounded-xl border p-3 space-y-1"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-xs font-semibold">{ep.label}</div>
                      <div className="text-sm font-bold tabular-nums">
                        {ep.totalTokens.toLocaleString('vi-VN')} tokens
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        {ep.requests} lượt · chiếm {ep.sharePct}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══ SECTION 2C: ADMIN AI EXAM PROMPTS (COPY QUICKLY) ═══ */}
        {section === 'prompts' && (
          <AdminAiPromptPanel onCopied={(msg) => showToast(msg, 'success')} />
        )}

        {/* ═══ SECTION 3: DATABASE EXPLORER ═══ */}
        {section === 'database' && (
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="admin-db-user-select" className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Bản ghi dữ liệu riêng của học viên:
                </label>
                <select
                  id="admin-db-user-select"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="h-9 px-3 rounded-xl border text-xs font-semibold outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {learners.map((u) => (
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

        {/* ═══ SECTION 4: CLOUDFLARE D1 & AUDIT LOGS ═══ */}
        {section === 'system' && (
          <div className="space-y-4">
            {/* Admin 2FA Security Card */}
            <div
              className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: currentAdminTotpEnabled ? 'rgba(22,163,74,0.12)' : 'var(--amber-soft)',
                    color: currentAdminTotpEnabled ? '#15803D' : 'var(--amber-text)',
                  }}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold">
                    Xác thực 2 lớp Admin (Authenticator 2FA) —{' '}
                    <span style={{ color: currentAdminTotpEnabled ? '#15803D' : 'var(--amber-text)' }}>
                      {currentAdminTotpEnabled ? 'Đang bật' : 'Chưa bật'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {currentAdminTotpEnabled
                      ? `Tài khoản @${currentUser.username} đang yêu cầu mã 6 số từ Authenticator mỗi khi đăng nhập (còn ${currentAdminRecoveryCount}/8 mã dự phòng).`
                      : 'Bảo vệ riêng tài khoản Quản trị viên bằng mã 6 số Google Authenticator / Microsoft Authenticator / Authy. Học viên không bị yêu cầu 2FA.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTwoFactorModal(true)}
                className="self-start sm:self-auto px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer shrink-0 hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {currentAdminTotpEnabled ? 'Quản lý 2FA' : 'Thiết lập 2FA ngay'}
              </button>
            </div>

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
                    1 Database chung của Admin · Tách riêng dữ liệu từng học viên · 5GB miễn phí không ngủ đông.
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    Ứng dụng Desktop đang chạy ở chế độ <strong>Local DB</strong> nên chưa thấy các tài khoản và cụm Gemini API Key trên Cloudflare D1. Dán <strong>Worker URL</strong> và <strong>Worker Secret</strong> bên dưới để kết nối trực tiếp vào Cloudflare D1 ngay lập tức:
                  </p>
                  <form
                    onSubmit={handleConnectD1}
                    className="rounded-xl border p-3 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Cloudflare D1 Worker URL
                      </label>
                      <input
                        type="url"
                        required
                        value={d1UrlInput}
                        onChange={(e) => setD1UrlInput(e.target.value)}
                        placeholder="https://wordnest-d1-api.<subdomain>.workers.dev"
                        className="w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Worker Secret (X-WordNest-Worker-Secret)
                      </label>
                      <input
                        type="password"
                        required
                        value={d1SecretInput}
                        onChange={(e) => setD1SecretInput(e.target.value)}
                        placeholder="Nhập WORDNEST_D1_API_SECRET"
                        className="w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={connectingD1}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {connectingD1 ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Cloud className="w-3.5 h-3.5" />
                      )}
                      {connectingD1 ? 'Đang kiểm tra & kết nối...' : 'Kết nối Cloudflare D1 ngay'}
                    </button>
                  </form>
                  <details className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    <summary className="cursor-pointer font-semibold hover:opacity-80">
                      Hoặc xem hướng dẫn tạo mới Worker bằng Wrangler CLI
                    </summary>
                    <pre
                      className="mt-2 rounded-xl border p-3 text-[11px] font-mono overflow-x-auto leading-relaxed"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      {d1Commands}
                    </pre>
                  </details>
                </>
              )}
            </div>

            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h2 className="font-semibold text-sm">Nhật ký hoạt động hệ thống (Audit Log)</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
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
          </div>
        )}
      </main>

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
                  <option value="learner">Học viên (vào giao diện học tập)</option>
                  <option value="admin">Quản trị viên (vào cổng Admin hệ thống)</option>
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

      {/* ═══ ADD GEMINI AI KEY MODAL ═══ */}
      {showAddKeyModal && (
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
              <h2 className="font-serif-display text-lg font-bold">Thêm Gemini Pro API Key</h2>
              <button
                type="button"
                onClick={() => setShowAddKeyModal(false)}
                className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text3)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddAiKey} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tên gợi nhớ</label>
                <input
                  type="text"
                  value={newKeyLabel}
                  onChange={(e) => setNewKeyLabel(e.target.value)}
                  placeholder={`Ví dụ: Gemini Pro #${aiKeys.length + 1}`}
                  className="w-full h-10 px-3 rounded-xl border text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Gemini API Key (AQ.... hoặc AIza...)</label>
                <input
                  type="password"
                  required
                  value={newKeySecret}
                  onChange={(e) => setNewKeySecret(e.target.value)}
                  placeholder="Dán API Key từ Google AI Studio"
                  className="w-full h-10 px-3 rounded-xl border text-sm font-mono outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddKeyModal(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addingKey}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {addingKey ? 'Đang lưu & kiểm tra...' : 'Lưu & Kiểm tra ngay'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
