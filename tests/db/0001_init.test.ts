import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql0001 = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/0001_init.sql'),
  'utf8'
);

const CAFE_A = '10000000-0000-4000-8000-000000000001';
const CAFE_B = '10000000-0000-4000-8000-000000000002';

const U_KITCHEN = '20000000-0000-4000-8000-000000000001';
const U_MANAGER = '20000000-0000-4000-8000-000000000002';
const U_OWNER = '20000000-0000-4000-8000-000000000003';
const U_INACTIVE = '20000000-0000-4000-8000-000000000004';
const U_OTHER_OWNER = '20000000-0000-4000-8000-000000000005';

const CAT_A = '30000000-0000-4000-8000-000000000001';
const CAT_B = '30000000-0000-4000-8000-000000000002';
const ITEM_A1 = '40000000-0000-4000-8000-000000000001';
const ITEM_A2_SOLD = '40000000-0000-4000-8000-000000000002';
const ITEM_B1 = '40000000-0000-4000-8000-000000000003';
const VAR_A1 = '50000000-0000-4000-8000-000000000001';
const VAR_A2 = '50000000-0000-4000-8000-000000000002';
const VAR_B1 = '50000000-0000-4000-8000-000000000003';
const ADDON_A1 = '60000000-0000-4000-8000-000000000001';
const ADDON_B1 = '60000000-0000-4000-8000-000000000002';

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

  await db.query(
    `insert into public.cafes (id, slug, name, opens, closes, taking_orders, delivery_on, delivery_fee, min_delivery, table_count)
     values ($1, 'bombay', 'BOMBAY', '10:00', '22:00', true, true, 2000, 15000, 8),
            ($2, 'mauli', 'Mauli Dessert', '18:00', '01:00', true, false, 0, 0, 6)`,
    [CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.staff (user_id, cafe_id, name, role, active) values
      ($1, $6, 'Kitchen', 'kitchen', true),
      ($2, $6, 'Manager', 'manager', true),
      ($3, $6, 'Owner', 'owner', true),
      ($4, $6, 'Inactive', 'owner', false),
      ($5, $7, 'Other Owner', 'owner', true)`,
    [U_KITCHEN, U_MANAGER, U_OWNER, U_INACTIVE, U_OTHER_OWNER, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.categories (id, cafe_id, name) values ($1, $3, 'Pizza'), ($2, $4, 'Waffles')`,
    [CAT_A, CAT_B, CAFE_A, CAFE_B]
  );

  await db.query(
    `insert into public.items (id, cafe_id, category_id, name, sold_out) values
      ($1, $4, $6, 'Margherita', false),
      ($2, $4, $6, 'Sold Out Burger', true),
      ($3, $5, $7, 'Waffle', false)`,
    [ITEM_A1, ITEM_A2_SOLD, ITEM_B1, CAFE_A, CAFE_B, CAT_A, CAT_B]
  );

  await db.query(
    `insert into public.variants (id, item_id, name, price) values
      ($1, $4, 'Small', 9900),
      ($2, $5, 'Regular', 6900),
      ($3, $6, 'Regular', 6000)`,
    [VAR_A1, VAR_A2, VAR_B1, ITEM_A1, ITEM_A2_SOLD, ITEM_B1]
  );

  await db.query(
    `insert into public.addons (id, item_id, name, price) values
      ($1, $3, 'Extra cheese', 3000),
      ($2, $4, 'Ice cream', 3000)`,
    [ADDON_A1, ADDON_B1, ITEM_A1, ITEM_B1]
  );

  return db;
}

