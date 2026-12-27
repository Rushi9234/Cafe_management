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
  authenticateDemoAccount,
  computeDemoSalesReport,
  computeDemoSuggestions,
  createSeedDemoState,
} from '@/lib/demo-store';
import { todayIstDate } from '@/lib/dates';
import DemoAdminPage from '@/app/demo/admin/page';
import DemoPage from '@/app/demo/page';

describe('Part E /demo safety & seeded analytics', () => {
  const origDemo = process.env.DEMO_ENABLED;

  afterEach(() => {
    if (origDemo === undefined) delete process.env.DEMO_ENABLED;
    else process.env.DEMO_ENABLED = origDemo;
    vi.clearAllMocks();
  });

  it('renders /demo and /demo/admin by default and returns 404 only when DEMO_ENABLED === "false"', () => {
    delete process.env.DEMO_ENABLED;
    expect(() => DemoPage()).not.toThrow();
    expect(() => DemoAdminPage()).not.toThrow();

    process.env.DEMO_ENABLED = 'true';
    expect(() => DemoPage()).not.toThrow();
    expect(() => DemoAdminPage()).not.toThrow();
    expect(notFoundMock).not.toHaveBeenCalled();

    process.env.DEMO_ENABLED = 'false';
    expect(() => DemoPage()).toThrow('NEXT_NOT_FOUND');
    expect(() => DemoAdminPage()).toThrow('NEXT_NOT_FOUND');
  });

  it('authenticates Rushikesh kedar (0/123456) and admin (admin/admin123) in demo only', () => {
    expect(authenticateDemoAccount('0', '123456')).toBe('0');
    expect(authenticateDemoAccount('admin', 'admin123')).toBe('admin');
    expect(authenticateDemoAccount('0', 'wrong')).toBeNull();
    expect(authenticateDemoAccount('admin', '123456')).toBeNull();
  });

  it('seeds 60 days of IST orders for both Rushikesh kedar (0) and admin', () => {
    const adminState = createSeedDemoState(new Date(), 'admin');
    const rushikeshState = createSeedDemoState(new Date(), '0');

    expect(adminState.orders.length).toBeGreaterThanOrEqual(45);
    expect(rushikeshState.orders.length).toBeGreaterThanOrEqual(45);
    expect(rushikeshState.settings.name).toContain('Rushikesh kedar');
    expect(rushikeshState.orders[0].token).not.toBe(adminState.orders[0].token);

    const today = todayIstDate();
    const report = computeDemoSalesReport(rushikeshState, '2020-01-01', today);
    expect(report.summary.orders).toBeGreaterThanOrEqual(40);
    expect(report.paidSummary.paidOrders).toBeGreaterThan(0);

    const suggestions = computeDemoSuggestions(rushikeshState);
    expect(suggestions.ready).toBe(true);
    expect(suggestions.suggestions.length).toBeGreaterThan(0);

    const ans = answerDemoQuestion(rushikeshState, 'What sold best this week?');
    expect(ans.reportName).toBe('best_sellers');
    expect(ans.rows.length).toBeGreaterThan(0);
  });

  it('never imports demo-store or components/demo from src/server/', () => {
    const serverDir = path.join(process.cwd(), 'src', 'server');
    const files = fs.readdirSync(serverDir);
    for (const f of files) {
      const content = fs.readFileSync(path.join(serverDir, f), 'utf8');
      expect(content).not.toContain('demo-store');
      expect(content).not.toContain('components/demo');
    }
  });
});
