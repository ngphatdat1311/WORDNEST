import { NextRequest, NextResponse } from 'next/server';
import { dbGetUserProgress, dbSaveUserProgress, getStorageMode } from '@/lib/auth-db.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rec = await dbGetUserProgress(auth.user.id);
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
      storageMode: getStorageMode(),
      updatedAt: rec?.updatedAt || null,
      payload,
    });
  } catch (err) {
    console.error('[GET /api/auth/progress]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải tiến độ học từ DB.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await req.json().catch(() => null)) as { payload?: unknown } | null;
    if (!body || !body.payload) {
      return NextResponse.json({ error: 'Thiếu dữ liệu payload để đồng bộ.' }, { status: 400 });
    }
    const saved = await dbSaveUserProgress({
      userId: auth.user.id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: false,
    });
    return NextResponse.json({
      ok: true,
      storageMode: getStorageMode(),
      updatedAt: saved.updatedAt,
      wordsCount: saved.wordsCount,
      examsCount: saved.examsCount,
    });
  } catch (err) {
    console.error('[PUT /api/auth/progress]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể lưu tiến độ học lên DB.' },
      { status: 400 }
    );
  }
}
