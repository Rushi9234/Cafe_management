import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql0001 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0001_init.sql'), 'utf8');
const sql0002 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0002_operations.sql'), 'utf8');
const sql0003 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0003_analytics_and_hardening.sql'), 'utf8');
const sql0004 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0004_menu_and_fixes.sql'), 'utf8');
const sql0005 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0005_corrections.sql'), 'utf8');

const CAFE_A = '10000000-0000-4000-8000-000000000001';
const CAFE_B = '10000000-0000-4000-8000-000000000002';

const U_KITCHEN = '20000000-0000-4000-8000-000000000001';
const U_MANAGER = '20000000-0000-4000-8000-000000000002';
const U_OWNER = '20000000-0000-4000-8000-000000000003';
const U_OTHER_OWNER = '20000000-0000-4000-8000-000000000005';

const CAT_PIZZA = '30000000-0000-4000-8000-000000000001';
const CAT_SNACKS = '30000000-0000-4000-8000-000000000002';
const CAT_EMPTY = '30000000-0000-4000-8000-000000000003';
const CAT_B = '30000000-0000-4000-8000-000000000004';

const ITEM_PIZZA = '40000000-0000-4000-8000-000000000001';
const ITEM_SNACK = '40000000-0000-4000-8000-000000000002';
const ITEM_B = '40000000-0000-4000-8000-000000000003';

const VAR_PIZZA_S = '50000000-0000-4000-8000-000000000001';
const VAR_PIZZA_L = '50000000-0000-4000-8000-000000000002';
const VAR_SNACK = '50000000-0000-4000-8000-000000000003';
const VAR_B = '50000000-0000-4000-8000-000000000004';

async function createDb() {
  const db = new PGlite();
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
  `);
  await db.exec(sql0001);
  await db.exec(sql0002);
  await db.exec(sql0003);
  await db.exec(sql0004);
  await db.exec(sql0005);

  await db.query(
    `insert into public.cafes (id, slug, name, opens, closes, taking_orders, delivery_on, delivery_fee, min_delivery, table_count)
     values ($1, 'bombay', 'BOMBAY', '00:00', '23:59', true, true, 2000, 5000, 8),
            ($2, 'mauli', 'Mauli Dessert', '00:00', '23:59', true, false, 0, 0, 6)`,
    [CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.staff (user_id, cafe_id, name, role, active) values
      ($1, $5, 'Kitchen A', 'kitchen', true),
      ($2, $5, 'Manager A', 'manager', true),
      ($3, $5, 'Owner A', 'owner', true),
      ($4, $6, 'Owner B', 'owner', true)`,
    [U_KITCHEN, U_MANAGER, U_OWNER, U_OTHER_OWNER, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.categories (id, cafe_id, name, sort) values
      ($1, $5, 'Pizza', 0),
      ($2, $5, 'Snacks', 1),
      ($3, $5, 'EmptyCat', 2),
      ($4, $6, 'Waffles', 0)`,
    [CAT_PIZZA, CAT_SNACKS, CAT_EMPTY, CAT_B, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.items (id, cafe_id, category_id, name) values
      ($1, $4, $6, 'Margherita'),
      ($2, $4, $7, 'Vada Pav'),
      ($3, $5, $8, 'Classic Waffle')`,
    [ITEM_PIZZA, ITEM_SNACK, ITEM_B, CAFE_A, CAFE_B, CAT_PIZZA, CAT_SNACKS, CAT_B]
  );

  await db.query(
    `insert into public.variants (id, item_id, name, price, sort) values
      ($1, $5, 'Small', 10000, 0),
      ($2, $5, 'Large', 18000, 1),
      ($3, $6, 'Single', 3000, 0),
      ($4, $7, 'Single', 8000, 0)`,
    [VAR_PIZZA_S, VAR_PIZZA_L, VAR_SNACK, VAR_B, ITEM_PIZZA, ITEM_SNACK, ITEM_B]
  );

  return db;
}

