import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
} from '@/lib/auth-db.server';
import {
  findOrCreateGoogleUser,
  GOOGLE_OAUTH_STATE_COOKIE,
} from '@/lib/auth-self-signup.server';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

function resolveBaseOrigin(req: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.WORDNEST_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) return configured;
  return req.nextUrl.origin;
}

function redirectWithAuthError(req: NextRequest, code: string): NextResponse {
  const res = NextResponse.redirect(
    new URL(`/?auth_error=${encodeURIComponent(code)}`, resolveBaseOrigin(req)),
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  res.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return redirectWithAuthError(req, 'google_not_configured');
  }

  const errorParam = req.nextUrl.searchParams.get('error');
  if (errorParam) {
    return redirectWithAuthError(req, 'google_cancelled');
  }

  const code = (req.nextUrl.searchParams.get('code') || '').trim();
  const returnedState = (req.nextUrl.searchParams.get('state') || '').trim();
  const expectedState = (req.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value || '').trim();

  if (!code || !returnedState || !expectedState || returnedState !== expectedState) {
    return redirectWithAuthError(req, 'google_state_mismatch');
  }

  try {
    const redirectUri = `${resolveBaseOrigin(req)}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenRes.ok) {
      return redirectWithAuthError(req, 'google_token_exchange_failed');
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectWithAuthError(req, 'google_token_missing');
    }

    const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userInfoRes.ok) {
      return redirectWithAuthError(req, 'google_userinfo_failed');
    }
    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!profile.sub || !profile.email || !profile.email_verified) {
      return redirectWithAuthError(req, 'google_email_unverified');
    }

    const { user } = await findOrCreateGoogleUser({
      googleSub: profile.sub,
      email: profile.email,
      displayName: profile.name,
    });

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const deviceId = existingDeviceId || `dev_${crypto.randomBytes(8).toString('hex')}`;
    await dbTouchUserDevice({
      userId: user.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
    }).catch(() => {});

    const sessionToken = createSessionToken(user, SESSION_REMEMBER_TTL_SEC, deviceId);
    const res = NextResponse.redirect(new URL('/?google_auth=ok', resolveBaseOrigin(req)), {
      headers: PRIVATE_NO_STORE_HEADERS,
    });
    const secureCookie = process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:';
    res.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: SESSION_REMEMBER_TTL_SEC,
    });
    if (!existingDeviceId) {
      res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookie,
        path: '/',
        maxAge: SESSION_REMEMBER_TTL_SEC,
      });
    }
    return res;
  } catch (err) {
    console.error('[GET /api/auth/google/callback]', err);
    return redirectWithAuthError(req, 'google_internal_error');
  }
}
