import { todayIstDate } from '@/lib/dates';
import { localizeDemoText } from '@/lib/demo-i18n';
import { computeDemoSalesReport, type DemoState } from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import {
  buildSuggestionsFromData,
  type SuggestionItem,
  type SuggestionsResult,
} from '@/lib/suggestions-engine';

export type SeasonId = 'summer' | 'monsoon' | 'winter';
export type DashboardRange = 'today' | '7d' | '30d' | 'all' | 'custom';

export interface DemoDashboardFilters {
  range: DashboardRange;
  fromDate?: string;
  toDate?: string;
  mode: 'all' | 'dine_in' | 'pickup' | 'delivery';
  category: string;
}

export interface DemandRankItem {
  itemId: string;
  name: string;
  categoryName: string;
  photo: string | null;
  pricePaise: number;
  qty: number;
  revenuePaise: number;
  sharePct: number;
  soldOut: boolean;
}

export interface RevenuePoint {
  label: string;
  currentPaise: number;
  previousPaise: number;
}

export interface CategoryShareItem {
  rawCategory?: string;
  category: string;
  qty: number;
  revenuePaise: number;
  pct: number;
}

export interface WeeklyModeDay {
  label: string;
  dineIn: number;
  takeaway: number;
}

export interface HourlyDemandPoint {
  hour: number;
  label: string;
  orders: number;
  revenuePaise: number;
}

export interface BreakdownShareItem {
  key: string;
  label: string;
  orders: number;
  revenuePaise: number;
  pct: number;
}

export interface AvailableCategoryOption {
  rawName: string;
  label: string;
}

export interface SeasonDemandSummary {
  id: SeasonId;
  label: string;
  monthsLabel: string;
  isActive: boolean;
  orders: number;
  revenuePaise: number;
  topItems: Array<{ itemId: string; name: string; qty: number }>;
}

export interface TableUsageSummary {
  tableNo: string;
  orders: number;
  activeOrders: number;
  revenuePaise: number;
}

export interface ImprovementInsight {
  id: string;
  title: string;
  detail: string;
  metric: string;
}

export interface DemoOverviewAnalytics {
  activeSeason: SeasonId;
  totalOrdersAllTime: number;
  filteredOrdersCount: number;
  activeOrdersCount: number;
  pendingBookingsCount: number;
  totalRevenuePaise: number;
  paidRevenuePaise: number;
  unpaidRevenuePaise: number;
  todayRevenuePaise: number;
  todayOrdersCount: number;
  revenueDeltaPct: number | null;
  ordersDeltaPct: number | null;
  itemsServedTotal: number;
  repeatGuestsCount: number;
  avgOrderPaise: number;
  cancelledCount: number;
  sparkRevenue14d: number[];
  sparkOrders14d: number[];
  sparkItems14d: number[];
  sparkCookMinutes: number[];
  revenueSeries: {
    week: RevenuePoint[];
    month: RevenuePoint[];
    year: RevenuePoint[];
  };
  categoryShare: CategoryShareItem[];
  categoryShareAll: CategoryShareItem[];
  availableCategories: AvailableCategoryOption[];
  weeklyModeSeries: WeeklyModeDay[];
  hourlyDemand: HourlyDemandPoint[];
  modeBreakdown: BreakdownShareItem[];
  payBreakdown: BreakdownShareItem[];
  highDemand: DemandRankItem[];
  lowDemand: DemandRankItem[];
  seasons: SeasonDemandSummary[];
  byTable: TableUsageSummary[];
  improvements: ImprovementInsight[];
}

export interface DemoAiResponse {
  reportName: string;
  dateRange: string;
  answer: string;
  rows: Array<Record<string, string | number>>;
}

function toIstMonth(iso: string): number {
  const ist = new Date(Date.parse(iso) + 330 * 60_000);
  return ist.getUTCMonth() + 1;
}

function toIstDateOnly(iso: string): string {
  const ist = new Date(Date.parse(iso) + 330 * 60_000);
  return ist.toISOString().slice(0, 10);
}

export function getSeasonFromIstMonth(month: number): SeasonId {
  if (month >= 3 && month <= 6) return 'summer';
  if (month >= 7 && month <= 9) return 'monsoon';
  return 'winter';
}

function seasonLabel(id: SeasonId, lang: Lang): string {
  if (id === 'summer') return t(lang, 'Summer');
  if (id === 'monsoon') return t(lang, 'Monsoon');
  return t(lang, 'Winter');
}

function seasonMonths(id: SeasonId, lang: Lang): string {
  if (lang === 'hi') {
    if (id === 'summer') return 'मार्च – जून';
    if (id === 'monsoon') return 'जुलाई – सितंबर';
    return 'अक्टूबर – फरवरी';
  }
  if (lang === 'mr') {
    if (id === 'summer') return 'मार्च – जून';
    if (id === 'monsoon') return 'जुलै – सप्टेंबर';
    return 'ऑक्टोबर – फेब्रुवारी';
  }
  if (id === 'summer') return 'Mar – Jun';
  if (id === 'monsoon') return 'Jul – Sep';
  return 'Oct – Feb';
}

function shiftIst(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return todayIstDate(d);
}

function toIstHour(iso: string): number {
  const ist = new Date(Date.parse(iso) + 330 * 60_000);
  return ist.getUTCHours();
}

