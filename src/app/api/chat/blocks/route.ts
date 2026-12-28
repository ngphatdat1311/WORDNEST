import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import {
  ChatHttpError,
  chatListEligibleContacts,
  chatSetUserBlock,
} from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { blockedUsers } = await chatListEligibleContacts(auth.user);
    return NextResponse.json(
      { ok: true, blockedUsers },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ChatHttpError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: 'Không thể tải danh sách đã chặn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

async function handleBlockToggle(req: NextRequest, blocked: boolean) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.chatCreate, auth.user.id);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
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
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let targetUserId = '';
    try {
      const body = JSON.parse(raw.text || '{}') as { targetUserId?: unknown };
      targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await chatSetUserBlock(auth.user, targetUserId, blocked);
    return NextResponse.json(
      { ok: true, blocked, targetUserId },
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
      `[${blocked ? 'POST' : 'DELETE'} /api/chat/blocks] Failed:`,
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể cập nhật trạng thái chặn.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleBlockToggle(req, true);
}

export async function DELETE(req: NextRequest) {
  return handleBlockToggle(req, false);
}
