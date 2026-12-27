import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql0001 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0001_init.sql'), 'utf8');
const sql0002 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0002_operations.sql'), 'utf8');
const sql0003 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0003_analytics_and_hardening.sql'), 'utf8');
const sql0004 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0004_menu_and_fixes.sql'), 'utf8');

const CAFE_A = '10000000-0000-4000-8000-000000000001';
const CAFE_B = '10000000-0000-4000-8000-000000000002';
const U_KITCHEN = '20000000-0000-4000-8000-000000000001';
const U_MANAGER = '20000000-0000-4000-8000-000000000002';
const CAT_A = '30000000-0000-4000-8000-000000000001';
const CAT_B = '30000000-0000-4000-8000-000000000002';
const ITEM_A = '40000000-0000-4000-8000-000000000001';
const VAR_A = '50000000-0000-4000-8000-000000000001';

async function setupDb() {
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

  await db.query(
    `insert into public.cafes (id, slug, name, opens, closes, taking_orders, table_count)
     values ($1, 'bombay', 'BOMBAY', '09:00', '23:00', true, 8),
            ($2, 'mauli', 'Mauli Dessert', '18:00', '23:00', true, 6)`,
    [CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.staff (user_id, cafe_id, name, role, active) values
      ($1, $3, 'Kitchen A', 'kitchen', true),
      ($2, $3, 'Manager A', 'manager', true)`,
    [U_KITCHEN, U_MANAGER, CAFE_A]
  );

  await db.query(
    `insert into public.categories (id, cafe_id, name) values ($1, $3, 'Pizza'), ($2, $4, 'Waffles')`,
    [CAT_A, CAT_B, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.items (id, cafe_id, category_id, name) values ($1, $2, $3, 'Margherita')`,
    [ITEM_A, CAFE_A, CAT_A]
  );
  await db.query(
    `insert into public.variants (id, item_id, name, price) values ($1, $2, 'Small', 9900)`,
    [VAR_A, ITEM_A]
  );

  return db;
}

describe('0004_menu_and_fixes.sql on PGlite', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await setupDb();
  });

  it('enforces 4-digit code on pickup handover and manager/owner override with audit log', async () => {
    const ord = await db.query<{ order_id: string; code: string }>(
      `select order_id, code from public.place_order($1, $2, $3::jsonb, 'pickup', 'counter', null, 'Riya', '9876543210', '', '', '2026-07-12T12:00:00+05:30')`,
      [CAFE_A, '90000000-0000-4000-8000-000000000001', JSON.stringify([{ item: ITEM_A, variant: VAR_A, addons: [], qty: 1 }])]
    );
    const oid = ord.rows[0].order_id;
    const code = ord.rows[0].code;

    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, oid]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, oid]);

    // Wrong code fails
    await expect(
      db.query(`select public.handover_order($1, $2, '0000', '')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/BAD_CODE/);

    // Kitchen cannot override without code
    await expect(
      db.query(`select public.handover_order($1, $2, '', 'Lost phone')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/NOT_ALLOWED/);

    // Correct code succeeds
    const done = await db.query<{ handover_order: string }>(
      `select public.handover_order($1, $2, $3, '')`,
      [U_KITCHEN, oid, code]
    );
    expect(done.rows[0].handover_order).toBe('done');

    // Second pickup order overridden by manager
    const ord2 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'pickup', 'counter', null, 'Amit', '9876543211', '', '', '2026-07-12T12:10:00+05:30')`,
      [CAFE_A, '90000000-0000-4000-8000-000000000002', JSON.stringify([{ item: ITEM_A, variant: VAR_A, addons: [], qty: 1 }])]
    );
    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, ord2.rows[0].order_id]);
    await db.query(`select public.move_order($1, $2, 'cooking', 'ready')`, [U_KITCHEN, ord2.rows[0].order_id]);
    await db.query(`select public.handover_order($1, $2, '', 'Guest lost phone')`, [U_MANAGER, ord2.rows[0].order_id]);

    const overrideLog = await db.query<{ action: string }>(
      `select action from public.audit_log where cafe_id = $1 and action = 'handover_override'`,
      [CAFE_A]
    );
    expect(overrideLog.rows).toHaveLength(1);
  });

  it('atomically saves menu items, rejects cross-cafe category and bad photo URL, and logs edits', async () => {
    // Cross-cafe category fails
    await expect(
      db.query(
        `select public.save_menu_item($1, $2, null, $3, 'Bad', '', '/menu/fries.webp', false, false, true, null, null, null, null, 'Regular', 8000)`,
        [U_MANAGER, CAFE_A, CAT_B]
      )
    ).rejects.toThrow(/BAD_CATEGORY/);

    // Arbitrary photo URL fails
    await expect(
      db.query(
        `select public.save_menu_item($1, $2, null, $3, 'Bad Photo', '', 'https://evil.example/x.jpg', false, false, true, null, null, null, null, 'Regular', 8000)`,
        [U_MANAGER, CAFE_A, CAT_A]
      )
    ).rejects.toThrow(/BAD_PHOTO/);

    // Valid create + update logs both to audit_log
    const created = await db.query<{ save_menu_item: string }>(
      `select public.save_menu_item($1, $2, null, $3, 'Peri Fries', 'Hot', '/menu/peri.webp', true, false, true, false, false, false, false, 'Regular', 8900)`,
      [U_MANAGER, CAFE_A, CAT_A]
    );
    const newId = created.rows[0].save_menu_item;
    expect(newId).toBeTruthy();

    await db.query(
      `select public.save_menu_item($1, $2, $3, $4, 'Peri Fries XL', 'Extra hot', '/menu/peri.webp', true, true, true, true, false, false, false, 'Regular', null)`,
      [U_MANAGER, CAFE_A, newId, CAT_A]
    );

    const logs = await db.query<{ action: string }>(
      `select action from public.audit_log where cafe_id = $1 and action in ('item_create', 'item_update') order by id`,
      [CAFE_A]
    );
    expect(logs.rows.map((r) => r.action)).toEqual(['item_create', 'item_update']);
  });

  it('prevents deleting non-empty categories and revokes anon/authenticated privileges', async () => {
    await expect(
      db.query(`select public.delete_category($1, $2, $3)`, [U_MANAGER, CAFE_A, CAT_A])
    ).rejects.toThrow(/CATEGORY_NOT_EMPTY/);

    const privs = await db.query<{ can_exec: boolean }>(
      `select has_function_privilege(r, f, 'EXECUTE') as can_exec
       from unnest(array[
         'public.handover_order(uuid,uuid,text,text)',
         'public.delete_category(uuid,uuid,uuid)'
       ]) f
       cross join unnest(array['anon','authenticated']) r`
    );
    for (const row of privs.rows) {
      expect(row.can_exec).toBe(false);
    }
  });
});
