import 'server-only';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { AppError, mapDbError } from '@/lib/errors';
import { requireStaff } from './auth';
import { getSupabaseAdmin } from './db';

export interface BoardOrder {
  id: string;
  token: number;
  mode: 'dine_in' | 'pickup' | 'delivery';
  tableNo: number | null;
  status: 'new' | 'cooking' | 'ready';
  pay: 'counter' | 'upi';
  paidAt: string | null;
  totalPaise: number;
  note: string;
  createdAt: string;
  updatedAt: string;
  items: Array<{ name: string; options: string; qty: number }>;
}

export async function getKitchenBoard(cafeSlug: string): Promise<BoardOrder[]> {
  const staff = await requireStaff(cafeSlug, 'kitchen');
  const admin = getSupabaseAdmin();

  const { data, error } = await admin
    .from('orders')
    .select(
      'id, token, mode, table_no, status, pay, paid_at, total, note, created_at, updated_at, order_items(name, options, qty)'
    )
    .eq('cafe_id', staff.cafeId)
    .in('status', ['new', 'cooking', 'ready'])
    .order('created_at', { ascending: true });

  if (error) throw new AppError('UNKNOWN', undefined, 500);

  return (data ?? []).map((o) => ({
    id: o.id,
    token: o.token,
    mode: o.mode,
    tableNo: o.table_no,
    status: o.status,
    pay: o.pay,
    paidAt: o.paid_at,
    totalPaise: o.total,
    note: o.note ?? '',
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: (
      (o.order_items as unknown as Array<{
        name: string;
        options: string;
        qty: number;
      }>) ?? []
    ).map((i) => ({ name: i.name, options: i.options, qty: i.qty })),
  }));
}

const moveSchema = z.object({
  orderId: z.string().uuid(),
  from: z.enum(['new', 'cooking', 'ready']),
  to: z.enum(['cooking', 'ready', 'done', 'cancelled']),
  reason: z.string().trim().max(160).optional().default(''),
});

export async function moveKitchenOrder(
  cafeSlug: string,
  input: unknown
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'kitchen');
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }

  const admin = getSupabaseAdmin();
  const { data: order } = await admin
    .from('orders')
    .select('cafe_id')
    .eq('id', parsed.data.orderId)
    .maybeSingle();

  if (!order || order.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const { data, error } = await admin.rpc('move_order', {
    p_user: staff.userId,
    p_order: parsed.data.orderId,
    p_from: parsed.data.from,
    p_to: parsed.data.to,
    p_reason: parsed.data.reason,
  });

  if (error) throw mapDbError(error);
  return String(data);
}

export async function toggleItemSoldOut(
  cafeSlug: string,
  itemId: string,
  soldOut: boolean
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'kitchen');
  if (!z.string().uuid().safeParse(itemId).success) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { error } = await admin.rpc('set_sold_out', {
    p_user: staff.userId,
    p_item: itemId,
    p_sold: soldOut,
  });
  if (error) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

export async function markOrderPaid(
  cafeSlug: string,
  orderId: string
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  if (!z.string().uuid().safeParse(orderId).success) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { data: order } = await admin
    .from('orders')
    .select('cafe_id')
    .eq('id', orderId)
    .maybeSingle();

  if (!order || order.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const { data, error } = await admin.rpc('mark_paid', {
    p_user: staff.userId,
    p_order: orderId,
  });
  if (error) throw mapDbError(error);
  return String(data);
}

export async function setVariantPrice(
  cafeSlug: string,
  variantId: string,
  pricePaise: number
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'manager');
  if (
    !z.string().uuid().safeParse(variantId).success ||
    !Number.isInteger(pricePaise)
  ) {
    throw new AppError('BAD_PRICE', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { error } = await admin.rpc('set_price', {
    p_user: staff.userId,
    p_variant: variantId,
    p_price: pricePaise,
  });
  if (error) throw mapDbError(error);
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

const itemEditSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160).default(''),
  photo: z.string().trim().max(300).default(''),
  isBest: z.boolean().default(false),
  isSpecial: z.boolean().default(false),
  isVeg: z.boolean().nullable().default(null),
  hasJain: z.boolean().nullable().default(null),
  hasEgg: z.boolean().nullable().default(null),
  hasNuts: z.boolean().nullable().default(null),
  hasMilk: z.boolean().nullable().default(null),
  variantName: z.string().trim().min(1).max(40).default('Regular'),
  pricePaise: z.number().int().min(100).max(1_000_000).optional(),
});

