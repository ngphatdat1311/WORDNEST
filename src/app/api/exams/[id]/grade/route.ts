import { NextRequest, NextResponse } from 'next/server';
import { getServerExamAnswerKeys } from '@/lib/ai-exam-answer-keys.server';
import {
  AI_GENERATED_EXAM_SPECS,
  buildAiExamQuestionsMeta,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
} from '@/lib/ai-generated-exams-meta';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  getServerBankQuestionById,
  GRAMMAR_PATTERN_MAP,
  remapOptionLettersInText,
  VOCAB_TOPIC_MAP,
} from '@/lib/custom-question-bank.server';
import { gradeExamAttempt, isCustomExamPaper } from '@/lib/exam-catalog';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import {
  canAccessExam,
  getPlanEntitlements,
  resolveEffectivePlanTier,
} from '@/lib/plan-entitlements';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import type { ExamPaper, ExamQuestion } from '@/types/exam';

export const runtime = 'nodejs';

interface CustomQuestionOptionPayload {
  id: string;
  number: number;
  options?: Array<{ id: string; text: string }>;
}

interface GradeRequestBody {
  attemptId?: string;
  examTitle?: string;
  answers?: Record<string, string>;
  mode?: 'tutor' | 'mock';
  durationSec?: number;
  customQuestionOptions?: CustomQuestionOptionPayload[];
  questionNumbers?: number[];
}

async function buildKeyedLibraryPaper(examId: string): Promise<{
  paper: ExamPaper;
  answerKeys: Record<string, string>;
} | null> {
  const keyMap = getServerExamAnswerKeys(examId);
  if (!keyMap || Object.keys(keyMap).length === 0) {
    return null;
  }

  const aiSpec = AI_GENERATED_EXAM_SPECS.find((s) => s.id === examId);
  if (aiSpec) {
    const questions = buildAiExamQuestionsMeta(aiSpec.id, aiSpec.qSpec).map((q) => {
      const ans = keyMap[q.number] || '';
      return {
        ...q,
        correctAnswer: ans,
        hasAnswerKey: Boolean(ans),
      };
    });
    const answerKeys: Record<string, string> = {};
    for (const [k, v] of Object.entries(keyMap)) {
      answerKeys[String(k)] = v;
    }
    return {
      paper: {
        id: aiSpec.id,
        track: aiSpec.track,
        skill: aiSpec.skill,
        sourceGroup: 'WordNest',
        examOrigin: 'ai_generated',
        targetLevel: aiSpec.targetLevel,
        bookGroup: aiSpec.bookGroup,
        testNumber: aiSpec.testNumber,
        isLibraryDriveExam: true,
        isCustomPdf: false,
        title: aiSpec.title,
        subtitle: aiSpec.subtitle,
        badge: aiSpec.badge,
        durationMin: aiSpec.durationMin,
        levelLabel: `Level ${aiSpec.targetLevel}`,
        description: aiSpec.description,
        passages: [],
        questions,
        vocabHighlights: [],
      },
      answerKeys,
    };
  }

  if (isExternalCopyrightedExamsEnabled()) {
    const { DRIVE_LIBRARY_EXAMS } = await import('@/lib/drive-exam-catalog');
    const driveExam = DRIVE_LIBRARY_EXAMS.find((e) => e.id === examId);
    if (driveExam) {
      const questions = driveExam.questions.map((q) => {
        const ans = keyMap[q.number] || q.correctAnswer || '';
        return {
          ...q,
          correctAnswer: ans,
          hasAnswerKey: Boolean(ans),
        };
      });
      const answerKeys: Record<string, string> = {};
      for (const [k, v] of Object.entries(keyMap)) {
        answerKeys[String(k)] = v;
      }
      return {
        paper: { ...driveExam, questions },
        answerKeys,
      };
    }
  }

  return null;
}

