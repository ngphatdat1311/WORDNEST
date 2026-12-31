import {
  COPYRIGHT_YEAR,
  DEFAULT_EMAIL_FROM,
  getPublicAppOrigin,
  SUPPORT_EMAIL,
} from './app-config.ts';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
  getD1Config,
  getStorageMode,
} from './auth/auth-storage.server.ts';
import type { OtpPurpose } from './commercial-db.server.ts';

export interface SendOtpEmailResult {
  delivered: boolean;
  provider: 'resend' | 'local_dev_preview';
  messageId?: string;
  devOtpPreview?: string;
  error?: string;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeEmailSubject(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

export function buildWordNestOtpEmailHtml(params: {
  code: string;
  purpose: OtpPurpose;
  displayName?: string;
}): { subject: string; html: string; text: string } {
  const isReset = params.purpose === 'reset_password';
  const rawDisplayName = String(params.displayName || '').trim();
  const safeDisplayName = rawDisplayName ? escapeHtml(rawDisplayName) : '';
  const greetingHtml = safeDisplayName ? `Chào ${safeDisplayName},` : 'Chào bạn,';
  const greetingText = rawDisplayName ? `Chào ${rawDisplayName},` : 'Chào bạn,';
  const safeCode = escapeHtml(params.code);
  const subject = sanitizeEmailSubject(
    isReset
      ? `[WordNest] Mã đặt lại mật khẩu của bạn: ${params.code}`
      : `[WordNest] Mã xác thực tạo tài khoản của bạn: ${params.code}`
  );

  const headline = isReset ? 'Đặt lại mật khẩu WordNest' : 'Chào mừng bạn đến với WordNest';
  const intro = isReset
    ? 'Bạn vừa yêu cầu đặt lại mật khẩu đăng nhập tài khoản WordNest. Nhập mã 6 số dưới đây để tiếp tục:'
    : 'Chỉ còn 1 bước nhỏ để mở bàn học TOEIC & Từ vựng của riêng bạn. Nhập mã 6 số dưới đây để hoàn tất đăng ký:';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C221B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFDF9;border:1px solid #E5DAC8;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:#8B6F47;color:#FFFDF9;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">WordNest</div>
        <div style="font-size:12px;opacity:0.88;margin-top:3px;">Không gian tự học TOEIC &amp; Từ vựng thực chiến</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#2C221B;">${headline}</h1>
        <p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#4E4034;">${greetingHtml}</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4E4034;">${intro}</p>
        <div style="margin:0 auto 20px;padding:18px 20px;background:#F5F0E6;border:1px dashed #C7B293;border-radius:14px;text-align:center;">
          <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#6E5538;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${safeCode}</div>
          <div style="margin-top:8px;font-size:12px;color:#7B6B5A;">Mã có hiệu lực trong vòng <strong>10 phút</strong></div>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.6;color:#7B6B5A;">
          Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này — tài khoản của bạn vẫn hoàn toàn an toàn. Không chia sẻ mã 6 số này cho bất kỳ ai.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#FAF6EE;border-top:1px solid #ECE3D3;font-size:11px;color:#8C7C6B;text-align:center;">
        © ${COPYRIGHT_YEAR} WordNest · Hỗ trợ: ${SUPPORT_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${greetingText}\n\n${intro}\n\nMã xác thực WordNest của bạn là: ${params.code}\nMã có hiệu lực trong 10 phút.\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`;

  return { subject, html, text };
}

export async function sendWordNestOtpEmail(params: {
  to: string;
  code: string;
  purpose: OtpPurpose;
  displayName?: string;
}): Promise<SendOtpEmailResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail =
    (process.env.WORDNEST_EMAIL_FROM || '').trim() || DEFAULT_EMAIL_FROM;
  const { subject, html, text } = buildWordNestOtpEmailHtml(params);

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[WordNest Local Dev OTP] to=${params.to} purpose=${params.purpose} code=${params.code}`
      );
      return {
        delivered: true,
        provider: 'local_dev_preview',
        devOtpPreview: params.code,
      };
    }
    return {
      delivered: false,
      provider: 'resend',
      error: 'Hệ thống gửi email (Resend) chưa được cấu hình. Vui lòng liên hệ hỗ trợ WordNest.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      console.error(`[email-resend] Resend OTP delivery failed (HTTP ${res.status}).`);
      return {
        delivered: false,
        provider: 'resend',
        error: 'Chưa thể gửi email xác thực lúc này. Vui lòng thử lại sau ít phút.',
      };
    }
    return {
      delivered: true,
      provider: 'resend',
      messageId: data.id,
    };
  } catch {
    return {
      delivered: false,
      provider: 'resend',
      error: 'Kết nối tới máy chủ gửi email bị gián đoạn. Vui lòng thử lại sau vài giây.',
    };
  }
}

