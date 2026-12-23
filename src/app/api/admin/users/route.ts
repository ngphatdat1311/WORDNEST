import { NextRequest, NextResponse } from 'next/server';
import { dbCreateUser, dbListUsers, toPublicUser, UserRole } from '@/lib/auth-db.server';
import { requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const users = await dbListUsers();
    return NextResponse.json({ ok: true, users: users.map(toPublicUser) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await req.json().catch(() => null)) as {
      username?: string;
      displayName?: string;
      password?: string;
      role?: UserRole;
    } | null;

    if (!body?.username || !body?.password) {
      return NextResponse.json(
        { error: 'Cần nhập đầy đủ tên đăng nhập và mật khẩu.' },
        { status: 400 }
      );
    }

    const created = await dbCreateUser({
      username: body.username,
      displayName: body.displayName || body.username,
      password: body.password,
      role: body.role === 'admin' ? 'admin' : 'learner',
      actor: auth.user.username,
    });
    return NextResponse.json({ ok: true, user: toPublicUser(created) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tạo tài khoản mới.' },
      { status: 400 }
    );
  }
}
