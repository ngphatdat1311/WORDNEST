import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { ChatHttpError, chatCreateReport } from '@/lib/chat-db.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.chatReport, auth.user.id);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn đã gửi quá nhiều báo cáo gần đây. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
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
    const raw = await readRequestTextWithByteLimit(req, 8 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu báo cáo quá lớn hoặc không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      targetUserId?: unknown;
      conversationId?: unknown;
      messageId?: unknown;
      reason?: unknown;
      note?: unknown;
    } = {};
    try {
      body = (JSON.parse(raw.text || '{}') || {}) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const res = await chatCreateReport(auth.user, {
      targetUserId: typeof body.targetUserId === 'string' ? body.targetUserId : '',
      conversationId: typeof body.conversationId === 'string' ? body.conversationId : null,
      messageId: typeof body.messageId === 'string' ? body.messageId : null,
      reason: body.reason,
      note: body.note,
    });
    return NextResponse.json(
      { ok: true, report: res.report },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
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
      '[POST /api/chat/reports] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể gửi báo cáo lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
