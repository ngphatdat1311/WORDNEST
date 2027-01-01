/**
 * Learner Mistake Fingerprint (14-Day Window) — Pure TypeScript (Client & Server).
 *
 * Compresses a learner's last 14 days of exam mistakes into a compact ~80–100 token
 * fingerprint mapped to the 9-category TOEIC/IELTS trap matrix (E1–E9), plus 0ms
 * deterministic matching against the currently opened question.
 */

export type TrapErrorCode = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7' | 'E8' | 'E9';

export interface TrapCategoryDefinition {
  code: TrapErrorCode;
  labelVi: string;
  shortVi: string;
}

export const MISTAKE_FINGERPRINT_WINDOW_DAYS = 14 as const;
const WINDOW_MS = MISTAKE_FINGERPRINT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
const MAX_TOP_TRAPS = 3;
const MAX_PROMPT_CHARS = 440;

export const TRAP_ERROR_MATRIX: Record<TrapErrorCode, TrapCategoryDefinition> = {
  E1: { code: 'E1', labelVi: 'Từ loại (Word Form)', shortVi: 'Từ loại' },
  E2: { code: 'E2', labelVi: 'Thì, Bị động & Hòa hợp chủ-vị', shortVi: 'Thì & Bị động' },
  E3: { code: 'E3', labelVi: 'Giới từ, Liên từ & Mệnh đề quan hệ', shortVi: 'Giới & Liên từ' },
  E4: { code: 'E4', labelVi: 'Từ vựng & Collocation dễ nhầm', shortVi: 'Từ vựng/Collocation' },
  E5: { code: 'E5', labelVi: 'Bẫy đồng âm & Lặp từ (Part 1–2)', shortVi: 'Đồng âm Part 1–2' },
  E6: { code: 'E6', labelVi: 'Chuyển ý & Suy luận hội thoại (Part 3–4)', shortVi: 'Chuyển ý Part 3–4' },
  E7: { code: 'E7', labelVi: 'Mạch văn & Điền câu (Part 6)', shortVi: 'Mạch văn Part 6' },
  E8: { code: 'E8', labelVi: 'Paraphrase & Suy luận đọc hiểu (Part 7)', shortVi: 'Paraphrase Part 7' },
  E9: { code: 'E9', labelVi: 'Bẫy số liệu, thời gian & ngoại lệ', shortVi: 'Số liệu & Ngoại lệ' },
};

const VALID_TRAP_CODES = new Set<string>(Object.keys(TRAP_ERROR_MATRIX));

export interface LearnerTrapSummary {
  code: TrapErrorCode;
  labelVi: string;
  count: number;
}

export interface LearnerMistakeFingerprint {
  targetBand?: string;
  estScore?: number;
  windowDays: 14;
  totalMistakes14d: number;
  topTraps14d: LearnerTrapSummary[];
  matchedCurrentQuestionTrap?: LearnerTrapSummary;
}

export interface MistakeFingerprintRecordInput {
  createdAt?: string;
  resolvedAt?: string;
  skillTags?: string[];
  explanationVi?: string;
  prompt?: string;
  partLabel?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
}

export interface MistakeFingerprintHistoryInput {
  numericScore?: number;
  unkeyed?: boolean;
  scoreLabel?: string;
  completedAt?: string;
}

export interface MistakeFingerprintQuestionContext {
  partLabel?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  skillTags?: string[];
  explanationVi?: string;
  prompt?: string;
}

export interface BuildMistakeFingerprintInput {
  examMistakes?: ReadonlyArray<MistakeFingerprintRecordInput>;
  examHistory?: ReadonlyArray<MistakeFingerprintHistoryInput>;
  targetBand?: string;
  level?: string;
  currentQuestion?: MistakeFingerprintQuestionContext;
  nowMs?: number;
}

interface TrapRule {
  code: TrapErrorCode;
  strongRe: RegExp;
  weakRe?: RegExp;
}

