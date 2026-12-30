import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail, sanitizeAuditText } from '@/lib/admin-rbac';
import { dbRecordAuditEvent, invalidateD1UsersCache } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_BODY_BYTES = 8 * 1024;

const ENV_CONTROL_CHAR_RE = /[\r\n\0]/;
const WORKERS_DEV_HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.workers\.dev$/;
const IPV4_LITERAL_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const NUMERIC_OR_HEX_HOST_RE = /^(?:0x[0-9a-f]+|\d+)$/i;

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.includes(':') ||
    IPV4_LITERAL_RE.test(h) ||
    NUMERIC_OR_HEX_HOST_RE.test(h)
  ) {
    return true;
  }
  return false;
}

function getAllowedCustomWorkerHosts(): Set<string> {
  const raw = (process.env.WORDNEST_ALLOWED_WORKER_HOSTS || '').trim();
  const out = new Set<string>();
  if (!raw) return out;
  for (const part of raw.split(',')) {
    const h = part.trim().toLowerCase();
    if (h && !isPrivateOrDisallowedHost(h) && /^[a-z0-9.-]+$/.test(h)) {
      out.add(h);
    }
  }
  return out;
}

function validateSafeWorkerUrl(rawUrl: string): { ok: true; safeUrl: string } | { ok: false; error: string } {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Worker URL không đúng định dạng https://...' };
  }
  if (parsedUrl.protocol !== 'https:') {
    return { ok: false, error: 'Worker URL bắt buộc dùng HTTPS.' };
  }
  if (parsedUrl.username || parsedUrl.password) {
    return { ok: false, error: 'Worker URL không được chứa thông tin đăng nhập.' };
  }
  if (parsedUrl.search || parsedUrl.hash) {
    return { ok: false, error: 'Worker URL không được chứa query string hoặc hash.' };
  }
  if (parsedUrl.port && parsedUrl.port !== '443') {
    return { ok: false, error: 'Worker URL chỉ hỗ trợ cổng HTTPS tiêu chuẩn (443).' };
  }
  const hostname = parsedUrl.hostname.toLowerCase();
  if (isPrivateOrDisallowedHost(hostname)) {
    return {
      ok: false,
      error: 'Worker URL không hợp lệ: không cho phép địa chỉ IP, localhost hoặc mạng nội bộ.',
    };
  }
  const allowedCustom = getAllowedCustomWorkerHosts();
  const isAllowed = WORKERS_DEV_HOST_RE.test(hostname) || allowedCustom.has(hostname);
  if (!isAllowed) {
    return {
      ok: false,
      error:
        'Worker URL chỉ chấp nhận tên miền *.workers.dev hoặc tên miền được khai báo trong WORDNEST_ALLOWED_WORKER_HOSTS.',
    };
  }
  const safePath = parsedUrl.pathname.replace(/\/+$/, '');
  return { ok: true, safeUrl: `${parsedUrl.origin}${safePath}` };
}

function resolveDesktopEnvFilePath(): string | null {
  const dataDir = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (!dataDir) return null;
  const resolved = path.resolve(dataDir);
  // Desktop Electron passes WORDNEST_DATA_DIR = <userData>/auth-data -> store wordnest.env in <userData>/wordnest.env
  const parent = path.basename(resolved) === 'auth-data' ? path.dirname(resolved) : resolved;
  return path.join(parent, 'wordnest.env');
}

