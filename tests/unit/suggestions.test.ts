import { describe, expect, it } from 'vitest';
import {
  buildSuggestionsFromData,
  type SuggestionOrderRow,
} from '@/lib/suggestions-engine';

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
