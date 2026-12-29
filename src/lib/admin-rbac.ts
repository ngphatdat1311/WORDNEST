/**
 * WordNest Admin RBAC & Audit Sanitization Core (100% Runtime-Agnostic)
 *
 * Single source of truth shared between:
 *  - Next.js Server API routes (`src/app/api/admin/*`, `src/lib/auth-session.server.ts`)
 *  - React Admin Portal UI (`src/components/AdminPortalShell.tsx`, `src/components/admin/*`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/*`)
 *
 * Design principles:
 *  - Zero `node:*` imports so both Web/Edge/Worker and Node.js runtimes share identical rules.
 *  - Least-privilege defaults for any future Admin account, while preserving 100% backward
 *    compatibility for the existing single Owner account (`adminScopes == null` on legacy rows).
 *  - Never log passwords, secrets, session tokens, full chat messages, or raw progress JSON.
 */

import type { SharedUserRole } from './shared-auth-core.ts';

export type AdminScope =
  | 'support'
  | 'class_ops'
  | 'content_ops'
  | 'billing_ops'
  | 'sys_ops'
  | 'owner';

export const ALL_ADMIN_SCOPES: readonly AdminScope[] = [
  'support',
  'class_ops',
  'content_ops',
  'billing_ops',
  'sys_ops',
  'owner',
] as const;

export const ADMIN_SCOPE_META: Record<
  AdminScope,
  { label: string; shortLabel: string; description: string }
> = {
  support: {
    label: 'Hỗ trợ người dùng',
    shortLabel: 'Hỗ trợ',
    description: 'Tra cứu tài khoản, xử lý khóa/mở khóa, đăng xuất thiết bị và trả lời hỗ trợ.',
  },
  class_ops: {
    label: 'Quản lý lớp học',
    shortLabel: 'Lớp học',
    description: 'Quản lý lớp học, ghế thành viên, bài tập tuần và hỗ trợ chat nhóm lớp.',
  },
  content_ops: {
    label: 'Quản lý nội dung',
    shortLabel: 'Nội dung',
    description: 'Xử lý báo lỗi câu hỏi, rà soát mẫu biên soạn đề thi và duyệt báo cáo nội dung.',
  },
  billing_ops: {
    label: 'Quản lý thanh toán',
    shortLabel: 'Thanh toán',
    description: 'Xem doanh thu, đối soát PayOS, duyệt đơn/bật gói tay và tạo mã giảm giá/CLB.',
  },
  sys_ops: {
    label: 'Quản trị hệ thống',
    shortLabel: 'Hệ thống',
    description: 'Theo dõi sức khỏe dịch vụ, lưu lượng AI, hạn mức ngày và quản lý khóa Gemini.',
  },
  owner: {
    label: 'Chủ hệ thống',
    shortLabel: 'Chủ hệ thống',
    description: 'Toàn quyền quản trị, xóa tài khoản/dữ liệu, xuất sao lưu toàn hệ thống và cấu hình D1.',
  },
};

export type AdminPortalSectionId =
  | 'overview'
  | 'commercial'
  | 'messages'
  | 'users'
  | 'telemetry'
  | 'ai_keys'
  | 'prompts'
  | 'database'
  | 'config'
  | 'system';

/**
 * Which Admin scopes may view each portal section.
 * Note: `owner` automatically satisfies every scope via `hasAdminScope`.
 */
export const ADMIN_SECTION_SCOPES: Record<AdminPortalSectionId, readonly AdminScope[]> = {
  overview: ['support', 'class_ops', 'content_ops', 'billing_ops', 'sys_ops', 'owner'],
  commercial: ['billing_ops', 'content_ops'],
  messages: ['support', 'class_ops', 'content_ops'],
  users: ['support', 'class_ops', 'billing_ops'],
  telemetry: ['sys_ops', 'billing_ops'],
  ai_keys: ['sys_ops'],
  prompts: ['content_ops'],
  database: ['support', 'sys_ops', 'owner'],
  config: ['sys_ops', 'owner'],
  system: ['support', 'class_ops', 'content_ops', 'billing_ops', 'sys_ops', 'owner'],
};

const VALID_ADMIN_SCOPE_SET = new Set<string>(ALL_ADMIN_SCOPES);

export function isValidAdminScope(value: unknown): value is AdminScope {
  return typeof value === 'string' && VALID_ADMIN_SCOPE_SET.has(value);
}

/**
 * Sanitizes an explicit scope array into canonical order without duplicates.
 * Returns `null` when raw is `null` or `undefined` (legacy unset state).
 * Preserves an explicit empty array `[]` (zero scopes) so an intentionally restricted
 * account is NEVER escalated back to `owner`.
 */
