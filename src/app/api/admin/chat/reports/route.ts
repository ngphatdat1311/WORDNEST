import { NextRequest, NextResponse } from 'next/server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAdminScope,
} from '@/lib/auth-session.server';
import { ChatHttpError, chatListReportsAdmin } from '@/lib/chat-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ['support', 'class_ops', 'content_ops']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await chatListReportsAdmin(auth.user);
    return NextResponse.json(
      { ok: true, reports: data.reports },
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
      '[GET /api/admin/chat/reports] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể tải danh sách báo cáo tin nhắn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
