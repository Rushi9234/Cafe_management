import { describe, expect, it } from 'vitest';
import { AppError, mapDbError } from '@/lib/errors';
import { hasRequiredRole } from '@/server/auth';
import { parseFullEnv } from '@/server/env';

describe('errors, roles, and full env validation', () => {
  it('maps Postgres error names to typed AppError codes', () => {
    expect(mapDbError({ message: 'SOLD_OUT', detail: 'Margherita' })).toMatchObject({
      code: 'SOLD_OUT',
      detail: 'Margherita',
      status: 400,
    });
    expect(mapDbError({ message: 'NOT_ALLOWED' })).toMatchObject({
      code: 'NOT_ALLOWED',
      status: 403,
    });
    expect(mapDbError({ message: 'CONFLICT' })).toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });
    expect(mapDbError(new Error('weird crash'))).toBeInstanceOf(AppError);
    expect(mapDbError(new Error('weird crash')).code).toBe('UNKNOWN');
  });

  it('checks staff role hierarchy', () => {
    expect(hasRequiredRole('kitchen', 'kitchen')).toBe(true);
    expect(hasRequiredRole('kitchen', 'manager')).toBe(false);
    expect(hasRequiredRole('manager', 'kitchen')).toBe(true);
    expect(hasRequiredRole('manager', 'owner')).toBe(false);
    expect(hasRequiredRole('owner', 'manager')).toBe(true);
    expect(hasRequiredRole('owner', 'owner')).toBe(true);
  });

  it('requires all Phase 2 env vars without fallbacks', () => {
    expect(() =>
      parseFullEnv({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' })
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    const valid = parseFullEnv({
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxx',
      SUPABASE_SECRET_KEY: 'sb_secret_xxx',
      RATE_SALT: '0123456789abcdef',
      CRON_SECRET: 'fedcba9876543210',
    });
    expect(valid.NEXT_PUBLIC_SUPABASE_URL).toBe('https://abc.supabase.co');
  });
});
