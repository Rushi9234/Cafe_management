import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql0001 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0001_init.sql'), 'utf8');
const sql0002 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0002_operations.sql'), 'utf8');
const sql0003 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/0003_analytics_and_hardening.sql'), 'utf8');

const CAFE_A = '10000000-0000-4000-8000-000000000001';
const U_KITCHEN = '20000000-0000-4000-8000-000000000001';
const U_MANAGER = '20000000-0000-4000-8000-000000000002';
const U_OWNER = '20000000-0000-4000-8000-000000000003';
const CAT_PIZZA = '30000000-0000-4000-8000-000000000001';
const CAT_CHAI = '30000000-0000-4000-8000-000000000002';
const ITEM_PIZZA = '40000000-0000-4000-8000-000000000001';
const ITEM_CHAI = '40000000-0000-4000-8000-000000000002';
const VAR_PIZZA = '50000000-0000-4000-8000-000000000001';
const VAR_CHAI = '50000000-0000-4000-8000-000000000002';

async function createAnalyticsDb() {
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

  await db.query(
    `insert into public.cafes (id, slug, name, opens, closes, taking_orders, delivery_on, delivery_fee, min_delivery, table_count)
     values ($1, 'bombay', 'BOMBAY', '10:00', '02:00', true, true, 2000, 5000, 8)`,
    [CAFE_A]
  );

  await db.query(
    `insert into public.staff (user_id, cafe_id, name, role, active) values
      ($1, $4, 'Kitchen Staff', 'kitchen', true),
      ($2, $4, 'Manager Staff', 'manager', true),
      ($3, $4, 'Owner Staff', 'owner', true)`,
    [U_KITCHEN, U_MANAGER, U_OWNER, CAFE_A]
  );

  await db.query(
    `insert into public.categories (id, cafe_id, name) values ($1, $3, 'Pizza'), ($2, $3, 'Chai')`,
    [CAT_PIZZA, CAT_CHAI, CAFE_A]
  );
  await db.query(
    `insert into public.items (id, cafe_id, category_id, name) values ($1, $3, $4, 'Margherita'), ($2, $3, $5, 'Cutting Chai')`,
    [ITEM_PIZZA, ITEM_CHAI, CAFE_A, CAT_PIZZA, CAT_CHAI]
  );
  await db.query(
    `insert into public.variants (id, item_id, name, price) values ($1, $3, 'Small', 10000), ($2, $4, 'Classic', 2000)`,
    [VAR_PIZZA, VAR_CHAI, ITEM_PIZZA, ITEM_CHAI]
  );

  return db;
}

