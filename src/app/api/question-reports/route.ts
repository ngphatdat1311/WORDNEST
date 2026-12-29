import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getStorageMode } from '@/lib/auth-db.server';
import {
  getClientIp,
  PRIVATE_NO_STORE_HEADERS,
  requireAuthenticatedUser,
  verifySameOriginRequest,
} from '@/lib/auth-session.server';
import {
  commercialCreateQuestionFeedback,
  type FeedbackReason,
} from '@/lib/commercial-db.server';
import { readRequestTextWithByteLimit, SlidingWindowRateLimiter } from '@/lib/server-cache';

export const runtime = 'nodejs';

const MAX_QUESTION_REPORT_BYTES = 4 * 1024;
const questionReportIpLimiter = new SlidingWindowRateLimiter(10, 10 * 60 * 1000);
const questionReportUserLimiter = new SlidingWindowRateLimiter(10, 10 * 60 * 1000);

const ALLOWED_REASONS = new Set<FeedbackReason>([
  'wrong_answer',
  'typo_display',
  'audio_image_mismatch',
  'other',
]);

export async function POST(req: NextRequest) {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return csrfErr;

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(req);
  const ipLimit = questionReportIpLimiter.allow(`ip::${ip}`);
  const userLimit = questionReportUserLimiter.allow(`user::${auth.user.id}`);
  if (!ipLimit.allowed || !userLimit.allowed) {
    const retryAfterSec = Math.max(ipLimit.retryAfterSec, userLimit.retryAfterSec, 1);
    return NextResponse.json(
      { error: `Bạn gửi báo lỗi quá nhanh. Vui lòng thử lại sau ${retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(retryAfterSec),
        },
      }
    );
  }

  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_QUESTION_REPORT_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        {
          error:
            rawBody.status === 413
              ? 'Nội dung báo lỗi quá dài (tối đa 4 KB).'
              : 'Dữ liệu báo lỗi không hợp lệ.',
        },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      examId?: string;
      examTitle?: string;
      questionId?: string;
      questionNumber?: number;
      reason?: string;
      note?: string;
    } | null = null;
    try {
      body = JSON.parse(rawBody.text) as {
        examId?: string;
        examTitle?: string;
        questionId?: string;
        questionNumber?: number;
        reason?: string;
        note?: string;
      };
    } catch {
      body = null;
    }

    if (!body || typeof body.examId !== 'string' || !body.examId.trim()) {
      return NextResponse.json(
        { error: 'Thiếu thông tin mã đề thi.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const reason: FeedbackReason =
      typeof body.reason === 'string' && ALLOWED_REASONS.has(body.reason as FeedbackReason)
        ? (body.reason as FeedbackReason)
        : 'other';

    const saved = await commercialCreateQuestionFeedback({
      userId: auth.user.id,
      username: auth.user.username,
      examId: body.examId.trim().slice(0, 120),
      examTitle: String(body.examTitle || '').trim().slice(0, 200) || null,
      questionId: String(body.questionId || '').trim().slice(0, 80) || null,
      questionNumber:
        typeof body.questionNumber === 'number' && Number.isFinite(body.questionNumber)
          ? Math.max(0, Math.round(body.questionNumber))
          : 0,
      reason,
      note: String(body.note || '').trim().slice(0, 600),
    });

    if (getStorageMode() === 'local_file') {
      try {
        const dataDir = process.env.WORDNEST_DATA_DIR?.trim()
          ? path.resolve(process.env.WORDNEST_DATA_DIR.trim())
          : path.join(process.cwd(), 'data');
        await fs.mkdir(dataDir, { recursive: true });
        const filePath = path.join(dataDir, 'question-reports.jsonl');
        await fs.appendFile(filePath, JSON.stringify(saved) + '\n', 'utf8');
      } catch {
        // Non-fatal fallback in read-only runtimes
      }
    }

    return NextResponse.json({ ok: true, id: saved.id }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Không thể gửi báo lỗi lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
