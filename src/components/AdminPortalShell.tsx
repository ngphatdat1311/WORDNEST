'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Coins,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileJson,
  GraduationCap,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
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
import { AdminCommercialCockpit } from './admin/AdminCommercialCockpit';
import { AdminEditUserModal } from './admin/AdminEditUserModal';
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

type AdminSection =
  | 'overview'
  | 'commercial'
  | 'users'
  | 'telemetry'
  | 'ai_keys'
  | 'prompts'
  | 'database'
  | 'system';

interface AdminPortalShellProps {
  currentUser: PublicAuthUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
  onEnterLearnerMode?: () => void;
}

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Tổng quan vận hành',
    subtitle: 'Tình hình học viên, trạng thái dịch vụ và các việc cần chú ý hôm nay',
  },
  commercial: {
    title: 'Doanh thu & Bán hàng',
    subtitle:
      'Theo dõi tiền về PayOS, bật gói tay khi cần, tạo mã giảm giá / mã CLB, xử lý báo lỗi câu hỏi và tải danh sách chờ',
  },
  telemetry: {
    title: 'Lưu lượng & Dung lượng',
    subtitle: 'Theo dõi mức sử dụng Cô My theo ngày và dung lượng lưu trữ của hệ thống',
  },
  users: {
    title: 'Học viên & Tài khoản',
    subtitle: 'Cấp mới, chỉnh sửa thông tin, phân quyền, đổi mật khẩu hoặc tạm khóa tài khoản',
  },
  database: {
    title: 'Dữ liệu & Sao lưu JSON',
    subtitle: 'Xem trực tiếp, chỉnh sửa JSON, nhập/xuất hoặc đặt lại dữ liệu của từng tài khoản',
  },
  ai_keys: {
    title: 'Khóa Gemini dùng chung',
    subtitle: 'Quản lý danh sách khóa Gemini phục vụ học viên, kiểm tra tốc độ và xoay vòng tự động',
  },
  prompts: {
    title: 'Mẫu biên soạn đề thi',
    subtitle: 'Tạo nhanh mẫu yêu cầu soạn Đề Thực Chiến chuẩn 5 bước theo 4 mức trình độ',
  },
  system: {
    title: 'Hệ thống & Nhật ký',
    subtitle: 'Bảo mật 2 lớp Admin, thông số kỹ thuật máy chủ và lịch sử thao tác quản trị',
  },
};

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

function formatUptime(sec: number): string {
  if (!sec || sec < 60) return `${Math.max(0, Math.round(sec || 0))} giây`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hours > 0) return `${hours} giờ ${mins} phút`;
  return `${mins} phút`;
}

