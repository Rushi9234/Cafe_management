import { todayIstDate } from '@/lib/dates';
import {
  buildSuggestionsFromData,
  type SuggestionOrderRow,
  type SuggestionsResult,
} from '@/lib/suggestions-engine';
import type { SalesReport } from '@/server/reports';
import type { StaffMenuCategory, StaffMenuItem } from '@/server/staff-menu';

export type DemoProfileId = '0' | 'admin';

export const DEMO_ACCOUNTS: Record<
  DemoProfileId,
  { id: DemoProfileId; password: string; displayName: string }
> = {
  '0': { id: '0', password: '123456', displayName: 'Rushikesh kedar' },
  admin: { id: 'admin', password: 'admin123', displayName: 'Demo Admin' },
};

export function authenticateDemoAccount(
  username: string,
  password: string
): DemoProfileId | null {
  const key = username.trim() as DemoProfileId;
  const acct = DEMO_ACCOUNTS[key];
  if (!acct || acct.password !== password) return null;
  return acct.id;
}

export const DEMO_STORAGE_KEY = 'alandi_demo_state_v1';
export const DEMO_CHANNEL_NAME = 'alandi_demo_channel_v1';
export const DEMO_ADMIN_USER = 'admin';
export const DEMO_ADMIN_PASS = 'admin123';

export type DemoOrderStatus =
  | 'new'
  | 'accepted'
  | 'cooking'
  | 'ready'
  | 'done'
  | 'cancelled';

export interface DemoOrderItem {
  itemId: string;
  itemName: string;
  variantName: string;
  qty: number;
  unitPaise: number;
  lineTotalPaise: number;
  addons: string[];
}

export interface DemoOrder {
  id: string;
  trackKey: string;
  token: number;
  code: string;
  mode: 'dine_in' | 'pickup' | 'delivery';
  tableNo: string | null;
  guestName: string;
  guestPhone: string;
  address: string | null;
  note: string | null;
  payMethod: 'cash' | 'upi';
  status: DemoOrderStatus;
  totalPaise: number;
  createdAt: string;
  cookingAt: string | null;
  readyAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelledBy: string | null;
  items: DemoOrderItem[];
}

export interface DemoBooking {
  id: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  bookingTime: string;
  status: 'pending' | 'confirmed' | 'declined';
  createdAt: string;
}

export interface DemoSettings {
  name: string;
  openHour: number;
  closeHour: number;
  closedWeekday: number | null;
  takingOrders: boolean;
  upiId: string;
}

export interface DemoState {
  categories: StaffMenuCategory[];
  items: StaffMenuItem[];
  orders: DemoOrder[];
  bookings: DemoBooking[];
  settings: DemoSettings;
  team: Array<{ name: string; role: string; active: boolean }>;
}

const memoryFallback: Partial<Record<DemoProfileId, DemoState>> = {};

function storageKeyFor(profile: DemoProfileId): string {
  return `${DEMO_STORAGE_KEY}_${profile}`;
}

function shiftIst(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return todayIstDate(d);
}

function toIstParts(iso: string): {
  istDate: string;
  hourIst: number;
  weekdayIst: number;
} {
  const d = new Date(iso);
  const ist = new Date(d.getTime() + 330 * 60_000);
  return {
    istDate: ist.toISOString().slice(0, 10),
    hourIst: ist.getUTCHours(),
    weekdayIst: ist.getUTCDay(),
  };
}

