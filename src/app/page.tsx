import Image from 'next/image';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getEnv } from '@/server/env';
import { CAFE_THEMES, CAFE_SLUGS } from '@/themes';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    getEnv();
  } catch {
    // Public home page renders static cafe cards even if site URL env is unset.
  }
  const cookieStore = await cookies();
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);
  const demoEnabled = process.env.DEMO_ENABLED === 'true';

  return (
    <main className="min-h-screen bg-[#14100e] px-4 py-10 text-[#fff7ee]">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1
                className="text-4xl tracking-wide text-[#ffc21a] md:text-5xl"
                style={{ fontFamily: 'var(--font-anton)' }}
              >
                Alandi Cafes
              </h1>
              <span className="rounded-md border border-[#43362e] bg-[#33281f] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#cdbcae]">
                {t(lang, 'Preview')}
              </span>
            </div>
            <p className="mt-1 text-base text-[#cdbcae]">
              {t(lang, 'See the menu')}
            </p>
          </div>
          {demoEnabled ? (
            <Link
              href="/demo/cafes"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ffc21a] px-4 text-sm font-semibold text-[#1a1009] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
            >
              {t(lang, 'Try the demo')} →
            </Link>
          ) : null}
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          {CAFE_SLUGS.map((slug) => {
            const theme = CAFE_THEMES[slug];
            return (
              <Link
                key={slug}
                href={`/${slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
                style={{
                  backgroundColor: theme.colors.heroBg,
                  borderColor: theme.colors.line,
                  color: theme.colors.heroInk,
                }}
              >
                <div className="relative flex h-56 items-center justify-center overflow-hidden p-4">
                  <Image
                    src={theme.discPhoto}
                    alt={theme.discAlt}
                    width={200}
                    height={200}
                    sizes="200px"
                    className="h-44 w-44 rounded-full object-cover shadow-xl transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div
                  className="flex flex-1 flex-col justify-between p-5"
                  style={{
                    backgroundColor: theme.colors.card,
                    color: theme.colors.ink,
                  }}
                >
                  <div>
                    <h2
                      className="text-3xl leading-tight"
                      style={{ fontFamily: theme.displayFontVar }}
                    >
                      {theme.name}
                    </h2>
                    <p
                      className="mt-1 text-sm"
                      style={{ color: theme.colors.mut }}
                    >
                      {t(lang, theme.taglineKey)}
                    </p>
                  </div>
                  <span
                    className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-semibold"
                    style={{
                      backgroundColor: theme.colors.acc,
                      color: theme.colors.onAcc,
                    }}
                  >
                    {t(lang, 'Open menu')} →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
