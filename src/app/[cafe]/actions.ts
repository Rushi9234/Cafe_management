'use server';

import { randomUUID } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { AppError } from '@/lib/errors';
import { createBooking } from '@/server/bookings';
import { cancelOrderByTrackKey, placeOrder } from '@/server/orders';

const BROWSER_COOKIE = 'alandi_bid';

async function getRequestContext(): Promise<{ browserId: string; ip: string }> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  let browserId = cookieStore.get(BROWSER_COOKIE)?.value;
  if (!browserId) {
    browserId = randomUUID();
    cookieStore.set(BROWSER_COOKIE, browserId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  const forwarded = headerStore.get('x-forwarded-for');
  const ip =
    forwarded?.split(',')[0]?.trim() ||
    headerStore.get('x-real-ip') ||
    'unknown';

  return { browserId, ip };
}

export async function placeOrderAction(payload: unknown): Promise<
  | {
      ok: true;
      trackKey: string;
      token: number;
      code: string;
      totalPaise: number;
    }
  | { ok: false; code: string; detail?: string }
> {
  try {
    const ctx = await getRequestContext();
    const res = await placeOrder(payload, ctx);
    return {
      ok: true,
      trackKey: res.trackKey,
      token: res.token,
      code: res.code,
      totalPaise: res.totalPaise,
    };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, code: err.code, detail: err.detail };
    }
    return { ok: false, code: 'UNKNOWN' };
  }
}

export async function cancelGuestOrderAction(
  trackKey: string
): Promise<{ ok: boolean }> {
  try {
    const cancelled = await cancelOrderByTrackKey(trackKey);
    return { ok: cancelled };
  } catch {
    return { ok: false };
  }
}

export async function createBookingAction(
  payload: unknown
): Promise<{ ok: true; id: string } | { ok: false; code: string; detail?: string }> {
  try {
    const ctx = await getRequestContext();
    const res = await createBooking(payload, ctx);
    return { ok: true, id: res.id };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, code: err.code, detail: err.detail };
    }
    return { ok: false, code: 'UNKNOWN' };
  }
}
