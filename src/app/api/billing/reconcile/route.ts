import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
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
 * Callable either by a Cloudflare Cron Trigger (`X-WordNest-Cron-Secret`) or by Admin manually.
 */
export async function POST(req: NextRequest) {
  if (!hasValidCronSecret(req)) {
    const auth = await requireAdminUser(req);
    if (auth.errorResponse) return auth.errorResponse;
  }

  try {
    const stats = await reconcilePendingPayosOrders();
    return NextResponse.json({ ok: true, ...stats }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error('[POST /api/billing/reconcile]', err);
    return NextResponse.json(
      { ok: false, error: 'Lỗi khi đối soát đơn hàng treo.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
