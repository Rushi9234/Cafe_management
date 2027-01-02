import 'server-only';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { AppError, mapDbError } from '@/lib/errors';
import { requireStaff } from './auth';
import { getSupabaseAdmin } from './db';

export interface StaffMenuCategory {
  id: string;
  name: string;
  sort: number;
}

export interface StaffMenuVariant {
  id: string;
  name: string;
  pricePaise: number;
  sort: number;
  active: boolean;
}

export interface StaffMenuAddon {
  id: string;
  name: string;
  pricePaise: number;
  sort: number;
  active: boolean;
}

export interface StaffMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  photo: string;
  isBest: boolean;
  isSpecial: boolean;
  soldOut: boolean;
  deletedAt: string | null;
  sort: number;
  isVeg: boolean | null;
  hasJain: boolean | null;
  hasEgg: boolean | null;
  hasNuts: boolean | null;
  hasMilk: boolean | null;
  updatedAt?: string;
  versionHash: string;
  variants: StaffMenuVariant[];
  addons: StaffMenuAddon[];
}

export function computeItemVersion(item: {
  name: string;
  description: string;
  category_id: string;
  photo: string;
  is_best: boolean;
  is_special: boolean;
  is_veg: boolean | null;
  has_jain: boolean | null;
  has_egg: boolean | null;
  has_nuts: boolean | null;
  has_milk: boolean | null;
}): string {
  return `${item.category_id}|${item.name}|${item.description}|${item.photo}|${item.is_best}|${item.is_special}|${item.is_veg}|${item.has_jain}|${item.has_egg}|${item.has_nuts}|${item.has_milk}`;
}

export async function getFreshStaffMenu(cafeSlug: string): Promise<{
  categories: StaffMenuCategory[];
  items: StaffMenuItem[];
}> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();

  const [{ data: cats, error: cErr }, { data: rawItems, error: iErr }] =
    await Promise.all([
      admin
        .from('categories')
        .select('id, name, sort')
        .eq('cafe_id', staff.cafeId)
        .is('deleted_at', null)
        .order('sort', { ascending: true }),
      admin
        .from('items')
        .select(
          'id, category_id, name, description, photo, is_best, is_special, sold_out, deleted_at, sort, updated_at, is_veg, has_jain, has_egg, has_nuts, has_milk, variants(id, name, price, sort, active), addons(id, name, price, sort, active)'
        )
        .eq('cafe_id', staff.cafeId)
        .order('sort', { ascending: true }),
    ]);

  if (cErr || iErr) throw new AppError('UNKNOWN', undefined, 500);

  const catNameById = new Map((cats ?? []).map((c) => [c.id, c.name]));

  const items: StaffMenuItem[] = (rawItems ?? []).map((it) => ({
    id: it.id,
    categoryId: it.category_id,
    categoryName: catNameById.get(it.category_id) ?? '',
    name: it.name,
    description: it.description ?? '',
    photo: it.photo ?? '',
    isBest: it.is_best,
    isSpecial: it.is_special,
    soldOut: it.sold_out,
    deletedAt: it.deleted_at ?? null,
    sort: it.sort,
    isVeg: it.is_veg ?? null,
    hasJain: it.has_jain ?? null,
    hasEgg: it.has_egg ?? null,
    hasNuts: it.has_nuts ?? null,
    hasMilk: it.has_milk ?? null,
    updatedAt: it.updated_at ?? undefined,
    versionHash: computeItemVersion(it),
    variants: ((it.variants as unknown as Array<{
      id: string;
      name: string;
      price: number;
      sort: number;
      active: boolean;
    }>) ?? [])
      .filter((v) => v.active)
      .sort((a, b) => a.sort - b.sort)
      .map((v) => ({
        id: v.id,
        name: v.name,
        pricePaise: v.price,
        sort: v.sort,
        active: v.active,
      })),
    addons: ((it.addons as unknown as Array<{
      id: string;
      name: string;
      price: number;
      sort: number;
      active: boolean;
    }>) ?? [])
      .filter((a) => a.active)
      .sort((a, b) => a.sort - b.sort)
      .map((a) => ({
        id: a.id,
        name: a.name,
        pricePaise: a.price,
        sort: a.sort,
        active: a.active,
      })),
  }));

  return {
    categories: (cats ?? []).map((c) => ({ id: c.id, name: c.name, sort: c.sort })),
    items,
  };
}