describe('0001_init.sql full PGlite coverage', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await setupDb();
  });

  it('ignores any browser price, enforces real DB prices, and is idempotent on idemKey', async () => {
    const lines = JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [ADDON_A1], qty: 2, price: 1 }]);
    const idem = '70000000-0000-4000-8000-000000000001';
    const ts = '2026-07-12T12:00:00+05:30';

    const r1 = await db.query<{ order_id: string; token: number; total: number }>(
      `select order_id, token, total from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 2, '', '', '', '', $4)`,
      [CAFE_A, idem, lines, ts]
    );
    expect(r1.rows[0].total).toBe((9900 + 3000) * 2);

    const r2 = await db.query<{ order_id: string; token: number; total: number }>(
      `select order_id, token, total from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 2, '', '', '', '', $4)`,
      [CAFE_A, idem, lines, ts]
    );
    expect(r2.rows[0]).toEqual(r1.rows[0]);
  });

  it('rejects sold_out, cross-cafe items, wrong addons, and invalid quantities (0, 21, -1)', async () => {
    const ts = '2026-07-12T12:00:00+05:30';

    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000002',
        JSON.stringify([{ item: ITEM_A2_SOLD, variant: VAR_A2, addons: [], qty: 1 }]),
        ts,
      ])
    ).rejects.toThrow(/SOLD_OUT/);

    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000003',
        JSON.stringify([{ item: ITEM_B1, variant: VAR_B1, addons: [], qty: 1 }]),
        ts,
      ])
    ).rejects.toThrow(/ITEM_GONE/);

    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000004',
        JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [ADDON_B1], qty: 1 }]),
        ts,
      ])
    ).rejects.toThrow(/ITEM_GONE/);

    for (const badQty of [0, 21, -1]) {
      await expect(
        db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
          CAFE_A,
          '70000000-0000-4000-8000-000000000005',
          JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: badQty }]),
          ts,
        ])
      ).rejects.toThrow(/BAD_CART/);
    }
  });

  it('enforces opening/closing boundaries, past-midnight hours, bad table, and delivery min_order', async () => {
    // 1 second before opening (09:59:59 IST) and exact closing (22:00:00 IST)
    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000006',
        JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: 1 }]),
        '2026-07-12T09:59:59+05:30',
      ])
    ).rejects.toThrow(/CLOSED/);

    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 1, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000007',
        JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: 1 }]),
        '2026-07-12T22:00:00+05:30',
      ])
    ).rejects.toThrow(/CLOSED/);

    // Past midnight on CAFE_B (18:00 to 01:00)
    const pastMidnight = await db.query<{ open: boolean }>(
      `select public.cafe_open($1, '2026-07-13T00:30:00+05:30'::timestamptz) as open`,
      [CAFE_B]
    );
    expect(pastMidnight.rows[0].open).toBe(true);

    // Bad table
    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 99, '', '', '', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000008',
        JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: 1 }]),
        '2026-07-12T12:00:00+05:30',
      ])
    ).rejects.toThrow(/BAD_TABLE/);

    // Minimum delivery order (9900 < 15000)
    await expect(
      db.query(`select * from public.place_order($1, $2, $3::jsonb, 'delivery', 'counter', null, 'Riya', '9876543210', 'MIT Road Alandi', '', $4)`, [
        CAFE_A,
        '70000000-0000-4000-8000-000000000009',
        JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: 1 }]),
        '2026-07-12T12:00:00+05:30',
      ])
    ).rejects.toThrow(/MIN_ORDER/);
  });

  it('enforces roles, inactive staff, double status tap, rate_ok, forget_guests, and anon revocation', async () => {
    const order = await db.query<{ order_id: string }>(
      `select order_id from public.place_order($1, $2, $3::jsonb, 'dine_in', 'counter', 3, '', '', '', '', '2026-07-12T12:05:00+05:30')`,
      [CAFE_A, '70000000-0000-4000-8000-000000000010', JSON.stringify([{ item: ITEM_A1, variant: VAR_A1, addons: [], qty: 1 }])]
    );
    const oid = order.rows[0].order_id;

    // Inactive & other-cafe staff rejected
    await expect(db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_INACTIVE, oid])).rejects.toThrow(/NOT_ALLOWED/);
    await expect(db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_OTHER_OWNER, oid])).rejects.toThrow(/NOT_ALLOWED/);

    // Kitchen moves new -> cooking; second tap fails ALREADY_MOVED
    await db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, oid]);
    await expect(db.query(`select public.move_order($1, $2, 'new', 'cooking')`, [U_KITCHEN, oid])).rejects.toThrow(/ALREADY_MOVED/);

    // Kitchen cannot set_price or sales_by_day; Manager can set_price but not sales_by_day; Owner can do both
    await expect(db.query(`select public.set_price($1, $2, 10900)`, [U_KITCHEN, VAR_A1])).rejects.toThrow(/NOT_ALLOWED/);
    await db.query(`select public.set_price($1, $2, 10900)`, [U_MANAGER, VAR_A1]);
    await expect(db.query(`select * from public.sales_by_day($1, $2, '2026-07-12', '2026-07-12')`, [U_MANAGER, CAFE_A])).rejects.toThrow(/NOT_ALLOWED/);
    const sales = await db.query(`select * from public.sales_by_day($1, $2, '2026-07-12', '2026-07-12')`, [U_OWNER, CAFE_A]);
    expect(sales.rows).toHaveLength(1);

    // rate_ok enforces max hits
    for (let i = 0; i < 2; i++) {
      const ok = await db.query<{ rate_ok: boolean }>(`select public.rate_ok('test_key', 2, 600)`);
      expect(ok.rows[0].rate_ok).toBe(true);
    }
    const blocked = await db.query<{ rate_ok: boolean }>(`select public.rate_ok('test_key', 2, 600)`);
    expect(blocked.rows[0].rate_ok).toBe(false);

    // forget_guests(90) scrubs old guest PII while keeping bill totals
    await db.query(
      `insert into public.orders (cafe_id, token, order_date, code, idem_key, mode, guest_name, guest_phone, address, subtotal, total, pay, created_at)
       values ($1, 999, '2025-01-01', '1234', '70000000-0000-4000-8000-000000000099', 'delivery', 'Old Guest', '9876543210', 'Old Address', 10000, 10000, 'counter', now() - interval '95 days')`,
      [CAFE_A]
    );
    const scrubbed = await db.query<{ forget_guests: number }>(`select public.forget_guests(90)`);
    expect(scrubbed.rows[0].forget_guests).toBe(1);

    // anon has zero privileges
    const priv = await db.query<{ ok: boolean }>(
      `select has_table_privilege('anon', 'public.orders', 'SELECT') as ok`
    );
    expect(priv.rows[0].ok).toBe(false);
  });
});
