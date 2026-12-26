import { NextRequest, NextResponse } from 'next/server';
import { getStorageMode, SESSION_COOKIE_NAME } from '@/lib/auth-db.server';
import {
  isLocalDevAutoLoginEnabled,
  PRIVATE_NO_STORE_HEADERS,
  resolveAuthenticatedSession,
} from '@/lib/auth-session.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { user, deviceEvicted } = await resolveAuthenticatedSession(req);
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
