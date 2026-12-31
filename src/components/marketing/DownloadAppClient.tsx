'use client';

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowDownToLine,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Focus,
  Laptop,
  Monitor,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  Terminal,
  Zap,
  CloudCog,
  MoreVertical,
  PlusSquare,
} from 'lucide-react';
import { GITHUB_RELEASES_LATEST_URL } from '@/lib/app-config';
import { parseReleaseNotes } from '@/lib/release-notes';

type DetectedOs = 'windows' | 'macos' | 'linux' | 'ios' | 'android' | 'unknown';
type DesktopOs = 'windows' | 'macos' | 'linux';

interface ReleaseAsset {
  name: string;
  url: string;
  size: number;
}

interface UpdatePayload {
  currentVersion?: string;
  latestVersion?: string;
  releaseName?: string;
  releaseDate?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  assets?: ReleaseAsset[];
  offline?: boolean;
  error?: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const OS_LABELS: Record<DetectedOs, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  ios: 'iPhone / iPad',
  android: 'Android',
  unknown: 'Thiết bị của bạn',
};

const TECHNICAL_JARGON_RE =
  /\b(byok|d1|r2|wrangler|eslint|tsc|typecheck|ci\/cd|github actions|webhook|hmac|csrf|rbac|oauth|api route|endpoint|refactor|lint|playwright|e2e|unit test|migration|schema|sqlite|cloudflare worker|next\.js|react \d+|bundle|chunk|ssr|csr|hydration|payload|json-ld|semver|sha-?256|stdout|stderr)\b/i;

const FILE_PATH_RE = /(?:src\/|scripts\/|public\/|cloudflare\/|docs\/|\.[jt]sx?\b|\.mjs\b|\.sql\b)/i;

const FALLBACK_HIGHLIGHTS: Array<{ title: string; text: string }> = [
  {
    title: 'Mở đề và chuyển màn hình mượt hơn',
    text: 'Tối ưu tốc độ tải giao diện và kho Đề Thực Chiến giúp vào bài thi nhanh, thao tác nhẹ nhàng trên cả máy tính cấu hình vừa.',
  },
  {
    title: 'Đồng bộ tiến độ học tự động',
    text: 'Lịch sử làm bài, Sổ từ vựng ôn tập và chuỗi ngày học được giữ liền mạch khi bạn đổi qua lại giữa điện thoại và máy tính.',
  },
  {
    title: 'Cập nhật kho đề gọn nhẹ',
    text: 'Nhận ngay các bộ đề và bản cải thiện nội dung mới mà không cần cài lại ứng dụng từ đầu.',
  },
];

function detectClientOs(): DetectedOs {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent || '';
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    '';

  if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) return 'android';
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return 'windows';
  if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)) return 'macos';
  if (/Linux|X11/i.test(platform) || /Linux/i.test(ua)) return 'linux';
  return 'unknown';
}

function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return '';
  const mb = size / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = size / 1024;
  return `${Math.round(kb)} KB`;
}

function formatViDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function matchAssetForOs(assets: ReleaseAsset[], os: DesktopOs): ReleaseAsset | null {
  if (!assets.length) return null;
  const lower = assets.map((a) => ({ asset: a, name: a.name.toLowerCase() }));

  if (os === 'windows') {
    return (
      lower.find((x) => x.name.endsWith('.exe') && /setup|install/i.test(x.name))?.asset ||
      lower.find((x) => x.name.endsWith('.exe'))?.asset ||
      lower.find((x) => x.name.endsWith('.msi'))?.asset ||
      lower.find((x) => x.name.endsWith('.zip') && /win/i.test(x.name))?.asset ||
      null
    );
  }

  if (os === 'macos') {
    return (
      lower.find((x) => x.name.endsWith('.dmg'))?.asset ||
      lower.find((x) => x.name.endsWith('.pkg'))?.asset ||
      lower.find((x) => x.name.endsWith('.zip') && /mac|darwin|arm64|universal/i.test(x.name))?.asset ||
      null
    );
  }

  return (
    lower.find((x) => x.name.endsWith('.appimage'))?.asset ||
    lower.find((x) => x.name.endsWith('.deb'))?.asset ||
    lower.find((x) => x.name.endsWith('.rpm'))?.asset ||
    null
  );
}

