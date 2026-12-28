import { NextRequest, NextResponse } from 'next/server';
import { buildAiGeneratedExamsMeta } from '@/lib/ai-generated-exams-meta';
import { getAuthenticatedUser, PRIVATE_NO_STORE_HEADERS } from '@/lib/auth-session.server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import {
  buildInstalledOtaExamPapers,
  getEffectiveLocalCatalogVersion,
  mergeWithOtaExams,
} from '@/lib/exam-ota-store.server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import { resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import type { ExamPaper } from '@/types/exam';

export const runtime = 'nodejs';

function stripKeysFromExamPaper(exam: ExamPaper): ExamPaper {
  return {
    ...exam,
    questions: exam.questions.map((q) => ({
      ...q,
      correctAnswer: '',
      hasAnswerKey: false,
    })),
  };
}

/**
 * GET /api/exam-catalog
 * Returns metadata-only OTA exam catalog with ZERO `correctAnswer` values
 * and strict `Cache-Control: private, no-store, max-age=0` headers (`MR-03`).
 */
export async function GET(request: Request | NextRequest) {
  const nextReq = request instanceof NextRequest ? request : new NextRequest(request.url, { headers: request.headers });
  const user = await getAuthenticatedUser(nextReq);
  const tier = resolveEffectivePlanTier(user);
  const canReadUserPaidOta = Boolean(user && tier !== 'free');
  const otaScopeUserId = canReadUserPaidOta ? user!.id : null;

  const rawOtaExams = canReadUserPaidOta ? buildInstalledOtaExamPapers(otaScopeUserId) : [];
  const otaExams = rawOtaExams.map(stripKeysFromExamPaper);

  const baseExams = isExternalCopyrightedExamsEnabled()
    ? DRIVE_LIBRARY_EXAMS.map(stripKeysFromExamPaper)
    : buildAiGeneratedExamsMeta();
  const merged = mergeWithOtaExams(baseExams, otaScopeUserId);

  return NextResponse.json(
    {
      catalogVersion: getEffectiveLocalCatalogVersion(otaScopeUserId),
      otaCount: otaExams.length,
      totalExams: merged.length,
      otaExams,
    },
    {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        Vary: 'Cookie, Authorization',
      },
    }
  );
}
