import { NextResponse } from 'next/server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import {
  buildInstalledOtaExamPapers,
  getEffectiveLocalCatalogVersion,
  mergeWithOtaExams,
} from '@/lib/exam-ota-store.server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';

export const runtime = 'nodejs';

export async function GET() {
  const otaExams = buildInstalledOtaExamPapers();
  const baseExams = isExternalCopyrightedExamsEnabled()
    ? DRIVE_LIBRARY_EXAMS
    : DRIVE_LIBRARY_EXAMS.filter((e) => e.examOrigin === 'ai_generated');
  const merged = mergeWithOtaExams(baseExams);
  return NextResponse.json(
    {
      catalogVersion: getEffectiveLocalCatalogVersion(),
      otaCount: otaExams.length,
      totalExams: merged.length,
      otaExams,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
