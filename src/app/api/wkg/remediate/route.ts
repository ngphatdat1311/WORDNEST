import { NextRequest, NextResponse } from 'next/server';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '@/lib/ai-generated-exams-meta';
import { checkApiRateLimit, type RateLimitBucketConfig } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { canAccessExam, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { remediateWrongAnswer } from '@/lib/wkg/wkg-engine.server';

export const runtime = 'nodejs';

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/i;
const SAFE_BANK_Q_ID_RE = /^[a-z0-9][a-z0-9-]{1,64}$/i;
const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);

const WKG_REMEDIATE_RATE_LIMIT: RateLimitBucketConfig = {
  bucket: 'wkg_remediate',
  maxRequests: 60,
  windowMs: 60_000,
};

interface RemediateRequestBody {
  examId?: unknown;
  questionNumber?: unknown;
  chosenOption?: unknown;
  estToeicScore?: unknown;
  seenQKeys?: unknown;
  trapCounts14d?: unknown;
}

function sanitizeSeenQKeys(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  for (let i = 0; i < raw.length && out.length < 500; i++) {
    const item = raw[i];
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean.length > 0 && clean.length <= 120) {
        out.push(clean);
      }
    }
  }
  return out;
}

function sanitizeTrapCounts14d(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 60) break;
    if (!/^E[1-9](?:\.[1-5])?$/.test(key)) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      out[key] = Math.min(999, Math.floor(val));
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

export async function POST(req: NextRequest) {
  // 1. Fail-closed auth + same-origin CSRF check
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  // 2. Per-user rate limit
  const rateDecision = checkApiRateLimit(WKG_REMEDIATE_RATE_LIMIT, auth.user.id);
  if (!rateDecision.allowed) {
    return NextResponse.json(
      { error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau vài giây.' },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rateDecision.retryAfterSec),
        },
      }
    );
  }

  // 3. Parse and validate request body
  let body: RemediateRequestBody;
  try {
    body = (await req.json()) as RemediateRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu yêu cầu không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const examId = typeof body?.examId === 'string' ? body.examId.trim() : '';
  if (
    !examId ||
    examId.includes('..') ||
    examId.includes('/') ||
    examId.includes('\\') ||
    examId.includes('\0') ||
    !SAFE_EXAM_ID_RE.test(examId)
  ) {
    return NextResponse.json(
      { error: 'Mã đề thi không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const chosenOption =
    typeof body?.chosenOption === 'string' ? body.chosenOption.trim().toUpperCase() : '';
  if (!VALID_OPTIONS.has(chosenOption)) {
    return NextResponse.json(
      { error: 'Phương án đã chọn phải là A, B, C hoặc D.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let qNum: number | string;
  if (typeof body?.questionNumber === 'number' && Number.isInteger(body.questionNumber) && body.questionNumber > 0) {
    qNum = body.questionNumber;
  } else if (typeof body?.questionNumber === 'string') {
    const trimmed = body.questionNumber.trim();
    if (/^\d{1,4}$/.test(trimmed) && Number(trimmed) > 0) {
      qNum = Number(trimmed);
    } else if (examId === 'custom-bank' && SAFE_BANK_Q_ID_RE.test(trimmed)) {
      qNum = trimmed;
    } else {
      return NextResponse.json(
        { error: 'Số thứ tự câu hỏi không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  } else {
    return NextResponse.json(
      { error: 'Thiếu số thứ tự câu hỏi.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // 4. Fail-closed exam tier authorization
  const isCustomExam = examId === 'custom-bank';
  const effectiveTier = resolveEffectivePlanTier(auth.user);
  const access = canAccessExam(effectiveTier, examId, { isCustomExam });
  const isNonOperationalFreeEntry =
    effectiveTier === 'free' && !isCustomExam && !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId);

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

  const estToeicScore =
    typeof body?.estToeicScore === 'number' && Number.isFinite(body.estToeicScore)
      ? body.estToeicScore
      : undefined;
  const seenQKeys = sanitizeSeenQKeys(body?.seenQKeys);
  const trapCounts14d = sanitizeTrapCounts14d(body?.trapCounts14d);

  // 5. Execute 0-token <5ms single-question remediation (NEVER returns full graph)
  const result = remediateWrongAnswer({
    examId,
    qNum,
    chosenOption,
    estToeicScore,
    seenQKeys,
    trapCounts14d,
  });

  if (!result) {
    return NextResponse.json(
      { error: 'Không tìm thấy dữ liệu chẩn đoán cho câu hỏi này.' },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Ensure Free tier only receives drills from accessible exams or custom_bank
  const scopedDrills =
    effectiveTier === 'free'
      ? result.isomorphicDrills.filter(
          (d) => d.source === 'custom_bank' || FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(d.examId)
        )
      : result.isomorphicDrills;

  return NextResponse.json(
    {
      ...result,
      isomorphicDrills: scopedDrills,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
