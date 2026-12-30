import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { GOOGLE_OAUTH_STATE_COOKIE } from '@/lib/auth-self-signup.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  resolvePublicAppOrigin,
  shouldUseSecureCookie,
} from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const rl = checkApiRateLimit(API_RATE_LIMITS.oauthFlow, getClientIp(req));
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
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL('/?auth_error=google_not_configured', resolvePublicAppOrigin(req))
    );
  }

  const state = crypto.randomBytes(24).toString('base64url');
  const redirectUri = `${resolvePublicAppOrigin(req)}/api/auth/google/callback`;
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
    secure: shouldUseSecureCookie(req),
    path: '/',
    maxAge: 600,
  });
  return res;
}
