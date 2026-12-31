'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m } from 'framer-motion';
import {
  ArrowRight,
  Calculator,
  Check,
  Compass,
  MessageSquareText,
  QrCode,
  Send,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';
import {
  BillingCheckoutModal,
  type CheckoutSkuOption,
} from '@/components/BillingCheckoutModal';
import { SUPPORT_EMAIL } from '@/lib/app-config';
import {
  B2B_GROUP_PRICING_TIERS,
  BILLING_SKUS,
  CLUB_MIN_MEMBERS,
  CLUB_PRICE_PER_MEMBER_VND,
  getPricingComparisonRows,
  getPricingPlanCards,
  PRO_QUARTER_SAVINGS_PCT,
} from '@/lib/billing-catalog';
import { broadcastEntitlementRefetch } from '@/lib/entitlement-sync';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { formatVnd } from '@/lib/format';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';

const B2B_GROUP_SMALL_PRICE_VND = 49_000;
const B2B_CLASS_SMALL_PRICE_VND = 45_000;
const B2B_SEMESTER_PRICE_VND = 149_000;
const B2B_SEMESTER_MIN_SEATS = 15;

interface B2bEstimate {
  tierId: 'group_small' | 'class_small' | 'semester_campus' | 'club_large';
  tierLabel: string;
  unitPriceVnd: number;
  unitSuffix: string;
  totalVnd: number;
  note: string;
}

function computeB2bEstimate(seats: number, period: 'monthly' | 'semester'): B2bEstimate {
  const safeSeats = Math.max(3, Math.min(200, Math.round(seats)));

  if (period === 'semester') {
    if (safeSeats >= B2B_SEMESTER_MIN_SEATS) {
      return {
        tierId: 'semester_campus',
        tierLabel: 'Gói Học Kỳ Đại Học (từ 15 SV · 4 tháng)',
        unitPriceVnd: B2B_SEMESTER_PRICE_VND,
        unitSuffix: '/ SV / trọn kỳ 4 tháng',
        totalVnd: safeSeats * B2B_SEMESTER_PRICE_VND,
        note: 'Tương đương ~37.250đ/SV/tháng · Tặng Cổng Giáo viên /giao-vien & biên nhận quyết toán Đoàn–Hội.',
      };
    }
    const monthlyRate =
      safeSeats >= 10 ? B2B_CLASS_SMALL_PRICE_VND : B2B_GROUP_SMALL_PRICE_VND;
    const tierId = safeSeats >= 10 ? 'class_small' : 'group_small';
    return {
      tierId,
      tierLabel:
        safeSeats >= 10
          ? 'Tạm tính theo Lớp Kèm Nhỏ × 4 tháng'
          : 'Tạm tính theo Nhóm Bạn × 4 tháng',
      unitPriceVnd: monthlyRate * 4,
      unitSuffix: `/ người / 4 tháng (${formatVnd(monthlyRate)}/tháng)`,
      totalVnd: safeSeats * monthlyRate * 4,
      note: `Gói Học Kỳ ${formatVnd(B2B_SEMESTER_PRICE_VND)}/SV/4 tháng áp dụng từ ${B2B_SEMESTER_MIN_SEATS} sinh viên trở lên — đủ 15 SV sẽ tiết kiệm hơn rõ rệt.`,
    };
  }

  if (safeSeats >= CLUB_MIN_MEMBERS) {
    return {
      tierId: 'club_large',
      tierLabel: `CLB Tiếng Anh & Trung tâm (từ ${CLUB_MIN_MEMBERS} HV)`,
      unitPriceVnd: CLUB_PRICE_PER_MEMBER_VND,
      unitSuffix: '/ HV / tháng',
      totalVnd: safeSeats * CLUB_PRICE_PER_MEMBER_VND,
      note: 'Tặng tài khoản Ban Chủ Nhiệm & Cổng Giáo viên /giao-vien, in tên/logo CLB lên Thẻ Chứng Nhận HD.',
    };
  }
  if (safeSeats >= 10) {
    return {
      tierId: 'class_small',
      tierLabel: 'Lớp Kèm Nhỏ / Gia Sư (10–19 HV)',
      unitPriceVnd: B2B_CLASS_SMALL_PRICE_VND,
      unitSuffix: '/ HV / tháng',
      totalVnd: safeSeats * B2B_CLASS_SMALL_PRICE_VND,
      note: 'Tặng Cổng Giáo viên /giao-vien, nhập CSV 0đ OTP và thu hồi/chuyển ghế linh hoạt.',
    };
  }
  if (safeSeats >= 6) {
    return {
      tierId: 'group_small',
      tierLabel: 'Nhóm 6–9 thành viên (mức Nhóm Bạn)',
      unitPriceVnd: B2B_GROUP_SMALL_PRICE_VND,
      unitSuffix: '/ người / tháng',
      totalVnd: safeSeats * B2B_GROUP_SMALL_PRICE_VND,
      note: `Áp dụng mức Nhóm ${formatVnd(B2B_GROUP_SMALL_PRICE_VND)}/người/tháng — hoặc liên hệ WordNest để nhận tư vấn lên mức Lớp Kèm ${formatVnd(B2B_CLASS_SMALL_PRICE_VND)} từ 10 học viên.`,
    };
  }
  return {
    tierId: 'group_small',
    tierLabel: 'Nhóm Bạn / Phòng KTX (3–5 thành viên)',
    unitPriceVnd: B2B_GROUP_SMALL_PRICE_VND,
    unitSuffix: '/ người / tháng',
    totalVnd: safeSeats * B2B_GROUP_SMALL_PRICE_VND,
    note: 'Rủ bạn cùng phòng mua chung, kích hoạt mã nhóm chỉ trong 5 giây.',
  };
}

export function PricingInteractive() {
  const [proCycle, setProCycle] = useState<'monthly' | 'quarterly'>('quarterly');
  const [recommendedPlanId, setRecommendedPlanId] = useState<'self_study' | 'pro' | null>(null);
  const [calcSeats, setCalcSeats] = useState<number>(25);
  const [calcPeriod, setCalcPeriod] = useState<'monthly' | 'semester'>('monthly');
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
          note: `[Báo giá ${selectedTier?.name || quoteTierId} · Ước tính ${calcSeats} người / ${calcPeriod === 'semester' ? 'Học kỳ 4 tháng' : '1 tháng'}] Đơn vị: ${quoteOrg.trim() || 'Chưa nêu'}${zaloPart} · ${quoteNeedVat ? 'Cần biên nhận thanh toán điện tử / chứng từ quyết toán Đoàn–Hội' : 'Không cần chứng từ quyết toán'}`,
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
  const b2bEstimate = useMemo(
    () => computeB2bEstimate(calcSeats, calcPeriod),
    [calcSeats, calcPeriod]
  );

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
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
        {/* 10-Second Quick Plan Picker */}
        <section
          data-testid="pricing-quick-picker"
          className="rounded-3xl border p-4 sm:p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold">
              <Compass className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>Chọn nhanh 10 giây — Gói nào hợp với bạn?</span>
            </div>
            {recommendedPlanId && (
              <button
                type="button"
                onClick={() => setRecommendedPlanId(null)}
                className="text-[11px] font-medium underline cursor-pointer"
                style={{ color: 'var(--text3)' }}
              >
                Bỏ chọn gợi ý
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="quick-picker-self-study"
              aria-pressed={recommendedPlanId === 'self_study'}
              onClick={() =>
                setRecommendedPlanId((prev) => (prev === 'self_study' ? null : 'self_study'))
              }
              className="rounded-2xl border p-3.5 text-left cursor-pointer transition-colors space-y-1"
              style={{
                backgroundColor:
                  recommendedPlanId === 'self_study' ? 'var(--accent-soft)' : 'var(--bg)',
                borderColor:
                  recommendedPlanId === 'self_study' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Chỉ cần kho 14 bộ đề + lời giải chi tiết
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                Gợi ý: <strong style={{ color: 'var(--accent-text)' }}>Tự Học ({formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm)</strong> — mở trọn 2.800 câu &amp; sổ từ FSRS cả năm.
              </div>
            </button>
            <button
              type="button"
              data-testid="quick-picker-pro"
              aria-pressed={recommendedPlanId === 'pro'}
              onClick={() => {
                setProCycle('quarterly');
                setRecommendedPlanId((prev) => (prev === 'pro' ? null : 'pro'));
              }}
              className="rounded-2xl border p-3.5 text-left cursor-pointer transition-colors space-y-1"
              style={{
                backgroundColor:
                  recommendedPlanId === 'pro' ? 'var(--accent-soft)' : 'var(--bg)',
                borderColor:
                  recommendedPlanId === 'pro' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Cần Cô My giọng thật kèm 1-1 mỗi ngày
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                Gợi ý: <strong style={{ color: 'var(--accent-text)' }}>Gia Sư Pro ({formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng)</strong> — kèm giọng Aoede &amp; phân tích 7 Part.
              </div>
            </button>
          </div>
        </section>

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
                    <m.span
                      initial={{ opacity: 0.85, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.16 }}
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
          {plans.map((plan) => {
            const isQuickRecommended = recommendedPlanId === plan.id;
            const isHighlighted = isQuickRecommended || plan.featured;
            return (
            <m.div
              key={plan.id}
              initial={false}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              data-recommended={isQuickRecommended ? 'true' : undefined}
              className="rounded-3xl overflow-hidden flex flex-col justify-between transition-shadow"
              style={{
                backgroundColor: 'var(--card)',
                border: isQuickRecommended
                  ? '2px solid var(--accent)'
                  : plan.featured
                    ? '2px solid var(--accent)'
                    : '1px solid var(--border)',
                boxShadow: isQuickRecommended
                  ? '0 0 0 3px var(--accent-soft), var(--shadow-lg)'
                  : plan.featured
                    ? 'var(--shadow-lg)'
                    : 'var(--shadow-sm)',
              }}
            >
              {/* Top contrast bar for Featured or Quick-Picked Plan */}
              {isHighlighted && (
                <div
                  className="px-6 py-2 text-[11px] font-semibold tracking-wide flex items-center justify-between"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <span>
                    {isQuickRecommended ? 'HỢP NHU CẦU BẠN VỪA CHỌN' : 'ĐỀ XUẤT CHO TỰ HỌC'}
                  </span>
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    {!isHighlighted && (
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
                      <m.div
                        key={`${plan.id}-${plan.price}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="font-serif-display text-3xl font-bold tabular-nums"
                        style={{ color: isHighlighted ? 'var(--accent-text)' : 'var(--text)' }}
                      >
                        {plan.price}
                      </m.div>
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
            </m.div>
            );
          })}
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

          {/* Interactive B2B Group / Class / Campus Price Calculator */}
          <div
            data-testid="b2b-price-calculator"
            className="rounded-2xl border p-4 sm:p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                <Calculator className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <span>Ước tính nhanh chi phí Nhóm / Lớp / CLB</span>
              </div>
              <div
                className="inline-flex items-center p-1 rounded-xl border gap-1"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                role="group"
                aria-label="Chọn kỳ hạn báo giá nhóm"
              >
                {(
                  [
                    { id: 'monthly' as const, label: '1 tháng' },
                    { id: 'semester' as const, label: 'Học kỳ 4 tháng' },
                  ]
                ).map((p) => {
                  const active = calcPeriod === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCalcPeriod(p.id)}
                      className="px-3 min-h-[34px] py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--text2)',
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 items-center">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="b2b-calc-seats" className="font-semibold" style={{ color: 'var(--text2)' }}>
                    Sĩ số dự kiến
                  </label>
                  <span
                    className="font-serif-display text-lg font-bold tabular-nums"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {calcSeats} người
                  </span>
                </div>
                <input
                  id="b2b-calc-seats"
                  data-testid="b2b-calc-seats-slider"
                  type="range"
                  min={3}
                  max={200}
                  step={1}
                  value={calcSeats}
                  onChange={(e) => setCalcSeats(Number(e.target.value) || 3)}
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]" style={{ color: 'var(--text3)' }}>
                  <span>3 người</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {[5, 15, 30, 50, 100].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCalcSeats(preset)}
                        className="px-2 py-0.5 rounded-full border text-[11px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: calcSeats === preset ? 'var(--accent-soft)' : 'var(--card)',
                          borderColor: calcSeats === preset ? 'var(--accent)' : 'var(--border)',
                          color: calcSeats === preset ? 'var(--accent-text)' : 'var(--text2)',
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <span>200 người</span>
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-[11px] font-bold" style={{ color: 'var(--accent-text)' }}>
                  {b2bEstimate.tierLabel}
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="font-serif-display text-2xl font-bold tabular-nums">
                      {formatVnd(b2bEstimate.unitPriceVnd)}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      {b2bEstimate.unitSuffix}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      Tổng dự kiến ({calcSeats} người)
                    </div>
                    <div
                      className="font-serif-display text-lg font-bold tabular-nums"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {formatVnd(b2bEstimate.totalVnd)}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {b2bEstimate.note}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() => {
                    setQuoteTierId(b2bEstimate.tierId);
                    setQuoteStatus(null);
                    setQuoteModalOpen(true);
                  }}
                  className="text-xs"
                >
                  Nhận báo giá cho {calcSeats} người
                </Button>
              </div>
            </div>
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
        <div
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
        </div>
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
      </LazyMotion>
    </MotionConfig>
  );
}
