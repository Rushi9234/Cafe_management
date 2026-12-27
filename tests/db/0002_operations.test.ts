import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql0001 = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/0001_init.sql'),
  'utf8'
);
const sql0002 = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/0002_operations.sql'),
  'utf8'
);

const CAFE_A = '10000000-0000-4000-8000-000000000001';
const CAFE_B = '10000000-0000-4000-8000-000000000002';

const USER_KITCHEN = '20000000-0000-4000-8000-000000000001';
const USER_MANAGER = '20000000-0000-4000-8000-000000000002';
const USER_OWNER = '20000000-0000-4000-8000-000000000003';
const USER_INACTIVE = '20000000-0000-4000-8000-000000000004';
const USER_OTHER_OWNER = '20000000-0000-4000-8000-000000000005';
const USER_STRANGER = '20000000-0000-4000-8000-000000000006';

const CAT_A = '30000000-0000-4000-8000-000000000001';
const ITEM_1 = '40000000-0000-4000-8000-000000000001';
const ITEM_2 = '40000000-0000-4000-8000-000000000002';
const VAR_1 = '50000000-0000-4000-8000-000000000001';
const VAR_2 = '50000000-0000-4000-8000-000000000002';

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

  await db.query(
    `insert into public.cafes (id, slug, name, opens, closes, taking_orders, table_count, closed_weekday)
     values ($1, 'bombay', 'BOMBAY', '09:00', '22:00', true, 10, null),
            ($2, 'mauli', 'Mauli Dessert', '18:00', '02:00', true, 8, 1)`,
    [CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.staff (user_id, cafe_id, name, role, active) values
      ($1, $6, 'Kitchen A', 'kitchen', true),
      ($2, $6, 'Manager A', 'manager', true),
      ($3, $6, 'Owner A', 'owner', true),
      ($4, $6, 'Inactive A', 'manager', false),
      ($5, $7, 'Owner B', 'owner', true)`,
    [USER_KITCHEN, USER_MANAGER, USER_OWNER, USER_INACTIVE, USER_OTHER_OWNER, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.categories (id, cafe_id, name, sort) values ($1, $2, 'Pizza', 1)`,
    [CAT_A, CAFE_A]
  );
  await db.query(
    `insert into public.items (id, cafe_id, category_id, name) values
      ($1, $3, $4, 'Margherita'),
      ($2, $3, $4, 'Double Cheese')`,
    [ITEM_1, ITEM_2, CAFE_A, CAT_A]
  );
  await db.query(
    `insert into public.variants (id, item_id, name, price) values
      ($1, $3, 'Small', 9900),
      ($2, $4, 'Small', 12900)`,
    [VAR_1, VAR_2, ITEM_1, ITEM_2]
  );

  return db;
}

