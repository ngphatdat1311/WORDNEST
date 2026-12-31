import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import {
  ChatHttpError,
  chatListMessages,
  chatSendMessage,
} from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const sysCfg = await getSystemConfig().catch(() => null);
    if (sysCfg && sysCfg.featureFlags.enableCommunityChat === false) {
      return NextResponse.json(
        {
          code: 'CHAT_DISABLED',
          error: 'Tính năng trò chuyện cộng đồng đang tạm bảo trì. Vui lòng quay lại sau.',
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  const { id } = await context.params;
  const conversationId = String(id || '').trim();
  if (!conversationId) {
    return NextResponse.json(
      { error: 'Thiếu mã cuộc trò chuyện.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const sp = req.nextUrl.searchParams;
    const data = await chatListMessages(auth.user, conversationId, {
      afterCreatedAt: sp.get('afterCreatedAt') || undefined,
      afterId: sp.get('afterId') || undefined,
      beforeCreatedAt: sp.get('beforeCreatedAt') || undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
    });
    return NextResponse.json(
      {
        ok: true,
        messages: data.messages,
        conversation: data.conversation,
        hasMoreOlder: data.hasMoreOlder,
      },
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
      '[GET /api/chat/conversations/:id/messages] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể tải lịch sử tin nhắn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const sysCfg = await getSystemConfig().catch(() => null);
    if (sysCfg && sysCfg.featureFlags.enableCommunityChat === false) {
      return NextResponse.json(
        {
          code: 'CHAT_DISABLED',
          error: 'Tính năng trò chuyện cộng đồng đang tạm bảo trì. Vui lòng quay lại sau.',
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  const { id } = await context.params;
  const conversationId = String(id || '').trim();
  if (!conversationId) {
    return NextResponse.json(
      { error: 'Thiếu mã cuộc trò chuyện.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 1024 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Nội dung yêu cầu quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { body?: unknown; clientMessageId?: unknown; contentRef?: unknown } = {};
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as {
        body?: unknown;
        clientMessageId?: unknown;
        contentRef?: unknown;
      };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const rl = checkApiRateLimit(API_RATE_LIMITS.chatSend, auth.user.id);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Bạn gửi tin quá nhanh. Vui lòng đợi ${rl.retryAfterSec} giây.` },
        {
          status: 429,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            'Retry-After': String(rl.retryAfterSec),
          },
        }
      );
    }

    const res = await chatSendMessage(auth.user, conversationId, {
      body: body.body,
      clientMessageId: body.clientMessageId,
      contentRef: body.contentRef,
    });
    return NextResponse.json(
      { ok: true, message: res.message, deduplicated: res.deduplicated },
      { status: res.deduplicated ? 200 : 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ChatHttpError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: err.status,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            ...(err.retryAfterSec ? { 'Retry-After': String(err.retryAfterSec) } : {}),
          },
        }
      );
    }
    console.error(
      '[POST /api/chat/conversations/:id/messages] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể gửi tin nhắn lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
