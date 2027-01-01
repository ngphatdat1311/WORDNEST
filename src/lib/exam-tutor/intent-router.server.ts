/**
 * 3-Tier Zero-Latency Heuristic Intent Router for Cô My v2.
 *
 * - tier0_instant (0ms, 0 AI tokens, 0 quota):
 *   proactive nudges, explicit offline mode, exact 1-word lookup hit in static vocabItems,
 *   or basic 1-click "Giải thích câu này" when wantsVoice=false, static explanation exists,
 *   student hasn't read it yet, no wrong userAnswer to diagnose, and !suppressAnswerReveal.
 * - tier1_flash_lite (~85% turns, enableThinking=false, maxOutputTokens=520..950):
 *   Part 1–5 (including Part 1 images when grounded), Part 6, single-passage Part 7,
 *   "why is my answer wrong", translation/vocab, and follow-up turns (except deep contrast).
 * - tier2_deep_reasoning (~10–15% turns, enableThinking=true, maxOutputTokens=1500..1800):
 *   speedProfile==='deep', hasAudioClip, !hasOfficialAnswer, Part 7 Double/Triple (Q176–200),
 *   deep grammar contrast, or IELTS Academic deep analysis.
 */
import {
  GEMINI_DEEP_MODELS,
  GEMINI_FAST_MODELS,
  GEMINI_MULTIMODAL_MODELS,
} from '../ai-models.ts';
import type { ExamQuestion, TeachingAction, TutorBackendMode, TutorSpeedProfile } from '../../types/exam.ts';
import {
  findStaticVocabItem,
  type StaticExplanationVocabItem,
  type TrustedGroundingPacket,
} from './grounding-loader.server.ts';

export type TutorRouteTier = 'tier0_instant' | 'tier1_flash_lite' | 'tier2_deep_reasoning';

export type TutorIntentKind =
  | 'offline_or_proactive'
  | 'instant_static_vocab'
  | 'instant_static_explain'
  | 'diagnose_wrong_answer'
  | 'followup_chat'
  | 'quick_explain'
  | 'deep_contrast'
  | 'deep_reasoning';

export interface TutorRouteDecision {
  tier: TutorRouteTier;
  intent: TutorIntentKind;
  reason: string;
  models: readonly string[];
  enableThinking: boolean;
  maxOutputTokens: number;
  includePersonalDb: boolean;
  matchedVocabItem?: StaticExplanationVocabItem;
}

export interface ClassifyTutorTurnInput {
  backendMode: TutorBackendMode;
  speedProfile: TutorSpeedProfile;
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  studentMessage?: string;
  userAnswer?: string;
  partLabel?: string;
  questionNumber: number;
  track?: string;
  isCustomPdf: boolean;
  hasAudioClip: boolean;
  wantsVoice: boolean;
  hasReadStaticExplanation: boolean;
  isFollowUpTurn: boolean;
  suppressAnswerReveal: boolean;
  grounding: TrustedGroundingPacket | null;
}

const PERSONAL_DB_QUERY_RE =
  /kho từ|từ đã lưu|từ vựng của|thư mục|folder|tiến độ|streak|chuỗi ngày|mục tiêu ngày|lịch sử thi|lỗi hay sai|điểm yếu của|hồ sơ của|tôi đã học|mình đã học|em đã học/i;

const BASIC_ONE_CLICK_EXPLAIN_RE =
  /^(?:giải thích(?:\s+nhanh|\s+chi tiết)?(?:\s+câu(?:\s+này|\s+\d+)?)?|giải câu(?:\s+này|\s+\d+)?|xem đáp án(?:\s+câu(?:\s+này|\s+\d+)?)?|chốt đáp án(?:\s+câu(?:\s+này|\s+\d+)?)?|đáp án câu(?:\s+này|\s+\d+)?)[.?!\s]*$/i;

