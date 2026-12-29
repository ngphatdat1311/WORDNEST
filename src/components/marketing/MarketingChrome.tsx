'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui';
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
  return <BrandLogo size={size >= 40 ? 'lg' : size <= 30 ? 'sm' : 'md'} showWordmark={false} />;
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          href="/gioi-thieu"
          className="inline-flex items-center min-h-[40px] shrink-0 min-w-0"
          onClick={() => setMobileMenuOpen(false)}
        >
          <BrandLogo size="sm" subtitle="Hệ sinh thái học tiếng Anh" />
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Điều hướng chính">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || (pathname === '/' && item.href === '/gioi-thieu');
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 min-h-[40px] inline-flex items-center rounded-xl text-sm transition-colors ${
                  active ? 'font-semibold' : 'font-medium hover:bg-[var(--card-hover)]'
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

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="public-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
            title={theme === 'light' ? 'Đổi giao diện tối' : 'Đổi giao diện sáng'}
            className="w-10 h-10 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-85 shrink-0"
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
            className="group px-3 sm:px-4 min-h-[40px] py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all hover:opacity-95 shadow-xs whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <span>Vào học ngay</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <button
            type="button"
            data-testid="public-mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden w-10 h-10 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
            style={{
              backgroundColor: mobileMenuOpen ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: mobileMenuOpen ? 'var(--accent)' : 'var(--border)',
              color: mobileMenuOpen ? 'var(--accent-text)' : 'var(--text)',
            }}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile sub-nav strip (collapsible drawer so sticky header stays 64px) */}
      {mobileMenuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden border-t px-4 py-3 space-y-1 shadow-md"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || (pathname === '/' && item.href === '/gioi-thieu');
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`w-full px-3.5 py-2.5 min-h-[40px] inline-flex items-center justify-between rounded-xl text-sm transition-colors ${
                  active ? 'font-semibold' : 'font-medium'
                }`}
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer
      className="mt-20 border-t"
      style={{
        backgroundColor: 'var(--inverse-bg)',
        borderColor: 'var(--inverse-border)',
        color: 'var(--inverse-text)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8">
        <div className="sm:col-span-2 md:col-span-4 space-y-3">
          <BrandLogo size="sm" inverse />
          <p className="text-xs sm:text-sm leading-relaxed max-w-sm" style={{ color: 'var(--inverse-muted)' }}>
            Hệ sinh thái tự học tiếng Anh gọn gàng cho sinh viên &amp; người đi làm Việt Nam: Hành trình 6 Chặng, 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), 2.000+ từ vựng, Nghe chép, Lớp học và gia sư 1-1 Cô My.
          </p>
        </div>

        <div className="md:col-span-2 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--inverse-accent)' }}>
            Khám phá
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: 'var(--inverse-text)' }}>
            <li>
              <Link href="/gioi-thieu" className="opacity-90 hover:opacity-100 hover:underline">
                Giới thiệu WordNest
              </Link>
            </li>
            <li>
              <Link href="/bang-gia" className="opacity-90 hover:opacity-100 hover:underline">
                Bảng giá &amp; CLB
              </Link>
            </li>
            <li>
              <Link href="/huong-dan" className="opacity-90 hover:opacity-100 hover:underline">
                Hướng dẫn 3 phút
              </Link>
            </li>
            <li>
              <Link href="/?app=1" className="opacity-90 hover:opacity-100 hover:underline">
                Vào phòng học Web
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--inverse-accent)' }}>
            Pháp lý &amp; Minh bạch
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: 'var(--inverse-text)' }}>
            <li>
              <Link href="/chinh-sach-bao-mat" className="opacity-90 hover:opacity-100 hover:underline">
                Chính sách bảo mật
              </Link>
            </li>
            <li>
              <Link href="/dieu-khoan" className="opacity-90 hover:opacity-100 hover:underline">
                Điều khoản sử dụng
              </Link>
            </li>
            <li>
              <Link href="/chinh-sach-hoan-tien" className="opacity-90 hover:opacity-100 hover:underline">
                Thanh toán &amp; Hoàn tiền
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--inverse-accent)' }}>
            Chủ thể vận hành &amp; Liên hệ
          </div>
          <ul className="space-y-2 text-xs sm:text-sm" style={{ color: 'var(--inverse-muted)' }}>
            <li>
              <strong style={{ color: 'var(--inverse-text)' }}>Đơn vị vận hành:</strong> {OPERATOR_LEGAL_NAME}
            </li>
            <li>Địa chỉ: {OPERATOR_ADDRESS}</li>
            <li>
              Email hỗ trợ:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="underline hover:opacity-100"
                style={{ color: 'var(--inverse-text)' }}
              >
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
        style={{ borderColor: 'var(--inverse-border)', color: 'var(--inverse-muted)' }}
      >
        <div>© {COPYRIGHT_YEAR} WordNest · Tự học tiếng Anh vững chắc mỗi ngày.</div>
        <div className="text-[11px] opacity-80">
          {OPERATOR_LEGAL_NAME} · {OPERATOR_ADDRESS}
        </div>
      </div>
    </footer>
  );
}
