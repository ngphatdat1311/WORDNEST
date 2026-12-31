/**
 * WordNest Maintenance & Updating Mode — Single Source of Truth (100% Web-Standard)
 *
 * Shared directly between:
 *  - Next.js Proxy (`src/proxy.ts`)
 *  - Next.js Server & API routes (`src/lib/system-config.server.ts`, `/api/system-status`, `/api/admin/system-config`)
 *  - Next.js Client UI (`src/components/MaintenanceScreen.tsx`, `src/components/AppShell.tsx`, `AdminSystemConfigTab.tsx`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/index.ts`, `public-routes.ts`)
 *
 * Strictly uses Web-standard APIs with ZERO `node:*` imports.
 */

export type MaintenanceModeKind = 'maintenance' | 'updating';

export interface MaintenanceConfig {
  enabled: boolean;
  mode: MaintenanceModeKind;
  title: string;
  message: string;
  allowAdminBypass: boolean;
  estimatedEndAt: string | null;
  startsAt: string | null;
}

export interface PublicMaintenanceStatus {
  enabled: boolean;
  mode: MaintenanceModeKind;
  title: string;
  message: string;
  estimatedEndAt: string | null;
  startsAt: string | null;
  active: boolean;
  upcoming: boolean;
}

export type MaintenanceEnvLike =
  | {
      WORDNEST_MAINTENANCE_MODE?: string;
      WORDNEST_MAINTENANCE_MESSAGE?: string;
      WORDNEST_MAINTENANCE_ETA?: string;
      WORDNEST_MAINTENANCE_TITLE?: string;
    }
  | Record<string, string | undefined>;

export const DEFAULT_MAINTENANCE_TITLE_UPDATING = 'WordNest đang nâng cấp phiên bản mới';
export const DEFAULT_MAINTENANCE_TITLE_MAINTENANCE = 'WordNest đang bảo trì hệ thống';

export const DEFAULT_MAINTENANCE_MESSAGE_UPDATING =
  'Hệ thống đang cập nhật tính năng và nội dung học tập mới để phục vụ bạn tốt hơn. Vui lòng quay lại sau ít phút nhé!';

export const DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE =
  'WordNest đang bảo trì nhanh để nâng cấp hệ thống. Vui lòng quay lại sau ít phút nhé!';

export const DEFAULT_MAINTENANCE_CONFIG: MaintenanceConfig = {
  enabled: false,
  mode: 'maintenance',
  title: '',
  message: DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE,
  allowAdminBypass: true,
  estimatedEndAt: null,
  startsAt: null,
};

export function normalizeMaintenanceModeKind(
  raw: unknown,
  fallback: MaintenanceModeKind = 'maintenance'
): MaintenanceModeKind {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (s === 'updating' || s === 'update') return 'updating';
  if (s === 'maintenance') return 'maintenance';
  return fallback;
}

export function normalizeIsoTimestamp(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function resolveMaintenanceTitle(
  config: Pick<MaintenanceConfig, 'mode' | 'title'>
): string {
  const custom = typeof config.title === 'string' ? config.title.trim() : '';
  if (custom) return custom;
  return config.mode === 'updating'
    ? DEFAULT_MAINTENANCE_TITLE_UPDATING
    : DEFAULT_MAINTENANCE_TITLE_MAINTENANCE;
}

export function resolveMaintenanceMessage(
  config: Pick<MaintenanceConfig, 'mode' | 'message'>
): string {
  const custom = typeof config.message === 'string' ? config.message.trim() : '';
  if (custom) return custom;
  return config.mode === 'updating'
    ? DEFAULT_MAINTENANCE_MESSAGE_UPDATING
    : DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE;
}

/**
 * Normalizes raw maintenance configuration with 100% backward compatibility
 * for legacy `{ enabled, message, allowAdminBypass }` snapshots.
 */
export function normalizeMaintenanceConfig(
  raw: unknown,
  fallback: MaintenanceConfig = DEFAULT_MAINTENANCE_CONFIG
): MaintenanceConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const mode = normalizeMaintenanceModeKind(obj.mode, fallback.mode);
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled;

  const title =
    typeof obj.title === 'string'
      ? obj.title.trim().slice(0, 140)
      : fallback.title;

  const message =
    typeof obj.message === 'string' && obj.message.trim()
      ? obj.message.trim().slice(0, 400)
      : fallback.message ||
        (mode === 'updating'
          ? DEFAULT_MAINTENANCE_MESSAGE_UPDATING
          : DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE);

  const estimatedEndAt =
    Object.prototype.hasOwnProperty.call(obj, 'estimatedEndAt')
      ? normalizeIsoTimestamp(obj.estimatedEndAt)
      : fallback.estimatedEndAt;

  const startsAt =
    Object.prototype.hasOwnProperty.call(obj, 'startsAt')
      ? normalizeIsoTimestamp(obj.startsAt)
      : fallback.startsAt;

  return {
    enabled,
    mode,
    title,
    message,
    // Fail-safe invariant: Admin bypass is always enabled so Founder can never lock themselves out.
    allowAdminBypass: true,
    estimatedEndAt,
    startsAt,
  };
}