const SINGLE_VOCAB_QUERY_RE =
  /^(?:(?:từ|cụm|chữ)\s+)?["'`]?([a-zA-Z][a-zA-Z'-]{1,28})["'`]?\s+(?:nghĩa là gì|là gì|có nghĩa là gì|dịch là gì|nghĩa gì|meaning)\??$/i;

const SINGLE_VOCAB_PREFIX_RE =
  /^(?:nghĩa của(?:\s+từ)?|meaning of|dịch từ|giải thích từ)\s+["'`]?([a-zA-Z][a-zA-Z'-]{1,28})["'`]?\??$/i;

const DEEP_CONTRAST_RE =
  /so sánh(?:\s+sâu|\s+kỹ|\s+chi tiết)?|phân biệt\s+.+\s+(?:và|với|vs\.?)\s+|khác nhau\s+(?:ở điểm nào|như thế nào|ra sao)|tại sao\s+(?:không|ko)\s+(?:dùng|chọn)\s+.+\s+(?:mà|thay vì)|bẫy\s+paraphrase|suy luận\s+chéo|phân tích\s+sâu|deep\s+analysis|compare\s+.+\s+(?:and|vs|with)/i;

const IELTS_DEEP_RE =
  /phân tích|suy luận|paraphrase|true\s*\/?\s*false\s*\/?\s*not\s*given|matching\s+headings|band\s+[789]|coherence|cohesion/i;

export function shouldIncludePersonalDb(studentMessage?: string): boolean {
  const msg = (studentMessage || '').trim();
  if (!msg) return false;
  return PERSONAL_DB_QUERY_RE.test(msg);
}

export function extractSingleVocabQueryTerm(studentMessage?: string): string | null {
  const msg = (studentMessage || '').trim();
  if (!msg || msg.length > 64) return null;
  const m1 = msg.match(SINGLE_VOCAB_QUERY_RE);
  if (m1?.[1]) return m1[1].trim();
  const m2 = msg.match(SINGLE_VOCAB_PREFIX_RE);
  if (m2?.[1]) return m2[1].trim();
  return null;
}

export function classifyTutorTurnIntent(input: ClassifyTutorTurnInput): TutorRouteDecision {
  const msg = (input.studentMessage || '').trim();
  const includePersonalDb = shouldIncludePersonalDb(msg);
  const hasOfficialAnswer = Boolean(input.grounding?.hasOfficialAnswer);
  const hasStaticExplanation = Boolean(input.grounding?.staticExplanation?.explanationVi);
  const hasWrongUserAnswer = Boolean(
    input.userAnswer &&
      input.grounding?.officialAnswer &&
      input.userAnswer.trim().toUpperCase() !== input.grounding.officialAnswer.trim().toUpperCase()
  );

  // ═══ TIER 0: INSTANT (0ms, 0 AI tokens, 0 quota) ═══
  if (
    input.backendMode === 'offline' ||
    (!input.isCustomPdf &&
      input.speedProfile === 'fast' &&
      (input.trigger === 'proactive_enter' || input.trigger === 'proactive_stuck'))
  ) {
    return {
      tier: 'tier0_instant',
      intent: 'offline_or_proactive',
      reason: input.backendMode === 'offline' ? 'explicit-offline-mode' : 'proactive-nudge',
      models: GEMINI_FAST_MODELS,
      enableThinking: false,
      maxOutputTokens: 0,
      includePersonalDb: false,
    };
  }

  // Tier 0 exact 1-word lookup hit in staticExplanation.vocabItems (0ms, 0 quota)
  if (!input.wantsVoice && input.grounding?.staticExplanation?.vocabItems?.length) {
    const queriedWord = extractSingleVocabQueryTerm(msg);
    if (queriedWord) {
      const matched = findStaticVocabItem(input.grounding, queriedWord);
      if (matched) {
        return {
          tier: 'tier0_instant',
          intent: 'instant_static_vocab',
          reason: 'static-vocab-exact-hit',
          models: GEMINI_FAST_MODELS,
          enableThinking: false,
          maxOutputTokens: 0,
          includePersonalDb: false,
          matchedVocabItem: matched,
        };
      }
    }
  }

  // Tier 0 basic 1-click explain when voice is OFF, static explanation exists,
  // student hasn't read it yet, no userAnswer to diagnose, not follow-up, and !suppressAnswerReveal
  if (
    !input.wantsVoice &&
    hasStaticExplanation &&
    !input.hasReadStaticExplanation &&
    !input.userAnswer &&
    !input.suppressAnswerReveal &&
    !input.isFollowUpTurn &&
    input.speedProfile !== 'deep' &&
    (!msg || BASIC_ONE_CLICK_EXPLAIN_RE.test(msg))
  ) {
    return {
      tier: 'tier0_instant',
      intent: 'instant_static_explain',
      reason: 'static-explanation-first-read-no-voice',
      models: GEMINI_FAST_MODELS,
      enableThinking: false,
      maxOutputTokens: 0,
      includePersonalDb: false,
    };
  }

  // ═══ TIER 2: DEEP REASONING (~10–15% turns, enableThinking=true, 1500–1800 tokens) ═══
  const isDeepContrast = Boolean(msg && DEEP_CONTRAST_RE.test(msg));
  const isPart7DoubleOrTriple =
    (input.questionNumber >= 176 && input.questionNumber <= 200) ||
    /part\s*7.*(?:double|triple|đôi|ba)/i.test(input.partLabel || '');
  const isIeltsDeep =
    input.track === 'ielts_academic' && (msg.length >= 28 || IELTS_DEEP_RE.test(msg));

  if (input.hasAudioClip) {
    return {
      tier: 'tier2_deep_reasoning',
      intent: 'deep_reasoning',
      reason: 'audio-clip-multimodal',
      models: GEMINI_MULTIMODAL_MODELS,
      enableThinking: true,
      maxOutputTokens: 1800,
      includePersonalDb,
    };
  }

  if (input.speedProfile === 'deep') {
    return {
      tier: 'tier2_deep_reasoning',
      intent: isDeepContrast ? 'deep_contrast' : 'deep_reasoning',
      reason: 'user-selected-deep-profile',
      models: GEMINI_DEEP_MODELS,
      enableThinking: true,
      maxOutputTokens: 1800,
      includePersonalDb,
    };
  }

  if (isDeepContrast) {
    return {
      tier: 'tier2_deep_reasoning',
      intent: 'deep_contrast',
      reason: 'deep-grammar-or-paraphrase-contrast',
      models: GEMINI_DEEP_MODELS,
      enableThinking: true,
      maxOutputTokens: 1550,
      includePersonalDb,
    };
  }

  // Follow-up turns stay on Tier 1 Flash Lite (unless deep contrast / deep profile / audio handled above)
  if (input.isFollowUpTurn) {
    return {
      tier: 'tier1_flash_lite',
      intent: 'followup_chat',
      reason: 'followup-fast-lite',
      models: GEMINI_FAST_MODELS,
      enableThinking: false,
      maxOutputTokens: input.wantsVoice ? 650 : 520,
      includePersonalDb,
    };
  }

  if (!hasOfficialAnswer) {
    return {
      tier: 'tier2_deep_reasoning',
      intent: 'deep_reasoning',
      reason: 'no-official-answer-key',
      models: GEMINI_DEEP_MODELS,
      enableThinking: true,
      maxOutputTokens: 1650,
      includePersonalDb,
    };
  }

  if (isPart7DoubleOrTriple) {
    return {
      tier: 'tier2_deep_reasoning',
      intent: 'deep_reasoning',
      reason: 'part7-double-triple-cross-passage',
      models: GEMINI_DEEP_MODELS,
      enableThinking: true,
      maxOutputTokens: 1650,
      includePersonalDb,
    };
  }

  if (isIeltsDeep) {
    return {
      tier: 'tier2_deep_reasoning',
      intent: 'deep_reasoning',
      reason: 'ielts-academic-deep-analysis',
      models: GEMINI_DEEP_MODELS,
      enableThinking: true,
      maxOutputTokens: 1650,
      includePersonalDb,
    };
  }

  // ═══ TIER 1: FLASH LITE DEFAULT (~85% turns, enableThinking=false, 520–950 tokens) ═══
  const intent: TutorIntentKind = hasWrongUserAnswer ? 'diagnose_wrong_answer' : 'quick_explain';
  const maxOutputTokens = input.wantsVoice ? 920 : 760;

  return {
    tier: 'tier1_flash_lite',
    intent,
    reason: hasWrongUserAnswer ? 'diagnose-wrong-answer-grounded' : 'grounded-fast-lite',
    models: GEMINI_FAST_MODELS,
    enableThinking: false,
    maxOutputTokens,
    includePersonalDb,
  };
}

/**
 * Builds an instant 0ms / 0-token payload for Tier 0 static vocab or static 4-layer explanation hits.
 */
export function buildTier0StaticPayload(params: {
  decision: TutorRouteDecision;
  question: ExamQuestion;
  grounding: TrustedGroundingPacket;
  startedAt: number;
  suppressAnswerReveal?: boolean;
}): {
  actions: TeachingAction[];
  summaryText: string;
  replyChips: string[];
  provider: string;
  latencyMs: number;
} | null {
  const { decision, question, grounding, startedAt, suppressAnswerReveal } = params;
  const stat = grounding.staticExplanation;
  const latencyMs = Math.max(1, Date.now() - startedAt);

  if (decision.intent === 'instant_static_vocab' && decision.matchedVocabItem) {
    const item = decision.matchedVocabItem;
    const phoneticPart = item.phonetic ? ` \`${item.phonetic}\`` : '';
    const typePart = item.type ? ` *(${item.type})*` : '';
    // QA-P1 guard: Never include evidenceQuote when suppressAnswerReveal is true
    // (for Part 1 / Part 2, evidenceQuote can verbatim-match the correct option).
    const quoteLine =
      !suppressAnswerReveal && stat?.evidenceQuote
        ? `\n\n- **Trong câu ${question.number}:** \`${stat.evidenceQuote}\``
        : '';
    const summaryText = `**${item.word}**${phoneticPart}${typePart}: **${item.meaning}**.${quoteLine}`;
    return {
      actions: [{ type: 'speak', text: summaryText }],
      summaryText,
      replyChips: [
        `Cho mình 1 ví dụ TOEIC khác với "${item.word}"`,
        `Giải thích sâu câu ${question.number} giúp mình`,
      ],
      provider: 'tier0-static-vocab',
      latencyMs,
    };
  }

  if (decision.intent === 'instant_static_explain' && stat) {
    const lines: string[] = [];
    const ansLabel = grounding.officialAnswer ? `(${grounding.officialAnswer})` : '';
    lines.push('### Đáp án & Dịch nghĩa');
    if (ansLabel) lines.push(`- **Đáp án: ${ansLabel}**`);
    if (stat.translationVi) lines.push(`- ${stat.translationVi}`);

    lines.push('');
    lines.push('### Phân tích nhanh');
    if (stat.explanationVi) lines.push(`- **Vì sao chọn ${ansLabel || 'đáp án này'}:** ${stat.explanationVi}`);
    if (stat.trapNoteVi) lines.push(`- **Mẹo tránh bẫy:** ${stat.trapNoteVi}`);
    if (stat.distractorAnalysisVi) lines.push(`- ${stat.distractorAnalysisVi}`);

    if (stat.theoryFormula || (stat.vocabItems && stat.vocabItems.length > 0)) {
      lines.push('');
      lines.push('### Từ vựng & Điểm cần nhớ');
      if (stat.theoryTitle || stat.theoryFormula) {
        lines.push(
          `- **${stat.theoryTitle || 'Cấu trúc'}:** ${stat.theoryFormula ? `\`${stat.theoryFormula}\`` : ''}`
        );
      }
      for (const v of (stat.vocabItems || []).slice(0, 3)) {
        lines.push(`- **${v.word}**${v.phonetic ? ` (${v.phonetic})` : ''}: ${v.meaning}`);
      }
    }

    const summaryText = lines.join('\n').trim();
    const actions: TeachingAction[] = [];
    if (stat.evidenceQuote) {
      actions.push({
        type: 'highlight',
        anchorId: question.evidenceAnchorId || `q_${question.id}`,
        quote: stat.evidenceQuote.slice(0, 120),
        color: 'gold',
        label: 'Dẫn chứng',
      });
    }
    actions.push({ type: 'speak', text: summaryText });

    return {
      actions,
      summaryText,
      replyChips: [
        'Phân tích sâu hơn tại sao các đáp án khác sai',
        'Cho mình 1 câu hỏi tương tự để test lại',
      ],
      provider: 'tier0-static-explain',
      latencyMs,
    };
  }

  return null;
}
