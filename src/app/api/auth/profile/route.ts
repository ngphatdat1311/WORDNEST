import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  buildAccountPlanSummary,
  dbSelfUpdateAccount,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  MAX_ACTIVE_DEVICES_PER_USER,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
} from '@/lib/auth-db.server';
import { getUserLiveTutorQuotaSummary } from '@/lib/ai-quota-guard.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_PROFILE_PATCH_BYTES = 16 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
    const ua = req.headers.get('user-agent') || '';
    const [touched, liveQuota] = await Promise.all([
      dbTouchUserDevice({
        userId: auth.user.id,
        deviceId,
        userAgent: ua,
      }),
      getUserLiveTutorQuotaSummary(auth.user),
    ]);

    const devices = touched.devices.map((d) => ({
      ...d,
      isCurrent: d.id === deviceId,
    }));

    const res = NextResponse.json(
      {
        ok: true,
        user: auth.user,
        plan: buildAccountPlanSummary(auth.user, liveQuota.used),
        voiceQuota: {
          aoedeUsed: liveQuota.aoedeUsed,
          aoedeLimit: liveQuota.aoedeLimit,
        },
        devices,
        currentDeviceId: deviceId,
        maxDevices: MAX_ACTIVE_DEVICES_PER_USER,
        storageMode: getStorageMode(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );

    if (!existingDeviceId) {
      res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }

    return res;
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

    const updated = await dbSelfUpdateAccount({
      userId: auth.user.id,
      displayName: body.displayName,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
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
      res.cookies.set(SESSION_COOKIE_NAME, updated.refreshedSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }

    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Không thể cập nhật thông tin tài khoản.';
    const isValidation =
      message.includes('Tên hiển thị') ||
      message.includes('Mật khẩu') ||
      message.includes('Không tìm thấy');
    return NextResponse.json(
      { error: message },
      { status: isValidation ? 400 : 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
