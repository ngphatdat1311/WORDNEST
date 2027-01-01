'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Coins,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { formatVnd } from '@/lib/format';
import { AdminCockpitSkeleton } from '../LoadingSkeleton';
import { subscribeAdminLiveSync, useAdminLivePolling } from './admin-live-sync';
import {
  escapeCsvCell,
  type AdminCommercialCockpitProps,
  type CockpitSubTab,
} from './commercial/commercial-shared';

// Canonical spreadsheet formula prefix guard shared with CSV export sub-tabs
export const CSV_FORMULA_PREFIX_REGEX = /^[=+\-@]/;
export { escapeCsvCell };

const CommercialRevenueTab = dynamic(
  () => import('./commercial/CommercialRevenueTab').then((m) => ({ default: m.CommercialRevenueTab })),
  { ssr: false, loading: () => <AdminCockpitSkeleton compact label="Đang tải bảng đơn hàng..." /> }
);
const CommercialCouponsTab = dynamic(
  () => import('./commercial/CommercialCouponsTab').then((m) => ({ default: m.CommercialCouponsTab })),
  { ssr: false, loading: () => <AdminCockpitSkeleton compact label="Đang tải mã giảm giá & CLB..." /> }
);
const CommercialFeedbackTab = dynamic(
  () => import('./commercial/CommercialFeedbackTab').then((m) => ({ default: m.CommercialFeedbackTab })),
  { ssr: false, loading: () => <AdminCockpitSkeleton compact label="Đang tải báo lỗi câu hỏi..." /> }
);
const CommercialWaitlistTab = dynamic(
  () => import('./commercial/CommercialWaitlistTab').then((m) => ({ default: m.CommercialWaitlistTab })),
  { ssr: false, loading: () => <AdminCockpitSkeleton compact label="Đang tải danh sách chờ..." /> }
);
const AdminOperationsToolkitCard = dynamic(
  () => import('./AdminOperationsToolkitCard').then((m) => ({ default: m.AdminOperationsToolkitCard })),
  { ssr: false, loading: () => <AdminCockpitSkeleton compact label="Đang tải công cụ điều hành..." /> }
);

