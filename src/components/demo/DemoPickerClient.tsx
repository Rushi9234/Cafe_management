'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { DEMO_ADMIN_PASS, DEMO_ADMIN_USER } from '@/lib/demo-store';
import { saveDemoTheme } from '@/lib/demo-theme';
import { t, type Lang } from '@/lib/i18n';
import { bombayTheme } from '@/themes/bombay';
import { mauliTheme } from '@/themes/mauli';

const DEMO_CAFES = [
  {
    theme: bombayTheme,
    mode: 'dark' as const,
    storeHref: '/demo/bombay',
    adminHref: '/demo/admin?cafe=bombay',
    previewHref: '/bombay',
    badgeKey: 'BOMBAY Dark',
  },
  {
    theme: mauliTheme,
    mode: 'light' as const,
    storeHref: '/demo/mauli',
    adminHref: '/demo/admin?cafe=mauli',
    previewHref: '/mauli',
    badgeKey: 'Mauli Light',
  },
];

export function DemoPickerClient() {
  const [lang, setLang] = useState<Lang>('en');

  return (
    <main className="min-h-screen bg-[#14100e] px-4 py-10 text-[#fff7ee]">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className="text-4xl tracking-wide text-[#ffc21a] md:text-5xl"
                style={{ fontFamily: 'var(--font-anton)' }}
              >
                {t(lang, 'Choose a demo cafe')}
              </h1>
              <span className="rounded-md border border-[#43362e] bg-[#33281f] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#cdbcae]">
                {t(lang, 'Interactive preview')}
              </span>
            </div>
            <p className="text-sm text-[#cdbcae]">
              {t(lang, 'Demo mode — changes stay in this browser')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['en', 'hi', 'mr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-[44px] rounded-xl px-3 text-xs font-bold uppercase ${
                  lang === l
                    ? 'bg-[#ffc21a] text-[#1a1009]'
                    : 'border border-[#43362e] bg-[#211a16] text-[#fff7ee]'
                }`}
              >
                {l}
              </button>
            ))}
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#43362e] bg-[#211a16] px-4 text-sm font-semibold text-[#fff7ee]"
            >
              ← {t(lang, 'Home')}
            </Link>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          {DEMO_CAFES.map((entry) => (
            <div
              key={entry.theme.slug}
              className="flex flex-col overflow-hidden rounded-3xl border shadow-xl"
              style={{
                backgroundColor: entry.theme.colors.card,
                borderColor: entry.theme.colors.line,
                color: entry.theme.colors.ink,
              }}
            >
              <div
                className="relative flex h-56 items-center justify-center overflow-hidden p-4"
                style={{ backgroundColor: entry.theme.colors.heroBg }}
              >
                <Image
                  src={entry.theme.discPhoto}
                  alt={entry.theme.discAlt}
                  width={200}
                  height={200}
                  sizes="200px"
                  className="h-44 w-44 rounded-full object-cover shadow-2xl"
                />
                <span
                  className="absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide"
                  style={{
                    backgroundColor: entry.theme.colors.main,
                    color: entry.theme.colors.onMain,
                  }}
                >
                  {t(lang, entry.badgeKey)}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                <div className="space-y-2">
                  <h2
                    className="text-3xl leading-tight"
                    style={{ fontFamily: entry.theme.displayFontVar }}
                  >
                    {entry.theme.name}
                  </h2>
                  <p
                    className="text-sm"
                    style={{ color: entry.theme.colors.mut }}
                  >
                    {t(lang, entry.theme.taglineKey)}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: entry.theme.colors.mut }}
                  >
                    {t(lang, 'Demo Admin login')}: <code>{DEMO_ADMIN_USER}</code> /{' '}
                    <code>{DEMO_ADMIN_PASS}</code>
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Link
                    href={entry.storeHref}
                    onClick={() => saveDemoTheme(entry.mode)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-center text-sm font-bold"
                    style={{
                      backgroundColor: entry.theme.colors.acc,
                      color: entry.theme.colors.onAcc,
                    }}
                  >
                    {t(lang, 'Explore storefront')} →
                  </Link>
                  <Link
                    href={entry.adminHref}
                    onClick={() => saveDemoTheme(entry.mode)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border px-4 text-center text-sm font-semibold"
                    style={{
                      borderColor: entry.theme.colors.line,
                      backgroundColor: entry.theme.colors.soft2,
                      color: entry.theme.colors.ink,
                    }}
                  >
                    {t(lang, 'Demo Admin')} →
                  </Link>
                </div>

                <Link
                  href={entry.previewHref}
                  className="text-center text-xs font-semibold underline-offset-4 hover:underline"
                  style={{ color: entry.theme.colors.mut }}
                >
                  {t(lang, 'Open menu')} ({entry.previewHref})
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
