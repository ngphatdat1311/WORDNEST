/**
 * WordNest Centralized Application & Infrastructure Configuration (Single Source of Truth).
 * All runtime environment overrides (`process.env.*`) remain supported; values here
 * serve as canonical defaults across web, server routes, emails, and OTA feeds.
 */

export const APP_NAME = 'WordNest';

/** Current effective copyright year (synced with launch policy 26/12/2026). */
export const COPYRIGHT_YEAR = 2026;

/** Canonical effective date across all legal & policy pages (DD/MM/YYYY). */
export const POLICY_EFFECTIVE_DATE = '26/12/2026';

export const SITE_DOMAIN = 'wordnest.io.vn';
export const MARKETING_ORIGIN = 'https://wordnest.io.vn';
export const APP_ORIGIN = 'https://wordnest.io.vn';

export const SUPPORT_EMAIL =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim()) ||
  'support@wordnest.io.vn';
export const SUPPORT_ZALO_OA =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SUPPORT_ZALO_OA?.trim()) ||
  'Zalo OA: WordNest Học Tiếng Anh (phản hồi 08:00–21:00)';
export const DEFAULT_EMAIL_FROM = 'WordNest <no-reply@wordnest.io.vn>';

/**
 * Legal operator & data-controller identification (Nghị định 52/2013/NĐ-CP & Nghị định 13/2023/NĐ-CP).
 * Overridable via `NEXT_PUBLIC_OPERATOR_*` environment variables at deployment time.
 */
export const OPERATOR_LEGAL_NAME =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_OPERATOR_LEGAL_NAME?.trim()) ||
  'Nhóm Phát Triển & Vận Hành Nền Tảng Giáo Dục WordNest Việt Nam';

export const OPERATOR_ADDRESS =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_OPERATOR_ADDRESS?.trim()) ||
  'Quận 1, Thành phố Hồ Chí Minh, Việt Nam';

export const OPERATOR_HOTLINE =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_OPERATOR_HOTLINE?.trim()) ||
  `Tiếp nhận hỗ trợ & khiếu nại trực tuyến (08:00–21:00 hằng ngày): ${SUPPORT_EMAIL}`;

export const GITHUB_OWNER = 'ngphatdat1311';
export const WORDNEST_RELEASES_REPO = 'WORDNEST-releases';
export const WORDNEST_SOURCE_REPO = 'WORDNEST';

export const GITHUB_RELEASES_LATEST_URL = `https://github.com/${GITHUB_OWNER}/${WORDNEST_RELEASES_REPO}/releases/latest`;
export const GITHUB_RELEASES_DOWNLOAD_PREFIX = `https://github.com/${GITHUB_OWNER}/${WORDNEST_RELEASES_REPO}/releases/download/`;
export const GITHUB_RELEASES_LATEST_DOWNLOAD_URL = `https://github.com/${GITHUB_OWNER}/${WORDNEST_RELEASES_REPO}/releases/latest/download`;
export const GITHUB_RAW_MAIN_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${WORDNEST_SOURCE_REPO}/main`;

export const OTA_EXAM_CATALOG_TAG = 'exam-catalog-latest';
export const OTA_EXAM_CATALOG_BASE_URL = `${GITHUB_RELEASES_DOWNLOAD_PREFIX}${OTA_EXAM_CATALOG_TAG}`;

export const DEFAULT_D1_WORKER_PLACEHOLDER = 'https://wordnest-d1-api.<subdomain>.workers.dev';

export const LOOPBACK_PORTS = {
  ANTIGRAVITY_BRIDGE: 41938,
  OLLAMA: 11434,
  EXTENSION_BRIDGE: 51789,
  DESKTOP_SERVER: 3210,
} as const;

export const DEFAULT_ANTIGRAVITY_BRIDGE_URL = `http://127.0.0.1:${LOOPBACK_PORTS.ANTIGRAVITY_BRIDGE}`;
export const DEFAULT_LOCAL_OLLAMA_BASE_URL = `http://127.0.0.1:${LOOPBACK_PORTS.OLLAMA}/v1`;

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function resolveVercelPreviewOrigin(): string {
  if (typeof process === 'undefined') return '';
  if ((process.env.VERCEL_ENV || '').trim().toLowerCase() !== 'preview') return '';
  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  if (!vercelUrl) return '';
  return vercelUrl.startsWith('http://') || vercelUrl.startsWith('https://')
    ? vercelUrl
    : `https://${vercelUrl}`;
}

/** Resolve public marketing origin (`NEXT_PUBLIC_SITE_URL` -> Vercel Preview -> `MARKETING_ORIGIN`). */
export function getPublicSiteOrigin(): string {
  const raw = typeof process !== 'undefined' ? (process.env.NEXT_PUBLIC_SITE_URL || '').trim() : '';
  return stripTrailingSlash(raw || resolveVercelPreviewOrigin() || MARKETING_ORIGIN);
}

/** Resolve public web app origin (`WORDNEST_APP_URL` -> `NEXT_PUBLIC_APP_URL` -> Vercel Preview -> `APP_ORIGIN`). */
export function getPublicAppOrigin(): string {
  const raw =
    typeof process !== 'undefined'
      ? (process.env.WORDNEST_APP_URL || process.env.NEXT_PUBLIC_APP_URL || '').trim()
      : '';
  return stripTrailingSlash(raw || resolveVercelPreviewOrigin() || APP_ORIGIN);
}

/** Resolve GitHub releases repository name (`WORDNEST_RELEASES_REPO` override -> default). */
export function getReleasesRepoName(): string {
  const raw = typeof process !== 'undefined' ? (process.env.WORDNEST_RELEASES_REPO || '').trim() : '';
  return raw || WORDNEST_RELEASES_REPO;
}
