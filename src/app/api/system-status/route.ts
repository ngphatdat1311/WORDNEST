import { NextResponse } from 'next/server';
import { getSystemConfig, toPublicSystemStatus } from '@/lib/system-config.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Lightweight public system status (maintenance banner, system announcement, public feature flags).
 * Strictly returns non-sensitive public fields only; zero secrets or internal metrics.
 */
export async function GET(): Promise<NextResponse> {
  const config = await getSystemConfig();
  const publicStatus = toPublicSystemStatus(config);
  const isMaintenanceFlow =
    publicStatus.maintenanceMode.active || publicStatus.maintenanceMode.upcoming;
  return NextResponse.json(
    {
      ok: true,
      ...publicStatus,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': isMaintenanceFlow
          ? 'private, no-store, max-age=0'
          : 'public, max-age=15, stale-while-revalidate=45',
      },
    }
  );
}
