'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  History,
  Info,
  Loader2,
  Megaphone,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE,
  DEFAULT_MAINTENANCE_MESSAGE_UPDATING,
  DEFAULT_MAINTENANCE_TITLE_MAINTENANCE,
  DEFAULT_MAINTENANCE_TITLE_UPDATING,
  type MaintenanceModeKind,
} from '@/lib/maintenance-mode';
import type {
  SystemBannerLevel,
  SystemConfigRevision,
  WordNestSystemConfig,
} from '@/lib/system-config.server';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import { formatDateTime, type AdminShowToast } from './admin-types';

interface AdminSystemConfigTabProps {
  isOwner: boolean;
  showToast: AdminShowToast;
  onConfigChanged?: (cfg: WordNestSystemConfig) => void;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function AdminSystemConfigTab({
  isOwner,
  showToast,
  onConfigChanged,
}: AdminSystemConfigTabProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<WordNestSystemConfig | null>(null);
  const [savedConfig, setSavedConfig] = useState<WordNestSystemConfig | null>(null);
  const [history, setHistory] = useState<SystemConfigRevision[]>([]);
  const [canToggleMaintenance, setCanToggleMaintenance] = useState(isOwner);
  const [confirmMode, setConfirmMode] = useState<'save' | { rollback: SystemConfigRevision } | null>(
    null
  );

  const onConfigChangedRef = useRef(onConfigChanged);
  useEffect(() => {
    onConfigChangedRef.current = onConfigChanged;
  }, [onConfigChanged]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/system-config', { cache: 'no-store' });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          config?: WordNestSystemConfig;
          history?: SystemConfigRevision[];
          canToggleMaintenance?: boolean;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.config) {
          const msg = data.error || 'Không tải được cấu hình hệ thống.';
          setLoadError(msg);
          showToast(msg, 'error');
          return;
        }
        setLoadError(null);
        setDraft(data.config);
        setSavedConfig(data.config);
        setHistory(data.history || []);
        setCanToggleMaintenance(Boolean(data.canToggleMaintenance));
        onConfigChangedRef.current?.(data.config);
      } catch {
        if (!cancelled) {
          const msg = 'Lỗi mạng khi tải cấu hình hệ thống.';
          setLoadError(msg);
          showToast(msg, 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showToast, reloadTick]);

  const handleConfirmMutation = async (reason: string, idempotencyKey: string) => {
    if (!confirmMode || !draft) return;
    setSaving(true);
    try {
      const payload =
        confirmMode === 'save'
          ? { config: draft, reason, idempotencyKey }
          : { rollbackRevisionId: confirmMode.rollback.id, reason, idempotencyKey };
      const res = await fetch('/api/admin/system-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        config?: WordNestSystemConfig;
        history?: SystemConfigRevision[];
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.config) {
        showToast(data.error || 'Không thể lưu cấu hình hệ thống.', 'error');
        return;
      }
      setDraft(data.config);
      setSavedConfig(data.config);
      setHistory(data.history || []);
      onConfigChanged?.(data.config);
      setConfirmMode(null);
      showToast(
        confirmMode === 'save'
          ? `Đã lưu cấu hình: ${data.summary || 'Thành công'}`
          : 'Đã khôi phục phiên bản cấu hình thành công!',
        'success'
      );
    } catch {
      showToast('Lỗi kết nối khi lưu cấu hình.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loadError && !draft) {
    return (
      <div
        role="alert"
        className="rounded-2xl border p-6 text-center space-y-3"
        style={{ backgroundColor: 'var(--red-soft)', borderColor: 'rgba(220,38,38,0.35)' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--red-text)' }}>
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setLoadError(null);
            setReloadTick((v) => v + 1);
          }}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Thử tải lại
        </button>
      </div>
    );
  }

  if (loading || !draft) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2" style={{ color: 'var(--text3)' }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
        <span className="text-xs">Đang tải cấu hình vận hành...</span>
      </div>
    );
  }

  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedConfig);
  const bannerStyle =
    draft.systemBanner.level === 'critical'
      ? { bg: 'var(--red-soft)', border: 'rgba(220,38,38,0.35)', color: 'var(--red-text)' }
      : draft.systemBanner.level === 'warning'
        ? { bg: 'var(--amber-soft)', border: 'rgba(217,119,6,0.35)', color: 'var(--amber-text)' }
        : { bg: 'var(--blue-soft)', border: 'rgba(37,99,235,0.28)', color: 'var(--blue-text)' };

  return (
    <div className="space-y-5" data-testid="admin-system-config-tab">
      {/* Top Save Bar */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="text-xs space-y-0.5">
          <div className="font-semibold" style={{ color: 'var(--text)' }}>
            Cập nhật lần cuối: {formatDateTime(draft.updatedAt || null)} bởi{' '}
            <span className="font-mono">@{draft.updatedBy || 'system'}</span>
          </div>
          <div style={{ color: 'var(--text3)' }}>
            Mọi thay đổi đều yêu cầu lý do, ghi nhận vào Nhật ký kiểm toán và tự lưu bản sao để khôi phục 1 chạm.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={() => savedConfig && setDraft(savedConfig)}
              className="px-3 h-9 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Hủy thay đổi
            </button>
          )}
          <button
            type="button"
            data-testid="admin-config-save-btn"
            disabled={!isDirty || saving}
            onClick={() => setConfirmMode('save')}
            className="px-4 h-9 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Save className="w-3.5 h-3.5" />
            Lưu cấu hình
          </button>
        </div>
      </div>

      {/* 1. Maintenance Mode (Owner Only) */}
      <section
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: draft.maintenanceMode.enabled
            ? draft.maintenanceMode.mode === 'updating'
              ? 'rgba(22,163,74,0.45)'
              : 'rgba(220,38,38,0.45)'
            : 'var(--border)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="w-5 h-5 shrink-0 mt-0.5"
              style={{
                color: draft.maintenanceMode.enabled
                  ? draft.maintenanceMode.mode === 'updating'
                    ? 'var(--green-text)'
                    : 'var(--red-text)'
                  : 'var(--amber-text)',
              }}
            />
            <div>
              <h2 className="font-serif-display font-bold text-base">
                Chế độ bảo trì & nâng cấp hệ thống (Maintenance / Updating Mode)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                Khi bật, học viên thường sẽ thấy trang thông báo thân thiện tại <code>/bao-tri</code>; tài khoản Admin vẫn truy cập Cổng quản trị bình thường và PayOS webhook vẫn mở 100%.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="/bao-tri"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="admin-config-maintenance-preview"
              className="px-3 h-8 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Xem trước /bao-tri
            </a>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                data-testid="admin-config-maintenance-toggle"
                disabled={!canToggleMaintenance}
                checked={draft.maintenanceMode.enabled}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maintenanceMode: { ...draft.maintenanceMode, enabled: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#B45309]"
              />
              <span>{draft.maintenanceMode.enabled ? 'ĐANG BẬT' : 'Đang tắt'}</span>
            </label>
          </div>
        </div>

        {!canToggleMaintenance && (
          <div
            className="rounded-xl px-3 py-2 text-[11px]"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
          >
            Chỉ <strong>Super Admin (owner)</strong> mới có quyền bật/tắt hoặc sửa Chế độ bảo trì.
          </div>
        )}

        {/* Mode selector: Updating vs Maintenance */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              {
                id: 'updating' as MaintenanceModeKind,
                label: 'Đang cập nhật phiên bản mới',
                desc: 'Tông xanh dịu — dùng khi đẩy tính năng mới hoặc nạp bộ đề mới.',
                icon: Sparkles,
                activeBg: 'var(--green-soft)',
                activeBorder: 'rgba(22, 163, 74, 0.35)',
                activeText: 'var(--green-text)',
              },
              {
                id: 'maintenance' as MaintenanceModeKind,
                label: 'Đang bảo trì sửa lỗi',
                desc: 'Tông hổ phách dịu — dùng khi bảo trì máy chủ hoặc xử lý sự cố.',
                icon: Wrench,
                activeBg: 'var(--amber-soft)',
                activeBorder: 'rgba(217, 119, 6, 0.35)',
                activeText: 'var(--amber-text)',
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const selected = draft.maintenanceMode.mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!canToggleMaintenance}
                data-testid={`admin-config-maintenance-mode-${opt.id}`}
                onClick={() =>
                  setDraft({
                    ...draft,
                    maintenanceMode: {
                      ...draft.maintenanceMode,
                      mode: opt.id,
                      message:
                        !draft.maintenanceMode.message.trim() ||
                        draft.maintenanceMode.message === DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE ||
                        draft.maintenanceMode.message === DEFAULT_MAINTENANCE_MESSAGE_UPDATING
                          ? opt.id === 'updating'
                            ? DEFAULT_MAINTENANCE_MESSAGE_UPDATING
                            : DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE
                          : draft.maintenanceMode.message,
                    },
                  })
                }
                className="text-left rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 transition-opacity cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: selected ? opt.activeBg : 'var(--bg)',
                  borderColor: selected ? opt.activeBorder : 'var(--border)',
                  color: selected ? opt.activeText : 'var(--text)',
                }}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Title & Message */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Tiêu đề hiển thị (để trống sẽ tự dùng tiêu đề chuẩn theo chế độ)
            </label>
            <input
              type="text"
              disabled={!canToggleMaintenance}
              placeholder={
                draft.maintenanceMode.mode === 'updating'
                  ? DEFAULT_MAINTENANCE_TITLE_UPDATING
                  : DEFAULT_MAINTENANCE_TITLE_MAINTENANCE
              }
              value={draft.maintenanceMode.title || ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  maintenanceMode: { ...draft.maintenanceMode, title: e.target.value },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Nội dung lời nhắn cho học viên
            </label>
            <textarea
              rows={2}
              disabled={!canToggleMaintenance}
              value={draft.maintenanceMode.message}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  maintenanceMode: { ...draft.maintenanceMode, message: e.target.value },
                })
              }
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>

        {/* Estimated Reopen Time + Quick Presets + 5-min Advance Notice */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text2)' }}>
              <Clock className="w-3.5 h-3.5" />
              Dự kiến mở lại (tùy chọn)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['+15p', 15],
                  ['+30p', 30],
                  ['+1 giờ', 60],
                ] as const
              ).map(([label, mins]) => (
                <button
                  key={label}
                  type="button"
                  disabled={!canToggleMaintenance}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      maintenanceMode: {
                        ...draft.maintenanceMode,
                        estimatedEndAt: new Date(Date.now() + mins * 60_000).toISOString(),
                      },
                    })
                  }
                  className="px-2.5 h-7 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  {label}
                </button>
              ))}
              {draft.maintenanceMode.estimatedEndAt && (
                <button
                  type="button"
                  disabled={!canToggleMaintenance}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      maintenanceMode: { ...draft.maintenanceMode, estimatedEndAt: null },
                    })
                  }
                  className="px-2.5 h-7 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--red-text)',
                  }}
                >
                  Xóa giờ
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              disabled={!canToggleMaintenance}
              value={toDatetimeLocalValue(draft.maintenanceMode.estimatedEndAt)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  maintenanceMode: {
                    ...draft.maintenanceMode,
                    estimatedEndAt: fromDatetimeLocalValue(e.target.value),
                  },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs tabular-nums"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col justify-between gap-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                disabled={!canToggleMaintenance}
                data-testid="admin-config-maintenance-advance-5m"
                checked={Boolean(draft.maintenanceMode.startsAt)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maintenanceMode: {
                      ...draft.maintenanceMode,
                      startsAt: e.target.checked
                        ? new Date(Date.now() + 5 * 60_000).toISOString()
                        : null,
                    },
                  })
                }
                className="w-4 h-4 mt-0.5 shrink-0"
              />
              <div className="space-y-0.5">
                <div className="font-semibold" style={{ color: 'var(--text)' }}>
                  Hẹn giờ báo trước 5 phút trước khi khóa
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Học viên đang làm bài sẽ thấy thanh đếm ngược lịch sự trong 5 phút để kịp lưu bài trước khi chuyển sang màn hình bảo trì.
                </div>
              </div>
            </label>
            {draft.maintenanceMode.startsAt && (
              <div className="text-[11px] font-medium" style={{ color: 'var(--amber-text)' }}>
                Giờ bắt đầu khóa dự kiến: {formatDateTime(draft.maintenanceMode.startsAt)}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. System Announcement Banner with Live Preview */}
      <section
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Megaphone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} />
            <div>
              <h2 className="font-serif-display font-bold text-base">
                Thông báo toàn hệ thống (System Announcement Banner)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                Hiển thị thanh thông báo gọn ở đầu bàn học cho toàn bộ học viên (có nút đóng tạm thời).
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer shrink-0">
            <input
              type="checkbox"
              data-testid="admin-config-banner-toggle"
              checked={draft.systemBanner.enabled}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  systemBanner: { ...draft.systemBanner, enabled: e.target.checked },
                })
              }
              className="w-4 h-4"
            />
            <span>{draft.systemBanner.enabled ? 'Đang hiện' : 'Đang ẩn'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Mức độ hiển thị
            </label>
            <select
              value={draft.systemBanner.level}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  systemBanner: {
                    ...draft.systemBanner,
                    level: e.target.value as SystemBannerLevel,
                  },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="info">Thông tin (Xanh dương)</option>
              <option value="warning">Lưu ý (Vàng hổ phách)</option>
              <option value="critical">Khẩn cấp (Đỏ)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Tiêu đề ngắn
            </label>
            <input
              type="text"
              placeholder="VD: Ra mắt bộ đề TOEIC 850–990 mới"
              value={draft.systemBanner.title}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  systemBanner: { ...draft.systemBanner, title: e.target.value },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
            Nội dung thông báo
          </label>
          <textarea
            rows={2}
            placeholder="Nhập nội dung ngắn gọn, dễ hiểu cho học viên..."
            value={draft.systemBanner.message}
            onChange={(e) =>
              setDraft({
                ...draft,
                systemBanner: { ...draft.systemBanner, message: e.target.value },
              })
            }
            className="w-full rounded-xl border px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Nhãn nút bấm (tùy chọn)
            </label>
            <input
              type="text"
              placeholder="VD: Xem bảng giá"
              value={draft.systemBanner.ctaLabel}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  systemBanner: { ...draft.systemBanner, ctaLabel: e.target.value },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Đường dẫn nút bấm (chỉ nhận /... hoặc https://...)
            </label>
            <input
              type="text"
              placeholder="/bang-gia"
              value={draft.systemBanner.ctaUrl}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  systemBanner: { ...draft.systemBanner, ctaUrl: e.target.value },
                })
              }
              className="w-full h-9 rounded-xl border px-3 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>

        {/* Live Preview */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
            Xem trước hiển thị thực tế trên bàn học
          </div>
          <div
            className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
            style={{
              backgroundColor: bannerStyle.bg,
              borderColor: bannerStyle.border,
              color: bannerStyle.color,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {draft.systemBanner.level === 'info' ? (
                <Info className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <div className="min-w-0">
                {draft.systemBanner.title && (
                  <strong className="mr-1.5">{draft.systemBanner.title}:</strong>
                )}
                <span>
                  {draft.systemBanner.message || 'Nội dung thông báo sẽ hiện ở đây...'}
                </span>
              </div>
            </div>
            {draft.systemBanner.ctaLabel && (
              <span className="px-2.5 py-1 rounded-lg font-semibold border shrink-0">
                {draft.systemBanner.ctaLabel}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 3. Feature Flags & Operational Limits */}
      <section
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          <h2 className="font-serif-display font-bold text-base">Cờ tính năng & Giới hạn vận hành</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(
            [
              ['enableSelfSignup', 'Cho phép tự đăng ký tài khoản mới'],
              ['enableAiTutor', 'Bật Gia sư AI Cô My'],
              ['enableCommunityChat', 'Bật Tin nhắn & Hỗ trợ trong ứng dụng'],
              ['enablePayosCheckout', 'Bật cổng thanh toán PayOS'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span className="font-medium">{label}</span>
              <input
                type="checkbox"
                checked={draft.featureFlags[key]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    featureFlags: { ...draft.featureFlags, [key]: e.target.checked },
                  })
                }
                className="w-4 h-4"
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Giới hạn dung lượng tải lên (MB · 1–50)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={draft.limits.maxUploadMb}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  limits: { ...draft.limits, maxUploadMb: Number(e.target.value) || 15 },
                })
              }
              className="w-full h-9 rounded-xl border px-3 tabular-nums"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Lượt hỏi Cô My miễn phí/ngày (0–50)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={draft.limits.freeDailyTutorTurns}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  limits: { ...draft.limits, freeDailyTutorTurns: Number(e.target.value) || 0 },
                })
              }
              className="w-full h-9 rounded-xl border px-3 tabular-nums"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>
      </section>

      {/* 4. Revision History & 1-Click Rollback */}
      <section
        className="rounded-2xl border p-4 sm:p-5 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          <h2 className="font-serif-display font-bold text-base">
            Lịch sử thay đổi cấu hình ({history.length} bản gần nhất)
          </h2>
        </div>
        {history.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Chưa có bản lưu trước đó. Mỗi khi bạn lưu cấu hình mới, phiên bản cũ sẽ tự động xuất hiện ở đây để khôi phục 1 chạm.
          </p>
        ) : (
          <div className="space-y-2">
            {history.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold truncate">{rev.summary}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    {formatDateTime(rev.savedAt)} · @{rev.actor} · Lý do: {rev.reason}
                  </div>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setConfirmMode({ rollback: rev })}
                    className="px-3 h-8 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Khôi phục bản trước đó
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <AdminReasonConfirmDialog
        open={confirmMode !== null}
        title={
          confirmMode === 'save'
            ? 'Xác nhận lưu cấu hình hệ thống'
            : 'Xác nhận khôi phục phiên bản cấu hình cũ'
        }
        description={
          confirmMode === 'save'
            ? draft.maintenanceMode.enabled
              ? 'CẢNH BÁO: Bạn đang BẬT Chế độ bảo trì. Học viên thường sẽ tạm không vào được bàn học cho đến khi bạn tắt lại.'
              : 'Thay đổi sẽ có hiệu lực ngay trên toàn hệ thống và được lưu vết vào Nhật ký kiểm toán.'
            : 'Hệ thống sẽ khôi phục toàn bộ cấu hình về trạng thái ngay trước thay đổi đã chọn.'
        }
        confirmLabel={confirmMode === 'save' ? 'Lưu cấu hình' : 'Khôi phục ngay'}
        variant={
          confirmMode === 'save' && draft.maintenanceMode.enabled ? 'danger' : 'warning'
        }
        loading={saving}
        onCancel={() => setConfirmMode(null)}
        onConfirm={(reason, key) => void handleConfirmMutation(reason, key)}
      />
    </div>
  );
}
