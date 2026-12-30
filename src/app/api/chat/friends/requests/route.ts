import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { ChatHttpError, chatSendFriendRequest } from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { getSystemConfig } from '@/lib/system-config.server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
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

  try {
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { handle?: unknown; targetUserId?: unknown; note?: unknown } = {};
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const rl = checkApiRateLimit(API_RATE_LIMITS.chatFriendRequest, auth.user.id);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Bạn gửi lời mời kết bạn quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
        {
          status: 429,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            'Retry-After': String(rl.retryAfterSec),
          },
        }
      );
    }

    const res = await chatSendFriendRequest(auth.user, {
      handle: body.handle,
      targetUserId: body.targetUserId,
      note: body.note,
    });
    const status = res.deduplicated || res.alreadyFriends || res.autoAccepted ? 200 : 201;
    return NextResponse.json(
      { ok: true, ...res },
      { status, headers: PRIVATE_NO_STORE_HEADERS }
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
      '[POST /api/chat/friends/requests] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể gửi lời mời kết bạn lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
