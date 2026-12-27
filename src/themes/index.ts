import { bombayTheme } from './bombay';
import { mauliTheme } from './mauli';
import type { CafeSlug, CafeTheme } from './types';

export const CAFE_THEMES: Record<CafeSlug, CafeTheme> = {
  bombay: bombayTheme,
  mauli: mauliTheme,
};

export const CAFE_SLUGS: CafeSlug[] = ['bombay', 'mauli'];

export function isCafeSlug(value: string): value is CafeSlug {
  return value === 'bombay' || value === 'mauli';
}

export function getTheme(slug: string): CafeTheme | null {
  if (!isCafeSlug(slug)) return null;
  return CAFE_THEMES[slug];
}
