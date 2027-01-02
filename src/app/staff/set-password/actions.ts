'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { getStaffCafesForCurrentUser } from '@/server/auth';
import { getSupabaseServerAuth } from '@/server/db';

const setPasswordSchema = z
  .object({
    password: z.string().min(12, 'PASSWORD_TOO_SHORT'),
    confirm: z.string().min(12, 'PASSWORD_TOO_SHORT'),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'PASSWORDS_DO_NOT_MATCH',
    path: ['confirm'],
  });

export interface SetPasswordState {
  status: 'idle' | 'error';
  messageKey?: string;
}

export async function setPasswordAction(
  _prev: SetPasswordState,
  formData: FormData
): Promise<SetPasswordState> {
  const parsed = setPasswordSchema.safeParse({
    password: formData.get('password'),
    confirm: formData.get('confirm'),
  });

  if (!parsed.success) {
    const code = parsed.error.issues[0]?.message;
    return {
      status: 'error',
      messageKey:
        code === 'PASSWORDS_DO_NOT_MATCH'
          ? 'Passwords do not match.'
          : 'Password must be at least 12 characters.',
    };
  }

  let supabase: Awaited<ReturnType<typeof getSupabaseServerAuth>>;
  try {
    supabase = await getSupabaseServerAuth();
  } catch (err) {
    if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
      return { status: 'error', messageKey: 'Staff sign-in is not set up yet.' };
    }
    throw err;
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 'error', messageKey: 'This link is invalid or has expired.' };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: 'error', messageKey: 'Try again' };
  }

  const cafes = await getStaffCafesForCurrentUser();
  if (cafes.length > 0) {
    redirect(`/staff/${cafes[0].slug}/orders`);
  }
  redirect('/staff/login');
}
