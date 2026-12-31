import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent, normalizeEmail } from '@/lib/auth-db.server';
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialListWaitlist } from '@/lib/commercial-db.server';
import { sendWordNestCustomEmail } from '@/lib/email-resend.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

const MAX_BROADCAST_RECIPIENTS = 50;

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'billing_ops', {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_waitlist_notify',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 16 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu gửi thông báo không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = JSON.parse(raw.text) as {
      mode?: 'test' | 'broadcast';
      testEmail?: string;
      ids?: string[];
      subject?: string;
      message?: string;
      couponCode?: string;
    };

    const mode = body.mode === 'broadcast' ? 'broadcast' : 'test';
    const subject = String(body.subject || '').trim().slice(0, 140);
    const message = String(body.message || '').trim().slice(0, 2000);
    const couponCode = String(body.couponCode || '').trim().toUpperCase().slice(0, 32);

    if (subject.length < 4 || message.length < 10) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng nhập tiêu đề (>= 4 ký tự) và nội dung (>= 10 ký tự).' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const baseLines = message
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (couponCode) {
      baseLines.push(`Mã ưu đãi Early-Bird của bạn: ${couponCode}`);
    }

    if (mode === 'test') {
      const targetEmail = normalizeEmail(body.testEmail || auth.user.email || '');
      if (!targetEmail || !SIMPLE_EMAIL_RE.test(targetEmail)) {
        return NextResponse.json(
          { ok: false, error: 'Vui lòng nhập địa chỉ email nhận thử hợp lệ.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const res = await sendWordNestCustomEmail({
        to: targetEmail,
        subject: `[TEST] ${subject}`,
        headline: subject,
        bodyLines: baseLines,
        ctaLabel: 'Mở WordNest ngay →',
      });
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: 'admin_waitlist_notify',
        target: `test:${targetEmail}`,
        detail: formatAdminAuditDetail({
          result: res.sent ? 'ok' : 'failed',
          summary: `Gửi thử email Waitlist tới ${targetEmail} (${res.provider}).`,
        }),
      });
      if (!res.sent) {
        return NextResponse.json(
          { ok: false, error: res.error || 'Không thể gửi email thử qua Resend.' },
          { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          ok: true,
          mode: 'test',
          provider: res.provider,
          sentCount: 1,
          failedCount: 0,
          message:
            res.provider === 'local_dev_preview'
              ? `Đã mô phỏng gửi thử tới ${targetEmail} (chế độ local chưa cài RESEND_API_KEY).`
              : `Đã gửi email thử thành công tới ${targetEmail}!`,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // Broadcast mode (capped to 50 recipients per batch)
    const allWaitlist = await commercialListWaitlist();
    const selectedIdSet = Array.isArray(body.ids) && body.ids.length > 0 ? new Set(body.ids) : null;
    const targets = (selectedIdSet
      ? allWaitlist.filter((w) => selectedIdSet.has(w.id))
      : allWaitlist
    ).slice(0, MAX_BROADCAST_RECIPIENTS);

    if (targets.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Không có người nhận nào trong danh sách chờ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let sentCount = 0;
    let failedCount = 0;
    let lastProvider: string = 'resend';
    for (const entry of targets) {
      const greeting = entry.fullName ? `Chào ${entry.fullName},` : 'Chào bạn,';
      const r = await sendWordNestCustomEmail({
        to: entry.email,
        subject,
        headline: subject,
        bodyLines: [greeting, ...baseLines],
        ctaLabel: 'Vào WordNest nhận ưu đãi →',
      });
      lastProvider = r.provider;
      if (r.sent) sentCount += 1;
      else failedCount += 1;
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_waitlist_notify',
      target: `broadcast:${targets.length}`,
      detail: formatAdminAuditDetail({
        result: failedCount === 0 ? 'ok' : 'failed',
        summary: `Gửi thông báo Waitlist (${targets.length} người, thành công ${sentCount}, lỗi ${failedCount}, provider=${lastProvider}).`,
      }),
    });

    return NextResponse.json(
      {
        ok: true,
        mode: 'broadcast',
        provider: lastProvider,
        sentCount,
        failedCount,
        message: `Đã gửi xong ${sentCount}/${targets.length} email${failedCount ? ` (${failedCount} lỗi)` : ''}.`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể gửi email danh sách chờ.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
