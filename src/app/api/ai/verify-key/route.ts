import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiGenerateUrl,
  GEMINI_FAST_MODELS,
  isTransientGeminiStatus,
  waitTransientGeminiBackoff,
} from '@/lib/ai-models';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

// Supports both classic AI Studio keys (`AIza...`) and newer Google Gemini Express keys (`AQ....`)
const GEMINI_KEY_FORMAT_RE = /^(?:AIza[0-9A-Za-z_-]{20,80}|AQ\.[0-9A-Za-z._-]{20,120})$/;

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const tier = resolveEffectivePlanTier(auth.user);
  const spec = getPlanEntitlements(tier);
  if (!spec.canUsePersonalGeminiKey) {
    return NextResponse.json(
      {
        ok: false,
        reason: 'plan_upgrade_required',
        error:
          'Tính năng gắn khóa Gemini cá nhân chỉ áp dụng từ gói Tự Học (149k/năm) hoặc Gia Sư Pro trở lên.',
        messageVi:
          'Gói Trải Nghiệm chưa hỗ trợ gắn khóa Gemini cá nhân. Nâng cấp gói Tự Học (149k/năm) hoặc Gia Sư Pro để hỏi Cô My không giới hạn nhé!',
        upgradeUrl: '/bang-gia',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `verify_key:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Bạn kiểm tra khóa quá nhanh, vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu kiểm tra khóa không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const body = JSON.parse(raw.text) as { apiKey?: string };
    const apiKey = String(body?.apiKey || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, reason: 'empty', messageVi: 'Vui lòng dán mã khóa Gemini API trước khi bấm kiểm tra.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (!GEMINI_KEY_FORMAT_RE.test(apiKey)) {
      return NextResponse.json(
        {
          ok: false,
          reason: 'invalid_format',
          messageVi: 'Mã khóa chưa đúng định dạng chuẩn của Google (thường bắt đầu bằng "AIza..." hoặc "AQ....").',
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const startedAt = Date.now();
    const candidateModels = GEMINI_FAST_MODELS.slice(0, 2);
    let lastStatus = 500;
    let lastRawMsg = '';

    for (let i = 0; i < candidateModels.length; i++) {
      const model = candidateModels[i];
      // Security (T5-13): Pass API key via x-goog-api-key header, NEVER in URL query string
      const url = buildGeminiGenerateUrl(model);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
          generationConfig: { maxOutputTokens: 4, temperature: 0 },
        }),
        signal: AbortSignal.timeout(8_000),
      });
      const latencyMs = Date.now() - startedAt;

      if (res.ok) {
        return NextResponse.json(
          {
            ok: true,
            latencyMs,
            model,
            messageVi: `Khóa Gemini hợp lệ và đang hoạt động tốt (${latencyMs}ms)! Bạn có thể hỏi Cô My không giới hạn.`,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      lastStatus = res.status;
      const errData = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; status?: string };
      };
      lastRawMsg = String(errData?.error?.message || '');

      // Stop immediately on invalid key / bad request / auth error / quota exceeded
      if (
        res.status === 400 ||
        res.status === 401 ||
        res.status === 403 ||
        res.status === 429 ||
        /api key not valid|quota|rate/i.test(lastRawMsg)
      ) {
        break;
      }

      // Only retry the second fast model on transient 503/5xx overload
      if (isTransientGeminiStatus(res.status) && i < candidateModels.length - 1) {
        await waitTransientGeminiBackoff(undefined, 150, 280);
        continue;
      }
      break;
    }

    const latencyMs = Date.now() - startedAt;
    const isQuota = lastStatus === 429 || /quota|rate/i.test(lastRawMsg);
    const isInvalid =
      lastStatus === 400 ||
      lastStatus === 401 ||
      lastStatus === 403 ||
      /api key not valid/i.test(lastRawMsg);

    const messageVi = isQuota
      ? 'Khóa Gemini này đúng định dạng nhưng đang tạm hết hạn mức miễn phí phút này. Đợi 1 phút rồi thử lại hoặc tạo khóa mới.'
      : isInvalid
        ? 'Khóa Gemini không hợp lệ hoặc đã bị thu hồi. Hãy sao chép lại đúng mã từ Google AI Studio.'
        : `Google AI tạm phản hồi lỗi (HTTP ${lastStatus}). Vui lòng thử lại sau vài giây.`;

    return NextResponse.json(
      {
        ok: false,
        reason: isQuota ? 'quota_exceeded' : isInvalid ? 'invalid_key' : 'upstream_error',
        latencyMs,
        messageVi,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        reason: 'network_error',
        messageVi: 'Không thể kết nối tới Google AI Studio lúc này. Vui lòng kiểm tra mạng và thử lại.',
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