export interface MaintenanceEnvOverrideResult {
  forced: true;
  mode: MaintenanceModeKind;
  title?: string;
  message?: string;
  estimatedEndAt?: string | null;
}

/**
 * Parses emergency environment kill-switch:
 * - `WORDNEST_MAINTENANCE_MODE=updating|update` -> force updating mode immediately
 * - `WORDNEST_MAINTENANCE_MODE=1|true|on|maintenance` -> force maintenance mode immediately
 * - Anything else (`0`, `false`, `off`, empty, undefined) -> no override
 */
export function parseMaintenanceEnvOverride(
  env: MaintenanceEnvLike | undefined
): MaintenanceEnvOverrideResult | null {
  if (!env) return null;
  const rawMode = String(env.WORDNEST_MAINTENANCE_MODE || '')
    .trim()
    .toLowerCase();
  if (!rawMode || rawMode === '0' || rawMode === 'false' || rawMode === 'off') {
    return null;
  }

  let mode: MaintenanceModeKind | null = null;
  if (rawMode === 'updating' || rawMode === 'update') {
    mode = 'updating';
  } else if (rawMode === '1' || rawMode === 'true' || rawMode === 'on' || rawMode === 'maintenance') {
    mode = 'maintenance';
  }
  if (!mode) return null;

  const customTitle = String(env.WORDNEST_MAINTENANCE_TITLE || '').trim().slice(0, 140);
  const customMessage = String(env.WORDNEST_MAINTENANCE_MESSAGE || '').trim().slice(0, 400);
  const customEta = normalizeIsoTimestamp(env.WORDNEST_MAINTENANCE_ETA);

  return {
    forced: true,
    mode,
    ...(customTitle ? { title: customTitle } : {}),
    ...(customMessage ? { message: customMessage } : {}),
    ...(customEta ? { estimatedEndAt: customEta } : {}),
  };
}

/**
 * Applies emergency env kill-switch over stored maintenance configuration.
 * Env kill-switch takes immediate effect (`startsAt: null`, `enabled: true`).
 */
export function applyMaintenanceEnvOverride(
  base: MaintenanceConfig,
  env: MaintenanceEnvLike | undefined
): MaintenanceConfig {
  const override = parseMaintenanceEnvOverride(env);
  if (!override) return base;

  const defaultMessageForMode =
    override.mode === 'updating'
      ? DEFAULT_MAINTENANCE_MESSAGE_UPDATING
      : DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE;

  return {
    enabled: true,
    mode: override.mode,
    title: override.title ?? base.title,
    message: override.message ?? (base.enabled ? base.message : defaultMessageForMode),
    allowAdminBypass: true,
    estimatedEndAt:
      override.estimatedEndAt !== undefined ? override.estimatedEndAt : base.estimatedEndAt,
    startsAt: null,
  };
}

/**
 * Returns true if maintenance/updating lockout is currently in effect.
 * If `startsAt` is in the future, returns false (grace/countdown period).
 */
