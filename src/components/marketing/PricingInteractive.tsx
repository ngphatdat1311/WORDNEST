'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';

export function PricingInteractive() {
  const [proCycle, setProCycle] = useState<'monthly' | 'quarterly'>('quarterly');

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
      price: '129.000đ',
      unit: '/ năm (~10.700đ/th)',
      desc: 'Dành cho bạn tự ôn nghiêm túc, muốn mở trọn vẹn kho đề và lời giải.',
      cta: 'Vào học & nâng cấp',
      href: '/',
      featured: false,
      features: [
        'Mở 100% kho Đề Thực Chiến & đề cập nhật mới',
        'Mở 100% lời giải chi tiết tiếng Việt 200/200 câu',
        'Không giới hạn Đi chợ tự lắp đề & Sổ từ vựng',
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
      desc: 'Có Cô My đồng hành 1-1 bằng giọng nói tự nhiên & chấm Nói / Viết.',
      cta: 'Chọn Gia Sư Pro',
      href: '/',
      featured: true,
      features: [
        'Toàn bộ quyền lợi của gói Tự Học',
        'Bấm học ngay — không cần cài đặt thêm bất kỳ khóa nào',
        '600 lượt hỏi Cô My 1-1 mỗi tháng bằng giọng nói tự nhiên',
        '15 lượt chấm điểm & góp ý IELTS Nói / Viết mỗi tháng',
        'Thống kê điểm yếu theo từng phần (Part 1–7) · 2 thiết bị',
      ],
    },
    {
      id: 'b2b',
      name: 'Lớp Học & CLB',
      badge: 'Từ 20 thành viên',
      price: '39.000đ',
      unit: '/ học viên / tháng',
      desc: 'Giải pháp tiết kiệm cho CLB Tiếng Anh Đại học và lớp ôn thi.',
      cta: 'Liên hệ mở lớp',
      href: '/huong-dan',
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
    <div className="space-y-12" data-testid="pricing-grid">
      {/* Billing Toggle for Gia Sư Pro */}
      <div className="flex items-center justify-center">
        <div
          className="inline-flex items-center p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          role="group"
          aria-label="Chọn chu kỳ gói Gia Sư Pro"
        >
          <button
            type="button"
            onClick={() => setProCycle('monthly')}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: proCycle === 'monthly' ? 'var(--accent)' : 'transparent',
              color: proCycle === 'monthly' ? '#fff' : 'var(--text2)',
            }}
          >
            Gia Sư Pro · 1 tháng
          </button>
          <button
            type="button"
            onClick={() => setProCycle('quarterly')}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: proCycle === 'quarterly' ? 'var(--accent)' : 'transparent',
              color: proCycle === 'quarterly' ? '#fff' : 'var(--text2)',
            }}
          >
            Gia Sư Pro · 3 tháng (Tiết kiệm 16%)
          </button>
        </div>
      </div>

      {/* 4 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="rounded-3xl border p-6 flex flex-col justify-between gap-6"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: plan.featured ? 'var(--accent)' : 'var(--border)',
              boxShadow: plan.featured ? 'var(--shadow)' : 'none',
            }}
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <span
                  className="inline-block text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: plan.featured ? 'var(--accent-soft)' : 'var(--bg2)',
                    color: plan.featured ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {plan.badge}
                </span>
                <h2 className="font-serif-display text-xl font-semibold leading-tight">
                  {plan.name}
                </h2>
              </div>

              <div>
                <div className="font-serif-display text-3xl font-semibold tabular-nums">
                  {plan.price}
                </div>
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
                      style={{ color: 'var(--green)' }}
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={plan.href}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-opacity hover:opacity-90"
              style={{
                backgroundColor: plan.featured ? 'var(--accent)' : 'var(--bg)',
                borderColor: plan.featured ? 'var(--accent)' : 'var(--border2)',
                color: plan.featured ? '#fff' : 'var(--text)',
              }}
            >
              <span>{plan.cta}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>

      {/* Simple Comparison Table */}
      <div
        className="rounded-3xl border overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="px-6 py-4 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
          <h3 className="font-serif-display text-lg font-semibold">So sánh nhanh quyền lợi</h3>
          <span className="sm:hidden text-[11px]" style={{ color: 'var(--text3)' }}>
            Vuốt ngang →
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr style={{ backgroundColor: 'var(--bg)', color: 'var(--text2)' }}>
                <th className="py-3 px-5 font-semibold">Tính năng</th>
                <th className="py-3 px-4 font-semibold text-center">Trải Nghiệm</th>
                <th className="py-3 px-4 font-semibold text-center">Tự Học</th>
                <th className="py-3 px-4 font-semibold text-center">Gia Sư Pro</th>
                <th className="py-3 px-4 font-semibold text-center">Lớp Học / CLB</th>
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
                  <td className="py-3 px-5 font-medium">{row[0]}</td>
                  <td className="py-3 px-4 text-center" style={{ color: 'var(--text2)' }}>
                    {row[1]}
                  </td>
                  <td className="py-3 px-4 text-center" style={{ color: 'var(--text2)' }}>
                    {row[2]}
                  </td>
                  <td
                    className="py-3 px-4 text-center font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {row[3]}
                  </td>
                  <td className="py-3 px-4 text-center" style={{ color: 'var(--text2)' }}>
                    {row[4]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
