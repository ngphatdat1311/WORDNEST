import { NextRequest, NextResponse } from 'next/server';
import {
  dbFindUserById,
  PublicAuthUser,
  SESSION_COOKIE_NAME,
  toPublicUser,
  verifySessionToken,
} from './auth-db.server';

export async function getAuthenticatedUser(req: NextRequest): Promise<PublicAuthUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const record = await dbFindUserById(payload.uid);
  if (!record || record.disabled) return null;
  return toPublicUser(record);
}

export async function requireAuthenticatedUser(
  req: NextRequest
): Promise<{ user: PublicAuthUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.' },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdminUser(
  req: NextRequest
): Promise<{ user: PublicAuthUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth;
  if (auth.user.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền thực hiện thao tác này.' },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export function getClientIp(req: NextRequest): string {
  const trustedHeader = (process.env.TRUSTED_PROXY_HEADER || '').trim().toLowerCase();
  if (trustedHeader) {
    const val = req.headers.get(trustedHeader);
    if (val) return val.split(',')[0].trim();
  }
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}
