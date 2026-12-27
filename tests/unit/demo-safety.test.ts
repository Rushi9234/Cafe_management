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

  it('returns 404 (notFound) for /demo and /demo/admin when DEMO_ENABLED !== "true"', () => {
    delete process.env.DEMO_ENABLED;
    expect(() => DemoPage()).toThrow('NEXT_NOT_FOUND');
    expect(() => DemoAdminPage()).toThrow('NEXT_NOT_FOUND');

    process.env.DEMO_ENABLED = 'false';
    expect(() => DemoPage()).toThrow('NEXT_NOT_FOUND');
    expect(() => DemoAdminPage()).toThrow('NEXT_NOT_FOUND');
  });

  it('renders /demo and /demo/admin only when DEMO_ENABLED === "true"', () => {
    process.env.DEMO_ENABLED = 'true';
    expect(() => DemoPage()).not.toThrow();
    expect(() => DemoAdminPage()).not.toThrow();
    expect(notFoundMock).not.toHaveBeenCalled();
  });

  it('seeds 60 days of IST orders with working sales report, suggestions, and demo AI answers', () => {
    const state = createSeedDemoState();
    expect(state.orders.length).toBeGreaterThanOrEqual(45);
    expect(state.items.length).toBeGreaterThanOrEqual(7);

    const today = todayIstDate();
    const report = computeDemoSalesReport(state, '2020-01-01', today);
    expect(report.summary.orders).toBeGreaterThanOrEqual(40);
    expect(report.paidSummary.paidOrders).toBeGreaterThan(0);

    const suggestions = computeDemoSuggestions(state);
    expect(suggestions.ready).toBe(true);
    expect(suggestions.suggestions.length).toBeGreaterThan(0);

    const ans = answerDemoQuestion(state, 'What sold best this week?');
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