export async function saveDishWithConflictCheck(
  cafeSlug: string,
  input: {
    id?: string;
    expectedUpdatedAt?: string;
    expectedVersionHash?: string;
    categoryId: string;
    name: string;
    description: string;
    photo: string;
    isBest: boolean;
    isSpecial: boolean;
    isVeg: boolean | null;
    hasJain: boolean | null;
    hasEgg: boolean | null;
    hasNuts: boolean | null;
    hasMilk: boolean | null;
    variantName?: string;
    pricePaise?: number;
  }
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();

  if (
    input.id &&
    input.expectedUpdatedAt === undefined &&
    input.expectedVersionHash !== undefined
  ) {
    const { data: current } = await admin
      .from('items')
      .select(
        'category_id, name, description, photo, is_best, is_special, is_veg, has_jain, has_egg, has_nuts, has_milk'
      )
      .eq('id', input.id)
      .eq('cafe_id', staff.cafeId)
      .maybeSingle();

    if (!current) throw new AppError('ITEM_GONE', undefined, 404);
    if (computeItemVersion(current) !== input.expectedVersionHash) {
      throw new AppError('CONFLICT', undefined, 409);
    }
  }

  const { data: itemId, error } = await admin.rpc('save_menu_item', {
    p_user: staff.userId,
    p_cafe: staff.cafeId,
    p_item: input.id ?? null,
    p_category: input.categoryId,
    p_name: input.name,
    p_description: input.description,
    p_photo: input.photo,
    p_is_best: input.isBest,
    p_is_special: input.isSpecial,
    p_is_veg: input.isVeg,
    p_has_jain: input.hasJain,
    p_has_egg: input.hasEgg,
    p_has_nuts: input.hasNuts,
    p_has_milk: input.hasMilk,
    p_variant_name: input.variantName ?? 'Regular',
    p_price: input.pricePaise ?? null,
    p_expected_updated_at: input.expectedUpdatedAt ?? null,
  });

  if (error || !itemId) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
  return String(itemId);
}

export async function getItemUpdatedAt(
  cafeSlug: string,
  itemId: string
): Promise<string | undefined> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from('items')
    .select('updated_at')
    .eq('id', itemId)
    .eq('cafe_id', staff.cafeId)
    .maybeSingle();
  return data?.updated_at ?? undefined;
}

export async function saveCategory(
  cafeSlug: string,
  input: { id?: string; name: string; sort?: number }
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const name = z.string().trim().min(1).max(50).parse(input.name);
  const admin = getSupabaseAdmin();

  if (input.id) {
    const { data, error } = await admin
      .from('categories')
      .update({ name, sort: input.sort ?? 0 })
      .eq('id', input.id)
      .eq('cafe_id', staff.cafeId)
      .is('deleted_at', null)
      .select('id')
      .maybeSingle();
    if (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new AppError('CONFLICT', 'CATEGORY_EXISTS', 409);
      }
      throw mapDbError(error);
    }
    if (!data) throw new AppError('NOT_FOUND', undefined, 404);
    await admin.from('audit_log').insert({
      cafe_id: staff.cafeId,
      user_id: staff.userId,
      action: 'category_update',
      details: { category_id: input.id, name },
    });
    revalidateTag(`menu:${cafeSlug}`, 'max');
    return input.id;
  }

  const { data, error } = await admin
    .from('categories')
    .insert({ cafe_id: staff.cafeId, name, sort: input.sort ?? 0 })
    .select('id')
    .single();
  if (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new AppError('CONFLICT', 'CATEGORY_EXISTS', 409);
    }
    throw mapDbError(error);
  }
  if (!data) throw new AppError('UNKNOWN', undefined, 500);
  await admin.from('audit_log').insert({
    cafe_id: staff.cafeId,
    user_id: staff.userId,
    action: 'category_create',
    details: { category_id: data.id, name },
  });
  revalidateTag(`menu:${cafeSlug}`, 'max');
  return data.id;
}

