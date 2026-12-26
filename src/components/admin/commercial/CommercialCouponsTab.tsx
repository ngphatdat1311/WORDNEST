'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, Gift, Plus, Tag, Ticket } from 'lucide-react';
import type { CouponRecord } from '@/lib/commercial-db.server';
import { formatVnd } from '@/lib/format';
import {
  downloadTextFile,
  escapeCsvCell,
  formatShortTime,
} from './commercial-shared';

interface CommercialCouponsTabProps {
  coupons: CouponRecord[];
  busyAction: string | null;
  setBusyAction: (action: string | null) => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onReloadDashboard: () => Promise<void>;
}

export function CommercialCouponsTab({
  coupons,
  busyAction,
  setBusyAction,
  onNotify,
  onReloadDashboard,
}: CommercialCouponsTabProps) {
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
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể tạo mã giảm giá.', 'err');
        return;
      }
      setCouponCode('');
      onNotify(data.message || 'Đã tạo mã giảm giá mới!', 'ok');
      await onReloadDashboard();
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
      await onReloadDashboard();
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportClubBatchCsv = () => {
    if (generatedBatch.length === 0) return;
    const rows = [
      ['STT', 'Mã kích hoạt', 'Tên CLB', 'Thời hạn (ngày)'].map(escapeCsvCell).join(','),
      ...generatedBatch.map((c, idx) =>
        [String(idx + 1), c.code, c.clubName || '', String(c.grantDurationDays || 30)]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadTextFile(
      `wordnest-club-codes-${new Date().toISOString().slice(0, 10)}.csv`,
      `\uFEFF${rows.join('\n')}`
    );
  };

  return (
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
                  void navigator.clipboard?.writeText(
                    generatedBatch.map((c) => c.code).join('\n')
                  );
                  setCopiedBatch(true);
                  window.setTimeout(() => setCopiedBatch(false), 1800);
                }}
                className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                {copiedBatch ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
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
        <h3 className="text-sm font-bold">Danh sách mã hiện có ({coupons.length})</h3>
        {coupons.length === 0 ? (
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
                {coupons.slice(0, 50).map((c) => (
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
  );
}
