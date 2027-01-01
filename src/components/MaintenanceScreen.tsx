'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Wrench,
} from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_ZALO_OA } from '@/lib/app-config';
import {
  DEFAULT_MAINTENANCE_CONFIG,
  resolveMaintenanceMessage,
  resolveMaintenanceTitle,
  type MaintenanceModeKind,
  type PublicMaintenanceStatus,
} from '@/lib/maintenance-mode';
import { BrandLogo } from './ui/BrandLogo';

export interface MaintenanceScreenProps {
  initialStatus?: Partial<PublicMaintenanceStatus> | null;
  examDraftSaved?: boolean;
  onRecovered?: () => void;
}

const AUTO_POLL_INTERVAL_MS = 30_000;
const MANUAL_CHECK_COOLDOWN_SEC = 5;

function formatEstimatedTimeVi(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function formatCountdownVi(remainingMs: number): string {
  if (remainingMs <= 0) return 'Sắp mở lại trong giây lát';
  const totalSec = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) {
    return `Còn khoảng ${hours} giờ ${minutes} phút`;
  }
  if (minutes > 0) {
    return `Còn khoảng ${minutes} phút ${String(seconds).padStart(2, '0')} giây`;
  }
  return `Còn khoảng ${seconds} giây`;
}

function subscribeThemeChange(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => {};
  }
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'class'],
  });
  return () => observer.disconnect();
}

function getClientIsDarkSnapshot(): boolean {
  if (typeof document === 'undefined') return false;
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark') return true;
  if (attr === 'light') return false;
  return document.documentElement.classList.contains('dark');
}

function getServerIsDarkSnapshot(): boolean {
  return false;
}

