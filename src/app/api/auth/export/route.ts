import { NextRequest, NextResponse } from 'next/server';
import { POLICY_VERSION } from '@/lib/app-config';
import {
  dbGetUserProgress,
  dbListUserDevices,
  getStorageMode,
} from '@/lib/auth-db.server';
import {
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [devices, progressRecord] = await Promise.all([
      dbListUserDevices(auth.user.id),
      dbGetUserProgress(auth.user.id, { bearerToken: auth.sessionToken }),
    ]);

    let parsedProgressData: unknown = null;
    if (progressRecord?.payloadJson) {
      try {
        parsedProgressData = JSON.parse(progressRecord.payloadJson);
      } catch {
        parsedProgressData = null;
      }
    }

    const exportedAt = new Date().toISOString();
    const dateSlug = exportedAt.slice(0, 10);

    // Explicitly allowlist safe user fields — NEVER export passwordHash, totpSecret, recovery hashes, or raw googleSub
    const exportPayload = {
      schema: 'wordnest-personal-data-export-v1',
      exportedAt,
      policyVersion: POLICY_VERSION,
      storageMode: getStorageMode(),
      account: {
        id: auth.user.id,
        username: auth.user.username,
        email: auth.user.email ?? null,
        emailVerified: Boolean(auth.user.emailVerified),
        displayName: auth.user.displayName,
        role: auth.user.role,
        planTier: auth.user.planTier,
        planExpiresAt: auth.user.planExpiresAt ?? null,
        clubName: auth.user.clubName ?? null,
        googleLinked: Boolean(auth.user.googleSub),
        createdAt: auth.user.createdAt,
        updatedAt: auth.user.updatedAt,
        lastLoginAt: auth.user.lastLoginAt ?? null,
      },
      devices: devices.map((d) => ({
        id: d.id,
        deviceLabel: d.deviceLabel,
        browser: d.browser,
        os: d.os,
        lastActiveAt: d.lastActiveAt,
        createdAt: d.createdAt,
      })),
      progress: progressRecord
        ? {
            wordsCount: progressRecord.wordsCount,
            examsCount: progressRecord.examsCount,
            lessonsCount: progressRecord.lessonsCount,
            streakCount: progressRecord.streakCount,
            updatedAt: progressRecord.updatedAt,
            data: parsedProgressData,
          }
        : null,
    };

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="wordnest-personal-data-${dateSlug}.json"`,
      },
    });
  } catch (err) {
    captureServerError(err, { route: 'GET /api/auth/export' });
    return NextResponse.json(
      { error: 'Không thể xuất bản sao dữ liệu cá nhân lúc này. Vui lòng thử lại sau.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
