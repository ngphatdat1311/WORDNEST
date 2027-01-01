import { NextRequest, NextResponse } from 'next/server';
import { resolveEffectiveModelChain } from '@/lib/ai-models';
import { buildAiGeneratedExamsMeta } from '@/lib/ai-generated-exams-meta';
import { DEFAULT_LOCAL_OLLAMA_BASE_URL } from '@/lib/app-config';
import { getOtaExamById } from '@/lib/exam-ota-store.server';
import { isExternalCopyrightedExamsEnabled, isWordNestExclusiveExamId } from '@/lib/feature-flags';
import { isCustomExamPaper } from '@/lib/exam-catalog';
import { getExamById } from '@/lib/exam-sample-catalog';
import { canAccessExam, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { buildLearnerDatabaseBriefing, extractReferencedQuestionNumbers, loadCachedDbTranscript, loadExamAudioClipForGemini, loadExamLatexContext, loadExamTranscriptContext, loadLocalExamImageBase64 } from '@/lib/exam-knowledge.server';
import { getClientIp, readRequestTextWithByteLimit } from '@/lib/server-cache';
import { resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { checkAndConsumeTutorQuota, refundQuotaIfConsumed, resolveByokHeaderForUser } from '@/lib/ai-quota-guard.server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { distributedRateLimitCheck, distributedRateLimitRecord } from '@/lib/auth/distributed-rate-limit.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import { getSystemConfig } from '@/lib/system-config.server';
import { buildNdjsonSingleShotResponse, buildSmartOfflineReply, buildValidAnchorSet, normalizeSafeLoopbackUrl, parseJsonFromModelText, pingEndpoint, sanitizeReplyChips, sanitizeTeachingActions } from '@/lib/exam-tutor/tutor-offline.server';
import { buildCustomExamFromClientContext, buildStreamTutorPrompts, buildTutorPrompts, sanitizeClientDbSnapshot, sanitizeLearnerProfile, sanitizeStudentWorkspace } from '@/lib/exam-tutor/tutor-prompt.server';
import { buildMultimodalParts, createGeminiTutorStreamResponse, resetAgyCircuit, resolveConfiguredAntigravityBridge, runGeminiTutorNonStream, tryAntigravityLocalBridge, TutorTimingTracker } from '@/lib/exam-tutor/tutor-stream.server';
import { hydrateExamWithOfficialGrounding } from '@/lib/exam-tutor/grounding-loader.server';
import { buildTier0StaticPayload, classifyTutorTurnIntent } from '@/lib/exam-tutor/intent-router.server';
import { matchFingerprintToQuestion, sanitizeLearnerMistakeFingerprint } from '@/lib/exam-tutor/mistake-fingerprint';
import { remediateWrongAnswer } from '@/lib/wkg/wkg-engine.server';
import { buildCachedTutorResponse, buildTutorQaCacheKey, captureNonStreamResponseForQaCache, getTutorQaCacheEntry, wrapGeminiStreamForQaCache } from '@/lib/tutor-qa-cache.server';
import type { PedagogyStyle, TeacherPersonaId, TeachingAction, TutorBackendMode, TutorSpeedProfile } from '@/types/exam';

export const maxDuration = 45;

const EXAM_TUTOR_STATUS_IP_LIMIT = { bucket: 'ai_tutor_status_ip', maxRequests: 60, windowMs: 60_000 } as const;
const EXAM_TUTOR_ASK_IP_LIMIT = { bucket: 'ai_tutor_ask_ip', maxRequests: 45, windowMs: 60_000 } as const;

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(request.headers);
  const rl = checkApiRateLimit(EXAM_TUTOR_STATUS_IP_LIMIT, ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  // Security (S4 / T8-07): Never probe arbitrary user-supplied loopback ports or unconfigured 41938.
  // Only check Antigravity bridge when explicitly configured via WORDNEST_AI_BRIDGE_URL + token.
  // Perf (Wave 1B): Skip probing local Ollama (localhost:11434) on Web deployments to save ~1.5s per room open;
  // only probe when running Desktop Electron build or when explicitly enabled via WORDNEST_ENABLE_LOCAL_OLLAMA=1.
  const configuredBridge = resolveConfiguredAntigravityBridge();
  const openAiBase = DEFAULT_LOCAL_OLLAMA_BASE_URL;
  const shouldProbeLocalOllama =
    process.env.WORDNEST_ELECTRON_BUILD === '1' ||
    process.env.WORDNEST_ENABLE_LOCAL_OLLAMA === '1';

  const [agyPing, localOpenAiPing] = await Promise.all([
    configuredBridge
      ? pingEndpoint(`${configuredBridge.url}/health`, 1500, {
          'X-WordNest-Token': configuredBridge.token,
        })
      : Promise.resolve({ ok: false, latencyMs: null, body: null }),
    shouldProbeLocalOllama
      ? pingEndpoint(`${openAiBase}/models`, 1500)
      : Promise.resolve({ ok: false, latencyMs: null, body: null }),
  ]);

  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  const geminiCheck = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
  const geminiConfigured = Boolean(geminiCheck.apiKey);

  let activeProvider: 'antigravity_local' | 'local_openai' | 'gemini' | 'offline' = 'offline';
  let latencyMs: number | null = null;
  let detailMessage = 'Cô My đang dùng chế độ hỗ trợ nhanh ngoại tuyến kèm lời giải chi tiết 4 lớp.';

  if (agyPing.ok) {
    resetAgyCircuit();
    activeProvider = 'antigravity_local';
    latencyMs = agyPing.latencyMs;
    detailMessage = `Local AI Bridge đã kết nối (${latencyMs}ms).`;
  } else if (localOpenAiPing.ok) {
    activeProvider = 'local_openai';
    latencyMs = localOpenAiPing.latencyMs;
    detailMessage = `Local LLM (Ollama / LM Studio) đã sẵn sàng (${latencyMs}ms).`;
  } else if (geminiConfigured) {
    activeProvider = 'gemini';
    detailMessage = 'Gemini AI đã sẵn sàng (Tự động ⚡ Flash ↔ 🧠 Pro).';
  }

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    activeProvider,
    antigravityBridgeReachable: agyPing.ok,
    antigravityCliInstalled: Boolean(agyPing.ok),
    antigravitySdkInstalled: Boolean(agyPing.ok && agyPing.body?.sdkAvailable !== false),
    localOpenAiReachable: localOpenAiPing.ok,
    geminiConfigured,
    latencyMs,
    detailMessage,
  });
}