// Lightweight in-memory OTP rate limiter (max 5 sends / 10 min per email or IP)
const otpRateBuckets = new Map<string, { count: number; resetAt: number }>();
const OTP_WINDOW_MS = 10 * 60 * 1000;
const MAX_OTP_PER_WINDOW = 5;

export function checkAndRecordOtpSendRate(key: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = otpRateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    otpRateBuckets.set(key, { count: 1, resetAt: now + OTP_WINDOW_MS });
    if (otpRateBuckets.size > 3000) {
      for (const [k, v] of otpRateBuckets) {
        if (v.resetAt <= now) otpRateBuckets.delete(k);
      }
      while (otpRateBuckets.size > 3000) {
        const oldestKey = otpRateBuckets.keys().next().value;
        if (oldestKey === undefined) break;
        otpRateBuckets.delete(oldestKey);
      }
    }
    return { allowed: true };
  }
  if (entry.count >= MAX_OTP_PER_WINDOW) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

export function resetOtpRateBucketsForTests(): void {
  otpRateBuckets.clear();
}

/**
 * Multi-instance distributed OTP send rate limiter (SEC-02).
 * Consults Cloudflare D1 `rate_limit_counters` when running in Direct D1 mode
 * (`cloudflare_d1` with `getD1Config()`), falling back gracefully to local memory.
 */
export async function checkAndRecordOtpSendRateDistributed(
  key: string
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  if (getStorageMode() === 'cloudflare_d1' && getD1Config()) {
    const windowSec = Math.floor(OTP_WINDOW_MS / 1000);
    const check = await distributedRateLimitCheck({
      scope: 'otp_send',
      key,
      limit: MAX_OTP_PER_WINDOW,
      windowSec,
    });
    if (!check.allowed) {
      return { allowed: false, retryAfterSec: check.retryAfterSec };
    }
    await distributedRateLimitRecord({
      scope: 'otp_send',
      key,
      limit: MAX_OTP_PER_WINDOW,
      windowSec,
    });
    // Mirror locally as defense-in-depth without overriding a D1-allowed decision
    checkAndRecordOtpSendRate(key);
    return { allowed: true };
  }
  return checkAndRecordOtpSendRate(key);
}

