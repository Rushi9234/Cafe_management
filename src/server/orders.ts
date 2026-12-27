import 'server-only';
import { z } from 'zod';
import { AppError, mapDbError } from '@/lib/errors';
import { placeOrderSchema } from '@/lib/schemas';
import { getSupabaseAdmin } from './db';
import { assertRateOk, hashNetworkKey } from './rate';
import { verifyTableToken } from './table-sig';

export interface PlaceOrderResult {
  orderId: string;
  token: number;
  trackKey: string;
  code: string;
  totalPaise: number;
}

export async function placeOrder(
  input: unknown,
  ctx: { browserId: string; ip: string }
): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      'BAD_INPUT',
      parsed.error.issues[0]?.message ?? 'Invalid order',
      400
    );
  }
  const data = parsed.data;

  // Dual rate limit (Decision 3): 5/10m per browser + 60/10m per network
  await assertRateOk(hashNetworkKey('order_browser', ctx.browserId), 5, 600);
  await assertRateOk(hashNetworkKey('order_net', ctx.ip), 60, 600);

  const admin = getSupabaseAdmin();
  const { data: cafe, error: cafeErr } = await admin
    .from('cafes')
    .select('id, table_secret')
    .eq('slug', data.cafeSlug)
    .maybeSingle();

  if (cafeErr || !cafe) {
    throw new AppError('NO_CAFE', undefined, 404);
  }

  if (data.mode === 'dine_in') {
    if (
      data.table == null ||
      !cafe.table_secret ||
      !verifyTableToken(data.cafeSlug, data.table, cafe.table_secret, data.tableSig)
    ) {
      throw new AppError('BAD_TABLE', undefined, 400);
    }
  }

  const { data: rows, error } = await admin.rpc('place_order', {
    p_cafe: cafe.id,
    p_idem: data.idemKey,
    p_lines: data.lines,
    p_mode: data.mode,
    p_pay: data.pay,
    p_table: data.mode === 'dine_in' ? data.table : null,
    p_name: data.mode === 'dine_in' ? '' : data.name,
    p_phone: data.mode === 'dine_in' ? '' : data.phone,
    p_address: data.mode === 'delivery' ? data.address : '',
    p_note: data.note ?? '',
  });

  if (error) {
    throw mapDbError(error);
  }

  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) {
    throw new AppError('UNKNOWN', undefined, 500);
  }

  return {
    orderId: row.order_id,
    token: row.token,
    trackKey: row.track_key,
    code: row.code,
    totalPaise: row.total,
  };
}

export interface GuestOrderView {
  trackKey: string;
  cafeSlug: string;
  cafeName: string;
  upiId: string;
  token: number;
  code: string;
  mode: 'dine_in' | 'pickup' | 'delivery';
  tableNo: number | null;
  status: 'new' | 'cooking' | 'ready' | 'done' | 'cancelled';
  cancelReason: string;
  pay: 'counter' | 'upi';
  paidAt: string | null;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  updatedAt: string;
  items: Array<{
    itemId: string;
    name: string;
    options: string;
    unitPricePaise: number;
    qty: number;
  }>;
}

const uuidSchema = z.string().uuid();

export async function getOrderByTrackKey(
  trackKey: string
): Promise<GuestOrderView | null> {
  if (!uuidSchema.safeParse(trackKey).success) {
    return null;
  }

  const admin = getSupabaseAdmin();
  const { data: order, error } = await admin
    .from('orders')
    .select(
      'id, track_key, token, code, mode, table_no, status, cancel_reason, pay, paid_at, subtotal, delivery_fee, total, updated_at, cafes(slug, name, upi_id), order_items(item_id, name, options, unit_price, qty)'
    )
    .eq('track_key', trackKey)
    .maybeSingle();

  if (error || !order) {
    return null;
  }

  const cafe = order.cafes as unknown as {
    slug: string;
    name: string;
    upi_id: string;
  } | null;

  const items = (
    (order.order_items as unknown as Array<{
      item_id: string;
      name: string;
      options: string;
      unit_price: number;
      qty: number;
    }>) ?? []
  ).map((it) => ({
    itemId: it.item_id,
    name: it.name,
    options: it.options,
    unitPricePaise: it.unit_price,
    qty: it.qty,
  }));

  return {
    trackKey: order.track_key,
    cafeSlug: cafe?.slug ?? '',
    cafeName: cafe?.name ?? '',
    upiId: cafe?.upi_id ?? '',
    token: order.token,
    code: order.code,
    mode: order.mode,
    tableNo: order.table_no,
    status: order.status,
    cancelReason: order.cancel_reason ?? '',
    pay: order.pay,
    paidAt: order.paid_at,
    subtotalPaise: order.subtotal,
    deliveryFeePaise: order.delivery_fee,
    totalPaise: order.total,
    updatedAt: order.updated_at,
    items,
  };
}

export async function cancelOrderByTrackKey(trackKey: string): Promise<boolean> {
  if (!uuidSchema.safeParse(trackKey).success) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc('guest_cancel', { p_key: trackKey });
  if (error) throw mapDbError(error);
  return Boolean(data);
}
