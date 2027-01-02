'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { sanitizeRedirectPath } from '@/lib/redirect';
import { getSupabaseServerAuth } from '@/server/db';

const confirmSchema = z.object({
  tokenHash: z.string().trim().min(10),
  type: z.enum(['invite', 'recovery', 'email']),
  next: z.string().optional(),
});

export interface ConfirmState {
  status: 'idle' | 'error';
  message?: string;
}

export async function confirmAuthAction(
  _prev: ConfirmState,
  formData: FormData
): Promise<ConfirmState> {
  const parsed = confirmSchema.safeParse({
    tokenHash: formData.get('tokenHash'),
    type: formData.get('type'),
    next: formData.get('next'),
  });

  if (!parsed.success) {
    return { status: 'error', message: 'EXPIRED_OR_INVALID' };
  }

  try {
    const supabase = await getSupabaseServerAuth();
    const { error } = await supabase.auth.verifyOtp({
      token_hash: parsed.data.tokenHash,
      type: parsed.data.type,
    });

    if (error) {
      return { status: 'error', message: 'EXPIRED_OR_INVALID' };
    }
  } catch (err) {
    if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
      return { status: 'error', message: 'CONFIG_MISSING' };
    }
    throw err;
  }

  const target = sanitizeRedirectPath(parsed.data.next, '/staff/set-password');
  redirect(target);
}
