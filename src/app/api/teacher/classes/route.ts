import { NextRequest, NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  requireTeacherOrAdminUser,
} from '@/lib/auth-session.server';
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
  try {
    const raw = await readRequestTextWithByteLimit(req, 64 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = (JSON.parse(raw.text || '{}') || {}) as {
      action?: 'create' | 'join';
      name?: string;
      clubName?: string;
      seatLimit?: number;
      joinCode?: string;
      studentCode?: string;
    };

    // Any authenticated learner can join a class using a 6-character join code
    if (body.action === 'join') {
      const auth = await requireAuthenticatedUser(req);
      if (auth.errorResponse) return auth.errorResponse;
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xử lý yêu cầu lớp học.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
