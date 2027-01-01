import type { Metadata } from 'next';
import { MaintenanceScreen } from '@/components/MaintenanceScreen';
import { getSystemConfig, toPublicSystemStatus } from '@/lib/system-config.server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'WordNest đang nâng cấp hệ thống',
  description: 'WordNest đang tạm nghỉ trong ít phút để nâng cấp trải nghiệm học tập.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BaoTriPage() {
  const config = await getSystemConfig();
  const status = toPublicSystemStatus(config);

  return <MaintenanceScreen initialStatus={status.maintenanceMode} />;
}
