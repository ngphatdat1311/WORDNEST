'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { COPYRIGHT_YEAR } from '@/lib/app-config';
import {
  getPublicCheckoutSkuOptions,
  type BillingSkuId,
} from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { trackProductEvent } from '@/lib/observability.client';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';

export type CheckoutSkuOption = BillingSkuId;

interface BillingCheckoutModalProps {
  open: boolean;
  initialSku?: CheckoutSkuOption;
  initialTab?: 'vietqr' | 'club';
  onClose: () => void;
  onActivated?: () => void;
}

const SKU_OPTIONS = getPublicCheckoutSkuOptions();

const VIETQR_BANK_NAMES: Record<string, string> = {
  '970422': 'MB Bank (Quân Đội)',
  '970436': 'Vietcombank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970407': 'Techcombank',
  '970416': 'ACB',
  '970432': 'VPBank',
  '970423': 'TPBank',
  '970403': 'Sacombank',
  '970405': 'Agribank',
  '970448': 'OCB',
  '970437': 'HDBank',
  '970441': 'VIB',
  '970443': 'SHB',
  '970426': 'MSB',
};

function formatBankDisplayName(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'Ngân hàng thụ hưởng';
  return VIETQR_BANK_NAMES[clean] || clean;
}

interface CheckoutOrderView {
  orderCode: string;
  finalAmountVnd: number;
  discountVnd: number;
  amountVnd: number;
  planTier: string;
  skuTitle?: string;
  qrDataUrl?: string;
  checkoutUrl?: string | null;
  transferContent?: string;
  sandboxMode?: boolean;
  bankInfo?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
}

