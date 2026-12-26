'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Check, QrCode, Ticket } from 'lucide-react';
import {
  BillingCheckoutModal,
  type CheckoutSkuOption,
} from '@/components/BillingCheckoutModal';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function PricingInteractive() {
  const [proCycle, setProCycle] = useState<'monthly' | 'quarterly'>('quarterly');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutSku, setCheckoutSku] = useState<CheckoutSkuOption>('pro_quarter');
  const [checkoutTab, setCheckoutTab] = useState<'vietqr' | 'club'>('vietqr');

  const openCheckout = (sku: CheckoutSkuOption, tab: 'vietqr' | 'club' = 'vietqr') => {
    setCheckoutSku(sku);
    setCheckoutTab(tab);
    setCheckoutOpen(true);
  };

  const proPrice = proCycle === 'monthly' ? '59.000đ' : '149.000đ';
  const proUnit = proCycle === 'monthly' ? '/ tháng' : '/ 3 tháng (chỉ ~49.600đ/th)';

  const plans = [
    {
      id: 'free',
      name: 'Trải Nghiệm',
      badge: 'Miễn phí trọn đời',
      price: '0đ',
      unit: 'không cần thẻ',
      desc: 'Làm quen kho đề chuẩn và cách học từ vựng gắn với bài thi.',
      cta: 'Bắt đầu miễn phí',
      href: '/',
      featured: false,
      features: [
        '2 bộ Đề Thực Chiến mẫu (chấm điểm tự động)',
        'Xem giải thích chi tiết tiếng Việt 15 câu đầu mỗi đề',
        'Ôn nhanh từ vựng trước khi thi & Sổ từ tối đa 100 từ',
        '20 lượt hỏi Cô My trải nghiệm ban đầu',
        'Sử dụng trên 1 thiết bị',
      ],
    },
    {
      id: 'self_study',
      name: 'Tự Học',
      badge: 'Tiết kiệm cả năm',
      price: '149.000đ',
      unit: '/ năm (~12.400đ/th)',
      desc: 'Dành cho bạn tự ôn TOEIC nghiêm túc, muốn mở trọn vẹn kho đề và lời giải.',
      cta: 'Thanh toán VietQR ngay',
      href: '/',
      checkoutAction: () => openCheckout('self_study_year', 'vietqr'),
      featured: false,
      features: [
        'Mở 100% 5 Bộ Đề Thực Chiến TOEIC (450 → 990)',
        'Mở 100% lời giải chi tiết tiếng Việt 200/200 câu',
        'Không giới hạn Đi chợ tự lắp đề (300 câu) & 2.000+ từ vựng',
        'Không giới hạn Nghe chép video & Trò chơi từ vựng',
        'Đồng bộ tối đa 2 thiết bị · Tùy chọn gắn khóa Gemini riêng',
      ],
    },
    {
      id: 'pro',
      name: 'Gia Sư Pro',
      badge: 'Phổ biến nhất',
      price: proPrice,
      unit: proUnit,
      desc: 'Có Cô My đồng hành 1-1 bằng giọng nói tự nhiên & phân tích điểm yếu 7 Part.',
      cta: 'Mua Gia Sư Pro (VietQR)',
      href: '/',
      checkoutAction: () =>
        openCheckout(proCycle === 'monthly' ? 'pro_month' : 'pro_quarter', 'vietqr'),
      featured: true,
      features: [
        'Toàn bộ quyền lợi của gói Tự Học',
        'Bấm học ngay — không cần cài đặt thêm bất kỳ khóa nào',
        '600 lượt hỏi Cô My 1-1/tháng (200 giọng Aoede + 400 Hoài My)',
        'Báo cáo điểm yếu 7 Part TOEIC & Dự báo điểm 990',
        'Thẻ Chứng Nhận thành tích HD · Đồng bộ 2 thiết bị',
      ],
    },
    {
      id: 'b2b',
      name: 'Lớp Học & CLB',
      badge: 'Từ 20 thành viên',
      price: '39.000đ',
      unit: '/ học viên / tháng',
      desc: 'Giải pháp tiết kiệm cho CLB Tiếng Anh Đại học và lớp ôn thi.',
      cta: 'Nhập mã kích hoạt CLB',
      href: '/huong-dan',
      checkoutAction: () => openCheckout('pro_month', 'club'),
      featured: false,
      features: [
        'Tài khoản Gia Sư Pro đầy đủ cho từng thành viên',
        'Miễn phí tài khoản cho Ban Chủ Nhiệm & Giáo viên',
        'Cấp mã kích hoạt nhanh theo danh sách lớp',
        'Hỗ trợ tổ chức buổi thi thử đầu vào trực tuyến',
      ],
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-12" data-testid="pricing-grid">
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
                { id: 'quarterly' as const, label: 'Gia Sư Pro · 3 tháng (Tiết kiệm 16%)' },
              ]
            ).map((opt) => {
              const active = proCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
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
          {plans.map((plan, idx) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.01 }}
              transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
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
                  className="px-6 py-2 text-[11px] font-semibold text-white tracking-wide flex items-center justify-between"
                  style={{ backgroundColor: 'var(--forest-dark)' }}
                >
                  <span>ĐƯỢC SINH VIÊN CHỌN NHIỀU NHẤT</span>
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span
                      className="inline-block text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: plan.featured
                          ? 'var(--accent)'
                          : plan.id === 'self_study'
                            ? 'var(--wood-soft)'
                            : 'var(--bg2)',
                        color: plan.featured
                          ? '#FFFFFF'
                          : plan.id === 'self_study'
                            ? 'var(--wood)'
                            : 'var(--text2)',
                      }}
                    >
                      {plan.badge}
                    </span>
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

                {'checkoutAction' in plan && plan.checkoutAction ? (
                  <button
                    type="button"
                    data-testid={`pricing-cta-${plan.id}`}
                    onClick={plan.checkoutAction}
                    className="group w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-all hover:opacity-95 cursor-pointer"
                    style={{
                      backgroundColor: plan.featured ? 'var(--accent)' : 'var(--bg)',
                      borderColor: plan.featured ? 'var(--accent)' : 'var(--border2)',
                      color: plan.featured ? '#FFFFFF' : 'var(--text)',
                    }}
                  >
                    {plan.id === 'b2b' ? (
                      <Ticket className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{plan.cta}</span>
                  </button>
                ) : (
                  <Link
                    href={plan.href}
                    data-testid={`pricing-cta-${plan.id}`}
                    className="group w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-all hover:opacity-95"
                    style={{
                      backgroundColor: plan.featured ? 'var(--accent)' : 'var(--bg)',
                      borderColor: plan.featured ? 'var(--accent)' : 'var(--border2)',
                      color: plan.featured ? '#FFFFFF' : 'var(--text)',
                    }}
                  >
                    <span>{plan.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Comparison Table with Highlighted Pro Column */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.48, ease: EASE }}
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
                {[
                  ['Kho Đề Thực Chiến WordNest', '2 bộ mẫu', 'Toàn bộ', 'Toàn bộ', 'Toàn bộ'],
                  ['Lời giải chi tiết tiếng Việt', '15 câu đầu/đề', '100% câu hỏi', '100% câu hỏi', '100% câu hỏi'],
                  ['Đi chợ tự lắp đề & Ôn từ trước khi thi', 'Cơ bản', 'Không giới hạn', 'Không giới hạn', 'Không giới hạn'],
                  ['Sổ từ vựng & Nghe chép video', '100 từ', 'Không giới hạn', 'Không giới hạn', 'Không giới hạn'],
                  ['Hỏi Cô My 1-1 bằng giọng nói', '20 lượt thử', 'Dùng khóa cá nhân', '600 lượt / tháng', '600 lượt / tháng'],
                  ['Chấm điểm IELTS Nói & Viết', '1 lượt thử', '—', '15 lượt / tháng', '15 lượt / tháng'],
                  ['Số thiết bị đồng bộ cùng lúc', '1 máy', '2 máy', '2 máy', '2 máy'],
                ].map((row) => (
                  <tr key={row[0]} style={{ borderColor: 'var(--border)' }}>
                    <td className="py-3.5 px-5 font-medium">{row[0]}</td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row[1]}
                    </td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row[2]}
                    </td>
                    <td
                      className="py-3.5 px-4 text-center font-semibold"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--accent-soft) 55%, var(--card))',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {row[3]}
                    </td>
                    <td className="py-3.5 px-4 text-center" style={{ color: 'var(--text2)' }}>
                      {row[4]}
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
