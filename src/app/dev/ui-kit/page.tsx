import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { UiKitShowcaseClient } from './UiKitShowcaseClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'WordNest UI Kit & Interaction Harmony (Dev Only)',
  robots: { index: false, follow: false },
};

export default function DevUiKitPage() {
  if (process.env.NODE_ENV === 'production' && process.env.WORDNEST_SHOW_UI_KIT !== '1') {
    notFound();
  }
  return <UiKitShowcaseClient />;
}
