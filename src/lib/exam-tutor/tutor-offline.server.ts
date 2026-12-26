import {
  buildOfflineTeachingActions,
  extractQueriedEnglishTerm,
} from '@/lib/exam-catalog';
import type {
  AvatarEmotion,
  ExamPaper,
  ExamQuestion,
  PedagogyStyle,
  TeacherPersonaId,
  TeachingAction,
} from '@/types/exam';

const ALLOWED_EMOTIONS = new Set<AvatarEmotion>([
  'idle',
  'listening',
  'thinking',
  'explaining',
  'encouraging',
  'celebrating',
]);

export async function quickTranslateEnToViFree(
  text: string,
  signal?: AbortSignal
): Promise<string | undefined> {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 350);
  if (!clean) return undefined;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(1800)])
        : AbortSignal.timeout(1800),
    });
    if (!res.ok) return undefined;
    const data = await res.json();
    const joined = Array.isArray(data?.[0])
      ? data[0].map((p: [string]) => (typeof p?.[0] === 'string' ? p[0] : '')).join('').trim()
      : '';
    return joined || undefined;
  } catch {
    return undefined;
  }
}

export async function buildSmartOfflineReply(params: {
  exam: ExamPaper;
  question: ExamQuestion;
  pedagogy: PedagogyStyle;
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  userAnswer?: string;
  studentMessage?: string;
  personaId: TeacherPersonaId;
  chatHistory: Array<{ role: string; text: string }>;
  signal?: AbortSignal;
}) {
  const msgLower = (params.studentMessage || '').toLowerCase();
  let translatedTerm: { term: string; vi: string } | undefined;
  let translatedPromptVi: string | undefined;
  let translatedEvidenceVi: string | undefined;

  if (params.trigger === 'student_ask' && params.studentMessage) {
    if (/nghĩa là gì|là gì|meaning|giải thích từ|giải thích lại từ/i.test(msgLower)) {
      const term = extractQueriedEnglishTerm(params.studentMessage);
      if (term) {
        const vi = await quickTranslateEnToViFree(term, params.signal);
        if (vi) translatedTerm = { term, vi };
      }
    } else if (/\bdịch\b|translate|tiếng việt/i.test(msgLower)) {
      const [pVi, eVi] = await Promise.all([
        quickTranslateEnToViFree(params.question.prompt, params.signal),
        params.question.evidenceQuote
          ? quickTranslateEnToViFree(params.question.evidenceQuote, params.signal)
          : Promise.resolve(undefined),
      ]);
      translatedPromptVi = pVi;
      translatedEvidenceVi = eVi;
    }
  }

  const asksOverview =
    /giới thiệu|cấu trúc|các phần|phân bổ|thời gian|chiến thuật|mẹo làm bài|cách làm đề|bao nhiêu câu|bao nhiêu phút|trước khi làm/i.test(
      params.studentMessage || ''
    );

  // Rich, professional structured coaching for real Library PDF / Listening exams when offline
  if (
    !asksOverview &&
    (params.exam.isCustomPdf || params.exam.isLibraryDriveExam) &&
    params.question.hasAnswerKey === false &&
    !translatedTerm
  ) {
    const qNum = params.question.number;
    const part = params.question.partLabel || (params.exam.track === 'toeic_lr' ? 'TOEIC' : 'IELTS');
    const audioMatch = (params.studentMessage || '').match(
      /\[Đang nghe Audio:\s*"([^"]+)"\s*tại mốc\s*(\d{2}:\d{2})\]/
    );
    const quotedMatch = (params.studentMessage || '').match(/"([^"]{4,140})"/);
    let quotedVi: string | undefined;
    if (quotedMatch && /[a-zA-Z]{3,}/.test(quotedMatch[1]) && !audioMatch) {
      quotedVi = await quickTranslateEnToViFree(quotedMatch[1], params.signal);
    }

    const partStrategy = /Part 1/i.test(part)
      ? [
          '• **Nghe động từ chính (`V-ing` / `be + V3`):** Tập trung vào hành động đang diễn ra hoặc trạng thái sắp xếp đồ vật.',
          '• **Loại bẫy tranh không có người:** Nếu tranh chỉ có đồ vật/cảnh vật, loại ngay các câu có `is/are being + V3`.',
        ]
      : /Part 2/i.test(part)
        ? [
            '• **Bắt từ để hỏi đầu câu (`Who / Where / When / Why / How`):** Loại ngay đáp án mở đầu bằng `Yes / No`.',
            '• **Cảnh giác bẫy đồng âm (ETS 2024–2026):** Đáp án lặp y hệt từ khóa câu hỏi thường là bẫy; ưu tiên câu trả lời gián tiếp hợp ngữ cảnh.',
          ]
        : /Part 3|Part 4/i.test(part)
          ? [
              '• **Đọc trước 3 câu hỏi & gạch từ khóa trước khi băng chạy:** Xác định câu hỏi về *ai*, *lý do (Why)* hay *hành động tiếp theo (What will X do next?)*.',
              '• **Quy tắc Paraphrase:** Đáp án đúng hiếm khi dùng y hệt từ trong băng — hãy nghe ý chính rồi đổi sang cụm đồng nghĩa.',
            ]
          : /Part 5|Part 6/i.test(part)
            ? [
                '• **Xác định nhanh dạng câu hỏi:** Nhìn 4 đáp án A/B/C/D trước — cùng gốc từ là câu **Từ loại** (giải trong 5 giây bằng cấu trúc trước/sau chỗ trống); khác gốc từ là câu **Từ vựng / Liên từ**.',
                '• **Công thức vàng hay ra ETS:** `mạo từ (a/an/the) + [Adj] + Noun`, `be + [Adv] + V3/ed`, `Although + S + V` ≠ `Despite + Noun/V-ing`.',
              ]
            : [
                '• **Định vị từ khóa (Scanning):** Quét tên riêng, ngày tháng, con số hoặc tiêu đề đoạn để khoanh vùng đúng 2–3 câu chứa đáp án.',
                '• **Đối chiếu Paraphrase & Từ cực đoan:** Cẩn thận các từ tuyệt đối (`all`, `only`, `never`, `fully`) vì rất hay tạo bẫy sai chi tiết.',
              ];

    const sections = [
      `📍 **Phân tích Câu ${qNum} — ${part}** (${params.exam.title})`,
      audioMatch
        ? `🎧 **Mốc băng nghe bạn đang dừng:** \`${audioMatch[1]}\` tại giây \`${audioMatch[2]}\` — bạn có thể bấm nút **Transcript PDF** trên thanh Audio để đối chiếu nguyên văn lời thoại ngay tại câu ${qNum}.`
        : '',
      quotedMatch && quotedVi
        ? `📖 **Dịch sát cụm bạn vừa chọn trên đề:**\n• Nguyên văn: \`${quotedMatch[1]}\`\n• Nghĩa tiếng Việt: **${quotedVi}**`
        : '',
      `🔍 **Chiến thuật xử lý chuẩn ${part}:**\n${partStrategy.join('\n')}`,
      `💡 **Mẹo:** Bạn hãy thử bấm gửi lại câu hỏi sau 2–3 giây để Cô My nghe trực tiếp băng âm thanh và phân tích chi tiết từng phương án A/B/C/D cho bạn nhé!`,
    ].filter(Boolean);

    const richText = sections.join('\n\n');
    return {
      actions: [{ type: 'speak' as const, text: richText }],
      summaryText: richText,
      replyChips: [
        'Mở rộng mẹo tránh bẫy Part này',
        'Cách nhận diện Paraphrase nhanh',
        'Hướng dẫn phân bổ thời gian làm bài',
      ],
    };
  }

  return buildOfflineTeachingActions({
    question: params.question,
    pedagogy: params.pedagogy,
    trigger: params.trigger,
    userAnswer: params.userAnswer,
    studentMessage: params.studentMessage,
    personaId: params.personaId,
    chatHistory: params.chatHistory,
    vocabHighlights: params.exam.vocabHighlights,
    translatedTerm,
    translatedPromptVi,
    translatedEvidenceVi,
    examMeta: {
      title: params.exam.title,
      track: params.exam.track,
      skill: params.exam.skill,
      durationMin: params.exam.durationMin,
      totalQuestions: params.exam.questions.length,
    },
  });
}

