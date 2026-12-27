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

export async function getOwnerSuggestions(
  cafeSlug: string
): Promise<SuggestionsResult> {
  const staff = await requireStaff(cafeSlug, 'owner');
  const admin = getSupabaseAdmin();

  const today = todayIstDate();
  const recentFrom = shiftIstDate(today, -13);
  const priorFrom = shiftIstDate(today, -27);
  const priorFromIso = `${priorFrom}T00:00:00+05:30`;

  const [ordersRes, itemsRes, cxlRes] = await Promise.all([
    admin
      .from('orders')
      .select(
        'id, created_at, cooking_at, ready_at, cancelled_at, order_items(item_id, item_name, qty)'
      )
      .eq('cafe_id', staff.cafeId)
      .is('cancelled_at', null)
      .gte('created_at', priorFromIso)
      .limit(2000),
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

  if (ordersRes.error) throw mapDbError(ordersRes.error);
  if (itemsRes.error) throw mapDbError(itemsRes.error);
  if (cxlRes.error) throw mapDbError(cxlRes.error);

  const recentOrders: SuggestionOrderRow[] = [];
  const priorItemCounts: Record<string, { name: string; qty: number }> = {};

  for (const row of ordersRes.data ?? []) {
    const { istDate, hourIst, weekdayIst } = toIstParts(row.created_at);
    const lineItems = (
      (row.order_items as unknown as Array<{
        item_id: string;
        item_name: string;
        qty: number;
      }>) ?? []
    ).map((li) => ({
      itemId: li.item_id,
      name: li.item_name,
      qty: Number(li.qty),
    }));

    if (istDate >= recentFrom) {
      let cookMinutes: number | null = null;
      if (row.cooking_at && row.ready_at) {
        const mins =
          (Date.parse(row.ready_at) - Date.parse(row.cooking_at)) / 60_000;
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
