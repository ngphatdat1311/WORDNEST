import { NextRequest, NextResponse } from 'next/server';
import { getStorageMode } from '@/lib/auth-db.server';
import {
  getAuthenticatedUser,
  isLocalDevAutoLoginEnabled,
  PRIVATE_NO_STORE_HEADERS,
} from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    return NextResponse.json(
      {
        authenticated: Boolean(user),
        user,
        storageMode: getStorageMode(),
        ...(isLocalDevAutoLoginEnabled() ? { devAutoLogin: true } : {}),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json(
      { authenticated: false, user: null, storageMode: getStorageMode(), error: 'Lỗi kiểm tra phiên đăng nhập.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
