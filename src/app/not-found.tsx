import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BookOpen,
  Compass,
  CreditCard,
  GraduationCap,
  HelpCircle,
  Home,
} from 'lucide-react';
import {
  APP_NAME,
  COPYRIGHT_YEAR,
  OPERATOR_LEGAL_NAME,
  SUPPORT_EMAIL,
} from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang · WordNest',
  description:
    'Trang bạn đang tìm kiếm không tồn tại hoặc đã được di chuyển. Quay lại bàn học WordNest để tiếp tục luyện đề TOEIC và ôn từ vựng.',
  robots: {
    index: false,
    follow: true,
  },
};

const SUGGESTED_LINKS = [
  {
    href: '/?app=1',
    title: 'Vào phòng học ngay',
    desc: 'Tiếp tục luyện 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), Sổ từ FSRS và hỏi Cô My 1-1.',
    icon: GraduationCap,
    bg: 'var(--accent-soft)',
    fg: 'var(--accent-text)',
  },
  {
    href: '/gioi-thieu',
    title: 'Giới thiệu WordNest',
    desc: 'Xem cách kết hợp ôn từ vựng trước khi thi, tự lắp đề và gia sư Cô My.',
    icon: BookOpen,
    bg: 'var(--wood-soft)',
    fg: 'var(--wood)',
  },
  {
    href: '/bang-gia',
    title: 'Bảng giá & Gói CLB',
    desc: 'So sánh minh bạch gói Trải Nghiệm miễn phí, Tự Học và Gia Sư Pro.',
    icon: CreditCard,
    bg: 'var(--green-soft)',
    fg: 'var(--green-text)',
  },
  {
    href: '/huong-dan',
    title: 'Hướng dẫn 3 phút',
    desc: 'Cách bắt đầu nhanh trên trình duyệt, mẹo hỏi Cô My và gắn khóa Gemini.',
    icon: HelpCircle,
    bg: 'var(--blue-soft)',
    fg: 'var(--blue-text)',
  },
];

function BrandEmblem({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 rounded-[9px]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wnNotFoundMark" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9C7F57" />
          <stop offset="1" stopColor="#6E5538" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill="url(#wnNotFoundMark)" />
      <path
        d="M22 36 C22 31 33 29 50 33 C67 29 78 31 78 36 L78 67 C78 62 67 60 50 64 C33 60 22 62 22 67 Z"
        fill="#FDFAF5"
      />
      <path d="M50 33 L50 64" stroke="#D8D0C0" strokeWidth="1.6" />
      <path
        d="M30 41 L42 38.5 M30 48 L42 46 M30 55 L41 53.5 M70 41 L58 38.5 M70 48 L58 46 M70 55 L59 53.5"
        stroke="#C8BFA8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="not-found-page"
    >
      {/* Lightweight WordNest Brand Header (Server Component — zero client JS overhead) */}
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 min-h-[44px] shrink-0"
          >
            <BrandEmblem size={32} />
            <div className="leading-none">
              <span
                className="font-serif-display font-semibold text-lg block"
                style={{ color: 'var(--text)' }}
              >
                {APP_NAME}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Học tiếng Anh thực chiến
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Điều hướng chính">
            {[
              { href: '/gioi-thieu', label: 'Giới thiệu' },
              { href: '/bang-gia', label: 'Bảng giá' },
              { href: '/huong-dan', label: 'Hướng dẫn' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-3.5 min-h-[44px] inline-flex items-center rounded-xl text-sm font-medium transition-colors hover:bg-black/[0.035]"
                style={{ color: 'var(--text2)' }}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/?app=1"
            className="px-4 min-h-[44px] py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-95 shadow-xs shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Vào học ngay</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <section
          className="rounded-3xl border p-6 sm:p-10 text-center space-y-6"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow)',
          }}
        >
          <div className="flex flex-col items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--wood-soft)', color: 'var(--wood)' }}
            >
              <Compass className="w-7 h-7" aria-hidden="true" />
            </div>
            <span
              className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold tracking-wider uppercase"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              Lỗi 404 · Không tìm thấy trang
            </span>
          </div>

          <div className="space-y-2.5 max-w-xl mx-auto">
            <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Trang bạn tìm không có trên bàn học này
            </h1>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
              Đường dẫn có thể đã thay đổi, bị gõ nhầm hoặc nội dung này không còn tồn tại.
              Toàn bộ tiến độ ôn từ vựng và lịch sử luyện đề của bạn vẫn an toàn.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/?app=1"
              className="px-6 min-h-[44px] py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 shadow-xs"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Học ngay tại trang chủ</span>
            </Link>
            <Link
              href="/gioi-thieu"
              className="px-6 min-h-[44px] py-3 rounded-xl text-sm font-semibold border inline-flex items-center justify-center gap-2 transition-colors"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            >
              <span>Xem giới thiệu WordNest</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div
            className="pt-6 border-t grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left"
            style={{ borderColor: 'var(--border)' }}
          >
            {SUGGESTED_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-2xl border p-4 min-h-[44px] flex items-start gap-3.5 transition-colors hover:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: item.bg, color: item.fg }}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className="text-sm font-semibold flex items-center justify-between gap-2"
                      style={{ color: 'var(--text)' }}
                    >
                      <span>{item.title}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                        style={{ color: 'var(--accent-text)' }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {item.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer
        className="border-t py-6 px-4 text-center text-xs space-y-1.5"
        style={{
          backgroundColor: 'var(--forest-dark)',
          borderColor: 'var(--forest-dark-border)',
          color: '#D6CCBE',
        }}
      >
        <div>
          © {COPYRIGHT_YEAR} {APP_NAME} · {OPERATOR_LEGAL_NAME}
        </div>
        <div>
          Cần hỗ trợ? Liên hệ{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="underline font-medium inline-flex items-center min-h-[44px] px-1"
            style={{ color: '#F4EFE6' }}
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}
