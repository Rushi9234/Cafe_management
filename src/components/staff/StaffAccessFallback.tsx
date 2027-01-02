import Link from 'next/link';
import { t, type Lang } from '@/lib/i18n';

export function StaffAccessFallback({
  auth,
}: {
  auth: { configMissing: boolean; forbidden: boolean; lang: Lang };
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10 text-[#fff7ee]">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-[#43362e] bg-[#211a16] p-6 text-center">
        <h1 className="text-2xl font-bold text-[#ffc21a]">
          {t(auth.lang, 'Staff sign-in')}
        </h1>
        <p className="text-sm text-[#cdbcae]">
          {auth.configMissing
            ? t(auth.lang, 'Staff sign-in is not set up yet.')
            : t(auth.lang, 'Your role cannot open this.')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ff5a1f] px-5 text-sm font-semibold text-[#1a0a03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
          >
            {t(auth.lang, 'Home')}
          </Link>
        </div>
      </div>
    </main>
  );
}
