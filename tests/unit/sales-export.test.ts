import { describe, expect, it } from 'vitest';
import writeXlsxFile from 'write-excel-file/node';
import {
  buildSalesWorkbookData,
  SALES_SHEET_NAMES,
  safeExcelText,
} from '@/lib/sales-export';
import {
  groupByWeek,
  validateSalesRange,
  type SalesReport,
} from '@/server/reports';

const sampleReport: SalesReport = {
  fromDate: '2026-12-01',
  toDate: '2026-12-07',
  prevFromDate: '2026-11-24',
  prevToDate: '2026-11-30',
  summary: {
    orders: 12,
    totalPaise: 240000,
    avgOrderPaise: 20000,
    avgCookMinutes: 9,
  },
  paidSummary: {
    paidOrders: 10,
    paidPaise: 200000,
  },
  previousSummary: {
    orders: 0,
    totalPaise: 0,
    avgOrderPaise: 0,
    avgCookMinutes: 0,
  },
  repeatGuests: 3,
  todaySummary: {
    orders: 2,
    totalPaise: 40000,
    avgOrderPaise: 20000,
    avgCookMinutes: 8,
  },
  lastWeekSameDaySummary: {
    orders: 1,
    totalPaise: 15000,
    avgOrderPaise: 15000,
    avgCookMinutes: 10,
  },
  byDay: [
    { day: '2026-12-01', orders: 5, totalPaise: 100000 },
    { day: '2026-12-07', orders: 7, totalPaise: 140000 },
  ],
  byWeek: [{ weekStart: '2026-11-30', orders: 12, totalPaise: 240000 }],
  byHour: [{ hour: 10, orders: 4, totalPaise: 80000 }],
  byItem: [{ itemId: 'i1', name: '=CMD()', qty: 10, totalPaise: 150000 }],
  byCategory: [{ category: 'Chai', qty: 10, totalPaise: 150000 }],
  byMode: [{ mode: 'pickup', orders: 12, totalPaise: 240000 }],
  byPay: [{ pay: 'upi', orders: 10, totalPaise: 200000 }],
  cancellations: [
    {
      reason: 'Guest changed mind',
      staffName: 'Asha',
      orders: 1,
      totalPaise: 12000,
      paidCancelled: 0,
    },
  ],
};

describe('Part C sales range & Excel export', () => {
  it('validates custom ranges up to 366 days', () => {
    expect(validateSalesRange('2026-01-01', '2026-01-01')).toBe(1);
    expect(validateSalesRange('2026-01-01', '2027-01-01')).toBe(366);
    expect(() => validateSalesRange('2026-01-02', '2026-01-01')).toThrow();
    expect(() => validateSalesRange('2026-01-01', '2027-01-02')).toThrow();
  });

  it('groups daily sales into Monday-start IST weeks', () => {
    const weeks = groupByWeek([
      { day: '2026-12-01', orders: 2, totalPaise: 10000 },
      { day: '2026-12-03', orders: 3, totalPaise: 15000 },
      { day: '2026-12-08', orders: 1, totalPaise: 5000 },
    ]);
    expect(weeks).toEqual([
      { weekStart: '2026-11-30', orders: 5, totalPaise: 25000 },
      { weekStart: '2026-12-07', orders: 1, totalPaise: 5000 },
    ]);
  });

  it('builds 8-sheet Excel workbook with formula protection and generates valid .xlsx buffer', async () => {
    expect(safeExcelText('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(safeExcelText('+123')).toBe("'+123");

    const sheets = buildSalesWorkbookData(sampleReport, { isSample: true });
    expect(sheets.map((s) => s.sheet)).toEqual([...SALES_SHEET_NAMES]);
    expect(sheets).toHaveLength(8);
    // Summary sheet has Sample data notice
    expect(sheets[0].data[1][1].value).toBe('Sample data');
    // Dishes sheet protects =CMD()
    expect(sheets[3].data[1][0].value).toBe("'=CMD()");

    const buf = await writeXlsxFile(
      sheets as unknown as Parameters<typeof writeXlsxFile>[0]
    ).toBuffer();
    expect(buf.byteLength).toBeGreaterThan(1000);
    // .xlsx is a ZIP file starting with PK (0x50, 0x4B)
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });
});
