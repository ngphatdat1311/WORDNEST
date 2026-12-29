import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { formatAdminAuditDetail } from '@/lib/admin-rbac';
import { dbRecordAuditEvent, getStorageMode } from '@/lib/auth-db.server';
import { getD1Config } from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { commercialReconcilePendingOrdersWorker } from '@/lib/commercial-db.server';
import { reconcilePendingPayosOrders } from '@/lib/payos.server';

export const runtime = 'nodejs';

function hasValidCronSecret(req: NextRequest): boolean {
  const expected = (process.env.WORDNEST_CRON_SECRET || '').trim();
  const provided = (req.headers.get('x-wordnest-cron-secret') || '').trim();
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * 5-Minute Reconciliation Endpoint:
 * Callable either by a Cloudflare Cron Trigger (`X-WordNest-Cron-Secret`) or by Admin (`billing_ops`).
 */
export async function POST(req: NextRequest) {
  let adminActor: string | null = null;
  if (!hasValidCronSecret(req)) {
    const auth = await requireAdminScope(req, 'billing_ops');
    if (auth.errorResponse) return auth.errorResponse;
    adminActor = auth.user.username;
  }

  try {
    const useWorkerReconcile = getStorageMode() === 'cloudflare_d1' && Boolean(getD1Config());
    const stats = useWorkerReconcile
      ? await commercialReconcilePendingOrdersWorker()
      : await reconcilePendingPayosOrders();
    if (adminActor) {
      await dbRecordAuditEvent({
        actor: adminActor,
        action: 'admin_billing_reconcile',
        target: 'payos_orders',
        detail: formatAdminAuditDetail({
          result: 'ok',
          summary: `Đối soát PayOS thủ công (checked=${stats.checked}, rescued=${stats.rescued}, expired=${stats.expired}).`,
        }),
      });
    }
    return NextResponse.json({ ok: true, ...stats }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[POST /api/billing/reconcile]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { ok: false, error: 'Lỗi khi đối soát đơn hàng treo.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
