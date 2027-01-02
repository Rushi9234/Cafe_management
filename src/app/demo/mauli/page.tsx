import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { DemoCafeShowcase } from '@/components/demo/DemoCafeShowcase';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { mauliTheme } from '@/themes/mauli';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mauli Dessert Demo | Alandi Cafes',
  robots: { index: false, follow: false },
};

const LABEL_KEYS = [
  'Skip', 'Language', 'Menu', 'Cart', 'Orders', 'Visit', 'All',
  'Order now', 'Book a table', 'Everyone orders these', 'Search the menu',
  'Bestsellers', "Today's special", 'Under ₹100', 'Favourites', 'Bestseller',
  'from', 'Add', 'Sold out', 'Choose one', 'Add something', 'Close',
  'Come over', 'Call', 'Sample prices', 'Photo for reference', 'Veg',
  'Jain option', 'Contains egg', 'Contains nuts', 'Contains milk',
  'Ask the cafe', 'Add to order, {p}', 'Your order', 'Your order is empty',
  'See the menu', 'Dine in', 'Pickup', 'Delivery', 'How', 'Table',
  'Table {n}', 'Confirm table {n}', 'Scan the QR on your table',
  'Your name', 'Phone', 'Address', 'Note for the kitchen',
  'Less spicy, no plastic', 'Pay at counter', 'UPI', 'Payment', 'Total',
  'Place order', 'Choose your table.', 'Enter your name.',
  'Enter the address.', 'The cafe is not taking orders right now.',
  'Not taking orders now. You can still see the menu.', 'Nothing matches',
  'Clear filters', 'View order', '{n} items, {p}', '{n} item, {p}',
  '{n} added', 'Remove', 'Price updated. Review new total before placing.',
  'Delivery fee', 'Add {p} more for delivery', 'Try again',
  'Too many attempts. Try again later.', 'Date', 'Time', 'Guests', 'Book',
  'Table request sent', 'Less', 'More', 'Open cart page',
  'Demo mode — changes stay in this browser', 'Demo Admin', 'Order sent',
  'Order code', 'Get directions', 'Call cafe', 'Hours', 'Quick links',
  'Location map',
];

export default async function DemoMauliPage() {
  if (process.env.DEMO_ENABLED !== 'true') {
    notFound();
  }
  const cookieStore = await cookies();
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const labels: Record<string, string> = {};
  for (const k of LABEL_KEYS) labels[k] = t(lang, k);
  labels.tagline = t(lang, mauliTheme.taglineKey);
  labels.headline = t(lang, mauliTheme.heroHeadlineKey);

  return <DemoCafeShowcase slug="mauli" lang={lang} labels={labels} />;
}