const TRAP_RULES: ReadonlyArray<TrapRule> = [
  {
    code: 'E1',
    strongRe:
      /\bword[_\s-]?form\b|từ\s*loại|hậu\s*tố|tiền\s*tố|bổ\s*nghĩa\s*(?:cho\s*)?(?:danh|động|tính)\s*từ|sau\s*(?:mạo\s*từ|tính\s*từ\s*sở\s*hữu)|-(?:tion|ment|ness|ity|ive|ous|able|ly)\b/gi,
    weakRe: /danh\s*từ|tính\s*từ|trạng\s*từ/gi,
  },
  {
    code: 'E2',
    strongRe:
      /\btenses?\b|\bpassive\b|\bconditionals?\b|\bsva\b|subject[- ]verb|hòa\s*hợp\s*chủ|chủ\s*động|bị\s*động|câu\s*điều\s*kiện|chia\s*động\s*từ|thì\s*(?:hiện\s*tại|quá\s*khứ|tương\s*lai|hoàn\s*thành)|phân\s*từ\s*(?:quá\s*khứ|hiện\s*tại)|v-?(?:ing|ed|3)\b/gi,
  },
  {
    code: 'E3',
    strongRe:
      /\bprepositions?_?conj\b|\brelative[_\s-]?clauses?\b|giới\s*từ|liên\s*từ|mệnh\s*đề\s*quan\s*hệ|\b(?:although|though|despite|in\s+spite\s+of|because\s+of|whereas|while|during|whose|whom|provided\s+that|unless)\b/gi,
  },
  {
    code: 'E4',
    strongRe:
      /\bcollocations?\b|\bphrasal\s*verb\b|từ\s*vựng|sắc\s*thái|cụm\s*từ\s*cố\s*định|từ\s*dễ\s*nhầm|ngữ\s*nghĩa|chọn\s*nghĩa|nghĩa\s*trong\s*ngữ\s*cảnh|confusing\s*words?/gi,
    weakRe: /\bvocab\b|nghĩa\s*của\s*từ/gi,
  },
  {
    code: 'E5',
    strongRe:
      /đồng\s*âm|lặp\s*từ|phát\s*âm\s*giống|bẫy\s*âm|sound[- ]?alike|homophone|trả\s*lời\s*gián\s*tiếp|câu\s*hỏi\s*(?:đuôi|yes\s*\/?\s*no|wh-?)/gi,
    weakRe: /\bpart\s*[12]\b|photographs?|question[- ]response/gi,
  },
  {
    code: 'E6',
    strongRe:
      /chuyển\s*ý|đổi\s*kế\s*hoạch|phút\s*chót|ý\s*định\s*người\s*nói|suy\s*luận\s*hội\s*thoại|bảng\s*biểu|biểu\s*đồ|đồ\s*họa|\bgraphic\b|\bconversations?\b|\btalks?\b/gi,
    weakRe: /\bpart\s*[34]\b/gi,
  },
  {
    code: 'E7',
    strongRe:
      /điền\s*câu|mạch\s*văn|liên\s*kết\s*đoạn|câu\s*chuyển\s*tiếp|đại\s*từ\s*thay\s*thế|sentence\s*insertion|cohesion|text\s*completion/gi,
    weakRe: /\bpart\s*6\b/gi,
  },
  {
    code: 'E8',
    strongRe:
      /\bparaphrase\b|diễn\s*đạt\s*tương\s*đương|suy\s*luận\s*chéo|double\s*passage|triple\s*passage|đọc\s*hiểu|true\s*\/?\s*false\s*\/?\s*not\s*given|\btfng\b|not\s*given|reading\s*comprehension/gi,
    weakRe: /\bpart\s*7\b/gi,
  },
  {
    code: 'E9',
    strongRe:
      /số\s*liệu|ngày\s*giờ|ngoại\s*lệ|bẫy\s*(?:thời\s*gian|số|giá|chi\s*tiết|đọc\s*lướt)|\b(?:except|least|deadline|schedule|not\s+mentioned)\b|nhầm\s*(?:số|ngày|giờ|tên|địa\s*điểm)/gi,
  },
];

