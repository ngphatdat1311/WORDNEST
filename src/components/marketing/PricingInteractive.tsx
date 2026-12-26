'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Check, QrCode, Ticket } from 'lucide-react';
import {
  BillingCheckoutModal,
  type CheckoutSkuOption,
} from '@/components/BillingCheckoutModal';
import {
  getPricingComparisonRows,
  getPricingPlanCards,
  PRO_QUARTER_SAVINGS_PCT,
} from '@/lib/billing-catalog';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';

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

  const plans = getPricingPlanCards(proCycle, SHOW_IELTS_TRACK);
  const comparisonRows = getPricingComparisonRows(SHOW_IELTS_TRACK);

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

                {plan.checkoutSku ? (
                  <button
                    type="button"
                    data-testid={`pricing-cta-${plan.id}`}
                    onClick={() => openCheckout(plan.checkoutSku!, plan.checkoutTab ?? 'vietqr')}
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
