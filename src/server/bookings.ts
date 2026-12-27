import 'server-only';
import { AppError } from '@/lib/errors';
import { bookingSchema } from '@/lib/schemas';
import { getSupabaseAdmin } from './db';
import { assertRateOk, hashNetworkKey } from './rate';

export async function createBooking(
  input: unknown,
  ctx: { browserId: string; ip: string }
): Promise<{ id: string }> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      'BAD_INPUT',
      parsed.error.issues[0]?.message ?? 'Invalid booking',
      400
    );
  }
  const data = parsed.data;

  await assertRateOk(hashNetworkKey('booking_browser', ctx.browserId), 5, 600);
  await assertRateOk(hashNetworkKey('booking_net', ctx.ip), 60, 600);

  const admin = getSupabaseAdmin();
  const { data: cafe, error: cafeErr } = await admin
    .from('cafes')
    .select('id')
    .eq('slug', data.cafeSlug)
    .maybeSingle();

  if (cafeErr || !cafe) {
    throw new AppError('NO_CAFE', undefined, 404);
  }

  const { data: created, error } = await admin
    .from('bookings')
    .insert({
      cafe_id: cafe.id,
      guest_name: data.name,
      guest_phone: data.phone,
      at: data.at,
      guests: data.guests,
      status: 'asked',
    })
    .select('id')
    .single();

  if (error || !created) {
    throw new AppError('UNKNOWN', undefined, 500);
  }

  return { id: created.id };
}
