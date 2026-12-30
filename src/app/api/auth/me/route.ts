import { NextRequest, NextResponse } from 'next/server';
import { DEVICE_COOKIE_NAME, getStorageMode, SESSION_COOKIE_NAME } from '@/lib/auth-db.server';
import {
  isLocalDevAutoLoginEnabled,
  PRIVATE_NO_STORE_HEADERS,
  resolveAuthenticatedSession,
} from '@/lib/auth-session.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { user, deviceEvicted, transientError } = await resolveAuthenticatedSession(req, { bypassCache: true });
    if (transientError) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          transientError: true,
          storageMode: getStorageMode(),
          error: 'Máy chủ xác thực đang tạm bận. Vui lòng thử lại sau giây lát.',
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const effectivePlanTier = user ? resolveEffectivePlanTier(user) : 'free';
    const res = NextResponse.json(
      {
        authenticated: Boolean(user),
        user,
        effectivePlanTier,
        entitlements: user ? getPlanEntitlements(effectivePlanTier) : null,
        deviceEvicted,
        storageMode: getStorageMode(),
        ...(isLocalDevAutoLoginEnabled() ? { devAutoLogin: true } : {}),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
    if (deviceEvicted) {
      res.cookies.delete(SESSION_COOKIE_NAME);
      res.cookies.delete(DEVICE_COOKIE_NAME);
    }
    return res;
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json(
      { authenticated: false, user: null, storageMode: getStorageMode(), error: 'Lỗi kiểm tra phiên đăng nhập.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
