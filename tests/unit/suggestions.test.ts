import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSuggestionsFromData,
  type SuggestionOrderRow,
} from '@/lib/suggestions-engine';

const requireStaffMock = vi.fn();
const rpcMock = vi.fn();
const itemsSelectMock = vi.fn();
const ordersRangeMock = vi.fn();
const observedOrdersSelect: string[] = [];
const observedOrderCalls: Array<{ col: string; ascending: boolean }> = [];
const observedNeqCalls: Array<{ col: string; val: unknown }> = [];
const observedRanges: Array<[number, number]> = [];

vi.mock('@/server/auth', () => ({
  requireStaff: (...args: unknown[]) => requireStaffMock(...args),
}));

vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (table: string) => {
      if (table === 'orders') {
        const builder: Record<string, unknown> = {
          select: (cols: string) => {
            observedOrdersSelect.push(cols);
            return builder;
          },
          eq: () => builder,
          neq: (col: string, val: unknown) => {
            observedNeqCalls.push({ col, val });
            return builder;
          },
          is: () => builder,
          gte: () => builder,
          lte: () => builder,
          order: (col: string, opts?: { ascending?: boolean }) => {
            observedOrderCalls.push({ col, ascending: opts?.ascending ?? true });
            return builder;
          },
          limit: () => builder,
          range: (from: number, to: number) => {
            observedRanges.push([from, to]);
            return ordersRangeMock(from, to);
          },
        };
        return builder;
      }
      if (table === 'items') {
        return {
          select: () => ({
            eq: () => ({
              is: () => itemsSelectMock(),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

import { getOwnerSuggestions } from '@/server/suggestions';

function makeOrders(count: number, days: number): SuggestionOrderRow[] {
  const rows: SuggestionOrderRow[] = [];
  for (let i = 0; i < count; i++) {
    const dayOffset = i % days;
    const istDate = `2026-12-${String(dayOffset + 1).padStart(2, '0')}`;
    const weekdayIst = (2 + dayOffset) % 7;
    rows.push({
      istDate,
      hourIst: i % 3 === 0 ? 18 : 10,
      weekdayIst,
      cookMinutes: 18,
      items: [
        { itemId: 'chai', name: 'Masala Chai', qty: 2 },
        ...(i < 10 ? [{ itemId: 'bun', name: 'Bun Maska', qty: 1 }] : []),
      ],
    });
  }
  return rows;
}

describe('Part D deterministic suggestions engine', () => {
  it('returns ready: false when fewer than 30 orders or fewer than 14 days', () => {
    const lowOrders = buildSuggestionsFromData({
      recentOrders: makeOrders(29, 14),
      priorItemCounts: {},
      activeMenuItems: [],
      cancellations: [],
    });
    expect(lowOrders.ready).toBe(false);
    expect(lowOrders.suggestions).toEqual([]);

    const lowDays = buildSuggestionsFromData({
      recentOrders: makeOrders(35, 13),
      priorItemCounts: {},
      activeMenuItems: [],
      cancellations: [],
    });
    expect(lowDays.ready).toBe(false);
  });

  it('produces rising, falling, zero-sales, peak hour, quiet day, pair combo, cancellations, and slow cook suggestions', () => {
    const res = buildSuggestionsFromData({
      recentOrders: makeOrders(32, 14),
      priorItemCounts: {
        chai: { name: 'Masala Chai', qty: 20 }, // 64 vs 20 -> +220%
        poha: { name: 'Kanda Poha', qty: 10 }, // 0 vs 10 -> -100%
      },
      activeMenuItems: [
        { id: 'chai', name: 'Masala Chai', soldOut: false },
        { id: 'bun', name: 'Bun Maska', soldOut: false },
        { id: 'cake', name: 'Walnut Cake', soldOut: false },
      ],
      cancellations: [{ reason: 'Out of stock', orders: 4 }],
    });

    expect(res.ready).toBe(true);
    const kinds = res.suggestions.map((s) => s.kind);
    expect(kinds).toContain('rising');
    expect(kinds).toContain('falling');
    expect(kinds).toContain('zero_sales');
    expect(kinds).toContain('peak_hour');
    expect(kinds).toContain('quiet_day');
    expect(kinds).toContain('pair_combo');
    expect(kinds).toContain('cancellations');
    expect(kinds).toContain('slow_cook');

    const zero = res.suggestions.find((s) => s.kind === 'zero_sales');
    expect(zero?.text).toContain('Walnut Cake');
    const cxl = res.suggestions.find((s) => s.kind === 'cancellations');
    expect(cxl?.text).toContain('Out of stock');
  });
});

describe('getOwnerSuggestions DB query and >1000-row pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    observedOrdersSelect.length = 0;
    observedOrderCalls.length = 0;
    observedNeqCalls.length = 0;
    observedRanges.length = 0;

    requireStaffMock.mockResolvedValue({
      userId: 'u-owner',
      cafeId: 'cafe-1',
      cafeSlug: 'bombay',
      role: 'owner',
    });
    itemsSelectMock.mockResolvedValue({
      data: [{ id: 'item-1', name: 'Masala Chai', sold_out: false }],
      error: null,
    });
    rpcMock.mockResolvedValue({ data: [], error: null });
  });

  it('uses real orders/order_items column names and paginates deterministically past 1,000 rows without duplicates or omissions', async () => {
    const now = new Date();
    const allRows = Array.from({ length: 1250 }, (_, idx) => {
      const d = new Date(now.getTime() - (idx % 14) * 86_400_000);
      const istMs = d.getTime() + 330 * 60_000;
      const istDate = new Date(istMs).toISOString().slice(0, 10);
      return {
        id: `ord-${String(idx).padStart(4, '0')}`,
        order_date: istDate,
        created_at: d.toISOString(),
        cooking_started_at: d.toISOString(),
        ready_at: new Date(d.getTime() + 18 * 60_000).toISOString(),
        order_items: [{ item_id: 'item-1', name: 'Masala Chai', qty: 1 }],
      };
    });

    ordersRangeMock.mockImplementation(async (from: number, to: number) => ({
      data: allRows.slice(from, to + 1),
      error: null,
    }));

    const result = await getOwnerSuggestions('bombay');

    expect(observedOrdersSelect[0]).toContain('cooking_started_at');
    expect(observedOrdersSelect[0]).not.toContain('cooking_at');
    expect(observedOrdersSelect[0]).not.toContain('cancelled_at');
    expect(observedOrdersSelect[0]).toContain('order_items(item_id, name, qty)');
    expect(observedOrdersSelect[0]).not.toContain('item_name');
    expect(observedNeqCalls).toContainEqual({ col: 'status', val: 'cancelled' });

    expect(observedOrderCalls.length).toBeGreaterThanOrEqual(2);
    expect(observedRanges).toEqual([
      [0, 999],
      [1000, 1999],
      [1250, 2249],
    ]);
    expect(result.ready).toBe(true);
    expect(result.orderCount).toBe(1250);
  });

  it('continues paginating without omission or duplication when server max_rows is smaller than page size', async () => {
    const now = new Date();
    const allRows = Array.from({ length: 1050 }, (_, idx) => {
      const d = new Date(now.getTime() - (idx % 14) * 86_400_000);
      const istMs = d.getTime() + 330 * 60_000;
      const istDate = new Date(istMs).toISOString().slice(0, 10);
      return {
        id: `ord-cap-${String(idx).padStart(4, '0')}`,
        order_date: istDate,
        created_at: d.toISOString(),
        cooking_started_at: d.toISOString(),
        ready_at: new Date(d.getTime() + 15 * 60_000).toISOString(),
        order_items: [{ item_id: 'item-1', name: 'Masala Chai', qty: 1 }],
      };
    });

    // Simulate PostgREST db_max_rows = 300 even when caller requests 1,000 rows
    const SERVER_MAX_ROWS = 300;
    ordersRangeMock.mockImplementation(async (from: number, to: number) => ({
      data: allRows.slice(from, Math.min(to + 1, from + SERVER_MAX_ROWS)),
      error: null,
    }));

    const result = await getOwnerSuggestions('bombay');

    expect(observedRanges).toEqual([
      [0, 999],
      [300, 1299],
      [600, 1599],
      [900, 1899],
      [1050, 2049],
    ]);
    expect(result.ready).toBe(true);
    expect(result.orderCount).toBe(1050);
  });
});
