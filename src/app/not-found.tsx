import Link from 'next/link';
import { cookies } from 'next/headers';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';

export default async function NotFound() {
  const cookieStore = await cookies();
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10 text-[#fff7ee]">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-[#43362e] bg-[#211a16] p-6 text-center">
        <h1 className="text-2xl font-bold text-[#ffc21a]">
          {t(lang, 'Page not found')}
        </h1>
        <p className="text-sm text-[#cdbcae]">
          {t(lang, 'We could not find what you were looking for.')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ff5a1f] px-5 text-sm font-semibold text-[#1a0a03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
          >
            {t(lang, 'Home')}
          </Link>
        </div>
      </div>
    </main>
  );
}
