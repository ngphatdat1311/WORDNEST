import {
  getWorkerPayosConfig,
  reconcilePendingPayosOrdersWorker,
} from './payos-routes.ts';
import { ensureSecurityStateTables } from './schema.ts';
import type { Env } from './types.ts';

async function cleanupExpiredSecurityRows(env: Env): Promise<void> {
  if (!env.DB || typeof env.DB.prepare !== 'function') return;
  try {
    await ensureSecurityStateTables(env.DB);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM used_totp_codes WHERE expires_at <= ?').bind(nowIso),
      env.DB.prepare('DELETE FROM rate_limit_counters WHERE reset_at <= ?').bind(nowMs),
    ]);
  } catch {
    // Non-fatal cron cleanup
  }
}

export async function handleScheduled(event: unknown, env: Env): Promise<void> {
  await cleanupExpiredSecurityRows(env);

  const cronExpr =
    typeof event === 'object' && event !== null && 'cron' in event
      ? String((event as { cron?: unknown }).cron || '*/5 * * * *')
      : '*/5 * * * *';

  // Primary path (Phase 2): Direct Worker PayOS reconciliation against D1 when PayOS secrets are configured
  if (getWorkerPayosConfig(env) && env.DB && typeof env.DB.prepare === 'function') {
    try {
      const summary = await reconcilePendingPayosOrdersWorker(env);
      console.log(
        `[wordnest-d1-api cron:${cronExpr}] Direct Worker PayOS reconcile OK: ${JSON.stringify(summary)}`
      );
    } catch (err) {
      console.error(
        `[wordnest-d1-api cron:${cronExpr}] Direct Worker PayOS reconcile error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    return;
  }

  // Backward-compatible fallback: delegate to external Next.js reconcile URL when configured
  const rawDirectUrl = String(env.APP_RECONCILE_URL || '').trim();
  const rawOrigin = String(env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
  const candidateUrl = rawDirectUrl || (rawOrigin ? `${rawOrigin}/api/billing/reconcile` : '');
  const cronSecret = String(env.CRON_SECRET || '').trim();
  if (!candidateUrl || !cronSecret) {
    return;
  }
  let targetUrl: string;
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
    targetUrl = parsed.toString();
  } catch {
    console.error('[wordnest-d1-api cron] Invalid reconcile URL configured');
    return;
  }

  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'X-WordNest-Cron-Secret': cronSecret,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    const snippet = (await res.text().catch(() => '')).slice(0, 200);
    if (!res.ok) {
      console.error(
        `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile failed HTTP ${res.status}: ${snippet}`
      );
      return;
    }
    console.log(`[wordnest-d1-api cron:${cronExpr}] PayOS reconcile OK: ${snippet}`);
  } catch (err) {
    console.error(
      `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile error: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
