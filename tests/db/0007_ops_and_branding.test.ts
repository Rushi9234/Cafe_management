import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

const MIGRATIONS = [
  '0001_init.sql',
  '0002_operations.sql',
  '0003_analytics_and_hardening.sql',
  '0004_menu_and_fixes.sql',
  '0005_corrections.sql',
  '0006_whitelabel_branding.sql',
  '0007_ops_and_branding.sql',
];

async function createDbWithAllMigrations() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
  `);
  for (const file of MIGRATIONS) {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'supabase', 'migrations', file),
      'utf8'
    );
    await db.exec(sql);
  }
  return db;
}

describe('0007_ops_and_branding.sql', () => {
  it('adds storefront branding, map coordinate, and special banner columns with safe defaults', async () => {
    const db = await createDbWithAllMigrations();
    try {
      await db.exec(`
        insert into public.cafes (slug, name, tagline, theme, opens, closes, address, phone)
        values ('testcafe', 'Test Cafe', 'Fresh brews', 'bombay', '09:00', '22:00', 'Alandi, Pune', '9876543210');
      `);
      const res = await db.query<{
        instagram_url: string;
        map_lat: number | null;
        map_lng: number | null;
        special_banner_enabled: boolean;
        special_banner_text: string;
      }>(`
        select instagram_url, map_lat, map_lng, special_banner_enabled, special_banner_text
        from public.cafes
        where slug = 'testcafe';
      `);
      expect(res.rows[0]).toEqual({
        instagram_url: '',
        map_lat: null,
        map_lng: null,
        special_banner_enabled: false,
        special_banner_text: '',
      });
    } finally {
      await db.close();
    }
  });

  it('rejects out-of-range latitude/longitude and accepts valid coordinates', async () => {
    const db = await createDbWithAllMigrations();
    try {
      await db.exec(`
        insert into public.cafes (slug, name, tagline, theme, opens, closes, address, phone)
        values ('geo-cafe', 'Geo Cafe', 'Fresh', 'bombay', '09:00', '22:00', 'Alandi', '9876543210');
      `);

      await expect(
        db.exec(`update public.cafes set map_lat = 95 where slug = 'geo-cafe';`)
      ).rejects.toThrow();

      await expect(
        db.exec(`update public.cafes set map_lng = -190 where slug = 'geo-cafe';`)
      ).rejects.toThrow();

      await db.exec(`
        update public.cafes
        set map_lat = 18.6771,
            map_lng = 73.8984,
            instagram_url = 'https://instagram.com/alandicafe',
            special_banner_enabled = true,
            special_banner_text = 'Monsoon Chai Combo ₹49'
        where slug = 'geo-cafe';
      `);

      const res = await db.query<{
        map_lat: number;
        map_lng: number;
        instagram_url: string;
        special_banner_enabled: boolean;
        special_banner_text: string;
      }>(`
        select map_lat, map_lng, instagram_url, special_banner_enabled, special_banner_text
        from public.cafes
        where slug = 'geo-cafe';
      `);
      expect(res.rows[0].map_lat).toBeCloseTo(18.6771, 4);
      expect(res.rows[0].map_lng).toBeCloseTo(73.8984, 4);
      expect(res.rows[0].instagram_url).toBe('https://instagram.com/alandicafe');
      expect(res.rows[0].special_banner_enabled).toBe(true);
      expect(res.rows[0].special_banner_text).toBe('Monsoon Chai Combo ₹49');
    } finally {
      await db.close();
    }
  });
});