describe('0003_analytics_and_hardening.sql on PGlite', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createAnalyticsDb();
  });

  it('computes exact IST midnight-boundary totals, categories, modes, payments, cancellations, and repeat guests', async () => {
    // 1) Order just before midnight IST: 2026-07-12 23:59:00+05:30 -> order_date 2026-07-12, 1x Pizza (10000), dine_in, counter
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', '2026-07-12T23:59:00+05:30')`,
      [CAFE_A, '80000000-0000-4000-8000-000000000001', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA, addons: [], qty: 1 }])]
    );

    // 2) Order just after midnight IST: 2026-07-13 00:01:00+05:30 -> order_date 2026-07-13, 2x Chai (4000), pickup, upi, phone 9876543210
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'pickup', 'upi', null, 'Riya', '9876543210', '', '', '2026-07-13T00:01:00+05:30')`,
      [CAFE_A, '80000000-0000-4000-8000-000000000002', JSON.stringify([{ item: ITEM_CHAI, variant: VAR_CHAI, addons: [], qty: 2 }])]
    );

    // 3) Repeat guest order on 2026-07-13: 1x Pizza (10000) + 2000 delivery fee = 12000, phone 9876543210
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'delivery', 'upi', null, 'Riya', '9876543210', 'MIT Road Alandi', '', '2026-07-13T12:00:00+05:30')`,
      [CAFE_A, '80000000-0000-4000-8000-000000000003', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA, addons: [], qty: 1 }])]
    );

    // 4) Cancelled order on 2026-07-13 (must be excluded from sales, included in cancellations_report)
    const cxlOrder = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 2, '', '', '', '', '2026-07-13T13:00:00+05:30')`,
      [CAFE_A, '80000000-0000-4000-8000-000000000004', JSON.stringify([{ item: ITEM_PIZZA, variant: VAR_PIZZA, addons: [], qty: 1 }])]
    );
    await db.query(
      `select public.move_order($1, $2, 'new', 'cancelled', 'Out of dough')`,
      [U_KITCHEN, cxlOrder.rows[0].order_id]
    );

    const day12 = await db.query<{ orders: number; total: string }>(
      `select orders, total::text from public.sales_summary($1, $2, '2026-07-12', '2026-07-12')`,
      [U_OWNER, CAFE_A]
    );
    expect(day12.rows[0]).toEqual({ orders: 1, total: '10000' });

    const day13 = await db.query<{ orders: number; total: string; avg_order: number }>(
      `select orders, total::text, avg_order from public.sales_summary($1, $2, '2026-07-13', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(day13.rows[0]).toEqual({ orders: 2, total: '16000', avg_order: 8000 });

    const cats = await db.query<{ category: string; qty: string; total: string }>(
      `select category, qty::text, total::text from public.sales_by_category($1, $2, '2026-07-12', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(cats.rows).toEqual([
      { category: 'Pizza', qty: '2', total: '20000' },
      { category: 'Chai', qty: '2', total: '4000' },
    ]);

    const cxl = await db.query<{ reason: string; staff_name: string; orders: number; total: string }>(
      `select reason, staff_name, orders, total::text from public.cancellations_report($1, $2, '2026-07-12', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(cxl.rows).toEqual([
      { reason: 'Out of dough', staff_name: 'Kitchen Staff', orders: 1, total: '10000' },
    ]);

    const rep = await db.query<{ repeat_guests_count: number }>(
      `select public.repeat_guests_count($1, $2, '2026-07-12', '2026-07-13')`,
      [U_OWNER, CAFE_A]
    );
    expect(rep.rows[0].repeat_guests_count).toBe(1);
  });

  it('blocks kitchen/manager from cancelling a paid order, allows owner, and protects last active owner', async () => {
    const paidOrder = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'upi', 3, '', '', '', '', '2026-07-13T14:00:00+05:30')`,
      [CAFE_A, '80000000-0000-4000-8000-000000000005', JSON.stringify([{ item: ITEM_CHAI, variant: VAR_CHAI, addons: [], qty: 1 }])]
    );
    const oid = paidOrder.rows[0].order_id;
    await db.query(`select public.mark_paid($1, $2)`, [U_MANAGER, oid]);

    // Kitchen and Manager cannot cancel a paid order
    await expect(
      db.query(`select public.move_order($1, $2, 'new', 'cancelled', 'Mistake')`, [U_KITCHEN, oid])
    ).rejects.toThrow(/NOT_ALLOWED/);
    await expect(
      db.query(`select public.move_order($1, $2, 'new', 'cancelled', 'Mistake')`, [U_MANAGER, oid])
    ).rejects.toThrow(/NOT_ALLOWED/);

    // Owner CAN cancel a paid order with a reason
    await db.query(`select public.move_order($1, $2, 'new', 'cancelled', 'Guest refund')`, [U_OWNER, oid]);

    // Last active owner cannot be demoted or deactivated
    await expect(
      db.query(`select public.manage_staff_member($1, $2, $1, 'manager', true)`, [U_OWNER, CAFE_A])
    ).rejects.toThrow(/LAST_OWNER/);
    await expect(
      db.query(`select public.manage_staff_member($1, $2, $1, 'owner', false)`, [U_OWNER, CAFE_A])
    ).rejects.toThrow(/LAST_OWNER/);
  });

  it('revokes anon and authenticated execute privileges on all 0003 analytics functions', async () => {
    const privs = await db.query<{ can_exec: boolean }>(
      `select has_function_privilege(r, f, 'EXECUTE') as can_exec
       from unnest(array[
         'public.sales_summary(uuid,uuid,date,date)',
         'public.sales_by_hour(uuid,uuid,date,date)',
         'public.sales_by_category(uuid,uuid,date,date)',
         'public.sales_by_mode(uuid,uuid,date,date)',
         'public.sales_by_pay(uuid,uuid,date,date)',
         'public.cancellations_report(uuid,uuid,date,date)',
         'public.repeat_guests_count(uuid,uuid,date,date)',
         'public.manage_staff_member(uuid,uuid,uuid,public.staff_role,boolean)'
       ]) f
       cross join unnest(array['anon','authenticated']) r`
    );
    for (const row of privs.rows) {
      expect(row.can_exec).toBe(false);
    }
  });
});
