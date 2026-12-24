import { NextRequest, NextResponse } from 'next/server';
import { invalidateCloudMeCache, SESSION_COOKIE_NAME } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, verifySameOriginRequest } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;
  invalidateCloudMeCache(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const res = NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: 0,
  });
  return res;
}
