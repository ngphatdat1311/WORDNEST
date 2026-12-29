import { NextRequest, NextResponse } from 'next/server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { listLearnerClassAssignments } from '@/lib/teacher-portal-db.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const memberships = await listLearnerClassAssignments({
      userId: auth.user.id,
      email: auth.user.emailVerified ? auth.user.email || null : null,
    });
    return NextResponse.json(
      { ok: true, memberships },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/learner/assignments] Failed:', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, memberships: [] },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
