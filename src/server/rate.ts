import 'server-only';
import { createHash } from 'node:crypto';
import { AppError } from '@/lib/errors';
import { getSupabaseAdmin } from './db';
import { getFullEnv } from './env';

export function hashNetworkKey(scope: string, rawIpOrCookie: string): string {
  const { RATE_SALT } = getFullEnv();
  return `${scope}:${createHash('sha256')
    .update(`${RATE_SALT}:${rawIpOrCookie}`)
    .digest('hex')}`;
}

export async function assertRateOk(
  key: string,
  max: number,
  seconds: number
): Promise<void> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc('rate_ok', {
    p_key: key,
    p_max: max,
    p_seconds: seconds,
  });

  if (error) {
    throw new AppError('UNKNOWN', undefined, 500);
  }
  if (!data) {
    throw new AppError('RATE_LIMITED', undefined, 429);
  }
}