export function sanitizeAdminScopes(raw: unknown): AdminScope[] | null {
  if (raw === null || raw === undefined) return null;
  let source: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      source = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(source)) return null;
  const set = new Set<AdminScope>();
  for (const item of source) {
    if (isValidAdminScope(item)) {
      set.add(item);
    }
  }
  return ALL_ADMIN_SCOPES.filter((s) => set.has(s));
}

export interface AdminScopeSubject {
  id?: string;
  role: SharedUserRole | string;
  adminScopes?: readonly AdminScope[] | null;
}

/**
 * Resolves the effective scopes of a user.
 * - Non-admin roles ALWAYS receive `[]`.
 * - Admin with explicit `adminScopes` array (including `[]`) gets those exact scopes.
 * - Legacy single-owner Admin rows (`adminScopes === undefined || adminScopes === null`,
 *   before migration `0009_admin_scopes.sql`) keep full compatibility as `['owner']`.
 */
export function resolveEffectiveAdminScopes(user: AdminScopeSubject | null | undefined): AdminScope[] {
  if (!user || user.role !== 'admin') return [];
  if (Array.isArray(user.adminScopes)) {
    return sanitizeAdminScopes(user.adminScopes) ?? [];
  }
  return ['owner'];
}

export function isAdminOwner(user: AdminScopeSubject | null | undefined): boolean {
  return resolveEffectiveAdminScopes(user).includes('owner');
}

export function hasAdminScope(
  user: AdminScopeSubject | null | undefined,
  required: AdminScope | readonly AdminScope[]
): boolean {
  if (!user || user.role !== 'admin') return false;
  const effective = resolveEffectiveAdminScopes(user);
  if (effective.length === 0) return false;
  if (effective.includes('owner')) return true;
  const requiredList: readonly AdminScope[] = Array.isArray(required) ? required : [required];
  if (requiredList.length === 0) return effective.length > 0;
  return requiredList.some((scope) => effective.includes(scope));
}

export function formatRequiredScopesVi(required: AdminScope | readonly AdminScope[]): string {
  const list: readonly AdminScope[] = Array.isArray(required) ? required : [required];
  const labels = list.map((s) => ADMIN_SCOPE_META[s]?.label || s);
  return labels.join(' hoặc ');
}

export function canAccessAdminSection(
  user: AdminScopeSubject | null | undefined,
  section: AdminPortalSectionId
): boolean {
  return hasAdminScope(user, ADMIN_SECTION_SCOPES[section]);
}

// ═══ REASON VALIDATION & SAFE AUDIT DETAIL SANITIZER ═══

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]+/g;
const SECRET_PATTERN_RE =
  /(?:AIza[0-9A-Za-z_-]{16,}|AQ\.[0-9A-Za-z._-]{16,}|wn1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|enc:v1:[^\s]+|rec\$[^\s]+|pbkdf2_sha256\$[^\s]+|scrypt\$[^\s]+|Bearer\s+[A-Za-z0-9._-]{16,})/gi;

export function sanitizeAuditText(raw: unknown, maxLen = 200): string {
  const cleaned = String(raw ?? '')
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(SECRET_PATTERN_RE, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function validateAdminReason(
  raw: unknown,
  opts?: { required?: boolean; minLen?: number; maxLen?: number }
): { ok: true; reason: string } | { ok: false; error: string } {
  const minLen = opts?.minLen ?? 5;
  const maxLen = opts?.maxLen ?? 200;
  const required = opts?.required ?? true;
  const reason = sanitizeAuditText(raw, maxLen);

  if (!reason) {
    if (!required) return { ok: true, reason: '' };
    return {
      ok: false,
      error: `Vui lòng nhập lý do thực hiện (tối thiểu ${minLen} ký tự) để lưu nhật ký kiểm toán.`,
    };
  }
  if (reason.length < minLen) {
    return {
      ok: false,
      error: `Lý do thực hiện cần rõ ràng hơn (tối thiểu ${minLen} ký tự).`,
    };
  }
  return { ok: true, reason };
}

export function formatAdminAuditDetail(params: {
  result: 'ok' | 'failed' | 'denied';
  summary: string;
  reason?: string | null;
}): string {
  const tag =
    params.result === 'ok'
      ? '[OK]'
      : params.result === 'denied'
        ? '[DENIED]'
        : '[FAILED]';
  const cleanSummary = sanitizeAuditText(params.summary, 280);
  const cleanReason = params.reason ? sanitizeAuditText(params.reason, 180) : '';
  return cleanReason ? `${tag} ${cleanSummary} · Lý do: ${cleanReason}` : `${tag} ${cleanSummary}`;
}