export function isMaintenanceActiveNow(
  config: Pick<MaintenanceConfig, 'enabled' | 'startsAt'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!config || !config.enabled) return false;
  if (config.startsAt) {
    const startMs = Date.parse(config.startsAt);
    if (Number.isFinite(startMs) && startMs > nowMs) {
      return false;
    }
  }
  return true;
}

/**
 * Returns true if maintenance is enabled and scheduled to begin in the future (`startsAt > now`).
 */
export function isMaintenanceScheduledUpcoming(
  config: Pick<MaintenanceConfig, 'enabled' | 'startsAt'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!config || !config.enabled || !config.startsAt) return false;
  const startMs = Date.parse(config.startsAt);
  return Number.isFinite(startMs) && startMs > nowMs;
}

/**
 * Projects strictly non-sensitive public maintenance status fields.
 * NEVER exposes `allowAdminBypass` or internal metadata.
 */
export function toPublicMaintenanceStatus(
  config: MaintenanceConfig,
  nowMs: number = Date.now()
): PublicMaintenanceStatus {
  const active = isMaintenanceActiveNow(config, nowMs);
  const upcoming = isMaintenanceScheduledUpcoming(config, nowMs);
  return {
    enabled: Boolean(config.enabled),
    mode: config.mode,
    title: resolveMaintenanceTitle(config),
    message: resolveMaintenanceMessage(config),
    estimatedEndAt: config.estimatedEndAt,
    startsAt: config.startsAt,
    active,
    upcoming,
  };
}

export function computeRetryAfterSeconds(
  config: Pick<MaintenanceConfig, 'estimatedEndAt'> | null | undefined,
  nowMs: number = Date.now(),
  fallbackSec: number = 300
): number {
  if (config?.estimatedEndAt) {
    const endMs = Date.parse(config.estimatedEndAt);
    if (Number.isFinite(endMs) && endMs > nowMs) {
      const diffSec = Math.ceil((endMs - nowMs) / 1000);
      return Math.max(30, Math.min(3600, diffSec));
    }
  }
  return fallbackSec;
}

const EXACT_ALLOWLIST_PATHS = new Set([
  '/api/billing/payos/webhook',
  '/webhooks/payos',
  '/api/health',
  '/health',
  '/api/system-status',
  '/public/system-status',
  '/bao-tri',
  '/admin',
  '/favicon.ico',
  '/icon.svg',
  '/manifest.json',
  '/sw.js',
  '/robots.txt',
]);

const PREFIX_ALLOWLIST_PATHS = [
  '/api/admin/',
  '/api/auth/',
  '/public/auth/',
  '/_next/',
  '/icons/',
  '/bao-tri/',
  '/admin/',
] as const;

function normalizePathname(rawPathname: string): string {
  const clean = String(rawPathname || '/').split('?')[0].trim() || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.replace(/\/+$/, '');
  }
  return clean;
}

/**
 * Returns true if the given path MUST remain 100% open during maintenance mode
 * (payment webhooks, admin portal, auth login, health/status probes, static shell assets).
 */
export function isMaintenanceAllowlistedPath(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  if (EXACT_ALLOWLIST_PATHS.has(pathname)) return true;
  if (pathname === '/api/admin' || pathname === '/api/auth' || pathname === '/public/auth') {
    return true;
  }
  for (const prefix of PREFIX_ALLOWLIST_PATHS) {
    if (pathname.startsWith(prefix)) return true;
  }
  return false;
}

/**
 * Returns true if a Cloudflare D1 Worker `/public/*` route MUST remain open during maintenance.
 */
export function isWorkerPublicMaintenanceAllowlisted(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  if (
    pathname === '/public/system-status' ||
    pathname === '/public/auth' ||
    pathname.startsWith('/public/auth/') ||
    pathname === '/public/billing/return' ||
    pathname === '/public/billing/return/cancel'
  ) {
    return true;
  }
  return false;
}

