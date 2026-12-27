-- Alandi cafes: Part A & B fixes (never edit 0001, 0002, or 0003).

-- 1. Hand over pickup/delivery orders with 4-digit code check or manager/owner override.
create function public.handover_order(
  p_user uuid,
  p_order uuid,
  p_code text default '',
  p_override_reason text default ''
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
  if o.status <> 'ready' then
    raise exception 'ALREADY_MOVED';
  end if;

  if o.mode in ('pickup', 'delivery') then
    if length(trim(p_override_reason)) >= 3 then
      if v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
        raise exception 'NOT_ALLOWED';
      end if;
      insert into public.audit_log (cafe_id, user_id, action, details)
      values (
        o.cafe_id,
        p_user,
        'handover_override',
        jsonb_build_object('order_id', o.id, 'token', o.token, 'reason', trim(p_override_reason))
      );
    elsif trim(p_code) <> o.code then
      raise exception 'BAD_CODE';
    end if;
  end if;

  update public.orders
     set status = 'done',
         updated_at = now()
   where id = p_order;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    o.cafe_id,
    p_user,
    'move_order',
    jsonb_build_object('order_id', o.id, 'token', o.token, 'from', 'ready', 'to', 'done')
  );

  return 'done';
end $$;

-- 2. Atomic menu item save (verifies category belongs to cafe, validates photo, ensures >=1 variant, writes audit_log).
create function public.save_menu_item(
  p_user uuid,
  p_cafe uuid,
  p_item uuid,
  p_category uuid,
  p_name text,
  p_description text,
  p_photo text,
  p_is_best boolean,
  p_is_special boolean,
  p_is_veg boolean,
  p_has_jain boolean,
  p_has_egg boolean,
  p_has_nuts boolean,
  p_has_milk boolean,
  p_variant_name text default 'Regular',
  p_price integer default null,
  p_expected_updated_at timestamptz default null
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_role public.staff_role;
  v_item_id uuid;
  v_photo text := trim(coalesce(p_photo, ''));
  v_var_count integer;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  if not exists (select 1 from public.categories c where c.id = p_category and c.cafe_id = p_cafe) then
    raise exception 'BAD_CATEGORY';
  end if;

  if v_photo <> '' and v_photo !~ '^/menu/[a-zA-Z0-9._-]+\.(webp|png|jpg|jpeg)$'
     and v_photo !~ '^https://[a-z0-9.-]+/storage/v1/object/public/menu-photos/[a-zA-Z0-9/_-]+\.webp$' then
    raise exception 'BAD_PHOTO';
  end if;

  if p_item is null then
    if p_price is null or p_price not between 100 and 1000000 then
      raise exception 'BAD_PRICE';
    end if;

    insert into public.items (
      cafe_id, category_id, name, description, photo,
      is_best, is_special, is_veg, has_jain, has_egg, has_nuts, has_milk
    )
    values (
      p_cafe, p_category, trim(p_name), trim(coalesce(p_description, '')), v_photo,
      p_is_best, p_is_special, p_is_veg, p_has_jain, p_has_egg, p_has_nuts, p_has_milk
    )
    returning id into v_item_id;

    insert into public.variants (item_id, name, price, sort)
    values (v_item_id, trim(coalesce(nullif(p_variant_name, ''), 'Regular')), p_price, 0);

    insert into public.audit_log (cafe_id, user_id, action, details)
    values (p_cafe, p_user, 'item_create', jsonb_build_object('item_id', v_item_id, 'name', trim(p_name)));

    return v_item_id;
  end if;

  update public.items
     set category_id = p_category,
         name = trim(p_name),
         description = trim(coalesce(p_description, '')),
         photo = v_photo,
         is_best = p_is_best,
         is_special = p_is_special,
         is_veg = p_is_veg,
         has_jain = p_has_jain,
         has_egg = p_has_egg,
         has_nuts = p_has_nuts,
         has_milk = p_has_milk
   where id = p_item and cafe_id = p_cafe and deleted_at is null;

  if not found then
    raise exception 'ITEM_GONE';
  end if;

  select count(*)::integer into v_var_count
  from public.variants v
  where v.item_id = p_item and v.active = true;

  if v_var_count < 1 then
    raise exception 'NO_VARIANT';
  end if;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (p_cafe, p_user, 'item_update', jsonb_build_object('item_id', p_item, 'name', trim(p_name)));

  return p_item;
end $$;

-- 3. Category delete guard (cannot delete category with active items)
create function public.delete_category(p_user uuid, p_cafe uuid, p_category uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_role public.staff_role;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  if exists (select 1 from public.items i where i.category_id = p_category and i.cafe_id = p_cafe and i.deleted_at is null) then
    raise exception 'CATEGORY_NOT_EMPTY';
  end if;

  delete from public.categories where id = p_category and cafe_id = p_cafe;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (p_cafe, p_user, 'category_delete', jsonb_build_object('category_id', p_category));
end $$;

-- 4. Paid vs ordered sales summary (owner only)
create function public.sales_paid_summary(p_user uuid, p_cafe uuid, p_from date, p_to date)
returns table(paid_orders int, paid_total bigint)
language plpgsql stable set search_path = '' as $$
declare
  v_role public.staff_role;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role <> 'owner'::public.staff_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select
    count(*) filter (where o.paid_at is not null)::int,
    coalesce(sum(o.total) filter (where o.paid_at is not null), 0)::bigint
  from public.orders o
  where o.cafe_id = p_cafe
    and o.cancelled_at is null
    and (o.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
