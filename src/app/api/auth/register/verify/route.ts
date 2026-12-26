import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  getStorageMode,
  normalizeEmail,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  toPublicUser,
} from '@/lib/auth-db.server';
import { completeEmailRegistration } from '@/lib/auth-self-signup.server';
import { PRIVATE_NO_STORE_HEADERS, verifySameOriginRequest } from '@/lib/auth-session.server';
import { commercialVerifyOtp } from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  try {
    const raw = await readRequestTextWithByteLimit(req, 12 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu đăng ký không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as {
      email?: string;
      code?: string;
      displayName?: string;
      password?: string;
    };
    const email = normalizeEmail(body?.email || '');
    const code = String(body?.code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: 'Mã xác thực phải gồm đúng 6 chữ số.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const verified = await commercialVerifyOtp({
      email,
      purpose: 'register',
      code,
      maxAttempts: 5,
    });
    if (!verified.ok) {
      const msg =
        verified.reason === 'expired'
          ? 'Mã xác thực đã hết hạn (quá 10 phút). Vui lòng bấm gửi lại mã mới.'
          : verified.reason === 'too_many_attempts'
            ? 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng bấm gửi mã mới.'
            : 'Mã xác thực 6 số chưa chính xác. Vui lòng kiểm tra lại hộp thư.';
      return NextResponse.json(
        { error: msg, reason: verified.reason },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const created = await completeEmailRegistration({
      email,
      displayName: String(body?.displayName || ''),
      password: String(body?.password || ''),
    });

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
    await dbTouchUserDevice({
      userId: created.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
    }).catch(() => {});

    const token = createSessionToken(created, SESSION_REMEMBER_TTL_SEC, deviceId);
    const res = NextResponse.json(
      {
        ok: true,
        user: toPublicUser(created),
        storageMode: getStorageMode(),
      },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
    const secureCookie = process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:';
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: SESSION_REMEMBER_TTL_SEC,
    });
    if (!existingDeviceId) {
      res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookie,
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể hoàn tất đăng ký tài khoản.';
    const isClient =
      msg.includes('Email') || msg.includes('Tên hiển thị') || msg.includes('Mật khẩu');
    return NextResponse.json(
      { error: msg },
      { status: isClient ? 400 : 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
