import { NextRequest, NextResponse } from 'next/server';
import { adminResolveQuestionFeedback } from '@/lib/admin-commercial.server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbFindUserById, dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  commercialListQuestionFeedback,
  type FeedbackStatus,
} from '@/lib/commercial-db.server';
import { sendFeedbackResolvedEmail } from '@/lib/email-resend.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminScope(req, 'content_ops');
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as { id?: string; status?: FeedbackStatus };
    const id = String(body?.id || '').trim();
    const status: FeedbackStatus =
      body?.status === 'dismissed' ? 'dismissed' : body?.status === 'open' ? 'open' : 'resolved';
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu mã phản hồi cần cập nhật.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const updated = await adminResolveQuestionFeedback({
      id,
      status,
      resolvedBy: auth.user.username,
    });
    if (updated && status === 'resolved') {
      void (async () => {
        const list = await commercialListQuestionFeedback().catch(() => []);
        const targetFb = list.find((item) => item.id === id);
        if (!targetFb) return;
        const reporterUser = targetFb.userId
          ? await dbFindUserById(targetFb.userId).catch(() => null)
          : null;
        const candidateEmail =
          (reporterUser?.email || '').trim() ||
          (targetFb.username && targetFb.username.includes('@') ? targetFb.username.trim() : '');
        if (!candidateEmail || !candidateEmail.includes('@')) return;
        await sendFeedbackResolvedEmail({
          to: candidateEmail,
          examId: targetFb.examId,
          questionNumber: targetFb.questionNumber,
          examTitle: targetFb.examTitle,
          displayName: reporterUser?.displayName || null,
        });
      })().catch(() => {});
    }
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_feedback_update',
      target: id,
      detail: formatAdminAuditDetail({
        result: updated ? 'ok' : 'failed',
        summary: `Cập nhật báo lỗi câu hỏi #${id} → ${status}.`,
      }),
    });
    return NextResponse.json(
      { ok: updated, id, status, ...(updated ? {} : { error: 'Không tìm thấy báo lỗi cần cập nhật.' }) },
      { status: updated ? 200 : 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[PATCH /api/admin/commercial/feedback]', err);
    return NextResponse.json(
      { ok: false, error: 'Không thể cập nhật trạng thái báo lỗi.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
