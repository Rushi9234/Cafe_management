import 'server-only';
import { todayIstDate } from '@/lib/dates';
import { AppError, mapDbError } from '@/lib/errors';
import { requireStaff } from './auth';
import { getSupabaseAdmin } from './db';

export interface SalesSummary {
  orders: number;
  totalPaise: number;
  avgOrderPaise: number;
  avgCookMinutes: number;
}

export interface PaidSummary {
  paidOrders: number;
  paidPaise: number;
}

export interface SalesReport {
  fromDate: string;
  toDate: string;
  prevFromDate: string;
  prevToDate: string;
  summary: SalesSummary;
  paidSummary: PaidSummary;
  previousSummary: SalesSummary;
  repeatGuests: number;
  todaySummary: SalesSummary;
  lastWeekSameDaySummary: SalesSummary;
  byDay: Array<{ day: string; orders: number; totalPaise: number }>;
  byWeek: Array<{ weekStart: string; orders: number; totalPaise: number }>;
  byHour: Array<{ hour: number; orders: number; totalPaise: number }>;
  byItem: Array<{ itemId: string; name: string; qty: number; totalPaise: number }>;
  byCategory: Array<{ category: string; qty: number; totalPaise: number }>;
  byMode: Array<{ mode: string; orders: number; totalPaise: number }>;
  byPay: Array<{ pay: string; orders: number; totalPaise: number }>;
  cancellations: Array<{
    reason: string;
    staffName: string;
    orders: number;
    totalPaise: number;
    paidCancelled: number;
  }>;
}

export function shiftIstDate(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return todayIstDate(d);
}

export function diffDaysInclusive(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

export function validateSalesRange(fromDate: string, toDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    throw new AppError('BAD_INPUT', 'Invalid date', 400);
  }
  const days = diffDaysInclusive(fromDate, toDate);
  if (days < 1 || days > 366) {
    throw new AppError('BAD_INPUT', 'Range must be 1 to 366 days', 400);
  }
  return days;
}

export function groupByWeek(
  byDay: Array<{ day: string; orders: number; totalPaise: number }>
): Array<{ weekStart: string; orders: number; totalPaise: number }> {
  const map = new Map<string, { orders: number; totalPaise: number }>();
  for (const row of byDay) {
    const d = new Date(`${row.day}T12:00:00+05:30`);
    const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
    d.setUTCDate(d.getUTCDate() - dow);
    const weekStart = todayIstDate(d);
    const cur = map.get(weekStart) ?? { orders: 0, totalPaise: 0 };
    cur.orders += row.orders;
    cur.totalPaise += row.totalPaise;
    map.set(weekStart, cur);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, v]) => ({ weekStart, ...v }));
}