export function buildWordNestReceiptEmailHtml(params: {
  displayName: string;
  orderCode: string;
  planLabel: string;
  clubName?: string | null;
  finalAmountVnd: number;
  expiresAtIso: string;
}): { subject: string; html: string; text: string } {
  const formattedAmount = `${new Intl.NumberFormat('vi-VN').format(params.finalAmountVnd)}đ`;
  const formattedExpiry = new Date(params.expiresAtIso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const safeDisplayName = escapeHtml(params.displayName);
  const safeOrderCode = escapeHtml(params.orderCode);
  const safePlanLabel = escapeHtml(params.planLabel);
  const rawClubName = String(params.clubName || '').trim();
  const safeClubName = rawClubName ? escapeHtml(rawClubName) : '';
  const safeFormattedAmount = escapeHtml(formattedAmount);
  const safeFormattedExpiry = escapeHtml(formattedExpiry);
  const subject = sanitizeEmailSubject(
    `[WordNest] Biên lai kích hoạt gói ${params.planLabel} (#${params.orderCode})`
  );
  const clubRowHtml = safeClubName
    ? `\n          <tr><td style="padding:5px 0;color:#7B6B5A;">Câu lạc bộ</td><td style="padding:5px 0;text-align:right;font-weight:700;">${safeClubName}</td></tr>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C221B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #E5DAC8;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:#8B6F47;color:#FFFDF9;">
        <div style="font-size:18px;font-weight:700;">WordNest · Xác nhận thanh toán</div>
        <div style="font-size:12px;opacity:0.9;margin-top:3px;">Gói học của bạn đã được kích hoạt tự động</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 12px;font-size:14px;color:#4E4034;">Chào <strong>${safeDisplayName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4E4034;">
          Cảm ơn bạn đã tin tưởng đồng hành cùng WordNest! Đơn hàng của bạn đã được thanh toán thành công và toàn bộ quyền lợi đã mở sẵn trên tài khoản.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF6EE;border:1px solid #E5DAC8;border-radius:14px;padding:16px 18px;font-size:13px;">
          <tr><td style="padding:5px 0;color:#7B6B5A;">Mã đơn hàng</td><td style="padding:5px 0;text-align:right;font-weight:700;font-family:monospace;">#${safeOrderCode}</td></tr>
          <tr><td style="padding:5px 0;color:#7B6B5A;">Gói đã kích hoạt</td><td style="padding:5px 0;text-align:right;font-weight:700;">${safePlanLabel}</td></tr>${clubRowHtml}
          <tr><td style="padding:5px 0;color:#7B6B5A;">Số tiền thanh toán</td><td style="padding:5px 0;text-align:right;font-weight:700;color:#15803D;">${safeFormattedAmount}</td></tr>
          <tr><td style="padding:5px 0;color:#7B6B5A;">Hiệu lực đến ngày</td><td style="padding:5px 0;text-align:right;font-weight:700;">${safeFormattedExpiry}</td></tr>
        </table>
        <div style="margin-top:22px;text-align:center;">
          <a href="${escapeHtml(getPublicAppOrigin())}" style="display:inline-block;padding:12px 24px;background:#8B6F47;color:#FFFDF9;text-decoration:none;border-radius:12px;font-weight:700;font-size:13px;">Vào bàn học WordNest ngay →</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#FAF6EE;border-top:1px solid #ECE3D3;font-size:11px;color:#8C7C6B;text-align:center;">
        © ${COPYRIGHT_YEAR} WordNest · Cần hỗ trợ hóa đơn: ${SUPPORT_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const clubText = rawClubName ? ` (CLB: ${rawClubName})` : '';
  const text = `Chào ${params.displayName},\n\nĐơn hàng #${params.orderCode} cho gói ${params.planLabel}${clubText} (${formattedAmount}) đã được kích hoạt thành công đến ngày ${formattedExpiry}.\nChúc bạn học tập thật hiệu quả cùng WordNest!`;
  return { subject, html, text };
}

export async function sendWordNestReceiptEmail(params: {
  to: string | null | undefined;
  displayName: string;
  orderCode: string;
  planLabel: string;
  clubName?: string | null;
  finalAmountVnd: number;
  expiresAtIso: string;
}): Promise<{ sent: boolean; provider: 'resend' | 'local_dev_preview' | 'skipped' }> {
  const email = String(params.to || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { sent: false, provider: 'skipped' };
  }
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail =
    (process.env.WORDNEST_EMAIL_FROM || '').trim() || DEFAULT_EMAIL_FROM;
  const { subject, html, text } = buildWordNestReceiptEmailHtml(params);

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[WordNest Local Receipt] to=${email} order=${params.orderCode} plan=${params.planLabel} amount=${params.finalAmountVnd}`
      );
      return { sent: true, provider: 'local_dev_preview' };
    }
    return { sent: false, provider: 'skipped' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [email], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    return { sent: res.ok, provider: 'resend' };
  } catch {
    return { sent: false, provider: 'resend' };
  }
}

export async function sendWordNestCustomEmail(params: {
  to: string;
  subject: string;
  headline: string;
  bodyLines: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<{
  sent: boolean;
  configured: boolean;
  provider: 'resend' | 'local_dev_preview' | 'skipped';
  messageId?: string;
  error?: string;
}> {
  const email = String(params.to || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { sent: false, configured: false, provider: 'skipped', error: 'Địa chỉ email không hợp lệ.' };
  }
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.WORDNEST_EMAIL_FROM || '').trim() || DEFAULT_EMAIL_FROM;
  const subject = sanitizeEmailSubject(params.subject).slice(0, 140) || '[WordNest] Thông báo';
  const safeHeadline = escapeHtml(params.headline);
  const paragraphsHtml = params.bodyLines
    .filter((l) => l.trim().length > 0)
    .map((l) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#4E4034;">${escapeHtml(l)}</p>`)
    .join('\n');
  const safeCtaUrl =
    params.ctaUrl && /^https?:\/\//i.test(params.ctaUrl) ? escapeHtml(params.ctaUrl) : escapeHtml(getPublicAppOrigin());
  const ctaHtml = params.ctaLabel
    ? `<div style="margin-top:20px;text-align:center;"><a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;background:#6F4E2E;color:#FFFDF9;text-decoration:none;border-radius:12px;font-weight:700;font-size:13px;">${escapeHtml(params.ctaLabel)}</a></div>`
    : '';
  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C221B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #E5DAC8;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:22px 28px;background:#6F4E2E;color:#FFFDF9;">
        <div style="font-size:18px;font-weight:700;">WordNest</div>
        <div style="font-size:12px;opacity:0.9;margin-top:3px;">Không gian tự học TOEIC &amp; Từ vựng thực chiến</div>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <h1 style="margin:0 0 14px;font-size:19px;line-height:1.35;color:#2C221B;">${safeHeadline}</h1>
        ${paragraphsHtml}
        ${ctaHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#FAF6EE;border-top:1px solid #ECE3D3;font-size:11px;color:#8C7C6B;text-align:center;">
        © ${COPYRIGHT_YEAR} WordNest · Hỗ trợ: ${SUPPORT_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;
  const text = `${params.headline}\n\n${params.bodyLines.join('\n')}`;

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      return {
        sent: true,
        configured: false,
        provider: 'local_dev_preview',
        messageId: `local_preview_${Date.now()}`,
      };
    }
    return {
      sent: false,
      configured: false,
      provider: 'skipped',
      error: 'Chưa cấu hình RESEND_API_KEY trên máy chủ.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [email], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        sent: false,
        configured: true,
        provider: 'resend',
        error: data.message || `Resend trả về HTTP ${res.status}`,
      };
    }
    return { sent: true, configured: true, provider: 'resend', messageId: data.id };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Lỗi kết nối Resend.',
    };
  }
}