export async function POST(request: NextRequest) {
  try {
    return await handleExamTutorPost(request);
  } catch (err) {
    captureServerError(err, { route: 'POST /api/exam-tutor' });
    console.error('[POST /api/exam-tutor]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Đã xảy ra sự cố khi kết nối Cô My. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}

async function handleExamTutorPost(request: NextRequest) {
  const timing = new TutorTimingTracker();
  const tAuthStart = performance.now();
  const auth = await requireAuthenticatedUser(request);
  timing.record('auth', tAuthStart);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const tConfigStart = performance.now();
    const sysConfig = await getSystemConfig();
    timing.record('config', tConfigStart);
    if (!sysConfig.featureFlags.enableAiTutor) {
      return NextResponse.json(
        {
          code: 'AI_TUTOR_DISABLED',
          error: 'Gia sư AI Cô My đang tạm bảo trì ngắn. Bạn vẫn có thể xem lời giải chi tiết 4 lớp nhé.',
        },
        { status: 503 }
      );
    }
  }

  const ip = getClientIp(request.headers);
  const ipWinSec = Math.ceil(EXAM_TUTOR_ASK_IP_LIMIT.windowMs / 1000);
  const userWinSec = Math.ceil(API_RATE_LIMITS.aiTutor.windowMs / 1000);
  const [distIp, distUser] = await Promise.all([
    distributedRateLimitCheck({ scope: EXAM_TUTOR_ASK_IP_LIMIT.bucket, key: ip, limit: EXAM_TUTOR_ASK_IP_LIMIT.maxRequests, windowSec: ipWinSec }),
    distributedRateLimitCheck({ scope: API_RATE_LIMITS.aiTutor.bucket, key: auth.user.id, limit: API_RATE_LIMITS.aiTutor.maxRequests, windowSec: userWinSec }),
  ]);
  const rl = checkApiRateLimit(EXAM_TUTOR_ASK_IP_LIMIT, ip);
  const userRl = checkApiRateLimit(API_RATE_LIMITS.aiTutor, auth.user.id);
  if (!distIp.allowed || !distUser.allowed || !rl.allowed || !userRl.allowed) {
    const retrySec = Math.max(distIp.retryAfterSec || 0, distUser.retryAfterSec || 0, rl.retryAfterSec || 0, userRl.retryAfterSec || 0, 5);
    return NextResponse.json(
      { error: 'Bạn thao tác hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(retrySec) } }
    );
  }
  if (distIp.backend === 'cloudflare_d1' || distUser.backend === 'cloudflare_d1') {
    await Promise.all([
      distributedRateLimitRecord({ scope: EXAM_TUTOR_ASK_IP_LIMIT.bucket, key: ip, limit: EXAM_TUTOR_ASK_IP_LIMIT.maxRequests, windowSec: ipWinSec }),
      distributedRateLimitRecord({ scope: API_RATE_LIMITS.aiTutor.bucket, key: auth.user.id, limit: API_RATE_LIMITS.aiTutor.maxRequests, windowSec: userWinSec }),
    ]);
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 });
  }

  const bodyRead = await readRequestTextWithByteLimit(request, 850 * 1024);
  if (!bodyRead.ok) {
    return NextResponse.json({ error: 'Payload quá lớn' }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyRead.text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'JSON không hợp lệ' }, { status: 400 });
  }

  const examId = typeof body.examId === 'string' ? body.examId : '';
  const questionId = typeof body.questionId === 'string' ? body.questionId : '';
  const pdfPageText =
    typeof body.pdfPageText === 'string' ? body.pdfPageText.trim().slice(0, 7500) : undefined;
  const pdfPageNumber =
    typeof body.pdfPageNumber === 'number' && Number.isFinite(body.pdfPageNumber)
      ? Math.max(1, Math.round(body.pdfPageNumber))
      : undefined;

  let pdfImageRawBase64: string | undefined;
  let pdfImageMimeType = 'image/jpeg';
  if (typeof body.pdfPageImageBase64 === 'string' && body.pdfPageImageBase64.length <= 680_000) {
    const match = body.pdfPageImageBase64.match(
      /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/
    );
    if (match) {
      pdfImageMimeType = `image/${match[1]}`;
      pdfImageRawBase64 = match[2];
    }
  }

  const allowExternalExams = isExternalCopyrightedExamsEnabled();
  const driveCandidate = allowExternalExams
    ? (await import('@/lib/drive-exam-catalog')).getDriveExamById(examId)
    : buildAiGeneratedExamsMeta().find((e) => e.id === examId);
  if (!allowExternalExams && driveCandidate && driveCandidate.examOrigin !== 'ai_generated') {
    return NextResponse.json(
      { error: 'Đề thi này không thuộc kho đề độc quyền WordNest.' },
      { status: 404 }
    );
  }
  const otaCandidate = getOtaExamById(examId, auth.user.id);
  const allowedOtaExam =
    otaCandidate && (allowExternalExams || otaCandidate.examOrigin === 'ai_generated')
      ? otaCandidate
      : undefined;
  let exam =
    (allowExternalExams ? getExamById(examId) : undefined) ||
    driveCandidate ||
    allowedOtaExam;
  let question = exam?.questions.find((q) => q.id === questionId);
  let isCustomPdf = false;
  let isClientCustomExam = false;

  // Enforce plan entitlement for system catalog exams (Free tier unlocks Set 1 only; Sets 2–5 require Tự Học+)
  const isCustomOrLocalExamId =
    !examId || isCustomExamPaper({ id: examId }) || examId.startsWith('pdf-');
  const isSystemExamTarget =
    (!isCustomOrLocalExamId && Boolean(exam)) ||
    (!isCustomOrLocalExamId && isWordNestExclusiveExamId(examId));
  if (isSystemExamTarget) {
    const effectiveTier = resolveEffectivePlanTier(auth.user);
    const examAccess = canAccessExam(effectiveTier, examId);
    if (!examAccess.allowed) {
      return NextResponse.json(
        {
          error:
            examAccess.reasonVi ||
            'Bộ đề này yêu cầu gói Tự Học trở lên để học cùng Cô My.',
          requiredTier: examAccess.requiredTier || 'self_study',
          upgradeUrl: '/bang-gia',
        },
        { status: 403 }
      );
    }
  }

  if ((!exam || !question) && body.customExamContext && typeof body.customExamContext === 'object') {
    const built = buildCustomExamFromClientContext({
      examId,
      questionId,
      pdfPageNumber,
      rawContext: body.customExamContext as Record<string, unknown>,
    });
    exam = built.exam;
    question = built.question;
    isCustomPdf = built.isCustomPdf;
    isClientCustomExam = true;
  }

  if (!exam || !question) {
    return NextResponse.json({ error: 'Không tìm thấy đề thi hoặc câu hỏi.' }, { status: 404 });
  }

  // Hydrate server-authoritative TrustedGroundingPacket right after canAccessExam()
  // (fixes P0 bug where buildAiGeneratedExamsMeta() had correctAnswer: '' & hasAnswerKey: false).
  const hydrated = hydrateExamWithOfficialGrounding(exam, examId, question.number);
  exam = hydrated.exam;
  question = hydrated.question || question;
  const grounding = hydrated.grounding;

  const personaId: TeacherPersonaId =
    body.persona === 'minh' || body.persona === 'alex' ? body.persona : 'mai';
  const pedagogy: PedagogyStyle = body.pedagogy === 'direct' ? 'direct' : 'socratic';
  const backendMode: TutorBackendMode =
    body.backendMode === 'antigravity_local' ||
    body.backendMode === 'local_openai' ||
    body.backendMode === 'gemini' ||
    body.backendMode === 'offline'
      ? body.backendMode
      : 'auto';
  const speedProfile: TutorSpeedProfile = body.speedProfile === 'deep' ? 'deep' : 'fast';
  const trigger =
    body.trigger === 'proactive_enter' ||
    body.trigger === 'proactive_stuck' ||
    body.trigger === 'after_answer' ||
    body.trigger === 'review'
      ? body.trigger
      : 'student_ask';
  const userAnswer = typeof body.userAnswer === 'string' ? body.userAnswer.slice(0, 120) : undefined;
  const studentMessage =
    typeof body.studentMessage === 'string' ? body.studentMessage.trim().slice(0, 500) : undefined;
  const wantsVoice = body.wantsVoice !== false;
  const hasReadStaticExplanation = body.hasReadStaticExplanation === true;
  const chatHistory = Array.isArray(body.chatHistory)
    ? (body.chatHistory as Array<{ role: string; text: string; questionId?: string }>).slice(-8)
    : [];
  const studentWorkspace = sanitizeStudentWorkspace(body.studentWorkspace);
  const learnerProfile = sanitizeLearnerProfile(body.learnerProfile);
  const rawFingerprint = sanitizeLearnerMistakeFingerprint(body.mistakeFingerprint);
  const mistakeFingerprint = rawFingerprint
    ? matchFingerprintToQuestion(rawFingerprint, {
        partLabel: question.partLabel,
        trapNoteVi: grounding?.staticExplanation?.trapNoteVi || question.trapNoteVi,
        theoryTitle: grounding?.staticExplanation?.theoryTitle || question.theoryTitle,
        skillTags: question.skillTags,
      })
    : undefined;
  const activeAudioContext =
    body.activeAudioContext && typeof body.activeAudioContext === 'object'
      ? (body.activeAudioContext as {
          segmentUrl?: string;
          trackTitle?: string;
          testIndex?: number;
          currentSec?: number;
          durationSec?: number;
        })
      : undefined;
  const clientDbSnapshot = sanitizeClientDbSnapshot(body.learnerDbSnapshot);

  // Security (T7-12): Block arbitrary loopback SSRF via body.localEndpoint on Web Production.
  const DEFAULT_LOCAL_OPENAI_BASE = DEFAULT_LOCAL_OLLAMA_BASE_URL;
  const isDesktopRuntime =
    process.env.WORDNEST_ELECTRON_APP === '1' || Boolean((process.env.WORDNEST_DATA_DIR || '').trim());
  const allowCustomLocalLlm =
    process.env.NODE_ENV !== 'production' || process.env.WORDNEST_ALLOW_LOCAL_LLM === '1';
  const allowLocalOpenAi = allowCustomLocalLlm || isDesktopRuntime;
  const candidateLocalEndpoint = normalizeSafeLoopbackUrl(
    typeof body.localEndpoint === 'string' ? body.localEndpoint : ''
  );
  const localEndpoint = allowCustomLocalLlm
    ? candidateLocalEndpoint
    : isDesktopRuntime && candidateLocalEndpoint === DEFAULT_LOCAL_OPENAI_BASE
      ? DEFAULT_LOCAL_OPENAI_BASE
      : null;
  const localModel = typeof body.localModel === 'string' ? body.localModel.trim().slice(0, 80) : '';

  const validAnchors = buildValidAnchorSet(exam, question);
  const fallbackAnchor = question.evidenceAnchorId || `q_${question.id}`;
  const explicitAnswerAsk = Boolean(
    studentMessage &&
      /đáp án|chọn câu nào|chọn đáp án|chốt đáp án|nói gì|nghe được gì|dịch|transcript|giải thích|chi tiết|tại sao|vì sao|what.*answer|explain/i.test(
        studentMessage
      )
  );
  const suppressAnswerReveal = pedagogy === 'socratic' && trigger !== 'review' && !explicitAnswerAsk;
  const wantsStream = body.stream === true;
  const startedAt = Date.now();
  const deadlineMs = startedAt + 42_000;

  const referencedQNums = extractReferencedQuestionNumbers(studentMessage, question.number);
  const primaryTargetQNum =
    referencedQNums.find((n) => n !== question.number) ?? question.number;
  const priorTeacherTurns = chatHistory.filter(
    (m) =>
      m.role === 'teacher' &&
      String(m.text || '').trim().length > 25 &&
      !/^Chọn câu cần hỏi hoặc bôi đen đoạn trên đề/i.test(String(m.text || '').trim()) &&
      (!m.questionId || m.questionId === question.id)
  );
  const asksNewQuestionNum =
    referencedQNums.length > 0 && referencedQNums.some((n) => n !== question.number);
  const asksFullReexplain =
    /giải\s*(lại\s*)?(toàn bộ|cả\s*câu|đầy đủ)|chốt đáp án chi tiết|chép\s*(lại\s*)?transcript/i.test(
      studentMessage || ''
    );
  const isFollowUpTurn =
    (trigger === 'student_ask' || trigger === 'review') &&
    priorTeacherTurns.length > 0 &&
    !asksNewQuestionNum &&
    !asksFullReexplain;

  const respondPayload = (payload: {
    actions: TeachingAction[];
    summaryText: string;
    replyChips: string[];
    provider: string;
    latencyMs: number;
    fallbackReason?: string;
  }) => {
    const res = wantsStream ? buildNdjsonSingleShotResponse(payload) : NextResponse.json(payload);
    res.headers.set('Server-Timing', timing.toServerTimingHeader());
    return res;
  };

  // ═══ CÔ MY V2 INTENT ROUTER (Tier 0 Instant = 0ms, 0 AI tokens, 0 quota) ═══
  let routeDecision = classifyTutorTurnIntent({
    backendMode,
    speedProfile,
    trigger,
    studentMessage,
    userAnswer,
    partLabel: question.partLabel,
    questionNumber: question.number,
    track: exam.track,
    isCustomPdf,
    hasAudioClip: false,
    wantsVoice,
    hasReadStaticExplanation,
    isFollowUpTurn,
    suppressAnswerReveal,
    grounding,
  });

  if (routeDecision.tier === 'tier0_instant') {
    if (
      (routeDecision.intent === 'instant_static_vocab' ||
        routeDecision.intent === 'instant_static_explain') &&
      grounding
    ) {
      const staticPayload = buildTier0StaticPayload({
        decision: routeDecision,
        question,
        grounding,
        startedAt,
        suppressAnswerReveal,
      });
      if (staticPayload) {
        return respondPayload(staticPayload);
      }
    }
    const offline = await buildSmartOfflineReply({
      exam,
      question,
      pedagogy,
      trigger,
      userAnswer,
      studentMessage,
      personaId,
      chatHistory,
      signal: request.signal,
    });
    return respondPayload({
      actions: offline.actions,
      summaryText: offline.summaryText,
      replyChips: offline.replyChips,
      provider: 'instant-coach',
      latencyMs: Math.max(1, Date.now() - startedAt),
    });
  }

  // Enforce BYOK entitlement & atomic tutor quota ONLY AFTER body/exam/tier0 checks succeed (T5-04, T5-05)
  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  if (byok.canUsePersonalKey && byok.invalidKeyFormat) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }
  const tQuotaStart = performance.now();
  const quotaCheck = await checkAndConsumeTutorQuota(auth.user, {
    hasValidPersonalKey: byok.hasValidPersonalKey,
    skipCloudGatewayPrecheck: backendMode === 'auto' || backendMode === 'gemini',
  });
  timing.record('quota', tQuotaStart);
  if (!quotaCheck.allowed) {
    return NextResponse.json(
      {
        error: quotaCheck.reasonVi || 'Bạn đã dùng hết lượt hỏi Cô My trong chu kỳ này.',
        quotaExceeded: true,
        tier: quotaCheck.tier,
        used: quotaCheck.used,
        limit: quotaCheck.limit,
        period: quotaCheck.period,
        canUsePersonalKey: quotaCheck.canUsePersonalKey,
        upgradeUrl: '/bang-gia',
      },
      { status: 429 }
    );
  }

  // ═══ WAVE 2A + CÔ MY V2: TURN-1 EXCLUSIVE EXAM QA CACHE (0 Gemini tokens, < 50ms HIT) ═══
  const turn1CacheKey = buildTutorQaCacheKey({
    examId: exam.id, examOrigin: exam.examOrigin, isCustomPdf, isClientCustomExam,
    questionNumber: question.number, referencedQuestionNumbers: referencedQNums,
    chatHistoryLength: chatHistory.length, backendMode, personaId, pedagogy, trigger,
    speedProfile, suppressAnswerReveal, userAnswer, studentMessage,
    hasPdfAttachment: Boolean(pdfImageRawBase64 || pdfPageText),
  });
  if (turn1CacheKey) {
    const cachedTurn1 = getTutorQaCacheEntry(turn1CacheKey);
    if (cachedTurn1) return buildCachedTutorResponse(cachedTurn1, Math.max(1, Date.now() - startedAt), wantsStream);
  }

  // ═══ TOKEN-EFFICIENT SERVER KNOWLEDGE LOADER (Parallel Pre-LLM Pipeline) ═══
  const tKnowledgeStart = performance.now();
  const examAssetOpts = {
    userId: auth.user.id,
    bearerToken: auth.sessionToken,
    planTier: resolveEffectivePlanTier(auth.user),
  };
  const [
    { examTextExcerpt: baseExamTextExcerpt, questionImagePaths },
    { transcriptExcerpt: staticTranscriptExcerpt, matchedSegmentCount },
  ] = await Promise.all([
    loadExamLatexContext(exam, referencedQNums, examAssetOpts),
    loadExamTranscriptContext(exam, referencedQNums, activeAudioContext, examAssetOpts),
  ]);

  const [cachedDbTranscript, localPhoto, learnerDbBriefing] = await Promise.all([
    matchedSegmentCount === 0 && exam.skill === 'listening'
      ? loadCachedDbTranscript(exam.id, primaryTargetQNum, auth.sessionToken).catch(() => null)
      : Promise.resolve(null),
    !pdfImageRawBase64 && questionImagePaths.length > 0
      ? loadLocalExamImageBase64(questionImagePaths[0], examAssetOpts).catch(() => null)
      : Promise.resolve(null),
    routeDecision.includePersonalDb
      ? buildLearnerDatabaseBriefing({
          userId: auth.user.id,
          displayName: auth.user.displayName,
          studentMessage,
        }).catch(() => '')
      : Promise.resolve(''),
  ]);

  const transcriptExcerpt =
    staticTranscriptExcerpt ||
    (cachedDbTranscript
      ? `[TRANSCRIPT CÂU ${primaryTargetQNum} (ĐÃ LƯU SẴN TRONG DB)]:\n${cachedDbTranscript}`
      : '');
  const hasReadyTranscript = matchedSegmentCount > 0 || Boolean(cachedDbTranscript);
  const examTextExcerpt = [baseExamTextExcerpt, transcriptExcerpt]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 7200);

  const attachedImageBase64 = pdfImageRawBase64 || localPhoto?.data;
  const attachedImageMime = pdfImageRawBase64 ? pdfImageMimeType : localPhoto?.mimeType || pdfImageMimeType;

  const canLoadExternalAudio =
    allowExternalExams ||
    (exam.examOrigin === 'ai_generated' &&
      !(exam.audioUrl && exam.audioUrl.includes('/api/drive-media')));
  const audioClip =
    hasReadyTranscript || !canLoadExternalAudio
      ? null
      : await loadExamAudioClipForGemini({
          exam,
          questionNumber: primaryTargetQNum,
          activeAudioContext,
          signal: request.signal,
        }).catch(() => null);
  timing.record('knowledge', tKnowledgeStart);

  if (audioClip) {
    routeDecision = classifyTutorTurnIntent({
      backendMode,
      speedProfile,
      trigger,
      studentMessage,
      userAnswer,
      partLabel: question.partLabel,
      questionNumber: question.number,
      track: exam.track,
      isCustomPdf,
      hasAudioClip: true,
      wantsVoice,
      hasReadStaticExplanation,
      isFollowUpTurn,
      suppressAnswerReveal,
      grounding,
    });
  }

  let wkgBriefing: string | undefined;
  const cleanUserAns = (userAnswer || '').trim().toUpperCase();
  const cleanOfficialAns = (grounding?.officialAnswer || '').trim().toUpperCase();
  if (!suppressAnswerReveal && cleanUserAns && cleanOfficialAns && cleanUserAns !== cleanOfficialAns) {
    try {
      wkgBriefing = remediateWrongAnswer({ examId, qNum: question.number, chosenOption: cleanUserAns })?.wkgBriefing;
    } catch { /* Non-fatal: fallback gracefully without WKG briefing */ }
  }

  const basePromptInput = {
    exam,
    question,
    personaId,
    pedagogy,
    speedProfile,
    trigger,
    userAnswer,
    studentMessage,
    chatHistory,
    pdfPageText,
    pdfPageNumber,
    serverExamContext: examTextExcerpt || undefined,
    learnerDbBriefing: learnerDbBriefing || undefined,
    directAnswerRequested: explicitAnswerAsk,
    studentWorkspace,
    learnerProfile,
    mistakeFingerprint,
    clientDbSnapshot,
    includePersonalDb:
      routeDecision.includePersonalDb || (!wantsStream && Boolean(clientDbSnapshot)),
    grounding,
    isClientCustomExam,
    wkgBriefing,
    suppressAnswerReveal,
  };
  const textOnlyPrompts = buildTutorPrompts({
    ...basePromptInput,
    hasPdfImage: false,
    hasAudioClip: false,
  });
  const hasMultimodalMedia = Boolean(attachedImageBase64 || audioClip);
  const multimodalPrompts = hasMultimodalMedia
    ? buildTutorPrompts({
        ...basePromptInput,
        hasPdfImage: Boolean(attachedImageBase64),
        hasAudioClip: Boolean(audioClip),
        audioClipLabel: audioClip?.label,
        audioIsPartialSlice: audioClip?.isPartialSlice,
      })
    : textOnlyPrompts;

  const perStepTimeoutMs = speedProfile === 'deep' || hasMultimodalMedia ? 20_000 : 10_000;
  const remainingBudgetMs = () => Math.max(0, deadlineMs - Date.now());
  const configuredBridge = resolveConfiguredAntigravityBridge();
  let fallbackReason = 'no-provider-configured';

  // 1. Antigravity Local Bridge (only when explicitly configured with dynamic URL + token)
  const agyRes = await tryAntigravityLocalBridge({
    agyBaseUrl: configuredBridge?.url || '',
    bridgeToken: configuredBridge?.token || '',
    backendMode,
    hasMultimodalMedia,
    systemPrompt: textOnlyPrompts.systemPrompt,
    userPrompt: textOnlyPrompts.userPrompt,
    speedProfile,
    perStepTimeoutMs,
    remainingBudgetMs,
    validAnchors,
    fallbackAnchor,
    suppressAnswerReveal,
    startedAt,
    requestSignal: request.signal,
  });
  if (agyRes.payload) return respondPayload(agyRes.payload);
  if (agyRes.fallbackReason) fallbackReason = agyRes.fallbackReason;

  // 2. Local OpenAI-Compatible Server (Ollama / LM Studio on loopback)
  if (
    allowLocalOpenAi &&
    (backendMode === 'local_openai' ||
      (backendMode === 'auto' && !hasMultimodalMedia && localEndpoint?.endsWith('/v1'))) &&
    remainingBudgetMs() >= 1500
  ) {
    const base = localEndpoint?.endsWith('/v1') ? localEndpoint : DEFAULT_LOCAL_OPENAI_BASE;
    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'error',
        body: JSON.stringify({
          model: localModel || 'qwen2.5:7b',
          temperature: 0.35,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: textOnlyPrompts.systemPrompt },
            { role: 'user', content: textOnlyPrompts.userPrompt },
          ],
        }),
        signal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(Math.min(perStepTimeoutMs, remainingBudgetMs())),
        ]),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content || '';
        const parsed = parseJsonFromModelText(content);
        const actions = sanitizeTeachingActions(
          parsed?.actions,
          validAnchors,
          fallbackAnchor,
          suppressAnswerReveal
        );
        if (actions.length > 0) {
          const speakJoin = actions
            .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
            .map((a) => a.text)
            .join(' ');
          return respondPayload({
            actions,
            summaryText: parsed?.summaryText || speakJoin,
            replyChips: sanitizeReplyChips(parsed?.replyChips),
            provider: 'local-openai',
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        }
        fallbackReason = 'local-openai-invalid-json';
      } else {
        fallbackReason = `local-openai-http-${res.status}`;
      }
    } catch {
      fallbackReason = 'local-openai-unreachable';
    }
  }

  // 3. Gemini Cloud / Shared Pool / BYOK (Stream NDJSON or Non-Stream JSON)
  if (backendMode === 'auto' || backendMode === 'gemini') {
    const geminiKeyRes = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
    if (geminiKeyRes.invalidHeaderKey) {
      await refundQuotaIfConsumed(quotaCheck.consumptionReceipt);
      return NextResponse.json(
        { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
        { status: 400 }
      );
    }
    if (geminiKeyRes.apiKey) {
      const useProRoute = routeDecision.tier === 'tier2_deep_reasoning';
      const models = audioClip ? resolveEffectiveModelChain('multimodal') : routeDecision.models;

      const temperature =
        audioClip || (isCustomPdf && question.hasAnswerKey === false)
          ? isFollowUpTurn
            ? 0.45
            : 0.25
          : isFollowUpTurn
            ? 0.65
            : 0.55;

      const attachedImage = attachedImageBase64
        ? { mimeType: attachedImageMime, data: attachedImageBase64 }
        : undefined;

      if (wantsStream) {
        const { streamSystemPrompt, streamUserPrompt } = buildStreamTutorPrompts({
          exam,
          question,
          pedagogy,
          trigger,
          explicitAnswerAsk,
          isClientCustomExam,
          isFollowUpTurn,
          baseUserPrompt: multimodalPrompts.userPrompt,
          wantsVoice,
          hasReadStaticExplanation,
          grounding,
          intent: routeDecision.intent,
          userAnswer,
          mistakeFingerprint,
          wkgBriefing,
          suppressAnswerReveal,
        });
        const timingSnap = timing.snapshot();
        const streamResponse = createGeminiTutorStreamResponse({
          models,
          initialKey: geminiKeyRes,
          effectiveHeaders: byok.effectiveHeaders,
          streamSystemPrompt,
          streamUserPrompt,
          multimodalParts: buildMultimodalParts(streamUserPrompt, attachedImage, audioClip),
          temperature,
          useProRoute,
          enableThinking: routeDecision.enableThinking,
          maxOutputTokens: routeDecision.maxOutputTokens,
          wantsVoice,
          grounding,
          hasAudioClip: Boolean(audioClip),
          perStepTimeoutMs,
          startedAt,
          remainingBudgetMs,
          validAnchors,
          fallbackAnchor,
          suppressAnswerReveal,
          authUser: { id: auth.user.id, username: auth.user.username },
          requestSignal: request.signal,
          serverTimingHeader: timing.toServerTimingHeader(),
          metaEvent: {
            ...timingSnap,
            tier: routeDecision.tier,
            intent: routeDecision.intent,
          },
          onFailureRefund: () => refundQuotaIfConsumed(quotaCheck.consumptionReceipt),
          offlineFallbackParams: {
            exam,
            question,
            pedagogy,
            trigger,
            userAnswer,
            studentMessage,
            personaId,
            chatHistory,
          },
        });
        return turn1CacheKey
          ? wrapGeminiStreamForQaCache(streamResponse, turn1CacheKey)
          : streamResponse;
      }

      const nonStreamRes = await runGeminiTutorNonStream({
        models,
        initialKey: geminiKeyRes,
        effectiveHeaders: byok.effectiveHeaders,
        systemPrompt: multimodalPrompts.systemPrompt,
        userPrompt: multimodalPrompts.userPrompt,
        multimodalParts: buildMultimodalParts(
          multimodalPrompts.userPrompt,
          attachedImage,
          audioClip
        ),
        temperature,
        useProRoute,
        enableThinking: routeDecision.enableThinking,
        maxOutputTokens: routeDecision.maxOutputTokens,
        hasAudioClip: Boolean(audioClip),
        perStepTimeoutMs,
        startedAt,
        remainingBudgetMs,
        validAnchors,
        fallbackAnchor,
        suppressAnswerReveal,
        authUser: { id: auth.user.id, username: auth.user.username },
        requestSignal: request.signal,
      });
      if (nonStreamRes.response) {
        nonStreamRes.response.headers.set('Server-Timing', timing.toServerTimingHeader());
        if (turn1CacheKey) captureNonStreamResponseForQaCache(nonStreamRes.response, turn1CacheKey);
        return nonStreamRes.response;
      }
      fallbackReason = nonStreamRes.fallbackReason;
    }
  }

  // 4. Guaranteed Deterministic Offline Smart Coach fallback (never fails or hangs!)
  await refundQuotaIfConsumed(quotaCheck.consumptionReceipt);
  const offline = await buildSmartOfflineReply({
    exam,
    question,
    pedagogy,
    trigger,
    userAnswer,
    studentMessage,
    personaId,
    chatHistory,
    signal: request.signal,
  });
  return respondPayload({
    actions: offline.actions,
    summaryText: offline.summaryText,
    replyChips: offline.replyChips,
    provider: 'offline-coach',
    fallbackReason,
    latencyMs: Math.max(1, Date.now() - startedAt),
  });
}
