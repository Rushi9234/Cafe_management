-- Alandi cafes: Part 2 database corrections (never edit 0001..0004).

-- 1. Optimistic concurrency timestamp on items
alter table public.items
  add column if not exists updated_at timestamptz not null default now();

-- 2. Soft deletion support on categories so historical sales & Restore keep working
alter table public.categories
  add column if not exists deleted_at timestamptz;

alter table public.categories
  drop constraint if exists categories_cafe_id_name_key;

create unique index if not exists categories_cafe_name_active_idx
  on public.categories (cafe_id, name)
  where deleted_at is null;

-- 3. Fix sales_paid_summary: use status <> 'cancelled' and order_date (IST)
create or replace function public.sales_paid_summary(p_user uuid, p_cafe uuid, p_from date, p_to date)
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
    and o.status <> 'cancelled'
    and o.order_date between p_from and p_to;
end $$;

-- 4. Harden move_order: pickup and delivery must complete via handover_order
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
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  v_role := public.staff_role_of(p_user, o.cafe_id);
  if v_role is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if o.status <> p_from then
    raise exception 'ALREADY_MOVED';
  end if;
  if not (
    (p_from = 'new' and p_to = 'cooking')
    or (p_from = 'cooking' and p_to = 'ready')
    or (p_from = 'ready' and p_to = 'done' and o.mode = 'dine_in')
    or (p_to = 'cancelled' and p_from in ('new', 'cooking', 'ready'))
  ) then
    raise exception 'BAD_MOVE';
  end if;

  if p_to = 'cancelled' then
    if length(trim(coalesce(p_reason, ''))) < 3 then
      raise exception 'NEED_REASON';
    end if;
    if o.paid_at is not null and v_role <> 'owner'::public.staff_role then
      raise exception 'NOT_ALLOWED';
    end if;
  end if;

  update public.orders
     set status = p_to,
         cancel_reason = case when p_to = 'cancelled' then trim(coalesce(p_reason, '')) else '' end,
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
      'reason', trim(coalesce(p_reason, '')),
      'paid_cancelled', (p_to = 'cancelled' and o.paid_at is not null)
    )
  );

  return p_to;
end $$;