function groupByWeekLocal(
  byDay: Array<{ day: string; orders: number; totalPaise: number }>
): Array<{ weekStart: string; orders: number; totalPaise: number }> {
  const map = new Map<string, { orders: number; totalPaise: number }>();
  for (const row of byDay) {
    const d = new Date(`${row.day}T12:00:00+05:30`);
    const dow = (d.getUTCDay() + 6) % 7;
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

export function createSeedDemoState(
  now = new Date(),
  profile: DemoProfileId = 'admin'
): DemoState {
  const categories: StaffMenuCategory[] = [
    { id: 'cat-chai', name: 'Chai & Coffee', sort: 0 },
    { id: 'cat-snacks', name: 'Sandwiches & Burgers', sort: 1 },
    { id: 'cat-pizza', name: 'Pizzas & Fries', sort: 2 },
    { id: 'cat-dessert', name: 'Waffles & Desserts', sort: 3 },
  ];

  const items: StaffMenuItem[] = [
    {
      id: 'item-chai',
      categoryId: 'cat-chai',
      categoryName: 'Chai & Coffee',
      name: 'Masala Chai',
      description: 'Fresh ginger and cardamom tea.',
      photo: '/menu/chai3.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 0,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-chai',
      variants: [
        { id: 'v-chai-reg', name: 'Regular', pricePaise: 2500, sort: 0, active: true },
        { id: 'v-chai-lg', name: 'Large', pricePaise: 4000, sort: 1, active: true },
      ],
      addons: [{ id: 'a-ginger', name: 'Extra Ginger', pricePaise: 500, sort: 0, active: true }],
    },
    {
      id: 'item-coldcoffee',
      categoryId: 'cat-chai',
      categoryName: 'Chai & Coffee',
      name: 'Cold Coffee',
      description: 'Thick blended iced coffee.',
      photo: '/menu/coldcoffee.webp',
      isBest: true,
      isSpecial: true,
      soldOut: false,
      deletedAt: null,
      sort: 1,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-cc',
      variants: [
        { id: 'v-cc-reg', name: 'Regular', pricePaise: 8000, sort: 0, active: true },
      ],
      addons: [{ id: 'a-icecream', name: 'Ice Cream Scoop', pricePaise: 2500, sort: 0, active: true }],
    },
    {
      id: 'item-burger',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Bombay Veggie Burger',
      description: 'Crispy herb patty with house sauce.',
      photo: '/menu/burger.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 2,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: null,
      hasMilk: true,
      versionHash: 'v1-burger',
      variants: [
        { id: 'v-burger-reg', name: 'Classic', pricePaise: 11000, sort: 0, active: true },
        { id: 'v-burger-dbl', name: 'Double Cheese', pricePaise: 15000, sort: 1, active: true },
      ],
      addons: [{ id: 'a-cheese', name: 'Extra Cheese', pricePaise: 2000, sort: 0, active: true }],
    },
    {
      id: 'item-fries',
      categoryId: 'cat-pizza',
      categoryName: 'Pizzas & Fries',
      name: 'Masala Fries',
      description: 'Crisp golden fries with peri-peri.',
      photo: '/menu/fries.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 3,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: false,
      hasMilk: false,
      versionHash: 'v1-fries',
      variants: [{ id: 'v-fries-reg', name: 'Regular', pricePaise: 9000, sort: 0, active: true }],
      addons: [],
    },
    {
      id: 'item-pizza',
      categoryId: 'cat-pizza',
      categoryName: 'Pizzas & Fries',
      name: 'Cheese Corn Pizza',
      description: 'Mozzarella & sweet corn.',
      photo: '/menu/cheesepizza.webp',
      isBest: false,
      isSpecial: true,
      soldOut: false,
      deletedAt: null,
      sort: 4,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-pizza',
      variants: [
        { id: 'v-pizza-8', name: '8 inch', pricePaise: 18000, sort: 0, active: true },
        { id: 'v-pizza-10', name: '10 inch', pricePaise: 24000, sort: 1, active: true },
      ],
      addons: [],
    },
    {
      id: 'item-brownie',
      categoryId: 'cat-dessert',
      categoryName: 'Waffles & Desserts',
      name: 'Warm Chocolate Brownie',
      description: 'Served warm with chocolate drizzle.',
      photo: '/menu/brownie.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 5,
      isVeg: true,
      hasJain: null,
      hasEgg: false,
      hasNuts: true,
      hasMilk: true,
      versionHash: 'v1-brownie',
      variants: [{ id: 'v-brownie-reg', name: 'Single', pricePaise: 12000, sort: 0, active: true }],
      addons: [],
    },
    {
      id: 'item-cookie',
      categoryId: 'cat-dessert',
      categoryName: 'Waffles & Desserts',
      name: 'Cookie Cream Bowl',
      description: 'Crunchy cookies & cream dessert.',
      photo: '/menu/cookiecream.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 6,
      isVeg: true,
      hasJain: null,
      hasEgg: null,
      hasNuts: true,
      hasMilk: true,
      versionHash: 'v1-cookie',
      variants: [{ id: 'v-cookie-reg', name: 'Bowl', pricePaise: 14000, sort: 0, active: true }],
      addons: [],
    },
  ];

  // Seed 60 days of deterministic IST orders (>=48 orders, >=30 in last 14 days for suggestions)
  const today = todayIstDate(now);
  const orders: DemoOrder[] = [];
  const isRushikesh = profile === '0';
  let token = isRushikesh ? 201 : 101;

  for (let dOffset = 59; dOffset >= 0; dOffset--) {
    const ymd = shiftIst(today, -dOffset);
    const countForDay = dOffset < 14 ? (dOffset % 2 === 0 ? 3 : 2) : dOffset % 3 === 0 ? 2 : 1;
    for (let k = 0; k < countForDay; k++) {
      const hour = 10 + ((dOffset + k * 4 + (isRushikesh ? 2 : 0)) % 10); // 10..19 IST
      const created = new Date(`${ymd}T${String(hour).padStart(2, '0')}:15:00+05:30`);
      const cooking = new Date(created.getTime() + 2 * 60_000);
      const ready = new Date(created.getTime() + (9 + (dOffset % 8)) * 60_000);

      const isCancelled = dOffset > 2 && dOffset % 11 === 0 && k === 0;
      const isLiveToday = dOffset === 0 && k === countForDay - 1;

      const selectedItems: DemoOrderItem[] =
        (dOffset + k) % 3 === 0
          ? [
              {
                itemId: 'item-chai',
                itemName: 'Masala Chai',
                variantName: 'Regular',
                qty: 2,
                unitPaise: 2500,
                lineTotalPaise: 5000,
                addons: [],
              },
              {
                itemId: 'item-burger',
                itemName: 'Bombay Veggie Burger',
                variantName: 'Classic',
                qty: 1,
                unitPaise: 11000,
                lineTotalPaise: 11000,
                addons: [],
              },
            ]
          : (dOffset + k) % 2 === 0
            ? [
                {
                  itemId: 'item-coldcoffee',
                  itemName: 'Cold Coffee',
                  variantName: 'Regular',
                  qty: 2,
                  unitPaise: 8000,
                  lineTotalPaise: 16000,
                  addons: [],
                },
              ]
            : [
                {
                  itemId: 'item-pizza',
                  itemName: 'Cheese Corn Pizza',
                  variantName: '8 inch',
                  qty: 1,
                  unitPaise: 18000,
                  lineTotalPaise: 18000,
                  addons: [],
                },
                {
                  itemId: 'item-fries',
                  itemName: 'Masala Fries',
                  variantName: 'Regular',
                  qty: 1,
                  unitPaise: 9000,
                  lineTotalPaise: 9000,
                  addons: [],
                },
              ];

      const totalPaise = selectedItems.reduce((s, x) => s + x.lineTotalPaise, 0);
      const mode =
        (dOffset + k) % 3 === 0
          ? 'dine_in'
          : (dOffset + k) % 2 === 0
            ? 'pickup'
            : 'delivery';
      const payMethod = (dOffset + k) % 2 === 0 ? 'upi' : 'cash';

      orders.push({
        id: `demo-ord-${token}`,
        trackKey: `demo-track-${token}`,
        token,
        code: String(1000 + ((token * 37) % 9000)),
        mode,
        tableNo: mode === 'dine_in' ? String((k % 5) + 1) : null,
        guestName: `Guest ${token}`,
        guestPhone: `9800000${String(token).slice(-3)}`,
        address: mode === 'delivery' ? 'Near MIT Gate, Alandi' : null,
        note: null,
        payMethod,
        status: isCancelled ? 'cancelled' : isLiveToday ? 'new' : 'done',
        totalPaise,
        createdAt: created.toISOString(),
        cookingAt: isCancelled || isLiveToday ? null : cooking.toISOString(),
        readyAt: isCancelled || isLiveToday ? null : ready.toISOString(),
        paidAt: isCancelled || isLiveToday ? null : ready.toISOString(),
        cancelledAt: isCancelled ? cooking.toISOString() : null,
        cancelReason: isCancelled ? 'Guest changed mind' : null,
        cancelledBy: isCancelled ? 'Demo Staff' : null,
        items: selectedItems,
      });
      token += 1;
    }
  }

  return {
    categories,
    items,
    orders,
    bookings: isRushikesh
      ? [
          {
            id: 'demo-bk-r1',
            guestName: 'Rushikesh kedar',
            guestPhone: '9876501111',
            partySize: 5,
            bookingTime: `${today} 18:30`,
            status: 'pending',
            createdAt: now.toISOString(),
          },
          {
            id: 'demo-bk-r2',
            guestName: 'Pranav',
            guestPhone: '9876502222',
            partySize: 3,
            bookingTime: `${shiftIst(today, 1)} 20:30`,
            status: 'confirmed',
            createdAt: now.toISOString(),
          },
        ]
      : [
          {
            id: 'demo-bk-1',
            guestName: 'Aarav',
            guestPhone: '9876500001',
            partySize: 4,
            bookingTime: `${today} 19:30`,
            status: 'pending',
            createdAt: now.toISOString(),
          },
          {
            id: 'demo-bk-2',
            guestName: 'Sneha',
            guestPhone: '9876500002',
            partySize: 6,
            bookingTime: `${shiftIst(today, 1)} 20:00`,
            status: 'confirmed',
            createdAt: now.toISOString(),
          },
        ],
    settings: {
      name: isRushikesh ? 'Demo Cafe — Rushikesh kedar' : 'Demo Cafe',
      openHour: 9,
      closeHour: 23,
      closedWeekday: null,
      takingOrders: true,
      upiId: isRushikesh ? 'rushikesh@upi' : 'democafe@upi',
    },
    team: isRushikesh
      ? [
          { name: 'Rushikesh kedar (ID: 0)', role: 'owner', active: true },
          { name: 'Aarav', role: 'manager', active: true },
          { name: 'Kiran', role: 'kitchen', active: true },
        ]
      : [
          { name: 'Demo Owner (admin)', role: 'owner', active: true },
          { name: 'Demo Manager', role: 'manager', active: true },
          { name: 'Demo Kitchen', role: 'kitchen', active: true },
        ],
  };
}

export function loadDemoState(profile: DemoProfileId = 'admin'): DemoState {
  if (typeof window === 'undefined') {
    return memoryFallback[profile] ?? createSeedDemoState(new Date(), profile);
  }
  const key = storageKeyFor(profile);
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.orders)) {
        memoryFallback[profile] = parsed;
        return parsed;
      }
    }
  } catch {
    // localStorage unavailable; fall through to memory fallback
  }
  if (!memoryFallback[profile]) {
    memoryFallback[profile] = createSeedDemoState(new Date(), profile);
    saveDemoState(memoryFallback[profile]!, profile);
  }
  return memoryFallback[profile]!;
}