function formatCountdownVn(sec: number): string {
  const safe = Math.max(0, Math.round(sec || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins} phút`;
}

function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function getQuotaBarColor(status: 'ok' | 'warning' | 'exceeded'): string {
  if (status === 'exceeded') return 'var(--red)';
  if (status === 'warning') return '#D97706';
  return '#16A34A';
}

function getInitials(name: string): string {
  const parts = String(name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return String(name || 'U').slice(0, 2).toUpperCase();
}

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // User search & filter
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'learner' | 'admin'>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');

  // Audit log filter
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState<'all' | 'auth' | 'users' | 'data'>('all');

  // Create account modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'learner' | 'admin'>('learner');
  const [creating, setCreating] = useState(false);

  // Edit user modal
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);

  // Quick Reset password modal
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetting, setResetting] = useState(false);

  // Admin-only 2FA Authenticator modal
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);

  // Quick Cloudflare D1 Desktop Connector
  const [showD1Form, setShowD1Form] = useState(false);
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

  // Daily AI Quota soft-target configuration (Monitor & Notify ONLY — NEVER blocks learners)
  const [showQuotaConfig, setShowQuotaConfig] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);
  const [quotaForm, setQuotaForm] = useState({
    dailyTokenLimit: '1000000',
    dailyRequestLimit: '0',
    perUserDailyTokenLimit: '250000',
    perUserDailyRequestLimit: '150',
    warnThresholdPct: '80',
  });

  const syncQuotaFormFromTelemetry = useCallback((tel: AdminTelemetrySummary) => {
    const cfg = tel.dailyQuota?.config;
    if (!cfg) return;
    setQuotaForm({
      dailyTokenLimit: String(cfg.dailyTokenLimit),
      dailyRequestLimit: String(cfg.dailyRequestLimit),
      perUserDailyTokenLimit: String(cfg.perUserDailyTokenLimit),
      perUserDailyRequestLimit: String(cfg.perUserDailyRequestLimit),
      warnThresholdPct: String(cfg.warnThresholdPct),
    });
  }, []);

  const handleSaveQuotaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQuota(true);
    try {
      const res = await fetch('/api/admin/telemetry', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyTokenLimit: Number(quotaForm.dailyTokenLimit),
          dailyRequestLimit: Number(quotaForm.dailyRequestLimit),
          perUserDailyTokenLimit: Number(quotaForm.perUserDailyTokenLimit),
          perUserDailyRequestLimit: Number(quotaForm.perUserDailyRequestLimit),
          warnThresholdPct: Number(quotaForm.warnThresholdPct),
          enforceBlocking: false,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        telemetry?: AdminTelemetrySummary;
        error?: string;
      };
      if (!res.ok || !data.telemetry) {
        throw new Error(data.error || 'Không thể lưu cấu hình hạn mức.');
      }
      setTelemetry(data.telemetry);
      syncQuotaFormFromTelemetry(data.telemetry);
      setShowQuotaConfig(false);
      showToast('Đã lưu mức theo dõi AI hàng ngày (chế độ chỉ thông báo, không chặn học viên).', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu cấu hình hạn mức.', 'error');
    } finally {
      setSavingQuota(false);
    }
  };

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
        const telData = (await telRes.json()) as AdminTelemetrySummary;
        setTelemetry(telData);
        syncQuotaFormFromTelemetry(telData);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải hệ thống quản trị.', 'error');
    } finally {
      setLoading(false);
      setCheckingHealth(false);
    }
  }, [showToast, syncQuotaFormFromTelemetry]);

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
          const telData = (await telRes.json()) as AdminTelemetrySummary;
          setTelemetry(telData);
          syncQuotaFormFromTelemetry(telData);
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
  }, [showToast, syncQuotaFormFromTelemetry]);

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
      setShowD1Form(false);
      showToast(
        `Đã kết nối Cloudflare D1 thành công (${data.usersCount ?? 0} tài khoản)! Đang đồng bộ dữ liệu...`,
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
  const selectedUser = allUsers.find((u) => u.id === selectedUserId) || null;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'active' && u.disabled) return false;
      if (userStatusFilter === 'disabled' && !u.disabled) return false;
      if (q && !u.username.toLowerCase().includes(q) && !u.displayName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allUsers, userRoleFilter, userSearch, userStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return (overview?.auditLogs || []).filter((log) => {
      if (auditCategory === 'auth' && !/login|2fa|password/i.test(log.action)) return false;
      if (auditCategory === 'users' && !/user|password/i.test(log.action)) return false;
      if (auditCategory === 'data' && !/data|export|db/i.test(log.action)) return false;
      if (
        q &&
        !log.actor.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q) &&
        !log.detail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditCategory, auditSearch, overview]);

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
          label: 'Khóa Gemini dùng chung',
          icon: KeyRound,
          badge: String(aiKeys.length),
        },
        { id: 'prompts', label: 'Mẫu biên soạn đề thi', icon: Wand2 },
      ],
    },
    {
      title: 'Kỹ thuật & Bảo mật',
      items: [
        { id: 'database', label: 'Dữ liệu & Sao lưu JSON', icon: FileJson },
        { id: 'system', label: 'Hệ thống & Nhật ký', icon: Settings },
      ],
    },
  ];

  const selectSection = (next: AdminSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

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
              <linearGradient id={logoGradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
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
              Cổng quản trị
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

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sidebarGroups.map((group) => (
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
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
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
              className="w-9 sm:w-auto sm:px-3 h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Làm mới dữ liệu & kiểm tra sức khỏe hệ thống"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || checkingHealth ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Làm mới</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-3 sm:px-3.5 h-9 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 shadow-xs"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Cấp tài khoản</span>
            </button>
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

          {/* Compact 2FA Reminder Banner (only on Overview when 2FA not yet enabled) */}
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
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: 'var(--amber-text)' }} />
                <span>
                  Tài khoản Admin <strong>@{currentUser.username}</strong> chưa bật{' '}
                  <strong>xác thực 2 lớp (Authenticator 2FA)</strong>. Bật ngay để bảo vệ cổng quản trị (học viên không bị ảnh hưởng).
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
                    <span className="font-semibold">
                      {telemetry.dailyQuota.alerts[0].title}
                    </span>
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
                      ({telemetry.dailyQuota.system.tokensPct}%) · Chỉ thông báo, không chặn học viên.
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

          {/* ═══ SECTION 1B: COMMERCIAL REVENUE & SALES COCKPIT ═══ */}
          {section === 'commercial' && (
            <AdminCommercialCockpit
              users={(overview?.users || []).map((u) => ({
                id: u.id,
                username: u.username,
                displayName: u.displayName,
                role: u.role,
                planTier: u.planTier,
              }))}
              onNotify={(msg, tone) => showToast(msg, tone === 'err' ? 'error' : 'success')}
              onRefreshOverview={() => {
                void refreshAll();
              }}
            />
          )}

          {/* ═══ SECTION 1: EXECUTIVE OPERATIONS OVERVIEW ═══ */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* Top 4 Calm Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    label: 'Học viên hoạt động',
                    value: overview
                      ? `${learners.filter((u) => !u.disabled).length}/${learners.length}`
                      : '—',
                    sub: `${admins.length} Quản trị · ${overview?.totals.totalUsers ?? 0} tổng tài khoản`,
                    icon: Users,
                    onClick: () => selectSection('users'),
                  },
                  {
                    label: 'Khóa Cô My sẵn sàng',
                    value: `${health?.ai.healthyKeys ?? health?.ai.enabledKeys ?? aiKeys.filter((k) => k.enabled).length}/${health?.ai.totalKeys ?? aiKeys.length}`,
                    sub: health?.ai.serverGeminiConfigured ? 'Đang tự động xoay vòng' : 'Chưa có khóa hoạt động',
                    icon: KeyRound,
                    onClick: () => selectSection('ai_keys'),
                  },
                  {
                    label: 'Kho đề & Bài đã học',
                    value: health ? `${health.catalog.totalExams} đề` : '—',
                    sub: overview
                      ? `${overview.totals.totalWords.toLocaleString('vi-VN')} từ đã lưu · ${overview.totals.totalExams} lượt thi`
                      : 'Đang tải...',
                    icon: GraduationCap,
                    onClick: () => selectSection('database'),
                  },
                  {
                    label: 'Dung lượng dữ liệu',
                    value: overview ? formatBytes(overview.totals.totalBytes) : '—',
                    sub:
                      overview?.storageMode === 'cloudflare_d1'
                        ? 'Đồng bộ đám mây'
                        : 'Lưu trữ trên máy',
                    icon: Database,
                    onClick: () => selectSection('telemetry'),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={card.onClick}
                      className="rounded-2xl border p-4 sm:p-5 text-left transition-all hover:shadow-sm cursor-pointer"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                          {card.label}
                        </span>
                        <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                      </div>
                      <div className="font-serif-display text-2xl sm:text-[28px] font-bold tabular-nums leading-tight">
                        {card.value}
                      </div>
                      <div className="text-[11px] mt-1.5 truncate" style={{ color: 'var(--text3)' }}>
                        {card.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Clean Service Status & Quick Actions Strip */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Status Overview (3 clean human-readable checks) */}
                <div
                  className="lg:col-span-7 rounded-2xl border p-5 space-y-4"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="font-serif-display font-semibold text-base">
                      Trạng thái vận hành
                    </h2>
                    <span
                      data-testid="admin-storage-badge"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor:
                          overview?.storageMode === 'cloudflare_d1'
                            ? 'var(--green-soft)'
                            : 'var(--bg2)',
                        color:
                          overview?.storageMode === 'cloudflare_d1'
                            ? 'var(--green-text)'
                            : 'var(--text2)',
                      }}
                    >
                      {overview?.storageMode === 'cloudflare_d1' ? (
                        <>
                          <Cloud className="w-3 h-3" /> Đám mây (Cloudflare D1)
                        </>
                      ) : (
                        <>
                          <HardDrive className="w-3 h-3" /> Máy cục bộ (Local DB)
                        </>
                      )}
                    </span>
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {[
                      {
                        title: 'Lưu trữ dữ liệu học viên',
                        ok:
                          health?.storageMode === 'cloudflare_d1'
                            ? Boolean(health.d1Status.reachable)
                            : Boolean(health),
                        status:
                          health?.storageMode === 'cloudflare_d1'
                            ? health.d1Status.detail
                            : 'Đang lưu trữ ổn định',
                      },
                      {
                        title: 'Hệ thống Gia sư Cô My',
                        ok: Boolean(health?.ai.serverGeminiConfigured),
                        status:
                          health?.ai.totalKeys && health.ai.totalKeys > 0
                            ? `${health.ai.healthyKeys ?? health.ai.enabledKeys}/${health.ai.totalKeys} khóa sẵn sàng phục vụ`
                            : health?.ai.serverGeminiConfigured
                              ? 'Đang hoạt động bình thường'
                              : 'Chưa gắn khóa dùng chung',
                      },
                      {
                        title: 'Kho đề thi & Đáp án',
                        ok: Boolean(health && health.catalog.latexExams === health.catalog.totalExams),
                        status: health
                          ? `Bản kho đề v${health.catalog.version} · ${health.catalog.keyedExams}/${health.catalog.totalExams} đề có đáp án`
                          : 'Đang kiểm tra...',
                      },
                    ].map((row) => (
                      <div
                        key={row.title}
                        className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-medium">{row.title}</div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                            {row.status}
                          </div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                          style={{
                            backgroundColor: row.ok ? 'var(--green-soft)' : 'var(--amber-soft)',
                            color: row.ok ? 'var(--green-text)' : 'var(--amber-text)',
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {row.ok ? 'Ổn định' : 'Cần xem'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Operations */}
                <div
                  className="lg:col-span-5 rounded-2xl border p-5 space-y-3"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif-display font-semibold text-base">Thao tác nhanh</h2>
                    <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      {formatDateTime(health?.checkedAt || null)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(true)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-between gap-2 cursor-pointer hover:opacity-92"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Plus className="w-4 h-4" />
                        Cấp tài khoản học viên mới
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectSection('ai_keys')}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:bg-black/[0.02]"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                        Quản lý khóa Gemini dùng chung
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectSection('database')}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:bg-black/[0.02]"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Database className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                        Sao lưu &amp; xuất dữ liệu JSON
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Learner Snapshot Table */}
              <div
                className="rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div
                  className="px-5 py-4 border-b flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div>
                    <h2 className="font-serif-display font-semibold text-base">Danh sách học viên gần đây</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                      Theo dõi tiến độ học và mở nhanh thông tin hoặc dữ liệu của từng bạn
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('users')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center cursor-pointer hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Xem tất cả ({allUsers.length}) →
                  </button>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {learners.map((u) => (
                    <div
                      key={u.id}
                      data-testid={`admin-user-row-${u.username}`}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--border2)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          {getInitials(u.displayName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm">{u.displayName}</span>
                            <span
                              className="text-xs"
                              style={{ color: 'var(--text3)' }}
                            >
                              @{u.username}
                            </span>
                            {u.disabled && (
                              <span
                                className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
                              >
                                Đang khóa
                              </span>
                            )}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                            {u.stats.wordsCount} từ vựng · {u.stats.examsCount} đề đã nộp · Chuỗi{' '}
                            {u.stats.streakCount} ngày · Đăng nhập: {formatDateTime(u.lastLoginAt)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditTarget(u)}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-black/[0.02]"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            selectSection('database');
                          }}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-black/[0.02]"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          <Database className="w-3.5 h-3.5" />
                          Dữ liệu
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ═══ SECTION 2: FULL USER MANAGEMENT (PRO TABLE + FILTERS) ═══ */}
          {section === 'users' && (
            <div className="space-y-4">
              {/* Filter Toolbar */}
              <div
                className="rounded-2xl border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text3)' }}
                  />
                  <input
                    type="search"
                    data-testid="admin-user-search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Tìm tài khoản theo tên hiển thị hoặc @username..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex rounded-xl border p-0.5" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                    {(
                      [
                        { id: 'all', label: `Tất cả (${allUsers.length})` },
                        { id: 'learner', label: `Học viên (${learners.length})` },
                        { id: 'admin', label: `Admin (${admins.length})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUserRoleFilter(opt.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: userRoleFilter === opt.id ? 'var(--accent)' : 'transparent',
                          color: userRoleFilter === opt.id ? '#fff' : 'var(--text2)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value as 'all' | 'active' | 'disabled')}
                    className="h-9 px-2.5 rounded-xl border text-xs font-medium outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    aria-label="Lọc trạng thái tài khoản"
                  >
                    <option value="all">Mọi trạng thái</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="disabled">Đang bị khóa</option>
                  </select>
                </div>
              </div>

              {/* Users List */}
              <div
                className="rounded-2xl border overflow-hidden"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                {loading && !overview ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách tài khoản...
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="py-12 text-center text-xs" style={{ color: 'var(--text3)' }}>
                    Không tìm thấy tài khoản nào khớp bộ lọc hiện tại.
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser.id;
                      return (
                        <div
                          key={u.id}
                          data-testid={`admin-user-row-${u.username}`}
                          className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                              style={{
                                backgroundColor: u.role === 'admin' ? 'var(--accent)' : 'var(--bg2)',
                                color: u.role === 'admin' ? '#fff' : 'var(--accent-text)',
                              }}
                            >
                              {getInitials(u.displayName)}
                            </div>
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
                                      <Shield className="w-3 h-3" /> Quản trị viên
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
                                {u.mustChangePassword && (
                                  <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
                                  >
                                    Cần đổi MK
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
                              <div className="text-[11px] flex items-center gap-2.5 flex-wrap" style={{ color: 'var(--text3)' }}>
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
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            <button
                              type="button"
                              data-testid={`admin-edit-user-${u.username}`}
                              onClick={() => setEditTarget(u)}
                              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserId(u.id);
                                selectSection('database');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                            >
                              <Database className="w-3.5 h-3.5" />
                              Dữ liệu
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
              {/* Notify-Only Quota Alert Banner (NEVER auto-blocks learners) */}
              {telemetry?.dailyQuota?.alerts && telemetry.dailyQuota.alerts.length > 0 && (
                <div
                  data-testid="admin-quota-alerts-banner"
                  className="rounded-2xl border p-4 space-y-2.5"
                  style={{
                    backgroundColor: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                      ? 'rgba(220,38,38,0.06)'
                      : 'rgba(217,119,6,0.07)',
                    borderColor: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                      ? 'rgba(220,38,38,0.3)'
                      : 'rgba(217,119,6,0.32)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <Bell
                        className="w-4 h-4 shrink-0"
                        style={{
                          color: telemetry.dailyQuota.alerts.some((a) => a.severity === 'critical')
                            ? 'var(--red)'
                            : 'var(--amber-text)',
                        }}
                      />
                      <span>Thông báo hạn mức AI hôm nay ({telemetry.dailyQuota.alerts.length})</span>
                    </div>
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      Chỉ thông báo · Không chặn học viên
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {telemetry.dailyQuota.alerts.map((al) => (
                      <div
                        key={al.id}
                        className="rounded-xl border px-3 py-2 text-xs flex items-start gap-2"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                      >
                        <AlertTriangle
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{
                            color:
                              al.severity === 'critical'
                                ? 'var(--red)'
                                : al.severity === 'warning'
                                  ? 'var(--amber-text)'
                                  : 'var(--accent)',
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold">{al.title}</div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text2)' }}>
                            {al.detail}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hero Card: Daily AI Token & Request Quota Progress (X / Limit in Day) */}
              {telemetry?.dailyQuota && (
                <div
                  data-testid="admin-daily-quota-card"
                  className="rounded-2xl border p-4 sm:p-5 space-y-4"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif-display font-bold text-base">
                          Hạn mức Token &amp; Lượt AI trong ngày
                        </h3>
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'rgba(22,163,74,0.12)',
                            color: '#15803D',
                          }}
                        >
                          Chỉ cảnh báo · Không tự chặn
                        </span>
                      </div>
                      <p className="text-xs mt-1 flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--text3)' }}>
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Ngày {telemetry.dailyQuota.dateKey.split('-').reverse().join('/')} ({telemetry.dailyQuota.timezoneLabel}) · Reset lúc 00:00 (còn{' '}
                          <strong>{formatCountdownVn(telemetry.dailyQuota.secondsUntilReset)}</strong>)
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="admin-quota-config-toggle"
                      onClick={() => setShowQuotaConfig((v) => !v)}
                      className="self-start sm:self-auto px-3 py-2 min-h-[36px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {showQuotaConfig ? 'Đóng cấu hình' : 'Đặt mức cảnh báo'}
                    </button>
                  </div>

                  {/* Dual Daily Progress Meters: Tokens/Day & Requests/Day */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* System Daily Token Meter */}
                    <div
                      className="rounded-xl border p-3.5 space-y-2"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                          Token AI hôm nay / Mức ngày
                        </span>
                        <span
                          className="text-xs font-bold tabular-nums"
                          style={{ color: getQuotaBarColor(telemetry.dailyQuota.system.tokensStatus) }}
                        >
                          {telemetry.dailyQuota.system.tokensPct}%
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap tabular-nums">
                        <span className="font-serif-display text-xl sm:text-2xl font-bold">
                          {telemetry.dailyQuota.system.tokensUsed.toLocaleString('vi-VN')}
                        </span>
                        <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                          / {telemetry.dailyQuota.system.tokensLimit.toLocaleString('vi-VN')} token
                        </span>
                      </div>
                      <div
                        className="w-full h-2.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg2)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              telemetry.dailyQuota.system.tokensUsed > 0 ? 2 : 0,
                              Math.min(100, telemetry.dailyQuota.system.tokensPct)
                            )}%`,
                            backgroundColor: getQuotaBarColor(telemetry.dailyQuota.system.tokensStatus),
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text3)' }}>
                        <span>
                          {telemetry.dailyQuota.system.tokensStatus === 'exceeded' ? (
                            <strong style={{ color: 'var(--red)' }}>
                              Vượt {(telemetry.dailyQuota.system.tokensUsed - telemetry.dailyQuota.system.tokensLimit).toLocaleString('vi-VN')} token (vẫn cho học bình thường)
                            </strong>
                          ) : (
                            <>
                              Còn lại:{' '}
                              <strong>{telemetry.dailyQuota.system.tokensRemaining.toLocaleString('vi-VN')}</strong> token
                            </>
                          )}
                        </span>
                        <span>Cảnh báo từ {telemetry.dailyQuota.config.warnThresholdPct}%</span>
                      </div>
                    </div>

                    {/* System Daily Requests Meter */}
                    <div
                      className="rounded-xl border p-3.5 space-y-2"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                          Lượt gọi AI hôm nay / Mức ngày
                        </span>
                        <span
                          className="text-xs font-bold tabular-nums"
                          style={{ color: getQuotaBarColor(telemetry.dailyQuota.system.requestsStatus) }}
                        >
                          {telemetry.dailyQuota.system.requestsPct}%
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap tabular-nums">
                        <span className="font-serif-display text-xl sm:text-2xl font-bold">
                          {telemetry.dailyQuota.system.requestsUsed.toLocaleString('vi-VN')}
                        </span>
                        <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                          / {telemetry.dailyQuota.system.requestsLimit.toLocaleString('vi-VN')} lượt
                        </span>
                      </div>
                      <div
                        className="w-full h-2.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg2)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              telemetry.dailyQuota.system.requestsUsed > 0 ? 2 : 0,
                              Math.min(100, telemetry.dailyQuota.system.requestsPct)
                            )}%`,
                            backgroundColor: getQuotaBarColor(telemetry.dailyQuota.system.requestsStatus),
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap" style={{ color: 'var(--text3)' }}>
                        <span>
                          {telemetry.dailyQuota.system.requestsStatus === 'exceeded' ? (
                            <strong style={{ color: 'var(--red)' }}>
                              Vượt {(telemetry.dailyQuota.system.requestsUsed - telemetry.dailyQuota.system.requestsLimit).toLocaleString('vi-VN')} lượt (không chặn)
                            </strong>
                          ) : (
                            <>
                              Còn lại:{' '}
                              <strong>{telemetry.dailyQuota.system.requestsRemaining.toLocaleString('vi-VN')}</strong> lượt
                            </>
                          )}
                        </span>
                        <span>
                          {telemetry.dailyQuota.system.requestsLimitIsAuto
                            ? `Tự động (${Math.max(1, telemetry.dailyQuota.enabledKeysCount)} key × 1.500)`
                            : 'Mức Admin đặt'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Expandable Quota Soft-Target Config Form */}
                  {showQuotaConfig && (
                    <form
                      data-testid="admin-quota-config-form"
                      onSubmit={handleSaveQuotaConfig}
                      className="rounded-xl border p-4 space-y-3"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-xs font-semibold">
                        Cấu hình mức tham chiếu &amp; cảnh báo mỗi ngày{' '}
                        <span className="font-normal" style={{ color: 'var(--text3)' }}>
                          (hệ thống chỉ hiện thông báo khi chạm mức, tuyệt đối không chặn học viên)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <label className="space-y-1">
                          <span className="block font-medium" style={{ color: 'var(--text2)' }}>
                            Mức Token toàn hệ thống / ngày
                          </span>
                          <input
                            type="number"
                            min={10000}
                            max={100000000}
                            step={1}
                            value={quotaForm.dailyTokenLimit}
                            onChange={(e) => setQuotaForm((p) => ({ ...p, dailyTokenLimit: e.target.value }))}
                            className="w-full h-9 px-3 rounded-lg border text-xs tabular-nums"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-medium" style={{ color: 'var(--text2)' }}>
                            Mức Lượt gọi hệ thống / ngày (0 = tự động theo số Key)
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={500000}
                            step={1}
                            value={quotaForm.dailyRequestLimit}
                            onChange={(e) => setQuotaForm((p) => ({ ...p, dailyRequestLimit: e.target.value }))}
                            className="w-full h-9 px-3 rounded-lg border text-xs tabular-nums"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-medium" style={{ color: 'var(--text2)' }}>
                            Ngưỡng cảnh báo sớm (%)
                          </span>
                          <input
                            type="number"
                            min={50}
                            max={95}
                            step={1}
                            value={quotaForm.warnThresholdPct}
                            onChange={(e) => setQuotaForm((p) => ({ ...p, warnThresholdPct: e.target.value }))}
                            className="w-full h-9 px-3 rounded-lg border text-xs tabular-nums"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-medium" style={{ color: 'var(--text2)' }}>
                            Mức Token mỗi tài khoản / ngày
                          </span>
                          <input
                            type="number"
                            min={5000}
                            max={50000000}
                            step={1}
                            value={quotaForm.perUserDailyTokenLimit}
                            onChange={(e) =>
                              setQuotaForm((p) => ({ ...p, perUserDailyTokenLimit: e.target.value }))
                            }
                            className="w-full h-9 px-3 rounded-lg border text-xs tabular-nums"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block font-medium" style={{ color: 'var(--text2)' }}>
                            Mức Lượt gọi mỗi tài khoản / ngày
                          </span>
                          <input
                            type="number"
                            min={5}
                            max={100000}
                            step={1}
                            value={quotaForm.perUserDailyRequestLimit}
                            onChange={(e) =>
                              setQuotaForm((p) => ({ ...p, perUserDailyRequestLimit: e.target.value }))
                            }
                            className="w-full h-9 px-3 rounded-lg border text-xs tabular-nums"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          />
                        </label>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowQuotaConfig(false)}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          data-testid="admin-quota-config-save"
                          disabled={savingQuota}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {savingQuota ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          Lưu mức cảnh báo
                        </button>
                      </div>
                    </form>
                  )}

                  {/* 7-Day Daily Token History Bar Chart */}
                  {telemetry.dailyQuota.dailyHistory7d.length > 0 && (
                    <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                          Lịch sử tiêu thụ Token 7 ngày gần nhất (so với mức ngày)
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                          Mức ngày: {formatCompactTokens(telemetry.dailyQuota.system.tokensLimit)} token
                        </span>
                      </div>
                      {(() => {
                        const history = telemetry.dailyQuota.dailyHistory7d;
                        const maxVal = Math.max(
                          telemetry.dailyQuota.system.tokensLimit * 0.25,
                          ...history.map((d) => d.tokens),
                          1
                        );
                        return (
                          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-3">
                            {history.map((day, idx) => {
                              const isTodayBar = idx === history.length - 1;
                              const heightPct = day.tokens > 0 ? Math.max(8, Math.round((day.tokens / maxVal) * 100)) : 3;
                              const barStatus =
                                day.pctOfLimit >= 100
                                  ? 'exceeded'
                                  : day.pctOfLimit >= telemetry.dailyQuota.config.warnThresholdPct
                                    ? 'warning'
                                    : 'ok';
                              return (
                                <div
                                  key={day.dateKey}
                                  className="flex flex-col items-center gap-1 h-full justify-end"
                                  title={`${day.label}: ${day.tokens.toLocaleString('vi-VN')} token (${day.requests} lượt · ${day.pctOfLimit}% mức ngày)`}
                                >
                                  <span
                                    className="text-[10px] tabular-nums font-medium leading-none"
                                    style={{ color: day.tokens > 0 ? 'var(--text2)' : 'var(--text3)' }}
                                  >
                                    {day.tokens > 0 ? formatCompactTokens(day.tokens) : '0'}
                                  </span>
                                  <div
                                    className="w-full max-w-[36px] rounded-t-lg transition-all"
                                    style={{
                                      height: `${heightPct}%`,
                                      backgroundColor:
                                        day.tokens === 0
                                          ? 'var(--bg2)'
                                          : isTodayBar
                                            ? getQuotaBarColor(barStatus)
                                            : 'var(--accent)',
                                      opacity: isTodayBar ? 1 : 0.72,
                                    }}
                                  />
                                  <span
                                    className={`text-[10px] tabular-nums ${isTodayBar ? 'font-bold' : ''}`}
                                    style={{ color: isTodayBar ? 'var(--text)' : 'var(--text3)' }}
                                  >
                                    {isTodayBar ? 'Hôm nay' : day.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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

              {/* Per-Account Token Usage & Daily Quota Table */}
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="font-serif-display font-bold text-base">
                      Đo Token &amp; Mức sử dụng ngày theo từng tài khoản
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                      Mức tham chiếu mỗi tài khoản:{' '}
                      <strong>
                        {(telemetry?.dailyQuota?.config.perUserDailyTokenLimit || 250000).toLocaleString('vi-VN')} token
                      </strong>{' '}
                      ·{' '}
                      <strong>
                        {(telemetry?.dailyQuota?.config.perUserDailyRequestLimit || 150).toLocaleString('vi-VN')} lượt/ngày
                      </strong>{' '}
                      (chỉ hiển thị trạng thái, không chặn).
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
                        <th className="py-2 px-2 font-semibold min-w-[200px]">Hôm nay / Mức ngày</th>
                        <th className="py-2 px-2 font-semibold text-right">Lượt hôm nay</th>
                        <th className="py-2 px-2 font-semibold text-right">Input / Output</th>
                        <th className="py-2 px-2 font-semibold text-right">Tổng tích lũy</th>
                        <th className="py-2 pl-2 font-semibold">Model gần nhất</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(telemetry?.tokens.byUser || []).map((row) => {
                        const barColor = getQuotaBarColor(row.todayQuotaStatus);
                        const statusPill =
                          row.todayQuotaStatus === 'exceeded'
                            ? { label: 'Vượt mức · Không chặn', bg: 'rgba(220,38,38,0.12)', color: 'var(--red)' }
                            : row.todayQuotaStatus === 'warning'
                              ? { label: 'Sắp chạm mức', bg: 'rgba(217,119,6,0.14)', color: '#B45309' }
                              : null;
                        return (
                          <tr key={row.userId} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                                <span>{row.displayName}</span>
                                {statusPill && (
                                  <span
                                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                                    style={{ backgroundColor: statusPill.bg, color: statusPill.color }}
                                  >
                                    {statusPill.label}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                                @{row.username}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 min-w-[200px]">
                              <div className="flex items-baseline justify-between gap-2 text-[11px] tabular-nums">
                                <span>
                                  <strong style={{ color: row.todayTokens > 0 ? barColor : 'var(--text)' }}>
                                    {row.todayTokens.toLocaleString('vi-VN')}
                                  </strong>{' '}
                                  <span style={{ color: 'var(--text3)' }}>
                                    / {row.todayTokenLimit.toLocaleString('vi-VN')}
                                  </span>
                                </span>
                                <span className="font-semibold" style={{ color: barColor }}>
                                  {row.todayTokenPct}%
                                </span>
                              </div>
                              <div
                                className="w-full h-1.5 rounded-full overflow-hidden mt-1"
                                style={{ backgroundColor: 'var(--bg2)' }}
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.max(
                                      row.todayTokens > 0 ? 3 : 0,
                                      Math.min(100, row.todayTokenPct)
                                    )}%`,
                                    backgroundColor: barColor,
                                  }}
                                />
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right tabular-nums">
                              <div className="font-semibold">
                                {row.todayRequests}{' '}
                                <span className="font-normal" style={{ color: 'var(--text3)' }}>
                                  / {row.todayRequestLimit}
                                </span>
                              </div>
                              <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                Tổng: {row.requests.toLocaleString('vi-VN')} lượt
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--text2)' }}>
                              <div>In: {row.promptTokens.toLocaleString('vi-VN')}</div>
                              <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                Out: {row.completionTokens.toLocaleString('vi-VN')}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                              <div>{row.totalTokens.toLocaleString('vi-VN')}</div>
                              <div className="text-[10px] font-normal" style={{ color: 'var(--text3)' }}>
                                {row.sharePct}% hệ thống
                              </div>
                            </td>
                            <td className="py-2.5 pl-2 min-w-[140px]">
                              {row.lastModel ? (
                                <>
                                  <div className="text-[11px] font-medium truncate">{row.lastModel}</div>
                                  <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
                                    {formatDateTime(row.lastUsedAt)}
                                  </div>
                                </>
                              ) : (
                                <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                                  Chưa dùng AI
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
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
                      Dữ liệu người dùng: <strong>{formatBytes(telemetry?.database.userProgressBytes || 0)}</strong> · Metadata &amp; Nhật ký:{' '}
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
                                    backgroundColor: 'var(--accent)',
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

          {/* ═══ SECTION: ADMIN AI EXAM PROMPTS (COPY QUICKLY) ═══ */}
          {section === 'prompts' && (
            <AdminAiPromptPanel onCopied={(msg) => showToast(msg, 'success')} />
          )}

          {/* ═══ SECTION 3: DATABASE EXPLORER & BACKUP ═══ */}
          {section === 'database' && (
            <div className="space-y-4">
              {/* Full DB Snapshot Backup Bar */}
              <div
                className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="text-sm font-semibold">Sao lưu toàn bộ cơ sở dữ liệu hệ thống</div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                    Tải 1 file JSON duy nhất chứa toàn bộ {allUsers.length} tài khoản và tiến độ học để lưu trữ an toàn.
                  </p>
                </div>
                <a
                  href="/api/admin/export-all"
                  className="self-start sm:self-auto px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải bản sao lưu toàn hệ thống (.json)
                </a>
              </div>

              {/* Per-Account Inspector & Editor */}
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-4"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label htmlFor="admin-db-user-select" className="text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                      Tài khoản đang xem:
                    </label>
                    <select
                      id="admin-db-user-select"
                      value={selectedUserId}
                      onChange={(e) => {
                        setJsonLoading(true);
                        setSelectedUserId(e.target.value);
                      }}
                      className="h-9 px-3 rounded-xl border text-xs font-semibold outline-none"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      {allUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName} (@{u.username} · {u.role === 'admin' ? 'Admin' : 'Học viên'}) — {u.stats.wordsCount} từ, {u.stats.examsCount} đề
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
                      Nạp JSON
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { label: 'Từ vựng SRS', value: `${selectedUser.stats.wordsCount} từ` },
                      { label: 'Bài thi đã nộp', value: `${selectedUser.stats.examsCount} đề` },
                      { label: 'Chuỗi Streak', value: `${selectedUser.stats.streakCount} ngày` },
                      { label: 'Dung lượng bản ghi', value: formatBytes(jsonMeta?.payloadBytes || selectedUser.stats.payloadBytes) },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border px-3 py-2.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                          {stat.label}
                        </div>
                        <div className="text-sm font-bold mt-0.5 tabular-nums">{stat.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedUser && (
                  <div className="text-[11px] flex items-center gap-3 flex-wrap" style={{ color: 'var(--text3)' }}>
                    <span>User ID: <code className="font-mono">{selectedUser.id}</code></span>
                    <span>·</span>
                    <span>Cập nhật gần nhất: {formatDateTime(jsonMeta?.updatedAt || selectedUser.stats.syncedAt)}</span>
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
            </div>
          )}

          {/* ═══ SECTION 4: SYSTEM SETTINGS & AUDIT LOGS ═══ */}
          {section === 'system' && (
            <div data-testid="admin-system-settings" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Card 1: Admin Security & 2FA */}
                <div
                  className="rounded-2xl border p-4 sm:p-5 space-y-4"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-sm inline-flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      Bảo mật tài khoản Quản trị viên
                    </h2>
                    <span
                      className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: currentAdminTotpEnabled ? 'rgba(22,163,74,0.12)' : 'var(--amber-soft)',
                        color: currentAdminTotpEnabled ? '#15803D' : 'var(--amber-text)',
                      }}
                    >
                      {currentAdminTotpEnabled ? '2FA Đang bật' : '2FA Chưa bật'}
                    </span>
                  </div>

                  <div
                    className="rounded-xl border p-3.5 space-y-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {currentAdminTotpEnabled
                        ? `Tài khoản @${currentUser.username} đang yêu cầu mã 6 số Authenticator khi đăng nhập. Còn ${currentAdminRecoveryCount}/8 mã dự phòng dùng 1 lần.`
                        : 'Bật xác thực 2 lớp (Google Authenticator / Microsoft Authenticator / Authy) riêng cho tài khoản Admin. Tài khoản học viên không bị ảnh hưởng.'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowTwoFactorModal(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        {currentAdminTotpEnabled ? 'Quản lý 2FA & Mã dự phòng' : 'Thiết lập 2FA ngay'}
                      </button>
                      {adminRecord && (
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(adminRecord);
                            setResetPasswordVal('');
                          }}
                          className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Đổi mật khẩu Admin
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Runtime & Catalog Info */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                        Phiên bản Kho Đề
                      </div>
                      <div className="font-bold mt-0.5">v{health?.catalog.version || '—'}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        {health ? `${health.catalog.totalExams} đề · ${health.catalog.keyedExams} có key` : '—'}
                      </div>
                    </div>
                    <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                        Máy chủ &amp; Uptime
                      </div>
                      <div className="font-bold mt-0.5">{health?.runtime.nodeVersion || '—'}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        {health ? `RAM ${health.runtime.rssMb}MB · ${formatUptime(health.runtime.uptimeSec)}` : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2: Database & Cloudflare D1 Connection */}
                <div
                  className="rounded-2xl border p-4 sm:p-5 space-y-3"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-sm inline-flex items-center gap-2">
                      <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      Cơ sở dữ liệu &amp; Cloudflare D1
                    </h2>
                    {overview?.storageMode === 'cloudflare_d1' && (
                      <button
                        type="button"
                        onClick={() => {
                          setD1UrlInput(overview.d1WorkerUrl || '');
                          setShowD1Form((v) => !v);
                        }}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                      >
                        {showD1Form ? 'Đóng cấu hình' : 'Đổi kết nối'}
                      </button>
                    )}
                  </div>

                  {overview?.storageMode === 'cloudflare_d1' && !showD1Form ? (
                    <div className="space-y-3">
                      <div
                        className="rounded-xl border p-3.5 text-xs space-y-1.5"
                        style={{
                          backgroundColor: 'rgba(22,163,74,0.08)',
                          borderColor: 'rgba(22,163,74,0.25)',
                          color: '#15803D',
                        }}
                      >
                        <div className="font-semibold">
                          ✓ Đang kết nối ổn định với Cloudflare D1
                          {health?.d1Status.latencyMs ? ` (${health.d1Status.latencyMs}ms)` : ''}
                        </div>
                        <div className="text-[11px] opacity-90 break-all">
                          Endpoint: <code className="font-mono">{overview.d1WorkerUrl}</code>
                        </div>
                        <div className="text-[11px] opacity-85">
                          Đồng bộ tự động tài khoản, tiến độ học, cụm Gemini AI Keys &amp; Telemetry (hạn mức 5 GB miễn phí).
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href="/api/admin/export-all"
                          className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          Xuất sao lưu toàn bộ DB (.json)
                        </a>
                        <button
                          type="button"
                          onClick={() => void refreshAll()}
                          className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                          Kiểm tra kết nối D1
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                        Nhập <strong>Cloudflare D1 Worker URL</strong> và <strong>Worker Secret</strong> để kết nối ứng dụng trực tiếp với cơ sở dữ liệu chung trên Cloudflare D1:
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
                          {connectingD1 ? 'Đang kiểm tra & kết nối...' : 'Lưu & Kết nối Cloudflare D1'}
                        </button>
                      </form>
                      <details className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        <summary className="cursor-pointer font-semibold hover:opacity-80 inline-flex items-center gap-2">
                          Xem lệnh khởi tạo Worker mới bằng Wrangler CLI
                        </summary>
                        <div className="mt-2 space-y-1.5">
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
                          <pre
                            className="rounded-xl border p-3 text-[11px] font-mono overflow-x-auto leading-relaxed"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                          >
                            {d1Commands}
                          </pre>
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              </div>

              {/* Full-Width Searchable Audit Log */}
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h2 className="font-semibold text-sm">Nhật ký hoạt động hệ thống (Audit Log)</h2>
                    <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      Ghi nhận mọi thao tác đăng nhập, xác thực 2FA, quản lý tài khoản và sao lưu dữ liệu
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search
                        className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        style={{ color: 'var(--text3)' }}
                      />
                      <input
                        type="search"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Lọc nhật ký..."
                        className="h-8 pl-8 pr-2.5 rounded-lg border text-xs outline-none w-44"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      />
                    </div>
                    <select
                      value={auditCategory}
                      onChange={(e) => setAuditCategory(e.target.value as 'all' | 'auth' | 'users' | 'data')}
                      className="h-8 px-2.5 rounded-lg border text-xs outline-none"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      <option value="all">Tất cả sự kiện</option>
                      <option value="auth">Đăng nhập &amp; 2FA</option>
                      <option value="users">Quản lý tài khoản</option>
                      <option value="data">Dữ liệu &amp; DB</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {filteredAuditLogs.length === 0 ? (
                    <p className="text-xs py-6 text-center" style={{ color: 'var(--text3)' }}>
                      Chưa có nhật ký nào khớp bộ lọc.
                    </p>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold">@{log.actor}</span>
                            <code
                              className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--bg2)', color: 'var(--accent-text)' }}
                            >
                              {log.action}
                            </code>
                          </div>
                          <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
                            {log.detail}
                          </p>
                        </div>
                        <span className="text-[10px] shrink-0 tabular-nums" style={{ color: 'var(--text3)' }}>
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ═══ CREATE USER MODAL ═══ */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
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
                aria-label="Đóng"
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
                  placeholder="Nhập mật khẩu cấp cho tài khoản"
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

      {/* ═══ FULL EDIT USER MODAL ═══ */}
      {editTarget && (
        <AdminEditUserModal
          user={editTarget}
          isSelf={editTarget.id === currentUser.id}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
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

      {/* ═══ ADD GEMINI AI KEY MODAL ═══ */}
      {showAddKeyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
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
                aria-label="Đóng"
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
