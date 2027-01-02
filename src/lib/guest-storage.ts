import type { CartLine } from '@/lib/cart';
import type { CafeSlug } from '@/themes/types';

export interface SavedGuestOrderRecord {
  trackKey: string;
  token: number;
  totalPaise: number;
  mode: 'dine_in' | 'pickup' | 'delivery';
  tableNo: number | null;
  createdAt: string;
}

export interface SavedGuestTableContext {
  tableNo: number;
  sig: string;
}

export const CART_UPDATED_EVENT = 'alandi:cart-updated';

export function cartKeyForSlug(slug: CafeSlug): string {
  return `alandi_cart_${slug}`;
}

export function ordersKeyForSlug(slug: CafeSlug): string {
  return `alandi_orders_${slug}`;
}

export function tableKeyForSlug(slug: CafeSlug): string {
  return `alandi_table_${slug}`;
}

export function loadGuestCart(slug: CafeSlug): CartLine[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(cartKeyForSlug(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CartLine[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(slug: CafeSlug, lines: CartLine[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(cartKeyForSlug(slug), JSON.stringify(lines));
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { slug } }));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function loadGuestOrders(slug: CafeSlug): SavedGuestOrderRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ordersKeyForSlug(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedGuestOrderRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestOrderRecord(
  slug: CafeSlug,
  record: SavedGuestOrderRecord
): SavedGuestOrderRecord[] {
  const existing = loadGuestOrders(slug).filter(
    (o) => o.trackKey !== record.trackKey
  );
  const next = [record, ...existing].slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ordersKeyForSlug(slug), JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }
  return next;
}

export function loadGuestTableContext(
  slug: CafeSlug
): SavedGuestTableContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(tableKeyForSlug(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGuestTableContext;
    if (
      parsed &&
      Number.isInteger(parsed.tableNo) &&
      typeof parsed.sig === 'string' &&
      parsed.sig.length > 0
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveGuestTableContext(
  slug: CafeSlug,
  ctx: SavedGuestTableContext
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(tableKeyForSlug(slug), JSON.stringify(ctx));
  } catch {
    // Ignore storage error
  }
}

export function safeRandomUuid(): string {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `id-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}
