import { NextRequest, NextResponse } from 'next/server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAdminUser,
} from '@/lib/auth-session.server';
import {
  ChatHttpError,
  chatUpdateReportStatusAdmin,
} from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const reportId = String(id || '').trim();
  if (!reportId) {
    return NextResponse.json(
      { error: 'Thiếu mã báo cáo vi phạm.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { status?: unknown } = {};
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as { status?: unknown };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const res = await chatUpdateReportStatusAdmin(auth.user, reportId, body.status);
    return NextResponse.json(
      { ok: true, report: res.report },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ChatHttpError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    console.error(
      '[PATCH /api/admin/chat/reports/:id] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể cập nhật trạng thái báo cáo.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