export async function getOwnerSalesReport(
  cafeSlug: string,
  fromDate: string,
  toDate: string
): Promise<SalesReport> {
  const spanDays = validateSalesRange(fromDate, toDate);
  const staff = await requireStaff(cafeSlug, 'owner');
  const admin = getSupabaseAdmin();

  const today = todayIstDate();
  const lastWeekSameDay = shiftIstDate(today, -7);
  const prevToDate = shiftIstDate(fromDate, -1);
  const prevFromDate = shiftIstDate(prevToDate, -(spanDays - 1));

  const [
    sumRes,
    paidRes,
    prevRes,
    todayRes,
    lastWeekRes,
    dayRes,
    hourRes,
    itemRes,
    catRes,
    modeRes,
    payRes,
    cxlRes,
    repRes,
  ] = await Promise.all([
    admin.rpc('sales_summary', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('sales_paid_summary', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('sales_summary', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: prevFromDate, p_to: prevToDate }),
    admin.rpc('sales_summary', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: today, p_to: today }),
    admin.rpc('sales_summary', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: lastWeekSameDay, p_to: lastWeekSameDay }),
    admin.rpc('sales_by_day', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('sales_by_hour', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('best_sellers', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate, p_limit: 15 }),
    admin.rpc('sales_by_category', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('sales_by_mode', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('sales_by_pay', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('cancellations_report', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
    admin.rpc('repeat_guests_count', { p_user: staff.userId, p_cafe: staff.cafeId, p_from: fromDate, p_to: toDate }),
  ]);

  const errors = [
    sumRes.error,
    paidRes.error,
    prevRes.error,
    todayRes.error,
    lastWeekRes.error,
    dayRes.error,
    hourRes.error,
    itemRes.error,
    catRes.error,
    modeRes.error,
    payRes.error,
    cxlRes.error,
    repRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw mapDbError(errors[0]);
  }

  const parseSummary = (rows: unknown): SalesSummary => {
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) return { orders: 0, totalPaise: 0, avgOrderPaise: 0, avgCookMinutes: 0 };
    const r = row as { orders: number; total: number | string; avg_order: number; avg_cook_minutes: number | string };
    return {
      orders: Number(r.orders ?? 0),
      totalPaise: Number(r.total ?? 0),
      avgOrderPaise: Number(r.avg_order ?? 0),
      avgCookMinutes: Number(r.avg_cook_minutes ?? 0),
    };
  };

  const paidRow = Array.isArray(paidRes.data) ? paidRes.data[0] : paidRes.data;
  const paidSummary: PaidSummary = paidRow
    ? {
        paidOrders: Number((paidRow as { paid_orders: number }).paid_orders ?? 0),
        paidPaise: Number((paidRow as { paid_total: number | string }).paid_total ?? 0),
      }
    : { paidOrders: 0, paidPaise: 0 };

  const byDay = ((dayRes.data as Array<{ day: string; orders: number; total: number | string }>) ?? []).map((r) => ({
    day: String(r.day),
    orders: Number(r.orders),
    totalPaise: Number(r.total),
  }));

  return {
    fromDate,
    toDate,
    prevFromDate,
    prevToDate,
    summary: parseSummary(sumRes.data),
    paidSummary,
    previousSummary: parseSummary(prevRes.data),
    repeatGuests: Number(repRes.data ?? 0),
    todaySummary: parseSummary(todayRes.data),
    lastWeekSameDaySummary: parseSummary(lastWeekRes.data),
    byDay,
    byWeek: groupByWeek(byDay),
    byHour: ((hourRes.data as Array<{ hour: number; orders: number; total: number | string }>) ?? []).map((r) => ({
      hour: Number(r.hour),
      orders: Number(r.orders),
      totalPaise: Number(r.total),
    })),
    byItem: ((itemRes.data as Array<{ item_id: string; name: string; qty: number | string; total: number | string }>) ?? []).map((r) => ({
      itemId: r.item_id,
      name: r.name,
      qty: Number(r.qty),
      totalPaise: Number(r.total),
    })),
    byCategory: ((catRes.data as Array<{ category: string; qty: number | string; total: number | string }>) ?? []).map((r) => ({
      category: r.category,
      qty: Number(r.qty),
      totalPaise: Number(r.total),
    })),
    byMode: ((modeRes.data as Array<{ mode: string; orders: number; total: number | string }>) ?? []).map((r) => ({
      mode: r.mode,
      orders: Number(r.orders),
      totalPaise: Number(r.total),
    })),
    byPay: ((payRes.data as Array<{ pay: string; orders: number; total: number | string }>) ?? []).map((r) => ({
      pay: r.pay,
      orders: Number(r.orders),
      totalPaise: Number(r.total),
    })),
    cancellations: ((cxlRes.data as Array<{ reason: string; staff_name: string; orders: number; total: number | string; paid_cancelled: number }>) ?? []).map((r) => ({
      reason: r.reason,
      staffName: r.staff_name,
      orders: Number(r.orders),
      totalPaise: Number(r.total),
      paidCancelled: Number(r.paid_cancelled),
    })),
  };
}

export { AppError };
