-- Alandi cafes: analytics functions, cooking timestamps, signed table secret, paid-cancel & last-owner hardening.

alter table public.cafes
  add column table_secret text not null default replace(gen_random_uuid()::text, '-', '');

alter table public.orders
  add column cooking_started_at timestamptz,
  add column ready_at timestamptz;

-- Update move_order:
-- 1. Record cooking_started_at and ready_at for real average cooking time.
-- 2. After an order is paid (paid_at is not null), only 'owner' may cancel it.
create or replace function public.move_order(
  p_user uuid,
  p_order uuid,
  p_from public.order_status,
  p_to public.order_status,
  p_reason text default ''
) returns public.order_status
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  v_role public.staff_role;
begin
  select * into o from public.orders where id = p_order for update;
  v_role := public.staff_role_of(p_user, o.cafe_id);
  if not found or v_role is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if o.status <> p_from then
    raise exception 'ALREADY_MOVED';
  end if;
  if not (
    (p_from = 'new' and p_to = 'cooking')
    or (p_from = 'cooking' and p_to = 'ready')
    or (p_from = 'ready' and p_to = 'done')
    or (p_to = 'cancelled' and p_from in ('new', 'cooking', 'ready'))
  ) then
    raise exception 'BAD_MOVE';
  end if;

  if p_to = 'cancelled' then
    if length(trim(p_reason)) < 3 then
      raise exception 'NEED_REASON';
    end if;
    if o.paid_at is not null and v_role <> 'owner'::public.staff_role then
      raise exception 'NOT_ALLOWED';
    end if;
  end if;

  update public.orders
     set status = p_to,
         cancel_reason = case when p_to = 'cancelled' then trim(p_reason) else '' end,
         cooking_started_at = case when p_to = 'cooking' and cooking_started_at is null then now() else cooking_started_at end,
         ready_at = case when p_to = 'ready' and ready_at is null then now() else ready_at end,
         updated_at = now()
   where id = p_order;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    o.cafe_id,
    p_user,
    'move_order',
    jsonb_build_object(
      'order_id', o.id,
      'token', o.token,
      'from', p_from,
      'to', p_to,
      'reason', trim(p_reason),
      'paid_cancelled', (p_to = 'cancelled' and o.paid_at is not null)
    )
  );

  return p_to;
end $$;

-- Protect the last active owner from being demoted or deactivated.
create function public.manage_staff_member(
  p_actor uuid,
  p_cafe uuid,
  p_target_user uuid,
  p_role public.staff_role,
  p_active boolean
) returns void
language plpgsql set search_path = '' as $$
declare
  v_existing public.staff;
  v_other_owners integer;
begin
  if public.staff_role_of(p_actor, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  select * into v_existing
  from public.staff
  where user_id = p_target_user and cafe_id = p_cafe
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_existing.role = 'owner' and v_existing.active and (p_role <> 'owner' or not p_active) then
    select count(*)::integer into v_other_owners
    from public.staff
    where cafe_id = p_cafe and role = 'owner' and active = true and user_id <> p_target_user;

    if v_other_owners < 1 then
      raise exception 'LAST_OWNER';
    end if;
  end if;

  update public.staff
     set role = p_role,
         active = p_active
   where user_id = p_target_user and cafe_id = p_cafe;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    p_cafe,
    p_actor,
    'staff_update',
    jsonb_build_object('target_user', p_target_user, 'role', p_role, 'active', p_active)
  );
end $$;

