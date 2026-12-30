import { NextRequest, NextResponse } from 'next/server';
import {
  dbGetUserProgress,
  dbSaveUserProgress,
  getStorageMode,
  ProgressConflictError,
} from '@/lib/auth-db.server';
import {
  ProgressPayloadTooLargeError,
  resolveMaxProgressBytes,
} from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const PROGRESS_ENVELOPE_OVERHEAD_BYTES = 64 * 1024;

function extractProgressCounts(payload: unknown): { words: number; customLessons: number } {
  if (!payload || typeof payload !== 'object') {
    return { words: 0, customLessons: 0 };
  }
  const obj = payload as Record<string, unknown>;
  const words = Array.isArray(obj.words) ? obj.words.length : 0;
  const customLessons = Array.isArray(obj.customLessons)
    ? obj.customLessons.length
    : Array.isArray(obj.dictationLessons)
      ? obj.dictationLessons.length
      : 0;
  return { words, customLessons };
}

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rec = await dbGetUserProgress(auth.user.id, { bearerToken: auth.sessionToken });
    let payload: unknown = null;
    if (rec?.payloadJson) {
      try {
        payload = JSON.parse(rec.payloadJson);
      } catch {
        payload = null;
      }
    }
    return NextResponse.json(
      {
        ok: true,
        storageMode: getStorageMode(),
        updatedAt: rec?.updatedAt || null,
        payload,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/auth/progress]', err);
    return NextResponse.json(
      { error: 'Không thể tải tiến độ học từ DB.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const maxProgressBytes = resolveMaxProgressBytes();
    const rawEnvelopeLimit = maxProgressBytes + PROGRESS_ENVELOPE_OVERHEAD_BYTES;
    const rawBody = await readRequestTextWithByteLimit(req, rawEnvelopeLimit);
    if (!rawBody.ok) {
      if (rawBody.status === 413) {
        const declaredLen = Number(req.headers.get('content-length') || '0');
        const payloadBytes =
          Number.isFinite(declaredLen) && declaredLen > rawEnvelopeLimit
            ? Math.floor(declaredLen)
            : rawEnvelopeLimit + 1;
        return NextResponse.json(
          {
            error: `Dữ liệu tiến độ vượt quá giới hạn tạm thời ${Math.floor(maxProgressBytes / 1024)}KB (PAYLOAD_TOO_LARGE).`,
            code: 'PAYLOAD_TOO_LARGE',
            maxBytes: maxProgressBytes,
            payloadBytes,
          },
          { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: 'Dữ liệu đồng bộ không hợp lệ.', code: 'INVALID_PAYLOAD' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { payload?: unknown; expectedUpdatedAt?: string | null } | null = null;
    try {
      body = JSON.parse(rawBody.text) as { payload?: unknown; expectedUpdatedAt?: string | null };
    } catch {
      body = null;
    }
    if (!body || !body.payload) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu payload để đồng bộ.', code: 'INVALID_PAYLOAD' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      return NextResponse.json(
        {
          error: 'Dữ liệu tiến độ học không hợp lệ (phải là JSON object).',
          code: 'INVALID_PAYLOAD',
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const hasExpectedUpdatedAt =
      Object.prototype.hasOwnProperty.call(body, 'expectedUpdatedAt') &&
      body.expectedUpdatedAt !== undefined;
    if (
      hasExpectedUpdatedAt &&
      body.expectedUpdatedAt !== null &&
      typeof body.expectedUpdatedAt !== 'string'
    ) {
      return NextResponse.json(
        { error: 'Tham số expectedUpdatedAt không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const expectedUpdatedAt = hasExpectedUpdatedAt ? (body.expectedUpdatedAt ?? null) : undefined;

    // Server-side Free tier quota enforcement for FSRS words (100) and custom Dictation lessons (5).
    // Preserves grandfathered data when a paid subscription expires by capping at Math.max(planLimit, existingCount).
    const effectiveTier = resolveEffectivePlanTier(auth.user);
    const planSpec = getPlanEntitlements(effectiveTier);
    const hasWordCap = Number.isFinite(planSpec.maxFsrsWords);
    const hasLessonCap = Number.isFinite(planSpec.maxCustomLessons);
    if (hasWordCap || hasLessonCap) {
      const incomingCounts = extractProgressCounts(body.payload);
      const exceedsBaseWordCap = hasWordCap && incomingCounts.words > planSpec.maxFsrsWords;
      const exceedsBaseLessonCap =
        hasLessonCap && incomingCounts.customLessons > planSpec.maxCustomLessons;

      if (exceedsBaseWordCap || exceedsBaseLessonCap) {
        let existingCounts = { words: 0, customLessons: 0 };
        const existingRec = await dbGetUserProgress(auth.user.id, {
          bearerToken: auth.sessionToken,
        });
        if (existingRec) {
          // BE-08: Prefer indexed wordsCount/lessonsCount columns instead of JSON-parsing up to 900KB
          if (
            typeof existingRec.wordsCount === 'number' &&
            typeof existingRec.lessonsCount === 'number'
          ) {
            existingCounts = {
              words: Math.max(0, existingRec.wordsCount),
              customLessons: Math.max(0, existingRec.lessonsCount),
            };
          } else if (existingRec.payloadJson) {
            try {
              existingCounts = extractProgressCounts(JSON.parse(existingRec.payloadJson));
            } catch {
              existingCounts = { words: 0, customLessons: 0 };
            }
          }
        }

        const allowedWords = hasWordCap
          ? Math.max(planSpec.maxFsrsWords, existingCounts.words)
          : Number.POSITIVE_INFINITY;
        if (incomingCounts.words > allowedWords) {
          return NextResponse.json(
            {
              error: `Gói Trải Nghiệm giới hạn tối đa ${planSpec.maxFsrsWords} từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!`,
              code: 'PLAN_LIMIT_FSRS_WORDS',
              limit: allowedWords,
              current: incomingCounts.words,
              upgradeUrl: '/bang-gia',
            },
            { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }

        const allowedLessons = hasLessonCap
          ? Math.max(planSpec.maxCustomLessons, existingCounts.customLessons)
          : Number.POSITIVE_INFINITY;
        if (incomingCounts.customLessons > allowedLessons) {
          return NextResponse.json(
            {
              error: `Gói Trải Nghiệm giới hạn tối đa ${planSpec.maxCustomLessons} bài Nghe YouTube/Audio. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!`,
              code: 'PLAN_LIMIT_CUSTOM_LESSONS',
              limit: allowedLessons,
              current: incomingCounts.customLessons,
              upgradeUrl: '/bang-gia',
            },
            { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
      }
    }

    const saved = await dbSaveUserProgress({
      userId: auth.user.id,
      payload: body.payload,
      actor: auth.user.username,
      isAdminEdit: false,
      bearerToken: auth.sessionToken,
      ...(hasExpectedUpdatedAt ? { expectedUpdatedAt } : {}),
    });
    return NextResponse.json(
      {
        ok: true,
        storageMode: getStorageMode(),
        updatedAt: saved.updatedAt,
        wordsCount: saved.wordsCount,
        examsCount: saved.examsCount,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ProgressConflictError) {
      let currentPayload: unknown = null;
      if (err.currentPayloadJson) {
        try {
          currentPayload = JSON.parse(err.currentPayloadJson);
        } catch {
          currentPayload = null;
        }
      }
      return NextResponse.json(
        {
          error: err.message,
          conflict: true,
          updatedAt: err.currentUpdatedAt,
          payload: currentPayload,
        },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (err instanceof ProgressPayloadTooLargeError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          maxBytes: err.maxBytes,
          payloadBytes: err.payloadBytes,
        },
        { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    console.error('[PUT /api/auth/progress]', err);
    return NextResponse.json(
      { error: 'Không thể lưu tiến độ học lên DB.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