export function MaintenanceScreen({
  initialStatus,
  examDraftSaved = false,
  onRecovered,
}: MaintenanceScreenProps) {
  const router = useRouter();
  const [status, setStatus] = useState<PublicMaintenanceStatus>(() => {
    const mode: MaintenanceModeKind =
      initialStatus?.mode === 'updating' ? 'updating' : 'maintenance';
    const title = resolveMaintenanceTitle({
      mode,
      title: initialStatus?.title || '',
    });
    const message = resolveMaintenanceMessage({
      mode,
      message: initialStatus?.message || DEFAULT_MAINTENANCE_CONFIG.message,
    });
    return {
      enabled: initialStatus?.enabled ?? true,
      mode,
      title,
      message,
      estimatedEndAt: initialStatus?.estimatedEndAt ?? null,
      startsAt: initialStatus?.startsAt ?? null,
      active: initialStatus?.active ?? true,
      upcoming: initialStatus?.upcoming ?? false,
    };
  });

  const [checking, setChecking] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [recovered, setRecovered] = useState(false);
  const [lastCheckedNote, setLastCheckedNote] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isDark = useSyncExternalStore(
    subscribeThemeChange,
    getClientIsDarkSnapshot,
    getServerIsDarkSnapshot
  );

  const onRecoveredRef = useRef(onRecovered);
  useEffect(() => {
    onRecoveredRef.current = onRecovered;
  }, [onRecovered]);

  const handleToggleTheme = useCallback(() => {
    if (typeof document === 'undefined') return;
    const nextDark = !getClientIsDarkSnapshot();
    const nextTheme = nextDark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', nextTheme);
    document.documentElement.classList.toggle('dark', nextDark);
  }, []);

  // Soft 1-second clock tick for countdown when estimatedEndAt is present
  useEffect(() => {
    if (!status.estimatedEndAt) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => window.clearInterval(id);
  }, [status.estimatedEndAt]);

  // Cooldown timer for manual check button (5s)
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1_000);
    return () => window.clearInterval(id);
  }, [cooldownSec]);

  const checkSystemStatus = useCallback(
    async (source: 'manual' | 'auto') => {
      if (source === 'manual') {
        setChecking(true);
        setCooldownSec(MANUAL_CHECK_COOLDOWN_SEC);
      }
      try {
        const res = await fetch('/api/system-status', { cache: 'no-store' });
        if (!res.ok) {
          if (source === 'manual') {
            setLastCheckedNote('Hệ thống vẫn đang trong quá trình cập nhật, bạn vui lòng chờ thêm chút nhé.');
          }
          return;
        }
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          maintenanceMode?: Partial<PublicMaintenanceStatus>;
        } | null;
        const mm = data?.maintenanceMode;
        if (!mm) return;

        const isStillActive = mm.active ?? Boolean(mm.enabled);
        if (!isStillActive) {
          setRecovered(true);
          setLastCheckedNote('WordNest đã sẵn sàng! Đang đưa bạn trở lại bàn học...');
          window.setTimeout(() => {
            if (onRecoveredRef.current) {
              onRecoveredRef.current();
            } else {
              router.replace('/');
            }
          }, 600);
          return;
        }

        const nextMode: MaintenanceModeKind =
          mm.mode === 'updating' ? 'updating' : 'maintenance';
        setStatus({
          enabled: Boolean(mm.enabled),
          mode: nextMode,
          title: resolveMaintenanceTitle({ mode: nextMode, title: mm.title || '' }),
          message: resolveMaintenanceMessage({
            mode: nextMode,
            message: mm.message || '',
          }),
          estimatedEndAt: mm.estimatedEndAt ?? null,
          startsAt: mm.startsAt ?? null,
          active: true,
          upcoming: Boolean(mm.upcoming),
        });
        if (source === 'manual') {
          setLastCheckedNote('Đã kiểm tra — hệ thống vẫn đang hoàn tất những bước cuối.');
        }
      } catch {
        if (source === 'manual') {
          setLastCheckedNote('Chưa kết nối lại được với máy chủ. Hệ thống sẽ tự kiểm tra lại sau ít giây.');
        }
      } finally {
        if (source === 'manual') {
          setChecking(false);
        }
      }
    },
    [router]
  );

  // Automatic background recovery polling every 30s while visible
  useEffect(() => {
    if (recovered) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkSystemStatus('auto');
      }
    }, AUTO_POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkSystemStatus('auto');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [recovered, checkSystemStatus]);

  const isUpdating = status.mode === 'updating';
  const accentPalette = useMemo(
    () =>
      isUpdating
        ? {
            badgeBg: 'var(--green-soft)',
            badgeText: 'var(--green-text)',
            badgeBorder: 'rgba(22, 163, 74, 0.25)',
            badgeLabel: 'Đang nâng cấp phiên bản mới',
          }
        : {
            badgeBg: 'var(--amber-soft)',
            badgeText: 'var(--amber-text)',
            badgeBorder: 'rgba(217, 119, 6, 0.28)',
            badgeLabel: 'Đang bảo trì hệ thống',
          },
    [isUpdating]
  );

  const etaFormatted = formatEstimatedTimeVi(status.estimatedEndAt);
  const etaRemainingMs = status.estimatedEndAt
    ? Date.parse(status.estimatedEndAt) - nowMs
    : null;

  return (
    <div
      data-testid="maintenance-screen"
      data-maintenance-mode={status.mode}
      className="min-h-dvh w-full flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-10 overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top Bar: BrandLogo + Subtle Theme Toggle */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between gap-3">
        <BrandLogo size="md" subtitle="Nền tảng tự học TOEIC thực chiến" />
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          title={isDark ? 'Giao diện sáng' : 'Giao diện tối'}
          className="h-9 w-9 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-85 shrink-0"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Card */}
      <main className="w-full max-w-xl mx-auto my-8">
        <section
          aria-live="polite"
          className="rounded-3xl border p-6 sm:p-8 shadow-sm space-y-6"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          {/* Status Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: accentPalette.badgeBg,
                borderColor: accentPalette.badgeBorder,
                color: accentPalette.badgeText,
              }}
            >
              {isUpdating ? (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Wrench className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{accentPalette.badgeLabel}</span>
            </span>

            {recovered && (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-4 h-4" />
                Đã sẵn sàng
              </span>
            )}
          </div>

          {/* Title & Description */}
          <div className="space-y-2.5">
            <h1 className="font-serif-display font-bold text-2xl sm:text-[1.75rem] leading-snug tracking-tight">
              {status.title}
            </h1>
            <p
              className="text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--text2)' }}
            >
              {status.message}
            </p>
          </div>

          {/* Estimated Reopen Countdown */}
          {etaFormatted && (
            <div
              className="rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                <Clock
                  className="w-4 h-4 shrink-0"
                  style={{ color: accentPalette.badgeText }}
                />
                <span>
                  Dự kiến mở lại:{' '}
                  <strong style={{ color: 'var(--text)' }}>{etaFormatted}</strong>
                </span>
              </div>
              {etaRemainingMs !== null && Number.isFinite(etaRemainingMs) && (
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: accentPalette.badgeText }}
                >
                  {formatCountdownVi(etaRemainingMs)}
                </span>
              )}
            </div>
          )}

          {/* 100% Data Safety Reassurance Box */}
          <div
            className="rounded-2xl border px-4 py-3.5 flex items-start gap-3"
            style={{
              backgroundColor: 'var(--green-soft)',
              borderColor: 'rgba(22, 163, 74, 0.22)',
              color: 'var(--green-text)',
            }}
          >
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-[13px] leading-relaxed space-y-1">
              <div className="font-semibold">
                Dữ liệu học tập của bạn được bảo toàn 100%
              </div>
              {examDraftSaved && (
                <p className="font-medium">
                  Bài thi bạn đang làm dở đã được tự động lưu nháp an toàn trên thiết bị. Khi
                  WordNest mở lại, bạn có thể tiếp tục ngay từ câu đang làm.
                </p>
              )}
              <p className="opacity-90">
                Toàn bộ sổ từ vựng FSRS, chuỗi ngày học, lộ trình và lịch sử luyện đề đều an toàn
                trên hệ thống.
              </p>
            </div>
          </div>

          {/* Primary Action: Check Again Now */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="maintenance-check-now-btn"
              disabled={checking || cooldownSec > 0 || recovered}
              onClick={() => void checkSystemStatus('manual')}
              className="w-full h-11 rounded-2xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-55 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <RefreshCw
                className={`w-4 h-4 ${checking ? 'motion-safe:animate-spin' : ''}`}
              />
              {recovered
                ? 'Đang mở lại WordNest...'
                : checking
                  ? 'Đang kiểm tra trạng thái...'
                  : cooldownSec > 0
                    ? `Kiểm tra lại sau ${cooldownSec}s`
                    : 'Kiểm tra lại ngay'}
            </button>
            <p
              className="text-[11px] sm:text-xs text-center"
              style={{ color: 'var(--text3)' }}
            >
              {lastCheckedNote ||
                'Trang sẽ tự động kiểm tra mỗi 30 giây và đưa bạn trở lại ngay khi hoàn tất.'}
            </p>
          </div>
        </section>
      </main>

      {/* Support Footer + Discreet Admin Link */}
      <footer
        className="w-full max-w-xl mx-auto pt-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex items-center gap-1.5 hover:underline"
            style={{ color: 'var(--text2)' }}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>{SUPPORT_EMAIL}</span>
          </a>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{SUPPORT_ZALO_OA}</span>
          </span>
        </div>
        <Link
          href="/admin"
          data-testid="maintenance-admin-link"
          className="text-[11px] opacity-70 hover:opacity-100 hover:underline self-start sm:self-auto shrink-0"
          style={{ color: 'var(--text3)' }}
        >
          Quản trị viên
        </Link>
      </footer>
    </div>
  );
}