-- Analytics: summary (excluding cancelled)
create function public.sales_summary(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (orders integer, total bigint, avg_order integer, avg_cook_minutes numeric)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    count(*)::integer as orders,
    coalesce(sum(o.total), 0)::bigint as total,
    coalesce(round(avg(o.total)), 0)::integer as avg_order,
    coalesce(
      round(
        avg(extract(epoch from (o.ready_at - o.cooking_started_at)) / 60.0)
        filter (where o.cooking_started_at is not null and o.ready_at is not null and o.ready_at >= o.cooking_started_at),
        1
      ),
      0
    )::numeric as avg_cook_minutes
  from public.orders o
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled';
end $$;

-- Analytics: sales by IST hour (excluding cancelled)
create function public.sales_by_hour(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (hour integer, orders integer, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    extract(hour from (o.created_at at time zone 'Asia/Kolkata'))::integer as hour,
    count(*)::integer as orders,
    coalesce(sum(o.total), 0)::bigint as total
  from public.orders o
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled'
  group by 1
  order by 1;
end $$;

-- Analytics: sales by category (excluding cancelled)
create function public.sales_by_category(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (category text, qty bigint, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    coalesce(c.name, 'Other') as category,
    sum(oi.qty)::bigint as qty,
    sum(oi.unit_price::bigint * oi.qty)::bigint as total
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  left join public.items i on i.id = oi.item_id
  left join public.categories c on c.id = i.category_id
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled'
  group by 1
  order by total desc, qty desc;
end $$;

-- Analytics: sales by order mode (excluding cancelled)
create function public.sales_by_mode(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (mode public.order_mode, orders integer, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    o.mode,
    count(*)::integer as orders,
    coalesce(sum(o.total), 0)::bigint as total
  from public.orders o
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled'
  group by o.mode
  order by total desc;
end $$;

-- Analytics: sales by payment method (excluding cancelled)
create function public.sales_by_pay(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (pay public.pay_method, orders integer, total bigint)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    o.pay,
    count(*)::integer as orders,
    coalesce(sum(o.total), 0)::bigint as total
  from public.orders o
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status <> 'cancelled'
  group by o.pay
  order by total desc;
end $$;

-- Analytics: cancellations by reason and staff member (including paid cancellations)
create function public.cancellations_report(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns table (reason text, staff_name text, orders integer, total bigint, paid_cancelled integer)
language plpgsql stable set search_path = '' as $$
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  with cancel_logs as (
    select distinct on ((a.details->>'order_id')::uuid)
      (a.details->>'order_id')::uuid as order_id,
      a.user_id
    from public.audit_log a
    where a.cafe_id = p_cafe
      and a.action = 'move_order'
      and a.details->>'to' = 'cancelled'
      and a.details ? 'order_id'
    order by (a.details->>'order_id')::uuid, a.created_at desc
  )
  select
    coalesce(nullif(o.cancel_reason, ''), 'No reason') as reason,
    coalesce(s.name, case when o.cancel_reason = 'Cancelled by guest' then 'Guest' else 'Unknown' end) as staff_name,
    count(*)::integer as orders,
    coalesce(sum(o.total), 0)::bigint as total,
    count(*) filter (where o.paid_at is not null)::integer as paid_cancelled
  from public.orders o
  left join cancel_logs cl on cl.order_id = o.id
  left join public.staff s on s.user_id = cl.user_id and s.cafe_id = o.cafe_id
  where o.cafe_id = p_cafe
    and o.order_date between p_from and p_to
    and o.status = 'cancelled'
  group by 1, 2
  order by orders desc, total desc;
end $$;

-- Analytics: repeat guests count only (never exposes phone numbers)
create function public.repeat_guests_count(
  p_user uuid,
  p_cafe uuid,
  p_from date,
  p_to date
) returns integer
language plpgsql stable set search_path = '' as $$
declare
  v_count integer;
begin
  if public.staff_role_of(p_user, p_cafe) is distinct from 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  select count(*)::integer into v_count
  from (
    select o.guest_phone
    from public.orders o
    where o.cafe_id = p_cafe
      and o.order_date between p_from and p_to
      and o.status <> 'cancelled'
      and o.guest_phone <> ''
    group by o.guest_phone
    having count(*) >= 2
  ) r;

  return coalesce(v_count, 0);
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
