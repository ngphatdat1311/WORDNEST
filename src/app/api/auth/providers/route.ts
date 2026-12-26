import { NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function GET() {
  const googleEnabled = Boolean(
    (process.env.GOOGLE_CLIENT_ID || '').trim() &&
      (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
  const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());

  return NextResponse.json(
    {
      ok: true,
      emailOtpEnabled: true,
      googleEnabled,
      resendConfigured,
      localDevOtpPreview: !resendConfigured && process.env.NODE_ENV !== 'production',
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}
