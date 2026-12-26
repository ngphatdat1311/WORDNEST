'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  Flag,
  Gift,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Tag,
  Ticket,
  TrendingUp,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import type { PlanTier } from '@/lib/auth-db.server';
import type { CouponRecord } from '@/lib/commercial-db.server';

interface AdminUserOption {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'learner';
  planTier?: PlanTier;
}

interface AdminCommercialCockpitProps {
  users: AdminUserOption[];
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onRefreshOverview?: () => void;
}

type CockpitSubTab = 'revenue' | 'coupons' | 'feedback' | 'waitlist';

const REASON_LABELS_VI: Record<string, string> = {
  wrong_answer: 'Nghi sai đáp án',
  typo_display: 'Lỗi chính tả / hiển thị',
  audio_image_mismatch: 'Lệch audio / tranh',
  other: 'Góp ý khác',
};

const TIER_LABELS_VI: Record<string, string> = {
  free: 'Trải Nghiệm',
  self_study: 'Tự Học',
  pro: 'Gia Sư Pro',
  club: 'Lớp / CLB',
};

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n || 0))}đ`;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function AdminCommercialCockpit({
  users,
  onNotify,
  onRefreshOverview,
}: AdminCommercialCockpitProps) {
  const [subTab, setSubTab] = useState<CockpitSubTab>('revenue');
  const [dashboard, setDashboard] = useState<AdminCommercialDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Orders filter
  const [orderFilter, setOrderFilter] = useState<'all' | 'paid' | 'pending'>('all');

  // Manual plan grant form
  const learnerUsers = useMemo(() => users.filter((u) => u.role !== 'admin'), [users]);
  const [grantUserId, setGrantUserId] = useState<string>(() => learnerUsers[0]?.id || '');
  const [grantTier, setGrantTier] = useState<PlanTier>('pro');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantClubName, setGrantClubName] = useState('');

  // Discount coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponKind, setCouponKind] = useState<'percent' | 'fixed_vnd'>('percent');
  const [couponValue, setCouponValue] = useState<number>(20);
  const [couponMaxUses, setCouponMaxUses] = useState<number>(50);

  // Club batch generator form
  const [clubPrefix, setClubPrefix] = useState('CLB2027');
  const [clubName, setClubName] = useState('CLB Tiếng Anh Đại Học');
  const [clubCount, setClubCount] = useState<number>(10);
  const [clubDays, setClubDays] = useState<number>(30);
  const [generatedBatch, setGeneratedBatch] = useState<CouponRecord[]>([]);
  const [copiedBatch, setCopiedBatch] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/commercial/dashboard', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        dashboard?: AdminCommercialDashboard;
        error?: string;
      };
      if (res.ok && data.ok && data.dashboard) {
        setDashboard(data.dashboard);
      } else if (data.error) {
        onNotify(data.error, 'err');
      }
    } catch {
      onNotify('Không thể tải dữ liệu doanh thu lúc này.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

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
        } else if (data.error) {
          onNotify(data.error, 'err');
        }
      })
      .catch(() => {
        if (active) onNotify('Không thể tải dữ liệu doanh thu lúc này.', 'err');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  const effectiveGrantUserId = grantUserId || learnerUsers[0]?.id || '';

  const handleManualApproveOrder = async (orderCode: string) => {
    setBusyAction(`approve:${orderCode}`);
    try {
      const res = await fetch('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Chưa thể duyệt đơn này.', 'err');
        return;
      }
      onNotify(data.message || `Đã duyệt đơn #${orderCode}!`, 'ok');
      await loadDashboard();
      onRefreshOverview?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveGrantUserId) {
      onNotify('Chưa có tài khoản học viên nào để bật gói.', 'err');
      return;
    }
    setBusyAction('manual_grant');
    try {
      const res = await fetch('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveGrantUserId,
          planTier: grantTier,
          durationDays: grantDays,
          clubName: grantTier === 'club' ? grantClubName.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể bật gói tay.', 'err');
        return;
      }
      onNotify(data.message || 'Đã bật/gia hạn gói học thành công!', 'ok');
      await loadDashboard();
      onRefreshOverview?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleReconcilePending = async () => {
    setBusyAction('reconcile');
    try {
      const res = await fetch('/api/billing/reconcile', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        checked?: number;
        rescued?: number;
        expired?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Lỗi đối soát đơn treo.', 'err');
        return;
      }
      onNotify(
        `Đã đối soát ${data.checked || 0} đơn chờ: cứu thành công ${data.rescued || 0} đơn, hủy hết hạn ${data.expired || 0} đơn.`,
        'ok'
      );
      await loadDashboard();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateDiscountCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) {
      onNotify('Vui lòng nhập tên mã giảm giá (VD: FOUNDER300).', 'err');
      return;
    }
    setBusyAction('create_discount');
    try {
      const res = await fetch('/api/admin/commercial/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'discount',
          code: couponCode.trim().toUpperCase(),
          kind: couponKind,
          discountValue: couponValue,
          maxUses: couponMaxUses,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể tạo mã giảm giá.', 'err');
        return;
      }
      setCouponCode('');
      onNotify(data.message || 'Đã tạo mã giảm giá mới!', 'ok');
      await loadDashboard();
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateClubBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('club_batch');
    try {
      const res = await fetch('/api/admin/commercial/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'club_batch',
          prefix: clubPrefix,
          clubName,
          count: clubCount,
          durationDays: clubDays,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        codes?: CouponRecord[];
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể xuất danh sách mã CLB.', 'err');
        return;
      }
      setGeneratedBatch(data.codes || []);
      onNotify(data.message || 'Đã xuất loạt mã CLB thành công!', 'ok');
      await loadDashboard();
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateFeedbackStatus = async (id: string, status: 'resolved' | 'dismissed') => {
    setBusyAction(`fb:${id}`);
    try {
      const res = await fetch('/api/admin/commercial/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        onNotify('Không thể cập nhật trạng thái báo lỗi.', 'err');
        return;
      }
      onNotify(status === 'resolved' ? 'Đã đánh dấu sửa xong!' : 'Đã bỏ qua phản hồi này.', 'ok');
      await loadDashboard();
    } finally {
      setBusyAction(null);
    }
  };

  const escapeCsvCell = (value: unknown): string => {
    const raw = String(value ?? '');
    const trimmedLead = raw.replace(/^[\x00-\x20]+/, '');
    const needsNeutralize = /^[\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedLead);
    const safe = needsNeutralize ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportWaitlistCsv = () => {
    const items = dashboard?.waitlist || [];
    const rows = [
      ['Email', 'Họ tên', 'Mục tiêu TOEIC', 'Nguồn', 'Ngày đăng ký'].map(escapeCsvCell).join(','),
      ...items.map((w) =>
        [w.email, w.fullName, w.targetTrack, w.source, w.createdAt].map(escapeCsvCell).join(',')
      ),
    ];
    downloadTextFile(`wordnest-waitlist-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${rows.join('\n')}`);
    onNotify(`Đã tải xuống danh sách ${items.length} email Waitlist!`, 'ok');
  };

  const handleExportClubBatchCsv = () => {
    if (generatedBatch.length === 0) return;
    const rows = [
      ['STT', 'Mã kích hoạt', 'Tên CLB', 'Thời hạn (ngày)'].map(escapeCsvCell).join(','),
      ...generatedBatch.map((c, idx) =>
        [String(idx + 1), c.code, c.clubName || '', String(c.grantDurationDays || 30)].map(escapeCsvCell).join(',')
      ),
    ];
    downloadTextFile(`wordnest-club-codes-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${rows.join('\n')}`);
  };

  const filteredOrders = useMemo(() => {
    const all = dashboard?.orders || [];
    if (orderFilter === 'all') return all;
    return all.filter((o) => o.status === orderFilter);
  }, [dashboard?.orders, orderFilter]);

  const openFeedbackCount = useMemo(
    () => (dashboard?.feedback || []).filter((f) => f.status === 'open').length,
    [dashboard?.feedback]
  );

  if (loading && !dashboard) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
        <span className="text-xs font-medium">Đang tải bảng điều khiển doanh thu...</span>
      </div>
    );
  }

  const rev = dashboard?.revenue;
  const subs = dashboard?.subscribers;

  return (
    <div className="space-y-6" data-testid="admin-commercial-cockpit">
      {/* Top 4 Revenue & Margin KPI Cards */}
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
            sub: `Quỹ AI dự tính: ${formatVnd(rev?.estimatedMonthlyAiCostVnd || 0)}/tháng`,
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

      {/* 4 Sub-Tab Bar + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {(
            [
              { id: 'revenue', label: 'Đơn hàng & Bật gói tay', badge: rev?.pendingOrdersCount || 0 },
              { id: 'coupons', label: 'Mã giảm giá & CLB', badge: dashboard?.coupons.length || 0 },
              { id: 'feedback', label: 'Báo lỗi câu hỏi', badge: openFeedbackCount },
              { id: 'waitlist', label: 'Danh sách chờ (Waitlist)', badge: dashboard?.waitlist.length || 0 },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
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
      {subTab === 'revenue' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Orders Table */}
          <div
            className="xl:col-span-2 rounded-2xl border p-4 sm:p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Lịch sử đơn thanh toán PayOS</h3>
                <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                  Tự động ghi nhận mọi đơn VietQR — hỗ trợ duyệt tay nếu khách chuyển nhầm nội dung.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'paid', 'pending'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOrderFilter(f)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: orderFilter === f ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: orderFilter === f ? 'var(--accent)' : 'var(--border)',
                      color: orderFilter === f ? 'var(--accent-text)' : 'var(--text3)',
                    }}
                  >
                    {f === 'all' ? 'Tất cả' : f === 'paid' ? 'Đã trả' : 'Đang chờ'}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busyAction === 'reconcile'}
                  onClick={() => void handleReconcilePending()}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--accent-text)' }}
                >
                  <RefreshCw className={`w-3 h-3 ${busyAction === 'reconcile' ? 'animate-spin' : ''}`} />
                  Đối soát đơn treo
                </button>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
                Chưa có đơn hàng nào ở bộ lọc này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                      <th className="py-2 pr-3 font-semibold">Mã đơn</th>
                      <th className="py-2 pr-3 font-semibold">Học viên</th>
                      <th className="py-2 pr-3 font-semibold">Gói</th>
                      <th className="py-2 pr-3 font-semibold">Số tiền</th>
                      <th className="py-2 pr-3 font-semibold">Trạng thái</th>
                      <th className="py-2 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {filteredOrders.slice(0, 40).map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold">#{ord.orderCode}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{ord.displayName}</div>
                          <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                            @{ord.username} · {formatShortTime(ord.createdAt)}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          {TIER_LABELS_VI[ord.planTier] || ord.planTier} ({ord.durationDays} ngày)
                        </td>
                        <td className="py-2.5 pr-3 font-bold tabular-nums">{formatVnd(ord.finalAmountVnd)}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className="inline-block px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                            style={{
                              backgroundColor:
                                ord.status === 'paid' ? 'var(--green-soft)' : 'var(--accent-soft)',
                              color:
                                ord.status === 'paid' ? 'var(--green-text)' : 'var(--accent-text)',
                            }}
                          >
                            {ord.status === 'paid' ? 'Đã thanh toán' : ord.status === 'pending' ? 'Chờ CK' : ord.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {ord.status === 'pending' ? (
                            <button
                              type="button"
                              disabled={busyAction === `approve:${ord.orderCode}`}
                              onClick={() => void handleManualApproveOrder(ord.orderCode)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                              style={{ backgroundColor: 'var(--green)' }}
                            >
                              Duyệt mở gói
                            </button>
                          ) : (
                            <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                              {formatShortTime(ord.paidAt)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 1-Click Manual Grant / Extend Plan */}
          <form
            onSubmit={handleManualGrant}
            data-testid="admin-manual-grant-form"
            className="rounded-2xl border p-4 sm:p-5 space-y-3.5 h-fit"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <UserCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Bật / Gia hạn gói tay 1 chạm
            </div>
            <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text3)' }}>
              Dùng khi học viên chuyển khoản trực tiếp hoặc cần tặng thêm ngày dùng.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                Chọn tài khoản học viên
              </label>
              <select
                value={effectiveGrantUserId}
                onChange={(e) => setGrantUserId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
              >
                {learnerUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName} (@{u.username}) — {TIER_LABELS_VI[u.planTier || 'free']}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Gói cần bật
                </label>
                <select
                  value={grantTier}
                  onChange={(e) => setGrantTier(e.target.value as PlanTier)}
                  className="w-full h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                >
                  <option value="pro">Gia Sư Pro</option>
                  <option value="self_study">Tự Học</option>
                  <option value="club">Lớp Học / CLB</option>
                  <option value="free">Hạ về Trải Nghiệm</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                  Số ngày
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={grantDays}
                  onChange={(e) => setGrantDays(Number(e.target.value) || 30)}
                  className="w-full h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
              </div>
            </div>

            {grantTier === 'club' && (
              <input
                type="text"
                value={grantClubName}
                onChange={(e) => setGrantClubName(e.target.value)}
                placeholder="Tên CLB (VD: CLB Tiếng Anh Bách Khoa)"
                className="w-full h-10 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
              />
            )}

            <button
              type="submit"
              disabled={busyAction === 'manual_grant'}
              className="w-full h-10 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {busyAction === 'manual_grant' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Cập nhật gói ngay
            </button>
          </form>
        </div>
      )}

      {/* ═══ TAB 2: DISCOUNT COUPONS & BULK CLUB CODES ═══ */}
      {subTab === 'coupons' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Create Discount Coupon */}
            <form
              onSubmit={handleCreateDiscountCoupon}
              data-testid="admin-create-coupon-form"
              className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Tag className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Tạo mã giảm giá (Khuyến mãi)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  data-testid="admin-coupon-code-input"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Mã (VD: FOUNDER300)"
                  className="h-10 px-3 rounded-xl border text-xs font-mono uppercase outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
                <select
                  value={couponKind}
                  onChange={(e) => setCouponKind(e.target.value as 'percent' | 'fixed_vnd')}
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                >
                  <option value="percent">Giảm theo phần trăm (%)</option>
                  <option value="fixed_vnd">Giảm tiền mặt (VNĐ)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={couponValue}
                  onChange={(e) => setCouponValue(Number(e.target.value) || 0)}
                  placeholder="Mức giảm"
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
                <input
                  type="number"
                  min={1}
                  value={couponMaxUses}
                  onChange={(e) => setCouponMaxUses(Number(e.target.value) || 1)}
                  placeholder="Tổng số suất"
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
              </div>
              <button
                type="submit"
                data-testid="admin-create-coupon-btn"
                disabled={busyAction === 'create_discount'}
                className="w-full h-10 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                Lưu mã giảm giá
              </button>
            </form>

            {/* Generate Bulk Club Activation Codes */}
            <form
              onSubmit={handleGenerateClubBatch}
              data-testid="admin-club-batch-form"
              className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Ticket className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Xuất hàng loạt mã kích hoạt Lớp Học / CLB
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={clubPrefix}
                  onChange={(e) => setClubPrefix(e.target.value.toUpperCase())}
                  placeholder="Tiền tố (VD: CLBBK)"
                  className="h-10 px-3 rounded-xl border text-xs font-mono uppercase outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
                <input
                  type="text"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Tên CLB hiển thị trên chứng nhận"
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={clubCount}
                  onChange={(e) => setClubCount(Number(e.target.value) || 10)}
                  placeholder="Số lượng mã (1–100)"
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={clubDays}
                  onChange={(e) => setClubDays(Number(e.target.value) || 30)}
                  placeholder="Thời hạn (ngày)"
                  className="h-10 px-3 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                />
              </div>
              <button
                type="submit"
                data-testid="admin-generate-club-btn"
                disabled={busyAction === 'club_batch'}
                className="w-full h-10 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                style={{ backgroundColor: 'var(--green)' }}
              >
                <Gift className="w-3.5 h-3.5" />
                Xuất nhanh {clubCount} mã CLB
              </button>
            </form>
          </div>

          {/* Newly Generated Club Batch Box */}
          {generatedBatch.length > 0 && (
            <div
              data-testid="admin-generated-club-batch"
              className="rounded-2xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: 'var(--green-text)' }}>
                  ✓ Vừa xuất {generatedBatch.length} mã cho {generatedBatch[0]?.clubName}:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedBatch.map((c) => c.code).join('\n'));
                      setCopiedBatch(true);
                      window.setTimeout(() => setCopiedBatch(false), 1800);
                    }}
                    className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    {copiedBatch ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedBatch ? 'Đã sao chép' : 'Sao chép danh sách'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportClubBatchCsv}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải file CSV
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {generatedBatch.map((c) => (
                  <code
                    key={c.code}
                    className="px-2 py-1 rounded-lg text-[11px] font-mono font-bold border"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    {c.code}
                  </code>
                ))}
              </div>
            </div>
          )}

          {/* Active Coupons List */}
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-sm font-bold">Danh sách mã hiện có ({dashboard?.coupons.length || 0})</h3>
            {(dashboard?.coupons || []).length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text3)' }}>
                Chưa có mã giảm giá hay mã CLB nào.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                      <th className="py-2 pr-3 font-semibold">Mã</th>
                      <th className="py-2 pr-3 font-semibold">Loại</th>
                      <th className="py-2 pr-3 font-semibold">Giá trị / Quyền lợi</th>
                      <th className="py-2 pr-3 font-semibold">Đã dùng</th>
                      <th className="py-2 font-semibold">Ngày tạo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {(dashboard?.coupons || []).slice(0, 50).map((c) => (
                      <tr key={c.code}>
                        <td className="py-2 pr-3 font-mono font-bold">{c.code}</td>
                        <td className="py-2 pr-3">
                          {c.kind === 'club_activation'
                            ? 'Mã CLB'
                            : c.kind === 'percent'
                              ? 'Giảm %'
                              : 'Giảm tiền mặt'}
                        </td>
                        <td className="py-2 pr-3">
                          {c.kind === 'club_activation'
                            ? `${c.clubName || 'CLB'} (${c.grantDurationDays || 30} ngày)`
                            : c.kind === 'percent'
                              ? `Giảm ${c.discountValue}%`
                              : `Giảm ${formatVnd(c.discountValue)}`}
                        </td>
                        <td className="py-2 pr-3 font-semibold tabular-nums">
                          {c.usedCount} / {c.maxUses}
                        </td>
                        <td className="py-2" style={{ color: 'var(--text3)' }}>
                          {formatShortTime(c.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ TAB 3: QUESTION FEEDBACK INBOX ═══ */}
      {subTab === 'feedback' && (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Flag className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Hòm thư báo lỗi câu hỏi từ học viên
              </h3>
              <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                Các câu bị nhiều học viên báo lỗi sẽ tự xếp lên đầu để bạn ưu tiên kiểm tra.
              </p>
            </div>
          </div>

          {(dashboard?.feedbackHotspots || []).filter((h) => h.openCount > 0).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {(dashboard?.feedbackHotspots || [])
                .filter((h) => h.openCount > 0)
                .slice(0, 6)
                .map((h) => (
                  <span
                    key={h.key}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {h.examTitle || h.examId} · Câu {h.questionNumber} ({h.openCount} lượt báo)
                  </span>
                ))}
            </div>
          )}

          {(dashboard?.feedback || []).length === 0 ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
              Tuyệt vời! Chưa có báo lỗi câu hỏi nào.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(dashboard?.feedback || []).map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold">
                        {fb.examTitle || fb.examId} · Câu {fb.questionNumber}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                      >
                        {REASON_LABELS_VI[fb.reason] || fb.reason}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                        style={{
                          backgroundColor:
                            fb.status === 'open' ? 'rgba(245,158,11,0.14)' : 'var(--green-soft)',
                          color: fb.status === 'open' ? '#B45309' : 'var(--green-text)',
                        }}
                      >
                        {fb.status === 'open' ? 'Chờ xử lý' : fb.status === 'resolved' ? 'Đã sửa' : 'Đã bỏ qua'}
                      </span>
                    </div>
                    {fb.note && <p className="text-xs leading-snug">{fb.note}</p>}
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      Gửi bởi @{fb.username} · {formatShortTime(fb.createdAt)}
                    </div>
                  </div>
                  {fb.status === 'open' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyAction === `fb:${fb.id}`}
                        onClick={() => void handleUpdateFeedbackStatus(fb.id, 'resolved')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: 'var(--green)' }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Đã sửa xong
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `fb:${fb.id}`}
                        onClick={() => void handleUpdateFeedbackStatus(fb.id, 'dismissed')}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Bỏ qua
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══ TAB 4: WAITLIST SIGNUPS & CSV EXPORT ═══ */}
      {subTab === 'waitlist' && (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Mail className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Danh sách chờ ưu đãi Founders ({dashboard?.waitlist.length || 0} email)
              </h3>
              <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                Xuất file CSV 1 chạm để gửi thông báo mở bán ưu đãi qua Resend hoặc Zalo.
              </p>
            </div>
            <button
              type="button"
              data-testid="admin-export-waitlist-btn"
              onClick={handleExportWaitlistCsv}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Download className="w-3.5 h-3.5" />
              Xuất file CSV
            </button>
          </div>

          {(dashboard?.waitlist || []).length === 0 ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--text3)' }}>
              Chưa có khách nào đăng ký danh sách chờ.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}>
                    <th className="py-2 pr-3 font-semibold">Email</th>
                    <th className="py-2 pr-3 font-semibold">Họ tên</th>
                    <th className="py-2 pr-3 font-semibold">Mục tiêu</th>
                    <th className="py-2 pr-3 font-semibold">Nguồn</th>
                    <th className="py-2 font-semibold">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {(dashboard?.waitlist || []).map((w) => (
                    <tr key={w.id}>
                      <td className="py-2 pr-3 font-semibold">{w.email}</td>
                      <td className="py-2 pr-3">{w.fullName || '—'}</td>
                      <td className="py-2 pr-3">{w.targetTrack}</td>
                      <td className="py-2 pr-3">{w.source}</td>
                      <td className="py-2" style={{ color: 'var(--text3)' }}>
                        {formatShortTime(w.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
