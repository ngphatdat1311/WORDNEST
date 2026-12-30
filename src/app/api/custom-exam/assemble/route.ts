import { NextRequest, NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  FREE_CUSTOM_BUILDER_MAX_QUESTIONS,
  GRAMMAR_PATTERN_MAP,
  VOCAB_TOPIC_MAP,
  type CustomExamBuilderConfig,
  type CustomQuestionFormat,
  type GrammarPatternId,
  type VocabTopicId,
} from '@/lib/custom-question-bank-meta';
import {
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
  CUSTOM_QUESTION_BANK,
  previewCustomExam,
  stripCustomExamAnswersForMock,
} from '@/lib/custom-question-bank.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import type { AiExamTargetLevel, ExamMistakeRecord } from '@/types/exam';

export const runtime = 'nodejs';

const VALID_LEVELS = new Set<string>(['all', '450-550', '600-700', '750-850', '850-990']);
const VALID_FORMATS = new Set<string>(['all', 'part5', 'part6_cloze', 'part7_mini', 'mini_listening']);
const PAID_MINI_LISTENING_IDS: readonly string[] = CUSTOM_QUESTION_BANK.filter(
  (q) => q.format === 'mini_listening'
).map((q) => q.id);

interface AssembleRequestBody {
  action?: 'preview' | 'assemble' | 'mistake_drill';
  examMode?: 'tutor' | 'mock';
  config?: Partial<CustomExamBuilderConfig>;
  mistakes?: ExamMistakeRecord[];
  maxQuestions?: number;
  seed?: number;
}

