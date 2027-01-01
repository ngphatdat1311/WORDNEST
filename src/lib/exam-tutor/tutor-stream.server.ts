import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import {
  buildGeminiThinkingConfig,
  extractGeminiCandidateText,
  isNonRetryableGeminiBadRequest,
  isNonRetryableGeminiStatus,
  isTransientGeminiStatus,
  waitTransientGeminiBackoff,
} from '@/lib/ai-models';
import {
  fetchGeminiApi,
  markGeminiKeyCooldown,
  resolveSharedGeminiApiKey,
} from '@/lib/gemini-key-pool.server';

export type ResolvedGeminiKey = Awaited<ReturnType<typeof resolveSharedGeminiApiKey>>;
import {
  estimateTokensRough,
  extractGeminiUsageMetadata,
  recordAiTokenUsage,
} from '@/lib/telemetry.server';
import { SpeechFirstStreamParser } from '@/lib/tutor-stream-parser';
import type {
  ExamPaper,
  ExamQuestion,
  PedagogyStyle,
  TeacherPersonaId,
  TeachingAction,
} from '@/types/exam';
import {
  buildSmartOfflineReply,
  normalizeSafeLoopbackUrl,
  parseJsonFromModelText,
  sanitizeReplyChips,
  sanitizeTeachingActions,
} from './tutor-offline.server.ts';
import {
  buildVerifiedReplacementReply,
  checkAnswerGuard,
} from './answer-guard.server.ts';
import type { TrustedGroundingPacket } from './grounding-loader.server.ts';
import {
  TutorTimingTracker,
  type TutorStreamMetaEvent,
  type TutorTimingSnapshot,
} from '../exam-latex-slicer.server.ts';

export { TutorTimingTracker };
export type { TutorStreamMetaEvent, TutorTimingSnapshot };

export type GeminiMultimodalPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export function formatByokAuthErrorMessage(httpStatus: number): string {
  return `⚠️ **Khóa Gemini API cá nhân của bạn không hợp lệ hoặc đã bị thu hồi (HTTP ${httpStatus}).**\n\nGoogle AI từ chối mã khóa cá nhân bạn đang gắn. Vui lòng mở mục **Hồ sơ & Cài đặt** để kiểm tra, cập nhật lại khóa hợp lệ (hoặc xóa khóa cá nhân để quay lại dùng hệ thống AI chung của WordNest).`;
}

export function buildMultimodalParts(
  promptText: string,
  attachedImage?: { mimeType: string; data: string },
  audioClip?: { mimeType: string; data: string } | null
): GeminiMultimodalPart[] {
  const parts: GeminiMultimodalPart[] = [{ text: promptText }];
  if (attachedImage) {
    parts.push({ inlineData: { mimeType: attachedImage.mimeType, data: attachedImage.data } });
  }
  if (audioClip) {
    parts.push({ inlineData: { mimeType: audioClip.mimeType, data: audioClip.data } });
  }
  return parts;
}