function countMatches(re: RegExp, text: string): number {
  if (!text) return 0;
  const matches = text.match(re);
  return matches ? Math.min(matches.length, 6) : 0;
}

/**
 * Deterministically classifies a mistake or question context into E1–E9 in 0ms.
 */
export function classifyTrapErrorCode(
  ctx?: MistakeFingerprintQuestionContext | null
): TrapErrorCode | null {
  if (!ctx) return null;
  const primaryText = [
    ...(Array.isArray(ctx.skillTags) ? ctx.skillTags : []),
    ctx.trapNoteVi || '',
    ctx.theoryTitle || '',
    ctx.explanationVi || '',
  ]
    .join(' ')
    .trim();
  const secondaryText = [ctx.partLabel || '', ctx.prompt || ''].join(' ').trim();
  if (!primaryText && !secondaryText) return null;

  let bestCode: TrapErrorCode | null = null;
  let bestScore = 0;

  for (const rule of TRAP_RULES) {
    let score = 0;
    score += countMatches(rule.strongRe, primaryText) * 4;
    score += countMatches(rule.strongRe, secondaryText) * 2;
    if (rule.weakRe) {
      score += countMatches(rule.weakRe, primaryText) * 2;
      score += countMatches(rule.weakRe, secondaryText) * 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCode = rule.code;
    }
  }

  return bestCode;
}

function deriveEstimatedScore(
  examHistory?: ReadonlyArray<MistakeFingerprintHistoryInput>
): number | undefined {
  if (!Array.isArray(examHistory) || examHistory.length === 0) return undefined;
  const validScores: number[] = [];
  for (const item of examHistory.slice(0, 6)) {
    if (!item || item.unkeyed) continue;
    if (typeof item.numericScore === 'number' && Number.isFinite(item.numericScore) && item.numericScore > 0) {
      validScores.push(item.numericScore);
    }
  }
  if (validScores.length === 0) return undefined;
  const avg = validScores.reduce((sum, n) => sum + n, 0) / validScores.length;
  // Round TOEIC-scale scores to nearest 5, keep Band-scale (<= 9) to 0.5
  if (avg <= 9.5) return Math.round(avg * 2) / 2;
  return Math.max(10, Math.min(990, Math.round(avg / 5) * 5));
}

function deriveTargetBand(params: {
  explicitTarget?: string;
  level?: string;
  estScore?: number;
}): string | undefined {
  const cleanExplicit = (params.explicitTarget || '').trim().slice(0, 24);
  if (cleanExplicit) return cleanExplicit;
  if (typeof params.estScore === 'number' && Number.isFinite(params.estScore)) {
    if (params.estScore <= 9.5) {
      const nextBand = Math.min(9, Math.ceil((params.estScore + 0.5) * 2) / 2);
      return `Band ${nextBand.toFixed(1)}`;
    }
    if (params.estScore < 500) return '550+';
    if (params.estScore < 650) return '700+';
    if (params.estScore < 800) return '850+';
    return '900+';
  }
  if (params.level === 'beginner') return '550+';
  if (params.level === 'intermediate') return '700+';
  if (params.level === 'advanced') return '850+';
  return undefined;
}

/**
 * Matches a LearnerMistakeFingerprint against the current question in 0ms.
 * Safe to run on both client (public fields) and server (enriched with server grounding).
 */
export function matchFingerprintToQuestion(
  fp: LearnerMistakeFingerprint,
  questionCtx?: MistakeFingerprintQuestionContext | null
): LearnerMistakeFingerprint {
  if (!questionCtx || fp.topTraps14d.length === 0) return fp;
  const qCode = classifyTrapErrorCode(questionCtx);
  if (!qCode) return fp;
  const matched = fp.topTraps14d.find((t) => t.code === qCode);
  if (!matched) {
    if (!fp.matchedCurrentQuestionTrap) return fp;
    const rest: LearnerMistakeFingerprint = { ...fp };
    delete rest.matchedCurrentQuestionTrap;
    return rest;
  }
  return {
    ...fp,
    matchedCurrentQuestionTrap: { ...matched },
  };
}

