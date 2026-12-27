import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

export function signTableToken(
  cafeSlug: string,
  tableNo: number,
  tableSecret: string
): string {
  return createHmac('sha256', tableSecret)
    .update(`${cafeSlug}:${tableNo}`)
    .digest('hex')
    .slice(0, 16);
}

export function verifyTableToken(
  cafeSlug: string,
  tableNo: number,
  tableSecret: string,
  sig: string | undefined | null
): boolean {
  if (!sig || !/^[a-f0-9]{16}$/.test(sig)) return false;
  const expected = signTableToken(cafeSlug, tableNo, tableSecret);
  return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(sig, 'utf8'));
}
