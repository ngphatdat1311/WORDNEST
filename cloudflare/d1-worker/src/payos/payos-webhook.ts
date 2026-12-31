/**
 * WordNest Cloudflare D1 Worker — Official PayOS v2 HTTPS Webhook Handler
 * Preserves constant-time HMAC-SHA256 verification and MEDIUM-5 (never auto-revives expired/cancelled orders).
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 */

import {
  classifyPayosWebhookPayload,
  verifyPayosWebhookSignatureWeb,
} from '../../../../src/lib/shared-payos-core.ts';
import {
  checkRateLimitPersistent,
  getClientIp,
  jsonResponse,
  recordRateFailurePersistent,
  writeAuditLogSafe,
} from '../helpers.ts';
import {
  MAX_PAYOS_WEBHOOK_BYTES,
  MAX_WEBHOOK_PAYOS_PER_WINDOW,
  WEBHOOK_PAYOS_WINDOW_MS,
  type Env,
  type ExecutionContext,
} from '../types.ts';
import {
  dispatchWorkerReceiptForOrder,
  getWorkerPayosConfig,
  readRequestTextWithLimit,
} from './payos-shared.ts';
import { fulfillPaidOrderAtomicD1 } from './payos-fulfill.ts';

export async function handlePayosWebhookRoute(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const ip = getClientIp(request);
  const rlKey = `webhook-payos::${ip}`;
  const rl = await checkRateLimitPersistent(env.DB, rlKey, MAX_WEBHOOK_PAYOS_PER_WINDOW);
  if (!rl.allowed) {
    return jsonResponse(
      { ok: false, error: 'Too many webhook requests' },
      429,
      { 'Retry-After': String(rl.retryAfterSec || 60) }
    );
  }
  await recordRateFailurePersistent(env.DB, rlKey, WEBHOOK_PAYOS_WINDOW_MS);

  const payosCfg = getWorkerPayosConfig(env);
  if (!payosCfg) {
    return jsonResponse(
      { ok: false, error: 'PayOS webhook chưa được cấu hình khóa xác thực.' },
      503
    );
  }

  const rawBody = await readRequestTextWithLimit(request, MAX_PAYOS_WEBHOOK_BYTES);
  if (!rawBody.ok) {
    return jsonResponse({ ok: false, error: rawBody.error }, rawBody.status);
  }

  let body: {
    code?: unknown;
    desc?: unknown;
    success?: unknown;
    data?: Record<string, unknown>;
    signature?: unknown;
  };
  try {
    body = JSON.parse(rawBody.text) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'Payload webhook JSON không hợp lệ.' }, 400);
  }

  if (
    !body ||
    typeof body !== 'object' ||
    !body.data ||
    typeof body.data !== 'object' ||
    Array.isArray(body.data) ||
    typeof body.signature !== 'string'
  ) {
    return jsonResponse({ ok: false, error: 'Thiếu dữ liệu hoặc chữ ký PayOS.' }, 400);
  }

  // Verify HMAC-SHA256 on the raw untouched `body.data` object BEFORE classifying or parsing any field.
  const validSig = await verifyPayosWebhookSignatureWeb(
    body.data,
    body.signature,
    payosCfg.checksumKey
  );
  if (!validSig) {
    return jsonResponse({ ok: false, error: 'Chữ ký PayOS không hợp lệ.' }, 401);
  }

  // Webhook schema strictly reads `body.data.amount` (via `parsePayosWebhookAmount`, no fallback to `amountPaid`).
  const action = classifyPayosWebhookPayload(body);
  if (action.kind === 'ping') {
    return jsonResponse({ ok: true, ping: true });
  }
  if (action.kind === 'ignored') {
    return jsonResponse({ ok: true, ignored: true, reason: action.reason });
  }

  // Fail-closed: reject missing, malformed, or non-positive `data.amount`
  if (!Number.isFinite(action.paidAmountVnd) || action.paidAmountVnd <= 0) {
    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        'worker_payos_webhook',
        'payos_webhook_invalid_amount',
        action.orderCode,
        `Webhook PayOS đơn #${action.orderCode} có số tiền không hợp lệ (${String(body.data.amount)}).`
      )
    );
    return jsonResponse(
      {
        ok: false,
        orderCode: action.orderCode,
        error: 'Số tiền trong webhook PayOS không hợp lệ.',
      },
      422
    );
  }

  const result = await fulfillPaidOrderAtomicD1(env.DB, {
    orderCode: action.orderCode,
    providerTxId: action.providerTxId,
    paidAmountVnd: action.paidAmountVnd,
    actor: 'worker_payos_webhook',
  });

  if (!result.ok) {
    ctx.waitUntil(
      writeAuditLogSafe(
        env.DB,
        'worker_payos_webhook',
        'payos_webhook_rejected',
        action.orderCode,
        `Từ chối webhook PayOS đơn #${action.orderCode} (${result.reason}): ${result.error || ''}`
      )
    );
    return jsonResponse(
      {
        ok: false,
        orderCode: action.orderCode,
        reason: result.reason,
        error: result.error || 'Không thể xác nhận thanh toán đơn hàng.',
      },
      422
    );
  }

  if (!result.alreadyPaid) {
    ctx.waitUntil(dispatchWorkerReceiptForOrder(env, action.orderCode, action.paidAmountVnd));
  }

  return jsonResponse({
    ok: true,
    orderCode: action.orderCode,
    alreadyPaid: Boolean(result.alreadyPaid),
  });
}