-- 5. Harden handover_order: reject NULL, empty, whitespace, and wrong codes
create or replace function public.handover_order(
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
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  v_role := public.staff_role_of(p_user, o.cafe_id);
  if v_role is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if o.status <> 'ready' then
    raise exception 'ALREADY_MOVED';
  end if;

  if o.mode in ('pickup', 'delivery') then
    if length(trim(coalesce(p_override_reason, ''))) >= 3 then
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
    elsif coalesce(trim(p_code), '') is distinct from o.code then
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

-- 6. Atomic save_menu_item with optimistic concurrency check (p_expected_updated_at) and active category validation
create or replace function public.save_menu_item(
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
  v_existing public.items;
  v_item_id uuid;
  v_photo text := trim(coalesce(p_photo, ''));
  v_var_count integer;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  perform 1
  from public.categories c
  where c.id = p_category and c.cafe_id = p_cafe and c.deleted_at is null
  for share;

  if not found then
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
      is_best, is_special, is_veg, has_jain, has_egg, has_nuts, has_milk, updated_at
    )
    values (
      p_cafe, p_category, trim(p_name), trim(coalesce(p_description, '')), v_photo,
      p_is_best, p_is_special, p_is_veg, p_has_jain, p_has_egg, p_has_nuts, p_has_milk, now()
    )
    returning id into v_item_id;

    insert into public.variants (item_id, name, price, sort)
    values (v_item_id, trim(coalesce(nullif(p_variant_name, ''), 'Regular')), p_price, 0);

    insert into public.audit_log (cafe_id, user_id, action, details)
    values (p_cafe, p_user, 'item_create', jsonb_build_object('item_id', v_item_id, 'name', trim(p_name)));

    return v_item_id;
  end if;

  select * into v_existing
  from public.items
  where id = p_item and cafe_id = p_cafe and deleted_at is null
  for update;

  if not found then
    raise exception 'ITEM_GONE';
  end if;

  if p_expected_updated_at is not null
     and date_trunc('milliseconds', v_existing.updated_at) <> date_trunc('milliseconds', p_expected_updated_at) then
    raise exception 'CONFLICT';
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
         has_milk = p_has_milk,
         updated_at = now()
   where id = p_item and cafe_id = p_cafe and deleted_at is null;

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

-- 7. Safe category deletion: reject active items, soft-delete when soft-deleted items exist, hard-delete when empty
create or replace function public.delete_category(p_user uuid, p_cafe uuid, p_category uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_role public.staff_role;
  v_cat public.categories;
  v_has_any_item boolean;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  select * into v_cat
  from public.categories
  where id = p_category and cafe_id = p_cafe and deleted_at is null
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (
    select 1 from public.items i
    where i.category_id = p_category and i.cafe_id = p_cafe and i.deleted_at is null
  ) then
    raise exception 'CATEGORY_NOT_EMPTY';
  end if;

  select exists (
    select 1 from public.items i
    where i.category_id = p_category and i.cafe_id = p_cafe
  ) into v_has_any_item;

  if v_has_any_item then
    update public.categories
       set deleted_at = now()
     where id = p_category and cafe_id = p_cafe;
  else
    delete from public.categories
     where id = p_category and cafe_id = p_cafe;
  end if;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    p_cafe,
    p_user,
    'category_delete',
    jsonb_build_object('category_id', p_category, 'soft_deleted', v_has_any_item)
  );
end $$;

-- 8. Safe dish restore: locks category -> item to prevent deadlocks and handles archived categories atomically
create or replace function public.restore_menu_item(p_user uuid, p_cafe uuid, p_item uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_role public.staff_role;
  v_item public.items;
  v_cat public.categories;
  v_cat_id uuid;
  v_target_cat uuid;
  v_existing_active_cat uuid;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  loop
    select i.category_id into v_cat_id
    from public.items i
    where i.id = p_item and i.cafe_id = p_cafe;

    if not found then
      raise exception 'NOT_FOUND';
    end if;

    select * into v_cat
    from public.categories
    where id = v_cat_id and cafe_id = p_cafe
    for update;

    select * into v_item
    from public.items
    where id = p_item and cafe_id = p_cafe
    for update;

    if not found then
      raise exception 'NOT_FOUND';
    end if;

    exit when v_item.category_id = v_cat.id;
  end loop;

  v_target_cat := v_item.category_id;

  if v_cat.deleted_at is not null then
    select c.id into v_existing_active_cat
    from public.categories c
    where c.cafe_id = p_cafe and c.name = v_cat.name and c.deleted_at is null
    for share
    limit 1;

    if v_existing_active_cat is not null then
      v_target_cat := v_existing_active_cat;
    else
      begin
        update public.categories
           set deleted_at = null
         where id = v_cat.id and cafe_id = p_cafe;
      exception when unique_violation then
        select c.id into v_existing_active_cat
        from public.categories c
        where c.cafe_id = p_cafe and c.name = v_cat.name and c.deleted_at is null
        for share
        limit 1;
        if v_existing_active_cat is null then
          raise;
        end if;
        v_target_cat := v_existing_active_cat;
      end;
    end if;
  end if;

  update public.items
     set deleted_at = null,
         category_id = v_target_cat,
         updated_at = now()
   where id = p_item and cafe_id = p_cafe;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (p_cafe, p_user, 'item_restore', jsonb_build_object('item_id', p_item, 'category_id', v_target_cat));

  return v_target_cat;
end $$;

-- 9. Atomic variant deletion: locks parent item row before checking active variant count
create or replace function public.delete_variant(p_user uuid, p_cafe uuid, p_item uuid, p_variant uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_role public.staff_role;
  v_item public.items;
  v_var public.variants;
  v_count integer;
begin
  v_role := public.staff_role_of(p_user, p_cafe);
  if v_role is null or v_role not in ('manager'::public.staff_role, 'owner'::public.staff_role) then
    raise exception 'NOT_ALLOWED';
  end if;

  select * into v_item
  from public.items
  where id = p_item and cafe_id = p_cafe
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  select * into v_var
  from public.variants
  where id = p_variant and item_id = p_item and active = true
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  select count(*)::integer into v_count
  from public.variants
  where item_id = p_item and active = true;

  if v_count <= 1 then
    raise exception 'NO_VARIANT';
  end if;

  update public.variants
     set active = false
   where id = p_variant and item_id = p_item;

  insert into public.audit_log (cafe_id, user_id, action, details)
  values (
    p_cafe,
    p_user,
    'variant_delete',
    jsonb_build_object('item_id', p_item, 'variant_id', p_variant, 'name', v_var.name)
  );
end $$;

-- Access rules matching 0001..0004: browsers get nothing, service_role gets everything
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
