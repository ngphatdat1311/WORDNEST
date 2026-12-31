import { getQuotaPeriodKeysCore } from '../../../src/lib/shared-entitlements-core.ts';
import {
  getWorkerPayosConfig,
  reconcilePendingPayosOrdersWorker,
} from './payos-routes.ts';
import {
  ensureAdminIdempotencyTable,
  ensureAiUsageTable,
  ensureAppSettingsTable,
  ensureChatTables,
  ensureCommercialTables,
  ensureExamAiCacheTable,
  ensureSecurityStateTables,
} from './schema.ts';
import type { Env } from './types.ts';

async function cleanupExpiredSecurityRows(
  env: Env
): Promise<{ ok: boolean; errorName?: string }> {
  if (!env.DB || typeof env.DB.prepare !== 'function') return { ok: true };
  try {
    await Promise.all([
      ensureSecurityStateTables(env.DB),
      ensureCommercialTables(env.DB),
      ensureAiUsageTable(env.DB),
      ensureAdminIdempotencyTable(env.DB),
      ensureChatTables(env.DB),
    ]);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const otpCutoffIso = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
    const dedupCutoffIso = new Date(nowMs - 48 * 60 * 60 * 1000).toISOString();
    const thirtyDaysIso = new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();
    const ninetyDaysIso = new Date(nowMs - 90 * 24 * 60 * 60 * 1000).toISOString();
    const auditCutoffIso = new Date(nowMs - 180 * 24 * 60 * 60 * 1000).toISOString();
    // 400-day (~13 months) cutoff using UTC+7 YYYY-MM key: safely prunes both YYYY-MM and YYYY-MM-DD keys older than 400 days.
    const { monthKey: quotaMonthCutoffKey } = getQuotaPeriodKeysCore(
      new Date(nowMs - 400 * 24 * 60 * 60 * 1000)
    );
    await env.DB.batch([
      env.DB.prepare('DELETE FROM used_totp_codes WHERE expires_at <= ?').bind(nowIso),
      env.DB.prepare('DELETE FROM rate_limit_counters WHERE reset_at <= ?').bind(nowMs),
      env.DB.prepare('DELETE FROM email_otps WHERE created_at <= ?').bind(otpCutoffIso),
      env.DB.prepare('DELETE FROM quota_turn_dedup WHERE created_at <= ?').bind(dedupCutoffIso),
      env.DB.prepare('DELETE FROM quota_counters WHERE period_key < ?').bind(quotaMonthCutoffKey),
      env.DB.prepare('DELETE FROM ai_usage_logs WHERE created_at <= ?').bind(ninetyDaysIso),
      env.DB.prepare('DELETE FROM user_devices WHERE last_active_at <= ?').bind(ninetyDaysIso),
      env.DB.prepare('DELETE FROM user_devices WHERE revoked_at IS NOT NULL AND revoked_at <= ?').bind(
        ninetyDaysIso
      ),
      env.DB
        .prepare(
          "DELETE FROM chat_friend_requests WHERE status IN ('declined', 'cancelled') AND updated_at <= ?"
        )
        .bind(ninetyDaysIso),
      env.DB.prepare('DELETE FROM audit_logs WHERE created_at <= ?').bind(auditCutoffIso),
      env.DB.prepare('DELETE FROM admin_idempotency_keys WHERE expires_at <= ?').bind(nowIso),
    ]);
    try {
      await ensureExamAiCacheTable(env.DB);
      await env.DB.prepare('DELETE FROM exam_ai_cache WHERE updated_at <= ?')
        .bind(thirtyDaysIso)
        .run();
    } catch {
      // Non-fatal 30-day TTL cleanup for exam_ai_cache
    }
    return { ok: true };
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    // Log error class only — never raw SQL/secret strings
    console.error('[wordnest-d1-api cron] cleanupExpiredSecurityRows error:', errorName);
    return { ok: false, errorName };
  }
}

