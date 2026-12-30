import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import {
  type AiQuotaConfig,
  getAdminTelemetrySummary,
  saveAiQuotaConfig,
} from '@/lib/telemetry.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const MAX_QUOTA_BODY_BYTES = 8 * 1024;

export async function GET(request: NextRequest) {
  const auth = await requireAdminScope(request, ['sys_ops', 'billing_ops']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const summary = await getAdminTelemetrySummary();
    return NextResponse.json(summary, {
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể đọc thống kê token & dung lượng DB.');
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminScope(request, 'sys_ops');
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rawBody = await readRequestTextWithByteLimit(request, MAX_QUOTA_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu cấu hình hạn mức không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: Partial<AiQuotaConfig> | null = null;
    try {
      body = JSON.parse(rawBody.text) as Partial<AiQuotaConfig>;
    } catch {
      body = null;
    }
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu cấu hình hạn mức.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    await saveAiQuotaConfig(
      {
        dailyTokenLimit: body.dailyTokenLimit,
        dailyRequestLimit: body.dailyRequestLimit,
        perUserDailyTokenLimit: body.perUserDailyTokenLimit,
        perUserDailyRequestLimit: body.perUserDailyRequestLimit,
        warnThresholdPct: body.warnThresholdPct,
        enforceBlocking: false,
      },
      auth.user.username
    );
    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_ai_quota_update',
      target: 'ai_quota_config',
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Cập nhật ngưỡng cảnh báo AI (dailyTokens=${body.dailyTokenLimit ?? '-'}, dailyReq=${body.dailyRequestLimit ?? '-'}, warn=${body.warnThresholdPct ?? '-'}%).`,
      }),
    });

    const summary = await getAdminTelemetrySummary();
    return NextResponse.json(
      { ok: true, telemetry: summary },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể lưu cấu hình hạn mức AI.');
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
