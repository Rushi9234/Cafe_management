-- Alandi cafes: operational additions (without modifying 0001_init.sql).
-- 1. Food label columns on items (NULL = unknown -> "Ask the cafe")
alter table public.items
  add column is_veg boolean,
  add column has_jain boolean,
  add column has_egg boolean,
  add column has_nuts boolean,
  add column has_milk boolean;

-- 2. Weekly closing day on cafes (0 = Sunday .. 6 = Saturday in Asia/Kolkata; NULL = no weekly off)
alter table public.cafes
  add column closed_weekday integer check (closed_weekday between 0 and 6);

-- Update cafe_open to respect closed_weekday, including overnight shifts (closes <= opens).
create or replace function public.cafe_open(p_cafe uuid, p_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$
  select c.taking_orders and (
    case
      when c.opens < c.closes then
        t.v >= c.opens
        and t.v < c.closes
        and (c.closed_weekday is null or extract(dow from t.d)::integer <> c.closed_weekday)
      else
        (
          t.v >= c.opens
          and (c.closed_weekday is null or extract(dow from t.d)::integer <> c.closed_weekday)
        )
        or (
          t.v < c.closes
          and (c.closed_weekday is null or extract(dow from (t.d - 1))::integer <> c.closed_weekday)
        )
    end
  )
  from public.cafes c,
       (select (p_at at time zone 'Asia/Kolkata')::date as d,
               (p_at at time zone 'Asia/Kolkata')::time as v) t
  where c.id = p_cafe
$$;

-- 3. mark_paid: manager or owner only, once only, with audit_log entry (no guest details)
create function public.mark_paid(p_user uuid, p_order uuid) returns timestamptz
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  v_paid_at timestamptz := now();
begin
  select * into o from public.orders where id = p_order for update;
  if not found or coalesce(public.staff_role_of(p_user, o.cafe_id), 'kitchen') not in ('manager', 'owner') then
    raise exception 'NOT_ALLOWED';
  end if;
  if o.status = 'cancelled' then
    raise exception 'BAD_MOVE';
  end if;
  if o.paid_at is not null then
    raise exception 'ALREADY_PAID';
  end if;

  update public.orders
     set paid_at = v_paid_at,
         paid_by = p_user,
         updated_at = v_paid_at
   where id = p_order;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    o.cafe_id,
    p_user,
    'mark_paid',
    jsonb_build_object('token', o.token, 'order_id', o.id, 'total', o.total, 'pay', o.pay)
  );

  return v_paid_at;
end $$;

-- 4. Booking confirm / decline: manager or owner only, with audit_log entry (no guest details)
create function public.set_booking_status(p_user uuid, p_booking uuid, p_status text) returns text
language plpgsql set search_path = '' as $$
declare
  b public.bookings;
begin
  if p_status not in ('confirmed', 'declined') then
    raise exception 'BAD_STATUS';
  end if;

  select * into b from public.bookings where id = p_booking for update;
  if not found or coalesce(public.staff_role_of(p_user, b.cafe_id), 'kitchen') not in ('manager', 'owner') then
    raise exception 'NOT_ALLOWED';
  end if;
  if b.status <> 'asked' then
    raise exception 'ALREADY_DECIDED';
  end if;

  update public.bookings set status = p_status where id = p_booking;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    b.cafe_id,
    p_user,
    'booking_status',
    jsonb_build_object('booking_id', b.id, 'from', b.status, 'to', p_status, 'guests', b.guests, 'at', b.at)
  );

  return p_status;
end $$;

-- 5. Best sellers for owner only, excluding cancelled orders
create function public.best_sellers(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date,
  p_limit integer default 10
) returns table (item_id uuid, name text, qty bigint, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    oi.item_id,
    (array_agg(oi.name order by o.created_at desc))[1] as name,
    sum(oi.qty)::bigint as qty,
    sum(oi.unit_price::bigint * oi.qty)::bigint as total
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled'
  group by oi.item_id
  order by qty desc, total desc, name asc
  limit greatest(1, least(coalesce(p_limit, 10), 100));
end $$;

-- Access rules matching 0001_init.sql: browsers get nothing, service_role gets everything
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
