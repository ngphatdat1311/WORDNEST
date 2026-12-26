import { NextRequest, NextResponse } from 'next/server';
import { adminResolveQuestionFeedback } from '@/lib/admin-commercial.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import type { FeedbackStatus } from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as { id?: string; status?: FeedbackStatus };
    const id = String(body?.id || '').trim();
    const status: FeedbackStatus =
      body?.status === 'dismissed' ? 'dismissed' : body?.status === 'open' ? 'open' : 'resolved';
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu mã phản hồi cần cập nhật.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const updated = await adminResolveQuestionFeedback({
      id,
      status,
      resolvedBy: auth.user.username,
    });
    return NextResponse.json(
      { ok: updated, id, status },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[PATCH /api/admin/commercial/feedback]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể cập nhật trạng thái báo lỗi.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
