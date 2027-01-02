import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import './globals.css';

const anton = localFont({
  src: '../../public/fonts/anton/Anton-Regular.ttf',
  weight: '400',
  style: 'normal',
  variable: '--font-anton',
  display: 'swap',
});

const lilitaOne = localFont({
  src: '../../public/fonts/lilita-one/LilitaOne-Regular.ttf',
  weight: '400',
  style: 'normal',
  variable: '--font-lilita',
  display: 'swap',
});

const hind = localFont({
  src: [
    {
      path: '../../public/fonts/hind/Hind-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../public/fonts/hind/Hind-Medium.ttf',
      weight: '500',
      style: 'normal',
    },
    {
      path: '../../public/fonts/hind/Hind-SemiBold.ttf',
      weight: '600',
      style: 'normal',
    },
    {
      path: '../../public/fonts/hind/Hind-Bold.ttf',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-hind',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Alandi Cafes',
  description: 'Ordering platform for BOMBAY and Mauli Dessert in Alandi.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const nonce = headerStore.get('x-nonce') ?? undefined;
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);

  return (
    <html
      lang={lang}
      data-nonce={nonce}
      className={`${anton.variable} ${lilitaOne.variable} ${hind.variable}`}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
