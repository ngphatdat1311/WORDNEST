import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { GOOGLE_OAUTH_STATE_COOKIE } from '@/lib/auth-self-signup.server';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

function resolveBaseOrigin(req: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.WORDNEST_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) return configured;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL('/?auth_error=google_not_configured', resolveBaseOrigin(req))
    );
  }

  const state = crypto.randomBytes(24).toString('base64url');
  const redirectUri = `${resolveBaseOrigin(req)}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
  });

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: 600,
  });
  return res;
}