interface WaitlistRoadmapPlan {
  labelVi: string;
  weeks: Array<{ week: string; focus: string; detail: string }>;
}

function resolveWaitlistRoadmapPlan(targetTrack?: string): WaitlistRoadmapPlan {
  const norm = String(targetTrack || '').trim().toLowerCase();
  if (norm.includes('850') || norm.includes('900')) {
    return {
      labelVi: 'Mục tiêu TOEIC 850–990',
      weeks: [
        {
          week: 'Tuần 1 (Ngày 1–7)',
          focus: 'Khóa chắc Part 1–2–5 không mất điểm oan',
          detail: 'Làm Bộ 1 miễn phí để đo điểm yếu từng Part, lưu toàn bộ câu sai vào Sổ lỗi và ôn 20 từ vựng nâng cao/ngày bằng FSRS.',
        },
        {
          week: 'Tuần 2 (Ngày 8–14)',
          focus: 'Phá bẫy suy luận Part 3–4 & paraphrase',
          detail: 'Luyện nghe 4 giọng Mỹ · Anh · Úc · Canada liên tục 30 phút/ngày, nghe chép các đoạn tốc độ cao có câu hỏi hàm ý.',
        },
        {
          week: 'Tuần 3 (Ngày 15–21)',
          focus: 'Tăng tốc Part 7 đa đoạn (2–3 đoạn)',
          detail: 'Rèn kỹ thuật đối chiếu thông tin chéo dưới áp lực đồng hồ, giữ nhịp dưới 55 giây/câu đọc hiểu.',
        },
        {
          week: 'Tuần 4 (Ngày 22–30)',
          focus: 'Thi thử Full 200 câu & tổng ôn Sổ lỗi',
          detail: 'Làm luân phiên đề LC + RC bấm giờ chuẩn 120 phút, rà lại toàn bộ câu sai với lời giải tiếng Việt và Cô My.',
        },
      ],
    };
  }
  if (norm.includes('750') || norm.includes('700')) {
    return {
      labelVi: 'Mục tiêu TOEIC 750–850',
      weeks: [
        {
          week: 'Tuần 1 (Ngày 1–7)',
          focus: 'Kiểm tra nền & vá lỗ hổng Part 5–6',
          detail: 'Làm thử Bộ 1 miễn phí trên WordNest, gom gọn 5 nhóm ngữ pháp hay bẫy (từ loại, thì, giới từ, mệnh đề quan hệ, bị động).',
        },
        {
          week: 'Tuần 2 (Ngày 8–14)',
          focus: 'Nâng phản xạ nghe Part 2–3–4',
          detail: 'Mỗi ngày 15 phút Nghe chép + 15 phút luyện Part 3–4 theo chủ đề công sở, khách sạn và tài chính.',
        },
        {
          week: 'Tuần 3 (Ngày 15–21)',
          focus: 'Đọc hiểu Part 7 & nạp cụm từ đồng nghĩa',
          detail: 'Luyện đọc email, thông báo và bài đọc đôi; lưu ngay các cặp từ paraphrase vào Sổ từ FSRS để ôn đúng lúc sắp quên.',
        },
        {
          week: 'Tuần 4 (Ngày 22–30)',
          focus: 'Ghép đề Full bấm giờ & chữa sâu từng bẫy',
          detail: 'Làm ít nhất 2 bộ đề LC + RC trọn vẹn, đọc kỹ giải thích 4 lớp và hỏi Cô My ở các câu còn phân vân.',
        },
      ],
    };
  }
  if (norm.includes('450') || norm.includes('550') || norm.includes('foundation')) {
    return {
      labelVi: 'Mục tiêu TOEIC 450–550',
      weeks: [
        {
          week: 'Tuần 1 (Ngày 1–7)',
          focus: 'Xây nền từ vựng cốt lõi & làm quen đề',
          detail: 'Mở Bộ 1 miễn phí chế độ Học kèm Cô My, nạp 15 từ vựng công sở mỗi ngày bằng thẻ FSRS.',
        },
        {
          week: 'Tuần 2 (Ngày 8–14)',
          focus: 'Ăn chắc điểm Part 1 & Part 2',
          detail: 'Luyện nhận diện tranh hành động/trạng thái Part 1 và từ để hỏi Wh-question ở Part 2 (15 phút/ngày).',
        },
        {
          week: 'Tuần 3 (Ngày 15–21)',
          focus: 'Chắc công thức ngữ pháp Part 5',
          detail: 'Tập trung nhận diện vị trí danh/động/tính/trạng từ và liên từ cơ bản qua ngân hàng luyện theo chủ đề.',
        },
        {
          week: 'Tuần 4 (Ngày 22–30)',
          focus: 'Hoàn thành trọn Bộ 1 bấm giờ & ôn Sổ lỗi',
          detail: 'Thi thử 100 câu LC + 100 câu RC để xem điểm quy đổi thực tế và tự tin bước sang mốc 600–700.',
        },
      ],
    };
  }
  return {
    labelVi: 'Mục tiêu TOEIC 600–700',
    weeks: [
      {
        week: 'Tuần 1 (Ngày 1–7)',
        focus: 'Đo điểm xuất phát & nạp 150 từ cốt lõi',
        detail: 'Làm thử Bộ 1 miễn phí trên WordNest để xác định Part yếu nhất, lưu từ mới trực tiếp vào Sổ từ FSRS.',
      },
      {
        week: 'Tuần 2 (Ngày 8–14)',
        focus: 'Gỡ sạch bẫy từ loại & ngữ pháp Part 5–6',
        detail: 'Mỗi ngày luyện 20 câu Part 5–6 theo chuyên đề, đọc kỹ giải thích tiếng Việt để không lặp lại lỗi cũ.',
      },
      {
        week: 'Tuần 3 (Ngày 15–21)',
        focus: 'Bắt từ khóa Part 3–4 & scan nhanh Part 7',
        detail: 'Kết hợp 15 phút nghe phản xạ 4 giọng đọc chuẩn và luyện đọc đoạn đơn/đôi theo nhóm câu hỏi thường gặp.',
      },
      {
        week: 'Tuần 4 (Ngày 22–30)',
        focus: 'Thi thử bấm giờ chuẩn phòng thi',
        detail: 'Hoàn thành đề LC 45 phút & RC 75 phút, tổng ôn Sổ lỗi sai và hỏi Cô My những câu khó hiểu nhất.',
      },
    ],
  };
}

