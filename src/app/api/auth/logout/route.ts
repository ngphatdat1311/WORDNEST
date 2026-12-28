import { NextRequest, NextResponse } from 'next/server';
import { DEVICE_COOKIE_NAME, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth-db.server';
import {
  DEFAULT_REMOTE_REVOKE_TIMEOUT_MS,
  extractUnverifiedTokenClaims,
  revokeOfflineAuthSession,
  revokeRemoteCloudSessionBounded,
} from '@/lib/auth/auth-storage.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  shouldUseSecureCookie,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import { purgeUserOtaPacks } from '@/lib/exam-ota-store.server';

export const runtime = 'nodejs';

const SEALER_CLEAR_BUDGET_MS = 800;

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const deviceCookie = req.cookies.get(DEVICE_COOKIE_NAME)?.value;

  // 0. Best-effort synchronous purge of per-user downloaded paid OTA exam packs (D3 / F12)
  // In Desktop Cloud Gateway mode, `sessionToken` is signed by Worker `SESSION_SECRET`, so local
  // `verifySessionToken` returns null; fall back to `extractUnverifiedTokenClaims` strictly to
  // compute the safe SHA-256 user pack subdir to purge on disk.
  try {
    const verifiedSession = verifySessionToken(sessionToken);
    const fallbackUid =
      !verifiedSession?.uid && sessionToken
        ? extractUnverifiedTokenClaims(sessionToken)?.uid
        : null;
    const purgeUid = verifiedSession?.uid || fallbackUid;
    if (purgeUid) {
      purgeUserOtaPacks(purgeUid);
    }
  } catch {
    // Non-fatal; Electron IPC lockActivePartition also purges users/<uidHash>/exam-packs
  }

  // 1. Revoke local snapshot & RAM cache first, then bounded sealer clear (<= 800 ms)
  const localResult = await revokeOfflineAuthSession({
    token: sessionToken,
    incrementGeneration: true,
    sealerClearTimeoutMs: SEALER_CLEAR_BUDGET_MS,
  });

  // 2. Bounded remote Worker revocation (<= 700 ms) if endpoint applies; RAM-only retry (5s/15s/45s max 3) on failure
  const remoteOutcome = await revokeRemoteCloudSessionBounded({
    token: sessionToken,
    deviceId: deviceCookie,
    timeoutMs: DEFAULT_REMOTE_REVOKE_TIMEOUT_MS,
  });

  const remoteRevoked: boolean | 'pending' =
    remoteOutcome === 'revoked' ? true : remoteOutcome === 'pending' ? 'pending' : false;

  // 3. Always clear session cookie unconditionally
  const res = NextResponse.json(
    {
      ok: true,
      localRevoked: localResult.localRevoked,
      bridgeCleared: localResult.bridgeCleared,
      ...(localResult.bridgeWarning ? { bridgeWarning: true } : {}),
      remoteRevoked,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(req),
    path: '/',
    maxAge: 0,
  });
  return res;
}
