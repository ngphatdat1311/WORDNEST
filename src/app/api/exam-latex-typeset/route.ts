import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiGenerateUrl,
  GEMINI_DEEP_MODELS,
  isNonRetryableGeminiStatus,
} from '@/lib/ai-models';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  resolveGeminiApiKey,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';

export const maxDuration = 30;

const typesetLimiter = new SlidingWindowRateLimiter(20, 60_000);

function escTex(s: string): string {
  // Single-pass escape so backslashes become \textbackslash{} without double-escaping their own braces
  return s.replace(/[\\%$#&_{}]/g, (ch) => (ch === '\\' ? '\\textbackslash{}' : `\\${ch}`));
}

/**
 * Deterministic fallback PDF-text-to-LaTeX formatter when no Gemini API key is configured,
 * so even completely offline uploads still produce crisp, readable LaTeX-typeset exam pages!
 */
function buildDeterministicLatexFromText(params: {
  title: string;
  track: string;
  pagesText: Array<{ page: number; text: string }>;
}): string {
  const badge = params.track === 'toeic_lr' ? 'TOEIC LR' : 'IELTS ACADEMIC';
  const lines: string[] = [
    '% WordNest Auto-Typeset Exam (LaTeX)',
    `\\badge{${escTex(badge)}}`,
    `\\title{${escTex(params.title)}}`,
    `\\subtitle{Đề thi biên tập chuẩn LaTeX · ${params.pagesText.length} trang}`,
    '',
  ];

  for (const p of params.pagesText) {
    if (params.pagesText.length > 1) {
      lines.push(`\\section*{Trang ${p.page}}`);
    }
    const raw = (p.text || '').trim();
    if (!raw) {
      lines.push(
        '\\begin{exambox}[Bản Scan Hình Ảnh]'
      );
      lines.push(
        'Trang này là ảnh scan chưa có lớp chữ. Hãy cấu hình Gemini API Key rồi bấm \\textbf{AI Biên tập LaTeX} để AI đọc ảnh và dàn trang LaTeX sắc nét tự động!'
      );
      lines.push('\\end{exambox}');
      lines.push('');
      continue;
    }

    // Split intelligently into paragraph blocks & numbered questions
    const normalized = raw
      .replace(/(\bQuestions\s+\d+[\s–-]+\d+[^\n]*)/gi, '\n\n$1\n\n')
      .replace(/(\bPART\s+[1-7]\b[^\n]*)/gi, '\n\n$1\n\n')
      .replace(/(?:^|\n)(\d{1,3}\.\s+)/g, '\n\n$1');

    const blocks = normalized
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    let inEnum = false;
    const closeEnum = () => {
      if (inEnum) {
        lines.push('\\end{enumerate}');
        lines.push('');
        inEnum = false;
      }
    };

    for (const block of blocks) {
      const qMatch = block.match(/^(\d{1,3})\.\s+([\s\S]+)$/);
      if (qMatch) {
        if (!inEnum) {
          lines.push('\\begin{enumerate}');
          inEnum = true;
        }
        const qNum = qMatch[1];
        // Format inline (A) (B) (C) (D) cleanly onto a new line with bold option labels
        const bodyFormatted = escTex(qMatch[2])
          .replace(/\s*\(([A-D])\)\s*/g, (_, l) => ` \\textbf{(${l})} `)
          .replace(/_{3,}/g, `\\blank[${qNum}]`);
        lines.push(`  \\item[${qNum}.] ${bodyFormatted}`);
        continue;
      }

      closeEnum();
      const paraLetter = block.match(/^([A-H])\s+([A-Z][\s\S]{25,})$/);
      if (paraLetter) {
        lines.push(`\\paragraph{${paraLetter[1]}} ${escTex(paraLetter[2])}`);
      } else if (/^(Questions\s+\d+|PART\s+[1-7]|READING PASSAGE|LISTENING)/i.test(block) && block.length < 130) {
        lines.push(`\\subsection*{${escTex(block)}}`);
      } else {
        lines.push(escTex(block));
      }
      lines.push('');
    }
    closeEnum();
  }

  return lines.join('\n').trim();
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = typesetLimiter.allow(ip);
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

  const bodyRead = await readRequestTextWithByteLimit(request, 2.2 * 1024 * 1024);
  if (!bodyRead.ok) {
    return NextResponse.json({ error: 'Dữ liệu PDF gửi lên quá lớn' }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyRead.text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'JSON không hợp lệ' }, { status: 400 });
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 160)
      : 'Đề thi tiếng Anh';
  const track = body.track === 'toeic_lr' ? 'toeic_lr' : 'ielts_academic';
  const rawPagesText = Array.isArray(body.pagesText)
    ? (body.pagesText as Array<{ page?: unknown; text?: unknown }>)
    : [];
  const totalPagesSubmitted = rawPagesText.length;
  const pagesText = rawPagesText
    .slice(0, 8)
    .map((p, idx) => ({
      page: typeof p.page === 'number' ? Math.max(1, Math.round(p.page)) : idx + 1,
      text: typeof p.text === 'string' ? p.text.slice(0, 8000) : '',
    }));

  const rawPageImages = Array.isArray(body.pageImages)
    ? (body.pageImages as Array<{ page?: unknown; imageBase64?: unknown }>)
    : [];
  const pageImages: Array<{ page: number; mimeType: string; data: string }> = [];
  for (const raw of rawPageImages.slice(0, 4)) {
    if (typeof raw?.imageBase64 !== 'string' || raw.imageBase64.length > 650_000) continue;
    const m = raw.imageBase64.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (m) {
      pageImages.push({
        page: typeof raw.page === 'number' ? Math.max(1, Math.round(raw.page)) : pageImages.length + 1,
        mimeType: `image/${m[1]}`,
        data: m[2],
      });
    }
  }
  const truncated = totalPagesSubmitted > 8 || rawPageImages.length > 4;

  const geminiCheck = resolveGeminiApiKey(request.headers);
  if (geminiCheck.invalidHeaderKey) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza...).' },
      { status: 400 }
    );
  }

  if (!geminiCheck.apiKey) {
    const fallbackTex = buildDeterministicLatexFromText({ title, track, pagesText });
    return NextResponse.json({
      latexSource: fallbackTex,
      provider: 'local-formatter',
      note: 'Đã định dạng LaTeX cơ bản offline. Thêm Gemini API Key để AI biên tập sâu cả bản scan ảnh!',
    });
  }

  const startedAt = Date.now();
  const trackName = track === 'toeic_lr' ? 'TOEIC Reading (ETS)' : 'IELTS Academic Reading (Cambridge)';

  const instruction = `You are a professional academic LaTeX typesetter for ${trackName} exam papers.
Convert the provided exam pages (extracted text and/or scanned images) into CLEAN, FAITHFUL, PUBLICATION-GRADE LaTeX body markup.

SUPPORTED LATEX COMMANDS (use ONLY these cleanly, NO \\documentclass or \\begin{document} preamble):
- \\badge{${track === 'toeic_lr' ? 'TOEIC LR' : 'IELTS ACADEMIC'}}
- \\title{...}
- \\subtitle{...}
- \\section*{...} and \\subsection*{...}
- \\begin{exambox}[Box Header Title] ... \\end{exambox} (for instructions, TOEIC Memos/Emails/Notices, IELTS Summary Completion boxes)
- \\paragraph{A} ... (for lettered reading paragraphs A, B, C, D...)
- \\begin{enumerate} \\item[1.] ... \\end{enumerate} (for numbered questions; put MCQ options on new lines using \\\\ \\textbf{(A)} ... \\\\ \\textbf{(B)} ...)
- \\textbf{...}, \\textit{...}, \\underline{...}, \\blank[12] (for fill-in blanks), \\hrule (between reading passage and questions)

STRICT RULES:
1. Preserve 100% of the ORIGINAL English exam text, wording, question numbers, and options faithfully. NEVER invent, alter, summarize, or answer the questions.
2. Fix broken PDF line wraps, hyphenated word breaks, and messy spacing so every paragraph reads like a fresh Cambridge/ETS paper.
3. Return ONLY the clean LaTeX source (no markdown fences, no commentary).`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    {
      text: `${instruction}\n\nEXAM TITLE: ${title}\n${
        pagesText.some((p) => p.text.trim().length > 20)
          ? `\nEXTRACTED PDF TEXT:\n${pagesText
              .map((p) => `--- PAGE ${p.page} ---\n${p.text}`)
              .join('\n\n')}`
          : '\n(No selectable text layer — transcribe and typeset directly from the attached scanned page images.)'
      }`,
    },
  ];

  for (const img of pageImages) {
    parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
  }

  const deadlineMs = startedAt + 27_000;

  for (const model of GEMINI_DEEP_MODELS) {
    if (request.signal.aborted) break;
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs < 2000) break;
    try {
      const res = await fetch(buildGeminiGenerateUrl(model), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiCheck.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 4800,
          },
        }),
        signal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(Math.min(18_000, remainingMs)),
        ]),
      });

      if (isNonRetryableGeminiStatus(res.status)) {
        break;
      }
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        let tex = (json.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        tex = tex.replace(/^```(?:latex|tex)?\s*/i, '').replace(/\s*```$/i, '').trim();
        if (tex.length > 40) {
          return NextResponse.json({
            latexSource: tex,
            provider: `gemini:${model}`,
            latencyMs: Math.max(1, Date.now() - startedAt),
            truncated,
            processedPages: pagesText.length || pageImages.length,
            totalPages: Math.max(totalPagesSubmitted, rawPageImages.length),
          });
        }
      }
    } catch {
      // try next model
    }
  }

  return NextResponse.json({
    latexSource: buildDeterministicLatexFromText({ title, track, pagesText }),
    provider: 'local-formatter-fallback',
    truncated,
    processedPages: pagesText.length,
    totalPages: Math.max(totalPagesSubmitted, rawPageImages.length),
  });
}