export function computeDemoOverviewAnalytics(
  state: DemoState,
  lang: Lang,
  filters?: Partial<DemoDashboardFilters>
): DemoOverviewAnalytics {
  const today = todayIstDate();
  const range: DashboardRange = filters?.range ?? 'all';
  const modeFilter = filters?.mode ?? 'all';
  const categoryFilter = filters?.category ?? 'all';

  let fromBound: string | null = null;
  let toBound: string | null = null;
  if (range === 'today') {
    fromBound = today;
    toBound = today;
  } else if (range === '7d') {
    fromBound = shiftIst(today, -6);
    toBound = today;
  } else if (range === '30d') {
    fromBound = shiftIst(today, -29);
    toBound = today;
  } else if (range === 'custom' && filters?.fromDate && filters?.toDate) {
    fromBound = filters.fromDate <= filters.toDate ? filters.fromDate : filters.toDate;
    toBound = filters.fromDate <= filters.toDate ? filters.toDate : filters.fromDate;
  }

  const nowMonth = Number(today.slice(5, 7));
  const activeSeason = getSeasonFromIstMonth(nowMonth);
  const itemCatLookup = new Map(state.items.map((it) => [it.id, it.categoryName]));

  const availableCategoriesMap = new Map<string, string>();
  for (const cat of state.categories) {
    availableCategoriesMap.set(cat.name, localizeDemoText(cat.name, lang));
  }
  for (const it of state.items) {
    if (!it.deletedAt && !availableCategoriesMap.has(it.categoryName)) {
      availableCategoriesMap.set(it.categoryName, localizeDemoText(it.categoryName, lang));
    }
  }
  const availableCategories: AvailableCategoryOption[] = Array.from(
    availableCategoriesMap.entries()
  ).map(([rawName, label]) => ({ rawName, label }));

  const dateAndModeOrders = state.orders.filter((o) => {
    if (modeFilter !== 'all' && o.mode !== modeFilter) return false;
    if (fromBound && toBound) {
      const ymd = toIstDateOnly(o.createdAt);
      if (ymd < fromBound || ymd > toBound) return false;
    }
    return true;
  });

  // Category share computed over date + mode before narrowing to one category
  const catBucketsAll = new Map<string, { qty: number; revenuePaise: number }>();
  for (const o of dateAndModeOrders) {
    if (o.status === 'cancelled') continue;
    for (const li of o.items) {
      const catRaw = itemCatLookup.get(li.itemId) ?? 'Other';
      const cur = catBucketsAll.get(catRaw) ?? { qty: 0, revenuePaise: 0 };
      cur.qty += li.qty;
      cur.revenuePaise += li.lineTotalPaise;
      catBucketsAll.set(catRaw, cur);
    }
  }
  const catRevAllTotal = Array.from(catBucketsAll.values()).reduce(
    (s, c) => s + c.revenuePaise,
    0
  );
  const categoryShareAll: CategoryShareItem[] = Array.from(catBucketsAll.entries())
    .map(([rawCat, v]) => ({
      rawCategory: rawCat,
      category: localizeDemoText(rawCat, lang),
      qty: v.qty,
      revenuePaise: v.revenuePaise,
      pct:
        catRevAllTotal > 0
          ? Math.round((v.revenuePaise / catRevAllTotal) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise);

  // Project matching line items if a specific category filter is active
  const scopedOrders = dateAndModeOrders
    .map((o) => {
      if (categoryFilter === 'all') {
        return { order: o, items: o.items, scopedTotalPaise: o.totalPaise };
      }
      const matchingItems = o.items.filter(
        (li) => (itemCatLookup.get(li.itemId) ?? 'Other') === categoryFilter
      );
      if (matchingItems.length === 0) return null;
      return {
        order: o,
        items: matchingItems,
        scopedTotalPaise: matchingItems.reduce((s, li) => s + li.lineTotalPaise, 0),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const nonCancelled = scopedOrders.filter((x) => x.order.status !== 'cancelled');
  const activeOrders = scopedOrders.filter(
    (x) =>
      x.order.status === 'new' ||
      x.order.status === 'cooking' ||
      x.order.status === 'ready'
  );
  const cancelledOrders = scopedOrders.filter(
    (x) => x.order.status === 'cancelled'
  );

  const totalRevenuePaise = nonCancelled.reduce(
    (s, x) => s + x.scopedTotalPaise,
    0
  );
  const paidRevenuePaise = nonCancelled
    .filter((x) => Boolean(x.order.paidAt))
    .reduce((s, x) => s + x.scopedTotalPaise, 0);
  const unpaidRevenuePaise = Math.max(0, totalRevenuePaise - paidRevenuePaise);
  const avgOrderPaise =
    nonCancelled.length > 0
      ? Math.round(totalRevenuePaise / nonCancelled.length)
      : 0;

  const itemTotals = new Map<
    string,
    { qty: number; revenuePaise: number; rawName: string }
  >();
  let totalUnits = 0;

  const seasonBuckets: Record<
    SeasonId,
    {
      orders: number;
      revenuePaise: number;
      items: Map<string, { itemId: string; rawName: string; qty: number }>;
    }
  > = {
    summer: { orders: 0, revenuePaise: 0, items: new Map() },
    monsoon: { orders: 0, revenuePaise: 0, items: new Map() },
    winter: { orders: 0, revenuePaise: 0, items: new Map() },
  };

  const tableMap = new Map<string, TableUsageSummary>();
  const hourMap = new Map<number, { orders: number; revenuePaise: number }>();
  const modeMap = new Map<'dine_in' | 'pickup' | 'delivery', { orders: number; revenuePaise: number }>();
  const payMap = new Map<'upi' | 'cash', { orders: number; revenuePaise: number }>();

  for (const { order: o, items, scopedTotalPaise } of nonCancelled) {
    const season = getSeasonFromIstMonth(toIstMonth(o.createdAt));
    const sb = seasonBuckets[season];
    sb.orders += 1;
    sb.revenuePaise += scopedTotalPaise;

    const hr = toIstHour(o.createdAt);
    const hb = hourMap.get(hr) ?? { orders: 0, revenuePaise: 0 };
    hb.orders += 1;
    hb.revenuePaise += scopedTotalPaise;
    hourMap.set(hr, hb);

    const mb = modeMap.get(o.mode) ?? { orders: 0, revenuePaise: 0 };
    mb.orders += 1;
    mb.revenuePaise += scopedTotalPaise;
    modeMap.set(o.mode, mb);

    const pb = payMap.get(o.payMethod) ?? { orders: 0, revenuePaise: 0 };
    pb.orders += 1;
    pb.revenuePaise += scopedTotalPaise;
    payMap.set(o.payMethod, pb);

    if (o.mode === 'dine_in' && o.tableNo) {
      const tCur = tableMap.get(o.tableNo) ?? {
        tableNo: o.tableNo,
        orders: 0,
        activeOrders: 0,
        revenuePaise: 0,
      };
      tCur.orders += 1;
      tCur.revenuePaise += scopedTotalPaise;
      if (o.status === 'new' || o.status === 'cooking' || o.status === 'ready') {
        tCur.activeOrders += 1;
      }
      tableMap.set(o.tableNo, tCur);
    }

    for (const li of items) {
      totalUnits += li.qty;
      const cur = itemTotals.get(li.itemId) ?? {
        qty: 0,
        revenuePaise: 0,
        rawName: li.itemName,
      };
      cur.qty += li.qty;
      cur.revenuePaise += li.lineTotalPaise;
      itemTotals.set(li.itemId, cur);

      const si = sb.items.get(li.itemId) ?? {
        itemId: li.itemId,
        rawName: li.itemName,
        qty: 0,
      };
      si.qty += li.qty;
      sb.items.set(li.itemId, si);
    }
  }

  const activeItems = state.items.filter(
    (it) => !it.deletedAt && (categoryFilter === 'all' || it.categoryName === categoryFilter)
  );
  const rankAll: DemandRankItem[] = activeItems.map((it) => {
    const stats = itemTotals.get(it.id);
    const qty = stats?.qty ?? 0;
    const minPrice =
      it.variants.length > 0
        ? Math.min(...it.variants.map((v) => v.pricePaise))
        : 0;
    return {
      itemId: it.id,
      name: localizeDemoText(it.name, lang),
      categoryName: localizeDemoText(it.categoryName, lang),
      photo: it.photo,
      pricePaise: minPrice,
      qty,
      revenuePaise: stats?.revenuePaise ?? 0,
      sharePct: totalUnits > 0 ? Math.round((qty / totalUnits) * 100) : 0,
      soldOut: it.soldOut,
    };
  });

  const highDemand = [...rankAll]
    .sort((a, b) => b.qty - a.qty || b.revenuePaise - a.revenuePaise)
    .slice(0, 5);
  const lowDemand = [...rankAll]
    .sort((a, b) => a.qty - b.qty || a.revenuePaise - b.revenuePaise)
    .slice(0, 5);

  const seasons: SeasonDemandSummary[] = (
    ['summer', 'monsoon', 'winter'] as const
  ).map((id) => {
    const b = seasonBuckets[id];
    const topItems = Array.from(b.items.values())
      .sort((a, c) => c.qty - a.qty)
      .slice(0, 3)
      .map((x) => ({
        itemId: x.itemId,
        name: localizeDemoText(x.rawName, lang),
        qty: x.qty,
      }));
    return {
      id,
      label: seasonLabel(id, lang),
      monthsLabel: seasonMonths(id, lang),
      isActive: id === activeSeason,
      orders: b.orders,
      revenuePaise: b.revenuePaise,
      topItems,
    };
  });

  const byTable = Array.from(tableMap.values()).sort((a, b) =>
    a.tableNo.localeCompare(b.tableNo, undefined, { numeric: true })
  );

  // Build localized improvement recommendations
  const topSeller = highDemand[0];
  const slowMover = lowDemand[0];
  const currentSeasonObj = seasons.find((s) => s.id === activeSeason);
  const seasonTop = currentSeasonObj?.topItems[0];

  const improvements: ImprovementInsight[] = [];
  if (topSeller) {
    improvements.push({
      id: 'imp-high-demand',
      title:
        lang === 'hi'
          ? 'तेज़ बिकने वाले आइटम का स्टॉक तैयार रखें'
          : lang === 'mr'
            ? 'जास्त मागणी असलेल्या पदार्थांचा साठा तयार ठेवा'
            : 'Keep top sellers stocked for rush hours',
      detail:
        lang === 'hi'
          ? `${topSeller.name} कुल ${topSeller.qty} बार बिका (${topSeller.sharePct}% हिस्सेदारी)। शाम के समय अतिरिक्त तैयारी रखें।`
          : lang === 'mr'
            ? `${topSeller.name} एकूण ${topSeller.qty} वेळा विकला (${topSeller.sharePct}% वाटा). संध्याकाळच्या वेळेत जास्त तयारी ठेवा.`
            : `${topSeller.name} leads with ${topSeller.qty} sold (${topSeller.sharePct}% share). Keep extra prep ready for peak hours.`,
      metric: `${topSeller.qty} ${t(lang, 'Sold')}`,
    });
  }

  if (slowMover) {
    improvements.push({
      id: 'imp-low-demand',
      title:
        lang === 'hi'
          ? 'कम मांग वाले आइटम को कॉम्बो में जोड़ें'
          : lang === 'mr'
            ? 'कमी मागणी असलेल्या पदार्थांचा कॉम्बो बनवा'
            : 'Boost slow movers with bundles or better photos',
      detail:
        lang === 'hi'
          ? `${slowMover.name} की बिक्री सबसे कम (${slowMover.qty}) है। इसे "${t(lang, "Today's special")}" में दिखाएं या कॉम्बो ऑफ़र बनाएं।`
          : lang === 'mr'
            ? `${slowMover.name} ची विक्री सर्वात कमी (${slowMover.qty}) आहे. "${t(lang, "Today's special")}" मध्ये दाखवा किंवा कॉम्बो ऑफर द्या.`
            : `${slowMover.name} has only ${slowMover.qty} orders. Feature it under "${t(lang, "Today's special")}" or pair it with a bestseller.`,
      metric: `${slowMover.qty} ${t(lang, 'Sold')}`,
    });
  }

  if (currentSeasonObj && seasonTop) {
    improvements.push({
      id: 'imp-season',
      title:
        lang === 'hi'
          ? `${currentSeasonObj.label} मौसम का विशेष प्रचार करें`
          : lang === 'mr'
            ? `${currentSeasonObj.label} हंगामासाठी विशेष ऑफर लावा`
            : `Promote ${currentSeasonObj.label} season favourites`,
      detail:
        lang === 'hi'
          ? `मौजूदा मौसम (${currentSeasonObj.label}) में ${seasonTop.name} सबसे आगे है (${seasonTop.qty} बिके)। मेनू के शीर्ष पर इसे पिन करें।`
          : lang === 'mr'
            ? `सध्याच्या हंगामात (${currentSeasonObj.label}) ${seasonTop.name} आघाडीवर आहे (${seasonTop.qty} विक्री). मेनूच्या वर पिन करा.`
            : `In ${currentSeasonObj.label}, ${seasonTop.name} leads with ${seasonTop.qty} units across ${currentSeasonObj.orders} orders. Highlight seasonal combos.`,
      metric: currentSeasonObj.label,
    });
  }

  if (cancelledOrders.length > 0) {
    improvements.push({
      id: 'imp-cancels',
      title:
        lang === 'hi'
          ? 'रद्द होने वाले ऑर्डर घटाएँ'
          : lang === 'mr'
            ? 'रद्द होणाऱ्या ऑर्डर कमी करा'
            : 'Reduce order cancellations',
      detail:
        lang === 'hi'
          ? `अब तक ${cancelledOrders.length} ऑर्डर रद्द हुए। स्टॉक समाप्त होने पर तुरंत "ख़त्म" मार्क करें और अनुमानित समय दिखाएं।`
          : lang === 'mr'
            ? `आतापर्यंत ${cancelledOrders.length} ऑर्डर रद्द झाल्या. पदार्थ संपल्यावर लगेच "संपले" करा आणि प्रतीक्षा वेळ दाखवा.`
            : `${cancelledOrders.length} orders were cancelled. Mark sold-out items quickly and confirm Dine-in table numbers early.`,
      metric: `${cancelledOrders.length} ${t(lang, 'Cancelled')}`,
    });
  }

  const dayBuckets = new Map<
    string,
    { revenuePaise: number; orders: number; items: number; dineIn: number; takeaway: number; cookTotal: number; cookCount: number }
  >();
  const monthBuckets = new Map<string, number>();
  const catBuckets = new Map<string, { qty: number; revenuePaise: number }>();
  const phoneCounts = new Map<string, number>();

  for (const { order: o, items, scopedTotalPaise } of nonCancelled) {
    const d = toIstDateOnly(o.createdAt);
    const ym = d.slice(0, 7);
    monthBuckets.set(ym, (monthBuckets.get(ym) ?? 0) + scopedTotalPaise);
    phoneCounts.set(o.guestPhone, (phoneCounts.get(o.guestPhone) ?? 0) + 1);

    const b = dayBuckets.get(d) ?? {
      revenuePaise: 0,
      orders: 0,
      items: 0,
      dineIn: 0,
      takeaway: 0,
      cookTotal: 0,
      cookCount: 0,
    };
    b.revenuePaise += scopedTotalPaise;
    b.orders += 1;
    b.items += items.reduce((s, li) => s + li.qty, 0);
    if (o.mode === 'dine_in') b.dineIn += 1;
    else b.takeaway += 1;
    if (o.cookingAt && o.readyAt) {
      const mins = (Date.parse(o.readyAt) - Date.parse(o.cookingAt)) / 60_000;
      if (mins >= 0) {
        b.cookTotal += mins;
        b.cookCount += 1;
      }
    }
    dayBuckets.set(d, b);

    for (const li of items) {
      const catRaw = itemCatLookup.get(li.itemId) ?? 'Other';
      const cCur = catBuckets.get(catRaw) ?? { qty: 0, revenuePaise: 0 };
      cCur.qty += li.qty;
      cCur.revenuePaise += li.lineTotalPaise;
      catBuckets.set(catRaw, cCur);
    }
  }

  const todayBucket = dayBuckets.get(today);
  const todayRevenuePaise = todayBucket?.revenuePaise ?? 0;
  const todayOrdersCount = todayBucket?.orders ?? 0;

  let cur7Rev = 0;
  let prev7Rev = 0;
  let cur7Ord = 0;
  let prev7Ord = 0;
  for (let i = 0; i < 7; i++) {
    const dCur = dayBuckets.get(shiftIst(today, -i));
    const dPrev = dayBuckets.get(shiftIst(today, -(i + 7)));
    cur7Rev += dCur?.revenuePaise ?? 0;
    cur7Ord += dCur?.orders ?? 0;
    prev7Rev += dPrev?.revenuePaise ?? 0;
    prev7Ord += dPrev?.orders ?? 0;
  }

  const revenueDeltaPct =
    prev7Rev > 0 ? Math.round(((cur7Rev - prev7Rev) / prev7Rev) * 100) : null;
  const ordersDeltaPct =
    prev7Ord > 0 ? Math.round(((cur7Ord - prev7Ord) / prev7Ord) * 100) : null;

  const sparkRevenue14d: number[] = [];
  const sparkOrders14d: number[] = [];
  const sparkItems14d: number[] = [];
  const sparkCookMinutes: number[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = dayBuckets.get(shiftIst(today, -i));
    sparkRevenue14d.push(d?.revenuePaise ?? 0);
    sparkOrders14d.push(d?.orders ?? 0);
    sparkItems14d.push(d?.items ?? 0);
    sparkCookMinutes.push(
      d && d.cookCount > 0 ? Math.round(d.cookTotal / d.cookCount) : 8
    );
  }

  const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
  const shortWeekday = (ymd: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(`${ymd}T12:00:00+05:30`));

  const weekPoints: RevenuePoint[] = [];
  const weeklyModeSeries: WeeklyModeDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const curYmd = shiftIst(today, -i);
    const prevYmd = shiftIst(today, -(i + 7));
    const cb = dayBuckets.get(curYmd);
    const pb = dayBuckets.get(prevYmd);
    weekPoints.push({
      label: shortWeekday(curYmd),
      currentPaise: cb?.revenuePaise ?? 0,
      previousPaise: pb?.revenuePaise ?? 0,
    });
    weeklyModeSeries.push({
      label: shortWeekday(curYmd),
      dineIn: cb?.dineIn ?? 0,
      takeaway: cb?.takeaway ?? 0,
    });
  }

  const monthPoints: RevenuePoint[] = [];
  for (let bucket = 5; bucket >= 0; bucket--) {
    let curSum = 0;
    let prevSum = 0;
    const endOffset = bucket * 5;
    const startOffset = endOffset + 4;
    for (let off = startOffset; off >= endOffset; off--) {
      curSum += dayBuckets.get(shiftIst(today, -off))?.revenuePaise ?? 0;
      prevSum += dayBuckets.get(shiftIst(today, -(off + 30)))?.revenuePaise ?? 0;
    }
    const endYmd = shiftIst(today, -endOffset);
    monthPoints.push({
      label: endYmd.slice(5),
      currentPaise: curSum,
      previousPaise: prevSum,
    });
  }

  const yearPoints: RevenuePoint[] = [];
  const baseDate = new Date(`${today}T12:00:00+05:30`);
  for (let mOff = 11; mOff >= 0; mOff--) {
    const d = new Date(baseDate);
    d.setUTCMonth(d.getUTCMonth() - mOff);
    const ym = d.toISOString().slice(0, 7);
    const shortM = new Intl.DateTimeFormat(locale, {
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(d);
    const curRev = monthBuckets.get(ym) ?? 0;
    yearPoints.push({
      label: shortM,
      currentPaise: curRev,
      previousPaise: Math.round(curRev * 0.86),
    });
  }

  const catRevTotal = Array.from(catBuckets.values()).reduce(
    (s, c) => s + c.revenuePaise,
    0
  );
  const categoryShare: CategoryShareItem[] = Array.from(catBuckets.entries())
    .map(([rawCat, v]) => ({
      rawCategory: rawCat,
      category: localizeDemoText(rawCat, lang),
      qty: v.qty,
      revenuePaise: v.revenuePaise,
      pct:
        catRevTotal > 0 ? Math.round((v.revenuePaise / catRevTotal) * 100) : 0,
    }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise);

  const hourlyDemand: HourlyDemandPoint[] = Array.from(hourMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([hour, v]) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      orders: v.orders,
      revenuePaise: v.revenuePaise,
    }));

  const modeLabels: Record<'dine_in' | 'pickup' | 'delivery', string> = {
    dine_in: t(lang, 'Dine in'),
    pickup: t(lang, 'Pickup'),
    delivery: t(lang, 'Delivery'),
  };
  const nonCancelledCount = Math.max(1, nonCancelled.length);
  const modeBreakdown: BreakdownShareItem[] = (
    ['dine_in', 'pickup', 'delivery'] as const
  )
    .map((m) => {
      const entry = modeMap.get(m);
      const orders = entry?.orders ?? 0;
      const revenuePaise = entry?.revenuePaise ?? 0;
      return {
        key: m,
        label: modeLabels[m],
        orders,
        revenuePaise,
        pct: nonCancelled.length > 0 ? Math.round((orders / nonCancelledCount) * 100) : 0,
      };
    })
    .filter((m) => m.orders > 0);

  const payBreakdown: BreakdownShareItem[] = (['upi', 'cash'] as const)
    .map((p) => {
      const entry = payMap.get(p);
      const orders = entry?.orders ?? 0;
      const revenuePaise = entry?.revenuePaise ?? 0;
      return {
        key: p,
        label: p === 'upi' ? t(lang, 'UPI') : t(lang, 'Pay at counter'),
        orders,
        revenuePaise,
        pct: nonCancelled.length > 0 ? Math.round((orders / nonCancelledCount) * 100) : 0,
      };
    })
    .filter((p) => p.orders > 0);

  const pendingBookingsCount = state.bookings.filter(
    (b) => b.status === 'pending'
  ).length;
  const repeatGuestsCount = Array.from(phoneCounts.values()).filter(
    (n) => n >= 2
  ).length;

  return {
    activeSeason,
    totalOrdersAllTime: state.orders.length,
    filteredOrdersCount: scopedOrders.length,
    activeOrdersCount: activeOrders.length,
    pendingBookingsCount,
    totalRevenuePaise,
    paidRevenuePaise,
    unpaidRevenuePaise,
    todayRevenuePaise,
    todayOrdersCount,
    revenueDeltaPct,
    ordersDeltaPct,
    itemsServedTotal: totalUnits,
    repeatGuestsCount,
    avgOrderPaise,
    cancelledCount: cancelledOrders.length,
    sparkRevenue14d,
    sparkOrders14d,
    sparkItems14d,
    sparkCookMinutes,
    revenueSeries: {
      week: weekPoints,
      month: monthPoints,
      year: yearPoints,
    },
    categoryShare,
    categoryShareAll,
    availableCategories,
    weeklyModeSeries,
    hourlyDemand,
    modeBreakdown,
    payBreakdown,
    highDemand,
    lowDemand,
    seasons,
    byTable,
    improvements,
  };
}

function translateSuggestion(s: SuggestionItem, lang: Lang): SuggestionItem {
  if (lang === 'en') return s;
  const isHi = lang === 'hi';
  switch (s.kind) {
    case 'rising':
      return {
        ...s,
        text: isHi
          ? `बढ़ती मांग (${s.metric}): पिछले 14 दिनों में बिक्री तेज़ी से बढ़ी है। अतिरिक्त स्टॉक तैयार रखें।`
          : `वाढती मागणी (${s.metric}): मागील 14 दिवसांत विक्री झपाट्याने वाढली आहे. जादा साठा तयार ठेवा.`,
      };
    case 'falling':
      return {
        ...s,
        text: isHi
          ? `घटती मांग (${s.metric}): पिछले 14 दिनों में ऑर्डर घटे हैं। स्वाद, मात्रा या फ़ोटो जांचें।`
          : `घटती मागणी (${s.metric}): मागील 14 दिवसांत ऑर्डर कमी झाल्या आहेत. चव, प्रमाण किंवा फोटो तपासा.`,
      };
    case 'zero_sales':
      return {
        ...s,
        text: isHi
          ? `पिछले 14+ दिनों से कुछ आइटम के कोई ऑर्डर नहीं आए। बेहतर फ़ोटो या विशेष टैग जोड़ें।`
          : `मागील 14+ दिवसांत काही पदार्थांना ऑर्डर नाहीत. चांगला फोटो किंवा आजचे खास टॅग लावा.`,
      };
    case 'peak_hour':
      return {
        ...s,
        text: isHi
          ? `सबसे व्यस्त समय ${s.metric} है। इस समय से पहले लोकप्रिय व्यंजन तैयार रखें।`
          : `सर्वात व्यस्त वेळ ${s.metric} आहे. या वेळेपूर्वी लोकप्रिय पदार्थ तयार ठेवा.`,
      };
    case 'quiet_day':
      return {
        ...s,
        text: isHi
          ? `सप्ताह का सबसे शांत दिन: ${s.metric}। इस दिन विशेष कॉम्बो ऑफ़र चलाएँ।`
          : `आठवड्यातील सर्वात शांत दिवस: ${s.metric}. या दिवशी खास कॉम्बो ऑफर सुरू करा.`,
      };
    case 'pair_combo':
      return {
        ...s,
        text: isHi
          ? `ग्राहक इन्हें अक्सर साथ मँगाते हैं (${s.metric})। इन्हें एक कॉम्बो के रूप में पेश करें।`
          : `ग्राहक हे पदार्थ एकत्र मागवतात (${s.metric}). यांचा कॉम्बो बनवा.`,
      };
    case 'cancellations':
      return {
        ...s,
        text: isHi
          ? `रद्द ऑर्डर (${s.metric}): कारण की समीक्षा करें और प्रतीक्षा समय साफ बताएं।`
          : `रद्द ऑर्डर (${s.metric}): कारणाचा आढावा घ्या आणि प्रतीक्षा वेळ स्पष्ट ठेवा.`,
      };
    case 'slow_cook':
      return {
        ...s,
        text: isHi
          ? `रसोई का औसत समय अधिक है (${s.metric})। व्यस्त घंटों में तैयारी पहले से करें।`
          : `स्वयंपाकाचा सरासरी वेळ जास्त आहे (${s.metric}). गर्दीच्या वेळी पूर्वतयारी ठेवा.`,
      };
  }
}

export function computeLocalizedDemoSuggestions(
  state: DemoState,
  lang: Lang
): SuggestionsResult {
  const today = todayIstDate();
  const recentFrom = shiftIst(today, -13);
  const priorFrom = shiftIst(today, -27);

  const recentOrders = [];
  const priorItemCounts: Record<string, { name: string; qty: number }> = {};

  for (const o of state.orders) {
    if (o.cancelledAt) continue;
    const istDate = toIstDateOnly(o.createdAt);
    if (istDate < priorFrom) continue;
    const ist = new Date(Date.parse(o.createdAt) + 330 * 60_000);
    if (istDate >= recentFrom) {
      const cookMinutes =
        o.cookingAt && o.readyAt
          ? (Date.parse(o.readyAt) - Date.parse(o.cookingAt)) / 60_000
          : null;
      recentOrders.push({
        istDate,
        hourIst: ist.getUTCHours(),
        weekdayIst: ist.getUTCDay(),
        cookMinutes,
        items: o.items.map((li) => ({
          itemId: li.itemId,
          name: localizeDemoText(li.itemName, lang),
          qty: li.qty,
        })),
      });
    } else {
      for (const li of o.items) {
        const cur = priorItemCounts[li.itemId] ?? {
          name: localizeDemoText(li.itemName, lang),
          qty: 0,
        };
        cur.qty += li.qty;
        priorItemCounts[li.itemId] = cur;
      }
    }
  }

  const cxlMap = new Map<string, number>();
  for (const o of state.orders) {
    if (!o.cancelledAt) continue;
    if (toIstDateOnly(o.createdAt) < recentFrom) continue;
    const r = localizeDemoText(o.cancelReason ?? 'Cancelled', lang);
    cxlMap.set(r, (cxlMap.get(r) ?? 0) + 1);
  }

  const base = buildSuggestionsFromData({
    recentOrders,
    priorItemCounts,
    activeMenuItems: state.items
      .filter((i) => !i.deletedAt)
      .map((i) => ({
        id: i.id,
        name: localizeDemoText(i.name, lang),
        soldOut: i.soldOut,
      })),
    cancellations: Array.from(cxlMap.entries()).map(([reason, orders]) => ({
      reason,
      orders,
    })),
  });

  return {
    ...base,
    suggestions: base.suggestions.map((s) => translateSuggestion(s, lang)),
  };
}

export function answerDemoQuestion(
  state: DemoState,
  question: string,
  lang: Lang = 'en'
): DemoAiResponse {
  const today = todayIstDate();
  const weekFrom = shiftIst(today, -6);
  const weekReport = computeDemoSalesReport(state, weekFrom, today);
  const overview = computeDemoOverviewAnalytics(state, lang);
  const q = question.toLowerCase();

  const colDish = t(lang, 'Items');
  const colQty = t(lang, 'Sold');
  const colRev = t(lang, 'Revenue');
  const colOrders = t(lang, 'Orders');

  // 1. Seasonal demand queries
  if (
    q.includes('season') ||
    q.includes('summer') ||
    q.includes('monsoon') ||
    q.includes('winter') ||
    q.includes('मौसम') ||
    q.includes('गर्मी') ||
    q.includes('मानसून') ||
    q.includes('सर्दी') ||
    q.includes('हंगाम') ||
    q.includes('उन्हाळा') ||
    q.includes('पावसाळा') ||
    q.includes('हिवाळा')
  ) {
    const seasonFilter: SeasonId | null =
      q.includes('summer') || q.includes('गर्मी') || q.includes('उन्हाळा')
        ? 'summer'
        : q.includes('monsoon') || q.includes('मानसून') || q.includes('पावसाळा')
          ? 'monsoon'
          : q.includes('winter') || q.includes('सर्दी') || q.includes('हिवाळा')
            ? 'winter'
            : null;
    const picked = seasonFilter
      ? overview.seasons.filter((s) => s.id === seasonFilter)
      : overview.seasons;
    const summaryText = picked
      .map(
        (s) =>
          `${s.label} (${s.monthsLabel}): ${s.orders} ${t(lang, 'orders')} · ${s.topItems[0]?.name ?? '-'}`
      )
      .join(' | ');
    return {
      reportName: t(lang, 'Seasonal demand'),
      dateRange: `${t(lang, 'Total collected')}: ${overview.totalOrdersAllTime}`,
      answer: summaryText,
      rows: picked.map((s) => ({
        [t(lang, 'Seasonal demand')]: `${s.label} (${s.monthsLabel})`,
        [colOrders]: s.orders,
        [t(lang, 'Top sellers')]: s.topItems.map((x) => `${x.name} (${x.qty})`).join(', ') || '-',
        [colRev]: formatPaise(s.revenuePaise, lang),
      })),
    };
  }

  // 2. Improvement advice
  if (
    q.includes('improv') ||
    q.includes('grow') ||
    q.includes('सुधार') ||
    q.includes('बढ़ा') ||
    q.includes('सुधारणा') ||
    q.includes('वाढ')
  ) {
    return {
      reportName: t(lang, 'How to improve'),
      dateRange: `${t(lang, 'Total collected')}: ${overview.totalOrdersAllTime}`,
      answer: overview.improvements.map((i) => `${i.title}: ${i.detail}`).join(' '),
      rows: overview.improvements.map((i) => ({
        [t(lang, 'How to improve')]: i.title,
        [t(lang, 'Share')]: i.metric,
      })),
    };
  }

  // 3. Low demand / slow movers
  if (
    q.includes('low') ||
    q.includes('least') ||
    q.includes('slow') ||
    q.includes('कम') ||
    q.includes('कमी')
  ) {
    const lowest = overview.lowDemand[0];
    return {
      reportName: t(lang, 'Low demand'),
      dateRange: `${t(lang, 'Total collected')}: ${overview.totalOrdersAllTime}`,
      answer: lowest
        ? lang === 'hi'
          ? `सबसे कम मांग वाला व्यंजन ${lowest.name} (${lowest.qty} बिके, ${formatPaise(lowest.revenuePaise, lang)}) है।`
          : lang === 'mr'
            ? `सर्वात कमी मागणी असलेला पदार्थ ${lowest.name} (${lowest.qty} विक्री, ${formatPaise(lowest.revenuePaise, lang)}) आहे.`
            : `Lowest demand item is ${lowest.name} (${lowest.qty} sold, ${formatPaise(lowest.revenuePaise, lang)}).`
        : t(lang, 'No orders yet'),
      rows: overview.lowDemand.map((i) => ({
        [colDish]: i.name,
        [colQty]: i.qty,
        [colRev]: formatPaise(i.revenuePaise, lang),
      })),
    };
  }

  // 4. Table breakdown
  if (q.includes('table') || q.includes('टेबल')) {
    const topTable = [...overview.byTable].sort((a, b) => b.orders - a.orders)[0];
    return {
      reportName: t(lang, 'Orders by table'),
      dateRange: `${t(lang, 'Total collected')}: ${overview.totalOrdersAllTime}`,
      answer: topTable
        ? lang === 'hi'
          ? `${t(lang, 'Table {n}', { n: topTable.tableNo })} पर सबसे ज़्यादा ${topTable.orders} ऑर्डर आए (${formatPaise(topTable.revenuePaise, lang)})।`
          : lang === 'mr'
            ? `${t(lang, 'Table {n}', { n: topTable.tableNo })} वर सर्वाधिक ${topTable.orders} ऑर्डर आल्या (${formatPaise(topTable.revenuePaise, lang)}).`
            : `${t(lang, 'Table {n}', { n: topTable.tableNo })} leads dine-in with ${topTable.orders} orders (${formatPaise(topTable.revenuePaise, lang)}).`
        : t(lang, 'No orders yet'),
      rows: overview.byTable.map((tb) => ({
        [t(lang, 'Table')]: t(lang, 'Table {n}', { n: tb.tableNo }),
        [colOrders]: tb.orders,
        [t(lang, 'Active orders')]: tb.activeOrders,
        [colRev]: formatPaise(tb.revenuePaise, lang),
      })),
    };
  }

  // 5. Cancellations
  if (q.includes('cancel') || q.includes('रद्द')) {
    const count = weekReport.cancellations.reduce((s, c) => s + c.orders, 0);
    return {
      reportName: 'cancellations_report',
      dateRange: `${weekFrom} → ${today}`,
      answer:
        count === 0
          ? lang === 'hi'
            ? 'पिछले 7 दिनों में कोई ऑर्डर रद्द नहीं हुआ।'
            : lang === 'mr'
              ? 'मागील 7 दिवसांत कोणतीही ऑर्डर रद्द झाली नाही.'
              : 'No cancelled orders in the last 7 days.'
          : lang === 'hi'
            ? `पिछले 7 दिनों में ${count} ऑर्डर रद्द हुए।`
            : lang === 'mr'
              ? `मागील 7 दिवसांत ${count} ऑर्डर रद्द झाल्या.`
              : `There were ${count} cancelled orders in the last 7 days.`,
      rows: weekReport.cancellations.map((c) => ({
        [t(lang, 'Reason')]: localizeDemoText(c.reason, lang),
        [colOrders]: c.orders,
        [colRev]: formatPaise(c.totalPaise, lang),
      })),
    };
  }

  // 6. Peak hours
  if (
    q.includes('hour') ||
    q.includes('busy') ||
    q.includes('time') ||
    q.includes('व्यस्त') ||
    q.includes('समय') ||
    q.includes('वेळ')
  ) {
    const sorted = [...weekReport.byHour].sort((a, b) => b.orders - a.orders);
    const peak = sorted[0];
    return {
      reportName: 'sales_by_hour',
      dateRange: `${weekFrom} → ${today}`,
      answer: peak
        ? lang === 'hi'
          ? `पिछले 7 दिनों में सबसे व्यस्त समय ${String(peak.hour).padStart(2, '0')}:00 IST रहा (${peak.orders} ऑर्डर)।`
          : lang === 'mr'
            ? `मागील 7 दिवसांत सर्वात व्यस्त वेळ ${String(peak.hour).padStart(2, '0')}:00 IST होती (${peak.orders} ऑर्डर).`
            : `Peak hour in the last 7 days was ${String(peak.hour).padStart(2, '0')}:00 IST with ${peak.orders} orders.`
        : t(lang, 'No orders yet'),
      rows: sorted.slice(0, 5).map((h) => ({
        [t(lang, 'Time')]: `${String(h.hour).padStart(2, '0')}:00 IST`,
        [colOrders]: h.orders,
        [colRev]: formatPaise(h.totalPaise, lang),
      })),
    };
  }

  // 7. Revenue / total sales summary
  if (
    q.includes('revenue') ||
    q.includes('total') ||
    q.includes('earn') ||
    q.includes('कमाई') ||
    q.includes('कुल') ||
    q.includes('महसूल') ||
    q.includes('एकूण')
  ) {
    return {
      reportName: 'sales_summary',
      dateRange: `${weekFrom} → ${today}`,
      answer:
        lang === 'hi'
          ? `पिछले 7 दिनों की बिक्री ${formatPaise(weekReport.summary.totalPaise, lang)} (${weekReport.summary.orders} ऑर्डर) और कुल एकत्रित कमाई ${formatPaise(overview.totalRevenuePaise, lang)} है।`
          : lang === 'mr'
            ? `मागील 7 दिवसांची विक्री ${formatPaise(weekReport.summary.totalPaise, lang)} (${weekReport.summary.orders} ऑर्डर) आणि एकूण संकलित महसूल ${formatPaise(overview.totalRevenuePaise, lang)} आहे.`
            : `7-day sales: ${formatPaise(weekReport.summary.totalPaise, lang)} (${weekReport.summary.orders} orders). All-time collected revenue: ${formatPaise(overview.totalRevenuePaise, lang)}.`,
      rows: [
        {
          [t(lang, 'Last 7 days')]: formatPaise(weekReport.summary.totalPaise, lang),
          [t(lang, 'Total ordered')]: formatPaise(overview.totalRevenuePaise, lang),
          [t(lang, 'Total paid')]: formatPaise(overview.paidRevenuePaise, lang),
        },
      ],
    };
  }

  // Default: Best sellers / high demand (this week)
  const top = weekReport.byItem[0];
  const topLocalized = top ? localizeDemoText(top.name, lang) : '';
  return {
    reportName: 'best_sellers',
    dateRange: `${weekFrom} → ${today}`,
    answer: top
      ? lang === 'hi'
        ? `पिछले 7 दिनों में सबसे ज़्यादा ${topLocalized} बिका (${top.qty} बिके, ${formatPaise(top.totalPaise, lang)})। कुल बिक्री: ${formatPaise(weekReport.summary.totalPaise, lang)} (${weekReport.summary.orders} ऑर्डर)।`
        : lang === 'mr'
          ? `मागील 7 दिवसांत सर्वाधिक विक्री ${topLocalized} ची झाली (${top.qty} विक्री, ${formatPaise(top.totalPaise, lang)}). एकूण विक्री: ${formatPaise(weekReport.summary.totalPaise, lang)} (${weekReport.summary.orders} ऑर्डर).`
          : `Top seller in the last 7 days is ${topLocalized} (${top.qty} sold, ${formatPaise(top.totalPaise, lang)}). Total sales: ${formatPaise(weekReport.summary.totalPaise, lang)} across ${weekReport.summary.orders} orders.`
      : t(lang, 'No orders yet'),
    rows: weekReport.byItem.slice(0, 6).map((i) => ({
      [colDish]: localizeDemoText(i.name, lang),
      [colQty]: i.qty,
      [colRev]: formatPaise(i.totalPaise, lang),
    })),
  };
}
