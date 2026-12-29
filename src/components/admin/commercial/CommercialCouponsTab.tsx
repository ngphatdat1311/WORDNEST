'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, Gift, Plus, Search, Tag, Ticket } from 'lucide-react';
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

  // Affiliate Partner Portal form (UX-602 — 20-30% commission built directly on coupons)
  const [affPartnerSlug, setAffPartnerSlug] = useState('');
  const [affDiscountPct, setAffDiscountPct] = useState<number>(10);
  const [affCommissionPct, setAffCommissionPct] = useState<number>(25);
  const [affMaxUses, setAffMaxUses] = useState<number>(200);
  const [couponSearch, setCouponSearch] = useState('');
  const [couponPage, setCouponPage] = useState(1);
  const COUPONS_PER_PAGE = 25;

  const affiliateCoupons = coupons.filter((c) => c.code.startsWith('AFF-'));
  const filteredCoupons = useMemo(() => {
    const q = couponSearch.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter((c) => {
      const kindLabel =
        c.kind === 'club_activation' ? 'mã clb' : c.kind === 'percent' ? 'giảm %' : 'giảm tiền mặt';
      const hay = `${c.code} ${c.clubName || ''} ${c.kind} ${kindLabel}`.toLowerCase();
      return hay.includes(q);
    });
  }, [coupons, couponSearch]);
  const totalCouponPages = Math.max(1, Math.ceil(filteredCoupons.length / COUPONS_PER_PAGE));
  const safeCouponPage = Math.min(couponPage, totalCouponPages);
  const paginatedCoupons = useMemo(() => {
    const start = (safeCouponPage - 1) * COUPONS_PER_PAGE;
    return filteredCoupons.slice(start, start + COUPONS_PER_PAGE);
  }, [filteredCoupons, safeCouponPage]);

  const handleCreateAffiliateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = affPartnerSlug
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);
    if (!cleanSlug) {
      onNotify('Vui lòng nhập mã định danh đối tác/GV/CLB (VD: THAYHUNG, BEC2027).', 'err');
      return;
    }
    const code = `AFF-${cleanSlug}-${affCommissionPct}`;
    setBusyAction('create_affiliate');
    try {
      const res = await fetch('/api/admin/commercial/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'discount',
          code,
          kind: 'percent',
          discountValue: affDiscountPct,
          maxUses: affMaxUses,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'Không thể tạo mã đối tác Affiliate.', 'err');
        return;
      }
      setAffPartnerSlug('');
      onNotify(
        `Đã cấp mã Affiliate ${code} (HV giảm ${affDiscountPct}% · Đối tác nhận ${affCommissionPct}% hoa hồng)!`,
        'ok'
      );
      await onReloadDashboard();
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

      {/* Affiliate Partner Portal (20–30% commission on existing coupons infra · UX-602) */}
      <div
        data-testid="admin-affiliate-portal-box"
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold">
              <Tag className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Cổng Đối tác Affiliate (Giảng viên · BCN CLB · KOC · Hoa hồng 20–30%)
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
              Cấp mã <code>AFF-&lt;ĐỐITÁC&gt;-&lt;20|25|30&gt;</code> trực tiếp trên hệ thống coupon — tự theo dõi số lượt dùng &amp; tính hoa hồng ước tính (trên đơn TB 149.000đ).
            </p>
          </div>
          <span
            className="text-[11px] font-bold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            {affiliateCoupons.length} mã đối tác đang chạy
          </span>
        </div>

        <form onSubmit={handleCreateAffiliateCoupon} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            data-testid="affiliate-partner-slug"
            value={affPartnerSlug}
            onChange={(e) => setAffPartnerSlug(e.target.value.toUpperCase())}
            placeholder="Tên đối tác (VD: THAYHUNG)"
            className="h-10 px-3 rounded-xl border text-xs font-mono uppercase outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
          />
          <select
            value={affCommissionPct}
            onChange={(e) => setAffCommissionPct(Number(e.target.value))}
            className="h-10 px-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
          >
            <option value={20}>Hoa hồng đối tác: 20%</option>
            <option value={25}>Hoa hồng đối tác: 25%</option>
            <option value={30}>Hoa hồng đối tác: 30%</option>
          </select>
          <select
            value={affDiscountPct}
            onChange={(e) => setAffDiscountPct(Number(e.target.value))}
            className="h-10 px-3 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
          >
            <option value={10}>Giảm cho học viên: 10%</option>
            <option value={15}>Giảm cho học viên: 15%</option>
            <option value={20}>Giảm cho học viên: 20%</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={10}
              max={5000}
              value={affMaxUses}
              onChange={(e) => setAffMaxUses(Number(e.target.value) || 200)}
              className="w-20 h-10 px-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
              title="Giới hạn lượt dùng"
            />
            <button
              type="submit"
              data-testid="btn-create-affiliate-code"
              disabled={busyAction === 'create_affiliate'}
              className="flex-1 h-10 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-55"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Cấp mã AFF
            </button>
          </div>
        </form>

        {affiliateCoupons.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {affiliateCoupons.map((c) => {
              const pctMatch = c.code.match(/-(\d{2})$/);
              const commPct = pctMatch ? Number(pctMatch[1]) : 25;
              const estRevenue = c.usedCount * 149_000;
              const estCommission = Math.round((estRevenue * commPct) / 100);
              return (
                <div
                  key={c.code}
                  className="rounded-xl border p-3 text-xs space-y-1"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold">{c.code}</span>
                    <span
                      className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--green-soft)',
                        color: 'var(--green-text)',
                      }}
                    >
                      HH {commPct}%
                    </span>
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                    Lượt dùng: <strong>{c.usedCount}/{c.maxUses}</strong> · Ước tính HH:{' '}
                    <strong>{formatVnd(estCommission)}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h3 className="text-sm font-bold">
            Danh sách mã hiện có ({filteredCoupons.length}
            {couponSearch.trim() ? ` / ${coupons.length}` : ''})
          </h3>
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="search"
              data-testid="admin-coupons-search"
              value={couponSearch}
              onChange={(e) => {
                setCouponSearch(e.target.value);
                setCouponPage(1);
              }}
              placeholder="Tìm mã coupon, tên CLB..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>
        {filteredCoupons.length === 0 ? (
          <p className="text-xs py-4 text-center" style={{ color: 'var(--text3)' }}>
            {coupons.length === 0
              ? 'Chưa có mã giảm giá hay mã CLB nào.'
              : 'Không tìm thấy mã nào khớp từ khóa tìm kiếm.'}
          </p>
        ) : (
          <>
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
                  {paginatedCoupons.map((c) => (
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
                      <td className="py-2 pr-3 font-semibold tabular-nums wn-metric">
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
            {filteredCoupons.length > COUPONS_PER_PAGE && (
              <div
                data-testid="admin-coupons-pagination"
                className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <span style={{ color: 'var(--text3)' }} className="tabular-nums">
                  Hiển thị {(safeCouponPage - 1) * COUPONS_PER_PAGE + 1}–
                  {Math.min(safeCouponPage * COUPONS_PER_PAGE, filteredCoupons.length)} / {filteredCoupons.length} mã
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeCouponPage <= 1}
                    onClick={() => setCouponPage((p) => Math.max(1, p - 1))}
                    className="h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Trước
                  </button>
                  <span className="px-2 font-semibold tabular-nums" style={{ color: 'var(--text2)' }}>
                    Trang {safeCouponPage} / {totalCouponPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeCouponPage >= totalCouponPages}
                    onClick={() => setCouponPage((p) => Math.min(totalCouponPages, p + 1))}
                    className="h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    Sau
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
