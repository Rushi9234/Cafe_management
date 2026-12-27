import type { Metadata } from 'next';
import { Anton, Hind, Lilita_One } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import './globals.css';

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-anton',
  display: 'swap',
});

const lilitaOne = Lilita_One({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-lilita',
  display: 'swap',
});

const hind = Hind({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin', 'devanagari'],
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
