import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { OrderTracker } from '@/components/guest/OrderTracker';
import { AppError } from '@/lib/errors';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getOrderByTrackKey, type GuestOrderView } from '@/server/orders';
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

  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  let order: GuestOrderView | null;
  try {
    order = await getOrderByTrackKey(trackKey);
  } catch (err) {
    if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
      return (
        <main
          data-cafe={theme.slug}
          className="flex min-h-screen items-center justify-center px-4 py-10"
          style={{ backgroundColor: theme.colors.bg, color: theme.colors.ink }}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border p-6 text-center"
            style={{ backgroundColor: theme.colors.card, borderColor: theme.colors.line }}
          >
            <h1 className="text-2xl font-bold">{theme.name}</h1>
            <p className="text-sm" style={{ color: theme.colors.mut }}>
              {t(lang, 'Live order tracking is not available right now.')}
            </p>
            <Link
              href={`/${theme.slug}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm font-semibold"
              style={{ backgroundColor: theme.colors.acc, color: theme.colors.onAcc }}
            >
              {t(lang, 'Home')}
            </Link>
          </div>
        </main>
      );
    }
    throw err;
  }

  if (!order || order.cafeSlug !== cafe) {
    notFound();
  }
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
    'Send on WhatsApp',
    'Ready alert on',
    'Turn on ready alert',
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
