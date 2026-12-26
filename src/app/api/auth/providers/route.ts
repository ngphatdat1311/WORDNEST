import { createCachedJsonResponse } from '@/lib/http-cache.server';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const googleEnabled = Boolean(
    (process.env.GOOGLE_CLIENT_ID || '').trim() &&
      (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
  const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());
  const isProd = process.env.NODE_ENV === 'production';

  return createCachedJsonResponse(
    request,
    {
      ok: true,
      emailOtpEnabled: true,
      googleEnabled,
      resendConfigured,
      localDevOtpPreview: !resendConfigured && !isProd,
    },
    {
      cacheControl: isProd
        ? 'public, max-age=300, stale-while-revalidate=600'
        : 'public, max-age=60, stale-while-revalidate=300',
    }
  );
}
