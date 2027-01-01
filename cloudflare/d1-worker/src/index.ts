/**
 * WordNest Cloudflare Worker + D1 Database & Public Cloud Gateway (Modular Router Entrypoint)
 * - Free tier: 5GB SQLite storage, 5M reads/day, 100k writes/day, never pauses.
 * - Dual-access security model:
 *   1. Server-to-server / Admin API (`/api/*`): protected by `X-WordNest-Worker-Secret`
 *      OR verified Admin Bearer JWT (`Authorization: Bearer <token>` with `role === 'admin'`).
 *   2. Zero-Secret Public Cloud Gateway (`/public/*`) for packaged Desktop Apps (Mac/Win/Linux):
 *      - `POST /public/auth/login` & `POST /public/auth/verify-2fa`: verifies password + Admin TOTP 2FA,
 *        mints HMAC-SHA256 signed session token (signed with `env.WORKER_SECRET` which NEVER leaves Cloudflare).
 *      - `GET /public/auth/me`: validates Bearer session token against live D1 user status & password version (`pv`).
 *      - `GET / PUT /public/progress`: strictly scoped to authenticated `user.id`.
 *      - `POST /public/ai/gemini`: authenticated streaming Gemini proxy rotating shared D1 `ai_keys`
 *        entirely server-side (Gemini API keys NEVER leave Cloudflare).
 *      - `POST /public/ai/usage`: authenticated token telemetry ingestion with server-side UUID.
 */

import { MAX_ACTIVE_DEVICES_PER_USER } from '../../../src/lib/shared-auth-core.ts';
import {
  applyMaintenanceEnvOverride,
  buildMaintenanceJsonResponse,
  DEFAULT_MAINTENANCE_CONFIG,
  isMaintenanceActiveNow,
  isWorkerPublicMaintenanceAllowlisted,
  normalizeMaintenanceConfig,
  parseMaintenanceEnvOverride,
  type MaintenanceConfig,
} from '../../../src/lib/maintenance-mode.ts';
import { handleAdminRoutes } from './admin-routes.ts';
import { handleAdminAiRoutes } from './ai-routes.ts';
import { handleInternalAssetRoutes, handlePublicAssetRoutes } from './asset-routes.ts';
import { handlePublicChatRoutes, handleServerChatRoutes } from './chat-routes.ts';
import { handleCommercialRoutes } from './commercial-routes.ts';
import { handleScheduled } from './cron.ts';
import {
  authenticateBearerUser,
  authorizeAdminRequest,
  jsonResponse,
  resetInMemorySecurityCaches,
} from './helpers.ts';
import { handlePayosWebhookRoute } from './payos-routes.ts';
import { handlePublicRoutes } from './public-routes.ts';
import { ensureAppSettingsTable, ensureSchema } from './schema.ts';
import {
  handlePublicTeacherRoutes,
  handleTeacherAdminRoutes,
} from './teacher-routes.ts';
import type { Env, ExecutionContext } from './types.ts';

export { ensureSchema, resetInMemorySecurityCaches };

const WORKER_MAINTENANCE_CACHE_TTL_MS = 5_000;
let workerMaintenanceCache: { config: MaintenanceConfig; expiresAt: number } | null = null;
let appSettingsTableEnsured = false;

export function resetWorkerMaintenanceCache(): void {
  workerMaintenanceCache = null;
  appSettingsTableEnsured = false;
}

async function resolveWorkerMaintenanceConfig(env: Env): Promise<MaintenanceConfig> {
  // Fast-path emergency env kill-switch (0ms, no DB roundtrip needed)
  if (parseMaintenanceEnvOverride(env)) {
    return applyMaintenanceEnvOverride(DEFAULT_MAINTENANCE_CONFIG, env);
  }

  const now = Date.now();
  if (workerMaintenanceCache && now < workerMaintenanceCache.expiresAt) {
    return workerMaintenanceCache.config;
  }

  let resolved: MaintenanceConfig = { ...DEFAULT_MAINTENANCE_CONFIG };
  try {
    if (!appSettingsTableEnsured) {
      await ensureAppSettingsTable(env.DB);
      appSettingsTableEnsured = true;
    }
    const row = await env.DB.prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .bind('system_config_v1')
      .first<{ value_json?: string }>();
    if (row?.value_json) {
      const parsed = JSON.parse(String(row.value_json)) as { maintenanceMode?: unknown };
      if (parsed?.maintenanceMode) {
        resolved = normalizeMaintenanceConfig(parsed.maintenanceMode, DEFAULT_MAINTENANCE_CONFIG);
      }
    }
  } catch {
    appSettingsTableEnsured = false;
    // Keep safe defaults if app_settings lookup fails transiently
  }

  workerMaintenanceCache = {
    config: resolved,
    expiresAt: now + WORKER_MAINTENANCE_CACHE_TTL_MS,
  };
  return resolved;
}

