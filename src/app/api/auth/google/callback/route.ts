import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  dbIsDeviceActive,
  dbTouchUserDevice,
  DEVICE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_REMEMBER_TTL_SEC,
} from '@/lib/auth-db.server';
import {
  ADMIN_GOOGLE_OAUTH_BLOCKED_MSG,
  findOrCreateGoogleUser,
  GOOGLE_OAUTH_STATE_COOKIE,
} from '@/lib/auth-self-signup.server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  resolvePublicAppOrigin,
  shouldUseSecureCookie,
} from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

function redirectWithAuthError(req: NextRequest, code: string): NextResponse {
  const res = NextResponse.redirect(
    new URL(`/?auth_error=${encodeURIComponent(code)}`, resolvePublicAppOrigin(req)),
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  res.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const rl = checkApiRateLimit(API_RATE_LIMITS.oauthFlow, getClientIp(req));
  if (!rl.allowed) {
    return redirectWithAuthError(req, 'rate_limited');
  }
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

  const stateMatches =
    Boolean(returnedState && expectedState) &&
    returnedState.length === expectedState.length &&
    crypto.timingSafeEqual(Buffer.from(returnedState), Buffer.from(expectedState));
  if (!code || !stateMatches) {
    return redirectWithAuthError(req, 'google_state_mismatch');
  }

  try {
    const redirectUri = `${resolvePublicAppOrigin(req)}/api/auth/google/callback`;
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

    // Defense-in-depth (T7-04): NEVER issue a session cookie for admin accounts via Google OAuth
    if (user.role === 'admin') {
      return redirectWithAuthError(req, 'admin_google_blocked');
    }

    const existingDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim();
    const canReuseDeviceId = existingDeviceId
      ? await dbIsDeviceActive(user.id, existingDeviceId).catch(() => false)
      : false;
    const deviceId =
      existingDeviceId && canReuseDeviceId
        ? existingDeviceId
        : `dev_${crypto.randomBytes(8).toString('hex')}`;
    await dbTouchUserDevice({
      userId: user.id,
      deviceId,
      userAgent: req.headers.get('user-agent') || '',
      maxDevices: getPlanEntitlements(resolveEffectivePlanTier(user)).maxActiveDevices,
    }).catch(() => {});

    const sessionToken = createSessionToken(user, SESSION_REMEMBER_TTL_SEC, deviceId);
    const res = NextResponse.redirect(new URL('/?google_auth=ok', resolvePublicAppOrigin(req)), {
      headers: PRIVATE_NO_STORE_HEADERS,
    });
    const secureCookie = shouldUseSecureCookie(req);
    res.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/',
      maxAge: SESSION_REMEMBER_TTL_SEC,
    });
    if (!existingDeviceId || existingDeviceId !== deviceId) {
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
    if (
      err instanceof Error &&
      (err.message === ADMIN_GOOGLE_OAUTH_BLOCKED_MSG || err.message.includes('Quản trị viên'))
    ) {
      return redirectWithAuthError(req, 'admin_google_blocked');
    }
    captureServerError(err, { route: 'GET /api/auth/google/callback' });
    console.error('[GET /api/auth/google/callback]', err);
    return redirectWithAuthError(req, 'google_internal_error');
  }
}
