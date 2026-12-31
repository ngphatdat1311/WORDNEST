'use client';

import React, { useState } from 'react';
import { AlertTriangle, Bell, Clock, Loader2, Save, SlidersHorizontal } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import type { AdminTelemetrySummary } from '@/lib/telemetry.server';
import {
  formatCompactTokens,
  formatCountdownVn,
  formatDateTime,
  getQuotaBarColor,
  type AdminShowToast,
} from './admin-types';

interface AdminTelemetryTabProps {
  telemetry: AdminTelemetrySummary | null;
  setTelemetry: React.Dispatch<React.SetStateAction<AdminTelemetrySummary | null>>;
  canEditQuota?: boolean;
  showToast: AdminShowToast;
}

function safeFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function formatVnd(value: unknown): string {
  return `${Math.round(safeFiniteNumber(value)).toLocaleString('vi-VN')} đ`;
}

function formatUsd(value: unknown): string {
  const num = safeFiniteNumber(value);
  if (num === 0) return '$0.00';
  if (num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

export function AdminTelemetryTab({
  telemetry,
  setTelemetry,
  canEditQuota = true,
  showToast,
}: AdminTelemetryTabProps) {
  const [showQuotaConfig, setShowQuotaConfig] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);
  const [quotaForm, setQuotaForm] = useState(() => {
    const cfg = telemetry?.dailyQuota?.config;
    return {
      dailyTokenLimit: String(cfg?.dailyTokenLimit ?? 1000000),
      dailyRequestLimit: String(cfg?.dailyRequestLimit ?? 0),
      perUserDailyTokenLimit: String(cfg?.perUserDailyTokenLimit ?? 250000),
      perUserDailyRequestLimit: String(cfg?.perUserDailyRequestLimit ?? 150),
      warnThresholdPct: String(cfg?.warnThresholdPct ?? 80),
    };
  });

  const openQuotaConfig = () => {
    if (!showQuotaConfig && telemetry?.dailyQuota?.config) {
      const cfg = telemetry.dailyQuota.config;
      setQuotaForm({
        dailyTokenLimit: String(cfg.dailyTokenLimit),
        dailyRequestLimit: String(cfg.dailyRequestLimit),
        perUserDailyTokenLimit: String(cfg.perUserDailyTokenLimit),
        perUserDailyRequestLimit: String(cfg.perUserDailyRequestLimit),
        warnThresholdPct: String(cfg.warnThresholdPct),
      });
    }
    setShowQuotaConfig((v) => !v);
  };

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
      const cfg = data.telemetry.dailyQuota?.config;
      if (cfg) {
        setQuotaForm({
          dailyTokenLimit: String(cfg.dailyTokenLimit),
          dailyRequestLimit: String(cfg.dailyRequestLimit),
          perUserDailyTokenLimit: String(cfg.perUserDailyTokenLimit),
          perUserDailyRequestLimit: String(cfg.perUserDailyRequestLimit),
          warnThresholdPct: String(cfg.warnThresholdPct),
        });
      }
      setShowQuotaConfig(false);
      showToast(
        'Đã lưu mức theo dõi AI hàng ngày (chế độ chỉ thông báo, không chặn học viên).',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu cấu hình hạn mức.', 'error');
    } finally {
      setSavingQuota(false);
    }
  };

  return (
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

      {/* Hero Card: Daily AI Token & Request Quota Progress */}
      {telemetry?.dailyQuota && (
        <div
          data-testid="admin-daily-quota-card"
          className="rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-sans tracking-tight font-bold text-base">
                  Hạn mức Token &amp; Lượt AI trong ngày
                </h3>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--green-soft)',
                    color: 'var(--green-text)',
                  }}
                >
                  Chỉ cảnh báo · Không tự chặn
                </span>
              </div>
              <p
                className="text-xs mt-1 flex items-center gap-1.5 flex-wrap"
                style={{ color: 'var(--text3)' }}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Ngày {telemetry.dailyQuota.dateKey.split('-').reverse().join('/')} (
                  {telemetry.dailyQuota.timezoneLabel}) · Reset lúc 00:00 (còn{' '}
                  <strong>{formatCountdownVn(telemetry.dailyQuota.secondsUntilReset)}</strong>)
                </span>
              </p>
            </div>
            {canEditQuota && (
              <button
                type="button"
                data-testid="admin-quota-config-toggle"
                onClick={openQuotaConfig}
                className="self-start sm:self-auto px-3 py-2 min-h-[36px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showQuotaConfig ? 'Đóng cấu hình' : 'Đặt mức cảnh báo'}
              </button>
            )}
          </div>

          {/* Dual Daily Progress Meters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <span className="font-sans text-xl sm:text-2xl font-bold wn-metric">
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
              <div
                className="flex items-center justify-between gap-2 text-[11px]"
                style={{ color: 'var(--text3)' }}
              >
                <span>
                  {telemetry.dailyQuota.system.tokensStatus === 'exceeded' ? (
                    <strong style={{ color: 'var(--red)' }}>
                      Vượt{' '}
                      {(
                        telemetry.dailyQuota.system.tokensUsed -
                        telemetry.dailyQuota.system.tokensLimit
                      ).toLocaleString('vi-VN')}{' '}
                      token (vẫn cho học bình thường)
                    </strong>
                  ) : (
                    <>
                      Còn lại:{' '}
                      <strong>
                        {telemetry.dailyQuota.system.tokensRemaining.toLocaleString('vi-VN')}
                      </strong>{' '}
                      token
                    </>
                  )}
                </span>
                <span>Cảnh báo từ {telemetry.dailyQuota.config.warnThresholdPct}%</span>
              </div>
            </div>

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
                <span className="font-sans text-xl sm:text-2xl font-bold wn-metric">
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
              <div
                className="flex items-center justify-between gap-2 text-[11px] flex-wrap"
                style={{ color: 'var(--text3)' }}
              >
                <span>
                  {telemetry.dailyQuota.system.requestsStatus === 'exceeded' ? (
                    <strong style={{ color: 'var(--red)' }}>
                      Vượt{' '}
                      {(
                        telemetry.dailyQuota.system.requestsUsed -
                        telemetry.dailyQuota.system.requestsLimit
                      ).toLocaleString('vi-VN')}{' '}
                      lượt (không chặn)
                    </strong>
                  ) : (
                    <>
                      Còn lại:{' '}
                      <strong>
                        {telemetry.dailyQuota.system.requestsRemaining.toLocaleString('vi-VN')}
                      </strong>{' '}
                      lượt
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
                    onChange={(e) =>
                      setQuotaForm((p) => ({ ...p, dailyTokenLimit: e.target.value }))
                    }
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
                    onChange={(e) =>
                      setQuotaForm((p) => ({ ...p, dailyRequestLimit: e.target.value }))
                    }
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
                    onChange={(e) =>
                      setQuotaForm((p) => ({ ...p, warnThresholdPct: e.target.value }))
                    }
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
                  {savingQuota ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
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
                      const heightPct =
                        day.tokens > 0 ? Math.max(8, Math.round((day.tokens / maxVal) * 100)) : 3;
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
                          <div className="flex-1 w-full flex items-end justify-center min-h-0">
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
                          </div>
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

      {/* FinOps: Estimated AI Cost in VND & USD */}
      <div
        data-testid="admin-telemetry-cost-vnd"
        className="rounded-2xl border p-4 sm:p-5 space-y-3"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="font-sans tracking-tight font-bold text-base">
              Chi phí AI ước tính (VNĐ &amp; USD)
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Quy đổi theo đơn giá tham khảo từng nhóm model (Flash-Lite / Flash / TTS).
            </p>
          </div>
          <span
            className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            Ước tính tham khảo
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            className="rounded-xl border border-l-[3px] p-3.5 space-y-1"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              borderLeftColor: 'var(--accent)',
            }}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
              Chi phí AI ước tính hôm nay
            </div>
            <div className="font-sans text-xl sm:text-2xl font-bold tabular-nums wn-metric">
              {formatVnd(telemetry?.tokens?.today?.estimatedCostVnd)}
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
              ~{formatUsd(telemetry?.tokens?.today?.estimatedCostUsd)} ·{' '}
              {(telemetry?.tokens?.today?.requests || 0).toLocaleString('vi-VN')} lượt
            </div>
          </div>

          <div
            className="rounded-xl border border-l-[3px] p-3.5 space-y-1"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              borderLeftColor: 'var(--green)',
            }}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
              7 ngày qua
            </div>
            <div className="font-sans text-xl sm:text-2xl font-bold tabular-nums wn-metric">
              {formatVnd(telemetry?.tokens?.last7Days?.estimatedCostVnd)}
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
              ~{formatUsd(telemetry?.tokens?.last7Days?.estimatedCostUsd)} ·{' '}
              {(telemetry?.tokens?.last7Days?.requests || 0).toLocaleString('vi-VN')} lượt
            </div>
          </div>

          <div
            className="rounded-xl border border-l-[3px] p-3.5 space-y-1"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              borderLeftColor: 'var(--amber)',
            }}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
              Tổng tích lũy
            </div>
            <div className="font-sans text-xl sm:text-2xl font-bold tabular-nums wn-metric">
              {formatVnd(telemetry?.tokens?.allTime?.estimatedCostVnd)}
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
              ~{formatUsd(telemetry?.tokens?.allTime?.estimatedCostUsd)} ·{' '}
              {(telemetry?.tokens?.allTime?.requests || 0).toLocaleString('vi-VN')} lượt
            </div>
          </div>
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          className="rounded-2xl border border-l-[3px] p-4 space-y-1 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            borderLeftColor: 'var(--accent)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
            Tổng Token AI toàn hệ thống
          </div>
          <div className="font-sans text-2xl font-bold tabular-nums wn-metric">
            {(telemetry?.tokens.allTime.totalTokens || 0).toLocaleString('vi-VN')}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
            Hôm nay: <strong>{(telemetry?.tokens.today.totalTokens || 0).toLocaleString('vi-VN')}</strong> · 7 ngày:{' '}
            <strong>{(telemetry?.tokens.last7Days.totalTokens || 0).toLocaleString('vi-VN')}</strong>
          </div>
        </div>

        <div
          className="rounded-2xl border border-l-[3px] p-4 space-y-1 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            borderLeftColor: 'var(--accent)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
            Input / Output · Lượt gọi AI
          </div>
          <div className="font-sans text-2xl font-bold tabular-nums wn-metric">
            {(telemetry?.tokens.allTime.requests || 0).toLocaleString('vi-VN')} lượt
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
            In: {(telemetry?.tokens.allTime.promptTokens || 0).toLocaleString('vi-VN')} · Out:{' '}
            {(telemetry?.tokens.allTime.completionTokens || 0).toLocaleString('vi-VN')}
            {telemetry?.tokens.allTime.avgLatencyMs
              ? ` · ~${(telemetry.tokens.allTime.avgLatencyMs / 1000).toFixed(1)}s`
              : ''}
          </div>
        </div>

        <div
          className="rounded-2xl border border-l-[3px] p-4 space-y-1.5 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            borderLeftColor: 'var(--green)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
            Tổng kích thước Database
          </div>
          <div className="font-sans text-2xl font-bold tabular-nums wn-metric">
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
          className="rounded-2xl border border-l-[3px] p-4 space-y-1 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            borderLeftColor:
              telemetry?.database.growthStatus === 'high'
                ? 'var(--red)'
                : telemetry?.database.growthStatus === 'growing'
                  ? 'var(--amber)'
                  : 'var(--green)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
            Biến động dung lượng (24h)
          </div>
          <div
            className="font-sans text-2xl font-bold tabular-nums wn-metric"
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
            <h3 className="font-sans tracking-tight font-bold text-base">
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
                    ? { label: 'Vượt mức · Không chặn', bg: 'var(--red-soft)', color: 'var(--red-text)' }
                    : row.todayQuotaStatus === 'warning'
                      ? { label: 'Sắp chạm mức', bg: 'var(--amber-soft)', color: 'var(--amber-text)' }
                      : null;
                return (
                  <tr
                    key={row.userId}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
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
                        {row.heavyCostAlert && (
                          <span
                            data-testid={`heavy-cost-alert-${row.userId}`}
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--amber-soft)',
                              color: 'var(--amber-text)',
                            }}
                          >
                            Cảnh báo chi phí cao (≥35k)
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
                        {row.sharePct}% hệ thống · ~{formatVnd(row.estimatedCostVnd)}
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
              Dữ liệu người dùng:{' '}
              <strong>{formatBytes(telemetry?.database.userProgressBytes || 0)}</strong> · Metadata
              &amp; Nhật ký:{' '}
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
                <tr
                  key={row.userId}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border)' }}
                >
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
                      <div
                        className="flex-1 h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg2)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, row.sharePct)}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                      <span className="text-[11px] tabular-nums w-10 text-right">
                        {row.sharePct}%
                      </span>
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
          <h3 className="font-serif-display font-bold text-sm">
            Phân bổ Token theo tính năng AI
          </h3>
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
                <div
                  className="text-[11px] font-medium tabular-nums"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Chi phí ước tính: {formatVnd(ep.estimatedCostVnd)} (~{formatUsd(ep.estimatedCostUsd)})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
