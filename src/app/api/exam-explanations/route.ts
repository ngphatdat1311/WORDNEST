import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '@/lib/ai-generated-exams-meta';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import { watermarkExplanationEntry } from '@/lib/forensic-watermark.server';
import {
  canAccessExam,
  getPlanEntitlements,
  resolveEffectivePlanTier,
} from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/i;
const EXPLANATION_RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
} as const;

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
      { status: 400, headers: EXPLANATION_RESPONSE_HEADERS }
    );
  }

  // Optional `?questions=101,102,103` slice filter (backwards-compatible when omitted)
  const rawQuestionsParam = req.nextUrl.searchParams.get('questions');
  let requestedQuestionSet: Set<number> | null = null;
  if (rawQuestionsParam !== null && rawQuestionsParam.trim() !== '') {
    const parts = rawQuestionsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0 || parts.length > 100) {
      return NextResponse.json(
        { error: 'Tham số questions không hợp lệ.' },
        { status: 400, headers: EXPLANATION_RESPONSE_HEADERS }
      );
    }
    const parsedNums = new Set<number>();
    for (const part of parts) {
      if (!/^\d{1,4}$/.test(part)) {
        return NextResponse.json(
          { error: 'Tham số questions chỉ chấp nhận các số câu nguyên dương.' },
          { status: 400, headers: EXPLANATION_RESPONSE_HEADERS }
        );
      }
      const n = Number(part);
      if (!Number.isInteger(n) || n < 1 || n > 1000) {
        return NextResponse.json(
          { error: 'Tham số questions chỉ chấp nhận các số câu trong khoảng 1..1000.' },
          { status: 400, headers: EXPLANATION_RESPONSE_HEADERS }
        );
      }
      parsedNums.add(n);
    }
    requestedQuestionSet = parsedNums;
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
      { status: 403, headers: EXPLANATION_RESPONSE_HEADERS }
    );
  }

  const baseDir = getServerExplanationsBaseDir();
  const targetPath = path.resolve(baseDir, `${rawExamId}.json`);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return NextResponse.json(
      { error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: EXPLANATION_RESPONSE_HEADERS }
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
        { status: 404, headers: EXPLANATION_RESPONSE_HEADERS }
      );
    }
    console.error('[GET /api/exam-explanations] Failed to load explanation file:', err);
    return NextResponse.json(
      { error: 'Không thể tải lời giải đề thi lúc này.' },
      { status: 500, headers: EXPLANATION_RESPONSE_HEADERS }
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
  const isTruncatedTier = Number.isFinite(limit);
  const cap = isTruncatedTier ? Math.max(0, Math.floor(limit)) : totalAvailable;

  const tierAllowedEntries = isTruncatedTier ? sortedEntries.slice(0, cap) : sortedEntries;
  const selectedEntries = requestedQuestionSet
    ? tierAllowedEntries.filter(([k]) => requestedQuestionSet.has(Number(k)))
    : tierAllowedEntries;

  const questions: Record<string, RawStaticExplanationEntry> = {};
  for (const [k, v] of selectedEntries) {
    questions[k] = await watermarkExplanationEntry(v, auth.user.id);
  }

  return NextResponse.json(
    {
      examId: rawExamId,
      tier,
      count: selectedEntries.length,
      questions,
      truncatedAt: isTruncatedTier ? cap : null,
      totalAvailable,
      locked: isTruncatedTier ? totalAvailable > tierAllowedEntries.length : false,
    },
    { status: 200, headers: EXPLANATION_RESPONSE_HEADERS }
  );
}
