-- Alandi cafes: one database, many cafes. All money is in paise. All access is server side.
create type public.staff_role as enum ('kitchen','manager','owner');
create type public.order_mode as enum ('dine_in','pickup','delivery');
create type public.order_status as enum ('new','cooking','ready','done','cancelled');
create type public.pay_method as enum ('counter','upi');

create table public.cafes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null, tagline text not null default '', theme text not null default 'bombay',
  address text not null default '', phone text not null default '', fssai text not null default '',
  opens time not null, closes time not null,             -- closes before opens means past midnight
  table_count integer not null default 8 check (table_count between 0 and 200),
  taking_orders boolean not null default false,          -- off until the owner turns it on
  delivery_on boolean not null default false,
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  min_delivery integer not null default 0 check (min_delivery >= 0),
  upi_id text not null default '',
  token_date date, token_no integer not null default 0,
  created_at timestamptz not null default now());

create table public.staff (
  user_id uuid not null,                                  -- auth.users id, checked by the server
  cafe_id uuid not null references public.cafes(id),
  name text not null, role public.staff_role not null, active boolean not null default true,
  created_at timestamptz not null default now(), primary key (user_id, cafe_id));

create table public.categories (
  id uuid primary key default gen_random_uuid(), cafe_id uuid not null references public.cafes(id),
  name text not null, sort integer not null default 0, unique (cafe_id, name), unique (id, cafe_id));

create table public.items (
  id uuid primary key default gen_random_uuid(), cafe_id uuid not null references public.cafes(id),
  category_id uuid not null, name text not null check (length(trim(name)) between 1 and 60),
  description text not null default '' check (length(description) <= 160),
  photo text not null default '', is_best boolean not null default false, is_special boolean not null default false,
  sold_out boolean not null default false, deleted_at timestamptz, sort integer not null default 0,
  unique (id, cafe_id), foreign key (category_id, cafe_id) references public.categories(id, cafe_id));

create table public.variants (
  id uuid primary key default gen_random_uuid(), item_id uuid not null references public.items(id),
  name text not null, price integer not null check (price > 0), sort integer not null default 0,
  active boolean not null default true, unique (item_id, name));
create table public.addons (
  id uuid primary key default gen_random_uuid(), item_id uuid not null references public.items(id),
  name text not null, price integer not null check (price >= 0), sort integer not null default 0,
  active boolean not null default true, unique (item_id, name));

create table public.orders (
  id uuid primary key default gen_random_uuid(), cafe_id uuid not null references public.cafes(id),
  token integer not null, order_date date not null,
  track_key uuid not null default gen_random_uuid() unique,   -- the only thing a guest needs to see the order
  code text not null, idem_key uuid not null,
  mode public.order_mode not null, table_no integer, guest_name text not null default '',
  guest_phone text not null default '', address text not null default '', note text not null default '' check (length(note) <= 160),
  subtotal integer not null, delivery_fee integer not null default 0, total integer not null,
  pay public.pay_method not null, paid_at timestamptz, paid_by uuid,
  status public.order_status not null default 'new', cancel_reason text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (cafe_id, idem_key), unique (cafe_id, order_date, token),
  check (total = subtotal + delivery_fee));
create index orders_board_idx on public.orders (cafe_id, status, created_at);
create index orders_day_idx on public.orders (cafe_id, order_date);

create table public.order_items (
  id bigint generated always as identity primary key, order_id uuid not null references public.orders(id),
  item_id uuid not null, name text not null, options text not null default '',   -- copied, so old bills never change
  unit_price integer not null, qty integer not null check (qty between 1 and 20));
create index order_items_order_idx on public.order_items (order_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(), cafe_id uuid not null references public.cafes(id),
  guest_name text not null, guest_phone text not null, at timestamptz not null, guests integer not null check (guests between 1 and 20),
  status text not null default 'asked' check (status in ('asked','confirmed','declined')), created_at timestamptz not null default now());
create table public.audit_log (
  id bigint generated always as identity primary key, cafe_id uuid not null references public.cafes(id),
  user_id uuid, action text not null, details jsonb not null default '{}', created_at timestamptz not null default now());
create index audit_idx on public.audit_log (cafe_id, created_at desc);
create table public.rate_hits (id bigint generated always as identity primary key, key text not null, at timestamptz not null default now());
create index rate_idx on public.rate_hits (key, at);

-- ---------- rules ----------
create function public.cafe_open(p_cafe uuid, p_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$
  select c.taking_orders and case when c.opens < c.closes then t.v >= c.opens and t.v < c.closes
                                  else t.v >= c.opens or t.v < c.closes end
  from public.cafes c, (select (p_at at time zone 'Asia/Kolkata')::time as v) t where c.id = p_cafe $$;

-- True when allowed. Counts the hit. Locks per key, so parallel requests cannot slip through.
create function public.rate_ok(p_key text, p_max integer, p_seconds integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));
  delete from public.rate_hits where key = p_key and at < now() - make_interval(secs => p_seconds);
  if (select count(*) from public.rate_hits where key = p_key) >= p_max then return false; end if;
  insert into public.rate_hits (key) values (p_key); return true;
