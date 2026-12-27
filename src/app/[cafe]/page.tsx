import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { CafeShowcase } from '@/components/guest/CafeShowcase';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getCafeMenu } from '@/server/menu';
import { getTheme } from '@/themes';

export const dynamic = 'force-dynamic';

export default async function CafePage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const [{ cafe }, cookieStore] = await Promise.all([params, cookies()]);
  const theme = getTheme(cafe);
  if (!theme) notFound();

  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const menu = await getCafeMenu(theme.slug);

  return (
    <CafeShowcase
      theme={theme}
      menu={menu}
      lang={lang}
      labels={{
        skip: t(lang, 'Skip'),
        language: t(lang, 'Language'),
        menu: t(lang, 'Menu'),
        cart: t(lang, 'Cart'),
        orders: t(lang, 'Orders'),
        visit: t(lang, 'Visit'),
        allCafes: t(lang, 'All'),
        tagline: t(lang, theme.taglineKey),
        headline: t(lang, theme.heroHeadlineKey),
        orderNow: t(lang, 'Order now'),
        bookTable: t(lang, 'Book a table'),
        everyoneOrders: t(lang, 'Everyone orders these'),
        bestseller: t(lang, 'Bestseller'),
        from: t(lang, 'from'),
        add: t(lang, 'Add'),
        chooseOne: t(lang, 'Choose one'),
        addSomething: t(lang, 'Add something'),
        close: t(lang, 'Close'),
        comeOver: t(lang, 'Come over'),
        call: t(lang, 'Call'),
        samplePrices: t(lang, 'Sample prices'),
        photoForReference: t(lang, 'Photo for reference'),
        veg: t(lang, 'Veg'),
        jainOption: t(lang, 'Jain option'),
        askTheCafe: t(lang, 'Ask the cafe'),
        addedPrefix: t(lang, 'Cart'),
        addToOrder: t(lang, 'Add to order, {p}'),
      }}
    />
  );
}
