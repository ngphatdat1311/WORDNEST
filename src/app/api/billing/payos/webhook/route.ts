import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { getClientIp, PRIVATE_NO_STORE_HEADERS } from '@/lib/auth-session.server';
import { captureServerError } from '@/lib/observability.server';
import {
  fulfillPaidOrderOnce,
  getPayosConfig,
  verifyPayosWebhookSignature,
} from '@/lib/payos.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import { parsePayosWebhookAmount } from '@/lib/shared-payos-core';

export const runtime = 'nodejs';

/**
 * Official PayOS v2 Webhook endpoint.
 * - Verifies HMAC-SHA256 signature using PAYOS_CHECKSUM_KEY with constant-time compare.
 * - Handles PayOS's initial webhook URL verification handshake (`orderCode === 123`).
 * - Idempotently fulfills paid orders (`fulfillPaidOrderOnce`) so duplicate deliveries never double-credit!
 */
export async function POST(req: NextRequest) {
  const rl = checkApiRateLimit(API_RATE_LIMITS.payosWebhook, getClientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many webhook requests' },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }
  try {
    const raw = await readRequestTextWithByteLimit(req, 32 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Invalid webhook payload' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let body: {
      code?: string;
      desc?: string;
      success?: boolean;
      data?: Record<string, unknown>;
      signature?: string;
    };
    try {
      body = JSON.parse(raw.text) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON webhook PayOS không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const cfg = getPayosConfig();
    if (!cfg) {
      return NextResponse.json(
        { error: 'PayOS webhook chưa được cấu hình khóa xác thực.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (!body?.data || typeof body.signature !== 'string') {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu hoặc chữ ký PayOS.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const validSig = verifyPayosWebhookSignature(body.data, body.signature, cfg.checksumKey);
    if (!validSig) {
      return NextResponse.json(
        { error: 'Chữ ký PayOS không hợp lệ.' },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const orderCode = String(body.data.orderCode ?? '').trim();
    // PayOS sends a test ping with orderCode=123 when registering the webhook URL in dashboard
    if (orderCode === '123') {
      return NextResponse.json({ ok: true, ping: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    const dataCode = String(body.data.code ?? '').trim();
    const isPaid = body.code === '00' && body.success !== false && dataCode === '00';
    if (!isPaid || !orderCode) {
      return NextResponse.json(
        { ok: true, ignored: true },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const parsedAmount = parsePayosWebhookAmount(body.data);
    const paidAmountVnd = parsedAmount === null ? Number.NaN : parsedAmount;

    const result = await fulfillPaidOrderOnce({
      orderCode,
      providerTxId: body.data.reference ? String(body.data.reference) : null,
      paidAmountVnd,
      actor: 'payos_webhook',
    });

    if (!result.ok) {
      console.warn('[POST /api/billing/payos/webhook] Fulfillment rejected:', {
        orderCode,
        paidAmountVnd,
        error: result.error,
      });
      return NextResponse.json(
        {
          ok: false,
          orderCode,
          error: result.error || 'Không thể xác nhận thanh toán đơn hàng.',
        },
        { status: 422, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        orderCode,
        alreadyPaid: Boolean(result.alreadyPaid),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    captureServerError(err, { route: 'POST /api/billing/payos/webhook' });
    console.error('[POST /api/billing/payos/webhook]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Webhook processing error' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