function extractFriendlyHighlights(markdown?: string): Array<{ title?: string; text: string }> {
  if (!markdown?.trim()) return [];
  const sections = parseReleaseNotes(markdown);
  const collected: Array<{ title?: string; text: string }> = [];

  for (const section of sections) {
    for (const item of section.items) {
      const combined = `${item.title || ''} ${item.text}`.trim();
      if (!combined) continue;
      if (TECHNICAL_JARGON_RE.test(combined) || FILE_PATH_RE.test(combined)) continue;
      const cleanText = item.text
        .replace(/\(#\d+\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleanText.length < 12) continue;
      collected.push({
        title: item.title?.trim() || undefined,
        text: cleanText,
      });
      if (collected.length >= 5) return collected;
    }
  }
  return collected;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getServerOs(): DetectedOs {
  return 'unknown';
}

function getIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getServerStandalone(): boolean {
  return false;
}

export function DownloadAppClient({ initialVersion }: { initialVersion: string }) {
  const detectedOs = useSyncExternalStore(subscribeNoop, detectClientOs, getServerOs);
  const standaloneMode = useSyncExternalStore(subscribeNoop, getIsStandalone, getServerStandalone);
  const [updateInfo, setUpdateInfo] = useState<UpdatePayload>({
    currentVersion: initialVersion,
    latestVersion: initialVersion,
    releaseUrl: GITHUB_RELEASES_LATEST_URL,
    assets: [],
  });
  const [checking, setChecking] = useState(false);
  const [checkedAtLabel, setCheckedAtLabel] = useState<string>('');
  const [checkError, setCheckError] = useState<string>('');
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedJustNow, setInstalledJustNow] = useState(false);
  const [installingPwa, setInstallingPwa] = useState(false);
  const isInstalledPwa = standaloneMode || installedJustNow;

  const fetchLatestRelease = useCallback(async (force = false) => {
    setChecking(true);
    setCheckError('');
    try {
      const res = await fetch(force ? '/api/updates?force=1' : '/api/updates', {
        cache: force ? 'no-store' : 'default',
      });
      const data = (await res.json()) as UpdatePayload;
      if (!res.ok) {
        setCheckError(data.error || 'Chưa kiểm tra được bản mới lúc này. Bạn vẫn có thể tải từ trang phát hành.');
        return;
      }
      setUpdateInfo((prev) => ({
        ...prev,
        ...data,
        assets: Array.isArray(data.assets) ? data.assets : prev.assets || [],
        releaseUrl: data.releaseUrl || prev.releaseUrl || GITHUB_RELEASES_LATEST_URL,
      }));
      const now = new Date();
      setCheckedAtLabel(
        now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      if (force) {
        setCheckError('Mạng đang chập chờn nên chưa kiểm tra được bản mới. Vui lòng thử lại sau vài giây.');
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch('/api/updates', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UpdatePayload | null) => {
        if (!active || !data) return;
        setUpdateInfo((prev) => ({
          ...prev,
          ...data,
          assets: Array.isArray(data.assets) ? data.assets : prev.assets || [],
          releaseUrl: data.releaseUrl || prev.releaseUrl || GITHUB_RELEASES_LATEST_URL,
        }));
      })
      .catch(() => {
        // Silent background fetch failure; user still has safe fallback release URL
      });

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalledJustNow(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    setInstallingPwa(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalledJustNow(true);
      }
      setDeferredPrompt(null);
    } finally {
      setInstallingPwa(false);
    }
  };

  const versionDisplay = `v${(updateInfo.latestVersion || updateInfo.currentVersion || initialVersion).replace(/^v/i, '')}`;
  const releaseDateDisplay = formatViDate(updateInfo.releaseDate);
  const safeReleaseUrl = updateInfo.releaseUrl || GITHUB_RELEASES_LATEST_URL;
  const assets = useMemo(() => updateInfo.assets || [], [updateInfo.assets]);

  const desktopPlatforms = useMemo(() => {
    const winAsset = matchAssetForOs(assets, 'windows');
    const macAsset = matchAssetForOs(assets, 'macos');
    const linuxAsset = matchAssetForOs(assets, 'linux');

    return [
      {
        id: 'windows' as const,
        name: 'Windows',
        subtitle: 'Windows 10 / 11 (64-bit)',
        formatLabel: winAsset ? winAsset.name.split('.').pop()?.toUpperCase() || 'EXE' : '.EXE',
        sizeLabel: winAsset ? formatBytes(winAsset.size) : '',
        href: winAsset ? winAsset.url : safeReleaseUrl,
        isDirectFile: Boolean(winAsset),
        testId: 'download-btn-windows',
        icon: Monitor,
      },
      {
        id: 'macos' as const,
        name: 'macOS',
        subtitle: 'Apple Silicon (M1–M4) & Intel',
        formatLabel: macAsset ? macAsset.name.split('.').pop()?.toUpperCase() || 'DMG' : '.DMG',
        sizeLabel: macAsset ? formatBytes(macAsset.size) : '',
        href: macAsset ? macAsset.url : safeReleaseUrl,
        isDirectFile: Boolean(macAsset),
        testId: 'download-btn-macos',
        icon: Laptop,
      },
      {
        id: 'linux' as const,
        name: 'Linux',
        subtitle: 'Ubuntu, Fedora, Debian...',
        formatLabel: linuxAsset ? linuxAsset.name.split('.').pop()?.toUpperCase() || 'AppImage' : '.AppImage / .deb',
        sizeLabel: linuxAsset ? formatBytes(linuxAsset.size) : '',
        href: linuxAsset ? linuxAsset.url : safeReleaseUrl,
        isDirectFile: Boolean(linuxAsset),
        testId: 'download-btn-linux',
        icon: Terminal,
      },
    ];
  }, [assets, safeReleaseUrl]);

  const recommendedDesktop = useMemo(() => {
    if (detectedOs === 'windows' || detectedOs === 'macos' || detectedOs === 'linux') {
      return desktopPlatforms.find((p) => p.id === detectedOs) || desktopPlatforms[0];
    }
    return desktopPlatforms[0];
  }, [detectedOs, desktopPlatforms]);

  const highlights = useMemo(() => {
    const parsed = extractFriendlyHighlights(updateInfo.releaseNotes);
    return parsed.length > 0 ? parsed : FALLBACK_HIGHLIGHTS;
  }, [updateInfo.releaseNotes]);

  const isMobileDetected = detectedOs === 'ios' || detectedOs === 'android';

  return (
    <div className="space-y-12">
      {/* Hero with automatic OS detection */}
      <section
        className="rounded-3xl p-6 sm:p-8 lg:p-10 border relative overflow-hidden"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--zone-border, var(--border))',
                  color: 'var(--accent-text)',
                }}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span>Phiên bản mới nhất {versionDisplay}</span>
                {releaseDateDisplay && (
                  <span className="opacity-75 font-medium">· {releaseDateDisplay}</span>
                )}
              </span>

              {detectedOs !== 'unknown' && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                  <span>Đã nhận diện: {OS_LABELS[detectedOs]}</span>
                </span>
              )}
            </div>

            <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
              Tải ứng dụng WordNest về máy tính &amp; điện thoại
            </h1>

            <p className="text-sm sm:text-base leading-relaxed max-w-2xl" style={{ color: 'var(--text2)' }}>
              Cài WordNest để mở học chỉ với 1 chạm, luyện Đề Thực Chiến tập trung không bị xao nhãng bởi tab trình duyệt,
              và tự động đồng bộ toàn bộ từ vựng cùng tiến độ học giữa điện thoại và máy tính.
            </p>

            {/* Primary contextual CTA */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isMobileDetected ? (
                deferredPrompt ? (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    disabled={installingPwa}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>{installingPwa ? 'Đang mở hộp thoại cài đặt...' : 'Cài ngay vào màn hình chính'}</span>
                  </button>
                ) : (
                  <a
                    href="#cai-tren-dien-thoai"
                    className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Xem cách cài trên {OS_LABELS[detectedOs]} (0MB)</span>
                  </a>
                )
              ) : (
                <a
                  href={recommendedDesktop.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {recommendedDesktop.isDirectFile
                      ? `Tải cho ${recommendedDesktop.name} (${recommendedDesktop.formatLabel})`
                      : `Tải bản ${recommendedDesktop.name} (${versionDisplay})`}
                  </span>
                </a>
              )}

              <Link
                href="/?app=1"
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                <span>Hoặc học ngay trên Web</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {!isMobileDetected && !recommendedDesktop.isDirectFile && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                Bản phát hành mới nhất đang mở tại trang tải chính thức để bạn chọn đúng bộ cài cho máy.
              </p>
            )}
          </div>

          {/* Right side summary card */}
          <div
            className="lg:col-span-5 rounded-2xl p-5 sm:p-6 border space-y-4"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
                Tương thích mọi thiết bị
              </span>
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Miễn phí tải về
              </span>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <Monitor className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div>
                  <div className="font-semibold">Máy tính (Windows, macOS, Linux)</div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                    Cửa sổ ứng dụng riêng, hỗ trợ làm đề Listening &amp; Reading tập trung và phím tắt nhanh.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Smartphone className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div>
                  <div className="font-semibold">Điện thoại (iPhone &amp; Android)</div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                    Cài trực tiếp 0MB vào màn hình chính, không cần qua kho ứng dụng, mở toàn màn hình cực nhẹ.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CloudCog className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div>
                  <div className="font-semibold">Một tài khoản · Đồng bộ liền mạch</div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                    Đang ôn từ vựng trên xe buýt bằng điện thoại, về nhà mở máy tính học tiếp ngay lập tức.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Desktop Downloads Section (3 Cards) */}
      <section aria-labelledby="desktop-download-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 id="desktop-download-heading" className="font-serif-display text-2xl sm:text-3xl font-bold">
              Tải cho Máy tính
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
              Chọn đúng hệ điều hành máy bạn. Phiên bản hiện tại: <strong>{versionDisplay}</strong>
              {releaseDateDisplay ? ` (phát hành ${releaseDateDisplay})` : ''}.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5">
            <button
              type="button"
              data-testid="btn-check-latest-download"
              onClick={() => void fetchLatestRelease(true)}
              disabled={checking}
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 transition-colors hover:opacity-85 disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border2)',
                color: 'var(--text)',
              }}
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Đang kiểm tra...' : 'Kiểm tra bản mới nhất'}</span>
            </button>
            {checkedAtLabel && !checkError && (
              <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Đã cập nhật lúc {checkedAtLabel}
              </span>
            )}
            {checkError && (
              <span className="text-[11px]" style={{ color: 'var(--accent-text)' }}>
                {checkError}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {desktopPlatforms.map((platform) => {
            const Icon = platform.icon;
            const isRecommended = detectedOs === platform.id;
            return (
              <article
                key={platform.id}
                className="bg-warm-card rounded-2xl p-5 sm:p-6 border flex flex-col justify-between gap-5 transition-colors"
                style={{
                  borderColor: isRecommended ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="w-11 h-11 rounded-2xl inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isRecommended ? 'var(--accent)' : 'var(--accent-soft)',
                        color: isRecommended ? '#ffffff' : 'var(--accent-text)',
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    {isRecommended && (
                      <span
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        Khuyên dùng cho máy này
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-lg font-bold">{platform.name}</h3>
                    <p className="text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
                      {platform.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className="px-2.5 py-1 rounded-lg font-semibold border"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      Định dạng: {platform.formatLabel}
                    </span>
                    {platform.sizeLabel && (
                      <span
                        className="px-2.5 py-1 rounded-lg font-medium border tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text3)',
                        }}
                      >
                        {platform.sizeLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <a
                    href={platform.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid={platform.testId}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 ${
                      isRecommended ? 'text-white' : ''
                    }`}
                    style={
                      isRecommended
                        ? { backgroundColor: 'var(--accent)' }
                        : {
                            backgroundColor: 'var(--bg)',
                            border: '1px solid var(--border2)',
                            color: 'var(--text)',
                          }
                    }
                  >
                    {platform.isDirectFile ? (
                      <Download className="w-4 h-4 shrink-0" />
                    ) : (
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {platform.isDirectFile
                        ? `Tải bản ${platform.name}`
                        : `Mở trang tải ${platform.name}`}
                    </span>
                  </a>
                  {!platform.isDirectFile && (
                    <p className="text-[11px] text-center" style={{ color: 'var(--text3)' }}>
                      Mở trang phát hành chính thức của WordNest ({versionDisplay})
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Mobile PWA Install Section */}
      <section
        id="cai-tren-dien-thoai"
        aria-labelledby="mobile-install-heading"
        className="rounded-3xl p-6 sm:p-8 border space-y-6"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Cài trên Điện thoại · 0MB dung lượng · Không cần qua kho ứng dụng</span>
            </div>
            <h2 id="mobile-install-heading" className="font-serif-display text-2xl sm:text-3xl font-bold">
              Thêm WordNest ra màn hình chính iPhone &amp; Android
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              Chỉ mất 10 giây để biến WordNest thành biểu tượng ứng dụng gọn đẹp trên điện thoại, mở toàn màn hình mượt mà và luôn tự cập nhật bản mới nhất.
            </p>
          </div>

          {isInstalledPwa ? (
            <div
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border shrink-0"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--green-text)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Đã cài đặt trên thiết bị này</span>
            </div>
          ) : deferredPrompt ? (
            <button
              type="button"
              data-testid="btn-pwa-install"
              onClick={handleInstallPwa}
              disabled={installingPwa}
              className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60 shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span>{installingPwa ? 'Đang cài đặt...' : 'Cài ngay vào màn hình chính'}</span>
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* iPhone / iPad Guide */}
          <div
            className="rounded-2xl p-5 border space-y-4"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: detectedOs === 'ios' ? 'var(--accent)' : 'var(--border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">iPhone &amp; iPad (Safari)</h3>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                3 bước · 10 giây
              </span>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  1
                </span>
                <span>
                  Mở trang <strong style={{ color: 'var(--text)' }}>wordnest.io.vn</strong> bằng trình duyệt{' '}
                  <strong style={{ color: 'var(--text)' }}>Safari</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Chạm nút <strong style={{ color: 'var(--text)' }}>Chia sẻ</strong>
                  <Share className="w-3.5 h-3.5 inline" style={{ color: 'var(--accent-text)' }} />
                  ở thanh công cụ phía dưới màn hình.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  3
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Cuộn xuống chọn <strong style={{ color: 'var(--text)' }}>Thêm vào Màn hình chính</strong>
                  <PlusSquare className="w-3.5 h-3.5 inline" style={{ color: 'var(--accent-text)' }} />
                  rồi bấm <strong style={{ color: 'var(--text)' }}>Thêm</strong>.
                </span>
              </li>
            </ol>
          </div>

          {/* Android Guide */}
          <div
            className="rounded-2xl p-5 border space-y-4"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: detectedOs === 'android' ? 'var(--accent)' : 'var(--border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">Android (Chrome / Edge)</h3>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                3 bước · 1 chạm
              </span>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  1
                </span>
                <span>
                  Mở <strong style={{ color: 'var(--text)' }}>wordnest.io.vn</strong> bằng{' '}
                  <strong style={{ color: 'var(--text)' }}>Chrome</strong> hoặc{' '}
                  <strong style={{ color: 'var(--text)' }}>Edge</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Chạm nút <strong style={{ color: 'var(--text)' }}>Menu 3 chấm</strong>
                  <MoreVertical className="w-3.5 h-3.5 inline" style={{ color: 'var(--accent-text)' }} />
                  ở góc trên bên phải trình duyệt.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span
                  className="w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  3
                </span>
                <span>
                  Chọn <strong style={{ color: 'var(--text)' }}>Cài đặt ứng dụng</strong> (hoặc{' '}
                  <strong style={{ color: 'var(--text)' }}>Thêm vào màn hình chính</strong>) và xác nhận.
                </span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* What's New + 3 Reasons Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* What's New */}
        <div
          className="lg:col-span-6 bg-warm-card rounded-2xl p-5 sm:p-6 border space-y-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
              <span>Bản mới có gì nổi bật?</span>
            </h2>
            <span
              className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              {versionDisplay}
            </span>
          </div>

          <ul className="space-y-3">
            {highlights.map((item, idx) => (
              <li
                key={`${item.title || item.text}-${idx}`}
                className="rounded-xl p-3.5 border flex items-start gap-3"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                }}
              >
                <CheckCircle2
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{ color: 'var(--green-text)' }}
                />
                <div className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {item.title && (
                    <strong className="block mb-0.5" style={{ color: 'var(--text)' }}>
                      {item.title}
                    </strong>
                  )}
                  <span>{item.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* 3 Reasons to Install */}
        <div
          className="lg:col-span-6 bg-warm-card rounded-2xl p-5 sm:p-6 border space-y-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold">
              3 lý do nên cài WordNest về máy
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
              Giữ nhịp học đều đặn mỗi ngày mà không tốn công tìm lại trình duyệt.
            </p>
          </div>

          <div className="space-y-3">
            <div
              className="rounded-xl p-4 border flex items-start gap-3.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Zap className="w-4 h-4" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold">Mở học nhanh 1 chạm</h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Ghim sẵn trên thanh tác vụ máy tính hoặc màn hình chính điện thoại — chạm là vào ngay bài ôn từ vựng hoặc phòng luyện đề.
                </p>
              </div>
            </div>

            <div
              className="rounded-xl p-4 border flex items-start gap-3.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <CloudCog className="w-4 h-4" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold">Đồng bộ tiến độ &amp; từ vựng tự động</h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Mọi từ đã lưu, điểm số bài thi và chuỗi ngày học đều đồng bộ xuyên suốt giữa điện thoại và máy tính bằng cùng một tài khoản.
                </p>
              </div>
            </div>

            <div
              className="rounded-xl p-4 border flex items-start gap-3.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Focus className="w-4 h-4" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold">Làm đề Nghe – Đọc tập trung tối đa</h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Không gian riêng tư, thoáng mắt và không bị xao nhãng bởi hàng chục tab mạng xã hội hay thông báo trình duyệt khi làm đề 120 phút.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
