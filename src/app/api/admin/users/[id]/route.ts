import { NextRequest, NextResponse } from 'next/server';
import {
  dbDeleteUser,
  dbUpdateUser,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
  toPublicUser,
  UserRole,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Dữ liệu yêu cầu quá lớn.' : 'Dữ liệu JSON không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      displayName?: string;
      role?: UserRole;
      disabled?: boolean;
      mustChangePassword?: boolean;
      newPassword?: string;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text);
    } catch {
      body = null;
    }

    const updated = await dbUpdateUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      displayName: body?.displayName,
      role: body?.role,
      disabled: body?.disabled,
      mustChangePassword: body?.mustChangePassword,
      newPassword: body?.newPassword,
    });
    const res = NextResponse.json({ ok: true, user: toPublicUser(updated) }, { headers: PRIVATE_NO_STORE_HEADERS });
    if (updated._refreshedSessionToken) {
      res.cookies.set(SESSION_COOKIE_NAME, updated._refreshedSessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    await dbDeleteUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
    });
    return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xóa tài khoản.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
