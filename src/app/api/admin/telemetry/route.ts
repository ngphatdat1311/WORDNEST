import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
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
  const auth = await requireAdminUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const summary = await getAdminTelemetrySummary();
    return NextResponse.json(summary, {
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể đọc thống kê token & dung lượng DB.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminUser(request);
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

    const summary = await getAdminTelemetrySummary();
    return NextResponse.json(
      { ok: true, telemetry: summary },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể lưu cấu hình hạn mức AI.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
