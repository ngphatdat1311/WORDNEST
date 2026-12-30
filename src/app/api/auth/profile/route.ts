import { NextRequest, NextResponse } from 'next/server';
import {
  buildAccountPlanSummary,
  dbListUserDevices,
  dbSelfUpdateAccount,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
} from '@/lib/auth-db.server';
import { ADMIN_SESSION_MAX_TTL_SEC } from '@/lib/auth/auth-storage.server';
import { getUserLiveTutorQuotaSummary } from '@/lib/ai-quota-guard.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  shouldUseSecureCookie,
} from '@/lib/auth-session.server';
import { getMaxActiveDevicesForTier, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_PROFILE_PATCH_BYTES = 16 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    // Read-only GET handler (T7-24): never mutate DB, evict devices, or set cookies on GET
    const currentDeviceId = auth.deviceId || req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || null;
    const [rawDevices, liveQuota] = await Promise.all([
      dbListUserDevices(auth.user.id),
      getUserLiveTutorQuotaSummary(auth.user),
    ]);

    const devices = rawDevices.map((d) => ({
      ...d,
      isCurrent: Boolean(currentDeviceId && d.id === currentDeviceId),
    }));
    const maxDevices = getMaxActiveDevicesForTier(resolveEffectivePlanTier(auth.user));

    return NextResponse.json(
      {
        ok: true,
        user: auth.user,
        plan: buildAccountPlanSummary(auth.user, liveQuota.used),
        voiceQuota: {
          aoedeUsed: liveQuota.aoedeUsed,
          aoedeLimit: liveQuota.aoedeLimit,
        },
        devices,
        currentDeviceId,
        maxDevices,
        storageMode: getStorageMode(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/auth/profile]', err);
    return NextResponse.json(
      { error: 'Không thể tải thông tin tài khoản lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_PROFILE_PATCH_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu cập nhật tài khoản không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      displayName?: string;
      currentPassword?: string;
      newPassword?: string;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text) as {
        displayName?: string;
        currentPassword?: string;
        newPassword?: string;
      };
    } catch {
      body = null;
    }

    if (!body) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu cần cập nhật.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const deviceId = auth.deviceId || req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || undefined;
    const updated = await dbSelfUpdateAccount({
      userId: auth.user.id,
      displayName: body.displayName,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      deviceId,
    });

    const res = NextResponse.json(
      {
        ok: true,
        user: updated.user,
        passwordChanged: updated.passwordChanged,
        message: updated.passwordChanged
          ? 'Đã đổi mật khẩu thành công. Các thiết bị khác sẽ cần đăng nhập lại.'
          : 'Đã cập nhật tên hiển thị thành công.',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );

    if (updated.refreshedSessionToken) {
      const cookieMaxAge =
        updated.user.role === 'admin'
          ? Math.min(SESSION_REMEMBER_TTL_SEC, ADMIN_SESSION_MAX_TTL_SEC)
          : SESSION_REMEMBER_TTL_SEC;
      res.cookies.set(SESSION_COOKIE_NAME, updated.refreshedSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(req),
        path: '/',
        maxAge: cookieMaxAge,
      });
    }

    return res;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isValidation =
      rawMsg.includes('Tên hiển thị') ||
      rawMsg.includes('Mật khẩu') ||
      rawMsg.includes('Không tìm thấy');
    const safe = resolveSafeApiError(err, 'Không thể cập nhật thông tin tài khoản.', {
      allowDomainMessage: isValidation,
      domainStatus: 400,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
