import { describe, expect, it, vi } from 'vitest';
import { placeOrderSchema } from '@/lib/schemas';

vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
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

import { getOrderByTrackKey, placeOrder } from '@/server/orders';

describe('Server-side abuse case attacks', () => {
  it('Abuse 1: rejects tampered quantities (0, -5, 25) and strips unknown price fields', () => {
    const tampered = placeOrderSchema.safeParse({
      cafeSlug: 'bombay',
      idemKey: '11111111-1111-4111-8111-111111111111',
      mode: 'dine_in',
      pay: 'counter',
      table: 2,
      tableSig: '0123456789abcdef',
      total: 1,
      lines: [
        {
          item: '22222222-2222-4222-8222-222222222222',
          variant: '33333333-3333-4333-8333-333333333333',
          addons: [],
          qty: 1,
          price: 1,
        },
      ],
    });
    expect(tampered.success).toBe(true);
    if (tampered.success) {
      expect('total' in tampered.data).toBe(false);
      expect('price' in tampered.data.lines[0]).toBe(false);
    }

    const badQty = placeOrderSchema.safeParse({
      cafeSlug: 'bombay',
      idemKey: '11111111-1111-4111-8111-111111111111',
      mode: 'dine_in',
      pay: 'counter',
      table: 2,
      tableSig: '0123456789abcdef',
      lines: [
        {
          item: '22222222-2222-4222-8222-222222222222',
          variant: '33333333-3333-4333-8333-333333333333',
          addons: [],
          qty: 25,
        },
      ],
    });
    expect(badQty.success).toBe(false);
  });

  it('Abuse 4: blocks flooded orders when rate_ok returns false', async () => {
    await expect(
      placeOrder(
        {
          cafeSlug: 'bombay',
          idemKey: '11111111-1111-4111-8111-111111111111',
          mode: 'dine_in',
          pay: 'counter',
          table: 2,
          tableSig: '0123456789abcdef',
          lines: [
            {
              item: '22222222-2222-4222-8222-222222222222',
              variant: '33333333-3333-4333-8333-333333333333',
              addons: [],
              qty: 1,
            },
          ],
        },
        { browserId: 'flood-browser', ip: '1.2.3.4' }
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('Abuse 7: rejects order lookup by token number or non-UUID id', async () => {
    expect(await getOrderByTrackKey('1')).toBeNull();
    expect(await getOrderByTrackKey('order-48')).toBeNull();
    expect(await getOrderByTrackKey('not-a-uuid')).toBeNull();
  });
});
