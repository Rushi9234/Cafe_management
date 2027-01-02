# Alandi Cafes — Production Deployment & Client Onboarding Guide

This platform runs **one clean codebase** with strict separation between:

- **Production routes** (`/`, `/[cafe]`, `/[cafe]/cart`, `/[cafe]/orders`, `/[cafe]/order/[trackKey]`, `/staff/*`) backed by **Supabase Postgres + Auth + Storage**.
- **Browser-only Demo Showcase** (`/demo/cafes`, `/demo`, `/demo/admin`) gated by `DEMO_ENABLED=true`. It **never** reads or writes Supabase, and its `admin` / `admin123` login is **never** accepted on real `/staff/login`.

---

## 1. Set Up Live Supabase (One-Time)

1. Create a new Supabase project in the **Mumbai (`ap-south-1`)** region.
2. In **Authentication → Providers → Email**, turn **off** public sign-ups (`Enable Email Signup = OFF`) so only invited staff can access `/staff/*`.
3. Apply migrations in order (`0001` through `0006`):
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_operations.sql`
   - `supabase/migrations/0003_analytics_and_hardening.sql`
   - `supabase/migrations/0004_menu_and_fixes.sql`
   - `supabase/migrations/0005_corrections.sql`
   - `supabase/migrations/0006_whitelabel_branding.sql`
4. Create a **public** Storage bucket named `menu-photos` (uploads are strictly server-only via `sharp` WebP sanitization in `src/server/photos.ts`).
5. Copy these project values into `.env.local` (locally) and Vercel Project Settings (production):
   ```env
   NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon-or-publishable-key>
   SUPABASE_SECRET_KEY=<service-role-secret-key>
   RATE_SALT=<48-byte-random-base64>
   CRON_SECRET=<48-byte-random-base64>
   DEMO_ENABLED=true
   ```
   - Generate secrets with: `openssl rand -base64 48`
   - **Never** commit `.env.local` or add `NEXT_PUBLIC_` to `SUPABASE_SECRET_KEY`.

---

## 2. Seed Initial Cafes & Invite Owners

```bash
# Seed BOMBAY and Mauli Dessert menus (all prices converted rupees -> paise)
npx tsx scripts/seed.ts

# Invite each cafe owner by email
npx tsx scripts/invite-owner.ts
```

---

## 3. Deploy to Vercel

- **Sales Showcase Deployment** (e.g. `cafes.vercel.app`):
  - Set `DEMO_ENABLED=true`.
  - A floating **Try the demo** button appears in the bottom-right corner of `/`, opening `/demo/cafes` with **BOMBAY** and **Mauli Dessert** previews + browser-only Demo Admin (`admin` / `admin123`).
- **Dedicated Single-Client Production Deployment** (optional):
  - Set `DEMO_ENABLED=false`.
  - All `/demo*` routes return `404` automatically.

---

## 4. Onboarding a New Paying Cafe or Bakery (5 Minutes)

1. Run the interactive white-label onboarding script:
   ```bash
   npx tsx scripts/create-cafe.ts
   ```
   Choose the cafe `slug`, display name, tagline, theme preset (`bombay` dark or `mauli` light), hours, table count, optional custom hex colors, and hero badge labels.
2. Invite the owner:
   ```bash
   npx tsx scripts/invite-owner.ts
   ```
3. The owner signs in at `/staff/login`, adds their menu items & dish photos under **Prices and photos**, reviews **Team / Settings**, prints table QR codes, and turns on **Take orders**.
