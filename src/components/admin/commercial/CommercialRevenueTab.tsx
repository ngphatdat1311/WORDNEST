'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Search, UserCheck, XCircle } from 'lucide-react';
import { Button, PaginationBar } from '@/components/ui';
import type { AdminCommercialDashboard } from '@/lib/admin-commercial.server';
import type { PlanTier } from '@/lib/auth-db.server';
import { formatVnd } from '@/lib/format';
import { AdminReasonConfirmDialog } from '../AdminReasonConfirmDialog';
import { broadcastAdminLiveSync } from '../admin-live-sync';
import { ConfirmDialog } from '../../ConfirmDialog';
import {
  formatShortTime,
  TIER_LABELS_VI,
  type AdminUserOption,
} from './commercial-shared';

interface CommercialRevenueTabProps {
  orders: AdminCommercialDashboard['orders'];
  users: AdminUserOption[];
  initialOrderFilter?: 'all' | 'paid' | 'pending';
  busyAction: string | null;
  setBusyAction: (action: string | null) => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onReloadDashboard: () => Promise<void>;
  onRefreshOverview?: () => void;
}

export function CommercialRevenueTab({
  orders,
  users,
  initialOrderFilter = 'all',
  busyAction,
  setBusyAction,
  onNotify,
  onReloadDashboard,
  onRefreshOverview,
}: CommercialRevenueTabProps) {
  const [orderFilter, setOrderFilter] = useState<'all' | 'paid' | 'pending'>(initialOrderFilter);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPage, setOrderPage] = useState(1);
  const ORDERS_PER_PAGE = 25;

  const learnerUsers = useMemo(() => users.filter((u) => u.role !== 'admin'), [users]);
  const [grantUserId, setGrantUserId] = useState<string>(() => learnerUsers[0]?.id || '');
  const [grantTier, setGrantTier] = useState<PlanTier>('pro');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantClubName, setGrantClubName] = useState('');
  const [pendingApproveOrder, setPendingApproveOrder] = useState<
    AdminCommercialDashboard['orders'][number] | null
  >(null);
  const [pendingCancelOrder, setPendingCancelOrder] = useState<
    AdminCommercialDashboard['orders'][number] | null
  >(null);

  const executeCancelOrder = async (reason: string) => {
    if (!pendingCancelOrder) return;
    const orderCode = pendingCancelOrder.orderCode;
    setBusyAction(`cancel:${orderCode}`);
    try {
      const res = await fetch('/api/admin/commercial/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode, reason }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể hủy đơn hàng.', 'err');
        return;
      }
      setPendingCancelOrder(null);
      onNotify(data.message || `Đã hủy đơn hàng #${orderCode}.`, 'ok');
      broadcastAdminLiveSync('all', 'commercial-cancel-order');
      await onReloadDashboard();
      onRefreshOverview?.();
    } catch {
      onNotify('Lỗi kết nối mạng khi hủy đơn hàng.', 'err');
    } finally {
      setBusyAction(null);
    }
  };
  const [pendingManualGrant, setPendingManualGrant] = useState<{
    user: AdminUserOption;
    planTier: PlanTier;
    durationDays: number;
    clubName: string;
  } | null>(null);
  const [confirmReason, setConfirmReason] = useState('');
  const [confirmReasonErr, setConfirmReasonErr] = useState<string | null>(null);
  const [confirmIdemKey, setConfirmIdemKey] = useState('');

  const openReasonDialog = (action: () => void) => {
    setConfirmReason('');
    setConfirmReasonErr(null);
    setConfirmIdemKey(
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `wn_idem_${crypto.randomUUID()}`
        : `wn_idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    );
    action();
  };

  const effectiveGrantUserId = grantUserId || learnerUsers[0]?.id || '';

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (q) {
        const planLabel = TIER_LABELS_VI[o.planTier] || o.planTier;
        const hay = `${o.orderCode} ${o.username} ${o.displayName} ${o.planTier} ${planLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, orderFilter, orderSearch]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
  const safeOrderPage = Math.min(orderPage, totalOrderPages);
  const paginatedOrders = useMemo(() => {
    const start = (safeOrderPage - 1) * ORDERS_PER_PAGE;
    return filteredOrders.slice(start, start + ORDERS_PER_PAGE);
  }, [filteredOrders, safeOrderPage]);

  const executeApproveOrder = async (
    orderCode: string,
    reason: string,
    idempotencyKey: string
  ) => {
    setBusyAction(`approve:${orderCode}`);
    try {
      const res = await fetch('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ orderCode, reason }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Chưa thể duyệt đơn này.', 'err');
        return;
      }
      onNotify(data.message || `Đã duyệt đơn #${orderCode}!`, 'ok');
      setPendingApproveOrder(null);
      setConfirmReason('');
      setConfirmReasonErr(null);
      broadcastAdminLiveSync('all', 'commercial-approve-order');
      await onReloadDashboard();
      onRefreshOverview?.();
    } catch {
      onNotify('Lỗi kết nối mạng khi duyệt đơn hàng.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestManualGrant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveGrantUserId) {
      onNotify('Chưa có tài khoản học viên nào để bật gói.', 'err');
      return;
    }
    const targetUser = learnerUsers.find((u) => u.id === effectiveGrantUserId);
    if (!targetUser) {
      onNotify('Không tìm thấy tài khoản học viên đã chọn.', 'err');
      return;
    }
    openReasonDialog(() =>
      setPendingManualGrant({
        user: targetUser,
        planTier: grantTier,
        durationDays: grantDays,
        clubName: grantClubName.trim(),
      })
    );
  };

  const executeManualGrant = async (
    payload: {
      user: AdminUserOption;
      planTier: PlanTier;
      durationDays: number;
      clubName: string;
    },
    reason: string,
    idempotencyKey: string
  ) => {
    setBusyAction('manual_grant');
    try {
      const res = await fetch('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          userId: payload.user.id,
          planTier: payload.planTier,
          durationDays: payload.durationDays,
          clubName: payload.planTier === 'club' ? payload.clubName : undefined,
          reason,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể bật gói tay.', 'err');
        return;
      }
      onNotify(data.message || 'Đã bật/gia hạn gói học thành công!', 'ok');
      setPendingManualGrant(null);
      setConfirmReason('');
      setConfirmReasonErr(null);
      broadcastAdminLiveSync('all', 'commercial-manual-grant');
      await onReloadDashboard();
      onRefreshOverview?.();
    } catch {
      onNotify('Lỗi kết nối mạng khi duyệt đơn hàng.', 'err');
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
      broadcastAdminLiveSync('all', 'commercial-reconcile-orders');
      await onReloadDashboard();
    } catch {
      onNotify('Lỗi kết nối mạng khi đối soát đơn treo.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
      {/* Orders Table */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-4 min-w-0"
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
                onClick={() => {
                  setOrderFilter(f);
                  setOrderPage(1);
                }}
                className="px-2.5 h-8 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: orderFilter === f ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: orderFilter === f ? 'var(--accent)' : 'var(--border)',
                  color: orderFilter === f ? 'var(--accent-text)' : 'var(--text3)',
                }}
              >
                {f === 'all' ? 'Tất cả' : f === 'paid' ? 'Đã trả' : 'Đang chờ'}
              </button>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busyAction === 'reconcile'}
              onClick={() => void handleReconcilePending()}
              leftIcon={<RefreshCw className="w-3 h-3" />}
              style={{
                backgroundColor: 'var(--bg)',
                color: 'var(--accent-text)',
              }}
            >
              Đối soát đơn treo
            </Button>
          </div>
        </div>

        {/* Orders Search Bar */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            type="search"
            data-testid="admin-orders-search"
            value={orderSearch}
            onChange={(e) => {
              setOrderSearch(e.target.value);
              setOrderPage(1);
            }}
            placeholder="Tìm theo mã đơn, @username, tên học viên hoặc gói..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
            Chưa có đơn hàng nào ở bộ lọc này.
          </div>
        ) : (
          <>
            {/* Mobile Card Fallback (< md) */}
            <div className="md:hidden space-y-2.5">
              {paginatedOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-xl border p-3.5 space-y-2 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold">#{ord.orderCode}</span>
                    <span
                      className="inline-block px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                      style={{
                        backgroundColor:
                          ord.status === 'paid' ? 'var(--green-soft)' : 'var(--accent-soft)',
                        color:
                          ord.status === 'paid' ? 'var(--green-text)' : 'var(--accent-text)',
                      }}
                    >
                      {ord.status === 'paid'
                        ? 'Đã thanh toán'
                        : ord.status === 'pending'
                          ? 'Chờ CK'
                          : ord.status}
                    </span>
                  </div>
                  <div>
                    <div className="font-semibold">{ord.displayName}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      @{ord.username} · {formatShortTime(ord.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                        {TIER_LABELS_VI[ord.planTier] || ord.planTier} ({ord.durationDays} ngày)
                      </div>
                      <div className="font-bold tabular-nums wn-metric">
                        {formatVnd(ord.finalAmountVnd)}
                      </div>
                    </div>
                    {ord.status === 'pending' ? (
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <Button
                          type="button"
                          variant="success"
                          size="sm"
                          loading={busyAction === `approve:${ord.orderCode}`}
                          onClick={() => openReasonDialog(() => setPendingApproveOrder(ord))}
                        >
                          Duyệt mở gói
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          data-testid="admin-cancel-order-btn"
                          loading={busyAction === `cancel:${ord.orderCode}`}
                          onClick={() => setPendingCancelOrder(ord)}
                          leftIcon={<XCircle className="w-3 h-3" />}
                        >
                          Hủy đơn
                        </Button>
                      </div>
                    ) : (
                      <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        {formatShortTime(ord.paidAt)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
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
                  {paginatedOrders.map((ord) => (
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
                      <td className="py-2.5 pr-3 font-bold tabular-nums wn-metric">
                        {formatVnd(ord.finalAmountVnd)}
                      </td>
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
                          {ord.status === 'paid'
                            ? 'Đã thanh toán'
                            : ord.status === 'pending'
                              ? 'Chờ CK'
                              : ord.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {ord.status === 'pending' ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              loading={busyAction === `approve:${ord.orderCode}`}
                              onClick={() => openReasonDialog(() => setPendingApproveOrder(ord))}
                            >
                              Duyệt mở gói
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              data-testid="admin-cancel-order-btn"
                              loading={busyAction === `cancel:${ord.orderCode}`}
                              onClick={() => setPendingCancelOrder(ord)}
                              leftIcon={<XCircle className="w-3 h-3" />}
                            >
                              Hủy đơn
                            </Button>
                          </div>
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

            <PaginationBar
              page={safeOrderPage}
              totalPages={totalOrderPages}
              totalItems={filteredOrders.length}
              pageSize={ORDERS_PER_PAGE}
              itemLabel="đơn"
              onPageChange={setOrderPage}
              testId="admin-orders-pagination"
            />
          </>
        )}
      </div>

      {/* 1-Click Manual Grant / Extend Plan */}
      <form
        onSubmit={handleRequestManualGrant}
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

        <Button
          type="submit"
          variant="primary"
          size="md"
          fullWidth
          loading={busyAction === 'manual_grant'}
          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
        >
          Cập nhật gói ngay
        </Button>
      </form>

      {/* T3-08: Confirm Manual Payment Order Approval (with required reason + idempotency) */}
      <ConfirmDialog
        open={Boolean(pendingApproveOrder)}
        variant="warning"
        title="Xác nhận duyệt mở gói đơn thanh toán?"
        description="Hành động này sẽ đánh dấu đơn hàng đã thanh toán và kích hoạt quyền lợi gói học ngay lập tức cho học viên."
        details={
          pendingApproveOrder ? (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span>Mã đơn hàng:</span>
                  <strong className="font-mono">#{pendingApproveOrder.orderCode}</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Tài khoản học viên:</span>
                  <strong>
                    {pendingApproveOrder.displayName} (@{pendingApproveOrder.username})
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Gói SKU kích hoạt:</span>
                  <strong>
                    {TIER_LABELS_VI[pendingApproveOrder.planTier] || pendingApproveOrder.planTier} (
                    {pendingApproveOrder.durationDays} ngày)
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Số tiền xác nhận:</span>
                  <strong className="tabular-nums" style={{ color: 'var(--green-text)' }}>
                    {formatVnd(pendingApproveOrder.finalAmountVnd)}
                  </strong>
                </div>
              </div>
              <div className="space-y-1 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                  Lý do duyệt tay (bắt buộc lưu nhật ký kiểm toán)
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={confirmReason}
                  onChange={(e) => {
                    setConfirmReason(e.target.value);
                    if (confirmReasonErr) setConfirmReasonErr(null);
                  }}
                  placeholder="Ví dụ: Đã đối chiếu sao kê VietQR, khách ghi thiếu nội dung chuyển khoản..."
                  className="w-full px-3 py-1.5 rounded-xl border text-xs outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: confirmReasonErr ? 'var(--red)' : 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                {confirmReasonErr && (
                  <div className="text-[11px] font-medium" style={{ color: 'var(--red)' }}>
                    {confirmReasonErr}
                  </div>
                )}
              </div>
            </div>
          ) : null
        }
        confirmLabel="Xác nhận duyệt mở gói"
        cancelLabel="Hủy"
        loading={Boolean(
          pendingApproveOrder && busyAction === `approve:${pendingApproveOrder.orderCode}`
        )}
        testId="admin-approve-order-confirm-dialog"
        onCancel={() => {
          setPendingApproveOrder(null);
          setConfirmReason('');
          setConfirmReasonErr(null);
        }}
        onConfirm={() => {
          if (!pendingApproveOrder) return;
          const clean = confirmReason.trim();
          if (clean.length < 5) {
            setConfirmReasonErr('Vui lòng nhập lý do rõ ràng (tối thiểu 5 ký tự).');
            return;
          }
          const idem = confirmIdemKey || `wn_idem_ord_${pendingApproveOrder.orderCode}_${Date.now()}`;
          void executeApproveOrder(pendingApproveOrder.orderCode, clean, idem);
        }}
      />

      {/* T3-08: Confirm Manual Plan Grant / Downgrade to Free (with required reason + idempotency) */}
      <ConfirmDialog
        open={Boolean(pendingManualGrant)}
        variant={pendingManualGrant?.planTier === 'free' ? 'danger' : 'warning'}
        title={
          pendingManualGrant?.planTier === 'free'
            ? 'Xác nhận hạ gói về Trải Nghiệm?'
            : 'Xác nhận đổi gói thủ công cho học viên?'
        }
        description={
          pendingManualGrant?.planTier === 'free'
            ? 'Tài khoản này sẽ bị thu hồi quyền lợi gói trả phí ngay lập tức và chuyển về gói Trải Nghiệm miễn phí.'
            : 'Vui lòng kiểm tra kỹ tài khoản và gói mục tiêu trước khi áp dụng thay đổi.'
        }
        details={
          pendingManualGrant ? (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span>Tài khoản học viên:</span>
                  <strong>
                    {pendingManualGrant.user.displayName} (@{pendingManualGrant.user.username})
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Gói hiện tại → Gói mới:</span>
                  <strong>
                    {TIER_LABELS_VI[pendingManualGrant.user.planTier || 'free']} →{' '}
                    {TIER_LABELS_VI[pendingManualGrant.planTier] || pendingManualGrant.planTier}
                  </strong>
                </div>
                {pendingManualGrant.planTier !== 'free' && (
                  <div className="flex items-center justify-between gap-2">
                    <span>Thời hạn áp dụng:</span>
                    <strong>{pendingManualGrant.durationDays} ngày</strong>
                  </div>
                )}
                {pendingManualGrant.planTier === 'club' && pendingManualGrant.clubName && (
                  <div className="flex items-center justify-between gap-2">
                    <span>Tên Lớp / CLB:</span>
                    <strong>{pendingManualGrant.clubName}</strong>
                  </div>
                )}
              </div>
              <div className="space-y-1 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                  Lý do đổi/gia hạn gói (bắt buộc lưu nhật ký kiểm toán)
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={confirmReason}
                  onChange={(e) => {
                    setConfirmReason(e.target.value);
                    if (confirmReasonErr) setConfirmReasonErr(null);
                  }}
                  placeholder="Ví dụ: Gia hạn hỗ trợ học viên / cấp quyền lớp CLB..."
                  className="w-full px-3 py-1.5 rounded-xl border text-xs outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: confirmReasonErr ? 'var(--red)' : 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                {confirmReasonErr && (
                  <div className="text-[11px] font-medium" style={{ color: 'var(--red)' }}>
                    {confirmReasonErr}
                  </div>
                )}
              </div>
            </div>
          ) : null
        }
        confirmLabel={
          pendingManualGrant?.planTier === 'free'
            ? 'Xác nhận hạ về Trải Nghiệm'
            : 'Xác nhận cập nhật gói'
        }
        cancelLabel="Hủy"
        loading={busyAction === 'manual_grant'}
        testId="admin-manual-grant-confirm-dialog"
        onCancel={() => {
          setPendingManualGrant(null);
          setConfirmReason('');
          setConfirmReasonErr(null);
        }}
        onConfirm={() => {
          if (!pendingManualGrant) return;
          const clean = confirmReason.trim();
          if (clean.length < 5) {
            setConfirmReasonErr('Vui lòng nhập lý do rõ ràng (tối thiểu 5 ký tự).');
            return;
          }
          const idem = confirmIdemKey || `wn_idem_grant_${pendingManualGrant.user.id}_${Date.now()}`;
          void executeManualGrant(pendingManualGrant, clean, idem);
        }}
      />
      <AdminReasonConfirmDialog
        open={Boolean(pendingCancelOrder)}
        title={
          pendingCancelOrder
            ? `Hủy đơn hàng chờ thanh toán #${pendingCancelOrder.orderCode}?`
            : 'Hủy đơn hàng?'
        }
        description={
          pendingCancelOrder
            ? `Đơn hàng của @${pendingCancelOrder.username} (${formatVnd(pendingCancelOrder.finalAmountVnd)}) sẽ chuyển sang trạng thái đã hủy và giải phóng mã giảm giá nếu có.`
            : ''
        }
        confirmLabel="Xác nhận hủy đơn"
        reasonPlaceholder="Ví dụ: Khách tạo nhầm đơn / chọn sai gói cần đặt lại..."
        loading={Boolean(pendingCancelOrder && busyAction === `cancel:${pendingCancelOrder.orderCode}`)}
        testId="admin-cancel-order-confirm-dialog"
        onCancel={() => setPendingCancelOrder(null)}
        onConfirm={(reason) => void executeCancelOrder(reason)}
      />
    </div>
  );
}
