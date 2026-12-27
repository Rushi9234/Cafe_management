import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { rupeesToPaise } from '../src/lib/money';

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
});

interface RawMenu {
  [slug: string]: {
    slug: string;
    name: string;
    tagline: string;
    address: string;
    phone: string;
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
  };
}

const DEFAULTS: Record<string, { theme: string; opens: string; closes: string }> = {
  bombay: { theme: 'bombay', opens: '10:00', closes: '23:00' },
  mauli: { theme: 'mauli', opens: '18:00', closes: '23:30' },
};

async function main() {
  const env = envSchema.parse(process.env);
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const menuPath = path.resolve(process.cwd(), 'supabase/menu.json');
  const raw = JSON.parse(fs.readFileSync(menuPath, 'utf8')) as RawMenu;

  for (const [slug, cafe] of Object.entries(raw)) {
    const def = DEFAULTS[slug] ?? { theme: slug, opens: '10:00', closes: '22:00' };

    const { data: existingCafe } = await supabase
      .from('cafes')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();

    let cafeId: string;
    if (existingCafe) {
      cafeId = existingCafe.id;
    } else {
      const { data: inserted, error } = await supabase
        .from('cafes')
        .insert({
          slug: cafe.slug,
          name: cafe.name,
          tagline: cafe.tagline,
          theme: def.theme,
          address: cafe.address,
          phone: cafe.phone,
          opens: def.opens,
          closes: def.closes,
          taking_orders: false,
        })
        .select('id')
        .single();
      if (error || !inserted) throw error ?? new Error(`Failed to insert cafe ${slug}`);
      cafeId = inserted.id;
    }

    const categoryNames = Array.from(new Set(cafe.items.map((i) => i.cat)));
    const categoryIdByName = new Map<string, string>();

    for (let idx = 0; idx < categoryNames.length; idx++) {
      const catName = categoryNames[idx];
      const { data: existingCat } = await supabase
        .from('categories')
        .select('id')
        .eq('cafe_id', cafeId)
        .eq('name', catName)
        .maybeSingle();

      if (existingCat) {
        categoryIdByName.set(catName, existingCat.id);
      } else {
        const { data: insertedCat, error } = await supabase
          .from('categories')
          .insert({ cafe_id: cafeId, name: catName, sort: idx })
          .select('id')
          .single();
        if (error || !insertedCat) throw error ?? new Error(`Failed to insert category ${catName}`);
        categoryIdByName.set(catName, insertedCat.id);
      }
    }

    for (let idx = 0; idx < cafe.items.length; idx++) {
      const item = cafe.items[idx];
      const categoryId = categoryIdByName.get(item.cat)!;

      const { data: existingItem } = await supabase
        .from('items')
        .select('id')
        .eq('cafe_id', cafeId)
        .eq('name', item.name)
        .maybeSingle();

      let itemId: string;
      if (existingItem) {
        itemId = existingItem.id;
      } else {
        const { data: insertedItem, error } = await supabase
          .from('items')
          .insert({
            cafe_id: cafeId,
            category_id: categoryId,
            name: item.name,
            description: item.desc,
            photo: `/menu/${item.photo}.webp`,
            is_best: item.best === 1,
            is_special: item.special === 1,
            has_jain: item.jain === 1 ? true : null,
            sort: idx,
          })
          .select('id')
          .single();
        if (error || !insertedItem) throw error ?? new Error(`Failed to insert item ${item.name}`);
        itemId = insertedItem.id;
      }

      // Never overwrite existing variant prices that staff may have changed.
      for (let vIdx = 0; vIdx < item.variants.length; vIdx++) {
        const [vName, rupees] = item.variants[vIdx];
        const { data: existingVar } = await supabase
          .from('variants')
          .select('id')
          .eq('item_id', itemId)
          .eq('name', vName)
          .maybeSingle();

        if (!existingVar) {
          const { error } = await supabase.from('variants').insert({
            item_id: itemId,
            name: vName,
            price: rupeesToPaise(rupees),
            sort: vIdx,
          });
          if (error) throw error;
        }
      }

      // Never overwrite existing addon prices that staff may have changed.
      for (let aIdx = 0; aIdx < item.addons.length; aIdx++) {
        const [aName, rupees] = item.addons[aIdx];
        const { data: existingAddon } = await supabase
          .from('addons')
          .select('id')
          .eq('item_id', itemId)
          .eq('name', aName)
          .maybeSingle();

        if (!existingAddon) {
          const { error } = await supabase.from('addons').insert({
            item_id: itemId,
            name: aName,
            price: rupeesToPaise(rupees),
            sort: aIdx,
          });
          if (error) throw error;
        }
      }
    }

    console.log(`Seeded ${slug} (${cafe.items.length} items, taking_orders=false)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