export function AdminCommercialCockpit({
  users,
  canBilling = true,
  canContent = true,
  initialSubTab,
  initialOrderFilter = 'all',
  onNotify,
  onRefreshOverview,
}: AdminCommercialCockpitProps) {
  const [subTab, setSubTab] = useState<CockpitSubTab>(
    initialSubTab || (canBilling ? 'revenue' : 'feedback')
  );
  const effectiveSubTab: CockpitSubTab =
    !canBilling && subTab !== 'feedback'
      ? 'feedback'
      : !canContent && subTab === 'feedback'
        ? 'revenue'
        : subTab;
  const [dashboard, setDashboard] = useState<AdminCommercialDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const onNotifyRef = useRef(onNotify);
  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (opts?: { silent?: boolean; scope?: 'all' | 'billing' | 'content' }) => {
      const silent = opts?.silent === true;
      const scope = opts?.scope || 'all';
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const url =
          scope === 'all'
            ? '/api/admin/commercial/dashboard'
            : `/api/admin/commercial/dashboard?scope=${scope}`;
        const res = await fetch(url, { cache: 'no-store' });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          scope?: 'all' | 'billing' | 'content';
          dashboard?: AdminCommercialDashboard;
          error?: string;
        };
        if (res.ok && data.ok && data.dashboard) {
          const next = data.dashboard;
          setDashboard((prev) => {
            if (!prev || scope === 'all') return next;
            if (scope === 'billing') {
              return {
                ...next,
                feedback: prev.feedback,
                feedbackHotspots: prev.feedbackHotspots,
              };
            }
            if (scope === 'content') {
              return {
                ...prev,
                feedback: next.feedback,
                feedbackHotspots: next.feedbackHotspots,
              };
            }
            return next;
          });
          setLoadError(null);
        } else if (!silent) {
          const msg = data.error || 'Không thể tải dữ liệu doanh thu lúc này.';
          setLoadError(msg);
          onNotifyRef.current(msg, 'err');
        }
      } catch {
        if (!silent) {
          const msg = 'Không thể tải dữ liệu doanh thu lúc này.';
          setLoadError(msg);
          onNotifyRef.current(msg, 'err');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    []
  );

  const pollScope: 'billing' | 'content' =
    effectiveSubTab === 'feedback' ? 'content' : 'billing';
  const pollIntervalMs =
    effectiveSubTab === 'revenue' || effectiveSubTab === 'feedback' ? 15_000 : 30_000;

  useAdminLivePolling({
    enabled: true,
    intervalMs: pollIntervalMs,
    onPoll: () => loadDashboard({ silent: true, scope: pollScope }),
  });

  const lastSubTabRef = useRef<CockpitSubTab>(effectiveSubTab);
  useEffect(() => {
    if (lastSubTabRef.current !== effectiveSubTab) {
      lastSubTabRef.current = effectiveSubTab;
      void loadDashboard({ silent: true, scope: pollScope });
    }
  }, [effectiveSubTab, pollScope, loadDashboard]);

  useEffect(() => {
    return subscribeAdminLiveSync((detail) => {
      if (detail.scope === 'all' || detail.scope === 'commercial' || detail.scope === 'users') {
        void loadDashboard({ silent: true });
      }
    });
  }, [loadDashboard]);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/commercial/dashboard', { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          dashboard?: AdminCommercialDashboard;
          error?: string;
        };
        if (!active) return;
        if (res.ok && data.ok && data.dashboard) {
          setDashboard(data.dashboard);
          setLoadError(null);
        } else {
          const msg = data.error || 'Không thể tải dữ liệu doanh thu lúc này.';
          setLoadError(msg);
          onNotifyRef.current(msg, 'err');
        }
      })
      .catch(() => {
        if (active) {
          const msg = 'Không thể tải dữ liệu doanh thu lúc này.';
          setLoadError(msg);
          onNotifyRef.current(msg, 'err');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openFeedbackCount = useMemo(
    () => (dashboard?.feedback || []).filter((f) => f.status === 'open').length,
    [dashboard?.feedback]
  );

  if (loading && !dashboard) {
    return <AdminCockpitSkeleton label="Đang tải bảng điều khiển doanh thu..." />;
  }

  if (loadError && !dashboard) {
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
          onClick={() => void loadDashboard()}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Thử tải lại
        </button>
      </div>
    );
  }

  const rev = dashboard?.revenue;
  const subs = dashboard?.subscribers;

  return (
    <div className="space-y-6" data-testid="admin-commercial-cockpit">
      {/* Top 4 Revenue & Margin KPI Cards (billing_ops / owner only) */}
      {canBilling && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Doanh thu hôm nay',
            value: formatVnd(rev?.todayVnd || 0),
            sub: `7 ngày gần nhất: ${formatVnd(rev?.last7dVnd || 0)}`,
            icon: Coins,
            tone: 'var(--accent-text)',
          },
          {
            label: 'Doanh thu 30 ngày',
            value: formatVnd(rev?.last30dVnd || 0),
            sub: `${rev?.paidOrdersCount || 0} đơn đã thanh toán · ${rev?.pendingOrdersCount || 0} đơn chờ`,
            icon: TrendingUp,
            tone: 'var(--green-text)',
          },
          {
            label: 'Lãi ròng dự kiến (30 ngày)',
            value: formatVnd(rev?.estimatedNetMargin30dVnd || 0),
            sub:
              rev?.aiCostSource === 'telemetry_30d'
                ? `Chi phí AI thực tế 30 ngày: ${formatVnd(rev?.actualAiCost30dVnd || 0)} · Dự phòng: ${formatVnd(rev?.estimatedMonthlyAiCostVnd || 0)}/tháng`
                : `AI thực tế 30 ngày: ${formatVnd(rev?.actualAiCost30dVnd || 0)} (đang tính theo dự phòng: ${formatVnd(rev?.estimatedMonthlyAiCostVnd || 0)}/tháng)`,
            icon: ShieldCheck,
            tone: (rev?.estimatedNetMargin30dVnd || 0) >= 0 ? 'var(--green-text)' : 'var(--red)',
          },
          {
            label: 'Học viên trả phí đang hoạt động',
            value: `${(subs?.selfStudyCount || 0) + (subs?.proCount || 0) + (subs?.clubCount || 0)} người`,
            sub: `Tự Học: ${subs?.selfStudyCount || 0} · Pro: ${subs?.proCount || 0} · CLB: ${subs?.clubCount || 0}`,
            icon: UserCheck,
            tone: 'var(--accent-text)',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--text3)' }}>
                  {card.label}
                </span>
                <Icon className="w-4 h-4 shrink-0" style={{ color: card.tone }} />
              </div>
              <div className="font-serif-display text-2xl font-bold tabular-nums" style={{ color: card.tone }}>
                {card.value}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                {card.sub}
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* Sub-Tab Bar + Refresh (filtered by Admin scopes) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {(
            [
              ...(canBilling
                ? ([
                    { id: 'revenue', label: 'Đơn hàng & Bật gói tay', badge: rev?.pendingOrdersCount || 0 },
                    { id: 'coupons', label: 'Mã giảm giá & CLB', badge: dashboard?.coupons.length || 0 },
                  ] as const)
                : []),
              ...(canContent
                ? ([{ id: 'feedback', label: 'Báo lỗi câu hỏi', badge: openFeedbackCount }] as const)
                : []),
              ...(canBilling
                ? ([{ id: 'waitlist', label: 'Danh sách chờ (Waitlist)', badge: dashboard?.waitlist.length || 0 }] as const)
                : []),
            ] as ReadonlyArray<{ id: CockpitSubTab; label: string; badge: number }>
          ).map((t) => {
            const active = effectiveSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`admin-commercial-tab-${t.id}`}
                onClick={() => setSubTab(t.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                <span>{t.label}</span>
                {t.badge > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--bg2)',
                      color: active ? '#fff' : 'var(--accent-text)',
                    }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Làm mới số liệu
        </button>
      </div>

      {/* ═══ TAB 1: ORDERS & MANUAL PLAN GRANT ═══ */}
      {canBilling && effectiveSubTab === 'revenue' && (
        <CommercialRevenueTab
          orders={dashboard?.orders || []}
          users={users}
          initialOrderFilter={initialOrderFilter}
          busyAction={busyAction}
          setBusyAction={setBusyAction}
          onNotify={onNotify}
          onReloadDashboard={loadDashboard}
          onRefreshOverview={onRefreshOverview}
        />
      )}

      {/* ═══ TAB 2: DISCOUNT COUPONS & BULK CLUB CODES ═══ */}
      {canBilling && effectiveSubTab === 'coupons' && (
        <CommercialCouponsTab
          coupons={dashboard?.coupons || []}
          busyAction={busyAction}
          setBusyAction={setBusyAction}
          onNotify={onNotify}
          onReloadDashboard={loadDashboard}
        />
      )}

      {/* ═══ TAB 3: QUESTION FEEDBACK INBOX ═══ */}
      {canContent && effectiveSubTab === 'feedback' && (
        <CommercialFeedbackTab
          feedback={dashboard?.feedback || []}
          feedbackHotspots={dashboard?.feedbackHotspots || []}
          busyAction={busyAction}
          setBusyAction={setBusyAction}
          onNotify={onNotify}
          onReloadDashboard={loadDashboard}
        />
      )}

      {/* ═══ TAB 4: WAITLIST SIGNUPS & CSV EXPORT ═══ */}
      {canBilling && effectiveSubTab === 'waitlist' && (
        <CommercialWaitlistTab
          waitlist={dashboard?.waitlist || []}
          onNotify={onNotify}
          onReloadDashboard={loadDashboard}
        />
      )}

      {/* ═══ SUPER ADMIN OPERATIONS TOOLKIT (BULK USERS, CLASSES, FULL AUDIT & RESEND TEST) ═══ */}
      {canBilling && (
        <AdminOperationsToolkitCard
          users={users}
          onNotify={onNotify}
          onRefreshAll={() => {
            void loadDashboard({ silent: true });
            onRefreshOverview?.();
          }}
        />
      )}
    </div>
  );
}
