import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MIGRATIONS = [
  '0001_init.sql',
  '0002_operations.sql',
  '0003_analytics_and_hardening.sql',
  '0004_menu_and_fixes.sql',
  '0005_corrections.sql',
  '0006_whitelabel_branding.sql',
];

describe('0006_whitelabel_branding migration', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
    `);
    for (const file of MIGRATIONS) {
      const sql = fs.readFileSync(
        path.resolve(process.cwd(), 'supabase/migrations', file),
        'utf8'
      );
      await db.exec(sql);
    }
  });

  afterAll(async () => {
    await db.close();
  });

  it('adds branding columns with safe defaults and supports creating a third white-label bakery', async () => {
    const res = await db.query<{
      slug: string;
      theme: string;
      splash_variant: string;
      logo_url: string;
      primary_color: string;
      strip_labels: string[];
    }>(
      `insert into public.cafes
        (slug, name, tagline, theme, opens, closes, splash_variant, logo_url, primary_color, accent_color, strip_labels, marquee_items)
       values
        ('sunrise-bakery', 'Sunrise Bakery', 'Fresh cakes and puffs', 'mauli', '08:00', '22:00', 'pour', '/menu/disc_mauli.webp', '#4a1f12', '#c9470d', array['CAKES','PUFFS','PASTRY'], array['Black forest','Veg puff','Chocolate truffle'])
       returning slug, theme, splash_variant, logo_url, primary_color, strip_labels`
    );

    expect(res.rows[0]).toEqual({
      slug: 'sunrise-bakery',
      theme: 'mauli',
      splash_variant: 'pour',
      logo_url: '/menu/disc_mauli.webp',
      primary_color: '#4a1f12',
      strip_labels: ['CAKES', 'PUFFS', 'PASTRY'],
    });
  });

  it('rejects unsupported splash_variant values', async () => {
    await expect(
      db.query(
        `insert into public.cafes (slug, name, opens, closes, splash_variant)
         values ('bad-splash', 'Bad Splash', '09:00', '21:00', 'explode')`
      )
    ).rejects.toThrow();
  });
});
