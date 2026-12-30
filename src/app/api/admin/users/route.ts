import { NextRequest, NextResponse } from 'next/server';
import {
  formatAdminAuditDetail,
  hasAdminScope,
  isAdminOwner,
  type AdminScope,
} from '@/lib/admin-rbac';
import {
  callD1WorkerJson,
  dbCreateUser,
  dbListUsers,
  dbRecordAuditEvent,
  getStorageMode,
  toPublicUser,
  type PublicAuthUser,
  UserRole,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ['support', 'class_ops', 'billing_ops']);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rawLimit = req.nextUrl.searchParams.get('limit');
    const rawOffset = req.nextUrl.searchParams.get('offset');
    const hasPagination = rawLimit !== null || rawOffset !== null;
    if (hasPagination) {
      const limit = Math.max(1, Math.min(500, Math.floor(Number(rawLimit) || 100)));
      const offset = Math.max(0, Math.floor(Number(rawOffset) || 0));
      if (getStorageMode() === 'cloudflare_d1') {
        const res = await callD1WorkerJson<{
          users?: PublicAuthUser[];
          total?: number;
          hasMore?: boolean;
        }>(`/api/users?fields=public&limit=${limit}&offset=${offset}`, { method: 'GET' });
        const pageUsers = Array.isArray(res.users) ? res.users : [];
        const total = typeof res.total === 'number' ? res.total : pageUsers.length;
        return NextResponse.json(
          {
            ok: true,
            users: pageUsers,
            total,
            limit,
            offset,
            hasMore: typeof res.hasMore === 'boolean' ? res.hasMore : offset + pageUsers.length < total,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const allUsers = await dbListUsers(true);
      const sliced = allUsers.slice(offset, offset + limit).map(toPublicUser);
      return NextResponse.json(
        {
          ok: true,
          users: sliced,
          total: allUsers.length,
          limit,
          offset,
          hasMore: offset + sliced.length < allUsers.length,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const users = await dbListUsers(true);
    return NextResponse.json(
      { ok: true, users: users.map(toPublicUser), total: users.length },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể tải danh sách tài khoản.');
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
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
    const safe = resolveSafeApiError(err, 'Không thể tạo tài khoản mới.', {
      allowDomainMessage: true,
      domainStatus: 400,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
