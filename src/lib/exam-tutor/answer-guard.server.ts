/**
 * Two-Layer Answer Guard for Cô My v2.
 *
 * Layer 1 (Hook / Live Clause Guard): blocks emitting a spoken <hook> clause if it
 * explicitly claims an answer letter (A–D) that contradicts the server-verified `officialAnswer`.
 * Layer 2 (Finalize Verification Guard): verifies final `<reply>` + `<voice>` against
 * `officialAnswer` and prepares a verified replacement payload if a mismatch occurs.
 *
 * Carefully avoids false positives on distractor explanations like
 * "tại sao không chọn (A)", "loại (B)", or "bạn đã chọn nhầm (C)".
 */
import type { TrustedGroundingPacket } from './grounding-loader.server.ts';

const NEGATION_OR_STUDENT_PREFIX_RE =
  /(?:không|ko|k\b|chưa|đừng|tránh|loại(?:\s+ngay)?|bỏ|sai|nhầm|bẫy|nếu|giả sử|bạn(?:\s+đã|\s+vừa)?|em(?:\s+đã|\s+vừa)?|học viên(?:\s+đã)?|tại sao(?:\s+không|\s+lại)?|vì sao(?:\s+không|\s+lại)?|thay vì|chứ không phải|không phải|không thể|chưa thể)\s*$/i;