export function saveDemoState(
  next: DemoState,
  profile: DemoProfileId = 'admin'
): void {
  memoryFallback[profile] = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKeyFor(profile), JSON.stringify(next));
  } catch {
    // ignore storage quota/privacy errors
  }
  try {
    const ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.postMessage({ type: 'sync', profile });
    ch.close();
  } catch {
    // BroadcastChannel not supported
  }
}

export function resetDemoState(profile: DemoProfileId = 'admin'): DemoState {
  const fresh = createSeedDemoState(new Date(), profile);
  saveDemoState(fresh, profile);
  return fresh;
}

export function subscribeDemoState(
  cb: (state: DemoState) => void,
  profile: DemoProfileId = 'admin'
): () => void {
  if (typeof window === 'undefined') return () => {};
  const key = storageKeyFor(profile);
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.onmessage = (ev) => {
      if (!ev.data?.profile || ev.data.profile === profile) {
        cb(loadDemoState(profile));
      }
    };
  } catch {
    ch = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) cb(loadDemoState(profile));
  };
  window.addEventListener('storage', onStorage);
  return () => {
    ch?.close();
    window.removeEventListener('storage', onStorage);
  };
}

function summarizeOrders(list: DemoOrder[]) {
  const orders = list.length;
  const totalPaise = list.reduce((s, o) => s + o.totalPaise, 0);
  const avgOrderPaise = orders > 0 ? Math.round(totalPaise / orders) : 0;
  const cookMins = list
    .map((o) =>
      o.cookingAt && o.readyAt
        ? (Date.parse(o.readyAt) - Date.parse(o.cookingAt)) / 60_000
        : null
    )
    .filter((m): m is number => m !== null && m >= 0);
  const avgCookMinutes =
    cookMins.length > 0
      ? Math.round(cookMins.reduce((a, b) => a + b, 0) / cookMins.length)
      : 0;
  return { orders, totalPaise, avgOrderPaise, avgCookMinutes };
}

