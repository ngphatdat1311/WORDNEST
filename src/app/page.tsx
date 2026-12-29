import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { AppShell } from '@/components/AppShell';
import GioiThieuPage from '@/app/gioi-thieu/page';
import { SESSION_COOKIE_NAME } from '@/lib/shared-auth-core';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

type HomePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const APP_ENTRY_QUERY_KEYS = [
  'app',
  'login',
  'auth',
  'auth_error',
  'google_auth',
  'tab',
  'oauth',
  'billing',
  'checkout',
  'orderCode',
  'exam',
  'lesson',
  'yt',
] as const;

export default async function Page({ searchParams }: HomePageProps) {
  const isDirectAppRuntime =
    process.env.WORDNEST_ELECTRON_APP === '1' ||
    process.env.WORDNEST_ELECTRON_BUILD === '1' ||
    process.env.WORDNEST_DEV_AUTO_LOGIN === '1';

  if (isDirectAppRuntime) {
    return <AppShell />;
  }

  const [cookieStore, params] = await Promise.all([cookies(), searchParams]);
  const hasSession = Boolean(cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim());
  const wantsAppEntry = APP_ENTRY_QUERY_KEYS.some((key) => {
    const value = params[key];
    return typeof value === 'string'
      ? value.trim().length > 0
      : Array.isArray(value) && value.length > 0;
  });

  if (hasSession || wantsAppEntry) {
    return <AppShell />;
  }

  return <GioiThieuPage />;
}
