import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { CafeShowcase } from '@/components/guest/CafeShowcase';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getCafeMenu } from '@/server/menu';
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
  const menu = await getCafeMenu(theme.slug);
  return {
    title: theme.name,
    robots: { index: false, follow: false },
  };
}

export default async function CafePage({
  params,
  searchParams,
}: {
  params: Promise<{ cafe: string }>;
  searchParams: Promise<{ table?: string; sig?: string }>;
}) {
  const [{ cafe }, sp, cookieStore] = await Promise.all([
    params,
    searchParams,
    cookies(),
  ]);
  const theme = getTheme(cafe);
  if (!theme) notFound();

  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const menu = await getCafeMenu(theme.slug);
  const parsedTable = Number.parseInt(sp.table ?? '', 10);
  let initialTable: number | null = null;
  let initialTableSig: string | null = null;
  if (
    Number.isInteger(parsedTable) &&
    parsedTable >= 1 &&
    parsedTable <= menu.tableCount
  ) {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) {
      const { getSupabaseAdmin } = await import('@/server/db');
      const { verifyTableToken } = await import('@/server/table-sig');
      const { data: cafeRow } = await getSupabaseAdmin()
        .from('cafes')
        .select('table_secret')
        .eq('slug', theme.slug)
        .maybeSingle();
      if (cafeRow?.table_secret && verifyTableToken(theme.slug, parsedTable, cafeRow.table_secret, sp.sig)) {
        initialTable = parsedTable;
        initialTableSig = sp.sig ?? null;
      }
    }
  }

  const keys = [
    'Skip',
    'Language',
    'Menu',
    'Cart',
    'Orders',
    'Visit',
    'All',
    'Order now',
    'Book a table',
    'Everyone orders these',
    'Search the menu',
    'Bestsellers',
    "Today's special",
    'Under ₹100',
    'Favourites',
    'Bestseller',
    'from',
    'Add',
    'Sold out',
    'Choose one',
    'Add something',
    'Close',
    'Come over',
    'Call',
    'Sample prices',
    'Photo for reference',
    'Veg',
    'Jain option',
    'Contains egg',
    'Contains nuts',
    'Contains milk',
    'Ask the cafe',
    'Add to order, {p}',
    'Your order',
    'Your order is empty',
    'See the menu',
    'Dine in',
    'Pickup',
    'Delivery',
    'How',
    'Table',
    'Table {n}',
    'Confirm table {n}',
    'Scan the QR on your table',
    'Your name',
    'Phone',
    'Address',
    'Note for the kitchen',
    'Less spicy, no plastic',
    'Pay at counter',
    'UPI',
    'Payment',
    'Total',
    'Place order',
    'Choose your table.',
    'Enter your name.',
    'Enter the address.',
    'The cafe is not taking orders right now.',
    'Not taking orders now. You can still see the menu.',
    'Nothing matches',
    'Clear filters',
    'View order',
    '{n} items, {p}',
    '{n} item, {p}',
    '{n} added',
    'Remove',
    'Price updated. Review new total before placing.',
    'Delivery fee',
    'Add {p} more for delivery',
    'Try again',
    'Too many attempts. Try again later.',
    'Date',
    'Time',
    'Guests',
    'Book',
    'Table request sent',
    'Less',
    'More',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(lang, k);
  labels.tagline = t(lang, theme.taglineKey);
  labels.headline = t(lang, theme.heroHeadlineKey);

  return (
    <CafeShowcase
      theme={theme}
      menu={menu}
      lang={lang}
      initialTable={initialTable}
      initialTableSig={initialTableSig}
      labels={labels}
    />
  );
}
