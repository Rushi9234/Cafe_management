'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { getSupabaseServerAuth } from '@/server/db';
import { getFullEnv } from '@/server/env';
import { assertRateOk, hashNetworkKey } from '@/server/rate';
import { getStaffCafesForCurrentUser } from '@/server/auth';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(12),
});

const resetSchema = z.object({
  email: z.string().trim().email(),
});

const mfaSchema = z.object({
  factorId: z.string().min(1),
  code: z.string().trim().regex(/^[0-9]{6}$/),
});

export interface LoginActionState {
  status: 'idle' | 'error' | 'mfa' | 'reset_sent';
  messageKey?: string;
  factorId?: string;
}

async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return h.get('x-real-ip') ?? 'unknown';
}

export async function signInAction(
  _prev: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const ip = await getClientIp();
  try {
    await assertRateOk(hashNetworkKey('staff_login', ip), 5, 15 * 60);
  } catch (err) {
    if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
      return { status: 'error', messageKey: 'Staff sign-in is not set up yet.' };
    }
    if (err instanceof AppError && err.code === 'RATE_LIMITED') {
      return { status: 'error', messageKey: 'Too many attempts. Try again later.' };
    }
    throw err;
  }

  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { status: 'error', messageKey: 'Invalid email or password.' };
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
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { status: 'error', messageKey: 'Invalid email or password.' };
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const totp = factors?.totp.find((f) => f.status === 'verified');
    if (totp) {
      return { status: 'mfa', factorId: totp.id };
    }
  }

  const cafes = await getStaffCafesForCurrentUser();
  if (cafes.length > 0) {
    redirect(`/staff/${cafes[0].slug}/orders`);
  }

  return { status: 'error', messageKey: 'Invalid email or password.' };
}

export async function verifyMfaAction(
  _prev: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const parsed = mfaSchema.safeParse({
    factorId: formData.get('factorId'),
    code: formData.get('code'),
  });
  if (!parsed.success) {
    return {
      status: 'mfa',
      factorId: String(formData.get('factorId') ?? ''),
      messageKey: 'Invalid email or password.',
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
  const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
    factorId: parsed.data.factorId,
  });
  if (chErr || !challenge) {
    return {
      status: 'mfa',
      factorId: parsed.data.factorId,
      messageKey: 'Invalid email or password.',
    };
  }

  const { error: verErr } = await supabase.auth.mfa.verify({
    factorId: parsed.data.factorId,
    challengeId: challenge.id,
    code: parsed.data.code,
  });
  if (verErr) {
    return {
      status: 'mfa',
      factorId: parsed.data.factorId,
      messageKey: 'Invalid email or password.',
    };
  }

  const cafes = await getStaffCafesForCurrentUser();
  if (cafes.length > 0) {
    redirect(`/staff/${cafes[0].slug}/orders`);
  }
  return { status: 'error', messageKey: 'Invalid email or password.' };
}

export async function requestResetAction(
  _prev: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const ip = await getClientIp();
  try {
    await assertRateOk(hashNetworkKey('staff_reset', ip), 5, 15 * 60);
  } catch (err) {
    if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
      return { status: 'error', messageKey: 'Staff sign-in is not set up yet.' };
    }
    if (err instanceof AppError && err.code === 'RATE_LIMITED') {
      return { status: 'error', messageKey: 'Too many attempts. Try again later.' };
    }
    throw err;
  }

  const parsed = resetSchema.safeParse({
    email: formData.get('email'),
  });
  if (parsed.success) {
    try {
      const env = getFullEnv();
      const supabase = await getSupabaseServerAuth();
      await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/staff/login`,
      });
    } catch (err) {
      if (err instanceof AppError && err.code === 'CONFIG_MISSING') {
        return { status: 'error', messageKey: 'Staff sign-in is not set up yet.' };
      }
      throw err;
    }
  }

  // Always return generic confirmation so email existence is never leaked.
  return {
    status: 'reset_sent',
    messageKey: 'If an account exists, a reset link has been sent.',
  };
}

export async function signOutAction() {
  try {
    const supabase = await getSupabaseServerAuth();
    await supabase.auth.signOut();
  } catch (err) {
    if (!(err instanceof AppError && err.code === 'CONFIG_MISSING')) {
      throw err;
    }
  }
  redirect('/staff/login');
}