export function computeDemoSalesReport(
  state: DemoState,
  fromDate: string,
  toDate: string
): SalesReport {
  const today = todayIstDate();
  const lastWeekSameDay = shiftIst(today, -7);

  const a = Date.parse(`${fromDate}T00:00:00Z`);
  const b = Date.parse(`${toDate}T00:00:00Z`);
  const spanDays = Math.max(1, Math.round((b - a) / 86_400_000) + 1);
  const prevToDate = shiftIst(fromDate, -1);
  const prevFromDate = shiftIst(prevToDate, -(spanDays - 1));

  const nonCancelled = state.orders.filter((o) => !o.cancelledAt);
  const inRange = nonCancelled.filter((o) => {
    const d = toIstParts(o.createdAt).istDate;
    return d >= fromDate && d <= toDate;
  });
  const inPrev = nonCancelled.filter((o) => {
    const d = toIstParts(o.createdAt).istDate;
    return d >= prevFromDate && d <= prevToDate;
  });
  const inToday = nonCancelled.filter((o) => toIstParts(o.createdAt).istDate === today);
  const inLastWeek = nonCancelled.filter(
    (o) => toIstParts(o.createdAt).istDate === lastWeekSameDay
  );

  const paidInRange = inRange.filter((o) => Boolean(o.paidAt));

  const byDayMap = new Map<string, { orders: number; totalPaise: number }>();
  const byHourMap = new Map<number, { orders: number; totalPaise: number }>();
  const byItemMap = new Map<string, { itemId: string; name: string; qty: number; totalPaise: number }>();
  const byCatMap = new Map<string, { qty: number; totalPaise: number }>();
  const byModeMap = new Map<string, { orders: number; totalPaise: number }>();
  const byPayMap = new Map<string, { orders: number; totalPaise: number }>();
  const phoneCounts = new Map<string, number>();

  const itemCatById = new Map(state.items.map((it) => [it.id, it.categoryName]));

  for (const o of inRange) {
    const { istDate, hourIst } = toIstParts(o.createdAt);
    const dCur = byDayMap.get(istDate) ?? { orders: 0, totalPaise: 0 };
    dCur.orders += 1;
    dCur.totalPaise += o.totalPaise;
    byDayMap.set(istDate, dCur);

    const hCur = byHourMap.get(hourIst) ?? { orders: 0, totalPaise: 0 };
    hCur.orders += 1;
    hCur.totalPaise += o.totalPaise;
    byHourMap.set(hourIst, hCur);

    const mCur = byModeMap.get(o.mode) ?? { orders: 0, totalPaise: 0 };
    mCur.orders += 1;
    mCur.totalPaise += o.totalPaise;
    byModeMap.set(o.mode, mCur);

    const pCur = byPayMap.get(o.payMethod) ?? { orders: 0, totalPaise: 0 };
    pCur.orders += 1;
    pCur.totalPaise += o.totalPaise;
    byPayMap.set(o.payMethod, pCur);

    phoneCounts.set(o.guestPhone, (phoneCounts.get(o.guestPhone) ?? 0) + 1);

    for (const li of o.items) {
      const iCur = byItemMap.get(li.itemId) ?? {
        itemId: li.itemId,
        name: li.itemName,
        qty: 0,
        totalPaise: 0,
      };
      iCur.qty += li.qty;
      iCur.totalPaise += li.lineTotalPaise;
      byItemMap.set(li.itemId, iCur);

      const cat = itemCatById.get(li.itemId) ?? 'Other';
      const cCur = byCatMap.get(cat) ?? { qty: 0, totalPaise: 0 };
      cCur.qty += li.qty;
      cCur.totalPaise += li.lineTotalPaise;
      byCatMap.set(cat, cCur);
    }
  }

  const cxlMap = new Map<
    string,
    { reason: string; staffName: string; orders: number; totalPaise: number; paidCancelled: number }
  >();
  for (const o of state.orders) {
    if (!o.cancelledAt) continue;
    const d = toIstParts(o.createdAt).istDate;
    if (d < fromDate || d > toDate) continue;
    const reason = o.cancelReason ?? 'Cancelled';
    const staffName = o.cancelledBy ?? 'Staff';
    const key = `${reason}|${staffName}`;
    const cur = cxlMap.get(key) ?? {
      reason,
      staffName,
      orders: 0,
      totalPaise: 0,
      paidCancelled: 0,
    };
    cur.orders += 1;
    cur.totalPaise += o.totalPaise;
    if (o.paidAt) cur.paidCancelled += 1;
    cxlMap.set(key, cur);
  }

  const byDay = Array.from(byDayMap.entries())
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([day, v]) => ({ day, ...v }));

  return {
    fromDate,
    toDate,
    prevFromDate,
    prevToDate,
    summary: summarizeOrders(inRange),
    paidSummary: {
      paidOrders: paidInRange.length,
      paidPaise: paidInRange.reduce((s, o) => s + o.totalPaise, 0),
    },
    previousSummary: summarizeOrders(inPrev),
    repeatGuests: Array.from(phoneCounts.values()).filter((n) => n >= 2).length,
    todaySummary: summarizeOrders(inToday),
    lastWeekSameDaySummary: summarizeOrders(inLastWeek),
    byDay,
    byWeek: groupByWeekLocal(byDay),
    byHour: Array.from(byHourMap.entries())
      .sort(([x], [y]) => x - y)
      .map(([hour, v]) => ({ hour, ...v })),
    byItem: Array.from(byItemMap.values()).sort((x, y) => y.qty - x.qty),
    byCategory: Array.from(byCatMap.entries())
      .map(([category, v]) => ({ category, ...v }))
      .sort((x, y) => y.totalPaise - x.totalPaise),
    byMode: Array.from(byModeMap.entries()).map(([mode, v]) => ({ mode, ...v })),
    byPay: Array.from(byPayMap.entries()).map(([pay, v]) => ({ pay, ...v })),
    cancellations: Array.from(cxlMap.values()),
  };
}

