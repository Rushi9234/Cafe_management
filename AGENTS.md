# Alandi Cafes: project rules

One ordering platform for many cafes. First two: BOMBAY (sandwich, burger, pizza) and Mauli Dessert (waffles, bowls).
Before any task read `docs/ARCHITECTURE.md` and `docs/SPEC.md`. The approved design is `prototype/index.html`: open it and copy it, do not redesign it.

## Stack (ask before adding anything else)
Next.js 16 App Router, TypeScript strict, Tailwind CSS 4, Supabase (Postgres, Auth, Storage), zod, sharp, server-only, Vitest, PGlite (test only), Playwright (test only).
Motion uses CSS and small hooks. No animation library.

## Never break these
1. The browser never sends a price, total, status, cafe ID for staff work, or role. The server and database decide.
2. Orders are created only by `place_order`. Status changes only by `move_order` or `guest_cancel`. Prices only by `set_price`. Stock only by `set_sold_out`.
3. Every staff page, action and route calls `requireStaff(cafeSlug, minRole)` itself. `proxy.ts` is only for convenience redirects.
4. The browser never reads or writes tables. `SUPABASE_SECRET_KEY` is used only in files that start with `import 'server-only'`, and never gets a `NEXT_PUBLIC_` name.
5. A guest sees an order only with its `track_key`. Never accept an order ID or token number for this.
6. "UPI" never marks an order paid by itself. A staff member does, or a verified payment webhook in a later phase.
7. If a required environment variable is missing, the real app stops with a clear error: no fallback secret, no automatic demo mode, no default password. A separate `/demo` route is always available alongside the live app (unless `DEMO_ENABLED=false`), runs strictly in the browser without touching Supabase, is never imported by real server code, and its demo credentials (`0` / `123456` and `admin` / `admin123`) are never accepted on `/staff/login`.
8. Never edit a migration that has been run. Add a new numbered file.
9. No secret, PIN, phone number or address in logs, git, error messages, URLs or screenshots.
10. Do not invent business facts. No fake reviews, ratings, FSSAI numbers, awards or opening hours. Missing facts stay as an owner to-do.

## Lessons from the mess project (do not repeat)
- It silently ran in demo mode with a public login when keys were missing. Rule 7 stops this.
- The session key was derived from a project ID when no secret was set. Rule 7 stops this.
- Home folder files (`.gemini`, `.config`, `.env.local`) entered git history. Work only inside the project folder, write `.gitignore` before the first commit, and check `git status` before every commit.
- Many phases were built in one go, so tests stayed thin. Do one phase at a time.

## Code habits
- In Next.js 16 `cookies()`, `headers()`, `params` and `searchParams` are async, and the file is `proxy.ts`, not `middleware.ts`.
- Business logic lives in `src/server/`. Actions and routes only check access, validate with zod, call it and map errors.
- Money is an integer in paise everywhere. Format only when showing it.
- Time rules use Asia/Kolkata. Never use `toISOString()` for today's date.
- Every visible label goes through `t()` and exists in `en`, `hi` and `mr`. Item names, notes and addresses are shown exactly as typed, always escaped.
- Buttons at least 44px high, inputs 16px text, visible focus, alt text, no sideways scroll at 360px, `prefers-reduced-motion` respected.
- Images through `next/image` with fixed sizes. Only the hero image loads with priority.

## How to work
- Show a short plan, then do only the requested phase.
- Before saying "done", run lint, `tsc --noEmit`, unit tests, database tests and build, then check the pages at 360px and 1280px.
- Report real output. List anything that failed, was skipped or was not tested. Never weaken or delete a test to make it pass.
- One commit per phase. Do not push or deploy unless I ask.
