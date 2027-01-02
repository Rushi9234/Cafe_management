import { cookies } from 'next/headers';
import { AuthConfirmForm } from '@/components/staff/AuthConfirmForm';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { sanitizeRedirectPath } from '@/lib/redirect';
import {
  isFullServerEnvConfigured,
  logPartialSupabaseConfig,
} from '@/server/env';

export const dynamic = 'force-dynamic';

export default async function StaffAuthConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const [sp, cookieStore] = await Promise.all([searchParams, cookies()]);
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);

  if (!isFullServerEnvConfigured()) {
    logPartialSupabaseConfig();
    return (
      <StaffAccessFallback
        auth={{ configMissing: true, forbidden: false, lang }}
      />
    );
  }

  const tokenHash = sp.token_hash?.trim() ?? '';
  const type =
    sp.type === 'invite' || sp.type === 'recovery' || sp.type === 'email'
      ? sp.type
      : 'invite';
  const nextPath = sanitizeRedirectPath(sp.next, '/staff/set-password');

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10">
      <AuthConfirmForm
        tokenHash={tokenHash}
        type={type}
        nextPath={nextPath}
        labels={{
          title: t(lang, 'Staff sign-in'),
          subtitle: t(lang, 'Confirm to continue'),
          confirm: t(lang, 'Confirm'),
          expired: t(lang, 'This link is invalid or has expired.'),
          sendNew: t(lang, 'Send a new link'),
        }}
      />
    </main>
  );
}