function sanitizeConfig(
  raw: Partial<CustomExamBuilderConfig> | undefined,
  maxAllowedQuestions: number
): CustomExamBuilderConfig {
  const mode: 'market' | 'random' = raw?.mode === 'random' ? 'random' : 'market';
  const topics: VocabTopicId[] = Array.isArray(raw?.topics)
    ? raw.topics.filter((t): t is VocabTopicId => typeof t === 'string' && Object.hasOwn(VOCAB_TOPIC_MAP, t))
    : [];
  const grammars: GrammarPatternId[] = Array.isArray(raw?.grammars)
    ? raw.grammars.filter(
        (g): g is GrammarPatternId => typeof g === 'string' && Object.hasOwn(GRAMMAR_PATTERN_MAP, g)
      )
    : [];
  const levelFilter =
    typeof raw?.levelFilter === 'string' && VALID_LEVELS.has(raw.levelFilter)
      ? (raw.levelFilter as 'all' | AiExamTargetLevel)
      : 'all';
  const formatFilter =
    typeof raw?.formatFilter === 'string' && VALID_FORMATS.has(raw.formatFilter)
      ? (raw.formatFilter as 'all' | CustomQuestionFormat)
      : 'all';
  const requestedCount =
    typeof raw?.questionCount === 'number' && Number.isFinite(raw.questionCount)
      ? Math.round(raw.questionCount)
      : 15;
  const questionCount = Math.max(5, Math.min(requestedCount, maxAllowedQuestions, 60));
  const seed =
    typeof raw?.seed === 'number' && Number.isFinite(raw.seed)
      ? Math.floor(raw.seed)
      : 20270130;
  const excludeIds = Array.isArray(raw?.excludeIds)
    ? raw.excludeIds.filter((x): x is string => typeof x === 'string').slice(0, 500)
    : undefined;
  const priorityIds = Array.isArray(raw?.priorityIds)
    ? raw.priorityIds.filter((x): x is string => typeof x === 'string').slice(0, 200)
    : undefined;

  return {
    mode,
    topics,
    grammars,
    levelFilter,
    formatFilter,
    questionCount,
    seed,
    excludeIds,
    priorityIds,
  };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const tier = resolveEffectivePlanTier(auth.user);
  const planSpec = getPlanEntitlements(tier);
  const maxAllowedQuestions = planSpec.unlimitedCustomBuilder
    ? 60
    : FREE_CUSTOM_BUILDER_MAX_QUESTIONS;

  const rl = checkApiRateLimit(
    {
      bucket: 'custom_assemble',
      maxRequests: tier === 'free' ? 20 : 60,
      windowMs: 10 * 60_000,
    },
    auth.user.id
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Bạn lắp đề quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
      },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  const rawBody = await readRequestTextWithByteLimit(req, 64 * 1024);
  if (!rawBody.ok) {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu cấu hình lắp đề quá lớn hoặc không hợp lệ.' },
      { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  let body: AssembleRequestBody | null = null;
  try {
    const parsed = JSON.parse(rawBody.text || 'null');
    body = parsed && typeof parsed === 'object' ? (parsed as AssembleRequestBody) : null;
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'Thiếu cấu hình lắp đề.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const action = body.action || 'assemble';
  const examMode: 'tutor' | 'mock' = body.examMode === 'mock' ? 'mock' : 'tutor';

  if (action === 'mistake_drill') {
    const mistakes = Array.isArray(body.mistakes) ? body.mistakes.slice(0, 200) : [];
    const requestedMax =
      typeof body.maxQuestions === 'number' && Number.isFinite(body.maxQuestions)
        ? Math.round(body.maxQuestions)
        : 20;
    const clampedMax = Math.max(5, Math.min(requestedMax, maxAllowedQuestions, 30));
    const seed =
      typeof body.seed === 'number' && Number.isFinite(body.seed)
        ? Math.floor(body.seed)
        : 20270217;

    const rawPaper = assembleMistakeDrillPaper(mistakes, {
      maxQuestions: clampedMax,
      seed,
      ...(tier === 'free' ? { excludeIds: PAID_MINI_LISTENING_IDS } : {}),
    });
    if (!rawPaper) {
      return NextResponse.json(
        { ok: false, error: 'Chưa có lỗi sai nào trong Sổ lỗi để tạo đề ôn tập.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const paper = examMode === 'mock' ? stripCustomExamAnswersForMock(rawPaper) : rawPaper;
    return NextResponse.json(
      { ok: true, paper, tier, maxAllowedQuestions },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const config = sanitizeConfig(body.config, maxAllowedQuestions);

  // Security P1 paywall guard: paid `mini_listening` audio/scripts require Self-Study+
  if (tier === 'free') {
    if (config.formatFilter === 'mini_listening') {
      return NextResponse.json(
        {
          ok: false,
          code: 'PAID_PLAN_REQUIRED',
          error:
            'Kho 50 câu Mini-Listening kèm Audio 4 giọng dành cho gói Tự Học trở lên. Nâng cấp để mở khóa toàn bộ!',
          requiredTier: 'self_study',
          upgradeUrl: '/bang-gia',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    // AI-04: Hard-exclude paid mini_listening BEFORE bucketing/priority AND strip from priorityIds
    const paidMiniSet = new Set<string>(PAID_MINI_LISTENING_IDS);
    config.hardExcludeIds = Array.from(paidMiniSet);
    const mergedExclude = new Set<string>([...(config.excludeIds || []), ...PAID_MINI_LISTENING_IDS]);
    config.excludeIds = Array.from(mergedExclude);
    if (Array.isArray(config.priorityIds) && config.priorityIds.length > 0) {
      config.priorityIds = config.priorityIds.filter((id) => !paidMiniSet.has(id));
    }
  }

  if (action === 'preview') {
    const preview = previewCustomExam(config);
    return NextResponse.json(
      {
        ok: true,
        preview: {
          exactMatchCount: preview.exactMatchCount,
          partialMatchCount: preview.partialMatchCount,
          unseenCount: preview.unseenCount,
          mistakePriorityCount: preview.mistakePriorityCount,
          totalSelected: preview.totalSelected,
          vocabCount: preview.vocabCount,
          structureCount: preview.structureCount,
          vocabHighlights: preview.vocabHighlights,
          preExamStructures: preview.preExamStructures,
        },
        tier,
        maxAllowedQuestions,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const preview = previewCustomExam(config);
  const rawPaper = assembleCustomExamPaper(config);
  const paper = examMode === 'mock' ? stripCustomExamAnswersForMock(rawPaper) : rawPaper;
  const usedBankIds = preview.selectedQuestions.map((q) => q.id);

  return NextResponse.json(
    {
      ok: true,
      paper,
      usedBankIds,
      tier,
      maxAllowedQuestions,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
