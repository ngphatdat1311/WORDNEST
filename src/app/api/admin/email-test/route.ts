import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent, normalizeEmail } from '@/lib/auth-db.server';
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { sendWordNestCustomEmail } from '@/lib/email-resend.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, ['sys_ops', 'owner'], {
    auditDeniedAction: 'admin_scope_denied',
    auditTarget: 'admin_email_test',
  });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await readRequestTextWithByteLimit(req, 4 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const body = (raw.text.trim() ? JSON.parse(raw.text) : {}) as { to?: string };
    const to = normalizeEmail(body.to || auth.user.email || '');
    if (!to || !SIMPLE_EMAIL_RE.test(to)) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng nhập địa chỉ email nhận thử hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const nowStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const res = await sendWordNestCustomEmail({
      to,
      subject: '[WordNest] Kiểm tra kết nối gửi Email (Resend)',
      headline: 'Kết nối gửi Email WordNest hoạt động ổn định',
      bodyLines: [
        `Email kiểm tra được gửi từ Trang Quản trị Admin bởi @${auth.user.username} lúc ${nowStr}.`,
        'Nếu bạn nhận được thư này, hệ thống gửi mã OTP 6 số và biên lai thanh toán VietQR đang thông suốt 100%.',
      ],
    });

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_email_test',
      target: to,
      detail: formatAdminAuditDetail({
        result: res.sent ? 'ok' : 'failed',
        summary: `Gửi email kiểm tra Resend tới ${to} (${res.provider}${res.messageId ? `, id=${res.messageId}` : ''}).`,
      }),
    });

    if (!res.sent) {
      return NextResponse.json(
        {
          ok: false,
          configured: res.configured,
          provider: res.provider,
          error: res.error || 'Không thể gửi email kiểm tra qua Resend.',
        },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        configured: res.configured,
        provider: res.provider,
        messageId: res.messageId,
        message:
          res.provider === 'local_dev_preview'
            ? `Chế độ Local (chưa cài RESEND_API_KEY): đã mô phỏng gửi thử tới ${to}.`
            : `Đã gửi email kiểm tra thành công tới ${to}!`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể gửi email kiểm tra.');
    return NextResponse.json(
      { ok: false, error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