/**
 * Builds a standard HTTP 503 JSON response with `Retry-After` and `Cache-Control: private, no-store`.
 */
export function buildMaintenanceJsonResponse(
  config: MaintenanceConfig,
  nowMs: number = Date.now()
): Response {
  const retryAfterSec = computeRetryAfterSeconds(config, nowMs);
  const title = resolveMaintenanceTitle(config);
  const message = resolveMaintenanceMessage(config);

  return new Response(
    JSON.stringify({
      ok: false,
      code: 'SYSTEM_MAINTENANCE',
      mode: config.mode,
      title,
      message,
      error: message,
      estimatedEndAt: config.estimatedEndAt,
      retryAfterSec,
    }),
    {
      status: 503,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': String(retryAfterSec),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-WordNest-Maintenance': config.mode,
      },
    }
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEstimatedTimeHtml(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

/**
 * Builds a direct HTTP 503 HTML response for Next.js Proxy (Edge/Web-standard).
 * Returning HTML directly from Proxy guarantees HTTP 503 + `Retry-After` + `Cache-Control: private, no-store, max-age=0`
 * without Next.js App Router rewrites overwriting the status back to 200 OK.
 */
export function buildMaintenanceHtmlResponse(
  config: MaintenanceConfig,
  nowMs: number = Date.now()
): Response {
  const retryAfterSec = computeRetryAfterSeconds(config, nowMs);
  const title = resolveMaintenanceTitle(config);
  const message = resolveMaintenanceMessage(config);
  const isUpdating = config.mode === 'updating';
  const badgeLabel = isUpdating ? 'Đang nâng cấp phiên bản mới' : 'Đang bảo trì hệ thống';
  const etaFormatted = formatEstimatedTimeHtml(config.estimatedEndAt);
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeBadge = escapeHtml(badgeLabel);
  const safeEtaIso = config.estimatedEndAt ? escapeHtml(config.estimatedEndAt) : '';
  const safeEtaText = etaFormatted ? escapeHtml(etaFormatted) : '';
  const safeMode = escapeHtml(config.mode);

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${safeTitle} — WordNest</title>
  <style>
    :root {
      --bg: #FAF6F0;
      --card: #FFFFFF;
      --border: #E7DFD3;
      --text: #1F1A14;
      --text2: #574E43;
      --text3: #857A6D;
      --accent: #B45309;
      --green-soft: #ECFDF3;
      --green-text: #15803D;
      --green-border: rgba(22, 163, 74, 0.25);
      --amber-soft: #FFFBEB;
      --amber-text: #B45309;
      --amber-border: rgba(217, 119, 6, 0.28);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --bg: #15120F;
        --card: #1E1A16;
        --border: #332B23;
        --text: #F7F3EB;
        --text2: #CEC5B8;
        --text3: #9C9183;
        --accent: #D97706;
        --green-soft: rgba(22, 163, 74, 0.14);
        --green-text: #86EFAC;
        --green-border: rgba(134, 239, 172, 0.25);
        --amber-soft: rgba(217, 119, 6, 0.15);
        --amber-text: #FCD34D;
        --amber-border: rgba(252, 211, 77, 0.28);
      }
    }
    :root[data-theme="dark"] {
      --bg: #15120F;
      --card: #1E1A16;
      --border: #332B23;
      --text: #F7F3EB;
      --text2: #CEC5B8;
      --text3: #9C9183;
      --accent: #D97706;
      --green-soft: rgba(22, 163, 74, 0.14);
      --green-text: #86EFAC;
      --green-border: rgba(134, 239, 172, 0.25);
      --amber-soft: rgba(217, 119, 6, 0.15);
      --amber-text: #FCD34D;
      --amber-border: rgba(252, 211, 77, 0.28);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 24px 16px;
    }
    .wrap { width: 100%; max-width: 576px; margin: 0 auto; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
    .brand-title { font-family: Georgia, "Times New Roman", serif; font-weight: 700; font-size: 1.15rem; line-height: 1.1; }
    .brand-sub { display: block; font-size: 11px; color: var(--text3); margin-top: 2px; }
    .theme-btn {
      width: 36px; height: 36px; border-radius: 12px; border: 1px solid var(--border);
      background: var(--card); color: var(--text2); cursor: pointer; display: inline-flex;
      align-items: center; justify-content: center; font-size: 15px;
    }
    main { margin: 28px auto; }
    .card {
      background: var(--card); border: 1px solid var(--border); border-radius: 24px;
      padding: 28px 24px; box-shadow: 0 2px 10px rgba(0,0,0,0.04);
    }
    .badge {
      display: inline-flex; align-items: center; gap: 8px; border-radius: 999px;
      padding: 6px 14px; font-size: 12px; font-weight: 600;
      background: ${isUpdating ? 'var(--green-soft)' : 'var(--amber-soft)'};
      color: ${isUpdating ? 'var(--green-text)' : 'var(--amber-text)'};
      border: 1px solid ${isUpdating ? 'var(--green-border)' : 'var(--amber-border)'};
    }
    h1 {
      font-family: Georgia, "Times New Roman", serif;
      font-size: clamp(1.4rem, 3.6vw, 1.75rem);
      line-height: 1.3; margin: 18px 0 10px; font-weight: 700;
    }
    .msg { color: var(--text2); font-size: 15px; line-height: 1.65; margin: 0 0 18px; }
    .eta {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
      background: var(--bg); border: 1px solid var(--border); border-radius: 16px;
      padding: 12px 16px; font-size: 13px; margin-bottom: 16px;
    }
    .eta-cd { font-weight: 600; font-variant-numeric: tabular-nums; color: ${isUpdating ? 'var(--green-text)' : 'var(--amber-text)'}; }
    .safe {
      background: var(--green-soft); border: 1px solid var(--green-border); color: var(--green-text);
      border-radius: 16px; padding: 14px 16px; font-size: 13px; line-height: 1.55; margin-bottom: 20px;
    }
    .safe strong { display: block; margin-bottom: 4px; }
    .btn {
      width: 100%; height: 44px; border: 0; border-radius: 16px; background: var(--accent);
      color: #FFFFFF; font-size: 14px; font-weight: 600; cursor: pointer;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .note { text-align: center; font-size: 12px; color: var(--text3); margin: 10px 0 0; }
    footer {
      border-top: 1px solid var(--border); padding-top: 12px; font-size: 12px; color: var(--text3);
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
    }
    footer a { color: var(--text2); text-decoration: none; }
    footer a:hover { text-decoration: underline; }
    .admin-link { font-size: 11px; color: var(--text3); opacity: 0.72; }
  </style>
</head>
<body data-testid="maintenance-screen" data-maintenance-mode="${safeMode}">
  <header class="wrap">
    <div class="brand">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="#B45309"></rect>
        <path d="M11 14.2C14.1 13.1 17.5 13.6 20 15.5C22.5 13.6 25.9 13.1 29 14.2V26.7C25.9 25.6 22.5 26.1 20 28C17.5 26.1 14.1 25.6 11 26.7V14.2Z" stroke="#F7F3EB" stroke-width="1.8" stroke-linejoin="round"></path>
        <path d="M20 15.5V28" stroke="#F7F3EB" stroke-width="1.6" stroke-linecap="round"></path>
        <circle cx="29.5" cy="11" r="2.2" fill="#E5B95C"></circle>
      </svg>
      <div>
        <div class="brand-title">WordNest</div>
        <span class="brand-sub">Nền tảng tự học TOEIC thực chiến</span>
      </div>
    </div>
    <button type="button" id="wn-theme-btn" class="theme-btn" aria-label="Đổi giao diện sáng tối">◐</button>
  </header>

  <main class="wrap">
    <section class="card" aria-live="polite">
      <div class="badge">${safeBadge}</div>
      <h1>${safeTitle}</h1>
      <p class="msg">${safeMessage}</p>
      ${
        safeEtaText
          ? `<div class="eta"><span>Dự kiến mở lại: <strong>${safeEtaText}</strong></span><span id="wn-eta-cd" class="eta-cd"></span></div>`
          : ''
      }
      <div class="safe">
        <strong>Dữ liệu học tập của bạn được bảo toàn 100%</strong>
        Toàn bộ sổ từ vựng FSRS, chuỗi ngày học, lộ trình và lịch sử luyện đề đều an toàn trên hệ thống.
      </div>
      <button type="button" id="wn-check-btn" data-testid="maintenance-check-now-btn" class="btn">Kiểm tra lại ngay</button>
      <p id="wn-status-note" class="note">Trang sẽ tự động kiểm tra mỗi 30 giây và đưa bạn trở lại ngay khi hoàn tất.</p>
    </section>
  </main>

  <footer class="wrap">
    <span>Hỗ trợ: <a href="mailto:support@wordnest.io.vn">support@wordnest.io.vn</a></span>
    <a href="/admin" data-testid="maintenance-admin-link" class="admin-link">Quản trị viên</a>
  </footer>

  <script>
    (function () {
      var btn = document.getElementById('wn-check-btn');
      var note = document.getElementById('wn-status-note');
      var themeBtn = document.getElementById('wn-theme-btn');
      var etaEl = document.getElementById('wn-eta-cd');
      var etaIso = ${JSON.stringify(safeEtaIso)};
      var cooldown = 0;

      if (themeBtn) {
        themeBtn.addEventListener('click', function () {
          var cur = document.documentElement.getAttribute('data-theme');
          var isDark = cur === 'dark' || (!cur && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
        });
      }

      function updateEta() {
        if (!etaEl || !etaIso) return;
        var ms = Date.parse(etaIso) - Date.now();
        if (!isFinite(ms) || ms <= 0) {
          etaEl.textContent = 'Sắp mở lại trong giây lát';
          return;
        }
        var total = Math.ceil(ms / 1000);
        var h = Math.floor(total / 3600);
        var m = Math.floor((total % 3600) / 60);
        var s = total % 60;
        etaEl.textContent = h > 0
          ? 'Còn khoảng ' + h + ' giờ ' + m + ' phút'
          : m > 0
            ? 'Còn khoảng ' + m + ' phút ' + String(s).padStart(2, '0') + ' giây'
            : 'Còn khoảng ' + s + ' giây';
      }
      if (etaEl && etaIso) {
        updateEta();
        setInterval(updateEta, 1000);
      }

      function check(manual) {
        if (manual && btn) {
          cooldown = 5;
          btn.disabled = true;
          btn.textContent = 'Đang kiểm tra trạng thái...';
        }
        fetch('/api/system-status', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var mm = d && d.maintenanceMode;
            var active = mm ? (mm.active !== undefined ? mm.active : !!mm.enabled) : true;
            if (!active) {
              if (note) note.textContent = 'WordNest đã sẵn sàng! Đang đưa bạn trở lại bàn học...';
              setTimeout(function () { window.location.reload(); }, 500);
              return;
            }
            if (manual && note) {
              note.textContent = 'Đã kiểm tra — hệ thống vẫn đang hoàn tất những bước cuối.';
            }
          })
          .catch(function () {
            if (manual && note) {
              note.textContent = 'Chưa kết nối lại được với máy chủ. Hệ thống sẽ tự kiểm tra lại sau ít giây.';
            }
          });
      }

      if (btn) {
        btn.addEventListener('click', function () {
          if (cooldown > 0) return;
          check(true);
        });
      }

      setInterval(function () {
        if (cooldown > 0) {
          cooldown -= 1;
          if (btn) {
            if (cooldown > 0) {
              btn.disabled = true;
              btn.textContent = 'Kiểm tra lại sau ' + cooldown + 's';
            } else {
              btn.disabled = false;
              btn.textContent = 'Kiểm tra lại ngay';
            }
          }
        }
      }, 1000);

      setInterval(function () {
        if (document.visibilityState === 'visible') check(false);
      }, 30000);
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Retry-After': String(retryAfterSec),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-WordNest-Maintenance': config.mode,
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