export function buildValidAnchorSet(exam: ExamPaper, question: ExamQuestion): Set<string> {
  const valid = new Set<string>([`q_${question.id}`]);
  if (question.options) {
    for (const opt of question.options) {
      valid.add(`q_${question.id}_opt_${opt.id}`);
    }
  }
  for (const passage of exam.passages) {
    for (const para of passage.paragraphs) {
      for (const s of para.sentences) {
        valid.add(s.anchorId);
      }
    }
  }
  return valid;
}

export function sanitizeTeachingActions(
  rawActions: unknown,
  validAnchors: Set<string>,
  fallbackAnchor: string,
  suppressAnswerReveal = false
): TeachingAction[] {
  if (!Array.isArray(rawActions)) return [];
  const safe: TeachingAction[] = [];

  for (const item of rawActions.slice(0, 14)) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const type = typeof a.type === 'string' ? a.type : '';
    const rawAnchor = typeof a.anchorId === 'string' ? a.anchorId.trim() : '';
    const anchorId = validAnchors.has(rawAnchor) ? rawAnchor : fallbackAnchor;

    if (type === 'move_avatar') {
      const emo =
        typeof a.emotion === 'string' && ALLOWED_EMOTIONS.has(a.emotion as AvatarEmotion)
          ? (a.emotion as AvatarEmotion)
          : 'explaining';
      safe.push({ type: 'move_avatar', anchorId, emotion: emo });
    } else if (type === 'scroll_to') {
      safe.push({ type: 'scroll_to', anchorId });
    } else if (type === 'highlight') {
      const quote = typeof a.quote === 'string' ? a.quote.trim().slice(0, 160) : '';
      const color =
        a.color === 'green' || a.color === 'blue' || a.color === 'red' ? a.color : 'gold';
      const label = typeof a.label === 'string' ? a.label.trim().slice(0, 48) : undefined;
      if (quote) safe.push({ type: 'highlight', anchorId, quote, color, label });
    } else if (type === 'underline') {
      const quote = typeof a.quote === 'string' ? a.quote.trim().slice(0, 140) : '';
      const style = a.style === 'solid' ? 'solid' : 'wavy';
      const color = a.color === 'blue' || a.color === 'accent' ? a.color : 'red';
      if (quote) safe.push({ type: 'underline', anchorId, quote, style, color });
    } else if (type === 'circle') {
      if (suppressAnswerReveal) continue;
      const color = a.color === 'accent' ? 'accent' : 'green';
      safe.push({ type: 'circle', anchorId, color });
    } else if (type === 'strikethrough') {
      safe.push({ type: 'strikethrough', anchorId });
    } else if (type === 'theory_card') {
      const title = typeof a.title === 'string' ? a.title.trim().slice(0, 80) : '';
      const formula = typeof a.formula === 'string' ? a.formula.trim().slice(0, 260) : '';
      const example = typeof a.example === 'string' ? a.example.trim().slice(0, 180) : undefined;
      if (title && formula) {
        safe.push({ type: 'theory_card', anchorId, title, formula, example });
      }
    } else if (type === 'speak') {
      const text = typeof a.text === 'string' ? a.text.trim().slice(0, 8000) : '';
      if (text) safe.push({ type: 'speak', text });
    }
  }
  return safe;
}