describe('0005_corrections.sql PGlite verification & regression suite', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createDb();
  });

  it('1. sales_paid_summary excludes cancelled orders (including paid-cancelled) and uses order_date', async () => {
    // Paid non-cancelled order on 2026-07-12 IST
    const o1 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'upi', 1, '', '', '', '', '2026-07-12T23:55:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000001', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );
    await db.query(`select public.mark_paid($1, $2)`, [U_MANAGER, o1.rows[0].order_id]);

    // Unpaid order on 2026-07-12 IST
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 2, '', '', '', '', '2026-07-12T23:58:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000002', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );

    // Paid order that was then cancelled by owner on 2026-07-12 IST
    const o3 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'upi', 3, '', '', '', '', '2026-07-12T22:00:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000003', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 2 }])]
    );
    await db.query(`select public.mark_paid($1, $2)`, [U_OWNER, o3.rows[0].order_id]);
    await db.query(`select public.move_order($1, $2, 'new', 'cancelled', 'Refunded')`, [U_OWNER, o3.rows[0].order_id]);

    // Paid order on 2026-07-13 IST (00:05 IST, still 2026-07-12 UTC!)
    const o4 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'upi', 4, '', '', '', '', '2026-07-13T00:05:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000004', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_L, addons: [], qty: 1 }])]
    );
    await db.query(`select public.mark_paid($1, $2)`, [U_MANAGER, o4.rows[0].order_id]);

    await expect(
      db.query(`select * from public.sales_paid_summary($1, $2, '2026-07-12', '2026-07-12')`, [U_MANAGER, CAFE_A])
    ).rejects.toThrow(/NOT_ALLOWED/);

    const jul12 = await db.query<{ paid_orders: number; paid_total: string }>(
      `select paid_orders, paid_total::text from public.sales_paid_summary($1, $2, '2026-07-12', '2026-07-12')`,
      [U_OWNER, CAFE_A]
    );
    expect(jul12.rows[0]).toEqual({ paid_orders: 1, paid_total: '10000' });

    const jul13 = await db.query<{ paid_orders: number; paid_total: string }>(
      `select paid_orders, paid_total::text from public.sales_paid_summary($1, $2, '2026-07-13', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(jul13.rows[0]).toEqual({ paid_orders: 1, paid_total: '18000' });
  });

  it('2 & 3. move_order allows ready->done for dine_in, blocks ready->done for pickup and delivery', async () => {
    // Dine-in can move ready -> done
    const dineIn = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 5, '', '', '', '', '2026-07-13T11:00:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000010', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );
    const dineId = dineIn.rows[0].order_id;
    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, dineId]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, dineId]);
    const doneRes = await db.query<{ move_order: string }>(
      `select public.move_order($1, $2, 'ready', 'done')`,
      [U_KITCHEN, dineId]
    );
    expect(doneRes.rows[0].move_order).toBe('done');

    // Pickup CANNOT move ready -> done via move_order
    const pickup = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'pickup', 'counter', null, 'Riya', '9876543210', '', '', '2026-07-13T11:05:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000011', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );
    const pickupId = pickup.rows[0].order_id;
    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, pickupId]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, pickupId]);
    await expect(
      db.query(`select public.move_order($1, $2, 'ready', 'done')`, [U_KITCHEN, pickupId])
    ).rejects.toThrow(/BAD_MOVE/);

    // Delivery CANNOT move ready -> done via move_order
    const delivery = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'delivery', 'counter', null, 'Amit', '9876543211', 'MIT Road Alandi', '', '2026-07-13T11:10:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000012', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );
    const delivId = delivery.rows[0].order_id;
    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, delivId]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, delivId]);
    await expect(
      db.query(`select public.move_order($1, $2, 'ready', 'done')`, [U_KITCHEN, delivId])
    ).rejects.toThrow(/BAD_MOVE/);
  });

  it('4. handover_order rejects NULL, empty, whitespace, and wrong codes; succeeds with exact code and prevents repeat', async () => {
    const pickup = await db.query<{ order_id: string; code: string }>(
      `select order_id, code from public.place_order($1, $2, $3::jsonb, 'pickup', 'counter', null, 'Neha', '9876543212', '', '', '2026-07-13T12:00:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000020', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA_S, addons: [], qty: 1 }])]
    );
    const oid = pickup.rows[0].order_id;
    const code = pickup.rows[0].code;

    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, oid]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, oid]);

    // NULL code MUST fail with BAD_CODE
    await expect(
      db.query(`select public.handover_order($1, $2, null, '')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/BAD_CODE/);

    // Empty & whitespace codes MUST fail with BAD_CODE
    await expect(
      db.query(`select public.handover_order($1, $2, '', '')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/BAD_CODE/);
    await expect(
      db.query(`select public.handover_order($1, $2, '   ', '')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/BAD_CODE/);

    // Wrong code MUST fail with BAD_CODE
    await expect(
      db.query(`select public.handover_order($1, $2, '0000', '')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/BAD_CODE/);

    // Exact code succeeds once, repeat fails ALREADY_MOVED
    const res = await db.query<{ handover_order: string }>(
      `select public.handover_order($1, $2, $3, '')`,
      [U_KITCHEN, oid, code]
    );
    expect(res.rows[0].handover_order).toBe('done');
    await expect(
      db.query(`select public.handover_order($1, $2, $3, '')`, [U_KITCHEN, oid, code])
    ).rejects.toThrow(/ALREADY_MOVED/);
  });

  it('5 & 6. category deletion handles active vs soft-deleted dishes, preserves sales history, and restore keeps dish in an active category', async () => {
    // Place an order for ITEM_SNACK under CAT_SNACKS before deleting anything
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', '2026-07-13T13:00:00+05:30')`,
      [CAFE_A, '91000000-0000-4000-8000-000000000030', JSON.stringify([{ item: ITEM_SNACK, variant: VAR_SNACK, addons: [], qty: 2 }])]
    );

    // Active item blocks deletion
    await expect(
      db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, CAT_SNACKS])
    ).rejects.toThrow(/CATEGORY_NOT_EMPTY/);

    // Truly empty category is hard-deleted
    await db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, CAT_EMPTY]);
    const emptyCheck = await db.query(`select id from public.categories where id = $1`, [CAT_EMPTY]);
    expect(emptyCheck.rows).toHaveLength(0);

    // Soft-delete ITEM_SNACK, then delete CAT_SNACKS -> soft-deletes category cleanly without FK error
    await db.query(`update public.items set deleted_at = now() where id = $1`, [ITEM_SNACK]);
    await db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, CAT_SNACKS]);

    const catRow = await db.query<{ deleted_at: string | null }>(
      `select deleted_at from public.categories where id = $1`,
      [CAT_SNACKS]
    );
    expect(catRow.rows[0].deleted_at).not.toBeNull();

    // Historical sales_by_category still shows 'Snacks'
    const catSales = await db.query<{ category: string; qty: string }>(
      `select category, qty::text from public.sales_by_category($1, $2, '2026-07-13', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(catSales.rows.find((r) => r.category === 'Snacks')?.qty).toBe('2');

    // Creating a new active category with the same name ('Snacks') works, and restoring ITEM_SNACK attaches to an active category without duplicate name error
    const newSnacks = await db.query<{ id: string }>(
      `insert into public.categories (cafe_id, name, sort) values ($1, 'Snacks', 5) returning id`,
      [CAFE_A]
    );
    await db.query(`select public.restore_menu_item($1, $2, $3)`, [U_MANAGER, CAFE_A, ITEM_SNACK]);

    const restored = await db.query<{ deleted_at: string | null; category_id: string; cat_deleted: string | null }>(
      `select i.deleted_at, i.category_id, c.deleted_at as cat_deleted
       from public.items i join public.categories c on c.id = i.category_id
       where i.id = $1`,
      [ITEM_SNACK]
    );
    expect(restored.rows[0].deleted_at).toBeNull();
    expect(restored.rows[0].cat_deleted).toBeNull();
    expect(restored.rows[0].category_id).toBe(newSnacks.rows[0].id);

    // Restoring when original category is archived and NO replacement category exists un-archives the original category
    const archCat = await db.query<{ id: string }>(
      `insert into public.categories (cafe_id, name, sort) values ($1, 'Desserts', 6) returning id`,
      [CAFE_A]
    );
    const archCatId = archCat.rows[0].id;
    const archItem = await db.query<{ id: string }>(
      `select public.save_menu_item($1, $2, null, $3, 'Gulab Jamun', '', '/menu/brownie.webp', false, false, true, null, null, null, null, 'Regular', 6000) as id`,
      [U_MANAGER, CAFE_A, archCatId]
    );
    const archItemId = archItem.rows[0].id;
    await db.query(`update public.items set deleted_at = now() where id = $1`, [archItemId]);
    await db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, archCatId]);

    const restoredCat = await db.query<{ restore_menu_item: string }>(
      `select public.restore_menu_item($1, $2, $3)`,
      [U_MANAGER, CAFE_A, archItemId]
    );
    expect(restoredCat.rows[0].restore_menu_item).toBe(archCatId);

    const afterUnarchive = await db.query<{
      item_deleted: string | null;
      cat_deleted: string | null;
      category_id: string;
      updated_at: Date;
    }>(
      `select i.deleted_at as item_deleted, c.deleted_at as cat_deleted, i.category_id, i.updated_at
       from public.items i join public.categories c on c.id = i.category_id
       where i.id = $1`,
      [archItemId]
    );
    expect(afterUnarchive.rows[0].item_deleted).toBeNull();
    expect(afterUnarchive.rows[0].cat_deleted).toBeNull();
    expect(afterUnarchive.rows[0].category_id).toBe(archCatId);

    // Restored dish can immediately be edited with its fresh updated_at
    await db.query(
      `select public.save_menu_item($1, $2, $3, $4, 'Gulab Jamun Warm', '', '/menu/brownie.webp', false, true, true, null, null, null, null, 'Regular', null, $5::timestamptz)`,
      [U_MANAGER, CAFE_A, archItemId, archCatId, afterUnarchive.rows[0].updated_at.toISOString()]
    );
  });

  it('6b. save_menu_item locks target category FOR SHARE and rejects archived categories cleanly', async () => {
    const raceCat = await db.query<{ id: string }>(
      `insert into public.categories (cafe_id, name, sort) values ($1, 'RaceCat', 7) returning id`,
      [CAFE_A]
    );
    const raceCatId = raceCat.rows[0].id;

    await db.exec('begin');
    await db.query(
      `select public.save_menu_item($1, $2, null, $3, 'Race Dish', '', '', false, false, true, null, null, null, null, 'Regular', 5000)`,
      [U_MANAGER, CAFE_A, raceCatId]
    );
    const locks = await db.query<{ mode: string }>(
      `select mode from pg_locks where relation = 'public.categories'::regclass and pid = pg_backend_pid()`
    );
    expect(locks.rows.some((r) => r.mode === 'RowShareLock')).toBe(true);
    await db.exec('commit');

    await expect(
      db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, raceCatId])
    ).rejects.toThrow(/CATEGORY_NOT_EMPTY/);
  });

  it('7 & 8. save_menu_item enforces atomic p_expected_updated_at check and advances updated_at on success', async () => {
    const before = await db.query<{ updated_at: Date }>(
      `select updated_at from public.items where id = $1`,
      [ITEM_PIZZA]
    );
    const ts0 = before.rows[0].updated_at.toISOString();

    // First manager save succeeds and advances updated_at
    await new Promise((r) => setTimeout(r, 15));
    await db.query(
      `select public.save_menu_item($1, $2, $3, $4, 'Margherita Classic', 'Fresh basil', '/menu/margherita.webp', true, false, true, false, false, false, true, 'Small', null, $5::timestamptz)`,
      [U_MANAGER, CAFE_A, ITEM_PIZZA, CAT_PIZZA, ts0]
    );

    const after = await db.query<{ updated_at: Date; name: string }>(
      `select updated_at, name from public.items where id = $1`,
      [ITEM_PIZZA]
    );
    expect(after.rows[0].name).toBe('Margherita Classic');
    expect(after.rows[0].updated_at.getTime()).toBeGreaterThan(before.rows[0].updated_at.getTime());

    // Second manager with stale ts0 gets CONFLICT and does NOT overwrite 'Margherita Classic'
    await expect(
      db.query(
        `select public.save_menu_item($1, $2, $3, $4, 'Stale Overwrite', '', '/menu/margherita.webp', false, false, true, null, null, null, null, 'Small', null, $5::timestamptz)`,
        [U_MANAGER, CAFE_A, ITEM_PIZZA, CAT_PIZZA, ts0]
      )
    ).rejects.toThrow(/CONFLICT/);

    const verifyUnchanged = await db.query<{ name: string }>(
      `select name from public.items where id = $1`,
      [ITEM_PIZZA]
    );
    expect(verifyUnchanged.rows[0].name).toBe('Margherita Classic');

    // Archived category is rejected
    await expect(
      db.query(
        `select public.save_menu_item($1, $2, null, $3, 'Ghost Dish', '', '', false, false, true, null, null, null, null, 'Regular', 5000, null)`,
        [U_MANAGER, CAFE_A, CAT_SNACKS]
      )
    ).rejects.toThrow(/BAD_CATEGORY/);
  });

  it('9. delete_variant atomically prevents leaving an item with zero active variants', async () => {
    // ITEM_PIZZA has 2 variants (VAR_PIZZA_S, VAR_PIZZA_L). Delete VAR_PIZZA_L -> succeeds.
    await db.query(`select public.delete_variant($1, $2, $3, $4)`, [U_MANAGER, CAFE_A, ITEM_PIZZA, VAR_PIZZA_L]);

    // Deleting the remaining active variant fails with NO_VARIANT
    await expect(
      db.query(`select public.delete_variant($1, $2, $3, $4)`, [U_MANAGER, CAFE_A, ITEM_PIZZA, VAR_PIZZA_S])
    ).rejects.toThrow(/NO_VARIANT/);

    const activeCount = await db.query<{ c: number }>(
      `select count(*)::int as c from public.variants where item_id = $1 and active = true`,
      [ITEM_PIZZA]
    );
    expect(activeCount.rows[0].c).toBe(1);
  });

  it('revokes anon/authenticated privileges on all new and replaced 0005 functions', async () => {
    const privs = await db.query<{ fn: string; role: string; can_exec: boolean }>(
      `select f as fn, r as role, has_function_privilege(r, f, 'EXECUTE') as can_exec
       from unnest(array[
         'public.sales_paid_summary(uuid,uuid,date,date)',
         'public.move_order(uuid,uuid,public.order_status,public.order_status,text)',
         'public.handover_order(uuid,uuid,text,text)',
         'public.delete_category(uuid,uuid,uuid)',
         'public.save_menu_item(uuid,uuid,uuid,uuid,text,text,text,boolean,boolean,boolean,boolean,boolean,boolean,boolean,text,integer,timestamptz)',
         'public.restore_menu_item(uuid,uuid,uuid)',
         'public.delete_variant(uuid,uuid,uuid,uuid)'
       ]) f
       cross join unnest(array['anon','authenticated']) r`
    );
    for (const row of privs.rows) {
      expect(row.can_exec, `${row.role} on ${row.fn}`).toBe(false);
    }
  });

  it('verifies every table and column referenced by src/server queries exists in Postgres', async () => {
    const expectedColumns: Record<string, string[]> = {
      cafes: [
        'id', 'slug', 'name', 'tagline', 'address', 'phone', 'fssai',
        'opens', 'closes', 'closed_weekday', 'table_count', 'taking_orders',
        'delivery_on', 'delivery_fee', 'min_delivery', 'upi_id', 'table_secret',
      ],
      staff: ['user_id', 'cafe_id', 'name', 'role', 'active', 'created_at'],
      categories: ['id', 'cafe_id', 'name', 'sort', 'deleted_at'],
      items: [
        'id', 'cafe_id', 'category_id', 'name', 'description', 'photo',
        'is_best', 'is_special', 'sold_out', 'deleted_at', 'sort', 'updated_at',
        'is_veg', 'has_jain', 'has_egg', 'has_nuts', 'has_milk',
      ],
      variants: ['id', 'item_id', 'name', 'price', 'sort', 'active'],
      addons: ['id', 'item_id', 'name', 'price', 'sort', 'active'],
      orders: [
        'id', 'cafe_id', 'token', 'order_date', 'track_key', 'code', 'idem_key',
        'mode', 'table_no', 'guest_name', 'guest_phone', 'address', 'note',
        'subtotal', 'delivery_fee', 'total', 'pay', 'paid_at', 'status',
        'cancel_reason', 'created_at', 'updated_at', 'cooking_started_at', 'ready_at',
      ],
      order_items: ['order_id', 'item_id', 'name', 'options', 'unit_price', 'qty'],
      bookings: ['id', 'cafe_id', 'guest_name', 'guest_phone', 'at', 'guests', 'status'],
      audit_log: ['id', 'cafe_id', 'user_id', 'action', 'details', 'created_at'],
    };

    const res = await db.query<{ table_name: string; column_name: string }>(
      `select table_name, column_name
       from information_schema.columns
       where table_schema = 'public'`
    );
    const byTable = new Map<string, Set<string>>();
    for (const r of res.rows) {
      if (!byTable.has(r.table_name)) byTable.set(r.table_name, new Set());
      byTable.get(r.table_name)!.add(r.column_name);
    }

    for (const [table, cols] of Object.entries(expectedColumns)) {
      const actual = byTable.get(table);
      expect(actual, `missing table ${table}`).toBeDefined();
      for (const col of cols) {
        expect(actual!.has(col), `missing ${table}.${col}`).toBe(true);
      }
    }
  });
});