function upsertEnvKeys(filePath: string, updates: Record<string, string>): void {
  for (const [k, v] of Object.entries(updates)) {
    if (ENV_CONTROL_CHAR_RE.test(k) || ENV_CONTROL_CHAR_RE.test(v)) {
      throw new Error('Giá trị cấu hình môi trường chứa ký tự điều khiển không hợp lệ.');
    }
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const existingLines = fs.existsSync(/*turbopackIgnore: true*/ filePath)
    ? fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8').split(/\r?\n/)
    : [];
  const seen = new Set<string>();
  const nextLines = existingLines
    .filter((line) => line !== undefined)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return line;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) return line;
      const k = trimmed.slice(0, eq).trim();
      if (Object.prototype.hasOwnProperty.call(updates, k)) {
        seen.add(k);
        return `${k}=${updates[k]}`;
      }
      return line;
    });
  for (const [k, v] of Object.entries(updates)) {
    if (!seen.has(k)) {
      nextLines.push(`${k}=${v}`);
    }
  }
  const content = `${nextLines.filter((l, i, arr) => i < arr.length - 1 || l.trim() !== '').join('\n')}\n`;
  fs.writeFileSync(filePath, content, { encoding: 'utf8', mode: 0o600 });
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Ignore on non-POSIX systems
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'owner', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'd1_config',
  });
  if (auth.errorResponse) return auth.errorResponse;

  // Security (T7-12 / SEC-10): Restrict live D1 reconfiguration strictly to packaged Electron Desktop
  // (`WORDNEST_ELECTRON_APP === '1'`) or non-production environments — never based solely on WORDNEST_DATA_DIR.
  const isDesktopMode = process.env.WORDNEST_ELECTRON_APP === '1';
  if (!isDesktopMode && process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Cấu hình Cloudflare D1 trực tiếp chỉ được phép trên ứng dụng Desktop.' },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu cấu hình không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { workerUrl?: string; workerSecret?: string; reason?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text) as {
        workerUrl?: string;
        workerSecret?: string;
        reason?: string;
      };
    } catch {
      body = null;
    }
    const auditReason = sanitizeAuditText(body?.reason || '', 180);

    const rawWorkerUrl = typeof body?.workerUrl === 'string' ? body.workerUrl : '';
    const rawWorkerSecret = typeof body?.workerSecret === 'string' ? body.workerSecret : '';
    if (ENV_CONTROL_CHAR_RE.test(rawWorkerUrl) || ENV_CONTROL_CHAR_RE.test(rawWorkerSecret)) {
      return NextResponse.json(
        { error: 'Worker URL hoặc Worker Secret không được chứa ký tự xuống dòng hoặc null byte.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const workerUrlInput = rawWorkerUrl.trim().replace(/\/+$/, '');
    const workerSecret = rawWorkerSecret.trim();
    if (!workerUrlInput || !workerSecret) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Cloudflare Worker URL và Worker Secret.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const urlValidation = validateSafeWorkerUrl(workerUrlInput);
    if (!urlValidation.ok) {
      return NextResponse.json(
        { error: urlValidation.error },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const workerUrl = urlValidation.safeUrl;

    // Live verify Worker connectivity & secret before saving (forbid redirects to block SSRF redirect bypass)!
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let usersCount = 0;
    try {
      const probe = await fetch(`${workerUrl}/api/users?limit=1&offset=0`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': workerSecret,
        },
        redirect: 'error',
        signal: controller.signal,
        cache: 'no-store',
      });
      const probeBody = (await probe.json().catch(() => ({}))) as {
        users?: unknown[];
        total?: number;
        error?: string;
      };
      if (!probe.ok) {
        const failHost = (() => {
          try {
            return new URL(workerUrl).hostname;
          } catch {
            return 'cloudflare-worker';
          }
        })();
        await dbRecordAuditEvent({
          actor: auth.user.username,
          action: 'admin_d1_config_change',
          target: failHost,
          detail: formatAdminAuditDetail({
            result: 'failed',
            summary: `Kiểm tra kết nối D1 tới ${failHost} thất bại (HTTP ${probe.status}).`,
            reason: auditReason,
          }),
        });
        return NextResponse.json(
          {
            error:
              probe.status === 401
                ? 'Worker Secret không chính xác (HTTP 401). Vui lòng kiểm tra lại.'
                : probeBody.error || `Không kết nối được Worker (HTTP ${probe.status}).`,
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      usersCount =
        typeof probeBody.total === 'number'
          ? probeBody.total
          : Array.isArray(probeBody.users)
            ? probeBody.users.length
            : 0;
    } catch (err) {
      const failHost = (() => {
        try {
          return new URL(workerUrl).hostname;
        } catch {
          return 'cloudflare-worker';
        }
      })();
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_d1_config_change',
        target: failHost,
        detail: formatAdminAuditDetail({
          result: 'failed',
          summary: `Kết nối D1 tới ${failHost} gặp lỗi mạng (${err instanceof Error ? err.name : 'Error'}).`,
          reason: auditReason,
        }),
      });
      return NextResponse.json(
        {
          error:
            err instanceof Error && err.name === 'AbortError'
              ? 'Kết nối Cloudflare Worker bị quá thời gian (timeout 10s).'
              : 'Không thể kết nối tới Worker URL. Kiểm tra lại đường dẫn và mạng.',
        },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    } finally {
      clearTimeout(timer);
    }

    // Persist to desktop wordnest.env BEFORE mutating live process.env so disk failures don't desync RAM vs disk
    const envFilePath = resolveDesktopEnvFilePath();
    let persisted = false;
    if (envFilePath) {
      upsertEnvKeys(envFilePath, {
        WORDNEST_D1_WORKER_URL: workerUrl,
        WORDNEST_D1_API_SECRET: workerSecret,
      });
      persisted = true;
    }

    process.env.WORDNEST_D1_WORKER_URL = workerUrl;
    process.env.WORDNEST_D1_API_SECRET = workerSecret;
    invalidateD1UsersCache();

    const safeHost = (() => {
      try {
        return new URL(workerUrl).hostname;
      } catch {
        return 'cloudflare-worker';
      }
    })();
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_d1_config_change',
      target: safeHost,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Cập nhật kết nối Cloudflare D1 tới ${safeHost} (${usersCount} tài khoản, persisted=${persisted ? 'yes' : 'no'}).`,
        reason: auditReason,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        storageMode: 'cloudflare_d1',
        workerUrl,
        usersCount,
        persisted,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Lỗi lưu cấu hình Cloudflare D1.');
    console.error('[POST /api/admin/d1-config]', safe.errorName);
    try {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_d1_config_change',
        target: 'cloudflare-worker',
        detail: formatAdminAuditDetail({
          result: 'failed',
          summary: 'Lưu cấu hình Cloudflare D1 thất bại do lỗi hệ thống.',
        }),
      });
    } catch {
      // Never mask original error response
    }
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
