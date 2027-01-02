import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';
import {
  getSupabaseConfigStatus,
  isFullServerEnvConfigured,
  logPartialSupabaseConfig,
  parseFullEnv,
  parseServerEnv,
} from '@/server/env';

describe('server env validation & missing-config safety', () => {
  it('accepts a valid NEXT_PUBLIC_SITE_URL and falls back to VERCEL_PROJECT_PRODUCTION_URL', () => {
    const env = parseServerEnv({ NEXT_PUBLIC_SITE_URL: 'https://alandi.example.com' });
    expect(env.NEXT_PUBLIC_SITE_URL).toBe('https://alandi.example.com');

    const vercelEnv = parseServerEnv({
      VERCEL_PROJECT_PRODUCTION_URL: 'cafe-management-kohl.vercel.app',
    });
    expect(vercelEnv.NEXT_PUBLIC_SITE_URL).toBe('https://cafe-management-kohl.vercel.app');
  });

  it('throws CONFIG_MISSING with variable name when NEXT_PUBLIC_SITE_URL is missing, blank, or invalid', () => {
    expect(() => parseServerEnv({})).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => parseServerEnv({ NEXT_PUBLIC_SITE_URL: '   ' })).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => parseServerEnv({ NEXT_PUBLIC_SITE_URL: 'not-a-url' })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it('detects missing, partial, invalid, and ready Supabase configs accurately', () => {
    expect(getSupabaseConfigStatus({})).toEqual({
      status: 'missing',
      configured: false,
      missing: [
        'NEXT_PUBLIC_SUPABASE_URL',
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
        'SUPABASE_SECRET_KEY',
      ],
      invalid: [],
    });

    expect(
      getSupabaseConfigStatus({
        NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      })
    ).toEqual({
      status: 'partial',
      configured: false,
      missing: ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'],
      invalid: [],
    });

    expect(
      getSupabaseConfigStatus({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'pub',
        SUPABASE_SECRET_KEY: 'sec',
      })
    ).toEqual({
      status: 'invalid',
      configured: false,
      missing: [],
      invalid: ['NEXT_PUBLIC_SUPABASE_URL'],
    });

    expect(
      getSupabaseConfigStatus({
        NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'pub',
        SUPABASE_SECRET_KEY: 'sec',
      })
    ).toEqual({
      status: 'ready',
      configured: true,
      missing: [],
      invalid: [],
    });
  });

  it('logs missing/invalid Supabase variable names on partial config without ever logging secret values', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const secretVal = 'secret_never_print_this_value_12345';

    logPartialSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      SUPABASE_SECRET_KEY: secretVal,
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const logged = String(spy.mock.calls[0]?.[0] ?? '');
    expect(logged).toContain('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
    expect(logged).not.toContain(secretVal);
    expect(logged).not.toContain('abc.supabase.co');
    spy.mockRestore();
  });

  it('throws AppError(CONFIG_MISSING, 503) for incomplete full env without secret fallbacks', () => {
    expect(isFullServerEnvConfigured({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' })).toBe(false);

    try {
      parseFullEnv({
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      });
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      const appErr = err as AppError;
      expect(appErr.code).toBe('CONFIG_MISSING');
      expect(appErr.status).toBe(503);
      expect(appErr.message).toContain('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
      expect(appErr.message).toContain('SUPABASE_SECRET_KEY');
    }
  });
});
