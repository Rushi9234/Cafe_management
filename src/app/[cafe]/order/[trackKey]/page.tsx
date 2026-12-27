import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { OrderTracker } from '@/components/guest/OrderTracker';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getOrderByTrackKey } from '@/server/orders';
import { getTheme } from '@/themes';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function GuestOrderPage({
  params,
}: {
  params: Promise<{ cafe: string; trackKey: string }>;
}) {
  const [{ cafe, trackKey }, cookieStore] = await Promise.all([params, cookies()]);
  const theme = getTheme(cafe);
  if (!theme) notFound();

  const order = await getOrderByTrackKey(trackKey);
  if (!order || order.cafeSlug !== cafe) {
    notFound();
  }

  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const keys = [
    'We got your order',
    'It is on the fire',
    'Come and get it',
    'Enjoy your food',
    'This order was cancelled',
    'Token',
    'Table',
    'Received',
    'Cooking',
    'Ready',
    'Done',
    'Show this code at the counter',
    'UPI',
    'Show this to staff after paying',
    'Total',
    'Cancel order',
    'Order again',
    'Offline, last updated {t}',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(lang, k);

  return (
    <main
      data-cafe={theme.slug}
      className="min-h-screen bg-[var(--bg)] text-[var(--ink)]"
      style={
        {
          '--bg': theme.colors.bg,
          '--card': theme.colors.card,
          '--ink': theme.colors.ink,
          '--mut': theme.colors.mut,
          '--line': theme.colors.line,
          '--soft2': theme.colors.soft2,
          '--acc': theme.colors.acc,
          '--onacc': theme.colors.onAcc,
          '--btn': theme.colors.btn,
          '--onbtn': theme.colors.onBtn,
        } as React.CSSProperties
      }
    >
      <OrderTracker initialOrder={order} lang={lang} labels={labels} />
    </main>
  );
}