describe('0002_operations.sql on PGlite', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createDb();
  });

  it('allows NULL food labels (unknown) and boolean values', async () => {
    const res = await db.query<{
      is_veg: boolean | null;
      has_jain: boolean | null;
      has_egg: boolean | null;
      has_nuts: boolean | null;
      has_milk: boolean | null;
    }>(`select is_veg, has_jain, has_egg, has_nuts, has_milk from public.items where id = $1`, [ITEM_1]);

    expect(res.rows[0]).toEqual({
      is_veg: null,
      has_jain: null,
      has_egg: null,
      has_nuts: null,
      has_milk: null,
    });

    await db.query(`update public.items set is_veg = true, has_milk = true where id = $1`, [ITEM_1]);
    const updated = await db.query<{ is_veg: boolean | null; has_milk: boolean | null; has_nuts: boolean | null }>(
      `select is_veg, has_milk, has_nuts from public.items where id = $1`,
      [ITEM_1]
    );
    expect(updated.rows[0]).toEqual({ is_veg: true, has_milk: true, has_nuts: null });
  });

  it('enforces mark_paid for manager/owner only, once only, and logs to audit_log', async () => {
    const orderRes = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'upi', 2, '', '', '', '', '2026-07-12T10:00:00+05:30')`,
      [CAFE_A, '60000000-0000-4000-8000-000000000001', JSON.stringify([{ item: ITEM_1, variant: VAR_1, addons: [], qty: 1 }])]
    );
    const orderId = orderRes.rows[0].order_id;

    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_KITCHEN, orderId])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_OTHER_OWNER, orderId])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_INACTIVE, orderId])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_STRANGER, orderId])).rejects.toThrow(/NOT_ALLOWED/);

    await db.query(`select public.mark_paid($1, $2)`, [USER_MANAGER, orderId]);
    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_OWNER, orderId])).rejects.toThrow(/ALREADY_PAID/);

    const audit = await db.query<{ action: string; details: { order_id: string; total: number } }>(
      `select action, details from public.audit_log where cafe_id = $1 and action = 'mark_paid'`,
      [CAFE_A]
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0].details.order_id).toBe(orderId);
    expect(audit.rows[0].details.total).toBe(9900);

    // Owner can mark_paid on a separate order; cancelled orders cannot be marked paid
    const order2 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 3, '', '', '', '', '2026-07-12T10:05:00+05:30')`,
      [CAFE_A, '60000000-0000-4000-8000-000000000002', JSON.stringify([{ item: ITEM_1, variant: VAR_1, addons: [], qty: 1 }])]
    );
    await db.query(`select public.mark_paid($1, $2)`, [USER_OWNER, order2.rows[0].order_id]);

    const order3 = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 4, '', '', '', '', '2026-07-12T10:10:00+05:30')`,
      [CAFE_A, '60000000-0000-4000-8000-000000000003', JSON.stringify([{ item: ITEM_1, variant: VAR_1, addons: [], qty: 1 }])]
    );
    await db.query(`select public.move_order($1, $2, 'new', 'cancelled', 'No stock')`, [USER_KITCHEN, order3.rows[0].order_id]);
    await expect(db.query(`select public.mark_paid($1, $2)`, [USER_OWNER, order3.rows[0].order_id])).rejects.toThrow(/BAD_MOVE/);
  });

  it('enforces booking confirm/decline for manager/owner only', async () => {
    const b1 = await db.query<{ id: string }>(
      `insert into public.bookings (cafe_id, guest_name, guest_phone, at, guests)
       values ($1, 'Riya', '9876543210', '2026-07-12T19:00:00+05:30', 4) returning id`,
      [CAFE_A]
    );
    const b2 = await db.query<{ id: string }>(
      `insert into public.bookings (cafe_id, guest_name, guest_phone, at, guests)
       values ($1, 'Amit', '9876543211', '2026-07-12T20:00:00+05:30', 2) returning id`,
      [CAFE_A]
    );

    await expect(db.query(`select public.set_booking_status($1, $2, 'confirmed')`, [USER_KITCHEN, b1.rows[0].id])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.set_booking_status($1, $2, 'confirmed')`, [USER_OTHER_OWNER, b1.rows[0].id])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.set_booking_status($1, $2, 'confirmed')`, [USER_INACTIVE, b1.rows[0].id])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.set_booking_status($1, $2, 'asked')`, [USER_MANAGER, b1.rows[0].id])).rejects.toThrow(/BAD_STATUS/);

    const r1 = await db.query<{ set_booking_status: string }>(
      `select public.set_booking_status($1, $2, 'confirmed')`,
      [USER_MANAGER, b1.rows[0].id]
    );
    expect(r1.rows[0].set_booking_status).toBe('confirmed');
    await expect(db.query(`select public.set_booking_status($1, $2, 'declined')`, [USER_OWNER, b1.rows[0].id])).rejects.toThrow(/ALREADY_DECIDED/);

    const r2 = await db.query<{ set_booking_status: string }>(
      `select public.set_booking_status($1, $2, 'declined')`,
      [USER_OWNER, b2.rows[0].id]
    );
    expect(r2.rows[0].set_booking_status).toBe('declined');
  });

  it('computes best_sellers for owner only and excludes cancelled orders', async () => {
    // Order for ITEM_2 (qty 3), non-cancelled
    await db.query(
      `select public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 5, '', '', '', '', '2026-07-12T11:00:00+05:30')`,
      [CAFE_A, '60000000-0000-4000-8000-000000000004', JSON.stringify([{ item: ITEM_2, variant: VAR_2, addons: [], qty: 3 }])]
    );

    await expect(
      db.query(`select * from public.best_sellers($1, $2, '2026-07-12', '2026-07-12', 10)`, [USER_KITCHEN, CAFE_A])
    ).rejects.toThrow(/NOT_ALLOWED/);
    await expect(
      db.query(`select * from public.best_sellers($1, $2, '2026-07-12', '2026-07-12', 10)`, [USER_MANAGER, CAFE_A])
    ).rejects.toThrow(/NOT_ALLOWED/);
    await expect(
      db.query(`select * from public.best_sellers($1, $2, '2026-07-12', '2026-07-12', 10)`, [USER_OTHER_OWNER, CAFE_A])
    ).rejects.toThrow(/NOT_ALLOWED/);

    const res = await db.query<{ item_id: string; name: string; qty: string; total: string }>(
      `select item_id, name, qty::text, total::text from public.best_sellers($1, $2, '2026-07-12', '2026-07-12', 10)`,
      [USER_OWNER, CAFE_A]
    );
    expect(res.rows).toEqual([
      { item_id: ITEM_2, name: 'Double Cheese', qty: '3', total: '38700' },
      { item_id: ITEM_1, name: 'Margherita', qty: '2', total: '19800' }, // order3 was cancelled, so 2 not 3
    ]);
  });

  it('respects weekly closing day in cafe_open, including overnight past-midnight shifts', async () => {
    // CAFE_B: opens 18:00, closes 02:00, closed_weekday = 1 (Monday)
    // 2026-07-12 is Sunday (dow=0), 2026-07-13 is Monday (dow=1), 2026-07-14 is Tuesday (dow=2)
    const checks: Array<[string, boolean]> = [
      ['2026-07-12T23:00:00+05:30', true],  // Sunday night shift
      ['2026-07-13T01:00:00+05:30', true],  // Monday 01:00 AM = tail of Sunday night shift
      ['2026-07-13T02:00:00+05:30', false], // Closed at 02:00
      ['2026-07-13T19:00:00+05:30', false], // Monday evening = weekly closing day
      ['2026-07-14T01:00:00+05:30', false], // Tuesday 01:00 AM = tail of Monday night (closed!)
      ['2026-07-14T19:00:00+05:30', true],  // Tuesday evening shift
    ];

    for (const [ts, expected] of checks) {
      const r = await db.query<{ open: boolean }>(
        `select public.cafe_open($1, $2::timestamptz) as open`,
        [CAFE_B, ts]
      );
      expect(r.rows[0].open, `timestamp ${ts}`).toBe(expected);
    }
  });

  it('revokes anon and authenticated execute privileges on new functions', async () => {
    const privs = await db.query<{ fn: string; role: string; can_exec: boolean }>(
      `select f as fn, r as role,
              has_function_privilege(r, f, 'EXECUTE') as can_exec
       from unnest(array[
         'public.mark_paid(uuid,uuid)',
         'public.set_booking_status(uuid,uuid,text)',
         'public.best_sellers(uuid,uuid,date,date,integer)',
         'public.cafe_open(uuid,timestamptz)'
       ]) f
       cross join unnest(array['anon','authenticated']) r`
    );
    for (const row of privs.rows) {
      expect(row.can_exec, `${row.role} on ${row.fn}`).toBe(false);
    }
  });
});
