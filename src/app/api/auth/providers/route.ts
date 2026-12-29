import { APP_ORIGIN } from '@/lib/app-config';
import { isCloudGatewayMode } from '@/lib/auth-db.server';
import { createCachedJsonResponse } from '@/lib/http-cache.server';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const cloudGatewayMode = isCloudGatewayMode();
  const googleEnabled =
    !cloudGatewayMode &&
    Boolean(
      (process.env.GOOGLE_CLIENT_ID || '').trim() &&
        (process.env.GOOGLE_CLIENT_SECRET || '').trim()
    );
  const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());
  const isProd = process.env.NODE_ENV === 'production';
  const rawAppUrl = (process.env.NEXT_PUBLIC_APP_URL || '').trim();
  const webOrigin = (rawAppUrl || APP_ORIGIN).replace(/\/+$/, '');

  return createCachedJsonResponse(
    request,
    {
      ok: true,
      emailOtpEnabled: !cloudGatewayMode,
      cloudGatewayMode,
      webAuthUrl: `${webOrigin}/?login=1`,
      googleEnabled,
      resendConfigured,
      localDevOtpPreview: !cloudGatewayMode && !resendConfigured && !isProd,
    },
    {
      cacheControl: isProd
        ? 'public, max-age=300, stale-while-revalidate=600'
        : 'public, max-age=60, stale-while-revalidate=300',
    }
  );
}
