export interface SuggestionOrderRow {
  istDate: string; // YYYY-MM-DD
  hourIst: number; // 0..23
  weekdayIst: number; // 0=Sun..6=Sat
  cookMinutes: number | null;
  items: Array<{ itemId: string; name: string; qty: number }>;
}

export interface SuggestionInput {
  recentOrders: SuggestionOrderRow[]; // e.g. last 14 days
  priorItemCounts: Record<string, { name: string; qty: number }>; // previous 14 days
  activeMenuItems: Array<{ id: string; name: string; soldOut: boolean }>;
  cancellations: Array<{ reason: string; orders: number }>;
  allOrdersInWindowCount?: number; // total non-cancelled orders in 28d if needed
}

export interface SuggestionItem {
  id: string;
  kind:
    | 'rising'
    | 'falling'
    | 'zero_sales'
    | 'peak_hour'
    | 'quiet_day'
    | 'pair_combo'
    | 'cancellations'
    | 'slow_cook';
  metric: string;
  text: string;
}

export interface SuggestionsResult {
  ready: boolean;
  orderCount: number;
  dayCount: number;
  suggestions: SuggestionItem[];
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function buildSuggestionsFromData(
  input: SuggestionInput
): SuggestionsResult {
  const uniqueDays = new Set(input.recentOrders.map((o) => o.istDate));
  const orderCount = input.recentOrders.length;
  const dayCount = uniqueDays.size;

  if (orderCount < 30 || dayCount < 14) {
    return {
      ready: false,
      orderCount,
      dayCount,
      suggestions: [],
    };
  }

  const suggestions: SuggestionItem[] = [];

  // 1. Item totals in recent window
  const recentItemCounts = new Map<string, { name: string; qty: number }>();
  for (const o of input.recentOrders) {
    for (const it of o.items) {
      const cur = recentItemCounts.get(it.itemId) ?? { name: it.name, qty: 0 };
      cur.qty += it.qty;
      recentItemCounts.set(it.itemId, cur);
    }
  }

  // Rising & falling dishes vs prior 14 days
  let topRising: { name: string; pct: number; cur: number; prev: number } | null =
    null;
  let topFalling: { name: string; pct: number; cur: number; prev: number } | null =
    null;

  for (const [id, cur] of recentItemCounts.entries()) {
    const prev = input.priorItemCounts[id]?.qty ?? 0;
    if (prev >= 5) {
      const pct = Math.round(((cur.qty - prev) / prev) * 100);
      if (pct >= 40 && (!topRising || pct > topRising.pct)) {
        topRising = { name: cur.name, pct, cur: cur.qty, prev };
      }
    }
  }
  for (const [id, prevObj] of Object.entries(input.priorItemCounts)) {
    if (prevObj.qty >= 5) {
      const cur = recentItemCounts.get(id)?.qty ?? 0;
      const pct = Math.round(((cur - prevObj.qty) / prevObj.qty) * 100);
      if (pct <= -40 && (!topFalling || pct < topFalling.pct)) {
        topFalling = { name: prevObj.name, pct, cur, prev: prevObj.qty };
      }
    }
  }

  if (topRising) {
    suggestions.push({
      id: 'rising-dish',
      kind: 'rising',
      metric: `+${topRising.pct}%`,
      text: `${topRising.name} orders rose from ${topRising.prev} to ${topRising.cur}. Keep extra stock ready.`,
    });
  }
  if (topFalling) {
    suggestions.push({
      id: 'falling-dish',
      kind: 'falling',
      metric: `${topFalling.pct}%`,
      text: `${topFalling.name} orders dropped from ${topFalling.prev} to ${topFalling.cur}. Check taste, portion, or photo.`,
    });
  }

  // 2. Zero-sales active dishes
  const zeroSales = input.activeMenuItems.filter(
    (m) => !m.soldOut && !recentItemCounts.has(m.id)
  );
  if (zeroSales.length > 0) {
    const names = zeroSales
      .slice(0, 3)
      .map((z) => z.name)
      .join(', ');
    suggestions.push({
      id: 'zero-sales',
      kind: 'zero_sales',
      metric: `${zeroSales.length} items`,
      text: `No orders in the last 14+ days for ${names}. Consider a better photo, special tag, or removing from the menu.`,
    });
  }

  // 3. Busiest hour (IST)
  const hourCounts = new Map<number, number>();
  for (const o of input.recentOrders) {
    hourCounts.set(o.hourIst, (hourCounts.get(o.hourIst) ?? 0) + 1);
  }
  let peakHour = 0;
  let peakCount = 0;
  for (const [h, c] of hourCounts.entries()) {
    if (c > peakCount) {
      peakHour = h;
      peakCount = c;
    }
  }
  if (peakCount > 0) {
    const label = `${String(peakHour).padStart(2, '0')}:00`;
    suggestions.push({
      id: 'peak-hour',
      kind: 'peak_hour',
      metric: `${label} IST`,
      text: `Busiest hour is ${label} IST with ${peakCount} orders. Prep popular items before ${label}.`,
    });
  }

  // 4. Quietest weekday
  const weekdayCounts = new Map<number, number>();
  for (let d = 0; d < 7; d++) weekdayCounts.set(d, 0);
  for (const o of input.recentOrders) {
    weekdayCounts.set(o.weekdayIst, (weekdayCounts.get(o.weekdayIst) ?? 0) + 1);
  }
  let quietDay = 0;
  let quietCount = Infinity;
  for (const [d, c] of weekdayCounts.entries()) {
    if (c < quietCount) {
      quietDay = d;
      quietCount = c;
    }
  }
  if (quietCount < Infinity) {
    suggestions.push({
      id: 'quiet-day',
      kind: 'quiet_day',
      metric: WEEKDAY_NAMES[quietDay],
      text: `${WEEKDAY_NAMES[quietDay]} is the quietest day (${quietCount} orders). Try a weekday special.`,
    });
  }

  // 5. Frequent item pairs
  const pairCounts = new Map<string, { label: string; count: number }>();
  for (const o of input.recentOrders) {
    const unique = Array.from(
      new Map(o.items.map((i) => [i.itemId, i.name])).entries()
    ).sort(([a], [b]) => a.localeCompare(b));
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const key = `${unique[i][0]}|${unique[j][0]}`;
        const cur = pairCounts.get(key) ?? {
          label: `${unique[i][1]} + ${unique[j][1]}`,
          count: 0,
        };
        cur.count += 1;
        pairCounts.set(key, cur);
      }
    }
  }
  let topPair: { label: string; count: number } | null = null;
  for (const p of pairCounts.values()) {
    if (p.count >= 3 && (!topPair || p.count > topPair.count)) {
      topPair = p;
    }
  }
  if (topPair) {
    suggestions.push({
      id: 'pair-combo',
      kind: 'pair_combo',
      metric: `${topPair.count} orders`,
      text: `Guests often order ${topPair.label} together (${topPair.count} times). Feature them as a combo.`,
    });
  }

  // 6. High cancellations + top reason
  const totalCancelled = input.cancellations.reduce((s, c) => s + c.orders, 0);
  const denom = orderCount + totalCancelled;
  if (totalCancelled >= 3 && denom > 0) {
    const rate = Math.round((totalCancelled / denom) * 100);
    if (rate >= 8) {
      const topReason = [...input.cancellations].sort(
        (a, b) => b.orders - a.orders
      )[0];
      suggestions.push({
        id: 'high-cancellations',
        kind: 'cancellations',
        metric: `${rate}% cancelled`,
        text: `${totalCancelled} orders (${rate}%) were cancelled. Top reason: "${topReason.reason}" (${topReason.orders}).`,
      });
    }
  }

  // 7. Slow cooking time
  const cookTimes = input.recentOrders
    .map((o) => o.cookMinutes)
    .filter((m): m is number => m !== null && m > 0);
  if (cookTimes.length >= 10) {
    const avgCook = Math.round(
      cookTimes.reduce((a, b) => a + b, 0) / cookTimes.length
    );
    if (avgCook >= 15) {
      suggestions.push({
        id: 'slow-cook',
        kind: 'slow_cook',
        metric: `${avgCook} min avg`,
        text: `Average cooking time is ${avgCook} minutes. Pre-prep slow dishes during peak hours.`,
      });
    }
  }

  return {
    ready: true,
    orderCount,
    dayCount,
    suggestions,
  };
}
