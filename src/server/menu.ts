import 'server-only';
import { unstable_cache } from 'next/cache';
import rawMenu from '../../supabase/menu.json';
import { rupeesToPaise } from '@/lib/money';
import { getEnv } from '@/server/env';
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
  hasJainOption: boolean;
}

export interface CafeMenuData {
  slug: CafeSlug;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  hours: string;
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

function loadCafeMenuSync(slug: CafeSlug): CafeMenuData {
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
      hasJainOption: item.jain === 1,
    };
  });

  return {
    slug: data.slug,
    name: data.name,
    tagline: data.tagline,
    address: data.address,
    phone: data.phone,
    hours: data.hours,
    pricesNote: data.prices,
    categories,
    items,
  };
}

export async function getCafeMenu(slug: CafeSlug): Promise<CafeMenuData> {
  const cached = unstable_cache(
    async () => loadCafeMenuSync(slug),
    [`cafe-menu-${slug}`],
    { tags: [`menu:${slug}`], revalidate: 3600 }
  );
  return cached();
}
