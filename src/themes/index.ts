import { bombayTheme } from './bombay';
import { mauliTheme } from './mauli';
import type { CafeSlug, CafeTheme } from './types';

export const CAFE_THEMES: Record<CafeSlug, CafeTheme> = {
  bombay: bombayTheme,
  mauli: mauliTheme,
};

export const CAFE_SLUGS: CafeSlug[] = ['bombay', 'mauli'];

export interface CafeBrandingRow {
  slug: string;
  name: string;
  tagline?: string | null;
  theme?: string | null;
  hero_image_url?: string | null;
  primary_color?: string | null;
  accent_color?: string | null;
  splash_variant?: 'drop' | 'pour' | string | null;
  strip_labels?: string[] | null;
  marquee_items?: string[] | null;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isCafeSlug(value: string): value is CafeSlug {
  return value === 'bombay' || value === 'mauli';
}

export function getTheme(slug: string): CafeTheme | null {
  if (!isCafeSlug(slug)) return null;
  return CAFE_THEMES[slug];
}

/**
 * Builds a complete CafeTheme from a Supabase `cafes` row while reusing the
 * exact BOMBAY (dark) or Mauli Dessert (light) theme presets and animations.
 */
export function resolveCafeTheme(row: CafeBrandingRow): CafeTheme {
  const base = row.theme === 'mauli' ? mauliTheme : bombayTheme;
  const primary =
    row.primary_color && HEX_COLOR_RE.test(row.primary_color)
      ? row.primary_color
      : base.colors.main;
  const accent =
    row.accent_color && HEX_COLOR_RE.test(row.accent_color)
      ? row.accent_color
      : base.colors.acc;
  const splashVariant: 'drop' | 'pour' =
    row.splash_variant === 'pour'
      ? 'pour'
      : row.splash_variant === 'drop'
        ? 'drop'
        : base.splashVariant;

  return {
    ...base,
    slug: isCafeSlug(row.slug) ? row.slug : base.slug,
    name: row.name || base.name,
    heroTitleTop: row.name || base.heroTitleTop,
    heroTitleAccent: isCafeSlug(row.slug) ? base.heroTitleAccent : undefined,
    discPhoto: row.hero_image_url ? row.hero_image_url : base.discPhoto,
    stripLabels:
      Array.isArray(row.strip_labels) && row.strip_labels.length > 0
        ? row.strip_labels
        : base.stripLabels,
    marqueeItems:
      Array.isArray(row.marquee_items) && row.marquee_items.length > 0
        ? row.marquee_items
        : base.marqueeItems,
    splashVariant,
    colors: {
      ...base.colors,
      main: primary,
      btn: primary,
      acc: accent,
    },
  };
}
