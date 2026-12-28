import { NextRequest, NextResponse } from 'next/server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { ChatHttpError, chatMarkConversationRead } from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const conversationId = String(id || '').trim();
  if (!conversationId) {
    return NextResponse.json(
      { error: 'Thiếu mã cuộc trò chuyện.' },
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
    let messageId: string | undefined;
    if (raw.text.trim()) {
      try {
        const body = JSON.parse(raw.text) as { messageId?: unknown };
        if (typeof body.messageId === 'string' && body.messageId.trim()) {
          messageId = body.messageId.trim();
        }
      } catch {
        return NextResponse.json(
          { error: 'Dữ liệu JSON không hợp lệ.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    const res = await chatMarkConversationRead(auth.user, conversationId, messageId);
    return NextResponse.json(
      { ok: true, lastReadAt: res.lastReadAt, lastReadMessageId: res.lastReadMessageId },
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
      '[POST /api/chat/conversations/:id/read] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể cập nhật trạng thái đã đọc.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