export function computeDemoSuggestions(state: DemoState): SuggestionsResult {
  const today = todayIstDate();
  const recentFrom = shiftIst(today, -13);
  const priorFrom = shiftIst(today, -27);

  const recentOrders: SuggestionOrderRow[] = [];
  const priorItemCounts: Record<string, { name: string; qty: number }> = {};

  for (const o of state.orders) {
    if (o.cancelledAt) continue;
    const { istDate, hourIst, weekdayIst } = toIstParts(o.createdAt);
    if (istDate < priorFrom) continue;
    if (istDate >= recentFrom) {
      const cookMinutes =
        o.cookingAt && o.readyAt
          ? (Date.parse(o.readyAt) - Date.parse(o.cookingAt)) / 60_000
          : null;
      recentOrders.push({
        istDate,
        hourIst,
        weekdayIst,
        cookMinutes,
        items: o.items.map((li) => ({
          itemId: li.itemId,
          name: li.itemName,
          qty: li.qty,
        })),
      });
    } else {
      for (const li of o.items) {
        const cur = priorItemCounts[li.itemId] ?? { name: li.itemName, qty: 0 };
        cur.qty += li.qty;
        priorItemCounts[li.itemId] = cur;
      }
    }
  }

  const cxlMap = new Map<string, number>();
  for (const o of state.orders) {
    if (!o.cancelledAt) continue;
    if (toIstParts(o.createdAt).istDate < recentFrom) continue;
    const r = o.cancelReason ?? 'Cancelled';
    cxlMap.set(r, (cxlMap.get(r) ?? 0) + 1);
  }

  return buildSuggestionsFromData({
    recentOrders,
    priorItemCounts,
    activeMenuItems: state.items
      .filter((i) => !i.deletedAt)
      .map((i) => ({ id: i.id, name: i.name, soldOut: i.soldOut })),
    cancellations: Array.from(cxlMap.entries()).map(([reason, orders]) => ({
      reason,
      orders,
    })),
  });
}

