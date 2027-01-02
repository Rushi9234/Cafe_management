import { todayIstDate } from '@/lib/dates';
import {
  buildSuggestionsFromData,
  type SuggestionOrderRow,
  type SuggestionsResult,
} from '@/lib/suggestions-engine';
import type { SalesReport } from '@/server/reports';
import type { StaffMenuCategory, StaffMenuItem } from '@/server/staff-menu';

export const DEMO_STORAGE_KEY = 'alandi_demo_state_v3';
export const DEMO_CHANNEL_NAME = 'alandi_demo_channel_v1';
export const DEMO_ADMIN_USER = 'admin';
export const DEMO_ADMIN_PASS = 'admin123';

export type DemoOrderStatus =
  | 'new'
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
  offerDelivery: boolean;
}

export interface DemoState {
  categories: StaffMenuCategory[];
  items: StaffMenuItem[];
  orders: DemoOrder[];
  bookings: DemoBooking[];
  settings: DemoSettings;
  team: Array<{ name: string; role: string; active: boolean }>;
}

let memoryFallback: DemoState | null = null;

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

export function createSeedDemoState(now = new Date()): DemoState {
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
      id: 'item-latte',
      categoryId: 'cat-chai',
      categoryName: 'Chai & Coffee',
      name: 'Iced Latte',
      description: 'Double espresso poured over chilled milk.',
      photo: '/menu/latte.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 2,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-latte',
      variants: [
        { id: 'v-latte-reg', name: 'Regular', pricePaise: 9500, sort: 0, active: true },
        { id: 'v-latte-lg', name: 'Large', pricePaise: 12500, sort: 1, active: true },
      ],
      addons: [{ id: 'a-shot', name: 'Extra Espresso Shot', pricePaise: 3000, sort: 0, active: true }],
    },
    {
      id: 'item-burger',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Crispy Herb Burger',
      description: 'Crispy herb patty with house sauce.',
      photo: '/menu/burger.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 3,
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
      id: 'item-grill',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Veg Cheese Grill Sandwich',
      description: 'Toasted 3-layer sandwich with melted cheese & chutney.',
      photo: '/menu/veggrill.webp',
      isBest: true,
      isSpecial: true,
      soldOut: false,
      deletedAt: null,
      sort: 4,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-grill',
      variants: [
        { id: 'v-grill-reg', name: 'Classic', pricePaise: 9000, sort: 0, active: true },
      ],
      addons: [{ id: 'a-grill-cheese', name: 'Extra Cheese', pricePaise: 2000, sort: 0, active: true }],
    },
    {
      id: 'item-vadapav',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Classic Vada Pav',
      description: 'Spiced potato fritter inside buttered pav with garlic chutney.',
      photo: '/menu/vadapav.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 5,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: false,
      hasMilk: false,
      versionHash: 'v1-vadapav',
      variants: [{ id: 'v-vp-reg', name: 'Regular', pricePaise: 4000, sort: 0, active: true }],
      addons: [],
    },
    {
      id: 'item-fries',
      categoryId: 'cat-pizza',
      categoryName: 'Pizzas & Fries',
      name: 'Masala Fries',
      description: 'Crisp golden fries with house spice blend.',
      photo: '/menu/fries.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 6,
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
      id: 'item-peri',
      categoryId: 'cat-pizza',
      categoryName: 'Pizzas & Fries',
      name: 'Peri Peri Fries',
      description: 'Tangy chilli-garlic dusted fries with mayo dip.',
      photo: '/menu/peri.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 7,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-peri',
      variants: [{ id: 'v-peri-reg', name: 'Regular', pricePaise: 9900, sort: 0, active: true }],
      addons: [{ id: 'a-peri-dip', name: 'Cheese Dip', pricePaise: 2500, sort: 0, active: true }],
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
      sort: 8,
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
      addons: [{ id: 'a-pizza-cheese', name: 'Extra Mozzarella', pricePaise: 4000, sort: 0, active: true }],
    },
    {
      id: 'item-margherita',
      categoryId: 'cat-pizza',
      categoryName: 'Pizzas & Fries',
      name: 'Margherita Pizza',
      description: 'Classic tomato basil sauce with mozzarella.',
      photo: '/menu/margherita.webp',
      isBest: false,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 9,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-margherita',
      variants: [
        { id: 'v-marg-8', name: '8 inch', pricePaise: 16000, sort: 0, active: true },
        { id: 'v-marg-10', name: '10 inch', pricePaise: 22000, sort: 1, active: true },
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
      sort: 10,
      isVeg: true,
      hasJain: null,
      hasEgg: false,
      hasNuts: true,
      hasMilk: true,
      versionHash: 'v1-brownie',
      variants: [{ id: 'v-brownie-reg', name: 'Single', pricePaise: 12000, sort: 0, active: true }],
      addons: [{ id: 'a-brownie-ice', name: 'Vanilla Scoop', pricePaise: 3000, sort: 0, active: true }],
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
      sort: 11,
      isVeg: true,
      hasJain: null,
      hasEgg: null,
      hasNuts: true,
      hasMilk: true,
      versionHash: 'v1-cookie',
      variants: [{ id: 'v-cookie-reg', name: 'Sharing', pricePaise: 14000, sort: 0, active: true }],
      addons: [],
    },
    {
      id: 'item-waffle',
      categoryId: 'cat-dessert',
      categoryName: 'Waffles & Desserts',
      name: 'Belgian Choco Waffle',
      description: 'Crisp warm waffle with Belgian dark chocolate.',
      photo: '/menu/wdrizzle.webp',
      isBest: true,
      isSpecial: true,
      soldOut: false,
      deletedAt: null,
      sort: 12,
      isVeg: true,
      hasJain: null,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-waffle',
      variants: [
        { id: 'v-waffle-reg', name: 'Single', pricePaise: 13000, sort: 0, active: true },
        { id: 'v-waffle-dbl', name: 'Sharing', pricePaise: 21000, sort: 1, active: true },
      ],
      addons: [{ id: 'a-waffle-berry', name: 'Berry Compote', pricePaise: 3500, sort: 0, active: true }],
    },
    {
      id: 'item-shake',
      categoryId: 'cat-chai',
      categoryName: 'Chai & Coffee',
      name: 'Belgian Chocolate Shake',
      description: 'Rich dark cocoa blended with chilled milk & cream.',
      photo: '/menu/shake.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 13,
      isVeg: true,
      hasJain: true,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-shake',
      variants: [
        { id: 'v-shake-reg', name: 'Regular', pricePaise: 12000, sort: 0, active: true },
        { id: 'v-shake-lg', name: 'Large', pricePaise: 16000, sort: 1, active: true },
      ],
      addons: [{ id: 'a-shake-ice', name: 'Vanilla Scoop', pricePaise: 3000, sort: 0, active: true }],
    },
    {
      id: 'item-samosa',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Samosa & Chai Combo',
      description: 'Crisp spiced samosa served hot with tamarind & mint chutney.',
      photo: '/menu/samosa.webp',
      isBest: false,
      isSpecial: true,
      soldOut: false,
      deletedAt: null,
      sort: 14,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: false,
      hasMilk: false,
      versionHash: 'v1-samosa',
      variants: [{ id: 'v-samosa-reg', name: 'Regular', pricePaise: 6500, sort: 0, active: true }],
      addons: [{ id: 'a-samosa-ginger', name: 'Extra Ginger', pricePaise: 500, sort: 0, active: true }],
    },
    {
      id: 'item-pavbhaji',
      categoryId: 'cat-snacks',
      categoryName: 'Sandwiches & Burgers',
      name: 'Butter Pav Bhaji',
      description: 'Slow-simmered mashed veggies finished with roasted pav.',
      photo: '/menu/pavbhaji.webp',
      isBest: true,
      isSpecial: false,
      soldOut: false,
      deletedAt: null,
      sort: 15,
      isVeg: true,
      hasJain: false,
      hasEgg: false,
      hasNuts: false,
      hasMilk: true,
      versionHash: 'v1-pavbhaji',
      variants: [
        { id: 'v-pb-reg', name: 'Classic', pricePaise: 11000, sort: 0, active: true },
        { id: 'v-pb-ch', name: 'Double Cheese', pricePaise: 14000, sort: 1, active: true },
      ],
      addons: [{ id: 'a-pb-cheese', name: 'Extra Cheese', pricePaise: 2000, sort: 0, active: true }],
    },
  ];

  // Seed seasonal history (days 359..60 every 3 days) + dense last 60 days (>=30 orders in 14d)
  const today = todayIstDate(now);
  const orders: DemoOrder[] = [];
  let token = 101;

  for (let dOffset = 359; dOffset >= 0; dOffset--) {
    if (dOffset >= 60 && dOffset % 3 !== 0) continue;
    const ymd = shiftIst(today, -dOffset);
    const monthNum = Number(ymd.slice(5, 7)); // 1..12
    const season: 'summer' | 'monsoon' | 'winter' =
      monthNum >= 3 && monthNum <= 6
        ? 'summer'
        : monthNum >= 7 && monthNum <= 9
          ? 'monsoon'
          : 'winter';

    const countForDay =
      dOffset >= 60
        ? 1
        : dOffset < 14
          ? dOffset % 2 === 0
            ? 3
            : 2
          : dOffset % 3 === 0
            ? 2
            : 1;

    for (let k = 0; k < countForDay; k++) {
      const hour = 10 + ((dOffset + k * 4) % 11); // 10..20 IST
      const created = new Date(`${ymd}T${String(hour).padStart(2, '0')}:15:00+05:30`);
      const cooking = new Date(created.getTime() + 2 * 60_000);
      const ready = new Date(created.getTime() + (9 + (dOffset % 8)) * 60_000);

      const isCancelled = dOffset > 2 && dOffset < 60 && dOffset % 11 === 0 && k === 0;
      const liveStatus: DemoOrderStatus =
        dOffset === 0
          ? k === countForDay - 1
            ? 'new'
            : k === countForDay - 2
              ? 'cooking'
              : 'ready'
          : isCancelled
            ? 'cancelled'
            : 'done';

      const pick = (dOffset + k) % 6;
      const selectedItems: DemoOrderItem[] =
        season === 'summer'
          ? pick === 0 || pick === 1
            ? [
                {
                  itemId: 'item-coldcoffee',
                  itemName: 'Cold Coffee',
                  variantName: 'Regular',
                  qty: 2,
                  unitPaise: 8000,
                  lineTotalPaise: 16000,
                  addons: ['Ice Cream Scoop'],
                },
                {
                  itemId: 'item-peri',
                  itemName: 'Peri Peri Fries',
                  variantName: 'Regular',
                  qty: 1,
                  unitPaise: 9900,
                  lineTotalPaise: 9900,
                  addons: [],
                },
              ]
            : pick === 2
              ? [
                  {
                    itemId: 'item-latte',
                    itemName: 'Iced Latte',
                    variantName: 'Large',
                    qty: 1,
                    unitPaise: 12500,
                    lineTotalPaise: 12500,
                    addons: [],
                  },
                  {
                    itemId: 'item-grill',
                    itemName: 'Veg Cheese Grill Sandwich',
                    variantName: 'Classic',
                    qty: 1,
                    unitPaise: 9000,
                    lineTotalPaise: 9000,
                    addons: [],
                  },
                ]
              : [
                  {
                    itemId: 'item-burger',
                    itemName: 'Crispy Herb Burger',
                    variantName: 'Classic',
                    qty: 1,
                    unitPaise: 11000,
                    lineTotalPaise: 11000,
                    addons: [],
                  },
                  {
                    itemId: 'item-chai',
                    itemName: 'Masala Chai',
                    variantName: 'Regular',
                    qty: 1,
                    unitPaise: 2500,
                    lineTotalPaise: 2500,
                    addons: [],
                  },
                ]
          : season === 'monsoon'
            ? pick <= 2
              ? [
                  {
                    itemId: 'item-chai',
                    itemName: 'Masala Chai',
                    variantName: 'Large',
                    qty: 2,
                    unitPaise: 4000,
                    lineTotalPaise: 8000,
                    addons: ['Extra Ginger'],
                  },
                  {
                    itemId: 'item-vadapav',
                    itemName: 'Classic Vada Pav',
                    variantName: 'Regular',
                    qty: 2,
                    unitPaise: 4000,
                    lineTotalPaise: 8000,
                    addons: [],
                  },
                ]
              : pick <= 4
                ? [
                    {
                      itemId: 'item-grill',
                      itemName: 'Veg Cheese Grill Sandwich',
                      variantName: 'Classic',
                      qty: 1,
                      unitPaise: 9000,
                      lineTotalPaise: 9000,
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
                  ]
            : pick <= 1
              ? [
                  {
                    itemId: 'item-waffle',
                    itemName: 'Belgian Choco Waffle',
                    variantName: 'Single',
                    qty: 1,
                    unitPaise: 13000,
                    lineTotalPaise: 13000,
                    addons: [],
                  },
                  {
                    itemId: 'item-chai',
                    itemName: 'Masala Chai',
                    variantName: 'Regular',
                    qty: 2,
                    unitPaise: 2500,
                    lineTotalPaise: 5000,
                    addons: [],
                  },
                ]
              : pick <= 3
                ? [
                    {
                      itemId: 'item-brownie',
                      itemName: 'Warm Chocolate Brownie',
                      variantName: 'Single',
                      qty: 2,
                      unitPaise: 12000,
                      lineTotalPaise: 24000,
                      addons: [],
                    },
                  ]
                : pick === 4
                  ? [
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
                    ]
                  : [
                      {
                        itemId: 'item-burger',
                        itemName: 'Crispy Herb Burger',
                        variantName: 'Double Cheese',
                        qty: 1,
                        unitPaise: 15000,
                        lineTotalPaise: 15000,
                        addons: [],
                      },
                      {
                        itemId: 'item-coldcoffee',
                        itemName: 'Cold Coffee',
                        variantName: 'Regular',
                        qty: 1,
                        unitPaise: 8000,
                        lineTotalPaise: 8000,
                        addons: [],
                      },
                    ];

      const totalPaise = selectedItems.reduce((s, x) => s + x.lineTotalPaise, 0);
      const mode: DemoOrder['mode'] =
        dOffset === 0
          ? k === countForDay - 1 || k === countForDay - 2
            ? 'dine_in'
            : 'pickup'
          : (dOffset + k) % 3 === 0
            ? 'dine_in'
            : (dOffset + k) % 2 === 0
              ? 'pickup'
              : 'delivery';
      const tableNo =
        mode === 'dine_in'
          ? dOffset === 0 && k === countForDay - 1
            ? '2'
            : String(((dOffset + k) % 5) + 1)
          : null;
      const payMethod = (dOffset + k) % 2 === 0 ? 'upi' : 'cash';

      orders.push({
        id: `demo-ord-${token}`,
        trackKey: `demo-track-${token}`,
        token,
        code: String(1000 + ((token * 37) % 9000)),
        mode,
        tableNo,
        guestName: `Guest ${token}`,
        guestPhone: `9800000${String(token).slice(-3)}`,
        address: mode === 'delivery' ? 'Near MIT Gate, Alandi' : null,
        note: liveStatus === 'cooking' ? 'Less spicy' : null,
        payMethod,
        status: liveStatus,
        totalPaise,
        createdAt: created.toISOString(),
        cookingAt:
          liveStatus === 'cooking' || liveStatus === 'ready' || liveStatus === 'done'
            ? cooking.toISOString()
            : null,
        readyAt:
          liveStatus === 'ready' || liveStatus === 'done' ? ready.toISOString() : null,
        paidAt: liveStatus === 'done' ? ready.toISOString() : null,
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
    orders: orders.reverse(),
    bookings: [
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
      name: 'Demo Cafe',
      openHour: 9,
      closeHour: 23,
      closedWeekday: null,
      takingOrders: true,
      offerDelivery: true,
    },
    team: [
      { name: 'Demo Owner', role: 'owner', active: true },
      { name: 'Demo Manager', role: 'manager', active: true },
      { name: 'Demo Kitchen', role: 'kitchen', active: true },
    ],
  };
}

function normalizeDemoState(parsed: DemoState): DemoState {
  return {
    ...parsed,
    orders: parsed.orders.map((o) => ({
      ...o,
      status:
        (o.status as string) === 'accepted' ? ('cooking' as DemoOrderStatus) : o.status,
    })),
    settings: {
      name: parsed.settings?.name ?? 'Demo Cafe',
      openHour: parsed.settings?.openHour ?? 9,
      closeHour: parsed.settings?.closeHour ?? 23,
      closedWeekday: parsed.settings?.closedWeekday ?? null,
      takingOrders: parsed.settings?.takingOrders ?? true,
      offerDelivery: parsed.settings?.offerDelivery ?? true,
    },
  };
}

export function loadDemoState(): DemoState {
  if (typeof window === 'undefined') {
    return memoryFallback ?? createSeedDemoState();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.orders)) {
        const normalized = normalizeDemoState(parsed);
        memoryFallback = normalized;
        return normalized;
      }
    }
  } catch {
    // localStorage unavailable; fall through to memory fallback
  }
  if (!memoryFallback) {
    memoryFallback = createSeedDemoState();
    saveDemoState(memoryFallback);
  }
  return memoryFallback;
}

