import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { invalidateD1UsersCache } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_BODY_BYTES = 8 * 1024;

function resolveDesktopEnvFilePath(): string | null {
  const dataDir = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (!dataDir) return null;
  const resolved = path.resolve(dataDir);
  // Desktop Electron passes WORDNEST_DATA_DIR = <userData>/auth-data -> store wordnest.env in <userData>/wordnest.env
  const parent = path.basename(resolved) === 'auth-data' ? path.dirname(resolved) : resolved;
  return path.join(parent, 'wordnest.env');
}

function upsertEnvKeys(filePath: string, updates: Record<string, string>): void {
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
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu cấu hình không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { workerUrl?: string; workerSecret?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { workerUrl?: string; workerSecret?: string };
    } catch {
      body = null;
    }

    const workerUrl = String(body?.workerUrl || '').trim().replace(/\/+$/, '');
    const workerSecret = String(body?.workerSecret || '').trim();
    if (!workerUrl || !workerSecret) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Cloudflare Worker URL và Worker Secret.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(workerUrl);
    } catch {
      return NextResponse.json(
        { error: 'Worker URL không đúng định dạng https://...' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (
      parsedUrl.protocol !== 'https:' &&
      parsedUrl.hostname !== 'localhost' &&
      parsedUrl.hostname !== '127.0.0.1'
    ) {
      return NextResponse.json(
        { error: 'Worker URL bắt buộc dùng HTTPS.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Live verify Worker connectivity & secret before saving!
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let usersCount = 0;
    try {
      const probe = await fetch(`${workerUrl}/api/users`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': workerSecret,
        },
        signal: controller.signal,
        cache: 'no-store',
      });
      const probeBody = (await probe.json().catch(() => ({}))) as {
        users?: unknown[];
        error?: string;
      };
      if (!probe.ok) {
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
      usersCount = Array.isArray(probeBody.users) ? probeBody.users.length : 0;
    } catch (err) {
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

    // Apply live to current server process & persist to desktop wordnest.env if available
    process.env.WORDNEST_D1_WORKER_URL = workerUrl;
    process.env.WORDNEST_D1_API_SECRET = workerSecret;
    invalidateD1UsersCache();

    const envFilePath = resolveDesktopEnvFilePath();
    let persisted = false;
    if (envFilePath) {
      upsertEnvKeys(envFilePath, {
        WORDNEST_D1_WORKER_URL: workerUrl,
        WORDNEST_D1_API_SECRET: workerSecret,
      });
      persisted = true;
    }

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
    console.error('[POST /api/admin/d1-config]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi lưu cấu hình Cloudflare D1.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
