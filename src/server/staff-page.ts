import 'server-only';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { AppError } from '@/lib/errors';
import { LANG_COOKIE, normalizeLang, type Lang } from '@/lib/i18n';
import { requireStaff, type StaffContext, type StaffRole } from './auth';

export type StaffPageAuthResult =
  | { ok: true; staff: StaffContext; lang: Lang }
  | { ok: false; forbidden: boolean; configMissing: boolean; lang: Lang };

export async function requireStaffPage(
  cafeSlug: string,
  minRole: StaffRole
): Promise<StaffPageAuthResult> {
  const cookieStore = await cookies();
  const lang = normalizeLang(cookieStore.get(LANG_COOKIE)?.value);

  try {
    const staff = await requireStaff(cafeSlug, minRole);
    return { ok: true, staff, lang };
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === 'CONFIG_MISSING') {
        return { ok: false, forbidden: false, configMissing: true, lang };
      }
      if (err.code === 'UNAUTHORIZED') {
        redirect('/staff/login');
      }
      if (err.code === 'NOT_FOUND') {
        notFound();
      }
      if (err.code === 'NOT_ALLOWED') {
        return { ok: false, forbidden: true, configMissing: false, lang };
      }
    }
    throw err;
  }
}