export function createGeminiTutorStreamResponse(params: {
  models: readonly string[];
  initialKey: ResolvedGeminiKey;
  effectiveHeaders: Headers;
  streamSystemPrompt: string;
  streamUserPrompt: string;
  multimodalParts: GeminiMultimodalPart[];
  temperature: number;
  useProRoute: boolean;
  enableThinking?: boolean;
  maxOutputTokens?: number;
  wantsVoice?: boolean;
  grounding?: TrustedGroundingPacket | null;
  hasAudioClip: boolean;
  perStepTimeoutMs: number;
  startedAt: number;
  remainingBudgetMs: () => number;
  validAnchors: Set<string>;
  fallbackAnchor: string;
  suppressAnswerReveal: boolean;
  authUser: { id: string; username: string };
  requestSignal: AbortSignal;
  serverTimingHeader?: string;
  metaEvent?: TutorStreamMetaEvent;
  onFailureRefund?: () => Promise<unknown>;
  offlineFallbackParams: {
    exam: ExamPaper;
    question: ExamQuestion;
    pedagogy: PedagogyStyle;
    trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
    userAnswer?: string;
    studentMessage?: string;
    personaId: TeacherPersonaId;
    chatHistory: Array<{ role: string; text: string }>;
  };
}): NextResponse {
  const {
    models,
    initialKey,
    effectiveHeaders,
    streamSystemPrompt,
    streamUserPrompt,
    multimodalParts,
    temperature,
    useProRoute,
    enableThinking = useProRoute,
    maxOutputTokens,
    wantsVoice = true,
    grounding = null,
    hasAudioClip,
    perStepTimeoutMs,
    startedAt,
    remainingBudgetMs,
    validAnchors,
    fallbackAnchor,
    suppressAnswerReveal,
    authUser,
    requestSignal,
    serverTimingHeader,
    metaEvent,
    onFailureRefund,
    offlineFallbackParams,
  } = params;

  const officialAnswer =
    grounding?.hasOfficialAnswer && grounding.officialAnswer ? grounding.officialAnswer : '';

  const encoder = new TextEncoder();
  const streamAbort = new AbortController();

  const readable = new ReadableStream<Uint8Array>({
    cancel() {
      streamAbort.abort();
    },
    async start(controller) {
      const sendEvent = (obj: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));
        } catch {
          // Stream closed by client
        }
      };

      if (metaEvent) {
        sendEvent({ type: 'meta', ...metaEvent });
      }

      let succeeded = false;
      let hasStreamedAnyChunk = false;
      let localFallbackReason = 'gemini-stream-failed';
      let byokAuthStatus: number | null = null;
      let quotaExceededPayload: {
        message: string;
        tier?: string;
        used?: number;
        limit?: number;
        scope?: string;
        requiredPlanUpgrade?: boolean;
      } | null = null;
      let currentKey = initialKey;
      const isSharedPool = !currentKey.fromClientHeader && !currentKey.viaCloudProxy;
      const triedKeyIds = new Set<string>(currentKey.keyId ? [currentKey.keyId] : []);

      streamModelLoop: for (let modelIdx = 0; modelIdx < models.length; modelIdx++) {
        const model = models[modelIdx];
        let keyRetriesForModel = 0;

        while (keyRetriesForModel <= 2) {
          if (streamAbort.signal.aborted) break streamModelLoop;
          const budget = remainingBudgetMs();
          if (budget < 1500) break streamModelLoop;

          const parser = new SpeechFirstStreamParser({ wantsVoice });
          let emittedAnyDelta = false;

          try {
            // Respect routeDecision.enableThinking: NEVER send thinkingConfig when enableThinking === false!
            const thinkingCfg = enableThinking
              ? buildGeminiThinkingConfig(model, true)
              : undefined;
            const resolvedMaxOutputTokens =
              typeof maxOutputTokens === 'number' && maxOutputTokens > 0
                ? maxOutputTokens
                : useProRoute || hasAudioClip
                  ? 1800
                  : 950;
            // Fail-fast 12,000ms timeout on primary model (modelIdx === 0) so fallback triggers swiftly
            const modelStepTimeoutMs =
              modelIdx === 0
                ? hasAudioClip
                  ? 18_000
                  : 12_000
                : model === 'gemini-3.5-flash' || model.includes('pro')
                  ? 18_000
                  : Math.max(perStepTimeoutMs + 4000, 14_000);
            // Use streamAbort (wired to ReadableStream.cancel) instead of request.signal so
            // Next.js standalone never prematurely aborts upstream Gemini SSE mid-sentence.
            const res = await fetchGeminiApi({
              model,
              apiKey: currentKey.apiKey,
              stream: true,
              bearerToken: currentKey.cloudBearerToken,
              quotaScope: 'tutor_turns',
              body: {
                systemInstruction: { parts: [{ text: streamSystemPrompt }] },
                contents: [{ role: 'user', parts: multimodalParts }],
                generationConfig: {
                  temperature,
                  maxOutputTokens: resolvedMaxOutputTokens,
                  ...(thinkingCfg ? { thinkingConfig: thinkingCfg } : {}),
                },
              },
              signal: AbortSignal.any([
                streamAbort.signal,
                AbortSignal.timeout(Math.min(modelStepTimeoutMs, budget)),
              ]),
            });

            if (res.status === 403 && currentKey.viaCloudProxy) {
              const errJson = (await res.json().catch(() => null)) as {
                quotaExceeded?: boolean;
                requiredPlanUpgrade?: boolean;
                error?: string;
                tier?: string;
                used?: number;
                limit?: number;
                scope?: string;
              } | null;
              if (errJson?.quotaExceeded || errJson?.requiredPlanUpgrade) {
                quotaExceededPayload = {
                  message:
                    errJson.error ||
                    'Gói hiện tại chưa bao gồm tính năng AI này. Nâng cấp để tiếp tục nhé!',
                  tier: errJson.tier,
                  used: errJson.used,
                  limit: errJson.limit,
                  scope: errJson.scope,
                  requiredPlanUpgrade: Boolean(errJson.requiredPlanUpgrade),
                };
                localFallbackReason = 'quota-exceeded-403';
                break streamModelLoop;
              }
            }
            if (isNonRetryableGeminiStatus(res.status)) {
              markGeminiKeyCooldown(currentKey.keyId, res.status);
              if (currentKey.fromClientHeader) {
                byokAuthStatus = res.status;
                localFallbackReason = `byok-auth-${res.status}`;
                break streamModelLoop;
              }
              if (isSharedPool && keyRetriesForModel < 2) {
                const rotated = await resolveSharedGeminiApiKey(effectiveHeaders);
                if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
                  currentKey = rotated;
                  triedKeyIds.add(rotated.keyId);
                  keyRetriesForModel++;
                  continue;
                }
              }
              localFallbackReason = `gemini-auth-${res.status}`;
              break streamModelLoop;
            }
            if (res.status === 400) {
              const errBody = await res.text().catch(() => '');
              localFallbackReason = 'gemini-bad-request-400';
              if (isNonRetryableGeminiBadRequest(res.status, errBody)) {
                break streamModelLoop;
              }
              break;
            }
            if (res.status === 429) {
              if (currentKey.viaCloudProxy) {
                const errJson = (await res.json().catch(() => null)) as {
                  quotaExceeded?: boolean;
                  error?: string;
                  tier?: string;
                  used?: number;
                  limit?: number;
                  scope?: string;
                  requiredPlanUpgrade?: boolean;
                } | null;
                if (errJson?.quotaExceeded) {
                  quotaExceededPayload = {
                    message:
                      errJson.error ||
                      'Bạn đã dùng hết lượt hỏi Cô My trong chu kỳ này.',
                    tier: errJson.tier,
                    used: errJson.used,
                    limit: errJson.limit,
                    scope: errJson.scope,
                    requiredPlanUpgrade: Boolean(errJson.requiredPlanUpgrade),
                  };
                  localFallbackReason = 'quota-exceeded-429';
                  break streamModelLoop;
                }
              }
              markGeminiKeyCooldown(currentKey.keyId, 429);
              localFallbackReason = 'gemini-stream-http-429';
              if (isSharedPool && keyRetriesForModel < 2) {
                const rotated = await resolveSharedGeminiApiKey(effectiveHeaders);
                if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
                  currentKey = rotated;
                  triedKeyIds.add(rotated.keyId);
                  keyRetriesForModel++;
                  continue;
                }
              }
              break;
            }
            if (isTransientGeminiStatus(res.status)) {
              localFallbackReason = `gemini-stream-http-${res.status}`;
              if (modelIdx < models.length - 1 && remainingBudgetMs() > 2000) {
                await waitTransientGeminiBackoff(streamAbort.signal);
              }
              break;
            }
            if (!res.ok || !res.body) {
              localFallbackReason = `gemini-stream-http-${res.status}`;
              break;
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let sseBuf = '';
            const streamUsageRef: {
              value: { promptTokens: number; completionTokens: number; totalTokens: number } | null;
            } = { value: null };

            const processSseLine = (line: string) => {
              if (!line.startsWith('data:')) return;
              const dataStr = line.slice(5).trim();
              if (!dataStr || dataStr === '[DONE]') return;
              try {
                const chunkJson = JSON.parse(dataStr) as {
                  candidates?: Array<{
                    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
                  }>;
                  usageMetadata?: Record<string, unknown>;
                };
                const maybeUsage = extractGeminiUsageMetadata(chunkJson);
                if (maybeUsage) streamUsageRef.value = maybeUsage;
                const piece = extractGeminiCandidateText(
                  chunkJson.candidates?.[0]?.content?.parts
                );
                if (!piece) return;
                const ev = parser.push(piece);
                for (const d of ev.deltas) {
                  emittedAnyDelta = true;
                  hasStreamedAnyChunk = true;
                  sendEvent({ type: 'delta', text: d });
                }
                for (const c of ev.clauses) {
                  // AnswerGuard Layer 1: block live voice clause if it claims a wrong answer letter
                  const clauseGuard = checkAnswerGuard({
                    text: c,
                    officialAnswer,
                    suppressAnswerReveal,
                  });
                  if (clauseGuard.mismatch) {
                    continue;
                  }
                  hasStreamedAnyChunk = true;
                  sendEvent({ type: 'clause', text: c });
                }
              } catch {
                // Ignore malformed partial SSE frame
              }
            };

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              sseBuf += decoder.decode(value, { stream: true });
              const lines = sseBuf.split(/\r?\n/);
              sseBuf = lines.pop() || '';
              for (const line of lines) {
                processSseLine(line);
              }
            }
            // Flush trailing decoder bytes and final SSE line without trailing newline
            sseBuf += decoder.decode();
            if (sseBuf.trim()) {
              for (const tailLine of sseBuf.split(/\r?\n/)) {
                processSseLine(tailLine);
              }
            }

            const fin = parser.finalize();
            for (const c of fin.remainingClauses) {
              const clauseGuard = checkAnswerGuard({
                text: c,
                officialAnswer,
                suppressAnswerReveal,
              });
              if (clauseGuard.mismatch) continue;
              sendEvent({ type: 'clause', text: c });
            }

            let finalSummaryText = fin.replyText || '';
            let finalVoiceScript = fin.voiceScript || '';
            let answerGuarded = false;

            // AnswerGuard Layer 2: verify finalized reply/voice against server-verified officialAnswer
            const finalGuard = checkAnswerGuard({
              text: finalSummaryText || finalVoiceScript,
              officialAnswer,
              suppressAnswerReveal,
            });
            if (finalGuard.mismatch && grounding && grounding.hasOfficialAnswer) {
              const verified = buildVerifiedReplacementReply({
                questionNumber: offlineFallbackParams.question.number,
                grounding,
                userAnswer: offlineFallbackParams.userAnswer,
                wantsVoice,
              });
              finalSummaryText = verified.summaryText;
              finalVoiceScript = verified.voiceScript;
              answerGuarded = true;
              sendEvent({
                type: 'replace_verified',
                summaryText: verified.summaryText,
                voiceScript: verified.voiceScript,
                officialAnswer: verified.officialAnswer,
                guarded: true,
              });
            }

            const sanitizedActions = sanitizeTeachingActions(
              fin.actionsRaw,
              validAnchors,
              fallbackAnchor,
              suppressAnswerReveal
            );
            if (answerGuarded) {
              const nonSpeak = sanitizedActions.filter((a) => a.type !== 'speak');
              sanitizedActions.length = 0;
              sanitizedActions.push(...nonSpeak, {
                type: 'speak',
                text: finalSummaryText.slice(0, 8000),
              });
            } else if (finalSummaryText && !sanitizedActions.some((a) => a.type === 'speak')) {
              sanitizedActions.push({ type: 'speak', text: finalSummaryText.slice(0, 8000) });
            }

            if (sanitizedActions.length > 0 || finalSummaryText || emittedAnyDelta) {
              const elapsedMs = Math.max(1, Date.now() - startedAt);
              const fallbackPromptToks = estimateTokensRough(streamSystemPrompt + streamUserPrompt);
              const fallbackCompToks = estimateTokensRough(finalSummaryText + finalVoiceScript);
              const streamUsage = streamUsageRef.value;
              void recordAiTokenUsage({
                userId: authUser.id,
                username: authUser.username,
                endpoint: 'exam-tutor',
                model,
                promptTokens: streamUsage?.promptTokens ?? fallbackPromptToks,
                completionTokens: streamUsage?.completionTokens ?? fallbackCompToks,
                totalTokens: streamUsage?.totalTokens ?? fallbackPromptToks + fallbackCompToks,
                latencyMs: elapsedMs,
              });

              // Security (T5-08): NEVER persist user-triggered chat replyText into shared
              // Cloudflare D1 `exam_ai_cache` (prevents cross-tenant transcript cache poisoning).

              sendEvent({
                type: 'done',
                actions: sanitizedActions,
                summaryText: finalSummaryText,
                voiceScript: finalVoiceScript,
                replyChips: sanitizeReplyChips(fin.chipsRaw),
                provider: `gemini-stream:${model}`,
                ...(answerGuarded ? { guarded: true, officialAnswer } : {}),
                latencyMs: elapsedMs,
              });
              succeeded = true;
              break streamModelLoop;
            }
            break;
          } catch {
            localFallbackReason = hasStreamedAnyChunk
              ? 'gemini-stream-interrupted'
              : 'gemini-stream-error';
            if (hasStreamedAnyChunk) break streamModelLoop;
            break;
          }
        }
      }

      if (!succeeded && !requestSignal.aborted && !streamAbort.signal.aborted) {
        if (!hasStreamedAnyChunk && onFailureRefund) {
          await onFailureRefund().catch(() => {});
        }
        if (hasStreamedAnyChunk) {
          // T5-07: Never stitch Offline Coach text onto an already-started Gemini stream.
          // Emit a structured interruption event so the client preserves partial text & offers Retry.
          sendEvent({
            type: 'error',
            interrupted: true,
            message:
              'Kết nối tới Cô My bị gián đoạn giữa chừng. Nội dung phía trên có thể chưa đủ ý — bạn bấm "Thử lại" nhé.',
            reason: localFallbackReason,
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        } else if (quotaExceededPayload) {
          // AI-08: Propagate structured quotaExceeded error to streaming clients instead of
          // silently falling back to HTTP 200 offline coach!
          sendEvent({
            type: 'error',
            quotaExceeded: true,
            requiredPlanUpgrade: Boolean(quotaExceededPayload.requiredPlanUpgrade),
            message: quotaExceededPayload.message,
            error: quotaExceededPayload.message,
            tier: quotaExceededPayload.tier,
            used: quotaExceededPayload.used,
            limit: quotaExceededPayload.limit,
            scope: quotaExceededPayload.scope,
            upgradeUrl: '/bang-gia',
            reason: localFallbackReason,
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        } else if (byokAuthStatus) {
          const byokMsg = formatByokAuthErrorMessage(byokAuthStatus);
          sendEvent({ type: 'delta', text: byokMsg });
          sendEvent({
            type: 'done',
            actions: [{ type: 'speak', text: byokMsg }],
            summaryText: byokMsg,
            voiceScript: '',
            replyChips: ['Kiểm tra khóa Gemini trong Hồ sơ'],
            provider: 'byok-auth-error',
            byokAuthError: true,
            httpStatus: byokAuthStatus,
            error: byokMsg,
            fallbackReason: localFallbackReason,
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        } else {
          const offline = await buildSmartOfflineReply({
            ...offlineFallbackParams,
            signal: requestSignal,
          });
          const speakText =
            offline.actions
              .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
              .map((a) => a.text)
              .join(' ') || offline.summaryText;
          if (speakText) {
            sendEvent({ type: 'delta', text: speakText.replace(/<\/?en>/gi, '') });
            sendEvent({ type: 'clause', text: speakText });
          }
          sendEvent({
            type: 'done',
            actions: offline.actions,
            summaryText: offline.summaryText,
            replyChips: offline.replyChips,
            provider: 'offline-coach',
            fallbackReason: localFallbackReason,
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        }
      }

      try {
        controller.close();
      } catch {
        // Already closed
      }
    },
  });

  return new NextResponse(readable, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      ...(serverTimingHeader ? { 'Server-Timing': serverTimingHeader } : {}),
    },
  });
}

export async function runGeminiTutorNonStream(params: {
  models: readonly string[];
  initialKey: ResolvedGeminiKey;
  effectiveHeaders: Headers;
  systemPrompt: string;
  userPrompt: string;
  multimodalParts: GeminiMultimodalPart[];
  temperature: number;
  useProRoute: boolean;
  enableThinking?: boolean;
  maxOutputTokens?: number;
  hasAudioClip: boolean;
  perStepTimeoutMs: number;
  startedAt: number;
  remainingBudgetMs: () => number;
  validAnchors: Set<string>;
  fallbackAnchor: string;
  suppressAnswerReveal: boolean;
  authUser: { id: string; username: string };
  requestSignal: AbortSignal;
}): Promise<{ response?: NextResponse; fallbackReason: string }> {
  const {
    models,
    initialKey,
    effectiveHeaders,
    systemPrompt,
    userPrompt,
    multimodalParts,
    temperature,
    useProRoute,
    enableThinking = useProRoute,
    maxOutputTokens,
    hasAudioClip,
    perStepTimeoutMs,
    startedAt,
    remainingBudgetMs,
    validAnchors,
    fallbackAnchor,
    suppressAnswerReveal,
    authUser,
    requestSignal,
  } = params;

  let currentKey = initialKey;
  let fallbackReason = 'gemini-failed';
  const isSharedPool = !currentKey.fromClientHeader && !currentKey.viaCloudProxy;
  const triedKeyIds = new Set<string>(currentKey.keyId ? [currentKey.keyId] : []);

  nonStreamModelLoop: for (let modelIdx = 0; modelIdx < models.length; modelIdx++) {
    const model = models[modelIdx];
    let keyRetriesForModel = 0;

    while (keyRetriesForModel <= 2) {
      if (requestSignal.aborted) break nonStreamModelLoop;
      const budget = remainingBudgetMs();
      if (budget < 1500) break nonStreamModelLoop;
      try {
        const thinkingCfg = enableThinking
          ? buildGeminiThinkingConfig(model, true)
          : undefined;
        const resolvedMaxOutputTokens =
          typeof maxOutputTokens === 'number' && maxOutputTokens > 0
            ? maxOutputTokens
            : useProRoute || hasAudioClip
              ? 3072
              : 1600;
        const modelStepTimeoutMs =
          modelIdx === 0
            ? hasAudioClip
              ? 18_000
              : 12_000
            : model === 'gemini-3.5-flash' || model.includes('pro')
              ? 18_000
              : Math.max(perStepTimeoutMs + 2000, 10_000);
        const res = await fetchGeminiApi({
          model,
          apiKey: currentKey.apiKey,
          bearerToken: currentKey.cloudBearerToken,
          quotaScope: 'tutor_turns',
          body: {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: multimodalParts }],
            generationConfig: {
              temperature,
              maxOutputTokens: resolvedMaxOutputTokens,
              responseMimeType: 'application/json',
              ...(thinkingCfg ? { thinkingConfig: thinkingCfg } : {}),
            },
          },
          signal: AbortSignal.any([
            requestSignal,
            AbortSignal.timeout(Math.min(modelStepTimeoutMs, budget)),
          ]),
        });
        if (isNonRetryableGeminiStatus(res.status)) {
          markGeminiKeyCooldown(currentKey.keyId, res.status);
          if (currentKey.fromClientHeader) {
            const byokMsg = formatByokAuthErrorMessage(res.status);
            return {
              fallbackReason: `byok-auth-${res.status}`,
              response: NextResponse.json(
                {
                  error: byokMsg,
                  byokAuthError: true,
                  httpStatus: res.status,
                  provider: 'byok-auth-error',
                  fallbackReason: `byok-auth-${res.status}`,
                  latencyMs: Math.max(1, Date.now() - startedAt),
                },
                { status: res.status }
              ),
            };
          }
          if (isSharedPool && keyRetriesForModel < 2) {
            const rotated = await resolveSharedGeminiApiKey(effectiveHeaders);
            if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
              currentKey = rotated;
              triedKeyIds.add(rotated.keyId);
              keyRetriesForModel++;
              continue;
            }
          }
          fallbackReason = `gemini-auth-${res.status}`;
          break nonStreamModelLoop;
        }
        if (res.status === 400) {
          const errBody = await res.text().catch(() => '');
          fallbackReason = 'gemini-bad-request-400';
          if (isNonRetryableGeminiBadRequest(res.status, errBody)) {
            break nonStreamModelLoop;
          }
          break;
        }
        if (res.status === 429) {
          if (currentKey.viaCloudProxy) {
            const errJson = (await res.json().catch(() => null)) as {
              quotaExceeded?: boolean;
              error?: string;
              tier?: string;
              used?: number;
              limit?: number;
            } | null;
            if (errJson?.quotaExceeded) {
              return {
                fallbackReason: 'quota-exceeded-429',
                response: NextResponse.json(
                  {
                    error: errJson.error || 'Bạn đã dùng hết lượt hỏi Cô My trong chu kỳ này.',
                    quotaExceeded: true,
                    tier: errJson.tier,
                    used: errJson.used,
                    limit: errJson.limit,
                    upgradeUrl: '/bang-gia',
                  },
                  { status: 429 }
                ),
              };
            }
          }
          markGeminiKeyCooldown(currentKey.keyId, 429);
          fallbackReason = 'gemini-http-429';
          if (isSharedPool && keyRetriesForModel < 2) {
            const rotated = await resolveSharedGeminiApiKey(effectiveHeaders);
            if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
              currentKey = rotated;
              triedKeyIds.add(rotated.keyId);
              keyRetriesForModel++;
              continue;
            }
          }
          break;
        }
        if (isTransientGeminiStatus(res.status)) {
          fallbackReason = `gemini-http-${res.status}`;
          if (modelIdx < models.length - 1 && remainingBudgetMs() > 2000) {
            await waitTransientGeminiBackoff(requestSignal);
          }
          break;
        }
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string; thought?: boolean }> };
            }>;
            usageMetadata?: Record<string, unknown>;
          };
          const usage = extractGeminiUsageMetadata(json);
          const rawText = extractGeminiCandidateText(json.candidates?.[0]?.content?.parts);
          const parsed = parseJsonFromModelText(rawText);
          const actions = sanitizeTeachingActions(
            parsed?.actions,
            validAnchors,
            fallbackAnchor,
            suppressAnswerReveal
          );
          if (actions.length > 0) {
            const elapsedMs = Math.max(1, Date.now() - startedAt);
            const fallbackPromptToks = estimateTokensRough(systemPrompt + userPrompt);
            const fallbackCompToks = estimateTokensRough(rawText);
            void recordAiTokenUsage({
              userId: authUser.id,
              username: authUser.username,
              endpoint: 'exam-tutor',
              model,
              promptTokens: usage?.promptTokens ?? fallbackPromptToks,
              completionTokens: usage?.completionTokens ?? fallbackCompToks,
              totalTokens: usage?.totalTokens ?? fallbackPromptToks + fallbackCompToks,
              latencyMs: elapsedMs,
            });
            const speakJoin = actions
              .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
              .map((a) => a.text)
              .join(' ');
            return {
              fallbackReason: '',
              response: NextResponse.json({
                actions,
                summaryText: parsed?.summaryText || speakJoin,
                replyChips: sanitizeReplyChips(parsed?.replyChips),
                provider: `gemini:${model}`,
                latencyMs: elapsedMs,
              }),
            };
          }
          fallbackReason = 'gemini-invalid-json';
          break;
        } else {
          fallbackReason = `gemini-http-${res.status}`;
          break;
        }
      } catch {
        fallbackReason = 'gemini-timeout-or-network';
        break;
      }
    }
  }

  return { fallbackReason };
}