/**
 * Builds a compact 14-day LearnerMistakeFingerprint from client store history/mistakes.
 * Returns undefined when there is no signal (0 mistakes in 14d, no estScore, no targetBand).
 */
export function buildLearnerMistakeFingerprint(
  input: BuildMistakeFingerprintInput
): LearnerMistakeFingerprint | undefined {
  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
  const cutoffMs = nowMs - WINDOW_MS;
  const maxFutureMs = nowMs + 5 * 60_000;

  const counts = new Map<TrapErrorCode, number>();
  let totalMistakes14d = 0;

  if (Array.isArray(input.examMistakes)) {
    for (const m of input.examMistakes) {
      if (!m || m.resolvedAt) continue;
      if (m.createdAt) {
        const ts = Date.parse(m.createdAt);
        if (!Number.isFinite(ts) || ts < cutoffMs || ts > maxFutureMs) continue;
      } else {
        continue;
      }
      totalMistakes14d += 1;
      const code = classifyTrapErrorCode({
        skillTags: m.skillTags,
        explanationVi: m.explanationVi,
        prompt: m.prompt,
        partLabel: m.partLabel,
        trapNoteVi: m.trapNoteVi,
        theoryTitle: m.theoryTitle,
      });
      if (code) {
        counts.set(code, (counts.get(code) || 0) + 1);
      }
    }
  }

  const topTraps14d: LearnerTrapSummary[] = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_TOP_TRAPS)
    .map(([code, count]) => ({
      code,
      labelVi: TRAP_ERROR_MATRIX[code].shortVi,
      count,
    }));

  const estScore = deriveEstimatedScore(input.examHistory);
  const targetBand = deriveTargetBand({
    explicitTarget: input.targetBand,
    level: input.level,
    estScore,
  });

  if (topTraps14d.length === 0 && estScore === undefined && !targetBand) {
    return undefined;
  }

  const base: LearnerMistakeFingerprint = {
    ...(targetBand ? { targetBand } : {}),
    ...(estScore !== undefined ? { estScore } : {}),
    windowDays: MISTAKE_FINGERPRINT_WINDOW_DAYS,
    totalMistakes14d,
    topTraps14d,
  };

  return matchFingerprintToQuestion(base, input.currentQuestion);
}

/**
 * Strictly sanitizes untrusted client-supplied mistakeFingerprint JSON on the server.
 * Always maps trap codes to canonical TRAP_ERROR_MATRIX labels (zero prompt injection surface).
 */
