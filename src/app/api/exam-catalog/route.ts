import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import {
  buildInstalledOtaExamPapers,
  getEffectiveLocalCatalogVersion,
  mergeWithOtaExams,
} from '@/lib/exam-ota-store.server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import { createCachedJsonResponse } from '@/lib/http-cache.server';

export const runtime = 'nodejs';

const EXAM_CATALOG_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

export async function GET(request: Request) {
  const otaExams = buildInstalledOtaExamPapers();
  const baseExams = isExternalCopyrightedExamsEnabled()
    ? DRIVE_LIBRARY_EXAMS
    : DRIVE_LIBRARY_EXAMS.filter((e) => e.examOrigin === 'ai_generated');
  const merged = mergeWithOtaExams(baseExams);

  return createCachedJsonResponse(
    request,
    {
      catalogVersion: getEffectiveLocalCatalogVersion(),
      otaCount: otaExams.length,
      totalExams: merged.length,
      otaExams,
    },
    {
      cacheControl: EXAM_CATALOG_CACHE_CONTROL,
    }
  );
}
