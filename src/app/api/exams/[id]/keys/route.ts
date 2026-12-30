import { NextRequest, NextResponse } from 'next/server';
import { getServerExamAnswerKeys } from '@/lib/ai-exam-answer-keys.server';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '@/lib/ai-generated-exams-meta';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { canAccessExam, resolveEffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(API_RATE_LIMITS.examKeysRead, `exam-keys:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Bạn tải đáp án quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec || 30),
        },
      }
    );
  }

  const { id: rawId } = await context.params;
  const examId = String(rawId || '').trim();
  if (!examId || examId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(examId)) {
    return NextResponse.json(
      { ok: false, error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const tier = resolveEffectivePlanTier(auth.user);
  const access = canAccessExam(tier, examId);
  const isNonOperationalFreeEntry =
    tier === 'free' && !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId);

  if (!access.allowed || isNonOperationalFreeEntry) {
    return NextResponse.json(
      {
        ok: false,
        code: 'PLAN_EXPIRED_RENEW_REQUIRED',
        error: access.reasonVi || 'Bộ đề này yêu cầu gói Tự Học trở lên.',
        requiredTier: access.requiredTier || 'self_study',
        upgradeUrl: '/bang-gia',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const keyMap = getServerExamAnswerKeys(examId);
  if (!keyMap || Object.keys(keyMap).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Không tìm thấy bảng đáp án cho bộ đề này.' },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const answers: Record<string, string> = {};
  for (const [k, v] of Object.entries(keyMap)) {
    answers[String(k)] = v;
  }

  return NextResponse.json(
    {
      ok: true,
      examId,
      answers,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
