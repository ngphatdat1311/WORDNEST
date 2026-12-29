import crypto from 'node:crypto';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const HEALTH_SERVICE_NAME = 'wordnest-web';
const HEALTH_APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '3.4.0';

/**
 * Lightweight unauthenticated liveness probe for external uptime monitors and hosting health checks.
 * Strictly returns static liveness metadata with zero secrets, zero env leaks, and zero DB side effects.
 */
export async function GET(request?: Request): Promise<Response> {
  const requestId =
    request?.headers?.get('x-request-id')?.trim().slice(0, 64) || crypto.randomUUID();
  return Response.json(
    {
      ok: true,
      status: 'ok',
      service: HEALTH_SERVICE_NAME,
      version: HEALTH_APP_VERSION,
      commercialBuild: process.env.COMMERCIAL_BUILD === 'true',
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Request-Id': requestId,
      },
    }
  );
}
