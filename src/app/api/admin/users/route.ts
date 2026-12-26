import { NextRequest, NextResponse } from 'next/server';
import { dbCreateUser, dbListUsers, toPublicUser, UserRole } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const users = await dbListUsers(true);
    return NextResponse.json({ ok: true, users: users.map(toPublicUser) }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Dữ liệu yêu cầu quá lớn.' : 'Dữ liệu JSON không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      username?: string;
      displayName?: string;
      password?: string;
      role?: UserRole;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text);
    } catch {
      body = null;
    }

    if (!body?.username || !body?.password) {
      return NextResponse.json(
        { error: 'Cần nhập đầy đủ tên đăng nhập và mật khẩu.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const created = await dbCreateUser({
      username: body.username,
      displayName: body.displayName || body.username,
      password: body.password,
      role:
        body.role === 'admin' || body.role === 'teacher' || body.role === 'club_leader'
          ? body.role
          : 'learner',
      actor: auth.user.username,
    });
    return NextResponse.json(
      { ok: true, user: toPublicUser(created) },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tạo tài khoản mới.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
