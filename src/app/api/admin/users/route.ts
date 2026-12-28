import { NextRequest, NextResponse } from 'next/server';
import {
  formatAdminAuditDetail,
  hasAdminScope,
  isAdminOwner,
  type AdminScope,
} from '@/lib/admin-rbac';
import {
  dbCreateUser,
  dbListUsers,
  dbRecordAuditEvent,
  toPublicUser,
  UserRole,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ['support', 'class_ops', 'billing_ops']);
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
  const auth = await requireAdminScope(req, 'support');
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
      adminScopes?: AdminScope[];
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

    const requestedRole: UserRole =
      body.role === 'admin' || body.role === 'teacher' || body.role === 'club_leader'
        ? body.role
        : 'learner';

    if ((requestedRole === 'admin' || body.adminScopes !== undefined) && !isAdminOwner(auth.user)) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: body.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: 'Từ chối tạo tài khoản Admin hoặc gán nhóm quyền Admin (chỉ Chủ hệ thống mới được phép).',
        }),
      });
      return NextResponse.json(
        {
          error: 'Chỉ Chủ hệ thống (Owner) mới có quyền tạo tài khoản Admin hoặc gán nhóm quyền quản trị.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (
      (requestedRole === 'teacher' || requestedRole === 'club_leader') &&
      !hasAdminScope(auth.user, ['owner', 'class_ops'])
    ) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_scope_denied',
        target: body.username,
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối tạo tài khoản vai trò ${requestedRole} (cần quyền Quản lý lớp học hoặc Chủ hệ thống).`,
        }),
      });
      return NextResponse.json(
        {
          error:
            'Chỉ Chủ hệ thống hoặc Quản lý lớp học mới có quyền tạo tài khoản Giáo viên / Chủ nhiệm CLB.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const created = await dbCreateUser({
      username: body.username,
      displayName: body.displayName || body.username,
      password: body.password,
      role: requestedRole,
      adminScopes: requestedRole === 'admin' ? body.adminScopes : undefined,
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
