'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { normalizeLang, t, type Lang } from '@/lib/i18n';

const emptySubscribe = () => () => {};

export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const lang = useSyncExternalStore<Lang>(
    emptySubscribe,
    () => normalizeLang(document.documentElement.lang),
    () => 'en'
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10 text-[#fff7ee]">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-[#43362e] bg-[#211a16] p-6 text-center">
        <h1 className="text-2xl font-bold text-[#ffc21a]">
          {t(lang, 'Something went wrong')}
        </h1>
        <p className="text-sm text-[#cdbcae]">
          {t(lang, 'Try again')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ff5a1f] px-5 text-sm font-semibold text-[#1a0a03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
          >
            {t(lang, 'Try again')}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#43362e] bg-[#33281f] px-5 text-sm font-semibold text-[#fff7ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
          >
            {t(lang, 'Home')}
          </Link>
        </div>
      </div>
    </main>
  );
}