async function recordCronHeartbeat(
  env: Env,
  payload: {
    cronExpr: string;
    status: 'ok' | 'degraded' | 'error';
    detail?: string;
    cleanupError?: string;
  }
): Promise<void> {
  if (!env.DB || typeof env.DB.prepare !== 'function') return;
  try {
    await ensureAppSettingsTable(env.DB);
    const nowIso = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ('cron_last_run', ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at`
    )
      .bind(JSON.stringify({ ...payload, ranAt: nowIso }), nowIso)
      .run();
  } catch {
    // Non-fatal heartbeat write
  }
}

export async function handleScheduled(event: unknown, env: Env): Promise<void> {
  const cleanupResult = await cleanupExpiredSecurityRows(env);
  const cleanupExtra = cleanupResult.ok ? {} : { cleanupError: cleanupResult.errorName };
  const okOrDegraded: 'ok' | 'degraded' = cleanupResult.ok ? 'ok' : 'degraded';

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
      await recordCronHeartbeat(env, {
        cronExpr,
        status: okOrDegraded,
        detail: `checked=${summary.checked},rescued=${summary.rescued},errors=${summary.errors}`,
        ...cleanupExtra,
      });
    } catch (err) {
      console.error(
        `[wordnest-d1-api cron:${cronExpr}] Direct Worker PayOS reconcile error: ${err instanceof Error ? err.name : 'UnknownError'}`
      );
      await recordCronHeartbeat(env, {
        cronExpr,
        status: 'error',
        detail: err instanceof Error ? err.name : 'UnknownError',
        ...cleanupExtra,
      });
    }
    return;
  }

  // Backward-compatible fallback: delegate to external Next.js reconcile URL when configured
  const rawDirectUrl = String(env.APP_RECONCILE_URL || '').trim();
  const rawOrigin = String(env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
  const candidateUrl = rawDirectUrl || (rawOrigin ? `${rawOrigin}/api/billing/reconcile` : '');
  const cronSecret = String(env.CRON_SECRET || '').trim();
  if (!candidateUrl || !cronSecret) {
    await recordCronHeartbeat(env, {
      cronExpr,
      status: okOrDegraded,
      detail: 'cleanup_only',
      ...cleanupExtra,
    });
    return;
  }
  let targetUrl: string;
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      await recordCronHeartbeat(env, {
        cronExpr,
        status: 'error',
        detail: 'invalid_reconcile_url',
        ...cleanupExtra,
      });
      return;
    }
    targetUrl = parsed.toString();
  } catch {
    console.error('[wordnest-d1-api cron] Invalid reconcile URL configured');
    await recordCronHeartbeat(env, {
      cronExpr,
      status: 'error',
      detail: 'invalid_reconcile_url',
      ...cleanupExtra,
    });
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
      signal: AbortSignal.timeout(20_000),
    });
    const snippet = (await res.text().catch(() => '')).slice(0, 200);
    if (!res.ok) {
      console.error(
        `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile failed HTTP ${res.status}: ${snippet}`
      );
      await recordCronHeartbeat(env, {
        cronExpr,
        status: 'error',
        detail: `fallback_http_${res.status}`,
        ...cleanupExtra,
      });
      return;
    }
    console.log(`[wordnest-d1-api cron:${cronExpr}] PayOS reconcile OK: ${snippet}`);
    await recordCronHeartbeat(env, {
      cronExpr,
      status: okOrDegraded,
      detail: 'fallback_reconcile_ok',
      ...cleanupExtra,
    });
  } catch (err) {
    console.error(
      `[wordnest-d1-api cron:${cronExpr}] PayOS reconcile error: ${err instanceof Error ? err.name : 'UnknownError'}`
    );
    await recordCronHeartbeat(env, {
      cronExpr,
      status: 'error',
      detail: err instanceof Error ? err.name : 'UnknownError',
      ...cleanupExtra,
    });
  }
}
