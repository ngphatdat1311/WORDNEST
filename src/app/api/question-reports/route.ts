import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

const ALLOWED_REASONS = new Set([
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

    const reason =
      typeof body.reason === 'string' && ALLOWED_REASONS.has(body.reason)
        ? body.reason
        : 'other';

    const record = {
      id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      examId: body.examId.trim().slice(0, 120),
      examTitle: String(body.examTitle || '').trim().slice(0, 200),
      questionId: String(body.questionId || '').trim().slice(0, 80),
      questionNumber:
        typeof body.questionNumber === 'number' && Number.isFinite(body.questionNumber)
          ? Math.max(0, Math.round(body.questionNumber))
          : 0,
      reason,
      note: String(body.note || '').trim().slice(0, 600),
      createdAt: new Date().toISOString(),
    };

    try {
      const dataDir = path.join(process.cwd(), 'data');
      await fs.mkdir(dataDir, { recursive: true });
      const filePath = path.join(dataDir, 'question-reports.jsonl');
      await fs.appendFile(filePath, JSON.stringify(record) + '\n', 'utf8');
    } catch {
      // Read-only serverless runtime fallback: still acknowledge receipt cleanly
    }

    return NextResponse.json({ ok: true, id: record.id });
  } catch {
    return NextResponse.json({ error: 'Không thể gửi báo lỗi lúc này.' }, { status: 500 });
  }
}
