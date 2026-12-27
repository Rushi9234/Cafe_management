import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCartLineKey, reconcileCart, type CartLine, type MenuLookupItem } from '@/lib/cart';
import { AppError } from '@/lib/errors';

const mockRpc = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }),
  }),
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

import { signTableToken } from '@/server/table-sig';

describe('cart reconciliation and guest orders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const menu: MenuLookupItem[] = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Margherita',
      photo: '/menu/margherita.webp',
      soldOut: false,
      variants: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Small', pricePaise: 10900 }],
      addons: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Cheese', pricePaise: 3000 }],
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'Sold Out Burger',
      photo: '/menu/burger.webp',
      soldOut: true,
      variants: [{ id: '55555555-5555-4555-8555-555555555555', name: 'Classic', pricePaise: 6900 }],
      addons: [],
    },
  ];

  it('detects sold-out, removed, and price-changed items without dropping them silently', () => {
    const lines: CartLine[] = [
      {
        key: makeCartLineKey(menu[0].id, menu[0].variants[0].id, []),
        itemId: menu[0].id,
        variantId: menu[0].variants[0].id,
        addonIds: [],
        qty: 2,
        displayUnitPaise: 9900, // old price was 9900, live is 10900
        displayName: 'Margherita',
        displayOptions: 'Small',
        photo: '/menu/margherita.webp',
      },
      {
        key: makeCartLineKey(menu[1].id, menu[1].variants[0].id, []),
        itemId: menu[1].id,
        variantId: menu[1].variants[0].id,
        addonIds: [],
        qty: 1,
        displayUnitPaise: 6900,
        displayName: 'Sold Out Burger',
        displayOptions: 'Classic',
        photo: '/menu/burger.webp',
      },
      {
        key: 'missing',
        itemId: '99999999-9999-4999-8999-999999999999',
        variantId: '99999999-9999-4999-8999-999999999998',
        addonIds: [],
        qty: 1,
        displayUnitPaise: 5000,
        displayName: 'Old Item',
        displayOptions: '',
        photo: '/menu/fries.webp',
      },
    ];

    const res = reconcileCart(lines, menu);
    expect(res.lines).toHaveLength(3);
    expect(res.lines[0].status).toBe('price_changed');
    expect(res.lines[0].currentUnitPaise).toBe(10900);
    expect(res.lines[1].status).toBe('sold_out');
    expect(res.lines[2].status).toBe('removed');
    expect(res.hasBlockingIssues).toBe(true);
    expect(res.hasPriceChanges).toBe(true);
    expect(res.subtotalPaise).toBe(21800);
  });

  it('enforces dual rate limits (browser + network) and calls place_order', async () => {
    const secret = 'test_table_secret_123';
    mockMaybeSingle.mockResolvedValue({ data: { id: 'cafe-uuid', table_secret: secret }, error: null });
    mockRpc
      .mockResolvedValueOnce({ data: true, error: null }) // order_browser
      .mockResolvedValueOnce({ data: true, error: null }) // order_net
      .mockResolvedValueOnce({
        data: [{ order_id: 'ord-1', token: 48, track_key: 'tk-1', code: '8305', total: 10900 }],
        error: null,
      });

    const out = await placeOrder(
      {
        cafeSlug: 'bombay',
        idemKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        mode: 'dine_in',
        pay: 'counter',
        table: 4,
        tableSig: signTableToken('bombay', 4, secret),
        lines: [{ item: menu[0].id, variant: menu[0].variants[0].id, addons: [], qty: 1 }],
      },
      { browserId: 'browser-1', ip: '1.2.3.4' }
    );

    expect(out.token).toBe(48);
    expect(mockRpc).toHaveBeenNthCalledWith(
      1,
      'rate_ok',
      expect.objectContaining({ p_max: 5, p_seconds: 600 })
    );
    expect(mockRpc).toHaveBeenNthCalledWith(
      2,
      'rate_ok',
      expect.objectContaining({ p_max: 60, p_seconds: 600 })
    );
  });

  it('maps CLOSED error and rejects non-UUID trackKey lookups', async () => {
    const secret = 'test_table_secret_123';
    mockMaybeSingle.mockResolvedValue({ data: { id: 'cafe-uuid', table_secret: secret }, error: null });
    mockRpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'CLOSED' } });

    await expect(
      placeOrder(
        {
          cafeSlug: 'bombay',
          idemKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab',
          mode: 'dine_in',
          pay: 'counter',
          table: 2,
          tableSig: signTableToken('bombay', 2, secret),
          lines: [{ item: menu[0].id, variant: menu[0].variants[0].id, addons: [], qty: 1 }],
        },
        { browserId: 'browser-1', ip: '1.2.3.4' }
      )
    ).rejects.toMatchObject({ code: 'CLOSED' });

    // Non-UUID trackKey (like token number "48") returns null immediately
    expect(await getOrderByTrackKey('48')).toBeNull();
    expect(AppError).toBeDefined();
  });
});
