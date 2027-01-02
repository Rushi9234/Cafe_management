import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockSupabaseFrom = vi.fn();

vi.mock('next/cache', () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => undefined,
    getAll: () => [],
    set: () => {},
  }),
  headers: async () => new Headers(),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (...args: unknown[]) => mockSupabaseFrom(...args),
    rpc: vi.fn(),
  }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
}));

function inspectElement(node: unknown): string {
  const seen = new WeakSet<object>();
  const parts: string[] = [];

  function walk(val: unknown) {
    if (val === null || val === undefined || typeof val === 'boolean') return;
    if (typeof val === 'string' || typeof val === 'number') {
      parts.push(String(val));
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) walk(item);
      return;
    }
    if (typeof val === 'object') {
      if (seen.has(val)) return;
      seen.add(val);
      const obj = val as Record<string, unknown>;
      if (obj.props && typeof obj.props === 'object') {
        walk(obj.props);
      } else {
        for (const [k, v] of Object.entries(obj)) {
          if (k === '_owner' || k === 'ref' || k === 'type') continue;
          if (k === 'configMissing' && v === true) parts.push('configMissing:true');
          walk(v);
        }
      }
    }
  }

  walk(node);
  return parts.join(' ');
}

const ENV_KEYS = [
  'NEXT_PUBLIC_SITE_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'RATE_SALT',
  'CRON_SECRET',
  'DEMO_ENABLED',
] as const;

describe('Part 3: graceful missing-environment handling across guest, staff, DB, and demo paths', () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it('rejects partial or invalid Supabase config in getCafeMenu without falling back to sample data', async () => {
    const { getCafeMenu } = await import('@/server/menu');

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    await expect(getCafeMenu('bombay')).rejects.toMatchObject({
      code: 'CONFIG_MISSING',
      status: 503,
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'invalid-url';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'pub';
    process.env.SUPABASE_SECRET_KEY = 'sec';
    await expect(getCafeMenu('mauli')).rejects.toMatchObject({
      code: 'CONFIG_MISSING',
      status: 503,
    });
  });

  it('never falls back to sample data when Supabase IS configured and live DB query fails or cafe is missing', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://live.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'pub';
    process.env.SUPABASE_SECRET_KEY = 'sec';
    process.env.RATE_SALT = '0123456789abcdef';
    process.env.CRON_SECRET = 'fedcba9876543210';

    const { getCafeMenu } = await import('@/server/menu');

    // DB error
    mockSupabaseFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: { message: 'connection refused' } }),
        }),
      }),
    });
    await expect(getCafeMenu('bombay')).rejects.toMatchObject({
      code: 'UNKNOWN',
      status: 503,
    });

    // Missing cafe row in live DB
    mockSupabaseFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    });
    await expect(getCafeMenu('bombay')).rejects.toMatchObject({
      code: 'NO_CAFE',
      status: 404,
    });
  });

  it('serves explicit Sample prices preview on getCafeMenu only when Supabase is completely unconfigured', async () => {
    const { getCafeMenu } = await import('@/server/menu');
    const menu = await getCafeMenu('bombay');
    expect(menu.slug).toBe('bombay');
    expect(menu.takingOrders).toBe(false);
    expect(menu.pricesNote).toBeTruthy();
    expect(menu.items.length).toBeGreaterThan(0);
  });

  it('fails safely with CONFIG_MISSING (503) on DB-dependent functions when Supabase is missing', async () => {
    const { AppError } = await import('@/lib/errors');
    const { placeOrder, getOrderByTrackKey } = await import('@/server/orders');
    const { createBooking } = await import('@/server/bookings');
    const { requireStaff } = await import('@/server/auth');

    await expect(
      placeOrder(
        {
          cafeSlug: 'bombay',
          idemKey: '11111111-1111-4111-8111-111111111111',
          mode: 'pickup',
          pay: 'counter',
          name: 'Riya',
          phone: '9876543210',
          lines: [
            {
              item: '22222222-2222-4222-8222-222222222222',
              variant: '33333333-3333-4333-8333-333333333333',
              addons: [],
              qty: 1,
            },
          ],
        },
        { browserId: 'b1', ip: '1.2.3.4' }
      )
    ).rejects.toMatchObject({ code: 'CONFIG_MISSING', status: 503 });

    await expect(
      createBooking(
        {
          cafeSlug: 'bombay',
          name: 'Riya',
          phone: '9876543210',
          at: '2026-12-31T13:30:00.000Z',
          guests: 2,
        },
        { browserId: 'b1', ip: '1.2.3.4' }
      )
    ).rejects.toMatchObject({ code: 'CONFIG_MISSING', status: 503 });

    await expect(
      getOrderByTrackKey('11111111-1111-4111-8111-111111111111')
    ).rejects.toMatchObject({ code: 'CONFIG_MISSING', status: 503 });

    await expect(requireStaff('bombay', 'kitchen')).rejects.toBeInstanceOf(AppError);
    await expect(requireStaff('bombay', 'kitchen')).rejects.toMatchObject({
      code: 'CONFIG_MISSING',
      status: 503,
    });
  });

  it('returns configMissing on requireStaffPage without bypassing auth', async () => {
    const { requireStaffPage } = await import('@/server/staff-page');
    const res = await requireStaffPage('bombay', 'kitchen');
    expect(res).toEqual({
      ok: false,
      forbidden: false,
      configMissing: true,
      lang: 'en',
    });
  });

  it('renders home, cafe unavailable state, staff login fallback, and demo pages cleanly without Supabase', async () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.DEMO_ENABLED = 'true';

    const { default: HomePage } = await import('@/app/page');
    const homeEl = await HomePage();
    const homeText = inspectElement(homeEl);
    expect(homeText).toContain('Try the demo');
    expect(homeText).toContain('Alandi Cafes');

    const { default: StaffLoginPage } = await import('@/app/staff/login/page');
    const loginEl = await StaffLoginPage();
    expect(inspectElement(loginEl)).toContain('configMissing:true');

    const { default: StaffOrdersPage } = await import('@/app/staff/[cafe]/orders/page');
    const ordersEl = await StaffOrdersPage({
      params: Promise.resolve({ cafe: 'bombay' }),
    });
    expect(inspectElement(ordersEl)).toContain('configMissing:true');

    const { default: DemoPage } = await import('@/app/demo/page');
    const { default: DemoAdminPage } = await import('@/app/demo/admin/page');
    expect(DemoPage()).toBeTruthy();
    expect(DemoAdminPage()).toBeTruthy();

    // CafePage shows unavailable state (not sample menu) when partial Supabase config is present
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://partial.supabase.co';
    const { default: CafePage } = await import('@/app/[cafe]/page');
    const cafeUnavailableEl = await CafePage({
      params: Promise.resolve({ cafe: 'bombay' }),
      searchParams: Promise.resolve({}),
    });
    expect(inspectElement(cafeUnavailableEl)).toContain('Menu is unavailable right now.');
  }, 15_000);
});