export async function deleteCategory(
  cafeSlug: string,
  categoryId: string
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();
  const { error } = await admin.rpc('delete_category', {
    p_user: staff.userId,
    p_cafe: staff.cafeId,
    p_category: categoryId,
  });
  if (error) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

export async function saveVariant(
  cafeSlug: string,
  input: { id?: string; itemId: string; name: string; pricePaise: number; sort?: number }
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const name = z.string().trim().min(1).max(40).parse(input.name);
  const price = z.number().int().min(100).max(1_000_000).parse(input.pricePaise);
  const admin = getSupabaseAdmin();

  const { data: item } = await admin
    .from('items')
    .select('cafe_id')
    .eq('id', input.itemId)
    .maybeSingle();
  if (!item || item.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  if (input.id) {
    const { error } = await admin
      .from('variants')
      .update({ name, sort: input.sort ?? 0 })
      .eq('id', input.id)
      .eq('item_id', input.itemId);
    if (error) throw mapDbError(error);
    const { error: priceErr } = await admin.rpc('set_price', {
      p_user: staff.userId,
      p_variant: input.id,
      p_price: price,
    });
    if (priceErr) throw mapDbError(priceErr);
    revalidateTag(`menu:${cafeSlug}`, 'max');
    return input.id;
  }

  const { data, error } = await admin
    .from('variants')
    .insert({ item_id: input.itemId, name, price, sort: input.sort ?? 0 })
    .select('id')
    .single();
  if (error || !data) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
  return data.id;
}

export async function deleteVariant(
  cafeSlug: string,
  itemId: string,
  variantId: string
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'manager');
  if (
    !z.string().uuid().safeParse(itemId).success ||
    !z.string().uuid().safeParse(variantId).success
  ) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { error } = await admin.rpc('delete_variant', {
    p_user: staff.userId,
    p_cafe: staff.cafeId,
    p_item: itemId,
    p_variant: variantId,
  });
  if (error) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

export async function saveAddon(
  cafeSlug: string,
  input: { id?: string; itemId: string; name: string; pricePaise: number; sort?: number }
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const name = z.string().trim().min(1).max(40).parse(input.name);
  const price = z.number().int().min(0).max(1_000_000).parse(input.pricePaise);
  const admin = getSupabaseAdmin();

  const { data: item } = await admin
    .from('items')
    .select('cafe_id')
    .eq('id', input.itemId)
    .maybeSingle();
  if (!item || item.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  if (input.id) {
    const { error } = await admin
      .from('addons')
      .update({ name, price, sort: input.sort ?? 0 })
      .eq('id', input.id)
      .eq('item_id', input.itemId);
    if (error) throw mapDbError(error);
    revalidateTag(`menu:${cafeSlug}`, 'max');
    return input.id;
  }

  const { data, error } = await admin
    .from('addons')
    .insert({ item_id: input.itemId, name, price, sort: input.sort ?? 0 })
    .select('id')
    .single();
  if (error || !data) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
  return data.id;
}

export async function deleteAddon(
  cafeSlug: string,
  itemId: string,
  addonId: string
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();

  const { data: item } = await admin
    .from('items')
    .select('cafe_id')
    .eq('id', itemId)
    .maybeSingle();
  if (!item || item.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const { error } = await admin
    .from('addons')
    .update({ active: false })
    .eq('id', addonId)
    .eq('item_id', itemId);
  if (error) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
}
