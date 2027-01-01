/**
 * WordNest Cloudflare D1 Worker — 5-Minute Cron PayOS Order Reconciliation
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 */

import { writeAuditLogSafe } from '../helpers.ts';
import { ensureCommercialTables } from '../schema.ts';
import { sendOpsTelegramAlert } from '../telegram-alert.ts';
import {
  PAYOS_ORPHAN_NOT_FOUND_GRACE_MS,
  type Env,
} from '../types.ts';
import {
  dispatchWorkerReceiptForOrder,
  getWorkerPayosConfig,
  queryPayosOrderLiveStatusWorker,
  type D1OrderRow,
} from './payos-shared.ts';
import { fulfillPaidOrderAtomicD1 } from './payos-fulfill.ts';


export interface WorkerReconcileOrderResult {
  orderCode: string;
  action: 'fulfilled' | 'already_paid' | 'cancelled' | 'expired' | 'pending_kept' | 'error';
  detail?: string;
}

export interface WorkerReconcileSummary {
  checked: number;
  rescued: number;
  fulfilled: number;
  cancelled: number;
  expired: number;
  pendingKept: number;
  errors: number;
  results: WorkerReconcileOrderResult[];
}

export async function reconcilePendingPayosOrdersWorker(
  env: Env,
  options?: { nowMs?: number; orphanNotFoundGraceMs?: number; maxOrdersPerRun?: number }
): Promise<WorkerReconcileSummary> {
  const payosCfg = getWorkerPayosConfig(env);
  if (!payosCfg || !env.DB || typeof env.DB.prepare !== 'function') {
    return {
      checked: 0,
      rescued: 0,
      fulfilled: 0,
      cancelled: 0,
      expired: 0,
      pendingKept: 0,
      errors: 0,
      results: [],
    };
  }

  await ensureCommercialTables(env.DB);
  const nowMs =
    typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const graceMs = options?.orphanNotFoundGraceMs ?? PAYOS_ORPHAN_NOT_FOUND_GRACE_MS;
  // Default 20 (safe <= 40 subrequests even when all 20 rescue PAID + Resend receipt),
  // hard cap 40 (operators on Workers Free 50-subrequest tier should keep <= 20..24).
  // Guard NaN, Infinity, -Infinity and non-numeric inputs with Number.isFinite.
  const rawMaxOrders = options?.maxOrdersPerRun;
  const maxOrders =
    typeof rawMaxOrders === 'number' && Number.isFinite(rawMaxOrders)
      ? Math.max(1, Math.min(40, Math.floor(rawMaxOrders)))
      : 20;
  const lookbackIso = new Date(nowMs - 48 * 60 * 60 * 1000).toISOString();

  // Fair 2-bucket selection (anti-starvation + round-robin):
  //  1) Fresh bucket (up to ceil(maxOrders / 2)): newest pending orders first (`created_at DESC`)
  //     so active buyers are rescued immediately on the very next 5-minute tick, never stuck behind
  //     old abandoned PENDING orders.
  //  2) Round-robin bucket (remaining slots): least-recently-checked older pending orders
  //     (`updated_at ASC, created_at ASC`). Touching `updated_at` on orders that remain `pending`
  //     rotates them fairly to the back of the queue without ever expiring them on retries/errors.
  const freshLimit = Math.ceil(maxOrders / 2);
  const { results: freshRows } = await env.DB.prepare(
    `SELECT * FROM orders
      WHERE status = 'pending'
        AND payment_provider = 'payos'
        AND created_at >= ?
      ORDER BY created_at DESC
      LIMIT ?`
  )
    .bind(lookbackIso, freshLimit)
    .all<D1OrderRow>();

  const selected: D1OrderRow[] = [...freshRows];
  const seenIds = new Set(freshRows.map((r) => r.id));

  if (selected.length < maxOrders) {
    const { results: agingRows } = await env.DB.prepare(
      `SELECT * FROM orders
        WHERE status = 'pending'
          AND payment_provider = 'payos'
          AND created_at >= ?
        ORDER BY updated_at ASC, created_at ASC
        LIMIT ?`
    )
      .bind(lookbackIso, maxOrders)
      .all<D1OrderRow>();

    for (const row of agingRows) {
      if (selected.length >= maxOrders) break;
      if (!seenIds.has(row.id)) {
        seenIds.add(row.id);
        selected.push(row);
      }
    }
  }

  const summary: WorkerReconcileSummary = {
    checked: selected.length,
    rescued: 0,
    fulfilled: 0,
    cancelled: 0,
    expired: 0,
    pendingKept: 0,
    errors: 0,
    results: [],
  };
  const payosConnectionErrorOrders: string[] = [];
  let lastPayosConnectionError = '';

  for (const ord of selected) {
    try {
      const live = await queryPayosOrderLiveStatusWorker(payosCfg, ord.order_code);

    if (live.kind === 'PAID') {
      const fulfilled = await fulfillPaidOrderAtomicD1(env.DB, {
        orderCode: ord.order_code,
        providerTxId: live.providerTxId,
        paidAmountVnd: live.amountPaid,
        actor: 'worker_reconcile_cron',
        nowMs,
      });
      if (fulfilled.ok && !fulfilled.alreadyPaid) {
        summary.rescued += 1;
        summary.fulfilled += 1;
        summary.results.push({ orderCode: ord.order_code, action: 'fulfilled' });
        await dispatchWorkerReceiptForOrder(env, ord.order_code, live.amountPaid ?? 0);
      } else if (fulfilled.ok && fulfilled.alreadyPaid) {
        summary.results.push({ orderCode: ord.order_code, action: 'already_paid' });
      } else if (!fulfilled.ok) {
        summary.errors += 1;
        summary.results.push({
          orderCode: ord.order_code,
          action: 'error',
          detail: fulfilled.reason || fulfilled.error,
        });
        await env.DB.prepare(
          `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.id)
          .run();
        await writeAuditLogSafe(
          env.DB,
          'worker_reconcile_cron',
          'payos_cron_fulfill_rejected',
          ord.order_code,
          `Cron đối soát đơn #${ord.order_code} bị từ chối (${fulfilled.reason}): ${fulfilled.error || ''}`
        );
        void sendOpsTelegramAlert(env, {
          level: 'critical',
          title: 'PayOS Cron từ chối kích hoạt đơn',
          details: `Đơn #${ord.order_code} (${fulfilled.reason || 'rejected'}): ${fulfilled.error || 'Không rõ lý do'}`,
        });
      }
      continue;
    }

    if (live.kind === 'CANCELLED' || live.kind === 'EXPIRED') {
      const nextStatus = live.kind === 'CANCELLED' ? 'cancelled' : 'expired';
      const updateRes = await env.DB.prepare(
        `UPDATE orders SET status = ?, updated_at = ? WHERE order_code = ? AND status = 'pending'`
      )
        .bind(nextStatus, nowIso, ord.order_code)
        .run();
      if (Number(updateRes.meta?.changes ?? 0) === 1) {
        if (nextStatus === 'cancelled') {
          summary.cancelled += 1;
          summary.results.push({ orderCode: ord.order_code, action: 'cancelled' });
        } else {
          summary.expired += 1;
          summary.results.push({ orderCode: ord.order_code, action: 'expired' });
        }
      }
      continue;
    }

    if (live.kind === 'NOT_FOUND') {
      // ONLY expire a Write-Ahead orphan when PayOS explicitly confirms NOT_FOUND
      // AND the order is older than the safe grace window (default 15 minutes).
      const createdMs = Date.parse(ord.created_at);
      if (Number.isFinite(createdMs) && nowMs - createdMs >= graceMs) {
        const updateRes = await env.DB.prepare(
          `UPDATE orders SET status = 'expired', updated_at = ? WHERE order_code = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.order_code)
          .run();
        if (Number(updateRes.meta?.changes ?? 0) === 1) {
          summary.expired += 1;
          summary.results.push({
            orderCode: ord.order_code,
            action: 'expired',
            detail: 'orphan_not_found',
          });
          await writeAuditLogSafe(
            env.DB,
            'worker_reconcile_cron',
            'payos_orphan_expired',
            ord.order_code,
            `Đơn Write-Ahead #${ord.order_code} quá ${Math.round(graceMs / 60_000)} phút và PayOS xác nhận NOT_FOUND -> chuyển expired.`
          );
        }
      } else {
        await env.DB.prepare(
          `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
        )
          .bind(nowIso, ord.id)
          .run();
        summary.pendingKept += 1;
        summary.results.push({
          orderCode: ord.order_code,
          action: 'pending_kept',
          detail: 'fresh_not_found',
        });
      }
      continue;
    }

    // PENDING / PROCESSING / UNDERPAID / NETWORK_ERROR / API_ERROR:
    // NEVER mark expired! Rotate `updated_at` so round-robin stays fair on subsequent ticks.
    await env.DB.prepare(
      `UPDATE orders SET updated_at = ? WHERE id = ? AND status = 'pending'`
    )
      .bind(nowIso, ord.id)
      .run();
    if (live.kind === 'NETWORK_ERROR' || live.kind === 'API_ERROR') {
      summary.errors += 1;
      payosConnectionErrorOrders.push(ord.order_code);
      lastPayosConnectionError = live.kind;
      summary.results.push({
        orderCode: ord.order_code,
        action: 'error',
        detail: live.kind,
      });
    } else {
      summary.results.push({
        orderCode: ord.order_code,
        action: 'pending_kept',
        detail: live.kind,
      });
    }
    summary.pendingKept += 1;
    } catch (err) {
      const errName = err instanceof Error ? err.name : 'UnknownError';
      summary.errors += 1;
      payosConnectionErrorOrders.push(ord.order_code);
      lastPayosConnectionError = errName;
      summary.results.push({
        orderCode: ord.order_code,
        action: 'error',
        detail: errName,
      });
    }
  }

  if (payosConnectionErrorOrders.length > 0) {
    const sampleCodes = payosConnectionErrorOrders
      .slice(0, 5)
      .map((code) => `#${code}`)
      .join(', ');
    void sendOpsTelegramAlert(env, {
      level: 'warn',
      title: 'Lỗi kết nối PayOS khi đối soát Cron',
      details: `${payosConnectionErrorOrders.length} đơn gặp lỗi (${lastPayosConnectionError}): ${sampleCodes}`,
    });
  }

  // BILL-004: Expire stale pending PayOS orders older than 72h so users are never permanently locked
  // out of single-use coupons via idx_orders_pending_user_coupon (409 COUPON_ORDER_PENDING).
  try {
    const staleCutoffIso = new Date(nowMs - 72 * 60 * 60 * 1000).toISOString();
    const staleRes = await env.DB.prepare(
      `UPDATE orders
         SET status = 'expired', updated_at = ?
       WHERE status = 'pending'
         AND payment_provider = 'payos'
         AND created_at < ?`
    )
      .bind(nowIso, staleCutoffIso)
      .run();
    const expiredCount = Number(staleRes?.meta?.changes || 0);
    if (expiredCount > 0) {
      summary.expired += expiredCount;
    }
  } catch {
    // Non-fatal cleanup
  }

  return summary;
}

