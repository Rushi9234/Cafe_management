import 'server-only';
import { unstable_cache } from 'next/cache';
import rawMenu from '../../supabase/menu.json';
import { AppError } from '@/lib/errors';
import { rupeesToPaise } from '@/lib/money';
import { getSupabaseAdmin } from '@/server/db';
import {
  getEnv,
  getSupabaseConfigStatus,
  logPartialSupabaseConfig,
} from '@/server/env';
import type { CafeSlug } from '@/themes/types';

export interface MenuVariant {
  id: string;
  name: string;
  pricePaise: number;
}

export interface MenuAddon {
  id: string;
  name: string;
  pricePaise: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  description: string;
  photo: string;
  variants: MenuVariant[];
  addons: MenuAddon[];
  isBest: boolean;
  isSpecial: boolean;
  soldOut: boolean;
  isVeg: boolean | null;
  hasJain: boolean | null;
  hasEgg: boolean | null;
  hasNuts: boolean | null;
  hasMilk: boolean | null;
}

export interface CafeMenuData {
  slug: CafeSlug;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  instagramUrl?: string;
  mapLat?: number | null;
  mapLng?: number | null;
  specialBannerEnabled?: boolean;
  specialBannerText?: string;
  hours: string;
  opens: string;
  closes: string;
  closedWeekday: number | null;
  tableCount: number;
  takingOrders: boolean;
  deliveryOn: boolean;
  deliveryFeePaise: number;
  minDeliveryPaise: number;
  upiId: string;
  pricesNote: string;
  categories: string[];
  items: MenuItem[];
}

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

function loadStaticMenu(slug: CafeSlug): CafeMenuData {
  getEnv();
  const data = (rawMenu as unknown as RawMenuJson)[slug];
  if (!data) {
    throw new Error(`Unknown cafe slug: ${slug}`);
  }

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
    instagramUrl: '',
    mapLat: null,
    mapLng: null,
    specialBannerEnabled: false,
    specialBannerText: '',
    hours: data.hours,
    opens: slug === 'mauli' ? '18:00:00' : '10:00:00',
    closes: slug === 'mauli' ? '23:30:00' : '23:00:00',
    closedWeekday: null,
    tableCount: 8,
    takingOrders: false,
    deliveryOn: false,
    deliveryFeePaise: 0,
    minDeliveryPaise: 0,
    upiId: '',
    pricesNote: data.prices,
    categories,
    items,
  };
}

async function loadLiveMenu(slug: CafeSlug): Promise<CafeMenuData> {
  const admin = getSupabaseAdmin();
  const { data: cafe, error: cafeErr } = await admin
    .from('cafes')
    .select(
      'id, slug, name, tagline, address, phone, instagram_url, map_lat, map_lng, special_banner_enabled, special_banner_text, opens, closes, closed_weekday, table_count, taking_orders, delivery_on, delivery_fee, min_delivery, upi_id'
    )
    .eq('slug', slug)
    .maybeSingle();

  if (cafeErr) {
    throw new AppError('UNKNOWN', 'Live menu unavailable', 503);
  }
  if (!cafe) {
    throw new AppError('NO_CAFE', 'Cafe not found in database', 404);
  }

  const [{ data: cats, error: catsErr }, { data: rawItems, error: itemsErr }] =
    await Promise.all([
      admin
        .from('categories')
        .select('id, name, sort')
        .eq('cafe_id', cafe.id)
        .is('deleted_at', null)
        .order('sort', { ascending: true }),
      admin
        .from('items')
        .select(
          'id, category_id, name, description, photo, is_best, is_special, sold_out, is_veg, has_jain, has_egg, has_nuts, has_milk, sort, variants(id, name, price, sort, active), addons(id, name, price, sort, active)'
        )
        .eq('cafe_id', cafe.id)
        .is('deleted_at', null)
        .order('sort', { ascending: true }),
    ]);

  if (catsErr) throw new AppError('UNKNOWN', 'Live menu unavailable', 503);
  if (itemsErr) throw new AppError('UNKNOWN', 'Live menu unavailable', 503);

  const catNameById = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const categories = (cats ?? []).map((c) => c.name);

  const items: MenuItem[] = (rawItems ?? []).map((it) => {
    const vars = ((it.variants as unknown as Array<{
      id: string;
      name: string;
      price: number;
      sort: number;
      active: boolean;
    }>) ?? [])
      .filter((v) => v.active)
      .sort((a, b) => a.sort - b.sort)
      .map((v) => ({ id: v.id, name: v.name, pricePaise: v.price }));

    const ads = ((it.addons as unknown as Array<{
      id: string;
      name: string;
      price: number;
      sort: number;
      active: boolean;
    }>) ?? [])
      .filter((a) => a.active)
      .sort((a, b) => a.sort - b.sort)
      .map((a) => ({ id: a.id, name: a.name, pricePaise: a.price }));

    return {
      id: it.id,
      name: it.name,
      category: catNameById.get(it.category_id) ?? '',
      description: it.description ?? '',
      photo: it.photo || '/menu/margherita.webp',
      variants: vars,
      addons: ads,
      isBest: it.is_best,
      isSpecial: it.is_special,
      soldOut: it.sold_out,
      isVeg: it.is_veg ?? null,
      hasJain: it.has_jain ?? null,
      hasEgg: it.has_egg ?? null,
      hasNuts: it.has_nuts ?? null,
      hasMilk: it.has_milk ?? null,
    };
  });

  return {
    slug: cafe.slug as CafeSlug,
    name: cafe.name,
    tagline: cafe.tagline,
    address: cafe.address,
    phone: cafe.phone,
    instagramUrl: cafe.instagram_url ?? '',
    mapLat: typeof cafe.map_lat === 'number' ? cafe.map_lat : null,
    mapLng: typeof cafe.map_lng === 'number' ? cafe.map_lng : null,
    specialBannerEnabled: Boolean(cafe.special_banner_enabled),
    specialBannerText: cafe.special_banner_text ?? '',
    hours: `${cafe.opens.slice(0, 5)} – ${cafe.closes.slice(0, 5)}`,
    opens: cafe.opens,
    closes: cafe.closes,
    closedWeekday: cafe.closed_weekday ?? null,
    tableCount: cafe.table_count,
    takingOrders: cafe.taking_orders,
    deliveryOn: cafe.delivery_on,
    deliveryFeePaise: cafe.delivery_fee,
    minDeliveryPaise: cafe.min_delivery,
    upiId: cafe.upi_id ?? '',
    pricesNote: '',
    categories,
    items,
  };
}

export async function getCafeMenu(slug: CafeSlug): Promise<CafeMenuData> {
  const sb = getSupabaseConfigStatus();

  if (sb.status === 'partial' || sb.status === 'invalid') {
    logPartialSupabaseConfig();
    throw new AppError('CONFIG_MISSING', 'Supabase configuration is incomplete', 503);
  }

  const hasDb = sb.status === 'ready';
  const cached = unstable_cache(
    async () => (hasDb ? loadLiveMenu(slug) : loadStaticMenu(slug)),
    [`cafe-menu-${slug}-${hasDb ? 'db' : 'json'}`],
    { tags: [`menu:${slug}`], revalidate: 300 }
  );
  return cached();
}
