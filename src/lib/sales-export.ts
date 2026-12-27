import type { SalesReport } from '@/server/reports';

const CURRENCY_FORMAT = '"₹"#,##0.00';
const DATE_FORMAT = 'yyyy-mm-dd';

export function safeExcelText(value: unknown): string {
  const s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

function toRupees(paise: number): number {
  return Math.round(paise) / 100;
}

function parseYmdDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

type Cell = {
  value: string | number | Date;
  type?: typeof String | typeof Number | typeof Date;
  format?: string;
  fontWeight?: 'bold';
};

function hdr(text: string): Cell {
  return { value: text, type: String, fontWeight: 'bold' };
}

function txt(v: unknown): Cell {
  return { value: safeExcelText(v), type: String };
}

function num(v: number): Cell {
  return { value: v, type: Number };
}

function inr(paise: number): Cell {
  return { value: toRupees(paise), type: Number, format: CURRENCY_FORMAT };
}

function ymdCell(ymd: string): Cell {
  return { value: parseYmdDate(ymd), type: Date, format: DATE_FORMAT };
}

export const SALES_SHEET_NAMES = [
  'Summary',
  'By day',
  'By hour',
  'Dishes',
  'Categories',
  'Order types',
  'Payments',
  'Cancelled',
] as const;

export function buildSalesWorkbookData(
  report: SalesReport,
  options?: { isSample?: boolean }
) {
  const summaryRows: Cell[][] = [
    [hdr('Metric'), hdr('Value'), hdr('Notes')],
    ...(options?.isSample
      ? [[txt('Notice'), txt('Sample data'), txt('Generated in /demo mode')]]
      : []),
    [txt('From date (IST)'), ymdCell(report.fromDate), txt('')],
    [txt('To date (IST)'), ymdCell(report.toDate), txt('')],
    [txt('Total ordered (orders)'), num(report.summary.orders), txt('Excludes cancelled')],
    [txt('Total ordered (INR)'), inr(report.summary.totalPaise), txt('Excludes cancelled')],
    [txt('Total paid (orders)'), num(report.paidSummary.paidOrders), txt('Paid orders only')],
    [txt('Total paid (INR)'), inr(report.paidSummary.paidPaise), txt('Paid orders only')],
    [txt('Average order (INR)'), inr(report.summary.avgOrderPaise), txt('')],
    [txt('Average cook time (min)'), num(report.summary.avgCookMinutes), txt('')],
    [txt('Repeat guests'), num(report.repeatGuests), txt('Count only, no PII')],
    [txt('Previous period orders'), num(report.previousSummary.orders), txt(`${report.prevFromDate} to ${report.prevToDate}`)],
    [txt('Previous period (INR)'), inr(report.previousSummary.totalPaise), txt(`${report.prevFromDate} to ${report.prevToDate}`)],
    [txt('Today orders'), num(report.todaySummary.orders), txt('')],
    [txt('Today (INR)'), inr(report.todaySummary.totalPaise), txt('')],
    [txt('Same weekday last week orders'), num(report.lastWeekSameDaySummary.orders), txt('')],
    [txt('Same weekday last week (INR)'), inr(report.lastWeekSameDaySummary.totalPaise), txt('')],
  ];

  const byDayRows: Cell[][] = [
    [hdr('Date (IST)'), hdr('Orders'), hdr('Total (INR)')],
    ...report.byDay.map((d) => [ymdCell(d.day), num(d.orders), inr(d.totalPaise)]),
  ];

  const byHourRows: Cell[][] = [
    [hdr('Hour (IST)'), hdr('Orders'), hdr('Total (INR)')],
    ...report.byHour.map((h) => [
      txt(`${String(h.hour).padStart(2, '0')}:00`),
      num(h.orders),
      inr(h.totalPaise),
    ]),
  ];

  const dishesRows: Cell[][] = [
    [hdr('Dish'), hdr('Qty'), hdr('Total (INR)')],
    ...report.byItem.map((i) => [txt(i.name), num(i.qty), inr(i.totalPaise)]),
  ];

  const categoriesRows: Cell[][] = [
    [hdr('Category'), hdr('Qty'), hdr('Total (INR)')],
    ...report.byCategory.map((c) => [txt(c.category), num(c.qty), inr(c.totalPaise)]),
  ];

  const modesRows: Cell[][] = [
    [hdr('Order type'), hdr('Orders'), hdr('Total (INR)')],
    ...report.byMode.map((m) => [txt(m.mode), num(m.orders), inr(m.totalPaise)]),
  ];

  const paymentsRows: Cell[][] = [
    [hdr('Payment type'), hdr('Orders'), hdr('Total (INR)')],
    ...report.byPay.map((p) => [txt(p.pay), num(p.orders), inr(p.totalPaise)]),
  ];

  const cancelledRows: Cell[][] = [
    [hdr('Reason'), hdr('Staff'), hdr('Orders'), hdr('Paid cancelled'), hdr('Total (INR)')],
    ...report.cancellations.map((c) => [
      txt(c.reason),
      txt(c.staffName),
      num(c.orders),
      num(c.paidCancelled),
      inr(c.totalPaise),
    ]),
  ];

  const sheetsData = [
    { sheet: 'Summary', data: summaryRows, columns: [{ width: 28 }, { width: 18 }, { width: 28 }], stickyRowsCount: 1 },
    { sheet: 'By day', data: byDayRows, columns: [{ width: 16 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'By hour', data: byHourRows, columns: [{ width: 14 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'Dishes', data: dishesRows, columns: [{ width: 28 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'Categories', data: categoriesRows, columns: [{ width: 24 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'Order types', data: modesRows, columns: [{ width: 18 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'Payments', data: paymentsRows, columns: [{ width: 18 }, { width: 12 }, { width: 16 }], stickyRowsCount: 1 },
    { sheet: 'Cancelled', data: cancelledRows, columns: [{ width: 24 }, { width: 18 }, { width: 12 }, { width: 16 }, { width: 16 }], stickyRowsCount: 1 },
  ];

  return sheetsData;
}
