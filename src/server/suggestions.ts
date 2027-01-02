import 'server-only';
import { todayIstDate } from '@/lib/dates';
import { mapDbError } from '@/lib/errors';
import {
  buildSuggestionsFromData,
  type SuggestionOrderRow,
  type SuggestionsResult,
} from '@/lib/suggestions-engine';
import { requireStaff } from './auth';
import { getSupabaseAdmin } from './db';
import { shiftIstDate } from './reports';

const SUGGESTIONS_PAGE_SIZE = 1000;

function toIstParts(iso: string): {
  istDate: string;
  hourIst: number;
  weekdayIst: number;
} {
  const d = new Date(iso);
  const istMs = d.getTime() + 330 * 60_000;
  const ist = new Date(istMs);
  const istDate = ist.toISOString().slice(0, 10);
  const hourIst = ist.getUTCHours();
  const weekdayIst = ist.getUTCDay();
  return { istDate, hourIst, weekdayIst };
}

interface RawSuggestionOrderRow {
  id: string;
  order_date?: string | null;
  created_at: string;
  cooking_started_at: string | null;
  ready_at: string | null;
  order_items?: Array<{
    item_id: string;
    name: string;
    qty: number;
  }> | null;
}

export async function getOwnerSuggestions(
  cafeSlug: string
): Promise<SuggestionsResult> {
  const staff = await requireStaff(cafeSlug, 'owner');
  const admin = getSupabaseAdmin();

  const today = todayIstDate();
  const recentFrom = shiftIstDate(today, -13);
  const priorFrom = shiftIstDate(today, -27);

  const fetchAllOrders = async (): Promise<RawSuggestionOrderRow[]> => {
    const collected: RawSuggestionOrderRow[] = [];
    const seenIds = new Set<string>();

    for (let offset = 0; ; ) {
      const { data, error } = await admin
        .from('orders')
        .select(
          'id, order_date, created_at, cooking_started_at, ready_at, order_items(item_id, name, qty)'
        )
        .eq('cafe_id', staff.cafeId)
        .neq('status', 'cancelled')
        .gte('order_date', priorFrom)
        .lte('order_date', today)
        .order('order_date', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + SUGGESTIONS_PAGE_SIZE - 1);

      if (error) throw mapDbError(error);
      const page = (data as unknown as RawSuggestionOrderRow[]) ?? [];
      if (page.length === 0) break;
      for (const row of page) {
        if (!seenIds.has(row.id)) {
          seenIds.add(row.id);
          collected.push(row);
        }
      }
      offset += page.length;
    }

    return collected;
  };

  const [ordersData, itemsRes, cxlRes] = await Promise.all([
    fetchAllOrders(),
    admin
      .from('items')
      .select('id, name, sold_out')
      .eq('cafe_id', staff.cafeId)
      .is('deleted_at', null),
    admin.rpc('cancellations_report', {
      p_user: staff.userId,
      p_cafe: staff.cafeId,
      p_from: recentFrom,
      p_to: today,
    }),
  ]);

  if (itemsRes.error) throw mapDbError(itemsRes.error);
  if (cxlRes.error) throw mapDbError(cxlRes.error);

  const recentOrders: SuggestionOrderRow[] = [];
  const priorItemCounts: Record<string, { name: string; qty: number }> = {};

  for (const row of ordersData) {
    const istParts = toIstParts(row.created_at);
    const istDate = row.order_date || istParts.istDate;
    const { hourIst, weekdayIst } = istParts;
    const lineItems = (row.order_items ?? []).map((li) => ({
      itemId: li.item_id,
      name: li.name,
      qty: Number(li.qty),
    }));

    if (istDate >= recentFrom) {
      let cookMinutes: number | null = null;
      if (row.cooking_started_at && row.ready_at) {
        const mins =
          (Date.parse(row.ready_at) - Date.parse(row.cooking_started_at)) /
          60_000;
        if (Number.isFinite(mins) && mins >= 0) cookMinutes = mins;
      }
      recentOrders.push({
        istDate,
        hourIst,
        weekdayIst,
        cookMinutes,
        items: lineItems,
      });
    } else {
      for (const li of lineItems) {
        const cur = priorItemCounts[li.itemId] ?? { name: li.name, qty: 0 };
        cur.qty += li.qty;
        priorItemCounts[li.itemId] = cur;
      }
    }
  }

  return buildSuggestionsFromData({
    recentOrders,
    priorItemCounts,
    activeMenuItems: (itemsRes.data ?? []).map((it) => ({
      id: it.id,
      name: it.name,
      soldOut: Boolean(it.sold_out),
    })),
    cancellations: (
      (cxlRes.data as Array<{ reason: string; orders: number }>) ?? []
    ).map((c) => ({ reason: c.reason, orders: Number(c.orders) })),
  });
}
