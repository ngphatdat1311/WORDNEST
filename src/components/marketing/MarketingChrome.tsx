'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo, Button, ButtonLink } from '@/components/ui';
import {
  COPYRIGHT_YEAR,
  MOIT_NOTIFICATION_URL,
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  OPERATOR_LICENSE_INFO,
  OPERATOR_REPRESENTATIVE,
  OPERATOR_TAX_ID,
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
  { href: '/tinh-diem-toeic', label: 'Tính điểm TOEIC' },
  { href: '/tai-ung-dung', label: 'Tải ứng dụng' },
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
          <Button
            type="button"
            variant="secondary"
            size="icon"
            data-testid="public-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
            title={theme === 'light' ? 'Đổi giao diện tối' : 'Đổi giao diện sáng'}
            className="shrink-0"
            style={{
              backgroundColor: 'var(--bg)',
              color: 'var(--accent-text)',
            }}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </Button>

          <ButtonLink
            href="/?app=1"
            variant="primary"
            size="md"
            data-testid="public-header-cta"
            className="group px-3 sm:px-4 text-xs sm:text-sm"
            rightIcon={
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            }
          >
            <span>Vào học ngay</span>
          </ButtonLink>

          <Button
            type="button"
            variant={mobileMenuOpen ? 'soft' : 'secondary'}
            size="icon"
            data-testid="public-mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden shrink-0"
            style={
              mobileMenuOpen
                ? { borderColor: 'var(--accent)' }
                : { backgroundColor: 'var(--bg)' }
            }
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>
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
  const hasSafeMoitUrl = /^https?:\/\//i.test(MOIT_NOTIFICATION_URL);
  const [stickyCtaDismissed, setStickyCtaDismissed] = useState(false);

  return (
    <>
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
            Hệ sinh thái tự học tiếng Anh gọn gàng cho sinh viên &amp; người đi làm Việt Nam: Hành trình 6 Chặng, 14 Bộ Đề Thực Chiến TOEIC (2.800 câu), 2.000+ từ vựng, Nghe chép, Lớp học và gia sư 1-1 Cô My.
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
              <Link href="/tinh-diem-toeic" className="opacity-90 hover:opacity-100 hover:underline">
                Tính điểm TOEIC
              </Link>
            </li>
            <li>
              <Link href="/kien-thuc" className="opacity-90 hover:opacity-100 hover:underline">
                Kiến thức TOEIC
              </Link>
            </li>
            <li>
              <Link href="/huong-dan" className="opacity-90 hover:opacity-100 hover:underline">
                Hướng dẫn 3 phút
              </Link>
            </li>
            <li>
              <Link href="/tai-ung-dung" className="opacity-90 hover:opacity-100 hover:underline">
                Tải ứng dụng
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
            <li>
              <Link href="/giay-phep" className="opacity-90 hover:opacity-100 hover:underline">
                Giấy phép &amp; Bản quyền OSS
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
            <li>MST / ĐKKD: {OPERATOR_TAX_ID || OPERATOR_LICENSE_INFO || 'Đang cập nhật'}</li>
            {OPERATOR_TAX_ID && OPERATOR_LICENSE_INFO && (
              <li>Giấy phép / ĐKKD: {OPERATOR_LICENSE_INFO}</li>
            )}
            <li>Người đại diện: {OPERATOR_REPRESENTATIVE || 'Đang cập nhật'}</li>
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
            {hasSafeMoitUrl && (
              <li>
                <a
                  href={MOIT_NOTIFICATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:opacity-100"
                  style={{ color: 'var(--inverse-accent)' }}
                >
                  Đã thông báo Bộ Công Thương ↗
                </a>
              </li>
            )}
            <li>Hợp tác CLB &amp; Lớp học: {SITE_DOMAIN}</li>
          </ul>
        </div>
      </div>

      <div
        className={`border-t pt-5 px-4 text-center text-xs space-y-1.5 ${
          stickyCtaDismissed ? 'pb-5' : 'pb-24 md:pb-5'
        }`}
        style={{ borderColor: 'var(--inverse-border)', color: 'var(--inverse-muted)' }}
      >
        <div>© {COPYRIGHT_YEAR} WordNest · Tự học tiếng Anh vững chắc mỗi ngày.</div>
        <div className="text-[11px] opacity-80">
          {OPERATOR_LEGAL_NAME} · {OPERATOR_ADDRESS}
        </div>
        <div className="text-[11px] opacity-75 max-w-3xl mx-auto">
          TOEIC® là nhãn hiệu đã đăng ký của ETS; IELTS® thuộc British Council, IDP và Cambridge. WordNest là nền tảng luyện thi độc lập.
        </div>
      </div>
    </footer>

    {!stickyCtaDismissed && (
      <div
        data-testid="public-sticky-mobile-cta"
        role="region"
        aria-label="Hành động nhanh"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md shadow-[0_-4px_18px_rgba(0,0,0,0.08)]"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 96%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-lg mx-auto flex items-center gap-2">
          <Link
            href="/?app=1"
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-opacity active:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Học thử miễn phí</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
          <Link
            href="/bang-gia"
            className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center shrink-0 transition-colors active:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--text)',
            }}
          >
            Xem bảng giá
          </Link>
          <button
            type="button"
            data-testid="public-sticky-mobile-cta-close"
            onClick={() => setStickyCtaDismissed(true)}
            aria-label="Đóng thanh kêu gọi hành động"
            className="min-w-[36px] min-h-[36px] rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text3)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    )}
    </>
  );
}
