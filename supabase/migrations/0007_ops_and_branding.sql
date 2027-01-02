-- Migration 0007: Storefront branding details, map coordinates, and special/festival banner.
-- Additive only: does not alter or remove any existing column, constraint, or RPC.

alter table public.cafes
  add column if not exists instagram_url text not null default '',
  add column if not exists map_lat double precision,
  add column if not exists map_lng double precision,
  add column if not exists special_banner_enabled boolean not null default false,
  add column if not exists special_banner_text text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cafes_map_lat_range_check'
  ) then
    alter table public.cafes
      add constraint cafes_map_lat_range_check
      check (map_lat is null or (map_lat >= -90 and map_lat <= 90));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'cafes_map_lng_range_check'
  ) then
    alter table public.cafes
      add constraint cafes_map_lng_range_check
      check (map_lng is null or (map_lng >= -180 and map_lng <= 180));
  end if;
end $$;

comment on column public.cafes.instagram_url is 'Optional HTTPS Instagram profile link for the storefront footer';
comment on column public.cafes.map_lat is 'Optional latitude (-90..90) for embedded OpenStreetMap and Google Maps directions';
comment on column public.cafes.map_lng is 'Optional longitude (-180..180) for embedded OpenStreetMap and Google Maps directions';
comment on column public.cafes.special_banner_enabled is 'Toggle to display the festival or todays special banner on the storefront';
comment on column public.cafes.special_banner_text is 'Short announcement text shown in the storefront special banner';
