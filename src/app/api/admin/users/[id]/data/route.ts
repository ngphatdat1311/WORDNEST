import { NextRequest, NextResponse } from 'next/server';
import {
  dbDeleteUserProgress,
  dbFindUserById,
  dbGetUserProgress,
  dbSaveUserProgress,
  toPublicUser,
} from '@/lib/auth-db.server';
import { requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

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
      return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 });
    }
    const rec = await dbGetUserProgress(id);
    let payload: unknown = null;
    if (rec?.payloadJson) {
      try {
        payload = JSON.parse(rec.payloadJson);
      } catch {
        payload = null;
      }
    }
    return NextResponse.json({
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
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đọc dữ liệu DB của người dùng.' },
      { status: 500 }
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
      return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 });
    }
    const body = (await req.json().catch(() => null)) as { payload?: unknown } | null;
    if (!body || !body.payload) {
      return NextResponse.json({ error: 'Thiếu dữ liệu JSON hợp lệ.' }, { status: 400 });
    }
    const saved = await dbSaveUserProgress({
      userId: id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: true,
    });
    return NextResponse.json({
      ok: true,
      updatedAt: saved.updatedAt,
      wordsCount: saved.wordsCount,
      examsCount: saved.examsCount,
      payloadBytes: saved.payloadBytes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể lưu dữ liệu DB.' },
      { status: 400 }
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
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đặt lại dữ liệu DB.' },
      { status: 400 }
    );
  }
}