let agyCircuitOpenUntilMs = 0;

export function resetAgyCircuit(): void {
  agyCircuitOpenUntilMs = 0;
}

/**
 * Resolves the authenticated local Antigravity bridge endpoint strictly from explicit
 * runtime configuration (`WORDNEST_AI_BRIDGE_URL` + `WORDNEST_AI_BRIDGE_TOKEN` or the
 * private Electron runtime state file in `WORDNEST_DATA_DIR`).
 * Fail-closed (T8-07): NEVER falls back to hardcoded port 41938 and NEVER sends a token
 * to an unconfigured URL.
 */
export function resolveConfiguredAntigravityBridge(): { url: string; token: string } | null {
  const dataDir = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (dataDir) {
    try {
      const stateFile = path.join(dataDir, 'ai-bridge-runtime.json');
      if (fs.existsSync(stateFile)) {
        const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as {
          url?: unknown;
          token?: unknown;
        };
        const fileUrl = normalizeSafeLoopbackUrl(
          typeof parsed?.url === 'string' ? parsed.url : ''
        );
        const fileToken = typeof parsed?.token === 'string' ? parsed.token.trim() : '';
        if (fileUrl && fileToken) {
          return { url: fileUrl, token: fileToken };
        }
      }
    } catch {
      // Ignore unreadable runtime bridge file and fall back to env vars
    }
  }

  const rawUrl = (process.env.WORDNEST_AI_BRIDGE_URL || '').trim();
  const envUrl = normalizeSafeLoopbackUrl(rawUrl);
  const envToken = (
    process.env.WORDNEST_AI_BRIDGE_TOKEN ||
    process.env.WORDNEST_BRIDGE_TOKEN ||
    ''
  ).trim();

  if (!envUrl || !envToken) {
    return null;
  }
  return { url: envUrl, token: envToken };
}

