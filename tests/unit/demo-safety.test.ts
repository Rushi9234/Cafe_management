import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const notFoundMock = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  notFound: () => notFoundMock(),
}));

import {
  answerDemoQuestion,
  computeDemoOverviewAnalytics,
  computeLocalizedDemoSuggestions,
} from '@/lib/demo-analytics';
import { localizeDemoText } from '@/lib/demo-i18n';
import {
  cancelDemoOrderAsGuest,
  computeDemoSalesReport,
  computeDemoSuggestions,
  createSeedDemoState,
  loadDemoState,
  markDemoOrderPaid,
  moveDemoOrder,
  placeDemoOrder,
  resetDemoState,
  saveDemoState,
} from '@/lib/demo-store';
import { todayIstDate } from '@/lib/dates';
import {
  cartKeyForSlug,
  ordersKeyForSlug,
  safeRandomUuid,
  tableKeyForSlug,
} from '@/lib/guest-storage';
import DemoAdminPage from '@/app/demo/admin/page';
import DemoPage from '@/app/demo/page';

describe('Part 4 /demo isolation, localization, seasonal analytics, AI & lifecycle', () => {
  const origDemo = process.env.DEMO_ENABLED;
  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const origSec = process.env.SUPABASE_SECRET_KEY;

  afterEach(() => {
    if (origDemo === undefined) delete process.env.DEMO_ENABLED;
    else process.env.DEMO_ENABLED = origDemo;
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origPub === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = origPub;
    if (origSec === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = origSec;
    resetDemoState();
    vi.clearAllMocks();
  });

  it('returns 404 (notFound) for /demo and /demo/admin when DEMO_ENABLED !== "true"', () => {
    delete process.env.DEMO_ENABLED;
    expect(() => DemoPage()).toThrow('NEXT_NOT_FOUND');
    expect(() => DemoAdminPage()).toThrow('NEXT_NOT_FOUND');

    process.env.DEMO_ENABLED = 'false';
    expect(() => DemoPage()).toThrow('NEXT_NOT_FOUND');
    expect(() => DemoAdminPage()).toThrow('NEXT_NOT_FOUND');
  });

  it('renders /demo and /demo/admin when DEMO_ENABLED === "true" even with Supabase env vars missing', () => {
    process.env.DEMO_ENABLED = 'true';
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;

    expect(() => DemoPage()).not.toThrow();
    expect(() => DemoAdminPage()).not.toThrow();
    expect(notFoundMock).not.toHaveBeenCalled();
  });

  it('seeds multi-season orders with high/low demand, Table 2 live dine-in order, and localized analytics/AI', () => {
    const state = createSeedDemoState();
    expect(state.orders.length).toBeGreaterThanOrEqual(150);
    expect(state.items.length).toBeGreaterThanOrEqual(16);
    expect(state.settings).not.toHaveProperty('upiId');

    // Table 2 live dine-in order exists out of the box
    expect(
      state.orders.some(
        (o) => o.status === 'new' && o.mode === 'dine_in' && o.tableNo === '2'
      )
    ).toBe(true);

    const today = todayIstDate();
    const report = computeDemoSalesReport(state, '2020-01-01', today);
    expect(report.summary.orders).toBeGreaterThanOrEqual(140);
    expect(report.paidSummary.paidOrders).toBeGreaterThan(0);

    const suggestions = computeDemoSuggestions(state);
    expect(suggestions.ready).toBe(true);
    expect(suggestions.suggestions.length).toBeGreaterThan(0);

    const hiSuggestions = computeLocalizedDemoSuggestions(state, 'hi');
    expect(hiSuggestions.ready).toBe(true);
    expect(hiSuggestions.suggestions[0]?.text).toMatch(/[\u0900-\u097F]/);

    // Overview analytics covers revenue, high/low demand, seasons, tables, and improvements
    const overviewEn = computeDemoOverviewAnalytics(state, 'en');
    const overviewHi = computeDemoOverviewAnalytics(state, 'hi');
    const overviewMr = computeDemoOverviewAnalytics(state, 'mr');
    expect(overviewEn.highDemand.length).toBe(5);
    expect(overviewEn.lowDemand.length).toBe(5);
    expect(overviewEn.seasons.length).toBe(3);
    for (const s of overviewEn.seasons) {
      expect(s.orders).toBeGreaterThan(0);
      expect(s.topItems.length).toBeGreaterThan(0);
    }
    expect(overviewEn.byTable.some((t) => t.tableNo === '2')).toBe(true);
    expect(overviewEn.improvements.length).toBeGreaterThanOrEqual(3);
    expect(overviewEn.sparkRevenue14d.length).toBe(14);
    expect(overviewEn.revenueSeries.week.length).toBe(7);
    expect(overviewEn.revenueSeries.month.length).toBe(6);
    expect(overviewEn.revenueSeries.year.length).toBe(12);
    expect(overviewEn.categoryShare.length).toBeGreaterThan(0);
    expect(overviewEn.weeklyModeSeries.length).toBe(7);
    expect(overviewEn.itemsServedTotal).toBeGreaterThan(0);
    expect(overviewHi.highDemand[0]?.name).toMatch(/[\u0900-\u097F]/);
    expect(overviewMr.highDemand[0]?.name).toMatch(/[\u0900-\u097F]/);

    // Localized catalog covers every seeded item and category
    for (const item of state.items) {
      expect(localizeDemoText(item.name, 'hi')).not.toBe(item.name);
      expect(localizeDemoText(item.name, 'mr')).not.toBe(item.name);
    }

    // Multilingual grounded AI answers for seasons, low demand, tables, improvements, and top sellers
    expect(answerDemoQuestion(state, 'What sold best this week?', 'en').rows.length).toBeGreaterThan(0);
    const seasonHi = answerDemoQuestion(state, 'किस मौसम में क्या ज़्यादा बिकता है?', 'hi');
    expect(seasonHi.rows.length).toBe(3);
    expect(seasonHi.answer).toMatch(/[\u0900-\u097F]/);

    const lowMr = answerDemoQuestion(state, 'कोणत्या पदार्थांची मागणी कमी आहे?', 'mr');
    expect(lowMr.rows.length).toBeGreaterThan(0);
    expect(lowMr.answer).toMatch(/[\u0900-\u097F]/);

    const improveEn = answerDemoQuestion(state, 'How can we improve?', 'en');
    expect(improveEn.rows.length).toBeGreaterThanOrEqual(3);

    const tableEn = answerDemoQuestion(state, 'Orders by table', 'en');
    expect(tableEn.rows.length).toBeGreaterThan(0);
  });

  it('places demo orders, validates state transitions and 4-digit codes, and resets cleanly', () => {
    const initial = createSeedDemoState();
    const { nextState: placedState, order } = placeDemoOrder(initial, {
      mode: 'pickup',
      tableNo: null,
      guestName: 'Asha',
      guestPhone: '9876543210',
      address: null,
      note: 'Extra spicy',
      payMethod: 'cash',
      totalPaise: 99999,
      items: [
        {
          itemId: 'item-chai',
          itemName: 'Masala Chai',
          variantName: 'Large',
          qty: 2,
          unitPaise: 4500,
          lineTotalPaise: 9000,
          addons: ['Extra Ginger'],
        },
      ],
    });

    expect(order.status).toBe('new');
    expect(order.note).toBe('Extra spicy');
    expect(order.totalPaise).toBe(9000);
    expect(order.code).toMatch(/^\d{4}$/);

    expect(moveDemoOrder(placedState, order.id, 'ready')).toEqual({
      ok: false,
      code: 'BAD_TRANSITION',
    });

    const cookingRes = moveDemoOrder(placedState, order.id, 'cooking');
    expect(cookingRes.ok).toBe(true);
    if (!cookingRes.ok) return;

    expect(cancelDemoOrderAsGuest(cookingRes.nextState, order.id)).toEqual({
      ok: false,
      code: 'ALREADY_MOVED',
    });

    const readyRes = moveDemoOrder(cookingRes.nextState, order.id, 'ready');
    expect(readyRes.ok).toBe(true);
    if (!readyRes.ok) return;

    expect(moveDemoOrder(readyRes.nextState, order.id, 'done', { code: '' })).toEqual({
      ok: false,
      code: 'BAD_CODE',
    });
    expect(
      moveDemoOrder(readyRes.nextState, order.id, 'done', {
        code: '0000' === order.code ? '1111' : '0000',
      })
    ).toEqual({
      ok: false,
      code: 'BAD_CODE',
    });

    const doneRes = moveDemoOrder(readyRes.nextState, order.id, 'done', {
      code: order.code,
    });
    expect(doneRes.ok).toBe(true);
    if (!doneRes.ok) return;

    const paidState = markDemoOrderPaid(doneRes.nextState, order.id);
    expect(paidState.orders.find((o) => o.id === order.id)?.paidAt).not.toBeNull();

    saveDemoState({
      ...paidState,
      settings: { ...paidState.settings, takingOrders: false },
    });
    expect(loadDemoState().settings.takingOrders).toBe(false);

    const afterReset = resetDemoState();
    expect(afterReset.settings.takingOrders).toBe(true);
    expect(afterReset.orders.some((o) => o.id === order.id)).toBe(false);
  });

  it('keeps demo data and UI isolated from Supabase clients, server logic, and demo-store imports', () => {
    const serverDir = path.join(process.cwd(), 'src', 'server');
    for (const f of fs.readdirSync(serverDir)) {
      const content = fs.readFileSync(path.join(serverDir, f), 'utf8');
      expect(content).not.toContain('demo-store');
      expect(content).not.toContain('demo-analytics');
      expect(content).not.toContain('components/demo');
    }

    for (const libFile of ['demo-store.ts', 'demo-analytics.ts', 'demo-i18n.ts']) {
      const src = fs.readFileSync(path.join(process.cwd(), 'src', 'lib', libFile), 'utf8');
      expect(src).not.toContain('@supabase');
      expect(src).not.toContain('@/server/supabase');
    }

    const demoComponentsDir = path.join(process.cwd(), 'src', 'components', 'demo');
    for (const f of fs.readdirSync(demoComponentsDir)) {
      const content = fs.readFileSync(path.join(demoComponentsDir, f), 'utf8');
      expect(content).not.toContain('@supabase');
      expect(content).not.toContain('@/server/supabase');
      expect(content).not.toContain('placeOrderAction');
      expect(content).not.toContain('createBookingAction');
    }
  });

  it('recalculates demo overview analytics dynamically across date, mode, and category filters', () => {
    const state = createSeedDemoState();
    const allView = computeDemoOverviewAnalytics(state, 'en', {
      range: 'all',
      mode: 'all',
      category: 'all',
    });
    const dineIn7d = computeDemoOverviewAnalytics(state, 'en', {
      range: '7d',
      mode: 'dine_in',
      category: 'all',
    });
    expect(allView.totalRevenuePaise).toBeGreaterThan(dineIn7d.totalRevenuePaise);
    expect(dineIn7d.modeBreakdown.every((m) => m.key === 'dine_in')).toBe(true);
    expect(dineIn7d.hourlyDemand.length).toBeGreaterThan(0);

    const firstCat = allView.availableCategories[0]?.rawName ?? 'Chai & Coffee';
    const catScoped = computeDemoOverviewAnalytics(state, 'en', {
      range: 'all',
      mode: 'all',
      category: firstCat,
    });
    expect(catScoped.totalRevenuePaise).toBeGreaterThan(0);
    expect(catScoped.totalRevenuePaise).toBeLessThan(allView.totalRevenuePaise);
    expect(catScoped.highDemand.every((item) => item.categoryName.length > 0)).toBe(true);
  });

  it('provides cafe-scoped guest storage keys and safe UUID generation without crypto.randomUUID', () => {
    expect(cartKeyForSlug('bombay')).toBe('alandi_cart_bombay');
    expect(cartKeyForSlug('mauli')).toBe('alandi_cart_mauli');
    expect(ordersKeyForSlug('bombay')).toBe('alandi_orders_bombay');
    expect(tableKeyForSlug('mauli')).toBe('alandi_table_mauli');
    expect(safeRandomUuid()).toMatch(/^[a-z0-9-]+$/i);
  });
});