export async function saveMenuItem(
  cafeSlug: string,
  input: unknown
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const parsed = itemEditSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('BAD_INPUT', parsed.error.issues[0]?.message, 400);
  }
  const data = parsed.data;
  const admin = getSupabaseAdmin();

  if (data.id) {
    const { error } = await admin
      .from('items')
      .update({
        category_id: data.categoryId,
        name: data.name,
        description: data.description,
        photo: data.photo,
        is_best: data.isBest,
        is_special: data.isSpecial,
        is_veg: data.isVeg,
        has_jain: data.hasJain,
        has_egg: data.hasEgg,
        has_nuts: data.hasNuts,
        has_milk: data.hasMilk,
      })
      .eq('id', data.id)
      .eq('cafe_id', staff.cafeId);
    if (error) throw mapDbError(error);
    revalidateTag(`menu:${cafeSlug}`, 'max');
    return data.id;
  }

  const { data: created, error } = await admin
    .from('items')
    .insert({
      cafe_id: staff.cafeId,
      category_id: data.categoryId,
      name: data.name,
      description: data.description,
      photo: data.photo,
      is_best: data.isBest,
      is_special: data.isSpecial,
      is_veg: data.isVeg,
      has_jain: data.hasJain,
      has_egg: data.hasEgg,
      has_nuts: data.hasNuts,
      has_milk: data.hasMilk,
    })
    .select('id')
    .single();
  if (error || !created) throw mapDbError(error);

  if (data.pricePaise != null) {
    await admin.from('variants').insert({
      item_id: created.id,
      name: data.variantName,
      price: data.pricePaise,
    });
  }

  await admin.from('audit_log').insert({
    cafe_id: staff.cafeId,
    user_id: staff.userId,
    action: 'item_create',
    details: { item_id: created.id, name: data.name },
  });

  revalidateTag(`menu:${cafeSlug}`, 'max');
  return created.id;
}

export async function softDeleteMenuItem(
  cafeSlug: string,
  itemId: string,
  restore = false
): Promise<void> {
  const staff = await requireStaff(cafeSlug, 'manager');
  if (!z.string().uuid().safeParse(itemId).success) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('items')
    .update({ deleted_at: restore ? null : new Date().toISOString() })
    .eq('id', itemId)
    .eq('cafe_id', staff.cafeId);
  if (error) throw mapDbError(error);

  await admin.from('audit_log').insert({
    cafe_id: staff.cafeId,
    user_id: staff.userId,
    action: restore ? 'item_restore' : 'item_delete',
    details: { item_id: itemId },
  });
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

export interface StaffBookingRow {
  id: string;
  guestName: string;
  guestPhone: string;
  at: string;
  guests: number;
  status: 'asked' | 'confirmed' | 'declined';
}

export async function getCafeBookings(
  cafeSlug: string
): Promise<StaffBookingRow[]> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('bookings')
    .select('id, guest_name, guest_phone, at, guests, status')
    .eq('cafe_id', staff.cafeId)
    .order('at', { ascending: false })
    .limit(100);
  if (error) throw new AppError('UNKNOWN', undefined, 500);

  return (data ?? []).map((b) => ({
    id: b.id,
    guestName: b.guest_name,
    guestPhone: b.guest_phone,
    at: b.at,
    guests: b.guests,
    status: b.status,
  }));
}

export async function updateBookingStatus(
  cafeSlug: string,
  bookingId: string,
  status: 'confirmed' | 'declined'
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  if (!z.string().uuid().safeParse(bookingId).success) {
    throw new AppError('BAD_INPUT', undefined, 400);
  }
  const admin = getSupabaseAdmin();
  const { data: booking } = await admin
    .from('bookings')
    .select('cafe_id')
    .eq('id', bookingId)
    .maybeSingle();

  if (!booking || booking.cafe_id !== staff.cafeId) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const { data, error } = await admin.rpc('set_booking_status', {
    p_user: staff.userId,
    p_booking: bookingId,
    p_status: status,
  });
  if (error) throw mapDbError(error);
  return String(data);
}
