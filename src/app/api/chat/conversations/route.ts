import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import {
  ChatHttpError,
  chatListConversations,
  chatOpenOrCreateConversation,
} from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const summaryOnly = req.nextUrl.searchParams.get('summaryOnly') === '1';
    const data = await chatListConversations(auth.user, { summaryOnly });
    return NextResponse.json(
      {
        ok: true,
        conversations: data.conversations,
        totalUnread: data.totalUnread,
        pendingFriendRequests: data.pendingFriendRequests,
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
      '[GET /api/chat/conversations] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể tải danh sách cuộc trò chuyện.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const sysConfig = await getSystemConfig();
    if (!sysConfig.featureFlags.enableCommunityChat) {
      return NextResponse.json(
        {
          code: 'CHAT_DISABLED',
          error: 'Tính năng Tin nhắn cộng đồng đang tạm bảo trì. Vui lòng thử lại sau nhé.',
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  const rl = checkApiRateLimit(API_RATE_LIMITS.chatCreate, auth.user.id);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn mở cuộc trò chuyện quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 16 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { targetUserId?: unknown; support?: unknown; kind?: unknown; classId?: unknown } = {};
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as {
        targetUserId?: unknown;
        support?: unknown;
        kind?: unknown;
        classId?: unknown;
      };
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const res = await chatOpenOrCreateConversation(auth.user, {
      targetUserId: typeof body.targetUserId === 'string' ? body.targetUserId : undefined,
      support: body.support === true,
      kind: body.kind === 'class_group' ? 'class_group' : undefined,
      classId: typeof body.classId === 'string' ? body.classId : undefined,
    });
    return NextResponse.json(
      { ok: true, conversation: res.conversation, created: res.created },
      { status: res.created ? 201 : 200, headers: PRIVATE_NO_STORE_HEADERS }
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
      '[POST /api/chat/conversations] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể tạo cuộc trò chuyện lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
