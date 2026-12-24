import { NextRequest, NextResponse } from 'next/server';
import { dbGetUserProgress, dbSaveUserProgress, getStorageMode } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_PROGRESS_REQ_BYTES = 5_500_000;

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rec = await dbGetUserProgress(auth.user.id, { bearerToken: auth.sessionToken });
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
        storageMode: getStorageMode(),
        updatedAt: rec?.updatedAt || null,
        payload,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/auth/progress]', err);
    return NextResponse.json(
      { error: 'Không thể tải tiến độ học từ DB.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_PROGRESS_REQ_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        {
          error:
            rawBody.status === 413
              ? 'Dữ liệu tiến độ vượt quá giới hạn 5MB.'
              : 'Dữ liệu đồng bộ không hợp lệ.',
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
        { error: 'Thiếu dữ liệu payload để đồng bộ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const saved = await dbSaveUserProgress({
      userId: auth.user.id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: false,
      bearerToken: auth.sessionToken,
    });
    return NextResponse.json(
      {
        ok: true,
        storageMode: getStorageMode(),
        updatedAt: saved.updatedAt,
        wordsCount: saved.wordsCount,
        examsCount: saved.examsCount,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[PUT /api/auth/progress]', err);
    const msg = err instanceof Error ? err.message : '';
    const isValidation = msg.includes('không hợp lệ') || msg.includes('vượt quá giới hạn');
    const status = msg.includes('vượt quá giới hạn') ? 413 : isValidation ? 400 : 500;
    return NextResponse.json(
      { error: isValidation ? msg : 'Không thể lưu tiến độ học lên DB.' },
      { status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