function buildKeyedCustomPaper(
  examId: string,
  examTitle: string,
  answers: Record<string, string>,
  customQuestionOptions?: CustomQuestionOptionPayload[],
  opts?: { maxItems?: number; allowMiniListening?: boolean }
): { paper: ExamPaper; answerKeys: Record<string, string> } | null {
  const maxItems = Math.max(1, Math.min(100, opts?.maxItems ?? 100));
  const allowMiniListening = opts?.allowMiniListening !== false;
  const rawDescriptors: CustomQuestionOptionPayload[] =
    Array.isArray(customQuestionOptions) && customQuestionOptions.length > 0
      ? customQuestionOptions
      : Object.keys(answers).map((id, idx) => ({ id, number: idx + 1 }));
  const orderedDescriptors = rawDescriptors.slice(0, maxItems);

  const questions: ExamQuestion[] = [];
  const answerKeys: Record<string, string> = {};

  const seenDescIds = new Set<string>();
  for (let i = 0; i < orderedDescriptors.length; i++) {
    const desc = orderedDescriptors[i];
    if (!desc || typeof desc !== 'object' || typeof desc.id !== 'string' || !desc.id.trim()) continue;
    if (seenDescIds.has(desc.id)) continue;
    seenDescIds.add(desc.id);
    const bankItem = getServerBankQuestionById(desc.id);
    if (!bankItem) continue;
    if (!allowMiniListening && bankItem.format === 'mini_listening') continue;

    // Resolve shuffled option letters & remap explanation/trap/hint letter references (AI-09)
    const oldToNew = new Map<string, string>();
    if (Array.isArray(desc.options) && desc.options.length > 0) {
      for (const origOpt of bankItem.options) {
        const normOrig = origOpt.text.trim().toLowerCase();
        const matched = desc.options.find(
          (o) => String(o.text || '').trim().toLowerCase() === normOrig
        );
        if (matched) {
          oldToNew.set(origOpt.id, matched.id);
        }
      }
    }
    const resolvedCorrectLetter: string = oldToNew.get(bankItem.correctAnswer) || bankItem.correctAnswer;
    const remappedExplanationVi =
      remapOptionLettersInText(bankItem.explanationVi, oldToNew) || bankItem.explanationVi;
    const remappedTrapNoteVi =
      remapOptionLettersInText(bankItem.trapNoteVi, oldToNew) || bankItem.trapNoteVi;
    const remappedSocraticHintVi =
      remapOptionLettersInText(bankItem.socraticHintVi, oldToNew) || bankItem.socraticHintVi;

    const qNum = Number.isFinite(desc.number) && desc.number > 0 ? desc.number : i + 1;
    answerKeys[String(qNum)] = resolvedCorrectLetter;
    answerKeys[desc.id] = resolvedCorrectLetter;

    questions.push({
      id: desc.id,
      number: qNum,
      partLabel:
        bankItem.format === 'part6_cloze'
          ? `Part 6 · ${VOCAB_TOPIC_MAP[bankItem.topic].shortLabel}`
          : bankItem.format === 'part7_mini'
            ? `Part 7 · ${VOCAB_TOPIC_MAP[bankItem.topic].shortLabel}`
            : bankItem.format === 'mini_listening'
              ? `Mini-Listening · ${VOCAB_TOPIC_MAP[bankItem.topic].shortLabel}`
              : `Part 5 · ${VOCAB_TOPIC_MAP[bankItem.topic].shortLabel}`,
      type: 'mcq',
      prompt: bankItem.prompt,
      options: (desc.options || bankItem.options).map((o) => ({
        id: o.id,
        label: o.id,
        text: o.text,
      })),
      correctAnswer: resolvedCorrectLetter,
      hasAnswerKey: true,
      skillTags: [bankItem.grammar, bankItem.topic],
      topicTag: VOCAB_TOPIC_MAP[bankItem.topic].shortLabel,
      grammarTag: GRAMMAR_PATTERN_MAP[bankItem.grammar].shortLabel,
      explanationVi: remappedExplanationVi,
      trapNoteVi: remappedTrapNoteVi,
      theoryTitle: bankItem.theoryTitle,
      theoryFormula: bankItem.theoryFormula,
      socraticHintVi: remappedSocraticHintVi,
    });
  }

  if (questions.length === 0) return null;

  return {
    paper: {
      id: examId,
      track: 'toeic_lr',
      skill: 'reading',
      sourceGroup: 'WordNest',
      examOrigin: 'ai_generated',
      targetLevel: '600-700',
      isLibraryDriveExam: false,
      isCustomPdf: false,
      title: examTitle || `Đề Tự Lắp · ${questions.length} câu`,
      subtitle: 'Chấm điểm trực tuyến trên máy chủ WordNest',
      badge: 'ĐI CHỢ · TỰ LẮP ĐỀ',
      durationMin: Math.max(8, Math.round(questions.length * 0.8)),
      levelLabel: 'Đề tự lắp',
      description: 'Đề tự lắp',
      passages: [],
      questions,
      vocabHighlights: [],
    },
    answerKeys,
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(
    {
      bucket: 'exam_grade',
      maxRequests: auth.user.role === 'admin' ? 120 : 40,
      windowMs: 10 * 60_000,
    },
    auth.user.id
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Bạn nộp bài quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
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

  const isCustom = isCustomExamPaper({ id: examId });
  const tier = resolveEffectivePlanTier(auth.user);
  const access = canAccessExam(tier, examId, { isCustomExam: isCustom });

  // Fail-closed C-3 guard: reject non-operational `ielts-ai-b1` even if present in frozen plan-entitlements
  const isNonOperationalFreeEntry =
    !isCustom &&
    tier === 'free' &&
    !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId);

  if (!access.allowed || isNonOperationalFreeEntry) {
    return NextResponse.json(
      {
        ok: false,
        code: 'PLAN_EXPIRED_RENEW_REQUIRED',
        error:
          access.reasonVi ||
          'Gói trả phí đã hết hạn hoặc bộ đề này yêu cầu gói Tự Học trở lên. Gia hạn để chấm điểm bài làm đã lưu.',
        requiredTier: access.requiredTier || 'self_study',
        upgradeUrl: '/bang-gia',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rawBody = await readRequestTextWithByteLimit(req, 256 * 1024);
  if (!rawBody.ok) {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu bài làm quá lớn hoặc không hợp lệ.' },
      { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  let body: GradeRequestBody | null = null;
  try {
    const parsed = JSON.parse(rawBody.text || 'null');
    body = parsed && typeof parsed === 'object' ? (parsed as GradeRequestBody) : null;
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'Thiếu dữ liệu bài làm để chấm điểm.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const answers: Record<string, string> = {};
  if (body.answers && typeof body.answers === 'object') {
    for (const [k, v] of Object.entries(body.answers)) {
      if (typeof v === 'string') {
        answers[k] = v.trim().slice(0, 64);
      }
    }
  }
  const mode: 'tutor' | 'mock' = body.mode === 'mock' ? 'mock' : 'tutor';
  const durationSec =
    typeof body.durationSec === 'number' && Number.isFinite(body.durationSec)
      ? Math.max(0, Math.min(24 * 3600, Math.round(body.durationSec)))
      : 0;
  const attemptId =
    typeof body.attemptId === 'string' && /^[a-zA-Z0-9_-]{4,96}$/.test(body.attemptId.trim())
      ? body.attemptId.trim()
      : `att_${examId}_${Date.now().toString(36)}`;

  const planSpec = getPlanEntitlements(tier);
  const rawScopedNumbers = Array.isArray(body.questionNumbers)
    ? Array.from(
        new Set(
          body.questionNumbers
            .map((n: unknown) => Math.floor(Number(n)))
            .filter((n: number) => Number.isFinite(n) && n >= 1 && n <= 200)
        )
      )
    : [];

  let built = isCustom
    ? buildKeyedCustomPaper(
        examId,
        typeof body.examTitle === 'string' ? body.examTitle.slice(0, 160) : '',
        answers,
        body.customQuestionOptions,
        {
          maxItems: planSpec.unlimitedCustomBuilder ? 100 : 15,
          allowMiniListening: tier !== 'free',
        }
      )
    : await buildKeyedLibraryPaper(examId);

  if (built && !isCustom && rawScopedNumbers.length > 0) {
    const allowedSet = new Set(rawScopedNumbers);
    const scopedQuestions = built.paper.questions.filter((q) => allowedSet.has(q.number));
    if (scopedQuestions.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Phạm vi câu hỏi (questionNumbers) không khớp với bộ đề này.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const scopedAnswerKeys: Record<string, string> = {};
    for (const q of scopedQuestions) {
      const key = built.answerKeys[String(q.number)];
      if (key) scopedAnswerKeys[String(q.number)] = key;
    }
    const scopedTitle =
      typeof body.examTitle === 'string' && body.examTitle.trim()
        ? body.examTitle.trim().slice(0, 160)
        : built.paper.title;
    built = {
      paper: {
        ...built.paper,
        title: scopedTitle,
        questions: scopedQuestions,
      },
      answerKeys: scopedAnswerKeys,
    };
  }

  if (!built) {
    return NextResponse.json(
      { ok: false, error: 'Không tìm thấy đáp án máy chủ cho bộ đề này.' },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const maxExplanations = Number.isFinite(planSpec.staticExplanationFreeLimit)
    ? planSpec.staticExplanationFreeLimit
    : null;

  const graded = gradeExamAttempt({
    exam: built.paper,
    answers,
    mode,
    durationSec,
    maxExplanations,
  });

  // Bind deterministic attemptId onto summary.id for idempotent client/server dedup (F12)
  const summary = {
    ...graded.summary,
    id: attemptId,
  };

  return NextResponse.json(
    {
      ok: true,
      attemptId,
      summary,
      mistakes: graded.mistakes,
      perQuestionCorrect: graded.perQuestionCorrect,
      answerKeys: built.answerKeys,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
