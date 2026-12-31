import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  dbSelfDeleteAccount,
  DEVICE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-db.server';
import { revokeOfflineAuthSession } from '@/lib/auth/auth-storage.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  shouldUseSecureCookie,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { purgeUserOtaPacks } from '@/lib/exam-ota-store.server';
import { captureServerError } from '@/lib/observability.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const MAX_DELETE_ACCOUNT_BYTES = 4 * 1024;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `account_delete:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau giây lát.' },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, MAX_DELETE_ACCOUNT_BYTES);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu xóa tài khoản không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    interface DeleteAccountBody {
      confirmation?: string;
      confirmText?: string;
      password?: string;
      confirmEmail?: string;
    }
    let body: DeleteAccountBody | null = null;
    try {
      const parsed = JSON.parse(raw.text) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as DeleteAccountBody;
      }
    } catch {
      body = null;
    }

    if (!body) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu xác nhận xóa tài khoản.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await dbSelfDeleteAccount({
      userId: auth.user.id,
      confirmation: String(body.confirmation ?? body.confirmText ?? ''),
      password: typeof body.password === 'string' ? body.password : undefined,
      confirmEmail: typeof body.confirmEmail === 'string' ? body.confirmEmail : undefined,
    });

    // Best-effort purge of local OTA packs and offline auth snapshot for Desktop parity
    try {
      purgeUserOtaPacks(auth.user.id);
    } catch {
      // Non-fatal
    }
    await revokeOfflineAuthSession({
      token: req.cookies.get(SESSION_COOKIE_NAME)?.value,
      incrementGeneration: true,
    }).catch(() => {});

    const res = NextResponse.json(
      {
        ok: true,
        anonymized: true,
        message:
          'Tài khoản của bạn đã được xóa và ẩn danh hóa thành công. Chứng từ giao dịch (nếu có) đã được ẩn danh và lưu trữ theo quy định kế toán.',
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );

    const secureCookie = shouldUseSecureCookie(req);
    res.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: 0,
    });
    res.cookies.set(DEVICE_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: 0,
    });
    return res;
  } catch (err) {
    const status = (err as Error & { status?: number })?.status;
    if (status === 400 || status === 404 || status === 409) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : 'Không thể xóa tài khoản.' },
        { status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    captureServerError(err, { route: 'POST /api/auth/account/delete' });
    const safe = resolveSafeApiError(err, 'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
