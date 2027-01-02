-- Migration 0006: White-label cafe branding columns for sellable multi-cafe onboarding.
-- Additive only: does not alter or remove any existing column, constraint, or RPC.

alter table public.cafes
  add column if not exists logo_url text not null default '',
  add column if not exists hero_image_url text not null default '',
  add column if not exists primary_color text not null default '',
  add column if not exists accent_color text not null default '',
  add column if not exists splash_variant text not null default 'drop'
    check (splash_variant in ('drop', 'pour')),
  add column if not exists strip_labels text[] not null default '{}',
  add column if not exists marquee_items text[] not null default '{}';

comment on column public.cafes.logo_url is 'Optional public logo URL for white-label branding';
comment on column public.cafes.hero_image_url is 'Optional hero disc or banner photo URL';
comment on column public.cafes.primary_color is 'Optional hex override for primary brand color';
comment on column public.cafes.accent_color is 'Optional hex override for accent brand color';
comment on column public.cafes.splash_variant is 'Splash screen animation preset: drop or pour';
comment on column public.cafes.strip_labels is 'Short hero badge labels (e.g., SANDWICH, BURGER, PIZZA)';
comment on column public.cafes.marquee_items is 'Scrolling marquee highlight labels';
