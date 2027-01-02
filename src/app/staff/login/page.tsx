import { cookies } from 'next/headers';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { StaffLoginForm } from '@/components/staff/StaffLoginForm';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import {
  isFullServerEnvConfigured,
  logPartialSupabaseConfig,
} from '@/server/env';

export const dynamic = 'force-dynamic';

export default async function StaffLoginPage() {
  const cookieStore = await cookies();
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);

  if (!isFullServerEnvConfigured()) {
    logPartialSupabaseConfig();
    return (
      <StaffAccessFallback
        auth={{ configMissing: true, forbidden: false, lang }}
      />
    );
  }

  const keys = [
    'Staff sign-in',
    'Email',
    'Password',
    'Sign in',
    'Reset password',
    'Two-step code',
    'Verify code',
    'Invalid email or password.',
    'If an account exists, a reset link has been sent.',
    'Too many attempts. Try again later.',
    'Staff sign-in is not set up yet.',
  ];

  const labels: Record<string, string> = {};
  for (const k of keys) {
    labels[k] = t(lang, k);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10">
      <StaffLoginForm labels={labels} />
    </main>
  );
}