export function answerDemoQuestion(
  state: DemoState,
  question: string
): {
  reportName: string;
  dateRange: string;
  answer: string;
  rows: Array<Record<string, string | number>>;
} {
  const today = todayIstDate();
  const from = shiftIst(today, -6);
  const report = computeDemoSalesReport(state, from, today);
  const q = question.toLowerCase();

  if (q.includes('cancel')) {
    return {
      reportName: 'cancellations_report',
      dateRange: `${from} → ${today}`,
      answer:
        report.cancellations.length === 0
          ? 'No cancelled orders in the last 7 days.'
          : `There were ${report.cancellations.reduce((s, c) => s + c.orders, 0)} cancelled orders in the last 7 days.`,
      rows: report.cancellations.map((c) => ({
        Reason: c.reason,
        Staff: c.staffName,
        Orders: c.orders,
        'Total INR': (c.totalPaise / 100).toFixed(2),
      })),
    };
  }

  if (q.includes('hour') || q.includes('busy') || q.includes('time')) {
    const sorted = [...report.byHour].sort((a, b) => b.orders - a.orders);
    const peak = sorted[0];
    return {
      reportName: 'sales_by_hour',
      dateRange: `${from} → ${today}`,
      answer: peak
        ? `Peak hour in the last 7 days was ${String(peak.hour).padStart(2, '0')}:00 IST with ${peak.orders} orders.`
        : 'No orders in this range.',
      rows: sorted.slice(0, 5).map((h) => ({
        'Hour (IST)': `${String(h.hour).padStart(2, '0')}:00`,
        Orders: h.orders,
        'Total INR': (h.totalPaise / 100).toFixed(2),
      })),
    };
  }

  const top = report.byItem[0];
  return {
    reportName: 'best_sellers',
    dateRange: `${from} → ${today}`,
    answer: top
      ? `Top seller in the last 7 days is ${top.name} (${top.qty} sold, ₹${(top.totalPaise / 100).toFixed(2)}). Total sales: ₹${(report.summary.totalPaise / 100).toFixed(2)} across ${report.summary.orders} orders.`
      : 'No orders in this range.',
    rows: report.byItem.slice(0, 5).map((i) => ({
      Dish: i.name,
      Qty: i.qty,
      'Total INR': (i.totalPaise / 100).toFixed(2),
    })),
  };
}

