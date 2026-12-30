import { NextRequest, NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  requireTeacherOrAdminUser,
} from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import {
  createTeacherClassroom,
  joinClassByCode,
  listTeacherClasses,
} from '@/lib/teacher-portal-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireTeacherOrAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const classes = await listTeacherClasses(auth.user.id, auth.user.role === 'admin');
    return NextResponse.json({ ok: true, classes }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[GET /api/teacher/classes]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Không thể tải danh sách lớp học lúc này. Vui lòng thử lại sau.' },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  // ARCH-012: Enforce CSRF + authentication BEFORE buffering or parsing the 64 KB body
  const baseAuth = await requireAuthenticatedUser(req);
  if (baseAuth.errorResponse) return baseAuth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 64 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      action?: 'create' | 'join';
      name?: string;
      clubName?: string;
      seatLimit?: number;
      joinCode?: string;
      studentCode?: string;
    };
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Any authenticated learner can join a class using a 6-character join code
    if (body.action === 'join') {
      const auth = baseAuth;
      const rl = checkApiRateLimit(
        {
          bucket: 'teacher_join',
          maxRequests: 15,
          windowMs: 10 * 60_000,
        },
        auth.user.id
      );
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Bạn thử mã lớp quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
          {
            status: 429,
            headers: {
              ...PRIVATE_NO_STORE_HEADERS,
              'Retry-After': String(rl.retryAfterSec),
            },
          }
        );
      }
      const joined = await joinClassByCode({
        joinCode: String(body.joinCode || ''),
        userId: auth.user.id,
        username: auth.user.username,
        displayName: auth.user.displayName,
        email: auth.user.emailVerified ? auth.user.email : null,
        studentCode: body.studentCode,
      });
      return NextResponse.json(
        { ok: true, classroom: { id: joined.id, name: joined.name, clubName: joined.clubName, joinCode: joined.joinCode } },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const auth = await requireTeacherOrAdminUser(req);
    if (auth.errorResponse) return auth.errorResponse;
    const createRl = checkApiRateLimit(
      { bucket: 'teacher_create_class', maxRequests: 20, windowMs: 10 * 60_000 },
      auth.user.id
    );
    if (!createRl.allowed) {
      return NextResponse.json(
        { error: `Bạn thao tác tạo lớp quá nhanh. Vui lòng thử lại sau ${createRl.retryAfterSec} giây.` },
        {
          status: 429,
          headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(createRl.retryAfterSec) },
        }
      );
    }
    if (!body.name || !body.name.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tên lớp học hoặc Câu lạc bộ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const created = await createTeacherClassroom({
      ownerUserId: auth.user.id,
      ownerName: auth.user.displayName,
      name: body.name,
      clubName: body.clubName,
      seatLimit: body.seatLimit,
      isAdmin: auth.user.role === 'admin',
    });

    return NextResponse.json(
      { ok: true, classroom: created },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể xử lý yêu cầu lớp học.', {
      allowDomainMessage: true,
      domainStatus: 400,
      defaultStatus: 500,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