export function sanitizeLearnerMistakeFingerprint(
  raw: unknown
): LearnerMistakeFingerprint | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;

  const targetBand =
    typeof obj.targetBand === 'string'
      ? obj.targetBand
          .replace(/[\r\n\t]+/g, ' ')
          .trim()
          .slice(0, 24) || undefined
      : undefined;

  const estScore =
    typeof obj.estScore === 'number' && Number.isFinite(obj.estScore) && obj.estScore > 0
      ? obj.estScore <= 9.5
        ? Math.round(obj.estScore * 2) / 2
        : Math.max(10, Math.min(990, Math.round(obj.estScore)))
      : undefined;

  const totalMistakes14d =
    typeof obj.totalMistakes14d === 'number' && Number.isFinite(obj.totalMistakes14d)
      ? Math.max(0, Math.min(500, Math.round(obj.totalMistakes14d)))
      : 0;

  const seenCodes = new Set<TrapErrorCode>();
  const topTraps14d: LearnerTrapSummary[] = [];
  if (Array.isArray(obj.topTraps14d)) {
    for (const item of obj.topTraps14d.slice(0, MAX_TOP_TRAPS)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const rawCode = typeof rec.code === 'string' ? rec.code.trim().toUpperCase() : '';
      if (!VALID_TRAP_CODES.has(rawCode)) continue;
      const code = rawCode as TrapErrorCode;
      if (seenCodes.has(code)) continue;
      seenCodes.add(code);
      const count =
        typeof rec.count === 'number' && Number.isFinite(rec.count)
          ? Math.max(1, Math.min(500, Math.round(rec.count)))
          : 1;
      topTraps14d.push({
        code,
        labelVi: TRAP_ERROR_MATRIX[code].shortVi,
        count,
      });
    }
  }

  let matchedCurrentQuestionTrap: LearnerTrapSummary | undefined;
  if (obj.matchedCurrentQuestionTrap && typeof obj.matchedCurrentQuestionTrap === 'object') {
    const m = obj.matchedCurrentQuestionTrap as Record<string, unknown>;
    const rawCode = typeof m.code === 'string' ? m.code.trim().toUpperCase() : '';
    if (VALID_TRAP_CODES.has(rawCode) && seenCodes.has(rawCode as TrapErrorCode)) {
      const code = rawCode as TrapErrorCode;
      const matchedFromTop = topTraps14d.find((t) => t.code === code);
      matchedCurrentQuestionTrap = matchedFromTop
        ? { ...matchedFromTop }
        : {
            code,
            labelVi: TRAP_ERROR_MATRIX[code].shortVi,
            count: 1,
          };
    }
  }

  if (topTraps14d.length === 0 && estScore === undefined && !targetBand) {
    return undefined;
  }

  return {
    ...(targetBand ? { targetBand } : {}),
    ...(estScore !== undefined ? { estScore } : {}),
    windowDays: MISTAKE_FINGERPRINT_WINDOW_DAYS,
    totalMistakes14d: Math.max(totalMistakes14d, topTraps14d.reduce((s, t) => s + t.count, 0)),
    topTraps14d,
    ...(matchedCurrentQuestionTrap ? { matchedCurrentQuestionTrap } : {}),
  };
}

/**
 * Formats the fingerprint into exactly 2 compact lines (~80–100 tokens, always < 450 chars)
 * for injection inside UNTRUSTED_STUDENT_INPUT.
 */
export function formatMistakeFingerprintForPrompt(fp?: LearnerMistakeFingerprint | null): string {
  if (!fp) return '';
  if (fp.topTraps14d.length === 0 && fp.estScore === undefined && !fp.targetBand) return '';

  const metaParts: string[] = [];
  if (fp.targetBand) metaParts.push(`Mục tiêu ${fp.targetBand}`);
  if (fp.estScore !== undefined) metaParts.push(`Ước lượng ~${fp.estScore}`);
  if (fp.topTraps14d.length > 0) {
    const trapsStr = fp.topTraps14d
      .slice(0, MAX_TOP_TRAPS)
      .map((t) => `${t.code} ${TRAP_ERROR_MATRIX[t.code].shortVi} (${t.count})`)
      .join(', ');
    metaParts.push(`Top bẫy 14d: ${trapsStr}`);
  }

  const line1 = `Hồ sơ 14 ngày: ${metaParts.join(' | ')}`;
  const line2 = fp.matchedCurrentQuestionTrap
    ? `Khớp câu này: TRÙNG BẪY CŨ ${fp.matchedCurrentQuestionTrap.code} ${TRAP_ERROR_MATRIX[fp.matchedCurrentQuestionTrap.code].shortVi} (sai ${fp.matchedCurrentQuestionTrap.count} lần/14 ngày).`
    : `Khớp câu này: Chưa trùng top bẫy cũ (${fp.totalMistakes14d} lỗi/14 ngày).`;

  const combined = `${line1}\n${line2}`;
  return combined.length <= MAX_PROMPT_CHARS ? combined : combined.slice(0, MAX_PROMPT_CHARS);
}