export function placeDemoOrder(
  state: DemoState,
  input: {
    mode: 'dine_in' | 'pickup' | 'delivery';
    tableNo: string | null;
    guestName: string;
    guestPhone: string;
    address: string | null;
    payMethod: 'cash' | 'upi';
    totalPaise: number;
    items: DemoOrderItem[];
  },
  profile: DemoProfileId = 'admin'
): { nextState: DemoState; order: DemoOrder } {
  const token = Math.max(100, ...state.orders.map((o) => o.token)) + 1;
  const now = Date.now();
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const order: DemoOrder = {
    id: `demo-ord-${now}`,
    trackKey: `demo-track-${now}`,
    token,
    code,
    mode: input.mode,
    tableNo: input.tableNo,
    guestName: input.guestName,
    guestPhone: input.guestPhone,
    address: input.address,
    note: null,
    payMethod: input.payMethod,
    status: 'new',
    totalPaise: input.totalPaise,
    createdAt: new Date(now).toISOString(),
    cookingAt: null,
    readyAt: null,
    paidAt: null,
    cancelledAt: null,
    cancelReason: null,
    cancelledBy: null,
    items: input.items,
  };
  const nextState: DemoState = {
    ...state,
    orders: [order, ...state.orders],
  };
  saveDemoState(nextState, profile);
  return { nextState, order };
}

