import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiGenerateUrl,
  GEMINI_MULTIMODAL_MODELS,
  isNonRetryableGeminiStatus,
} from '@/lib/ai-models';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  resolveGeminiApiKey,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';

export const maxDuration = 25;

const pdfScanLimiter = new SlidingWindowRateLimiter(30, 60_000);

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = pdfScanLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn quét PDF hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 });
  }

  const bodyRead = await readRequestTextWithByteLimit(request, 900 * 1024);
  if (!bodyRead.ok) {
    return NextResponse.json({ error: 'Ảnh trang PDF quá lớn' }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(bodyRead.text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'JSON không hợp lệ' }, { status: 400 });
  }

  const pageNumber =
    typeof body.pageNumber === 'number' && Number.isFinite(body.pageNumber)
      ? Math.max(1, Math.round(body.pageNumber))
      : 1;
  const track = body.track === 'toeic_lr' ? 'TOEIC' : 'IELTS';
  const rawImg = typeof body.pageImageBase64 === 'string' ? body.pageImageBase64 : '';
  const match = rawImg.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || rawImg.length > 760_000) {
    return NextResponse.json(
      { error: 'Thiếu ảnh trang PDF hợp lệ để quét OCR.' },
      { status: 400 }
    );
  }

  const mimeType = `image/${match[1]}`;
  const base64Data = match[2];

  const geminiCheck = resolveGeminiApiKey(request.headers);
  if (geminiCheck.invalidHeaderKey) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza...).' },
      { status: 400 }
    );
  }
  if (!geminiCheck.apiKey) {
    return NextResponse.json(
      {
        error:
          'Cần cấu hình Gemini API Key (trong Cài đặt Đồng bộ hoặc biến môi trường) để AI quét chữ từ PDF bản scan.',
      },
      { status: 400 }
    );
  }

  const startedAt = Date.now();
  const prompt = `You are a high-precision OCR engine for ${track} exam papers.
Transcribe ALL readable English text on this scanned exam page faithfully and cleanly.
Rules:
1. Preserve reading passage titles, paragraph letters (A, B, C, D...), memorandum/email headers, question numbers (1., 2., ...), and answer options (A), (B), (C), (D).
2. Keep original spelling and blanks (e.g. ______). Do NOT translate, summarize, or solve the questions.
3. Return ONLY the clean plain text transcription without markdown fences or commentary.`;

  const deadlineMs = startedAt + 22_000;
  let lastError = 'Không thể quét trang PDF lúc này.';

  for (const model of GEMINI_MULTIMODAL_MODELS) {
    if (request.signal.aborted) break;
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs < 1500) break;
    try {
      const res = await fetch(buildGeminiGenerateUrl(model), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiCheck.apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2800,
          },
        }),
        signal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(Math.min(14_000, remainingMs)),
        ]),
      });

      if (isNonRetryableGeminiStatus(res.status)) {
        return NextResponse.json(
          { error: `Gemini API Key bị từ chối hoặc yêu cầu không hợp lệ (HTTP ${res.status}).` },
          { status: res.status }
        );
      }
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = (json.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (text.length > 0) {
          return NextResponse.json({
            pageNumber,
            text,
            provider: `gemini:${model}`,
            latencyMs: Math.max(1, Date.now() - startedAt),
          });
        }
      } else {
        lastError = `Gemini OCR trả về mã lỗi ${res.status}.`;
      }
    } catch {
      lastError = 'Kết nối AI quét OCR bị gián đoạn.';
    }
  }

  return NextResponse.json({ error: lastError }, { status: 502 });
}
