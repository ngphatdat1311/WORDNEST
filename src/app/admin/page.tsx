import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cổng Quản Trị — WordNest',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Dedicated always-allowlisted entry route for Founder / Super Admin.
 * Renders AppShell directly so Admins can sign in and toggle Maintenance Mode
 * even while public learner routes are locked behind `/bao-tri`.
 */
export default function AdminEntryPage() {
  return <AppShell />;
}
