import { NextRequest, NextResponse } from 'next/server';
import {
  GEMINI_DEEP_MODELS,
  GEMINI_FAST_MODELS,
  GEMINI_MULTIMODAL_MODELS,
} from '@/lib/ai-models';
import { TEACHER_PERSONAS } from '@/lib/teacher-defaults';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';
import {
  checkAndConsumeGeneralAiQuota,
  checkAndConsumeSwGradeQuota,
  refundQuotaIfConsumed,
  resolveByokHeaderForUser,
} from '@/lib/ai-quota-guard.server';
import { resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { normalizeAudioMime } from '@/lib/gemini-runner.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  MAX_TUTOR_COMPANION_MULTIPART_BYTES,
  parseMultipartFormDataWithByteLimit,
} from '@/lib/multipart-limit.server';
import {
  buildOfflineDictationFallback,
  buildOfflineLeechFallback,
  buildOfflineShadowingFallback,
  evaluateSpeakingLocally,
  evaluateWritingLocally,
  type CompanionMode,
} from '@/lib/tutor-companion/offline-graders';
import {
  buildDictationPrompt,
  buildLeechPrompt,
  buildShadowingPrompt,
  buildSpeakingEvalPrompt,
  buildWritingEvalPrompt,
  callCompanionGeminiJson,
  parseDictationResponse,
  parseLeechResponse,
  parseShadowingResponse,
  parseSpeakingEvalResponse,
  parseWritingEvalResponse,
  resolveSpeakingContext,
  resolveWritingContext,
} from '@/lib/tutor-companion/eval-helpers.server';

export const runtime = 'nodejs';
export const maxDuration = 25;

const companionLimiter = new SlidingWindowRateLimiter(35, 60_000);
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