export function BillingCheckoutModal({
  open,
  initialSku = 'pro_quarter',
  initialTab = 'vietqr',
  onClose,
  onActivated,
}: BillingCheckoutModalProps) {
  const showToast = useWordNestStore((s) => s.showToast);

  const [tab, setTab] = useState<'vietqr' | 'club'>(initialTab);
  const [selectedSku, setSelectedSku] = useState<CheckoutSkuOption>(initialSku);
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const [activeOrder, setActiveOrder] = useState<CheckoutOrderView | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [paidSuccess, setPaidSuccess] = useState<{
    title: string;
    detail: string;
  } | null>(null);

  // Club code tab state
  const [clubCode, setClubCode] = useState('');
  const [redeemingClub, setRedeemingClub] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);

  // T3-06: Sync initialTab/initialSku and reset all transient checkout state whenever reopened
  const [prevModalSyncKey, setPrevModalSyncKey] = useState<string>(
    `${open}|${initialTab}|${initialSku}`
  );
  const currentModalSyncKey = `${open}|${initialTab}|${initialSku}`;
  if (currentModalSyncKey !== prevModalSyncKey) {
    setPrevModalSyncKey(currentModalSyncKey);
    if (open) {
      setTab(initialTab);
      setSelectedSku(initialSku);
      setActiveOrder(null);
      setError(null);
      setAuthRequired(false);
      setPaidSuccess(null);
      setLoading(false);
      setRedeemingClub(false);
      setCopiedField(null);
      setCouponCode('');
      setClubCode('');
    }
  }

  useDialogA11y(open, dialogRef);
  // T3-05: Capture-phase LIFO Escape closes ONLY BillingCheckoutModal without closing AccountProfileModal parent
  useModalEscape(open, onClose);

  // Track funnel event & proactively detect unauthenticated visitors on public pages (UX-101)
  useEffect(() => {
    if (!open) return;
    let active = true;
    trackProductEvent('checkout_opened', {
      initial_sku: initialSku,
      initial_tab: initialTab,
    });
    void fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as { authenticated?: boolean }) : null))
      .then((data) => {
        if (active && data && data.authenticated === false) {
          setAuthRequired(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, initialSku, initialTab]);

  // Poll order status every 3s while QR is open
  useEffect(() => {
    if (!open || !activeOrder || paidSuccess) return;
    let active = true;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/billing/orders/${encodeURIComponent(activeOrder.orderCode)}`,
          { cache: 'no-store' }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as { ok?: boolean; paid?: boolean };
        if (data.ok && data.paid && active) {
          trackProductEvent('checkout_paid', {
            method: 'vietqr',
            plan_tier: activeOrder.planTier,
            amount_vnd: activeOrder.finalAmountVnd,
          });
          setPaidSuccess({
            title: 'Thanh toán thành công — Gói học đã mở khóa!',
            detail: `Đơn #${activeOrder.orderCode} đã được xác nhận tự động. Toàn bộ quyền lợi của bạn đã sẵn sàng ngay bây giờ.`,
          });
          showToast('Đã kích hoạt gói học WordNest thành công!', 'success');
          onActivated?.();
        }
      } catch {
        // Ignore transient network hiccup; next tick retries
      }
    };

    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, activeOrder, paidSuccess, onActivated, showToast]);

  if (!open || typeof document === 'undefined') return null;

  const copyText = (field: string, text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthRequired(false);
    setLoading(true);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skuId: selectedSku,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        setError('Vui lòng đăng nhập tài khoản WordNest trước khi tạo mã VietQR để gói được gắn đúng tài khoản của bạn.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        instantActivated?: boolean;
        sandboxMode?: boolean;
        order?: {
          orderCode: string;
          finalAmountVnd: number;
          discountVnd: number;
          amountVnd: number;
          planTier: string;
        };
        qrDataUrl?: string;
        checkoutUrl?: string | null;
        transferContent?: string;
        bankInfo?: {
          bankName: string;
          accountNumber: string;
          accountName: string;
        };
        error?: string;
      };

      if (!res.ok || !data.ok || !data.order) {
        setError(data.error || 'Chưa thể tạo mã VietQR lúc này.');
        return;
      }

      if (data.instantActivated) {
        trackProductEvent('checkout_paid', {
          method: 'coupon_100',
          sku: selectedSku,
          plan_tier: data.order.planTier,
          amount_vnd: data.order.finalAmountVnd,
        });
        setPaidSuccess({
          title: 'Kích hoạt thành công với mã ưu đãi 100%!',
          detail: `Đơn #${data.order.orderCode} đã được mở khóa tức thì trên tài khoản của bạn.`,
        });
        showToast('Đã kích hoạt gói học thành công!', 'success');
        onActivated?.();
        return;
      }

      const matchedSku = SKU_OPTIONS.find((s) => s.id === selectedSku);
      setActiveOrder({
        ...data.order,
        skuTitle: matchedSku?.title,
        qrDataUrl: data.qrDataUrl,
        checkoutUrl: data.checkoutUrl ?? null,
        transferContent: data.transferContent,
        sandboxMode: data.sandboxMode,
        bankInfo: data.bankInfo,
      });
    } catch {
      setError('Không thể kết nối máy chủ thanh toán. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleSandboxConfirm = async () => {
    if (!activeOrder) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: activeOrder.orderCode }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Không thể giả lập xác nhận đơn.');
        return;
      }
      trackProductEvent('checkout_paid', {
        method: 'sandbox',
        plan_tier: activeOrder.planTier,
        amount_vnd: activeOrder.finalAmountVnd,
      });
      setPaidSuccess({
        title: 'Thanh toán thành công — Gói học đã mở khóa!',
        detail: `Đơn #${activeOrder.orderCode} (${formatVnd(activeOrder.finalAmountVnd)}) đã tự động kích hoạt gói & gửi biên lai.`,
      });
      showToast('Đã kích hoạt gói học WordNest thành công!', 'success');
      onActivated?.();
    } catch {
      setError('Lỗi kết nối khi giả lập xác nhận đơn.');
    } finally {
      setLoading(false);
    }
  };

  const handleRedeemClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthRequired(false);
    const clean = clubCode.trim().toUpperCase();
    if (!clean) {
      setError('Vui lòng nhập mã kích hoạt Lớp học / CLB.');
      return;
    }
    setRedeemingClub(true);
    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        setError('Vui lòng đăng nhập tài khoản WordNest trước khi nhập mã kích hoạt CLB.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        clubName?: string | null;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Mã kích hoạt không hợp lệ hoặc đã hết lượt.');
        return;
      }
      const expText = data.expiresAt
        ? new Date(data.expiresAt).toLocaleDateString('vi-VN')
        : '';
      trackProductEvent('checkout_paid', {
        method: 'club_code',
        plan_tier: 'club',
      });
      setPaidSuccess({
        title: 'Kích hoạt mã Lớp Học / CLB thành công!',
        detail: `Tài khoản của bạn đã mở khóa toàn bộ quyền lợi Gia Sư Pro${data.clubName ? ` · ${data.clubName}` : ''}${expText ? ` đến ngày ${expText}` : ''}.`,
      });
      showToast('Đã kích hoạt mã CLB thành công!', 'success');
      onActivated?.();
    } catch {
      setError('Không thể kết nối kiểm tra mã kích hoạt lúc này.');
    } finally {
      setRedeemingClub(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-checkout-title"
      data-testid="billing-checkout-modal"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border2)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-start sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 id="billing-checkout-title" className="text-base sm:text-lg font-bold leading-snug">
                  Nâng cấp WordNest
                </h2>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  VietQR 24/7
                </span>
              </div>
              <p className="text-xs leading-snug" style={{ color: 'var(--text3)' }}>
                Chuyển khoản QR mở gói sau ~5 giây · Hỗ trợ mã giảm giá &amp; mã CLB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại thanh toán"
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-80 shrink-0"
            style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Success Celebration State */}
          {paidSuccess ? (
            <div
              data-testid="billing-success-state"
              className="rounded-2xl border p-6 text-center space-y-4"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderColor: 'var(--green-border)',
              }}
            >
              <div
                className="w-14 h-14 rounded-full mx-auto flex items-center justify-center"
                style={{ backgroundColor: 'var(--card)', color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold" style={{ color: 'var(--green-text)' }}>
                  {paidSuccess.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {paidSuccess.detail}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Link
                  href="/"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Vào bàn học ngay →
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* 2-Tab Switcher: VietQR vs Club Activation Code */}
              <div
                className="grid grid-cols-2 p-1 rounded-2xl border gap-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  data-testid="billing-tab-vietqr"
                  onClick={() => {
                    setTab('vietqr');
                    setError(null);
                  }}
                  className="py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'vietqr' ? 'var(--accent)' : 'transparent',
                    color: tab === 'vietqr' ? '#fff' : 'var(--text2)',
                  }}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Thanh toán VietQR
                </button>
                <button
                  type="button"
                  data-testid="billing-tab-club"
                  onClick={() => {
                    setTab('club');
                    setError(null);
                  }}
                  className="py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'club' ? 'var(--accent)' : 'transparent',
                    color: tab === 'club' ? '#fff' : 'var(--text2)',
                  }}
                >
                  <Ticket className="w-3.5 h-3.5" />
                  Mã kích hoạt CLB
                </button>
              </div>

              {authRequired && !error && (
                <div
                  data-testid="billing-auth-precheck-banner"
                  className="rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2.5"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  <span className="leading-snug">
                    <strong>Bạn chưa đăng nhập:</strong> Đăng nhập tài khoản WordNest trước để hệ thống gắn gói đúng tài khoản sau khi chuyển khoản.
                  </span>
                  <Link
                    href="/"
                    onClick={onClose}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white shrink-0 hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Đăng nhập ngay →
                  </Link>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  data-testid="billing-error-banner"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium flex flex-col gap-2"
                  style={{
                    backgroundColor: 'rgba(220,38,38,0.08)',
                    borderColor: 'rgba(220,38,38,0.28)',
                    color: 'var(--red)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {authRequired && (
                    <Link
                      href="/"
                      onClick={onClose}
                      className="self-start px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Đi tới trang Đăng nhập →
                    </Link>
                  )}
                </div>
              )}

              {tab === 'vietqr' ? (
                activeOrder ? (
                  /* ═══ STEP 2: DYNAMIC VIETQR CODE + LIVE 3s POLLING ═══ */
                  <div className="space-y-4" data-testid="billing-qr-panel">
                    <div
                      className="rounded-2xl border p-4 sm:p-5 flex flex-col items-center text-center gap-3"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Đang chờ ngân hàng xác nhận · Tự mở gói sau ~5 giây
                      </div>

                      {activeOrder.skuTitle && (
                        <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                          {activeOrder.skuTitle} · Đơn #{activeOrder.orderCode}
                        </div>
                      )}

                      {activeOrder.qrDataUrl && (
                        <div className="p-3 rounded-2xl bg-white border shadow-xs" style={{ borderColor: 'var(--border)' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeOrder.qrDataUrl}
                            alt={`Mã VietQR đơn ${activeOrder.orderCode}`}
                            width={220}
                            height={220}
                            className="w-[220px] h-[220px] object-contain"
                          />
                        </div>
                      )}

                      {/* 1-Phone Mobile Action Buttons: Download QR Image + Open PayOS Checkout */}
                      {(activeOrder.qrDataUrl || activeOrder.checkoutUrl) && (
                        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                          {activeOrder.qrDataUrl && (
                            <a
                              href={activeOrder.qrDataUrl}
                              download={`WordNest-VietQR-${activeOrder.orderCode}.png`}
                              data-testid="billing-download-qr-btn"
                              className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-85 transition-opacity"
                              style={{
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border2)',
                                color: 'var(--text)',
                              }}
                            >
                              <Download className="w-4 h-4 shrink-0" />
                              <span>Lưu ảnh QR về máy</span>
                            </a>
                          )}
                          {activeOrder.checkoutUrl && (
                            <a
                              href={activeOrder.checkoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="billing-open-payos-btn"
                              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                              style={{ backgroundColor: 'var(--accent)' }}
                            >
                              <ExternalLink className="w-4 h-4 shrink-0" />
                              <span>Mở trang PayOS / App NH</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="w-full space-y-2 text-left text-xs">
                        {activeOrder.bankInfo && (
                          <div
                            data-testid="billing-bank-info-card"
                            className="rounded-xl border px-3.5 py-2.5 space-y-1.5"
                            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                              <Building2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Thông tin chuyển khoản (dùng nếu chuyển tay trên 1 điện thoại)</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Ngân hàng</span>
                              <span className="font-semibold text-right">
                                {formatBankDisplayName(activeOrder.bankInfo.bankName)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Số tài khoản</span>
                              <div className="flex items-center gap-1.5">
                                <code className="font-mono font-bold text-xs">
                                  {activeOrder.bankInfo.accountNumber}
                                </code>
                                <button
                                  type="button"
                                  data-testid="billing-copy-account-btn"
                                  onClick={() => copyText('account', activeOrder.bankInfo?.accountNumber || '')}
                                  className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                                  title="Sao chép số tài khoản"
                                  aria-label="Sao chép số tài khoản"
                                >
                                  {copiedField === 'account' ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                                  )}
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span style={{ color: 'var(--text3)' }}>Chủ tài khoản</span>
                              <span className="font-semibold text-right">
                                {activeOrder.bankInfo.accountName}
                              </span>
                            </div>
                          </div>
                        )}
                        <div
                          className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <span style={{ color: 'var(--text3)' }}>Số tiền cần chuyển</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm tabular-nums" style={{ color: 'var(--accent-text)' }}>
                              {formatVnd(activeOrder.finalAmountVnd)}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText('amount', String(activeOrder.finalAmountVnd))}
                              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                              title="Sao chép số tiền"
                            >
                              {copiedField === 'amount' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                              )}
                            </button>
                          </div>
                        </div>

                        <div
                          className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <span style={{ color: 'var(--text3)' }}>Nội dung chuyển khoản</span>
                          <div className="flex items-center gap-2">
                            <code className="font-mono font-bold text-xs">
                              {activeOrder.transferContent || `WORDNEST ${activeOrder.orderCode}`}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  'desc',
                                  activeOrder.transferContent || `WORDNEST ${activeOrder.orderCode}`
                                )
                              }
                              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                              title="Sao chép nội dung"
                            >
                              {copiedField === 'desc' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                              )}
                            </button>
                          </div>
                        </div>

                        {activeOrder.discountVnd > 0 && (
                          <div className="text-[11px] font-medium px-1" style={{ color: 'var(--green-text)' }}>
                            ✓ Đã áp dụng giảm giá {formatVnd(activeOrder.discountVnd)} (giá gốc{' '}
                            {formatVnd(activeOrder.amountVnd)}).
                          </div>
                        )}
                      </div>

                      {activeOrder.sandboxMode && (
                        <div
                          className="w-full rounded-xl border p-3 text-left space-y-2"
                          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
                        >
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                            Chế độ thử nghiệm nội bộ (chưa gắn khóa PayOS thật)
                          </div>
                          <button
                            type="button"
                            data-testid="billing-sandbox-confirm-btn"
                            disabled={loading}
                            onClick={() => void handleSandboxConfirm()}
                            className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                            style={{ backgroundColor: 'var(--green)' }}
                          >
                            {loading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            Giả lập ngân hàng báo đã chuyển khoản thành công
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveOrder(null)}
                      className="text-xs font-semibold hover:underline cursor-pointer"
                      style={{ color: 'var(--text3)' }}
                    >
                      ← Chọn gói khác hoặc đổi mã giảm giá
                    </button>
                  </div>
                ) : (
                  /* ═══ STEP 1: CHOOSE SKU + OPTIONAL COUPON ═══ */
                  <form onSubmit={handleCreateCheckout} className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold" style={{ color: 'var(--text2)' }}>
                        1. Chọn gói bạn muốn nâng cấp
                      </label>
                      <div className="space-y-2">
                        {SKU_OPTIONS.map((sku) => {
                          const active = selectedSku === sku.id;
                          return (
                            <button
                              key={sku.id}
                              type="button"
                              data-testid={`sku-option-${sku.id}`}
                              onClick={() => setSelectedSku(sku.id)}
                              className="w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer"
                              style={{
                                backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                                borderColor: active ? 'var(--accent)' : 'var(--border)',
                              }}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold">{sku.title}</span>
                                  {sku.badge && (
                                    <span
                                      className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                      style={{ backgroundColor: 'var(--accent)' }}
                                    >
                                      {sku.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text2)' }}>
                                  {sku.subText}
                                </p>
                              </div>
                              <div
                                className="text-sm sm:text-base font-bold tabular-nums shrink-0"
                                style={{ color: active ? 'var(--accent-text)' : 'var(--text)' }}
                              >
                                {sku.priceText}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="wn-checkout-coupon"
                        className="block text-xs font-semibold"
                        style={{ color: 'var(--text2)' }}
                      >
                        2. Mã giảm giá (nếu có)
                      </label>
                      <div className="relative">
                        <Tag
                          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ color: 'var(--text3)' }}
                        />
                        <input
                          id="wn-checkout-coupon"
                          data-testid="billing-coupon-input"
                          type="text"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="Ví dụ: FOUNDER300"
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl border text-sm font-mono uppercase outline-none"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border2)',
                            color: 'var(--text)',
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      data-testid="billing-create-qr-btn"
                      disabled={loading}
                      className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 shadow-sm"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Đang tạo mã VietQR...
                        </>
                      ) : (
                        <>
                          <QrCode className="w-4 h-4" />
                          Tạo mã VietQR thanh toán ngay
                        </>
                      )}
                    </button>

                    <p className="text-[11px] flex items-center justify-center gap-1.5" style={{ color: 'var(--text3)' }}>
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
                      Thanh toán an toàn qua cổng PayOS · Tự động gửi biên lai về email
                    </p>
                  </form>
                )
              ) : (
                /* ═══ TAB 2: CLUB / B2B ACTIVATION CODE ═══ */
                <form onSubmit={handleRedeemClub} className="space-y-4" data-testid="billing-club-form">
                  <div
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Gift className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                      Nhập mã kích hoạt từ Lớp Học / CLB Tiếng Anh
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                      Nhập mã do Ban Chủ Nhiệm CLB hoặc giáo viên cấp để kích hoạt ngay tài khoản <strong>Gia Sư Pro</strong> kèm chứng nhận tên CLB.
                    </p>
                    <input
                      type="text"
                      data-testid="billing-club-code-input"
                      value={clubCode}
                      onChange={(e) => setClubCode(e.target.value.toUpperCase())}
                      placeholder={`Ví dụ: CLB-BK-${COPYRIGHT_YEAR}-01`}
                      className="w-full h-11 px-4 rounded-xl border text-center font-mono text-sm font-bold tracking-widest uppercase outline-none"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    data-testid="billing-club-submit-btn"
                    disabled={redeemingClub}
                    className="w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 shadow-sm"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {redeemingClub ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Đang kiểm tra mã...
                      </>
                    ) : (
                      <>
                        <Ticket className="w-4 h-4" />
                        Kích hoạt tài khoản CLB ngay
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
