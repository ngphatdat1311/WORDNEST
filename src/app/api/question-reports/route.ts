import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getAuthenticatedUser } from '@/lib/auth-session.server';
import {
  commercialCreateQuestionFeedback,
  type FeedbackReason,
} from '@/lib/commercial-db.server';

const ALLOWED_REASONS = new Set<FeedbackReason>([
  'wrong_answer',
  'typo_display',
  'audio_image_mismatch',
  'other',
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      examId?: string;
      examTitle?: string;
      questionId?: string;
      questionNumber?: number;
      reason?: string;
      note?: string;
    } | null;

    if (!body || typeof body.examId !== 'string' || !body.examId.trim()) {
      return NextResponse.json({ error: 'Thiếu thông tin mã đề thi.' }, { status: 400 });
    }

    const reason: FeedbackReason =
      typeof body.reason === 'string' && ALLOWED_REASONS.has(body.reason as FeedbackReason)
        ? (body.reason as FeedbackReason)
        : 'other';

    const user = await getAuthenticatedUser(req).catch(() => null);
    const saved = await commercialCreateQuestionFeedback({
      userId: user?.id ?? null,
      username: user?.username ?? 'anonymous',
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

    try {
      const dataDir = path.join(process.cwd(), 'data');
      await fs.mkdir(dataDir, { recursive: true });
      const filePath = path.join(dataDir, 'question-reports.jsonl');
      await fs.appendFile(filePath, JSON.stringify(saved) + '\n', 'utf8');
    } catch {
      // Read-only serverless runtime fallback: D1 / commercial DB already stored the record
    }

    return NextResponse.json({ ok: true, id: saved.id });
  } catch {
    return NextResponse.json({ error: 'Không thể gửi báo lỗi lúc này.' }, { status: 500 });
  }
}