function buildGeneralQuotaError(quota: Awaited<ReturnType<typeof checkAndConsumeGeneralAiQuota>>) {
  return NextResponse.json(
    {
      error: quota.reasonVi || 'Bạn đã hết lượt trợ lý AI hôm nay.',
      quotaExceeded: true,
      tier: quota.tier,
      used: quota.used,
      limit: quota.limit,
      period: quota.period,
      canUsePersonalKey: quota.canUsePersonalKey,
      upgradeUrl: '/bang-gia',
    },
    { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

function buildSwQuotaError(quota: Awaited<ReturnType<typeof checkAndConsumeSwGradeQuota>>) {
  return NextResponse.json(
    {
      error: quota.reasonVi || 'Bạn cần gói Gia Sư Pro để chấm Speaking & Writing 1-1.',
      quotaExceeded: true,
      requiredPlanUpgrade: Boolean(quota.requiredPlanUpgrade),
      tier: quota.tier,
      used: quota.used,
      limit: quota.limit,
      period: quota.period,
      canUsePersonalKey: quota.canUsePersonalKey,
      upgradeUrl: '/bang-gia',
    },
    { status: quota.requiredPlanUpgrade ? 403 : 429, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

function buildAuthStatusError(authStatus: number, fallbackMsg: string) {
  return NextResponse.json(
    {
      error:
        authStatus === 413
          ? 'Dữ liệu hoặc bản ghi âm vượt quá dung lượng cho phép. Vui lòng rút gọn hoặc thu âm ngắn hơn nhé.'
          : fallbackMsg,
    },
    { status: authStatus }
  );
}

const STREAM_EVAL_STATUS_MESSAGE = 'Cô My đang chấm bài theo tiêu chí chuẩn...';

type CompanionStreamOutcome =
  | { ok: true; data: unknown }
  | { ok: false; error: string; status: number };

function createCompanionNdjsonStreamResponse(
  statusMessage: string,
  executor: () => Promise<CompanionStreamOutcome>
): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (frame: Record<string, unknown>) => {
        controller.enqueue(enc.encode(`${JSON.stringify(frame)}\n`));
      };
      send({ type: 'status', message: statusMessage });
      try {
        const outcome = await executor();
        if (outcome.ok) {
          send({ type: 'result', data: outcome.data });
          send({ type: 'done' });
        } else {
          send({ type: 'error', error: outcome.error, status: outcome.status });
          send({ type: 'done', ok: false });
        }
      } catch {
        send({ type: 'error', error: 'Không thể chấm bài lúc này, bạn thử lại nhé!', status: 502 });
        send({ type: 'done', ok: false });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...PRIVATE_NO_STORE_HEADERS,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const { getSystemConfig } = await import('@/lib/system-config.server');
    const sysConfig = await getSystemConfig();
    if (!sysConfig.featureFlags.enableAiTutor) {
      return NextResponse.json(
        {
          error: 'Tính năng Gia sư AI Cô My đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          code: 'AI_TUTOR_DISABLED',
        },
        { status: 503 }
      );
    }
  }

  const ip = getClientIp(request.headers);
  const rl = companionLimiter.allow(`${ip}:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn thao tác hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  if (byok.canUsePersonalKey && byok.invalidKeyFormat) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }
  const keyInfo = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
  if (keyInfo.invalidHeaderKey) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  let mode: CompanionMode = 'dictation_coach';
  let payload: Record<string, unknown> = {};
  let audioInline: { mimeType: string; data: string } | null = null;

  if (ct.includes('multipart/form-data')) {
    const parsedForm = await parseMultipartFormDataWithByteLimit(
      request,
      MAX_TUTOR_COMPANION_MULTIPART_BYTES
    );
    if (!parsedForm.ok) {
      return NextResponse.json(
        {
          error:
            parsedForm.status === 413
              ? 'Dữ liệu ghi âm quá lớn (vượt quá giới hạn cho phép).'
              : 'Không đọc được dữ liệu tải lên.',
        },
        { status: parsedForm.status }
      );
    }
    try {
      const form = parsedForm.formData;
      mode = String(form.get('mode') || '').trim() as CompanionMode;
      const metaRaw = String(form.get('meta') || '{}');
      try {
        payload = JSON.parse(metaRaw) as Record<string, unknown>;
      } catch {
        payload = {};
      }
      const streamField = form.get('stream');
      if (streamField === 'true' || streamField === '1') {
        payload.stream = true;
      }
      const audioFile = form.get('audio');
      if (audioFile instanceof File && audioFile.size > 0) {
        if (audioFile.size > MAX_AUDIO_BYTES) {
          return NextResponse.json({ error: 'Đoạn ghi âm quá lớn (tối đa 8MB).' }, { status: 413 });
        }
        const buf = Buffer.from(await audioFile.arrayBuffer());
        audioInline = {
          mimeType: normalizeAudioMime(audioFile.type),
          data: buf.toString('base64'),
        };
      }
    } catch {
      return NextResponse.json({ error: 'Không đọc được dữ liệu tải lên.' }, { status: 400 });
    }
  } else if (ct.includes('application/json')) {
    const read = await readRequestTextWithByteLimit(request, 64 * 1024);
    if (!read.ok) {
      return NextResponse.json({ error: 'Dữ liệu gửi lên quá lớn.' }, { status: 413 });
    }
    try {
      payload = JSON.parse(read.text) as Record<string, unknown>;
      mode = String(payload.mode || '') as CompanionMode;
    } catch {
      return NextResponse.json({ error: 'JSON không hợp lệ.' }, { status: 400 });
    }
  } else {
    return NextResponse.json({ error: 'Unsupported Content-Type' }, { status: 415 });
  }

  if (
    mode !== 'dictation_coach' &&
    mode !== 'shadowing_coach' &&
    mode !== 'leech_coach' &&
    mode !== 'speaking_eval' &&
    mode !== 'writing_eval'
  ) {
    return NextResponse.json({ error: 'Chế độ trợ lý không hợp lệ.' }, { status: 400 });
  }

  const personaTone = TEACHER_PERSONAS.minh.systemTonePrompt;
  const actor = { id: auth.user.id, username: auth.user.username };
  const wantsStream =
    payload.stream === true ||
    payload.stream === 'true' ||
    request.nextUrl?.searchParams?.get('stream') === '1' ||
    request.nextUrl?.searchParams?.get('stream') === 'true';

  // ── 1. DICTATION CONNECTED-SPEECH COACH ───────────────────────────────────
  if (mode === 'dictation_coach') {
    const targetSentence = String(payload.targetSentence || payload.sentence || '').trim().slice(0, 400);
    const studentTyped = String(payload.studentTyped || '').trim().slice(0, 400);
    const viTranslation = String(payload.viTranslation || '').trim().slice(0, 400);
    if (!targetSentence) {
      return NextResponse.json({ error: 'Thiếu câu gốc để Cô My phân tích.' }, { status: 400 });
    }

    const genQuota = await checkAndConsumeGeneralAiQuota(auth.user, { hasValidPersonalKey: byok.hasValidPersonalKey });
    if (!genQuota.allowed) return buildGeneralQuotaError(genQuota);

    if (!keyInfo.apiKey) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return NextResponse.json(buildOfflineDictationFallback(targetSentence));
    }

    const { systemPrompt, parts } = buildDictationPrompt(personaTone, targetSentence, studentTyped, viTranslation);
    const ai = await callCompanionGeminiJson({
      keyInfo,
      effectiveHeaders: byok.effectiveHeaders,
      quotaScope: 'util',
      models: GEMINI_FAST_MODELS,
      systemPrompt,
      parts,
      maxOutputTokens: 700,
      signal: request.signal,
      actor,
    });

    if (ai && 'authStatus' in ai) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return buildAuthStatusError(ai.authStatus, 'Gemini API Key không hợp lệ hoặc bị từ chối.');
    }
    if (ai && 'text' in ai) {
      const result = parseDictationResponse(ai.text, ai.model);
      if (result) return NextResponse.json(result);
    }

    await refundQuotaIfConsumed(genQuota.consumptionReceipt);
    return NextResponse.json(
      {
        provider: 'offline-coach',
        mentorReplyVi: `Ok câu "${targetSentence}" này có vài chỗ người bản xứ nối âm khá gắt đó bạn! Bật tốc độ 0.75x nghe lại cụm bạn bị trượt rồi nhại theo giọng người nói là tai tự bắt được liền ha.`,
        phoneticBreakdown: ['Chú ý nối phụ âm cuối sang nguyên âm đầu từ kế tiếp'],
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // ── 2. SHADOWING NATIVE-AUDIO PRONUNCIATION COACH ─────────────────────────
  if (mode === 'shadowing_coach') {
    const targetSentence = String(payload.targetSentence || '').trim().slice(0, 400);
    if (!targetSentence) {
      return NextResponse.json({ error: 'Thiếu câu mẫu để chấm phát âm.' }, { status: 400 });
    }
    const genQuota = await checkAndConsumeGeneralAiQuota(auth.user, { hasValidPersonalKey: byok.hasValidPersonalKey });
    if (!genQuota.allowed) return buildGeneralQuotaError(genQuota);

    if (!keyInfo.apiKey) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return NextResponse.json(buildOfflineShadowingFallback(targetSentence, payload), {
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    if (!audioInline) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return NextResponse.json({ error: 'Chưa có đoạn thu âm Shadowing để Cô My nghe.' }, { status: 400 });
    }

    const spokenTranscript = String(payload.spokenTranscript || '').trim().slice(0, 600);
    const { systemPrompt, parts } = buildShadowingPrompt(personaTone, targetSentence, spokenTranscript, audioInline);
    const ai = await callCompanionGeminiJson({
      keyInfo,
      effectiveHeaders: byok.effectiveHeaders,
      quotaScope: 'util',
      hasAudio: true,
      models: GEMINI_MULTIMODAL_MODELS,
      systemPrompt,
      parts,
      temperature: 0.3,
      maxOutputTokens: 800,
      signal: request.signal,
      actor,
    });

    if (ai && 'authStatus' in ai) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return buildAuthStatusError(ai.authStatus, 'Gemini API Key bị từ chối.');
    }
    if (ai && 'text' in ai) {
      const result = parseShadowingResponse(ai.text, ai.model);
      if (result) return NextResponse.json(result);
    }
    await refundQuotaIfConsumed(genQuota.consumptionReceipt);
    return NextResponse.json({ error: 'Cô My chưa nghe rõ đoạn thu âm, bạn thu lại nhé!' }, { status: 502 });
  }

  // ── 3. FLASHCARD FSRS LEECH ("TỪ HAY QUÊN") COACH ─────────────────────────
  if (mode === 'leech_coach') {
    const word = String(payload.word || '').trim().slice(0, 80);
    const meaning = String(payload.meaning || '').trim().slice(0, 160);
    const userSentence = String(payload.userSentence || '').trim().slice(0, 300);
    if (!word) {
      return NextResponse.json({ error: 'Thiếu từ vựng cần gỡ.' }, { status: 400 });
    }

    const genQuota = await checkAndConsumeGeneralAiQuota(auth.user, { hasValidPersonalKey: byok.hasValidPersonalKey });
    if (!genQuota.allowed) return buildGeneralQuotaError(genQuota);

    if (!keyInfo.apiKey) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return NextResponse.json(buildOfflineLeechFallback(word, meaning, userSentence), {
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    const { systemPrompt, parts } = buildLeechPrompt(personaTone, word, meaning, userSentence);
    const ai = await callCompanionGeminiJson({
      keyInfo,
      effectiveHeaders: byok.effectiveHeaders,
      quotaScope: 'util',
      models: GEMINI_FAST_MODELS,
      systemPrompt,
      parts,
      maxOutputTokens: 750,
      signal: request.signal,
      actor,
    });

    if (ai && 'authStatus' in ai) {
      await refundQuotaIfConsumed(genQuota.consumptionReceipt);
      return buildAuthStatusError(ai.authStatus, 'Gemini API Key không hợp lệ.');
    }
    if (ai && 'text' in ai) {
      const result = parseLeechResponse(ai.text, ai.model);
      if (result) return NextResponse.json(result);
    }
    await refundQuotaIfConsumed(genQuota.consumptionReceipt);
    return NextResponse.json(
      {
        provider: 'offline-coach',
        mentorReplyVi: `Từ "${word}" này bạn cứ đặt 1 câu thật đời thường gắn với bản thân là nhớ liền nha!`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // ── 4. SPEAKING 1-1 NATIVE AUDIO EVALUATOR (TOEIC S&W + IELTS) ─────────────
  if (mode === 'speaking_eval') {
    const ctx = resolveSpeakingContext(payload);
    if (!ctx.catalogSp && !ctx.customQuestion) {
      return NextResponse.json({ error: 'Thiếu câu hỏi IELTS Speaking.' }, { status: 400 });
    }
    if (!audioInline && !ctx.typedAnswer) {
      return NextResponse.json({ error: 'Vui lòng thu âm câu trả lời (hoặc nhập bản nháp) để Cô My chấm!' }, { status: 400 });
    }

    const swQuota = await checkAndConsumeSwGradeQuota(auth.user, { hasValidPersonalKey: byok.hasValidPersonalKey });
    if (!swQuota.allowed) return buildSwQuotaError(swQuota);

    const runSpeakingEval = async (): Promise<CompanionStreamOutcome> => {
      if (!keyInfo.apiKey) {
        await refundQuotaIfConsumed(swQuota.consumptionReceipt);
        return {
          ok: true,
          data: evaluateSpeakingLocally(ctx.partLabel, ctx.typedAnswer, Boolean(audioInline)),
        };
      }

      const { systemPrompt, parts } = buildSpeakingEvalPrompt(personaTone, ctx, audioInline);
      const ai = await callCompanionGeminiJson({
        keyInfo,
        effectiveHeaders: byok.effectiveHeaders,
        quotaScope: 'sw_grades',
        isDeep: true,
        hasAudio: Boolean(audioInline),
        models: audioInline ? GEMINI_MULTIMODAL_MODELS : GEMINI_DEEP_MODELS,
        systemPrompt,
        parts,
        temperature: 0.35,
        maxOutputTokens: 1300,
        signal: request.signal,
        actor,
      });

      if (ai && 'authStatus' in ai) {
        await refundQuotaIfConsumed(swQuota.consumptionReceipt);
        return {
          ok: false,
          status: ai.authStatus,
          error:
            ai.authStatus === 413
              ? 'Dữ liệu hoặc bản ghi âm vượt quá dung lượng cho phép. Vui lòng rút gọn hoặc thu âm ngắn hơn nhé.'
              : 'Gemini API Key bị từ chối.',
        };
      }
      if (ai && 'text' in ai) {
        const result = parseSpeakingEvalResponse(ai.text, ai.model, ctx.typedAnswer);
        if (result) return { ok: true, data: result };
      }
      await refundQuotaIfConsumed(swQuota.consumptionReceipt);
      return { ok: false, status: 502, error: 'Không thể chấm bài nói lúc này, bạn thử lại nhé!' };
    };

    if (wantsStream) {
      return createCompanionNdjsonStreamResponse(STREAM_EVAL_STATUS_MESSAGE, runSpeakingEval);
    }

    const outcome = await runSpeakingEval();
    if (outcome.ok) {
      return NextResponse.json(outcome.data, { headers: PRIVATE_NO_STORE_HEADERS });
    }
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  // ── 5. WRITING 1-1 ESSAY EVALUATOR (TOEIC S&W + IELTS) ────────────────────
  const ctx = resolveWritingContext(payload);
  if ((!ctx.catalogWr && !ctx.customTopicPrompt) || ctx.wordCount < 15) {
    return NextResponse.json(
      { error: 'Hãy viết ít nhất 15 từ để Cô My chấm & sửa chi tiết từng câu cho bạn nhé!' },
      { status: 400 }
    );
  }

  const swQuota = await checkAndConsumeSwGradeQuota(auth.user, { hasValidPersonalKey: byok.hasValidPersonalKey });
  if (!swQuota.allowed) return buildSwQuotaError(swQuota);

  const runWritingEval = async (): Promise<CompanionStreamOutcome> => {
    if (!keyInfo.apiKey) {
      await refundQuotaIfConsumed(swQuota.consumptionReceipt);
      return {
        ok: true,
        data: evaluateWritingLocally(ctx.taskLabel, ctx.essay, ctx.wordCount),
      };
    }

    const { systemPrompt, parts } = buildWritingEvalPrompt(personaTone, ctx);
    const ai = await callCompanionGeminiJson({
      keyInfo,
      effectiveHeaders: byok.effectiveHeaders,
      quotaScope: 'sw_grades',
      isDeep: true,
      models: GEMINI_DEEP_MODELS,
      systemPrompt,
      parts,
      temperature: 0.3,
      maxOutputTokens: 1600,
      signal: request.signal,
      actor,
    });

    if (ai && 'authStatus' in ai) {
      await refundQuotaIfConsumed(swQuota.consumptionReceipt);
      return {
        ok: false,
        status: ai.authStatus,
        error:
          ai.authStatus === 413
            ? 'Dữ liệu hoặc bản ghi âm vượt quá dung lượng cho phép. Vui lòng rút gọn hoặc thu âm ngắn hơn nhé.'
            : 'Gemini API Key bị từ chối.',
      };
    }
    if (ai && 'text' in ai) {
      const result = parseWritingEvalResponse(ai.text, ai.model, ctx.wordCount);
      if (result) return { ok: true, data: result };
    }

    await refundQuotaIfConsumed(swQuota.consumptionReceipt);
    return { ok: false, status: 502, error: 'Không thể chấm bài viết lúc này, bạn thử lại nhé!' };
  };

  if (wantsStream) {
    return createCompanionNdjsonStreamResponse(STREAM_EVAL_STATUS_MESSAGE, runWritingEval);
  }

  const outcome = await runWritingEval();
  if (outcome.ok) {
    return NextResponse.json(outcome.data, { headers: PRIVATE_NO_STORE_HEADERS });
  }
  return NextResponse.json({ error: outcome.error }, { status: outcome.status });
}
