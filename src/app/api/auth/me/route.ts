import { NextRequest, NextResponse } from 'next/server';
import { getStorageMode } from '@/lib/auth-db.server';
import { getAuthenticatedUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    return NextResponse.json({
      authenticated: Boolean(user),
      user,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json(
      { authenticated: false, user: null, storageMode: getStorageMode(), error: 'Lỗi kiểm tra phiên đăng nhập.' },
      { status: 500 }
    );
  }
}
