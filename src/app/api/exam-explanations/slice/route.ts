import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '@/lib/ai-generated-exams-meta';
import { API_RATE_LIMITS, checkApiRateLimitUnits } from '@/lib/api-rate-limit.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  watermarkExplanationEntry,
  type WatermarkableExplanationEntry,
} from '@/lib/forensic-watermark.server';
import {
  canAccessExam,
  getPlanEntitlements,
  resolveEffectivePlanTier,
} from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/i;
const SAFE_ATTEMPT_ID_RE = /^[a-z0-9._:-]{1,80}$/i;
const MAX_SLICE_QUESTIONS = 10;

const SLICE_SECURITY_HEADERS = {
  'Cache-Control': 'private, no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
} as const;

interface RawStaticExplanationFile {
  examId?: string;
  count?: number;
  questions?: Record<string, WatermarkableExplanationEntry>;
}

interface SliceRequestBody {
  examId?: unknown;
  attemptId?: unknown;
  questionNumbers?: unknown;
}

function getServerExplanationsBaseDir(): string {
  return path.resolve(process.cwd(), 'src', 'server-data', 'exam-explanations');
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  let body: SliceRequestBody;
  try {
    body = (await req.json()) as SliceRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu yêu cầu không hợp lệ (JSON).' },
      { status: 400, headers: SLICE_SECURITY_HEADERS }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Dữ liệu yêu cầu không hợp lệ.' },
      { status: 400, headers: SLICE_SECURITY_HEADERS }
    );
  }

  const rawExamId = typeof body.examId === 'string' ? body.examId.trim() : '';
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
      { status: 400, headers: SLICE_SECURITY_HEADERS }
    );
  }

  let attemptId: string | undefined;
  if (body.attemptId !== undefined && body.attemptId !== null && body.attemptId !== '') {
    if (typeof body.attemptId !== 'string' || !SAFE_ATTEMPT_ID_RE.test(body.attemptId.trim())) {
      return NextResponse.json(
        { error: 'Mã lượt làm bài không hợp lệ.' },
        { status: 400, headers: SLICE_SECURITY_HEADERS }
      );
    }
    attemptId = body.attemptId.trim();
  }

  if (!Array.isArray(body.questionNumbers)) {
    return NextResponse.json(
      { error: 'Danh sách câu hỏi (questionNumbers) phải là mảng số nguyên.' },
      { status: 400, headers: SLICE_SECURITY_HEADERS }
    );
  }

  if (body.questionNumbers.length === 0 || body.questionNumbers.length > MAX_SLICE_QUESTIONS) {
    return NextResponse.json(
      { error: `Chỉ được yêu cầu từ 1 đến ${MAX_SLICE_QUESTIONS} câu hỏi mỗi lần.` },
      { status: 400, headers: SLICE_SECURITY_HEADERS }
    );
  }

  const uniqueQuestionsSet = new Set<number>();
  for (const item of body.questionNumbers) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 1 || item > 1000) {
      return NextResponse.json(
        { error: 'Số thứ tự câu hỏi phải là số nguyên dương hợp lệ (1..1000).' },
        { status: 400, headers: SLICE_SECURITY_HEADERS }
      );
    }
    uniqueQuestionsSet.add(item);
  }

  const requestedQuestions = Array.from(uniqueQuestionsSet).sort((a, b) => a - b);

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
      { status: 403, headers: SLICE_SECURITY_HEADERS }
    );
  }

  // Velocity limit: max 20 questions/minute AND 250 questions/day per authenticated user
  const velocityDecision = checkApiRateLimitUnits(
    [
      API_RATE_LIMITS.examExplanationsSlicePerMin,
      API_RATE_LIMITS.examExplanationsSlicePerDay,
    ],
    auth.user.id,
    requestedQuestions.length
  );

  if (!velocityDecision.allowed) {
    console.warn('[POST /api/exam-explanations/slice] Velocity limit exceeded', {
      bucket: velocityDecision.exceededBucket,
      examId: rawExamId,
      tier,
      requestedCount: requestedQuestions.length,
      retryAfterSec: velocityDecision.retryAfterSec,
    });
    return NextResponse.json(
      {
        error: 'Bạn đang xem lời giải quá nhanh. Vui lòng thử lại sau ít phút.',
        retryAfterSec: velocityDecision.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          ...SLICE_SECURITY_HEADERS,
          'Retry-After': String(velocityDecision.retryAfterSec),
        },
      }
    );
  }

  const baseDir = getServerExplanationsBaseDir();
  const targetPath = path.resolve(baseDir, `${rawExamId}.json`);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return NextResponse.json(
      { error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: SLICE_SECURITY_HEADERS }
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
        { status: 404, headers: SLICE_SECURITY_HEADERS }
      );
    }
    console.error('[POST /api/exam-explanations/slice] Failed to load explanation file:', err);
    return NextResponse.json(
      { error: 'Không thể tải lời giải đề thi lúc này.' },
      { status: 500, headers: SLICE_SECURITY_HEADERS }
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

  const allowedEntriesMap = new Map<number, WatermarkableExplanationEntry>();
  const allowedSlice = isTruncatedTier ? sortedEntries.slice(0, cap) : sortedEntries;
  for (const [k, v] of allowedSlice) {
    allowedEntriesMap.set(Number(k), v);
  }

  const questions: Record<string, WatermarkableExplanationEntry> = {};
  const lockedQuestionNumbers: number[] = [];

  for (const qNum of requestedQuestions) {
    const entry = allowedEntriesMap.get(qNum);
    if (entry) {
      questions[String(qNum)] = await watermarkExplanationEntry(entry, auth.user.id);
    } else if (isTruncatedTier && rawQuestions[String(qNum)]) {
      lockedQuestionNumbers.push(qNum);
    }
  }

  return NextResponse.json(
    {
      examId: rawExamId,
      ...(attemptId ? { attemptId } : {}),
      tier,
      count: Object.keys(questions).length,
      questions,
      truncatedAt: isTruncatedTier ? cap : null,
      totalAvailable,
      locked: isTruncatedTier && (lockedQuestionNumbers.length > 0 || totalAvailable > cap),
      ...(lockedQuestionNumbers.length > 0 ? { lockedQuestionNumbers } : {}),
    },
    { status: 200, headers: SLICE_SECURITY_HEADERS }
  );
}