export async function tryAntigravityLocalBridge(params: {
  agyBaseUrl: string;
  bridgeToken: string;
  backendMode: string;
  hasMultimodalMedia: boolean;
  systemPrompt: string;
  userPrompt: string;
  speedProfile: string;
  perStepTimeoutMs: number;
  remainingBudgetMs: () => number;
  validAnchors: Set<string>;
  fallbackAnchor: string;
  suppressAnswerReveal: boolean;
  startedAt: number;
  requestSignal: AbortSignal;
}): Promise<{
  payload?: {
    actions: TeachingAction[];
    summaryText: string;
    replyChips: string[];
    provider: string;
    latencyMs: number;
  };
  fallbackReason?: string;
}> {
  const safeBaseUrl = normalizeSafeLoopbackUrl(params.agyBaseUrl || '');
  const safeToken = (params.bridgeToken || '').trim();
  const localBridgeConfigured = Boolean(safeBaseUrl && safeToken);

  if (!localBridgeConfigured) {
    return params.backendMode === 'antigravity_local'
      ? { fallbackReason: 'antigravity-not-configured' }
      : {};
  }

  const canTryAgy =
    params.backendMode === 'antigravity_local' ||
    (params.backendMode === 'auto' &&
      !params.hasMultimodalMedia &&
      Date.now() >= agyCircuitOpenUntilMs);
  if (!canTryAgy || params.remainingBudgetMs() < 1500) {
    return {};
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-WordNest-Token': safeToken,
    };
    const agyTimeoutMs =
      params.backendMode === 'antigravity_local'
        ? Math.min(params.perStepTimeoutMs, params.remainingBudgetMs())
        : Math.min(2_500, params.remainingBudgetMs());
    const res = await fetch(`${safeBaseUrl}/ask`, {
      method: 'POST',
      headers,
      redirect: 'error',
      body: JSON.stringify({
        systemPrompt: params.systemPrompt,
        userPrompt: params.userPrompt,
        speedProfile: params.speedProfile,
      }),
      signal: AbortSignal.any([params.requestSignal, AbortSignal.timeout(agyTimeoutMs)]),
    });
    if (res.ok) {
      agyCircuitOpenUntilMs = 0;
      const data = (await res.json()) as {
        text?: string;
        actions?: unknown;
        summaryText?: string;
        replyChips?: unknown;
      };
      const parsed = data.actions ? data : parseJsonFromModelText(data.text || '');
      const actions = sanitizeTeachingActions(
        parsed?.actions,
        params.validAnchors,
        params.fallbackAnchor,
        params.suppressAnswerReveal
      );
      if (actions.length > 0) {
        const speakJoin = actions
          .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
          .map((a) => a.text)
          .join(' ');
        return {
          payload: {
            actions,
            summaryText: parsed?.summaryText || speakJoin,
            replyChips: sanitizeReplyChips(parsed?.replyChips),
            provider: 'antigravity-local',
            latencyMs: Math.max(1, Date.now() - params.startedAt),
          },
        };
      }
      return { fallbackReason: 'antigravity-invalid-json' };
    }
    agyCircuitOpenUntilMs = Date.now() + 300_000;
    return { fallbackReason: `antigravity-http-${res.status}` };
  } catch {
    agyCircuitOpenUntilMs = Date.now() + 300_000;
    return { fallbackReason: 'antigravity-unreachable' };
  }
}
