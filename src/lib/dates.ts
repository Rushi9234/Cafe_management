import type { Lang } from './i18n';

export const IST_TIME_ZONE = 'Asia/Kolkata';

const LOCALE_BY_LANG: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN-u-nu-latn',
  mr: 'mr-IN-u-nu-latn',
};

function toDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Invalid date');
  }
  return date;
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata. Never uses toISOString() (which is UTC).
 */
export function todayIstDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function currentIstTime(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const second = parts.find((p) => p.type === 'second')?.value ?? '00';
  return `${hour === '24' ? '00' : hour}:${minute}:${second}`;
}

export function formatIstDate(value: Date | string, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(LOCALE_BY_LANG[lang], {
    timeZone: IST_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(toDate(value));
}

export function formatIstTime(value: Date | string, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(LOCALE_BY_LANG[lang], {
    timeZone: IST_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(toDate(value));
}

function toSeconds(hhmmss: string): number {
  const [h = '0', m = '0', s = '0'] = hhmmss.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/**
 * Matches public.cafe_open(p_cafe, p_at) in 0001_init.sql:
 * - taking_orders must be true
 * - opens <= time < closes (or time >= opens || time < closes when closes <= opens)
 */
export function isCafeOpenAt(
  opens: string,
  closes: string,
  takingOrders: boolean,
  now: Date = new Date()
): boolean {
  if (!takingOrders) return false;
  const current = toSeconds(currentIstTime(now));
  const openSec = toSeconds(opens);
  const closeSec = toSeconds(closes);
  if (openSec < closeSec) {
    return current >= openSec && current < closeSec;
  }
  return current >= openSec || current < closeSec;
}
