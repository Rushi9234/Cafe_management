import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { CafeOrdersClient } from '@/components/guest/CafeOrdersClient';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getTheme } from '@/themes';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ cafe: string }>;
}): Promise<Metadata> {
  const { cafe } = await params;
  const theme = getTheme(cafe);
  if (!theme) return { robots: { index: false, follow: false } };
  return {
    title: `${theme.name} — Orders`,
    robots: { index: false, follow: false },
  };
}

export default async function CafeOrdersPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const [{ cafe }, cookieStore] = await Promise.all([params, cookies()]);
  const theme = getTheme(cafe);
  if (!theme) notFound();

  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const keys = [
    'Language',
    'Menu',
    'Cart',
    'Orders',
    'Visit',
    'All',
    'Your recent orders',
    'Back to menu',
    'No orders yet',
    'See the menu',
    'Token',
    'Dine in',
    'Pickup',
    'Delivery',
    'Table {n}',
    'Track order',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(lang, k);
  labels.tagline = t(lang, theme.taglineKey);

  return <CafeOrdersClient theme={theme} lang={lang} labels={labels} />;
}
