import { NextResponse } from 'next/server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import {
  buildInstalledOtaExamPapers,
  getEffectiveLocalCatalogVersion,
  mergeWithOtaExams,
} from '@/lib/exam-ota-store.server';

export const runtime = 'nodejs';

export async function GET() {
  const otaExams = buildInstalledOtaExamPapers();
  const merged = mergeWithOtaExams(DRIVE_LIBRARY_EXAMS);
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
