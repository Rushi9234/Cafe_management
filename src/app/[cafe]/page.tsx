import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { CafeShowcase } from '@/components/guest/CafeShowcase';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { isFullServerEnvConfigured } from '@/server/env';
import { getCafeMenu, type CafeMenuData } from '@/server/menu';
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
  let menu: CafeMenuData;
  try {
    menu = await getCafeMenu(theme.slug);
  } catch {
    return (
      <main
        data-cafe={theme.slug}
        className="flex min-h-screen items-center justify-center px-4 py-10"
        style={{
          backgroundColor: theme.colors.bg,
          color: theme.colors.ink,
        }}
      >
        <div
          className="w-full max-w-md space-y-5 rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.line,
          }}
        >
          <h1
            className="text-3xl tracking-wide"
            style={{ fontFamily: theme.displayFontVar }}
          >
            {theme.name}
          </h1>
          <p className="text-sm" style={{ color: theme.colors.mut }}>
            {t(lang, 'Menu is unavailable right now.')}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href={`/${theme.slug}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm font-semibold"
              style={{
                backgroundColor: theme.colors.acc,
                color: theme.colors.onAcc,
              }}
            >
              {t(lang, 'Try again')}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border px-5 text-sm font-semibold"
              style={{
                borderColor: theme.colors.line,
                color: theme.colors.ink,
              }}
            >
              {t(lang, 'Home')}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const parsedTable = Number.parseInt(sp.table ?? '', 10);
  let initialTable: number | null = null;
  let initialTableSig: string | null = null;
  if (
    Number.isInteger(parsedTable) &&
    parsedTable >= 1 &&
    parsedTable <= menu.tableCount
  ) {
    if (isFullServerEnvConfigured()) {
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
    'Open cart page',
    'Get directions',
    'Call cafe',
    'Hours',
    'Quick links',
    'Location map',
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
