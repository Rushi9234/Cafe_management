import { describe, expect, it } from 'vitest';
import { parseServerEnv } from '@/server/env';

describe('server env validation (Phase 1)', () => {
  it('accepts a valid NEXT_PUBLIC_SITE_URL', () => {
    const env = parseServerEnv({ NEXT_PUBLIC_SITE_URL: 'https://alandi.example.com' });
    expect(env.NEXT_PUBLIC_SITE_URL).toBe('https://alandi.example.com');
  });

  it('throws with variable name when NEXT_PUBLIC_SITE_URL is missing', () => {
    expect(() => parseServerEnv({})).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it('throws with variable name when NEXT_PUBLIC_SITE_URL is blank', () => {
    expect(() => parseServerEnv({ NEXT_PUBLIC_SITE_URL: '   ' })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it('throws with variable name when NEXT_PUBLIC_SITE_URL is not a URL', () => {
    expect(() => parseServerEnv({ NEXT_PUBLIC_SITE_URL: 'not-a-url' })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
});