export function buildWaitlistRoadmapEmailHtml(params: {
  targetTrack?: string;
}): { subject: string; html: string; text: string } {
  const plan = resolveWaitlistRoadmapPlan(params.targetTrack);
  const freeExamUrl = 'https://wordnest.io.vn/?app=1';
  const subject = sanitizeEmailSubject(
    `[WordNest] Lộ trình tự học TOEIC 30 ngày (${plan.labelVi})`
  );

  const weeksHtml = plan.weeks
    .map(
      (w) => `<tr>
            <td style="padding:10px 0;border-bottom:1px solid #ECE3D3;">
              <div style="font-size:12px;font-weight:700;color:#174B46;text-transform:uppercase;letter-spacing:0.03em;">${escapeHtml(w.week)}</div>
              <div style="font-size:14px;font-weight:700;color:#2C221B;margin-top:2px;">${escapeHtml(w.focus)}</div>
              <div style="font-size:13px;line-height:1.55;color:#5A4C3E;margin-top:4px;">${escapeHtml(w.detail)}</div>
            </td>
          </tr>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C221B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFDF9;border:1px solid #E5DAC8;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:#174B46;color:#FFFDF9;">
        <div style="font-size:18px;font-weight:700;">WordNest · Lộ trình TOEIC 30 ngày</div>
        <div style="font-size:12px;opacity:0.9;margin-top:4px;">${escapeHtml(plan.labelVi)} · Gọn nhẹ 15–30 phút mỗi ngày</div>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4E4034;">Chào bạn,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4E4034;">
          Cảm ơn bạn đã đăng ký nhận thông tin từ WordNest. Dưới đây là <strong>Lộ trình tự học TOEIC 30 ngày</strong> được sắp sẵn cho <strong>${escapeHtml(plan.labelVi)}</strong> để bạn bắt tay vào học ngay hôm nay:
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF6EE;border:1px solid #E5DAC8;border-radius:14px;padding:6px 18px;">
          ${weeksHtml}
        </table>
        <div style="margin-top:22px;text-align:center;">
          <a href="${escapeHtml(freeExamUrl)}" style="display:inline-block;padding:13px 26px;background:#174B46;color:#FFFDF9;text-decoration:none;border-radius:12px;font-weight:700;font-size:14px;">Mở Bộ 1 miễn phí ngay →</a>
        </div>
        <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7B6B5A;text-align:center;">
          Bộ 1 Đề Thực Chiến WordNest (LC &amp; RC) mở miễn phí kèm lời giải tiếng Việt chi tiết và gia sư 1-1 Cô My.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#FAF6EE;border-top:1px solid #ECE3D3;font-size:11px;color:#8C7C6B;text-align:center;">
        © ${COPYRIGHT_YEAR} WordNest · Hỗ trợ: ${SUPPORT_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const weeksText = plan.weeks
    .map((w) => `- ${w.week}: ${w.focus}\n  ${w.detail}`)
    .join('\n');
  const text = `Chào bạn,\n\nDưới đây là Lộ trình tự học TOEIC 30 ngày (${plan.labelVi}) từ WordNest:\n\n${weeksText}\n\nMở Bộ 1 miễn phí ngay tại: ${freeExamUrl}\n\nChúc bạn giữ nhịp học đều mỗi ngày cùng WordNest!`;

  return { subject, html, text };
}

export async function sendWaitlistRoadmapEmail(params: {
  to: string;
  targetTrack?: string;
}): Promise<{ sent: boolean; provider: 'resend' | 'local_dev_preview' | 'skipped' }> {
  const email = String(params.to || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { sent: false, provider: 'skipped' };
  }
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.WORDNEST_EMAIL_FROM || '').trim() || DEFAULT_EMAIL_FROM;
  const { subject, html, text } = buildWaitlistRoadmapEmailHtml({
    targetTrack: params.targetTrack,
  });

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[WordNest Local Waitlist Roadmap] to=${email} track=${params.targetTrack || 'default'}`
      );
      return { sent: true, provider: 'local_dev_preview' };
    }
    return { sent: false, provider: 'skipped' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [email], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    return { sent: res.ok, provider: 'resend' };
  } catch {
    return { sent: false, provider: 'resend' };
  }
}