end $$;

-- p_lines: [{"item":uuid,"variant":uuid,"addons":[uuid],"qty":1}]. Prices are never accepted from the browser.
create function public.place_order(p_cafe uuid, p_idem uuid, p_lines jsonb, p_mode public.order_mode, p_pay public.pay_method,
  p_table integer default null, p_name text default '', p_phone text default '', p_address text default '', p_note text default '',
  p_at timestamptz default now())
returns table (order_id uuid, token integer, track_key uuid, code text, total integer)
language plpgsql set search_path = '' as $$
declare c public.cafes; o public.orders; l jsonb; v record; a record; v_ids uuid[]; v_n integer; v_sub integer := 0; v_unit integer; v_qty integer;
  v_opt text; v_fee integer := 0; v_day date := (p_at at time zone 'Asia/Kolkata')::date; v_rows jsonb := '[]';
begin
  select * into c from public.cafes where id = p_cafe for update;
  if not found then raise exception 'NO_CAFE'; end if;
  select * into o from public.orders x where x.cafe_id = p_cafe and x.idem_key = p_idem;
  if found then return query select o.id, o.token, o.track_key, o.code, o.total; return; end if;
  if not public.cafe_open(p_cafe, p_at) then raise exception 'CLOSED'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 30 then raise exception 'BAD_CART'; end if;
  if p_mode = 'dine_in' and (p_table is null or p_table not between 1 and c.table_count) then raise exception 'BAD_TABLE'; end if;
  if p_mode <> 'dine_in' and (length(trim(p_name)) not between 1 and 60 or p_phone !~ '^[6-9][0-9]{9}$') then raise exception 'BAD_GUEST'; end if;
  if p_mode = 'delivery' and not c.delivery_on then raise exception 'NO_DELIVERY'; end if;
  if p_mode = 'delivery' and length(trim(p_address)) not between 8 and 240 then raise exception 'BAD_ADDRESS'; end if;

  for l in select * from jsonb_array_elements(p_lines) loop
    if coalesce(l->>'qty','') !~ '^[0-9]{1,2}$' then raise exception 'BAD_CART'; end if;
    v_qty := (l->>'qty')::integer; if v_qty not between 1 and 20 then raise exception 'BAD_CART'; end if;
    select i.id, i.name, i.sold_out, va.name as vname, va.price,
           (select count(*) from public.variants z where z.item_id = i.id and z.active) as vcount into v
    from public.items i join public.variants va on va.item_id = i.id
    where i.id = (l->>'item')::uuid and va.id = (l->>'variant')::uuid and i.cafe_id = p_cafe and i.deleted_at is null and va.active;
    if not found then raise exception 'ITEM_GONE'; end if;
    if v.sold_out then raise exception 'SOLD_OUT' using detail = v.name; end if;
    select coalesce(array_agg(distinct x::uuid), '{}') into v_ids from jsonb_array_elements_text(coalesce(l->'addons','[]')) x;
    select count(*)::integer as n, coalesce(sum(d.price),0)::integer as s, string_agg(d.name, ', ' order by d.sort, d.name) as t into a
    from public.addons d where d.id = any(v_ids) and d.item_id = v.id and d.active;
    if a.n <> cardinality(v_ids) then raise exception 'ITEM_GONE'; end if;
    v_unit := v.price + a.s; v_sub := v_sub + v_unit * v_qty;
    v_opt := concat_ws(', ', case when v.vcount > 1 then v.vname end, a.t);
    v_rows := v_rows || jsonb_build_object('i', v.id, 'n', v.name, 'o', v_opt, 'u', v_unit, 'q', v_qty);
  end loop;
  if p_mode = 'delivery' then if v_sub < c.min_delivery then raise exception 'MIN_ORDER'; end if; v_fee := c.delivery_fee; end if;

  v_n := case when c.token_date = v_day then c.token_no + 1 else 1 end;
  update public.cafes set token_date = v_day, token_no = v_n where id = p_cafe;
  insert into public.orders (cafe_id, token, order_date, code, idem_key, mode, table_no, guest_name, guest_phone, address, note, subtotal, delivery_fee, total, pay, created_at, updated_at)
  values (p_cafe, v_n, v_day, lpad((floor(random()*9000)+1000)::integer::text, 4, '0'), p_idem, p_mode,
    case when p_mode='dine_in' then p_table end, trim(p_name), case when p_mode='dine_in' then '' else p_phone end,
    case when p_mode='delivery' then trim(p_address) else '' end, trim(p_note), v_sub, v_fee, v_sub+v_fee, p_pay, p_at, p_at) returning * into o;
  insert into public.order_items (order_id, item_id, name, options, unit_price, qty)
  select o.id, (r->>'i')::uuid, r->>'n', r->>'o', (r->>'u')::integer, (r->>'q')::integer from jsonb_array_elements(v_rows) r;
  return query select o.id, o.token, o.track_key, o.code, o.total;
