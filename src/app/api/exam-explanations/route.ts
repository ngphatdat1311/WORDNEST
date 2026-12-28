import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '@/lib/ai-generated-exams-meta';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  canAccessExam,
  getPlanEntitlements,
  resolveEffectivePlanTier,
} from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/i;

interface RawStaticExplanationVocabItem {
  word: string;
  phonetic?: string;
  meaning: string;
  type?: string;
}

interface RawStaticExplanationEntry {
  answer?: string;
  explanationVi: string;
  translationVi?: string;
  distractorAnalysisVi?: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  vocabItems?: RawStaticExplanationVocabItem[];
}

interface RawStaticExplanationFile {
  examId?: string;
  count?: number;
  questions?: Record<string, RawStaticExplanationEntry>;
}

function getServerExplanationsBaseDir(): string {
  return path.resolve(process.cwd(), 'src', 'server-data', 'exam-explanations');
}

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rawExamId = (req.nextUrl.searchParams.get('examId') || '').trim();
  if (
    !rawExamId ||
    rawExamId.includes('..') ||
    rawExamId.includes('/') ||
    rawExamId.includes('\\') ||
    rawExamId.includes('\0') ||
    !SAFE_EXAM_ID_RE.test(rawExamId)
  ) {
    return NextResponse.json(
      { error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const tier = resolveEffectivePlanTier(auth.user);
  const access = canAccessExam(tier, rawExamId);
  const isNonOperationalFreeEntry =
    tier === 'free' && !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(rawExamId);
  if (!access.allowed || isNonOperationalFreeEntry) {
    return NextResponse.json(
      {
        error: 'Bộ đề này yêu cầu gói Tự Học trở lên.',
        requiredTier: access.requiredTier || 'self_study',
        upgradeUrl: '/bang-gia',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const baseDir = getServerExplanationsBaseDir();
  const targetPath = path.resolve(baseDir, `${rawExamId}.json`);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return NextResponse.json(
      { error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let parsed: RawStaticExplanationFile;
  try {
    const rawText = await fs.readFile(/*turbopackIgnore: true*/ targetPath, 'utf8');
    parsed = JSON.parse(rawText) as RawStaticExplanationFile;
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code === 'ENOENT') {
      return NextResponse.json(
        { error: 'Không tìm thấy ngân hàng lời giải cho đề thi này.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    console.error('[GET /api/exam-explanations] Failed to load explanation file:', err);
    return NextResponse.json(
      { error: 'Không thể tải lời giải đề thi lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rawQuestions =
    parsed?.questions && typeof parsed.questions === 'object' ? parsed.questions : {};

  const sortedEntries = Object.entries(rawQuestions)
    .filter(([, entry]) => Boolean(entry && typeof entry.explanationVi === 'string'))
    .sort((a, b) => Number(a[0]) - Number(b[0]));

  const totalAvailable = sortedEntries.length;
  const spec = getPlanEntitlements(tier);
  const limit = spec.staticExplanationFreeLimit;

  if (Number.isFinite(limit)) {
    const cap = Math.max(0, Math.floor(limit));
    const truncatedEntries = sortedEntries.slice(0, cap);
    const questions: Record<string, RawStaticExplanationEntry> = {};
    for (const [k, v] of truncatedEntries) {
      questions[k] = v;
    }
    return NextResponse.json(
      {
        examId: rawExamId,
        tier,
        count: truncatedEntries.length,
        questions,
        truncatedAt: cap,
        totalAvailable,
        locked: totalAvailable > truncatedEntries.length,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const questions: Record<string, RawStaticExplanationEntry> = {};
  for (const [k, v] of sortedEntries) {
    questions[k] = v;
  }

  return NextResponse.json(
    {
      examId: rawExamId,
      tier,
      count: sortedEntries.length,
      questions,
      truncatedAt: null,
      totalAvailable,
      locked: false,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
