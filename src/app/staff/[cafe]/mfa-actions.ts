'use server';

import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { requireStaff } from '@/server/auth';
import { getSupabaseServerAuth } from '@/server/db';

export type MfaActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; code: string; message?: string };

const verifySchema = z.object({
  factorId: z.string().min(1),
  code: z.string().trim().regex(/^[0-9]{6}$/),
});

export async function listMfaStatusAction(
  cafeSlug: string
): Promise<MfaActionResult<{ enabled: boolean; factorId: string | null }>> {
  try {
    await requireStaff(cafeSlug, 'owner');
    const supabase = await getSupabaseServerAuth();
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return { ok: false, code: 'UNKNOWN' };
    const verified = data?.totp.find((f) => f.status === 'verified') ?? null;
    return {
      ok: true,
      data: {
        enabled: verified !== null,
        factorId: verified?.id ?? null,
      },
    };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, code: err.code };
    return { ok: false, code: 'UNKNOWN' };
  }
}

export async function enrollTotpAction(
  cafeSlug: string
): Promise<MfaActionResult<{ factorId: string; uri: string; secret: string }>> {
  try {
    await requireStaff(cafeSlug, 'owner');
    const supabase = await getSupabaseServerAuth();
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Alandi Cafes (${cafeSlug})`,
    });
    if (error || !data || data.type !== 'totp') {
      return { ok: false, code: 'UNKNOWN' };
    }
    return {
      ok: true,
      data: {
        factorId: data.id,
        uri: data.totp.uri,
        secret: data.totp.secret,
      },
    };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, code: err.code };
    return { ok: false, code: 'UNKNOWN' };
  }
}

export async function verifyTotpEnrollmentAction(
  cafeSlug: string,
  factorId: string,
  code: string
): Promise<MfaActionResult<{ enabled: boolean }>> {
  try {
    await requireStaff(cafeSlug, 'owner');
    const parsed = verifySchema.safeParse({ factorId, code });
    if (!parsed.success) {
      return { ok: false, code: 'BAD_CODE' };
    }
    const supabase = await getSupabaseServerAuth();
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
      factorId: parsed.data.factorId,
    });
    if (chErr || !challenge) {
      return { ok: false, code: 'BAD_CODE' };
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId: parsed.data.factorId,
      challengeId: challenge.id,
      code: parsed.data.code,
    });
    if (verErr) {
      return { ok: false, code: 'BAD_CODE' };
    }
    return { ok: true, data: { enabled: true } };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, code: err.code };
    return { ok: false, code: 'UNKNOWN' };
  }
}

export async function unenrollTotpAction(
  cafeSlug: string,
  factorId: string
): Promise<MfaActionResult<{ enabled: boolean }>> {
  try {
    await requireStaff(cafeSlug, 'owner');
    if (!factorId.trim()) return { ok: false, code: 'BAD_INPUT' };
    const supabase = await getSupabaseServerAuth();
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) return { ok: false, code: 'UNKNOWN' };
    return { ok: true, data: { enabled: false } };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, code: err.code };
    return { ok: false, code: 'UNKNOWN' };
  }
}
