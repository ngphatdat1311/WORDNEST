import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { getClientIp, PRIVATE_NO_STORE_HEADERS, verifySameOriginRequest } from '@/lib/auth-session.server';
import { commercialAddWaitlistEntry } from '@/lib/commercial-db.server';
import { sendWaitlistRoadmapEmail } from '@/lib/email-resend.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req);
  const rl = checkApiRateLimit(API_RATE_LIMITS.authWrite, `waitlist:${ip}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau giây lát.' },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu đăng ký không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      email?: string;
      fullName?: string;
      targetTrack?: string;
      source?: string;
      note?: string;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu đăng ký JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const email = String(body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: 'Địa chỉ email chưa đúng định dạng.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const targetTrack = body?.targetTrack || 'toeic_600';
    const source = body?.source || 'landing';
    const res = await commercialAddWaitlistEntry({
      email,
      fullName: body?.fullName,
      targetTrack,
      source,
      note: typeof body?.note === 'string' ? body.note : undefined,
    });

    // Non-blocking, fail-safe roadmap email delivery (skips silently when RESEND_API_KEY is unset)
    if (!res.alreadyRegistered || source === 'tinh_diem_toeic') {
      void sendWaitlistRoadmapEmail({ to: email, targetTrack }).catch(() => {});
    }

    return NextResponse.json(
      {
        ok: true,
        alreadyRegistered: res.alreadyRegistered,
        message: res.alreadyRegistered
          ? 'Email của bạn đã nằm trong danh sách nhận ưu đãi Founders rồi!'
          : 'Đã ghi nhận email thành công! WordNest sẽ gửi ưu đãi mở bán sớm tới hộp thư của bạn.',
      },
      { status: res.alreadyRegistered ? 200 : 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[POST /api/waitlist]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Không thể đăng ký danh sách chờ lúc này. Vui lòng thử lại sau.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
