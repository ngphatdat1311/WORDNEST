import { NextRequest, NextResponse } from 'next/server';
import {
  dbListUserDevices,
  dbRevokeUserDevice,
  DEVICE_COOKIE_NAME,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { getMaxActiveDevicesForTier, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const currentDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || null;
    const rawDevices = await dbListUserDevices(auth.user.id);
    const maxDevices = getMaxActiveDevicesForTier(resolveEffectivePlanTier(auth.user));
    return NextResponse.json(
      {
        ok: true,
        devices: rawDevices.map((d) => ({ ...d, isCurrent: Boolean(currentDeviceId && d.id === currentDeviceId) })),
        currentDeviceId,
        maxDevices,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/auth/devices]', err);
    return NextResponse.json(
      { error: 'Không thể tải danh sách thiết bị.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawBody = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Yêu cầu không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: { deviceId?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { deviceId?: string };
    } catch {
      body = null;
    }

    const deviceId = String(body?.deviceId || '').trim();
    if (!deviceId) {
      return NextResponse.json(
        { error: 'Thiếu mã thiết bị cần đăng xuất.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const currentDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || null;
    if (currentDeviceId && deviceId === currentDeviceId) {
      return NextResponse.json(
        { error: 'Đây là thiết bị bạn đang dùng. Vui lòng bấm nút "Đăng xuất" ở bên dưới.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await dbRevokeUserDevice({
      userId: auth.user.id,
      deviceId,
      actor: auth.user.username,
    });

    return NextResponse.json(
      {
        ok: true,
        removed: result.removed,
        devices: result.devices.map((d) => ({
          ...d,
          isCurrent: Boolean(currentDeviceId && d.id === currentDeviceId),
        })),
        message: 'Đã đăng xuất thiết bị kia khỏi tài khoản.',
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể đăng xuất thiết bị.', {
      allowDomainMessage: true,
      domainStatus: 400,
      defaultStatus: 500,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