export function saveDemoState(next: DemoState): void {
  memoryFallback = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota/privacy errors
  }
  try {
    const ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.postMessage({ type: 'sync' });
    ch.close();
  } catch {
    // BroadcastChannel not supported
  }
}

export function resetDemoState(): DemoState {
  const fresh = createSeedDemoState();
  saveDemoState(fresh);
  return fresh;
}

export function subscribeDemoState(cb: (state: DemoState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.onmessage = () => cb(loadDemoState());
  } catch {
    ch = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === DEMO_STORAGE_KEY) cb(loadDemoState());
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

  if (q.includes('delivery') || q.includes('pickup') || q.includes('dine')) {
    return {
      reportName: 'sales_by_mode',
      dateRange: `${from} → ${today}`,
      answer:
        report.byMode.length === 0
          ? 'No orders in this range.'
          : report.byMode
              .map(
                (m) =>
                  `${m.mode}: ${m.orders} orders (₹${(m.totalPaise / 100).toFixed(2)})`
              )
              .join(' · '),
      rows: report.byMode.map((m) => ({
        Mode: m.mode,
        Orders: m.orders,
        'Total INR': (m.totalPaise / 100).toFixed(2),
      })),
    };
  }

  if (q.includes('upi') || q.includes('cash') || q.includes('pay')) {
    return {
      reportName: 'sales_by_payment',
      dateRange: `${from} → ${today}`,
      answer:
        report.byPay.length === 0
          ? 'No orders in this range.'
          : report.byPay
              .map(
                (p) =>
                  `${p.pay.toUpperCase()}: ${p.orders} orders (₹${(p.totalPaise / 100).toFixed(2)})`
              )
              .join(' · '),
      rows: report.byPay.map((p) => ({
        Payment: p.pay.toUpperCase(),
        Orders: p.orders,
        'Total INR': (p.totalPaise / 100).toFixed(2),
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
    note?: string | null;
    payMethod: 'cash' | 'upi';
    totalPaise: number;
    items: DemoOrderItem[];
  }
): { nextState: DemoState; order: DemoOrder } {
  const token = Math.max(100, ...state.orders.map((o) => o.token)) + 1;
  const now = Date.now();
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const computedTotalPaise = input.items.reduce(
    (s, line) => s + line.lineTotalPaise,
    0
  );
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
    note: input.note?.trim() ? input.note.trim() : null,
    payMethod: input.payMethod,
    status: 'new',
    totalPaise: computedTotalPaise > 0 ? computedTotalPaise : input.totalPaise,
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
  saveDemoState(nextState);
  return { nextState, order };
}

export function moveDemoOrder(
  state: DemoState,
  orderId: string,
  nextStatus: DemoOrderStatus,
  opts?: { code?: string; reason?: string; actor?: string }
):
  | { ok: true; nextState: DemoState }
  | { ok: false; code: 'NOT_FOUND' | 'BAD_TRANSITION' | 'BAD_CODE' } {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, code: 'NOT_FOUND' };

  const validNext: Record<DemoOrderStatus, DemoOrderStatus[]> = {
    new: ['cooking', 'cancelled'],
    cooking: ['ready', 'cancelled'],
    ready: ['done'],
    done: [],
    cancelled: [],
  };

  if (!validNext[order.status].includes(nextStatus)) {
    return { ok: false, code: 'BAD_TRANSITION' };
  }

  if (nextStatus === 'done' && order.mode !== 'dine_in') {
    const entered = (opts?.code ?? '').trim();
    if (!entered || entered !== order.code) {
      return { ok: false, code: 'BAD_CODE' };
    }
  }

  const nowIso = new Date().toISOString();
  const nextState: DemoState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: nextStatus,
            cookingAt: nextStatus === 'cooking' ? o.cookingAt ?? nowIso : o.cookingAt,
            readyAt: nextStatus === 'ready' ? o.readyAt ?? nowIso : o.readyAt,
            cancelledAt: nextStatus === 'cancelled' ? nowIso : o.cancelledAt,
            cancelReason:
              nextStatus === 'cancelled'
                ? opts?.reason?.trim() || 'Cancelled by staff'
                : o.cancelReason,
            cancelledBy:
              nextStatus === 'cancelled'
                ? opts?.actor ?? 'Demo Staff'
                : o.cancelledBy,
          }
        : o
    ),
  };
  saveDemoState(nextState);
  return { ok: true, nextState };
}

export function cancelDemoOrderAsGuest(
  state: DemoState,
  orderId: string
): { ok: true; nextState: DemoState } | { ok: false; code: 'NOT_FOUND' | 'ALREADY_MOVED' } {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, code: 'NOT_FOUND' };
  if (order.status !== 'new') return { ok: false, code: 'ALREADY_MOVED' };
  const nextState: DemoState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: 'cancelled',
            cancelledAt: new Date().toISOString(),
            cancelReason: 'Guest cancelled',
            cancelledBy: 'Guest',
          }
        : o
    ),
  };
  saveDemoState(nextState);
  return { ok: true, nextState };
}

export function markDemoOrderPaid(state: DemoState, orderId: string): DemoState {
  const nowIso = new Date().toISOString();
  const nextState: DemoState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === orderId && !o.paidAt ? { ...o, paidAt: nowIso } : o
    ),
  };
  saveDemoState(nextState);
  return nextState;
}

