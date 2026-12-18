import { NextRequest, NextResponse } from 'next/server';
import {
  buildOfflineTeachingActions,
  getExamById,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  resolveGeminiApiKey,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';
import type {
  AvatarEmotion,
  ExamPaper,
  ExamQuestion,
  PedagogyStyle,
  TeacherPersonaId,
  TeachingAction,
  TutorBackendMode,
  TutorSpeedProfile,
} from '@/types/exam';

export const maxDuration = 25;

const examTutorStatusLimiter = new SlidingWindowRateLimiter(60, 60_000);
const examTutorAskLimiter = new SlidingWindowRateLimiter(45, 60_000);

const DEFAULT_ANTIGRAVITY_BRIDGE_URL = 'http://127.0.0.1:41938';
const ALLOWED_EMOTIONS = new Set<AvatarEmotion>([
  'idle',
  'listening',
  'thinking',
  'explaining',
  'encouraging',
  'celebrating',
]);

/**
 * Strictly restricts local bridge URLs to loopback hosts (127.0.0.1 / localhost / ::1)
 * so this route can NEVER be abused as an SSRF proxy against internal networks or cloud metadata.
 */
function normalizeSafeLoopbackUrl(raw?: string): string | null {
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

function buildValidAnchorSet(exam: ExamPaper, question: ExamQuestion): Set<string> {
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

function sanitizeTeachingActions(
  rawActions: unknown,
  validAnchors: Set<string>,
  fallbackAnchor: string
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
      const emo = typeof a.emotion === 'string' && ALLOWED_EMOTIONS.has(a.emotion as AvatarEmotion)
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
      const text = typeof a.text === 'string' ? a.text.trim().slice(0, 700) : '';
      if (text) safe.push({ type: 'speak', text });
    }
  }
  return safe;
}

function buildTutorPrompts(params: {
  exam: ExamPaper;
  question: ExamQuestion;
  personaId: TeacherPersonaId;
  pedagogy: PedagogyStyle;
  speedProfile: TutorSpeedProfile;
  trigger: string;
  userAnswer?: string;
  studentMessage?: string;
  chatHistory?: Array<{ role: string; text: string }>;
}): { systemPrompt: string; userPrompt: string } {
  const {
    exam,
    question,
    personaId,
    pedagogy,
    speedProfile,
    trigger,
    userAnswer,
    studentMessage,
    chatHistory = [],
  } = params;
  const persona = TEACHER_PERSONAS[personaId] || TEACHER_PERSONAS.mai;
  const passage = exam.passages.find((p) => p.id === question.passageId);

  const passageContext = passage
    ? passage.paragraphs
        .map(
          (para) =>
            `${para.heading ? `[Đoạn ${para.heading}] ` : ''}` +
            para.sentences.map((s) => `(${s.anchorId}) ${s.text}`).join(' ')
        )
        .join('\n')
    : '(Câu hỏi ngữ pháp độc lập, không kèm đoạn văn)';

  const optionsText = question.options
    ? question.options
        .map((o) => `  - anchorId="q_${question.id}_opt_${o.id}" | ${o.label}: ${o.text}`)
        .join('\n')
    : '  (Câu điền từ tự do)';

  const isConcise = speedProfile === 'fast' || trigger.startsWith('proactive');
  const systemPrompt = `${persona.systemTonePrompt}

NHIỆM VỤ: Bạn đang ngồi kèm trực tiếp trên đề thi ${exam.badge} cùng học viên.
Bạn vừa NÓI GIẢNG BÀI song ngữ Việt–Anh tự nhiên, vừa THAO TÁC TRỰC TIẾP LÊN ĐỀ THI (di chuyển vị trí, tô sáng dẫn chứng, gạch chân từ khóa bẫy, gạch bỏ đáp án sai, khoanh đáp án đúng, mở thẻ công thức lý thuyết).

QUY TẮC BẮT BUỘC:
1. Chỉ trả về DUY NHẤT một JSON object hợp lệ (không bọc markdown):
   { "actions": [ ... ], "summaryText": "tóm tắt lời giảng ngắn gọn" }
2. Các action hợp lệ trong mảng "actions":
   - {"type":"scroll_to","anchorId":"..."}
   - {"type":"move_avatar","anchorId":"...","emotion":"explaining|encouraging|thinking|celebrating"}
   - {"type":"highlight","anchorId":"...","quote":"cụm từ gốc chính xác trong câu đó","color":"gold|green|blue|red","label":"nhãn ngắn"}
   - {"type":"underline","anchorId":"...","quote":"cụm từ bẫy","style":"wavy|solid","color":"red|accent|blue"}
   - {"type":"strikethrough","anchorId":"q_<id>_opt_<ID>"}
   - {"type":"circle","anchorId":"q_<id>_opt_<ID>","color":"green|accent"}
   - {"type":"theory_card","anchorId":"q_<id>","title":"tiêu đề lý thuyết","formula":"công thức ngắn","example":"ví dụ"}
   - {"type":"speak","text":"Lời giảng tự nhiên..."}
3. QUY TẮC GIỌNG ĐỌC SONG NGỮ: Bọc MỌI từ hoặc cụm từ tiếng Anh trong lời nói bằng thẻ <en>...</en> (ví dụ: "Chú ý từ nối <en>However</en> ở đầu câu 2 nhé!").
4. Chế độ sư phạm hiện tại: ${
    pedagogy === 'socratic'
      ? 'GỢI MỞ SOCRATIC — Khi học viên chưa nộp bài hoặc hỏi gợi ý, TUYỆT ĐỐI KHÔNG tiết lộ ngay đáp án đúng; hãy highlight vùng dẫn chứng và đặt 1 câu hỏi gợi mở thông minh. Chỉ giải thích trọn vẹn khi học viên hỏi thẳng "đáp án/giải thích/tại sao" hoặc ở chế độ Review.'
      : 'GIẢI THÍCH TRỰC TIẾP — Phân tích rõ ràng, gạch bẫy, loại trừ đáp án nhiễu và chốt đáp án kèm lý thuyết.'
  }
5. Độ dài lời nói: ${
    isConcise
      ? 'NGẮN GỌN (1–2 câu nói, <= 45 từ tiếng Việt) để không làm đứt mạch tập trung của sinh viên.'
      : 'CHI TIẾT RÕ RÀNG (2–4 câu nói súc tích, kèm 1 theory_card nếu có điểm ngữ pháp/chiến thuật quan trọng).'
  }`;

  const historySnippet = chatHistory
    .slice(-4)
    .map((m) => `${m.role === 'student' ? 'Học viên' : persona.name}: ${m.text}`)
    .join('\n');

  const userPrompt = `ĐỀ THI: ${exam.title}
CÂU HỎI #${question.number} (anchorId="q_${question.id}", dạng: ${question.partLabel}):
"${question.prompt}"
Các lựa chọn:
${optionsText}
Đáp án đúng (chỉ tham khảo nội bộ, tuân thủ quy tắc Socratic): ${question.correctAnswer}
Dẫn chứng tham khảo: anchorId="${question.evidenceAnchorId || ''}", quote="${question.evidenceQuote || ''}"
Giải thích gốc: ${question.explanationVi}

NỘI DUNG BÀI ĐỌC (có gắn anchorId từng câu):
${passageContext}

TÌNH HUỐNG HIỆN TẠI:
- Trigger: ${trigger}
- Đáp án học viên đang chọn: ${userAnswer || '(chưa chọn)'}
- Câu hỏi mới của học viên: ${studentMessage || '(không có — tương tác chủ động nhẹ)'}
${historySnippet ? `\nHỘI THOẠI GẦN NHẤT:\n${historySnippet}` : ''}

Hãy trả về JSON { "actions": [...], "summaryText": "..." }.`;

  return { systemPrompt, userPrompt };
}

function parseJsonFromModelText(raw: string): { actions?: unknown; summaryText?: string } | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as { actions?: unknown; summaryText?: string };
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as {
          actions?: unknown;
          summaryText?: string;
        };
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function pingEndpoint(url: string, timeoutMs = 1800): Promise<{ ok: boolean; latencyMs: number | null }> {
  const started = Date.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { ok: false, latencyMs: null };
    return { ok: true, latencyMs: Math.max(1, Date.now() - started) };
  } catch {
    return { ok: false, latencyMs: null };
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = examTutorStatusLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const customLocal = normalizeSafeLoopbackUrl(
    request.nextUrl.searchParams.get('localEndpoint') || ''
  );
  const agyBase = customLocal && !customLocal.endsWith('/v1') ? customLocal : DEFAULT_ANTIGRAVITY_BRIDGE_URL;
  const openAiBase = customLocal && customLocal.endsWith('/v1') ? customLocal : 'http://127.0.0.1:11434/v1';

  const [agyPing, localOpenAiPing] = await Promise.all([
    pingEndpoint(`${agyBase}/health`, 1500),
    pingEndpoint(`${openAiBase}/models`, 1500),
  ]);

  const geminiCheck = resolveGeminiApiKey(request.headers);
  const geminiConfigured = Boolean(geminiCheck.apiKey);

  let activeProvider: 'antigravity_local' | 'local_openai' | 'gemini' | 'offline' = 'offline';
  let latencyMs: number | null = null;
  let detailMessage = 'Chưa bật cầu nối Antigravity Local — đang sẵn sàng ở chế độ Offline Smart Coach.';

  if (agyPing.ok) {
    activeProvider = 'antigravity_local';
    latencyMs = agyPing.latencyMs;
    detailMessage = `Antigravity Local Bridge đã kết nối (${latencyMs}ms) tại ${agyBase}.`;
  } else if (localOpenAiPing.ok) {
    activeProvider = 'local_openai';
    latencyMs = localOpenAiPing.latencyMs;
    detailMessage = `Local LLM (Ollama / LM Studio) đã sẵn sàng (${latencyMs}ms) tại ${openAiBase}.`;
  } else if (geminiConfigured) {
    activeProvider = 'gemini';
    detailMessage = 'Chưa mở Antigravity Local — đang dùng Gemini Flash (nhanh & ổn định).';
  }

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    activeProvider,
    antigravityBridgeReachable: agyPing.ok,
    antigravityCliInstalled: false,
    antigravitySdkInstalled: false,
    localOpenAiReachable: localOpenAiPing.ok,
    geminiConfigured,
    latencyMs,
    detailMessage,
  });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = examTutorAskLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn thao tác hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 });
  }

  const bodyRead = await readRequestTextWithByteLimit(request, 32 * 1024);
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
  const exam = getExamById(examId);
  const question = exam?.questions.find((q) => q.id === questionId);

  if (!exam || !question) {
    return NextResponse.json({ error: 'Không tìm thấy đề thi hoặc câu hỏi.' }, { status: 404 });
  }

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
  const chatHistory = Array.isArray(body.chatHistory)
    ? (body.chatHistory as Array<{ role: string; text: string }>).slice(-4)
    : [];
  const localEndpoint = normalizeSafeLoopbackUrl(
    typeof body.localEndpoint === 'string' ? body.localEndpoint : ''
  );
  const localModel = typeof body.localModel === 'string' ? body.localModel.trim().slice(0, 80) : '';

  const validAnchors = buildValidAnchorSet(exam, question);
  const fallbackAnchor = question.evidenceAnchorId || `q_${question.id}`;
  const startedAt = Date.now();

  // For lightweight proactive triggers in fast mode or explicit offline mode, Offline Smart Coach gives 0ms instant response
  if (
    backendMode === 'offline' ||
    (speedProfile === 'fast' && (trigger === 'proactive_enter' || trigger === 'proactive_stuck'))
  ) {
    const offline = buildOfflineTeachingActions({
      question,
      pedagogy,
      trigger,
      userAnswer,
      studentMessage,
      personaId,
    });
    return NextResponse.json({
      actions: offline.actions,
      summaryText: offline.summaryText,
      provider: 'offline-coach',
      latencyMs: Math.max(1, Date.now() - startedAt),
    });
  }

  const { systemPrompt, userPrompt } = buildTutorPrompts({
    exam,
    question,
    personaId,
    pedagogy,
    speedProfile,
    trigger,
    userAnswer,
    studentMessage,
    chatHistory,
  });

  const timeoutMs = speedProfile === 'deep' ? 18_000 : 9_000;

  // 1. Try Antigravity Local Bridge (http://127.0.0.1:41938/ask)
  if (backendMode === 'auto' || backendMode === 'antigravity_local') {
    const agyUrl =
      localEndpoint && !localEndpoint.endsWith('/v1')
        ? `${localEndpoint}/ask`
        : `${DEFAULT_ANTIGRAVITY_BRIDGE_URL}/ask`;
    try {
      const res = await fetch(agyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemPrompt,
          userPrompt,
          speedProfile,
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
      });
      if (res.ok) {
        const data = (await res.json()) as { text?: string; actions?: unknown; summaryText?: string };
        const parsed = data.actions ? data : parseJsonFromModelText(data.text || '');
        const actions = sanitizeTeachingActions(parsed?.actions, validAnchors, fallbackAnchor);
        if (actions.length > 0) {
          const speakJoin = actions
            .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
            .map((a) => a.text)
            .join(' ');
          return NextResponse.json({
            actions,
            summaryText: parsed?.summaryText || speakJoin,
            provider: 'antigravity-local',
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        }
      }
    } catch {
      // Fall through to next provider if bridge is not running
    }
  }

  // 2. Try Local OpenAI-Compatible Server (Ollama / LM Studio on loopback)
  if (
    backendMode === 'local_openai' ||
    (backendMode === 'auto' && localEndpoint?.endsWith('/v1'))
  ) {
    const base = localEndpoint?.endsWith('/v1') ? localEndpoint : 'http://127.0.0.1:11434/v1';
    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: localModel || 'qwen2.5:7b',
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content || '';
        const parsed = parseJsonFromModelText(content);
        const actions = sanitizeTeachingActions(parsed?.actions, validAnchors, fallbackAnchor);
        if (actions.length > 0) {
          const speakJoin = actions
            .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
            .map((a) => a.text)
            .join(' ');
          return NextResponse.json({
            actions,
            summaryText: parsed?.summaryText || speakJoin,
            provider: 'local-openai',
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        }
      }
    } catch {
      // Fall through
    }
  }

  // 3. Try Gemini (BYOK x-gemini-key or server GEMINI_API_KEY)
  if (backendMode === 'auto' || backendMode === 'gemini') {
    const geminiKeyRes = resolveGeminiApiKey(request.headers);
    if (geminiKeyRes.invalidHeaderKey) {
      return NextResponse.json(
        { error: 'Gemini API Key không đúng định dạng (AIza...).' },
        { status: 400 }
      );
    }
    if (geminiKeyRes.apiKey) {
      const model =
        speedProfile === 'deep' ? 'gemini-flash-latest' : 'gemini-flash-lite-latest';
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKeyRes.apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: 0.35,
                maxOutputTokens: speedProfile === 'deep' ? 1024 : 512,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
          }
        );
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const parsed = parseJsonFromModelText(rawText);
          const actions = sanitizeTeachingActions(parsed?.actions, validAnchors, fallbackAnchor);
          if (actions.length > 0) {
            const speakJoin = actions
              .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
              .map((a) => a.text)
              .join(' ');
            return NextResponse.json({
              actions,
              summaryText: parsed?.summaryText || speakJoin,
              provider: `gemini:${model}`,
              latencyMs: Math.max(1, Date.now() - startedAt),
            });
          }
        }
      } catch {
        // Fall back to deterministic Offline Smart Coach
      }
    }
  }

  // 4. Guaranteed Deterministic Offline Smart Coach fallback (never fails or hangs!)
  const offline = buildOfflineTeachingActions({
    question,
    pedagogy,
    trigger,
    userAnswer,
    studentMessage,
    personaId,
  });
  return NextResponse.json({
    actions: offline.actions,
    summaryText: offline.summaryText,
    provider: 'offline-coach',
    latencyMs: Math.max(1, Date.now() - startedAt),
  });
}