end $$;

create function public.staff_role_of(p_user uuid, p_cafe uuid) returns public.staff_role
language sql stable set search_path = '' as $$ select role from public.staff where user_id = p_user and cafe_id = p_cafe and active $$;

-- new -> cooking -> ready -> done. Staff can cancel before done, with a reason. p_from stops double taps.
create function public.move_order(p_user uuid, p_order uuid, p_from public.order_status, p_to public.order_status, p_reason text default '')
returns public.order_status language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or public.staff_role_of(p_user, o.cafe_id) is null then raise exception 'NOT_ALLOWED'; end if;
  if o.status <> p_from then raise exception 'ALREADY_MOVED'; end if;
  if not ((p_from='new' and p_to='cooking') or (p_from='cooking' and p_to='ready') or (p_from='ready' and p_to='done')
       or (p_to='cancelled' and p_from in ('new','cooking','ready'))) then raise exception 'BAD_MOVE'; end if;
  if p_to='cancelled' and length(trim(p_reason)) < 3 then raise exception 'NEED_REASON'; end if;
  update public.orders set status = p_to, cancel_reason = case when p_to='cancelled' then trim(p_reason) else '' end, updated_at = now() where id = p_order;
  insert into public.audit_log (cafe_id, user_id, action, details) values (o.cafe_id, p_user, 'move_order', jsonb_build_object('token', o.token, 'from', p_from, 'to', p_to, 'reason', p_reason));
  return p_to;
end $$;

create function public.guest_cancel(p_key uuid) returns boolean language plpgsql set search_path = '' as $$
begin
  update public.orders set status='cancelled', cancel_reason='Cancelled by guest', updated_at=now() where track_key = p_key and status='new';
  return found;
end $$;

create function public.set_sold_out(p_user uuid, p_item uuid, p_sold boolean) returns void language plpgsql set search_path = '' as $$
declare i public.items;
begin
  select * into i from public.items where id = p_item and deleted_at is null for update;
  if not found or public.staff_role_of(p_user, i.cafe_id) is null then raise exception 'NOT_ALLOWED'; end if;
  update public.items set sold_out = p_sold where id = p_item;
  insert into public.audit_log (cafe_id, user_id, action, details) values (i.cafe_id, p_user, 'sold_out', jsonb_build_object('item', i.name, 'sold_out', p_sold));
end $$;

create function public.set_price(p_user uuid, p_variant uuid, p_price integer) returns void language plpgsql set search_path = '' as $$
declare r record;
begin
  select v.price, v.name as vname, i.name, i.cafe_id into r from public.variants v join public.items i on i.id = v.item_id where v.id = p_variant and i.deleted_at is null for update of v;
  if not found or coalesce(public.staff_role_of(p_user, r.cafe_id), 'kitchen') not in ('manager','owner') then raise exception 'NOT_ALLOWED'; end if;
  if p_price is null or p_price not between 100 and 1000000 then raise exception 'BAD_PRICE'; end if;
  update public.variants set price = p_price where id = p_variant;
  insert into public.audit_log (cafe_id, user_id, action, details) values (r.cafe_id, p_user, 'price', jsonb_build_object('item', r.name, 'variant', r.vname, 'old', r.price, 'new', p_price));
end $$;

create function public.sales_by_day(p_user uuid, p_cafe uuid, p_from date, p_to date)
returns table (day date, orders integer, total bigint) language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then raise exception 'NOT_ALLOWED'; end if;
  return query select d::date, count(o.id)::integer, coalesce(sum(o.total),0)::bigint
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
    left join public.orders o on o.cafe_id = p_cafe and o.order_date = d::date and o.status <> 'cancelled' group by d order by d;
end $$;

-- Run daily. Removes guest details after 90 days, keeps the bill totals.
create function public.forget_guests(p_days integer default 90) returns integer language plpgsql set search_path = '' as $$
declare n integer;
begin
  update public.orders set guest_name='', guest_phone='', address='', note='' where created_at < now() - make_interval(days => p_days) and (guest_phone <> '' or guest_name <> '' or address <> '' or note <> '');
  get diagnostics n = row_count;
  delete from public.bookings where at < now() - make_interval(days => p_days);
  delete from public.rate_hits where at < now() - interval '1 day';
  return n;
end $$;

-- ---------- access: browsers get nothing, the server gets everything ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security', t); end loop; end $$;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
