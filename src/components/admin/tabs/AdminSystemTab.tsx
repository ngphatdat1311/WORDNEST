'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_D1_WORKER_PLACEHOLDER } from '@/lib/app-config';
import {
  formatDateTime,
  formatUptime,
  type AdminOverviewData,
  type AdminShowToast,
  type AdminUserRow,
  type SystemHealthData,
} from './admin-types';

const D1_WRANGLER_COMMANDS = `cd cloudflare/d1-worker
npx wrangler login
npx wrangler d1 create wordnest-db
npx wrangler d1 execute wordnest-db --remote --file=./schema.sql
npx wrangler secret put WORKER_SECRET
npx wrangler deploy`;

interface AdminSystemTabProps {
  currentUsername: string;
  currentAdminTotpEnabled: boolean;
  currentAdminRecoveryCount: number;
  adminRecord: AdminUserRow | undefined;
  overview: AdminOverviewData | null;
  health: SystemHealthData | null;
  checkingHealth: boolean;
  canConfigureD1?: boolean;
  canViewAuditLogs?: boolean;
  onOpenTwoFactorModal: () => void;
  onResetAdminPassword: (admin: AdminUserRow) => void;
  onRefreshAll: () => Promise<void>;
  showToast: AdminShowToast;
}

export function AdminSystemTab({
  currentUsername,
  currentAdminTotpEnabled,
  currentAdminRecoveryCount,
  adminRecord,
  overview,
  health,
  checkingHealth,
  canConfigureD1 = true,
  canViewAuditLogs = true,
  onOpenTwoFactorModal,
  onResetAdminPassword,
  onRefreshAll,
  showToast,
}: AdminSystemTabProps) {
  const [showD1Form, setShowD1Form] = useState(false);
  const [d1UrlInput, setD1UrlInput] = useState('');
  const [d1SecretInput, setD1SecretInput] = useState('');
  const [connectingD1, setConnectingD1] = useState(false);
  const [copiedD1, setCopiedD1] = useState(false);

  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState<
    'all' | 'auth' | 'users' | 'data' | 'commercial' | 'moderation'
  >('all');

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return (overview?.auditLogs || []).filter((log) => {
      if (auditCategory === 'auth' && !/login|2fa|password|scope_denied/i.test(log.action)) return false;
      if (auditCategory === 'users' && !/user|role|password|device/i.test(log.action)) return false;
      if (auditCategory === 'data' && !/data|export|db|d1|progress|ai_key|ai_quota/i.test(log.action)) return false;
      if (
        auditCategory === 'commercial' &&
        !/order|plan|coupon|club_codes|payos|billing|manual_/i.test(log.action)
      ) {
        return false;
      }
      if (auditCategory === 'moderation' && !/report|block|chat|feedback/i.test(log.action)) {
        return false;
      }
      if (
        q &&
        !log.actor.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q) &&
        !(log.target || '').toLowerCase().includes(q) &&
        !log.detail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditCategory, auditSearch, overview]);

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
      await onRefreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối Cloudflare D1.', 'error');
    } finally {
      setConnectingD1(false);
    }
  };

  return (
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
                backgroundColor: currentAdminTotpEnabled
                  ? 'rgba(22,163,74,0.12)'
                  : 'var(--amber-soft)',
                color: currentAdminTotpEnabled ? 'var(--green-text)' : 'var(--amber-text)',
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
                ? `Tài khoản @${currentUsername} đang yêu cầu mã 6 số Authenticator khi đăng nhập. Còn ${currentAdminRecoveryCount}/8 mã dự phòng dùng 1 lần.`
                : 'Bật xác thực 2 lớp (Google Authenticator / Microsoft Authenticator / Authy) riêng cho tài khoản Admin. Tài khoản học viên không bị ảnh hưởng.'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenTwoFactorModal}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {currentAdminTotpEnabled ? 'Quản lý 2FA & Mã dự phòng' : 'Thiết lập 2FA ngay'}
              </button>
              {adminRecord && (
                <button
                  type="button"
                  onClick={() => onResetAdminPassword(adminRecord)}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Đổi mật khẩu Admin
                </button>
              )}
            </div>
          </div>

          {/* Runtime & Catalog Info */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                Phiên bản Kho Đề
              </div>
              <div className="font-bold mt-0.5">v{health?.catalog.version || '—'}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                {health ? `${health.catalog.totalExams} đề · ${health.catalog.keyedExams} có key` : '—'}
              </div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                Máy chủ &amp; Uptime
              </div>
              <div className="font-bold mt-0.5">{health?.runtime.nodeVersion || '—'}</div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                {health
                  ? `RAM ${health.runtime.rssMb}MB · ${formatUptime(health.runtime.uptimeSec)}`
                  : '—'}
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
            {canConfigureD1 && overview?.storageMode === 'cloudflare_d1' && (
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

          {!canConfigureD1 ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
              Chỉ <strong>Chủ hệ thống (Owner)</strong> mới có quyền đổi cấu hình kết nối Cloudflare D1 hoặc xuất sao lưu toàn hệ thống.
            </p>
          ) : overview?.storageMode === 'cloudflare_d1' && !showD1Form ? (
            <div className="space-y-3">
              {(() => {
                const d1Reachable = health ? health.d1Status.reachable : null;
                const isDegraded = d1Reachable === false;
                return (
              <div
                className="rounded-xl border p-3.5 text-xs space-y-1.5"
                style={{
                  backgroundColor: isDegraded ? 'var(--red-soft)' : 'rgba(22,163,74,0.08)',
                  borderColor: isDegraded ? 'rgba(220,38,38,0.35)' : 'rgba(22,163,74,0.25)',
                  color: isDegraded ? 'var(--red-text)' : 'var(--green-text)',
                }}
              >
                <div className="font-semibold">
                  {isDegraded
                    ? '⚠ Mất kết nối tới Cloudflare D1 Worker — cần kiểm tra sức khỏe hệ thống'
                    : d1Reachable === null
                      ? 'Đang kiểm tra trạng thái kết nối Cloudflare D1...'
                      : `✓ Đang kết nối ổn định với Cloudflare D1${health?.d1Status.latencyMs ? ` (${health.d1Status.latencyMs}ms)` : ''}`}
                </div>
                <div className="text-[11px] opacity-90 break-all">
                  Endpoint: <code className="font-mono">{overview.d1WorkerUrl}</code>
                </div>
                <div className="text-[11px] opacity-85">
                  Đồng bộ tự động tài khoản, tiến độ học, cụm Gemini AI Keys &amp; Telemetry (hạn
                  mức 5 GB miễn phí).
                </div>
              </div>
                );
              })()}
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
                  onClick={() => void onRefreshAll()}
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
                Nhập <strong>Cloudflare D1 Worker URL</strong> và <strong>Worker Secret</strong> để
                kết nối ứng dụng trực tiếp với cơ sở dữ liệu chung trên Cloudflare D1:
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
                    placeholder={DEFAULT_D1_WORKER_PLACEHOLDER}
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
                      void navigator.clipboard.writeText(D1_WRANGLER_COMMANDS);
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
                    {D1_WRANGLER_COMMANDS}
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
                className="h-8 pl-8 pr-2.5 rounded-lg border text-xs outline-none w-full sm:w-48"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
            </div>
            <select
              value={auditCategory}
              onChange={(e) =>
                setAuditCategory(
                  e.target.value as
                    | 'all'
                    | 'auth'
                    | 'users'
                    | 'data'
                    | 'commercial'
                    | 'moderation'
                )
              }
              className="h-8 px-2.5 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <option value="all">Tất cả sự kiện</option>
              <option value="auth">Đăng nhập &amp; 2FA</option>
              <option value="users">Tài khoản &amp; Vai trò</option>
              <option value="commercial">Đơn hàng &amp; Gói</option>
              <option value="moderation">Kiểm duyệt &amp; Báo cáo</option>
              <option value="data">Dữ liệu &amp; DB</option>
            </select>
            {canViewAuditLogs && (
              <a
                href="/api/admin/export-csv?resource=audit_logs"
                download
                data-testid="admin-audit-export-csv"
                className="h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
              >
                Xuất CSV
              </a>
            )}
          </div>
        </div>

        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {!canViewAuditLogs ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--text3)' }}>
              Tài khoản quản trị của bạn chưa được cấp quyền xem Nhật ký hoạt động hệ thống.
            </p>
          ) : filteredAuditLogs.length === 0 ? (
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
                    {log.target && (
                      <span className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                        → {log.target}
                      </span>
                    )}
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
  );
}