export function buildFeedbackResolvedEmailHtml(params: {
  examId: string;
  questionNumber: number;
  examTitle?: string | null;
  displayName?: string | null;
}): { subject: string; html: string; text: string } {
  const rawName = String(params.displayName || '').trim();
  const greetingHtml = rawName ? `Chào <strong>${escapeHtml(rawName)}</strong>,` : 'Chào bạn,';
  const greetingText = rawName ? `Chào ${rawName},` : 'Chào bạn,';
  const examLabel = String(params.examTitle || '').trim() || String(params.examId || '').trim();
  const qNum = Number.isFinite(params.questionNumber) ? Math.max(1, Math.floor(params.questionNumber)) : 1;
  const subject = sanitizeEmailSubject(
    `[WordNest] Cảm ơn bạn! Báo lỗi câu ${qNum} (${examLabel}) đã được xử lý`
  );
  const safeExamLabel = escapeHtml(examLabel);
  const appOrigin = escapeHtml(getPublicAppOrigin());

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C221B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #E5DAC8;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:22px 28px;background:#174B46;color:#FFFDF9;">
        <div style="font-size:18px;font-weight:700;">WordNest · Phản hồi học thuật</div>
        <div style="font-size:12px;opacity:0.9;margin-top:3px;">Cảm ơn bạn đã góp sức hoàn thiện kho đề thực chiến</div>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4E4034;">${greetingHtml}</p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#4E4034;">
          Đội ngũ Học thuật WordNest xin chân thành cảm ơn bạn đã gửi báo lỗi cho <strong>Câu ${qNum}</strong> thuộc bộ đề <strong>${safeExamLabel}</strong>.
        </p>
        <div style="margin:0 0 18px;padding:14px 16px;background:#FAF6EE;border:1px solid #E5DAC8;border-radius:12px;font-size:13px;line-height:1.6;color:#4E4034;">
          Báo lỗi của bạn đã được rà soát và đánh dấu <strong>Đã xử lý</strong>. Nhờ những đóng góp tỉ mỉ như của bạn, kho đề TOEIC WordNest ngày càng chính xác hơn cho cộng đồng người học.
        </div>
        <div style="text-align:center;margin-top:20px;">
          <a href="${appOrigin}" style="display:inline-block;padding:12px 24px;background:#174B46;color:#FFFDF9;text-decoration:none;border-radius:12px;font-weight:700;font-size:13px;">Quay lại luyện đề trên WordNest →</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#FAF6EE;border-top:1px solid #ECE3D3;font-size:11px;color:#8C7C6B;text-align:center;">
        © ${COPYRIGHT_YEAR} WordNest · Hỗ trợ: ${SUPPORT_EMAIL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${greetingText}\n\nĐội ngũ Học thuật WordNest xin cảm ơn bạn đã báo lỗi Câu ${qNum} (${examLabel}). Báo lỗi của bạn đã được rà soát và đánh dấu Đã xử lý.\n\nChúc bạn học tập thật hiệu quả cùng WordNest!`;
  return { subject, html, text };
}

export async function sendFeedbackResolvedEmail(params: {
  to: string | null | undefined;
  examId: string;
  questionNumber: number;
  examTitle?: string | null;
  displayName?: string | null;
}): Promise<{ sent: boolean; provider: 'resend' | 'local_dev_preview' | 'skipped' }> {
  const email = String(params.to || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { sent: false, provider: 'skipped' };
  }
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.WORDNEST_EMAIL_FROM || '').trim() || DEFAULT_EMAIL_FROM;
  const { subject, html, text } = buildFeedbackResolvedEmailHtml(params);

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[WordNest Local Feedback Resolved] to=${email} exam=${params.examId} q=${params.questionNumber}`
      );
      return { sent: true, provider: 'local_dev_preview' };
    }
    return { sent: false, provider: 'skipped' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [email], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    return { sent: res.ok, provider: 'resend' };
  } catch {
    return { sent: false, provider: 'resend' };
  }
}
