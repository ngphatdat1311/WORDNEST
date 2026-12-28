import { NextRequest, NextResponse } from 'next/server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { ChatHttpError, chatListEligibleContacts } from '@/lib/chat-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await chatListEligibleContacts(auth.user);
    return NextResponse.json(
      {
        ok: true,
        contacts: data.contacts,
        blockedUsers: data.blockedUsers,
        classRooms: data.classRooms || [],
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
      '[GET /api/chat/contacts] Failed:',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Không thể tải danh bạ trò chuyện.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
