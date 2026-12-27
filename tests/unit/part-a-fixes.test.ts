import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sanitizeRedirectPath } from '@/lib/redirect';
import { signTableToken } from '@/server/table-sig';

const mockRpc = vi.fn();
const mockCafeMaybeSingle = vi.fn();

vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockCafeMaybeSingle,
        }),
      }),
    }),
  }),
  getSupabaseServerAuth: vi.fn(),
}));

vi.mock('@/server/env', () => ({
  getFullEnv: () => ({
    NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'pub',
    SUPABASE_SECRET_KEY: 'sec',
    RATE_SALT: '0123456789abcdef',
    CRON_SECRET: 'fedcba9876543210',
  }),
}));

import { placeOrder } from '@/server/orders';

describe('Part A launch fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sanitizeRedirectPath blocks external and protocol-relative URLs', () => {
    expect(sanitizeRedirectPath('/staff/bombay/orders')).toBe('/staff/bombay/orders');
    expect(sanitizeRedirectPath('https://evil.com')).toBe('/staff/set-password');
    expect(sanitizeRedirectPath('//evil.com')).toBe('/staff/set-password');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/staff/set-password');
    expect(sanitizeRedirectPath(undefined)).toBe('/staff/set-password');
  });

  it('rejects dine_in order when tableSig is missing or invalid, accepts valid sig', async () => {
    const secret = 'table_secret_12345678';
    mockCafeMaybeSingle.mockResolvedValue({
      data: { id: 'cafe-1', table_secret: secret },
      error: null,
    });
    mockRpc.mockResolvedValue({ data: true, error: null });

    const basePayload = {
      cafeSlug: 'bombay',
      idemKey: '11111111-1111-4111-8111-111111111111',
      mode: 'dine_in',
      pay: 'counter',
      table: 4,
      lines: [
        {
          item: '22222222-2222-4222-8222-222222222222',
          variant: '33333333-3333-4333-8333-333333333333',
          addons: [],
          qty: 1,
        },
      ],
    };

    // Missing tableSig rejected at schema level
    await expect(
      placeOrder(basePayload, { browserId: 'b1', ip: '1.2.3.4' })
    ).rejects.toMatchObject({ code: 'BAD_INPUT' });

    // Forged tableSig rejected at server signature check
    await expect(
      placeOrder(
        { ...basePayload, tableSig: '0000000000000000' },
        { browserId: 'b1', ip: '1.2.3.4' }
      )
    ).rejects.toMatchObject({ code: 'BAD_TABLE' });

    // Valid tableSig proceeds to place_order RPC
    const validSig = signTableToken('bombay', 4, secret);
    mockRpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({
        data: [{ order_id: 'o1', token: 1, track_key: 'tk1', code: '1234', total: 9900 }],
        error: null,
      });

    const ok = await placeOrder(
      { ...basePayload, tableSig: validSig },
      { browserId: 'b1', ip: '1.2.3.4' }
    );
    expect(ok.token).toBe(1);
  });
});
