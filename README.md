# Alandi Cafes

Multi-cafe ordering, kitchen operations, owner analytics, and read-only AI insights platform for **BOMBAY** and **Mauli Dessert** in Alandi, Pune.

## 1. Local Setup

1. Install dependencies (Node 22):
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):
   - `NEXT_PUBLIC_SITE_URL` (e.g. `http://localhost:3000` locally, your production URL on Vercel)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (server-only, never `NEXT_PUBLIC_`)
   - `RATE_SALT` (`openssl rand -base64 48`)
   - `CRON_SECRET` (`openssl rand -base64 48`)
   - Optional AI Assistant (owner-only): `AI_PROVIDER` (`gemini` or `openai`), `AI_MODEL`, `AI_API_KEY`
3. Run checks:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

## 2. Database Setup (Supabase)

1. In Supabase Dashboard → **Authentication → Providers**, disable **public sign-ups** (staff are invited only).
2. In Supabase Dashboard → **Authentication → URL Configuration**:
   - **Site URL:** `https://your-domain.vercel.app` (or `http://localhost:3000` locally)
   - **Redirect URLs:**
     - `https://your-domain.vercel.app/staff/auth/confirm`
     - `https://your-domain.vercel.app/staff/set-password`
     - `http://localhost:3000/staff/auth/confirm`
     - `http://localhost:3000/staff/set-password`
3. In Supabase Dashboard → **Authentication → Email Templates**:
   - **Invite user:** `{{ .SiteURL }}/staff/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/staff/set-password`
   - **Reset password:** `{{ .SiteURL }}/staff/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/staff/set-password`
4. In Supabase Dashboard → **Storage**, create a public bucket named `menu-photos`.
5. In Supabase Dashboard → **SQL Editor**, run the four migrations **in order**:
   1. `supabase/migrations/0001_init.sql`
   2. `supabase/migrations/0002_operations.sql`
   3. `supabase/migrations/0003_analytics_and_hardening.sql`
   4. `supabase/migrations/0004_menu_and_fixes.sql`
4. Seed cafes and initial menus (prices converted from rupees to paise; `taking_orders` stays `false`):
   ```bash
   npx tsx --env-file=.env.local scripts/seed.ts
   ```
5. Invite the first owner for each cafe (sends a Supabase email invite; no password is typed or printed):
   ```bash
   npx tsx --env-file=.env.local scripts/invite-owner.ts
   ```

## 3. Adding a New Cafe

1. Add a row to `public.cafes` (with `taking_orders = false`) and its menu to `supabase/menu.json`.
2. Add a theme file under `src/themes/<slug>.ts` and register it in `src/themes/index.ts`.
3. Add its photos under `public/menu/` (or upload via `/staff/<slug>/menu`).

## 4. Adding Staff

1. Sign in as **Owner** at `/staff/login`.
2. Open `/staff/<cafe>/team` and enter the staff member's name, email, and role (`kitchen`, `manager`, or `owner`).
3. Owners should enable two-step verification (TOTP) in Supabase Auth.

## 5. Vercel Deployment

* **Framework Preset:** Next.js
* **Install Command:** `npm ci`
* **Build Command:** `npm run build`
* **Environment Variables:** Enter all variables from `.env.example` in Vercel Project Settings (Production & Preview).
* **Cron:** `vercel.json` schedules `/api/cron/forget` daily (`0 21 * * *` UTC) using `CRON_SECRET`.

## 6. Backup & Restore

* **Backup:** Enable Supabase daily automated backups and take a manual `pg_dump` before launch:
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --file=backup-$(date +%F).dump
  ```
* **Restore (test on a staging project before launch):**
  ```bash
  pg_restore --dbname="$STAGING_DATABASE_URL" --no-owner --clean --if-exists backup-YYYY-MM-DD.dump
  ```

## 7. Launch Checklist

- [ ] Complete the owner checklist in `docs/SPEC.md` Section 1 (written permission, confirmed menus/prices/dietary flags, hours, weekly off, table count, delivery rules, UPI ID, FSSAI number, real dish photos).
- [ ] Confirm `taking_orders` is `false` for both cafes until ready to go live.
- [ ] Print signed table QR links from `/staff/<cafe>/settings`.

## 8. Emergency: Stop All Orders Immediately

1. **In the app (fastest):** Sign in as Owner → `/staff/<cafe>/settings` → toggle **Take orders** to **Off** → click **Save**.
2. **In Supabase SQL Editor (if app is unreachable):**
   ```sql
   update public.cafes set taking_orders = false;
   ```
   `place_order` checks `cafe_open()` on every request and immediately rejects new orders with `CLOSED`.