function attachRequestId(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  if (!headers.has('X-Request-Id')) {
    headers.set('X-Request-Id', requestId);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const requestId =
      request.headers.get('x-request-id')?.trim().slice(0, 64) ||
      request.headers.get('cf-ray')?.trim().slice(0, 64) ||
      crypto.randomUUID();

    try {
      const response = await dispatchWorkerRequest(request, url, env, ctx, requestId);
      return attachRequestId(response, requestId);
    } catch (err) {
      console.error(
        JSON.stringify({
          level: 'error',
          requestId,
          method: request.method,
          path: url.pathname,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        })
      );
      return attachRequestId(jsonResponse({ error: 'Internal D1 Worker error' }, 500), requestId);
    }
  },

  async scheduled(event: unknown, env: Env): Promise<void> {
    return handleScheduled(event, env);
  },
};

async function dispatchWorkerRequest(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
  requestId: string
): Promise<Response> {

    // ═══ 0. PUBLIC HEALTH CHECK (with lightweight D1 probe — zero secrets leaked) ═══
    if (request.method === 'GET' && url.pathname === '/health') {
      try {
        await env.DB.prepare('SELECT 1 AS ok').first();
      } catch {
        return jsonResponse(
          {
            ok: false,
            engine: 'cloudflare-d1',
            db: 'unreachable',
          },
          503
        );
      }
      return jsonResponse({
        ok: true,
        engine: 'cloudflare-d1',
        db: 'ok',
        r2Bound: Boolean(env.EXAM_ASSETS),
        cloudGateway: true,
        maxActiveDevices: MAX_ACTIVE_DEVICES_PER_USER,
      });
    }

    if (!env.WORKER_SECRET) {
      return jsonResponse({ error: 'Worker secret is not configured.' }, 500);
    }

    // ═══ 0.5. PUBLIC PAYOS v2 HTTPS WEBHOOK (`/webhooks/payos`) — HMAC-SHA256 VERIFIED ═══
    if (request.method === 'POST' && url.pathname === '/webhooks/payos') {
      try {
        return await handlePayosWebhookRoute(request, env, ctx);
      } catch (err) {
        // Log only error class name — never raw error messages or payload details that could contain secrets
        console.error(
          '[POST /webhooks/payos] Unexpected error:',
          err instanceof Error ? err.name : 'UnknownError'
        );
        return jsonResponse({ ok: false, error: 'Webhook processing error' }, 500);
      }
    }

    // ═══ 1. ZERO-SECRET PUBLIC CLOUD GATEWAY (`/public/*`) FOR PACKAGED DESKTOP APPS ═══
    if (url.pathname.startsWith('/public/')) {
      if (!isWorkerPublicMaintenanceAllowlisted(url.pathname)) {
        const maintConfig = await resolveWorkerMaintenanceConfig(env);
        if (isMaintenanceActiveNow(maintConfig)) {
          // Allow verified Admin Bearer sessions to bypass maintenance on public routes
          const authHeader = request.headers.get('authorization') || '';
          let isAdminBypass = false;
          if (authHeader.toLowerCase().startsWith('bearer ')) {
            const bearerCheck = await authenticateBearerUser(request, env);
            if (bearerCheck.ok && bearerCheck.user.role === 'admin') {
              isAdminBypass = true;
            }
          }
          if (!isAdminBypass) {
            return buildMaintenanceJsonResponse(maintConfig);
          }
        }
      }
      const assetRes = await handlePublicAssetRoutes(request, url, env);
      if (assetRes) return assetRes;
      const publicTeacherRes = await handlePublicTeacherRoutes(request, url, env);
      if (publicTeacherRes) return publicTeacherRes;
      const publicChatRes = await handlePublicChatRoutes(request, url, env);
      if (publicChatRes) return publicChatRes;
      return handlePublicRoutes(request, url, env, ctx);
    }

    // ═══ 2. ADMIN / SERVER-TO-SERVER API (`/api/*`) — SECRET OR ADMIN BEARER TOKEN ═══
    const adminAuth = await authorizeAdminRequest(request, env);
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error }, adminAuth.status);
    }

    if (request.method === 'PUT' && url.pathname === '/api/admin/settings/system_config_v1') {
      workerMaintenanceCache = null;
    }

    try {
      const internalAssetRes = await handleInternalAssetRoutes(request, url, env, adminAuth);
      if (internalAssetRes) return internalAssetRes;

      const commercialRes = await handleCommercialRoutes(request, url, env, adminAuth);
      if (commercialRes) return commercialRes;

      const teacherRes = await handleTeacherAdminRoutes(request, url, env, adminAuth);
      if (teacherRes) return teacherRes;

      const chatRes = await handleServerChatRoutes(request, url, env, adminAuth);
      if (chatRes) return chatRes;

      const aiAdminRes = await handleAdminAiRoutes(request, url, env, adminAuth);
      if (aiAdminRes) return aiAdminRes;

      const adminRes = await handleAdminRoutes(request, url, env, adminAuth);
      if (adminRes) return adminRes;

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      // Log only safe diagnostic metadata (route path + error class name); NEVER return raw err.message or secrets (MR-06)
      console.error(
        JSON.stringify({
          level: 'error',
          requestId,
          method: request.method,
          path: url.pathname,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        })
      );
      return jsonResponse({ error: 'Internal D1 Worker error' }, 500);
    }
}

export default worker;