export function parseJsonFromModelText(
  raw: string
): { actions?: unknown; summaryText?: string; replyChips?: unknown } | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as {
      actions?: unknown;
      summaryText?: string;
      replyChips?: unknown;
    };
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as {
          actions?: unknown;
          summaryText?: string;
          replyChips?: unknown;
        };
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function sanitizeReplyChips(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === 'string')
    .map((s) => s.trim().slice(0, 64))
    .filter((s) => s.length >= 2)
    .slice(0, 3);
}

/**
 * Strictly restricts local bridge URLs to loopback hosts (127.0.0.1 / localhost / ::1)
 * so exam-tutor can NEVER be abused as an SSRF proxy against internal networks or cloud metadata.
 */
export function normalizeSafeLoopbackUrl(raw?: string): string | null {
  const input = String(raw || '').trim();
  if (!input) return null;
  try {
    const u = new URL(input);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]' && host !== '::1') {
      return null;
    }
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export async function pingEndpoint(
  url: string,
  timeoutMs = 1800,
  headers?: Record<string, string>
): Promise<{ ok: boolean; latencyMs: number | null; body?: Record<string, unknown> | null }> {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, latencyMs: null };
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: true, latencyMs: Math.max(1, Date.now() - started), body };
  } catch {
    return { ok: false, latencyMs: null };
  }
}

export function buildNdjsonSingleShotResponse(payload: {
  actions: TeachingAction[];
  summaryText: string;
  replyChips: string[];
  provider: string;
  latencyMs: number;
  fallbackReason?: string;
}): Response {
  const enc = new TextEncoder();
  const speakText =
    payload.actions
      .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
      .map((a) => a.text)
      .join(' ')
      .trim() || payload.summaryText;
  const lines =
    [
      ...(speakText
        ? [
            JSON.stringify({ type: 'delta', text: speakText.replace(/<\/?en>/gi, '') }),
            JSON.stringify({ type: 'clause', text: speakText }),
          ]
        : []),
      JSON.stringify({ type: 'done', ...payload }),
    ].join('\n') + '\n';
  return new Response(enc.encode(lines), {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}
