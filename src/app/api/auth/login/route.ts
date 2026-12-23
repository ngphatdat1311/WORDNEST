import { NextRequest, NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  checkUsernameLoginRateLimit,
  clearLoginFailures,
  clearUsernameLoginFailures,
  createSessionToken,
  dbFindUserByUsername,
  dbMarkUserLogin,
  getStorageMode,
  normalizeUsername,
  recordLoginFailure,
  recordUsernameLoginFailure,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  SESSION_SHORT_TTL_SEC,
  toPublicUser,
  verifyPassword,
} from '@/lib/auth-db.server';
import { getClientIp, verifySameOriginRequest } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  try {
    const body = (await req.json().catch(() => null)) as {
      username?: string;
      password?: string;
      rememberMe?: boolean;
    } | null;
    const username = normalizeUsername(body?.username || '');
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = body?.rememberMe !== false;

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' },
        { status: 400 }
      );
    }

    const rateKey = `${getClientIp(req)}::${username}`;
    const rate = checkLoginRateLimit(rateKey);
    const userRate = checkUsernameLoginRateLimit(username);
    if (!rate.allowed || !userRate.allowed) {
      const waitSec = Math.max(rate.retryAfterSec || 0, userRate.retryAfterSec || 0);
      return NextResponse.json(
        { error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${waitSec} giây.` },
        { status: 429 }
      );
    }

    const user = await dbFindUserByUsername(username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(rateKey);
      recordUsernameLoginFailure(username);
      return NextResponse.json(
        { error: 'Tên đăng nhập hoặc mật khẩu không đúng.' },
        { status: 401 }
      );
    }

    if (user.disabled) {
      return NextResponse.json(
        { error: 'Tài khoản này đang bị Admin tạm khóa. Vui lòng liên hệ quản trị viên.' },
        { status: 403 }
      );
    }

    clearLoginFailures(rateKey);
    clearUsernameLoginFailures(username);
    await dbMarkUserLogin(user.id, user.username);

    const tokenTtl = rememberMe ? SESSION_REMEMBER_TTL_SEC : SESSION_SHORT_TTL_SEC;
    const token = createSessionToken(user, tokenTtl);
    const res = NextResponse.json({
      ok: true,
      user: toPublicUser({ ...user, lastLoginAt: new Date().toISOString() }),
      storageMode: getStorageMode(),
      rememberMe,
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
      path: '/',
      ...(rememberMe ? { maxAge: SESSION_REMEMBER_TTL_SEC } : {}),
    });
    return res;
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi máy chủ khi đăng nhập.' },
      { status: 500 }
    );
  }
}
