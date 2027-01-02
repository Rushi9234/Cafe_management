import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SetPasswordForm } from '@/components/staff/SetPasswordForm';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getSupabaseServerAuth } from '@/server/db';
import {
  isFullServerEnvConfigured,
  logPartialSupabaseConfig,
} from '@/server/env';

export const dynamic = 'force-dynamic';

export default async function StaffSetPasswordPage() {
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

  const supabase = await getSupabaseServerAuth();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/staff/login');
  }

  const keys = [
    'Set password',
    'Password',
    'Confirm password',
    'Save',
    'Passwords do not match.',
    'Password must be at least 12 characters.',
    'This link is invalid or has expired.',
    'Try again',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(lang, k);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14100e] px-4 py-10">
      <SetPasswordForm labels={labels} />
    </main>
  );
}
