'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Check, MessageSquareText, QrCode, Send, Ticket, Users, X } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';
import {
  BillingCheckoutModal,
  type CheckoutSkuOption,
} from '@/components/BillingCheckoutModal';
import { SUPPORT_EMAIL } from '@/lib/app-config';
import {
  B2B_GROUP_PRICING_TIERS,
  getPricingComparisonRows,
  getPricingPlanCards,
  PRO_QUARTER_SAVINGS_PCT,
} from '@/lib/billing-catalog';
import { broadcastEntitlementRefetch } from '@/lib/entitlement-sync';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';

export function PricingInteractive() {
  const [proCycle, setProCycle] = useState<'monthly' | 'quarterly'>('quarterly');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutSku, setCheckoutSku] = useState<CheckoutSkuOption>('pro_quarter');
  const [checkoutTab, setCheckoutTab] = useState<'vietqr' | 'club'>('vietqr');
  const [returnBanner, setReturnBanner] = useState<{
    tone: 'ok' | 'warn' | 'info';
    text: string;
  } | null>(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteOrg, setQuoteOrg] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quoteZalo, setQuoteZalo] = useState('');
  const [quoteTierId, setQuoteTierId] = useState<string>('semester_campus');
  const [quoteNeedVat, setQuoteNeedVat] = useState(true);
  const [quoteSending, setQuoteSending] = useState(false);
  const [quoteStatus, setQuoteStatus] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const quoteDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(quoteModalOpen, quoteDialogRef);
  useModalEscape(quoteModalOpen, () => setQuoteModalOpen(false));

  const handleSubmitB2bQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteEmail.trim()) return;
    setQuoteSending(true);
    setQuoteStatus(null);
    try {
      const selectedTier = B2B_GROUP_PRICING_TIERS.find((t) => t.id === quoteTierId);
      const zaloPart = quoteZalo.trim() ? ` · Zalo/SĐT: ${quoteZalo.trim()}` : '';
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: quoteEmail.trim(),
          fullName: quoteOrg.trim() || undefined,
          targetTrack: selectedTier?.id || 'club',
          source: 'b2b_quote',
          note: `[Báo giá ${selectedTier?.name || quoteTierId}] Đơn vị: ${quoteOrg.trim() || 'Chưa nêu'}${zaloPart} · ${quoteNeedVat ? 'Cần biên nhận thanh toán điện tử / chứng từ quyết toán Đoàn–Hội' : 'Không cần chứng từ quyết toán'}`,
        }),
      });
      if (res.ok) {
        setQuoteStatus({
          text: 'Đã gửi yêu cầu báo giá! WordNest sẽ liên hệ kèm bảng giá & tài khoản dùng thử Cổng Giáo viên trong 2 giờ làm việc.',
          tone: 'ok',
        });
        setQuoteOrg('');
        setQuoteEmail('');
        setQuoteZalo('');
      } else {
        setQuoteStatus({
          text: `Không gửi được ngay lúc này — bạn vui lòng nhắn trực tiếp về ${SUPPORT_EMAIL} nhé!`,
          tone: 'err',
        });
      }
    } catch {
      setQuoteStatus({
        text: `Mất kết nối máy chủ khi gửi yêu cầu — bạn vui lòng thử lại hoặc nhắn về ${SUPPORT_EMAIL} nhé!`,
        tone: 'err',
      });
    } finally {
      setQuoteSending(false);
    }
  };

  const openCheckout = (sku: CheckoutSkuOption, tab: 'vietqr' | 'club' = 'vietqr') => {
    setCheckoutSku(sku);
    setCheckoutTab(tab);
    setCheckoutOpen(true);
  };

  // BILL-007: Verify PayOS return/cancel URL params server-side (never trust query params alone)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const paidCode = (sp.get('paid') || '').trim();
    const cancelledCode = (sp.get('cancelled') || '').trim();
    if (!paidCode && !cancelledCode) return;

    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    try {
      window.history.replaceState(null, '', cleanUrl);
    } catch {
      // ignore
    }

    let cancelled = false;
    if (cancelledCode) {
      queueMicrotask(() => {
        if (!cancelled) {
          setReturnBanner({
            tone: 'warn',
            text: `Bạn đã hủy giao dịch #${cancelledCode}. Tài khoản chưa bị trừ tiền — bạn có thể chọn lại gói bất kỳ lúc nào.`,
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      if (!cancelled) {
        setReturnBanner({
          tone: 'info',
          text: `Đang xác minh trạng thái thanh toán đơn #${paidCode} từ máy chủ...`,
        });
      }
    });
    void fetch(`/api/billing/orders/${encodeURIComponent(paidCode)}`, { cache: 'no-store' })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((d: { order?: { status?: string } } | null) => {
        if (cancelled) return;
        const st = String(d?.order?.status || '').toLowerCase();
        if (st === 'paid') {
          broadcastEntitlementRefetch('paid');
          setReturnBanner({
            tone: 'ok',
            text: `Thanh toán đơn #${paidCode} đã được xác nhận! Gói học của bạn đã được kích hoạt — bấm "Vào bàn học" để bắt đầu ngay.`,
          });
        } else if (st === 'cancelled' || st === 'expired') {
          setReturnBanner({
            tone: 'warn',
            text: `Đơn hàng #${paidCode} đã hủy hoặc hết hạn thanh toán. Bạn có thể tạo mã VietQR mới bên dưới.`,
          });
        } else {
          setReturnBanner({
            tone: 'info',
            text: `Đơn hàng #${paidCode} đang chờ ngân hàng xác nhận (thường mất 5–30 giây). Nếu đã chuyển khoản, hệ thống sẽ tự động kích hoạt gói cho bạn.`,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReturnBanner({
            tone: 'info',
            text: `Chưa kiểm tra được trạng thái đơn #${paidCode} lúc này. Vui lòng mở Hồ sơ tài khoản để kiểm tra lại.`,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const plans = getPricingPlanCards(proCycle, SHOW_IELTS_TRACK);
  const comparisonRows = getPricingComparisonRows(SHOW_IELTS_TRACK);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-12" data-testid="pricing-grid">
        {returnBanner && (
          <div
            role="status"
            data-testid="pricing-return-banner"
            className="rounded-2xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3"
            style={{
              backgroundColor:
                returnBanner.tone === 'ok'
                  ? 'var(--green-soft)'
                  : returnBanner.tone === 'warn'
                    ? 'var(--gold-soft)'
                    : 'var(--bg2)',
              borderColor:
                returnBanner.tone === 'ok'
                  ? 'var(--green)'
                  : returnBanner.tone === 'warn'
                    ? 'var(--gold)'
                    : 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <span>{returnBanner.text}</span>
            <button
              type="button"
              onClick={() => setReturnBanner(null)}
              className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Đóng thông báo thanh toán"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {/* Animated Billing Toggle for Gia Sư Pro */}
        <div className="flex items-center justify-center">
          <div
            className="inline-flex items-center p-1 rounded-2xl border gap-1 shadow-xs"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            role="group"
            aria-label="Chọn chu kỳ gói Gia Sư Pro"
          >
            {(
              [
                { id: 'monthly' as const, label: 'Gia Sư Pro · 1 tháng' },
                {
                  id: 'quarterly' as const,
                  label: `Gia Sư Pro · 3 tháng (Tiết kiệm ${PRO_QUARTER_SAVINGS_PCT}%)`,
                },
              ]
            ).map((opt) => {
              const active = proCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setProCycle(opt.id)}
                  className="relative px-3.5 sm:px-4 min-h-[40px] py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                  style={{ color: active ? '#FFFFFF' : 'var(--text2)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="proCyclePill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {plans.map((plan) => (
            <motion.div
              key={plan.id}
              initial={false}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className="rounded-3xl overflow-hidden flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--card)',
                border: plan.featured ? '2px solid var(--accent)' : '1px solid var(--border)',
                boxShadow: plan.featured ? 'var(--shadow-lg)' : 'var(--shadow-sm)',
              }}
            >
              {/* Top contrast bar for Featured Plan */}
              {plan.featured && (
                <div
                  className="px-6 py-2 text-[11px] font-semibold tracking-wide flex items-center justify-between"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <span>ĐỀ XUẤT CHO TỰ HỌC</span>
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    {!plan.featured && (
                      <span
                        className="inline-block text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            plan.id === 'self_study' ? 'var(--wood-soft)' : 'var(--bg2)',
                          color: plan.id === 'self_study' ? 'var(--wood)' : 'var(--text2)',
                        }}
                      >
                        {plan.badge}
                      </span>
                    )}
                    <h2 className="font-serif-display text-xl font-bold leading-tight">
                      {plan.name}
                    </h2>
                  </div>

                  <div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${plan.id}-${plan.price}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="font-serif-display text-3xl font-bold tabular-nums"
                        style={{ color: plan.featured ? 'var(--accent-text)' : 'var(--text)' }}
                      >
                        {plan.price}
                      </motion.div>
                    </AnimatePresence>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                      {plan.unit}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {plan.desc}
                  </p>

                  <ul
                    className="pt-4 border-t space-y-2.5 text-xs leading-relaxed"
                    style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: 'var(--accent)' }}
                        />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {plan.id === 'b2b' ? (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="soft"
                      size="lg"
                      fullWidth
                      data-testid="pricing-b2b-quote-btn"
                      onClick={() => {
                        setQuoteStatus(null);
                        setQuoteModalOpen(true);
                      }}
                      leftIcon={<MessageSquareText className="w-3.5 h-3.5 shrink-0" />}
                      className="min-h-[44px] text-xs"
                      style={{ borderColor: 'var(--accent)' }}
                    >
                      <span>Đăng ký báo giá lớp (30s)</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      fullWidth
                      data-testid="pricing-cta-b2b"
                      onClick={() => openCheckout(plan.checkoutSku ?? 'pro_quarter', 'club')}
                      leftIcon={<Ticket className="w-3.5 h-3.5 shrink-0" />}
                      className="min-h-[40px] text-xs font-medium"
                      style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                    >
                      <span>Đã có mã CLB? Nhập ngay</span>
                    </Button>
                  </div>
                ) : plan.checkoutSku ? (
                  <Button
                    type="button"
                    variant={plan.featured ? 'primary' : 'secondary'}
                    size="lg"
                    fullWidth
                    data-testid={`pricing-cta-${plan.id}`}
                    onClick={() => openCheckout(plan.checkoutSku!, plan.checkoutTab ?? 'vietqr')}
                    leftIcon={<QrCode className="w-3.5 h-3.5 shrink-0" />}
                    className="group min-h-[44px] text-xs"
                    style={plan.featured ? undefined : { backgroundColor: 'var(--bg)' }}
                  >
                    <span>{plan.cta}</span>
                  </Button>
                ) : (
                  <ButtonLink
                    href={plan.href}
                    variant={plan.featured ? 'primary' : 'secondary'}
                    size="lg"
                    fullWidth
                    data-testid={`pricing-cta-${plan.id}`}
                    rightIcon={
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    }
                    className="group min-h-[44px] text-xs"
                    style={plan.featured ? undefined : { backgroundColor: 'var(--bg)' }}
                  >
                    <span>{plan.cta}</span>
                  </ButtonLink>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Flexible Group, Small-Class, Campus Semester & Club Pricing Strip (UX-602) */}
        <section
          data-testid="pricing-b2b-tiers-strip"
          className="rounded-3xl border p-5 sm:p-6 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
                <Users className="w-3.5 h-3.5" />
                Gói Nhóm Bạn · Lớp Kèm Nhỏ · Học Kỳ Đại Học · CLB
              </div>
              <h3 className="font-serif-display text-lg sm:text-xl font-bold">
                Đi theo nhóm từ 3 người trở lên đều có ưu đãi riêng
              </h3>
            </div>
            <Link
              href="/giao-vien"
              className="text-xs font-bold underline"
              style={{ color: 'var(--accent-text)' }}
            >
              Mở Cổng Giáo viên &amp; CLB →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {B2B_GROUP_PRICING_TIERS.map((tier) => (
              <div
                key={tier.id}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                    {tier.sizeLabel}
                  </div>
                  <div className="font-bold text-sm">{tier.name}</div>
                  <div className="font-serif-display text-xl font-bold tabular-nums">
                    {tier.priceText}{' '}
                    <span className="text-[11px] font-sans font-normal" style={{ color: 'var(--text3)' }}>
                      {tier.unitLabel}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {tier.highlight}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  fullWidth
                  onClick={() => {
                    setQuoteTierId(tier.id);
                    setQuoteStatus(null);
                    setQuoteModalOpen(true);
                  }}
                  className="text-xs"
                >
                  Nhận báo giá gói này
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* B2B / Group Quote Request Modal (portaled directly into document.body for 0px gap) */}
        {quoteModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 m-0 z-[60] flex items-center justify-center p-4 backdrop-blur-sm"
              style={{ backgroundColor: 'var(--backdrop)' }}
              onClick={() => setQuoteModalOpen(false)}
            >
              <div
                ref={quoteDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="b2b-quote-modal-title"
                data-testid="b2b-quote-modal"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 id="b2b-quote-modal-title" className="font-serif-display text-lg font-bold">
                      Đăng ký tư vấn &amp; Báo giá Lớp / CLB
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                      Hỗ trợ xuất Biên nhận thanh toán điện tử / Chứng từ quyết toán Đoàn–Hội &amp; tặng Cổng Giáo viên /giao-vien.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Đóng biểu mẫu báo giá"
                    onClick={() => setQuoteModalOpen(false)}
                    className="shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <form onSubmit={handleSubmitB2bQuote} className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="b2b-quote-tier"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Gói nhóm / lớp học quan tâm
                    </label>
                    <select
                      id="b2b-quote-tier"
                      value={quoteTierId}
                      onChange={(e) => setQuoteTierId(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm sm:text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      {B2B_GROUP_PRICING_TIERS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.sizeLabel}) — {t.priceText} {t.unitLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="b2b-quote-org"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Tên Nhóm / Lớp / CLB / Trung tâm
                    </label>
                    <input
                      id="b2b-quote-org"
                      type="text"
                      placeholder="VD: CLB Tiếng Anh ĐH Bách Khoa"
                      value={quoteOrg}
                      onChange={(e) => setQuoteOrg(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm sm:text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="b2b-quote-email"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Email liên hệ <span style={{ color: 'var(--red-text)' }} aria-hidden="true">*</span>
                    </label>
                    <input
                      id="b2b-quote-email"
                      type="email"
                      required
                      placeholder="email@truonghoc.edu.vn"
                      value={quoteEmail}
                      onChange={(e) => setQuoteEmail(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm sm:text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="b2b-quote-zalo"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text2)' }}
                    >
                      Số Zalo / Điện thoại (tùy chọn)
                    </label>
                    <input
                      id="b2b-quote-zalo"
                      type="tel"
                      placeholder="09xx xxx xxx"
                      value={quoteZalo}
                      onChange={(e) => setQuoteZalo(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm sm:text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>

                  <label htmlFor="b2b-quote-vat" className="flex items-center gap-2 text-xs cursor-pointer pt-0.5">
                    <input
                      id="b2b-quote-vat"
                      type="checkbox"
                      checked={quoteNeedVat}
                      onChange={(e) => setQuoteNeedVat(e.target.checked)}
                    />
                    <span>Cần xuất Biên nhận thanh toán điện tử / Chứng từ quyết toán Đoàn–Hội</span>
                  </label>
                  {quoteStatus && (
                    <p
                      role={quoteStatus.tone === 'err' ? 'alert' : 'status'}
                      className="text-xs font-semibold border rounded-xl p-2.5"
                      style={{
                        backgroundColor:
                          quoteStatus.tone === 'err' ? 'var(--red-soft)' : 'var(--green-soft)',
                        borderColor:
                          quoteStatus.tone === 'err' ? 'var(--red-border)' : 'var(--green-border)',
                        color:
                          quoteStatus.tone === 'err' ? 'var(--red-text)' : 'var(--green-text)',
                      }}
                    >
                      {quoteStatus.text}
                    </p>
                  )}
                  <div className="wn-modal-footer pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={() => setQuoteModalOpen(false)}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={quoteSending}
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                    >
                      {quoteSending ? 'Đang gửi...' : 'Gửi yêu cầu báo giá (30s)'}
                    </Button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-center pt-1" style={{ color: 'var(--text3)' }}>
                    Bằng việc gửi yêu cầu, bạn đồng ý để WordNest liên hệ tư vấn và xử lý thông tin theo{' '}
                    <Link
                      href="/chinh-sach-bao-mat"
                      className="underline font-medium"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      Chính sách bảo mật
                    </Link>
                    .
                  </p>
                </form>
              </div>
            </div>,
            document.body
          )}

        {/* Comparison Table with Highlighted Pro Column */}
        <motion.div
          initial={false}
          className="rounded-3xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            className="px-6 py-4 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <h3 className="font-serif-display text-lg font-bold">So sánh nhanh quyền lợi</h3>
            <span className="sm:hidden text-[11px]" style={{ color: 'var(--text3)' }}>
              Vuốt ngang →
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg)', color: 'var(--text2)' }}>
                  <th className="py-3.5 px-5 font-semibold">Tính năng</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Trải Nghiệm</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Tự Học</th>
                  <th
                    className="py-3.5 px-4 font-bold text-center"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    Gia Sư Pro
                  </th>
                  <th className="py-3.5 px-4 font-semibold text-center">Lớp Học / CLB</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {comparisonRows.map((row) => (
                  <tr key={row.feature} style={{ borderColor: 'var(--border)' }}>
                    <td className="py-3.5 px-5 font-medium">{row.feature}</td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row.free}
                    </td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row.selfStudy}
                    </td>
                    <td
                      className="py-3.5 px-4 text-center font-semibold"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--accent-soft) 55%, var(--card))',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {row.pro}
                    </td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row.club}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
      {checkoutOpen && (
        <BillingCheckoutModal
          key={`${checkoutSku}-${checkoutTab}`}
          open={checkoutOpen}
          initialSku={checkoutSku}
          initialTab={checkoutTab}
          onClose={() => setCheckoutOpen(false)}
        />
      )}
    </MotionConfig>
  );
}