const EXPLICIT_ANSWER_PATTERNS: readonly RegExp[] = [
  // "**Đáp án: (B)**", "Đáp án đúng là (C)", "Đáp án câu 101 là D", "Đáp án chuẩn: A"
  /(?:đáp\s*án(?:\s+(?:đúng|chuẩn|chính\s*xác))?(?:\s+(?:của\s+)?câu\s*#?\d+)?\s*(?:là|:)\s*(?:phương\s*án\s*)?(?:câu\s*)?)\(?([A-D])\)?(?![a-zA-Z])/gi,
  // "Vì sao chọn (D):"
  /(?:vì\s*sao\s*chọn\s*(?:đáp\s*án\s*|phương\s*án\s*)?)\(?([A-D])\)?(?![a-zA-Z])/gi,
  // "Correct answer is (C)", "Answer: B"
  /(?:(?:correct\s+)?answer\s*(?:is|:)\s*)\(?([A-D])\)?(?![a-zA-Z])/gi,
];

const ACTION_CLAIM_PATTERNS: readonly RegExp[] = [
  // "chốt ngay (B)", "chốt đáp án (C)", "khoanh ngay (A)", "ta chọn (D)", "phải chọn phương án (B)"
  /(?:chốt(?:\s+ngay|\s+luôn)?|khoanh(?:\s+ngay|\s+luôn)?|(?:ta|mình|cô|phải|cần|nên)\s+chọn(?:\s+ngay|\s+luôn)?)\s+(?:đáp\s*án\s+|phương\s*án\s+|câu\s+)?\(?([A-D])\)?(?![a-zA-Z])/gi,
  // "câu này là (B)", "câu 105 là (C)"
  /(?:câu(?:\s+này|\s+#?\d+)\s+(?:là|chọn)\s*(?:đáp\s*án\s+|phương\s*án\s+)?)\(?([A-D])\)?(?![a-zA-Z])/gi,
  // Generic "chọn phương án (B)" / "chọn đáp án (C)" (strictly checked against negation prefix)
  /(?:chọn\s+(?:đáp\s*án|phương\s*án)\s+)\(?([A-D])\)?(?![a-zA-Z])/gi,
];

function stripMarkdownNoise(raw: string): string {
  return String(raw || '')
    .replace(/<\/?en>/gi, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPrecededByNegationOrStudent(text: string, matchIndex: number): boolean {
  const prefix = text.slice(Math.max(0, matchIndex - 32), matchIndex);
  return NEGATION_OR_STUDENT_PREFIX_RE.test(prefix);
}

/**
 * Extracts the answer letter (A–D) that Cô My explicitly claims as the correct answer.
 * Returns `null` if no unambiguous answer claim is present (e.g. Socratic hint or distractor-only note).
 */
export function extractClaimedAnswerLetter(rawText: string): string | null {
  const text = stripMarkdownNoise(rawText);
  if (!text) return null;

  // Priority 1: Explicit answer declarations ("Đáp án: (B)", "Đáp án đúng là C", "Vì sao chọn (D)")
  for (const pattern of EXPLICIT_ANSWER_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (isPrecededByNegationOrStudent(text, match.index)) continue;
      const letter = match[1]?.toUpperCase();
      if (letter && /^[A-D]$/.test(letter)) {
        return letter;
      }
    }
  }

  // Priority 2: Action verbs ("chốt ngay (B)", "khoanh (C)", "ta chọn (D)") with negation guard
  for (const pattern of ACTION_CLAIM_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (isPrecededByNegationOrStudent(text, match.index)) continue;
      const letter = match[1]?.toUpperCase();
      if (letter && /^[A-D]$/.test(letter)) {
        return letter;
      }
    }
  }

  return null;
}

export interface AnswerGuardCheckResult {
  checked: boolean;
  mismatch: boolean;
  claimedAnswer: string | null;
  officialAnswer: string;
}

/**
 * Evaluates whether `text` contradicts `officialAnswer`.
 * Only activates when `officialAnswer` is a valid A–D letter and `!suppressAnswerReveal`.
 */
export function checkAnswerGuard(params: {
  text: string;
  officialAnswer?: string | null;
  suppressAnswerReveal: boolean;
}): AnswerGuardCheckResult {
  const official = String(params.officialAnswer || '')
    .trim()
    .toUpperCase();
  if (params.suppressAnswerReveal || !/^[A-D]$/.test(official)) {
    return {
      checked: false,
      mismatch: false,
      claimedAnswer: null,
      officialAnswer: official,
    };
  }

  const claimed = extractClaimedAnswerLetter(params.text);
  if (!claimed) {
    return {
      checked: true,
      mismatch: false,
      claimedAnswer: null,
      officialAnswer: official,
    };
  }

  return {
    checked: true,
    mismatch: claimed !== official,
    claimedAnswer: claimed,
    officialAnswer: official,
  };
}

/**
 * Builds a verified replacement reply & spoken script grounded 100% in `TrustedGroundingPacket`
 * when Layer 2 (`finalize()`) catches a model answer hallucination.
 */
export function buildVerifiedReplacementReply(params: {
  questionNumber: number;
  grounding: TrustedGroundingPacket;
  userAnswer?: string;
  wantsVoice: boolean;
}): {
  summaryText: string;
  voiceScript: string;
  officialAnswer: string;
} {
  const { questionNumber, grounding, userAnswer, wantsVoice } = params;
  const official = grounding.officialAnswer;
  const stat = grounding.staticExplanation;

  const lines: string[] = [];
  lines.push('### Đáp án chuẩn đã xác minh');
  lines.push(`- **Đáp án chính xác câu ${questionNumber}: (${official})**`);
  if (userAnswer && userAnswer.trim().toUpperCase() !== official) {
    lines.push(
      `- Bạn chọn **(${userAnswer.trim().toUpperCase()})**, nhưng đáp án chuẩn của đề là **(${official})**.`
    );
  }
  if (stat?.translationVi) {
    lines.push(`- ${stat.translationVi}`);
  }

  if (stat?.explanationVi || stat?.trapNoteVi || stat?.distractorAnalysisVi) {
    lines.push('');
    lines.push('### Phân tích chuẩn');
    if (stat.explanationVi) lines.push(`- **Vì sao chọn (${official}):** ${stat.explanationVi}`);
    if (stat.trapNoteVi) lines.push(`- **Mẹo tránh bẫy:** ${stat.trapNoteVi}`);
    if (stat.distractorAnalysisVi) lines.push(`- ${stat.distractorAnalysisVi}`);
  }

  if (stat?.theoryFormula) {
    lines.push('');
    lines.push('### Điểm cần nhớ');
    lines.push(`- **${stat.theoryTitle || 'Cấu trúc'}:** \`${stat.theoryFormula}\``);
  }

  const summaryText = lines.join('\n').trim();
  const voiceScript = wantsVoice
    ? [
        `Câu ${questionNumber} đáp án chuẩn là phương án ${official}.`,
        stat?.explanationVi ? stat.explanationVi.slice(0, 260) : '',
        stat?.trapNoteVi ? stat.trapNoteVi.slice(0, 180) : '',
      ]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';

  return {
    summaryText,
    voiceScript,
    officialAnswer: official,
  };
}
