'use client';

import { useMemo } from 'react';
import rawMenu from '../../../supabase/menu.json';
import { CafeShowcase } from '@/components/guest/CafeShowcase';
import {
  loadDemoState,
  placeDemoOrder,
  saveDemoState,
} from '@/lib/demo-store';
import type { Lang } from '@/lib/i18n';
import { rupeesToPaise } from '@/lib/money';
import type { CafeMenuData, MenuItem } from '@/server/menu';
import { CAFE_THEMES } from '@/themes';
import type { CafeSlug } from '@/themes/types';

type RawMenuJson = Record<
  string,
  {
    slug: CafeSlug;
    name: string;
    tagline: string;
    address: string;
    phone: string;
    hours: string;
    prices: string;
    items: Array<{
      id: string;
      name: string;
      cat: string;
      desc: string;
      photo: string;
      variants: [string, number][];
      addons: [string, number][];
      best: number;
      special: number;
      jain: number;
    }>;
  }
>;

function buildDemoMenu(slug: CafeSlug): CafeMenuData {
  const data = (rawMenu as unknown as RawMenuJson)[slug];
  const categories: string[] = [];
  const items: MenuItem[] = data.items.map((item) => {
    if (!categories.includes(item.cat)) {
      categories.push(item.cat);
    }
    return {
      id: item.id,
      name: item.name,
      category: item.cat,
      description: item.desc,
      photo: `/menu/${item.photo}.webp`,
      variants: item.variants.map(([name, rupees], idx) => ({
        id: `${item.id}-v-${idx}`,
        name,
        pricePaise: rupeesToPaise(rupees),
      })),
      addons: item.addons.map(([name, rupees], idx) => ({
        id: `${item.id}-a-${idx}`,
        name,
        pricePaise: rupeesToPaise(rupees),
      })),
      isBest: item.best === 1,
      isSpecial: item.special === 1,
      soldOut: false,
      isVeg: null,
      hasJain: item.jain === 1 ? true : null,
      hasEgg: null,
      hasNuts: null,
      hasMilk: null,
    };
  });

  return {
    slug: data.slug,
    name: data.name,
    tagline: data.tagline,
    address: data.address,
    phone: data.phone,
    hours: data.hours,
    opens: slug === 'mauli' ? '18:00:00' : '10:00:00',
    closes: slug === 'mauli' ? '23:30:00' : '23:00:00',
    closedWeekday: null,
    tableCount: 8,
    takingOrders: true,
    deliveryOn: true,
    deliveryFeePaise: 2500,
    minDeliveryPaise: 10000,
    upiId: '',
    pricesNote: data.prices,
    categories,
    items,
  };
}

export function DemoCafeShowcase({
  slug,
  lang,
  labels,
}: {
  slug: CafeSlug;
  lang: Lang;
  labels: Record<string, string>;
}) {
  const theme = CAFE_THEMES[slug];
  const menu = useMemo(() => buildDemoMenu(slug), [slug]);

  return (
    <CafeShowcase
      theme={theme}
      menu={menu}
      lang={lang}
      initialTable={null}
      initialTableSig={null}
      labels={labels}
      demoMode
      demoAdminHref={`/demo/admin?cafe=${slug}`}
      onDemoPlaceOrder={(payload) => {
        const current = loadDemoState();
        const { order } = placeDemoOrder(current, {
          mode: payload.mode,
          tableNo: payload.tableNo,
          guestName: payload.guestName,
          guestPhone: payload.guestPhone,
          address: payload.address,
          note: payload.note,
          payMethod: payload.pay === 'upi' ? 'upi' : 'cash',
          totalPaise: payload.totalPaise,
          items: payload.items,
        });
        return { token: order.token, code: order.code };
      }}
      onDemoBookTable={(payload) => {
        const current = loadDemoState();
        saveDemoState({
          ...current,
          bookings: [
            {
              id: `demo-bk-${Date.now()}`,
              guestName: payload.guestName,
              guestPhone: payload.guestPhone,
              partySize: payload.partySize,
              bookingTime: payload.bookingTime,
              status: 'pending',
              createdAt: new Date().toISOString(),
            },
            ...current.bookings,
          ],
        });
      }}
    />
  );
}
