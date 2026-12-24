import { NextRequest, NextResponse } from 'next/server';
import {
  dbDeleteUserProgress,
  dbFindUserById,
  dbGetUserProgress,
  dbSaveUserProgress,
  toPublicUser,
} from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_PROGRESS_REQ_BYTES = 5_500_000;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const user = await dbFindUserById(id);
    if (!user) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const rec = await dbGetUserProgress(id, { isAdminRead: true });
    let payload: unknown = null;
    if (rec?.payloadJson) {
      try {
        payload = JSON.parse(rec.payloadJson);
      } catch {
        payload = null;
      }
    }
    return NextResponse.json(
      {
        ok: true,
        user: toPublicUser(user),
        updatedAt: rec?.updatedAt || null,
        stats: {
          wordsCount: rec?.wordsCount || 0,
          examsCount: rec?.examsCount || 0,
          lessonsCount: rec?.lessonsCount || 0,
          streakCount: rec?.streakCount || 0,
          payloadBytes: rec?.payloadBytes || 0,
        },
        payload,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đọc dữ liệu DB của người dùng.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const user = await dbFindUserById(id);
    if (!user) {
      return NextResponse.json(
        { error: 'Không tìm thấy tài khoản.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const rawBody = await readRequestTextWithByteLimit(req, MAX_PROGRESS_REQ_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        {
          error:
            rawBody.status === 413
              ? 'Dữ liệu tiến độ vượt quá giới hạn 5MB.'
              : 'Thiếu dữ liệu JSON hợp lệ.',
        },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { payload?: unknown } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { payload?: unknown };
    } catch {
      body = null;
    }
    if (!body || !body.payload) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu JSON hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const saved = await dbSaveUserProgress({
      userId: id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: true,
    });
    return NextResponse.json(
      {
        ok: true,
        updatedAt: saved.updatedAt,
        wordsCount: saved.wordsCount,
        examsCount: saved.examsCount,
        payloadBytes: saved.payloadBytes,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể lưu dữ liệu DB.' },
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
    await dbDeleteUserProgress({ userId: id, actor: auth.user.username });
    return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đặt lại dữ liệu DB.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
