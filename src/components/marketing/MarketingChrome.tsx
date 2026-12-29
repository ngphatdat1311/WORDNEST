'use client';

import React, { useEffect, useId } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import {
  COPYRIGHT_YEAR,
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  SITE_DOMAIN,
  SUPPORT_EMAIL,
} from '@/lib/app-config';
import { useStoreHydrated, useWordNestStore } from '@/store/useWordNestStore';

export function WordNestEmblem({ size = 34 }: { size?: number }) {
  const gradId = `wnMark-${useId().replace(/:/g, '')}`;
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
        <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9C7F57" />
          <stop offset="1" stopColor="#6E5538" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#${gradId})`} />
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

const NAV_LINKS = [
  { href: '/gioi-thieu', label: 'Giới thiệu' },
  { href: '/bang-gia', label: 'Bảng giá' },
  { href: '/huong-dan', label: 'Hướng dẫn' },
];

export function MarketingHeader() {
  const pathname = usePathname();
  const hydrated = useStoreHydrated();
  const theme = useWordNestStore((s) => s.theme);
  const toggleTheme = useWordNestStore((s) => s.toggleTheme);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    if (!hydrated || typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('wordnest-theme', theme);
    } catch {
      // ignore storage restrictions
    }
  }, [hydrated, theme]);

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/gioi-thieu" className="flex items-center gap-2.5 shrink-0 group">
          <WordNestEmblem size={32} />
          <div className="leading-none">
            <span
              className="font-serif-display font-semibold text-lg block transition-colors"
              style={{ color: 'var(--text)' }}
            >
              WordNest
            </span>
            <span className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
              Hệ sinh thái học tiếng Anh
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Điều hướng chính">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || (pathname === '/' && item.href === '/gioi-thieu');
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-xl text-sm transition-colors ${
                  active ? 'font-semibold' : 'font-medium hover:bg-black/[0.035]'
                }`}
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="public-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
            title={theme === 'light' ? 'Đổi giao diện tối' : 'Đổi giao diện sáng'}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-85 shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <Link
            href="/?app=1"
            data-testid="public-header-cta"
            className="group px-3.5 sm:px-4 min-h-[40px] py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-all hover:opacity-95 shadow-xs whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Vào học ngay</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      {/* Mobile sub-nav strip */}
      <div
        className="md:hidden border-t px-3 py-1 flex items-center justify-center gap-1.5"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
      >
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href || (pathname === '/' && item.href === '/gioi-thieu');
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`px-3.5 min-h-[40px] inline-flex items-center justify-center rounded-xl text-xs transition-colors ${
                active ? 'font-semibold' : 'font-medium'
              }`}
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                color: active ? 'var(--accent-text)' : 'var(--text2)',
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {/* Subtle Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        className="h-[2px] origin-left"
        style={{
          scaleX: smoothProgress,
          backgroundColor: 'var(--accent)',
        }}
      />
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer
      className="mt-20 border-t"
      style={{
        backgroundColor: 'var(--forest-dark)',
        borderColor: 'var(--forest-dark-border)',
        color: '#F4EFE6',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8">
        <div className="sm:col-span-2 md:col-span-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <WordNestEmblem size={30} />
            <span className="font-serif-display font-semibold text-lg text-white">WordNest</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed max-w-sm" style={{ color: '#D6CCBE' }}>
            Hệ sinh thái tự học tiếng Anh gọn gàng cho sinh viên &amp; người đi làm Việt Nam: Hành trình 6 Chặng, 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), 2.000+ từ vựng, Nghe chép, Lớp học và gia sư 1-1 Cô My.
          </p>
        </div>

        <div className="md:col-span-2 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#DFC39B' }}>
            Khám phá
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: '#EDE6DA' }}>
            <li>
              <Link href="/gioi-thieu" className="hover:text-white hover:underline">
                Giới thiệu WordNest
              </Link>
            </li>
            <li>
              <Link href="/bang-gia" className="hover:text-white hover:underline">
                Bảng giá &amp; CLB
              </Link>
            </li>
            <li>
              <Link href="/huong-dan" className="hover:text-white hover:underline">
                Hướng dẫn 3 phút
              </Link>
            </li>
            <li>
              <Link href="/?app=1" className="hover:text-white hover:underline">
                Vào phòng học Web
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#DFC39B' }}>
            Pháp lý &amp; Minh bạch
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: '#EDE6DA' }}>
            <li>
              <Link href="/chinh-sach-bao-mat" className="hover:text-white hover:underline">
                Chính sách bảo mật
              </Link>
            </li>
            <li>
              <Link href="/dieu-khoan" className="hover:text-white hover:underline">
                Điều khoản sử dụng
              </Link>
            </li>
            <li>
              <Link href="/chinh-sach-hoan-tien" className="hover:text-white hover:underline">
                Thanh toán &amp; Hoàn tiền
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#DFC39B' }}>
            Chủ thể vận hành &amp; Liên hệ
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: '#EDE6DA' }}>
            <li>
              <strong className="text-white">Đơn vị vận hành:</strong> {OPERATOR_LEGAL_NAME}
            </li>
            <li>Địa chỉ: {OPERATOR_ADDRESS}</li>
            <li>
              Email hỗ trợ:{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline hover:text-white">
                {SUPPORT_EMAIL}
              </a>
            </li>
            <li>Kênh tiếp nhận: {OPERATOR_HOTLINE}</li>
            <li>Hợp tác CLB &amp; Lớp học: {SITE_DOMAIN}</li>
          </ul>
        </div>
      </div>

      <div
        className="border-t py-5 px-4 text-center text-xs space-y-1"
        style={{ borderColor: 'var(--forest-dark-border)', color: '#B4A796' }}
      >
        <div>© {COPYRIGHT_YEAR} WordNest · Tự học tiếng Anh vững chắc mỗi ngày.</div>
        <div className="text-[11px]" style={{ color: '#9E9180' }}>
          {OPERATOR_LEGAL_NAME} · {OPERATOR_ADDRESS}
        </div>
      </div>
    </footer>
  );
}
