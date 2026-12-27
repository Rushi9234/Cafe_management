# Prompt 8: Continue on a new laptop and finish

You are the senior engineer on this project. It was built on another machine, which hit its usage limit. This is a fresh clone on a new laptop. Nothing from the old machine or its chats is available, so everything you need is in this repo and in this file.

- Repo: https://github.com/Rushi9234/Cafe_management (public, branch `main`)
- Live site: https://cafe-management-kohl.vercel.app/ (Vercel deploys `main` automatically)
- Last commit from the old machine: `7fb7b4f`

Read AGENTS.md, docs/ARCHITECTURE.md, docs/SPEC.md, PROGRESS.md and README.md before changing anything.

## Rules

- Do parts 0 to 6 in order. After each part run lint, typecheck, unit tests, build and browser tests. Then commit, pull with rebase, push without force, and wait for the green tick on GitHub Actions. Continue without waiting for me.
- Never edit migrations 0001 to 0004. New database work goes in `0005_corrections.sql`, ending with the same grants and revokes.
- Never remove, skip or weaken a test. Each fix needs a test that fails before the fix.
- The repo is public. Never commit keys, passwords, `.env.local`, real orders or guest details. Never ask me for a key in this chat. If GitHub needs a login, let me sign in through the browser window.
- `admin123` works only in `/demo/admin`. It must never work at `/staff/login`.
- Do not turn on ordering for a real cafe. Do not change Vercel or Supabase settings.
- Do not rebuild what already works. Do not upgrade packages unless a fix needs it.
- All new text in English, Hindi and Marathi. Every screen must work at 360px and 1280px.
- Say plainly what you could not test.

## So we never lose our place again

Save this file as `docs/FINISH-PLAN.md`. Create `docs/HANDOFF.md` and update it in every commit: last finished part, what is half done, the next exact step, and known problems. If you are near a usage limit, stop at a safe point, commit only working code, update the handoff and push.

---

## Part 0: Check the new laptop

1. Show the operating system, `node -v` (must be 22), `npm -v` and `git -v`. If Node is not 22, stop and tell me what to install.
2. Check that `git remote -v` shows the repo above, that you are on `main`, and that nothing is uncommitted.
3. Create `.env.local` with only these two lines, and confirm git ignores it:
   ```
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   DEMO_ENABLED=true
   ```
4. Run `npm ci`, then `npx playwright install chromium`, then all checks. Do not fix anything yet. Report the results. The expected result is 70 passing unit and database tests.
5. Check whether GitHub Actions passed on `7fb7b4f`. The last report did not confirm it.

## Part 1: Make the project work on any computer

1. `playwright.config.ts` starts the server with `DEMO_ENABLED=true ... npm run start`. That syntax fails on Windows. Move the variables to the `webServer.env` option.
2. `tests/e2e/demo.spec.ts` has a hardcoded `/home/antigravity/...` screenshot folder. Use a git-ignored folder inside the project.
3. Add `.gitattributes` so text files always use LF line endings, and keep images as binary. Do not create a commit that changes every file.
4. Stop tracking `tsconfig.tsbuildinfo` and ignore it.
5. Add `.nvmrc` with 22, and `engines` for Node 22 in package.json.
6. Check all scripts and tests for other Linux-only commands or paths.

## Part 2: Fix real faults found in review

These were confirmed by running all four migrations together on a test Postgres. Existing tests missed them because they use mock data.

1. **The real sales page always fails.** `sales_paid_summary` in 0004 uses `orders.cancelled_at`, which does not exist. Postgres answers `column o.cancelled_at does not exist`. Replace the function in 0005, using `status <> 'cancelled'` and `order_date` like the other reports.
2. **Real suggestions always fail.** `src/server/suggestions.ts` reads `cooking_at`, `cancelled_at` and `order_items.item_name`. The real names are `cooking_started_at`, the `status` column, and `name`.
3. **Suggestions can be wrong for a busy cafe.** The query asks for up to 2000 rows, but Supabase returns 1000 by default. Calculate in the database, or read every page. Check the Excel Orders sheet and all other lists for the same problem.
4. **The pickup code can be skipped.** `handover_order` checks the code, but the old `move_order` still lets kitchen staff move a pickup or delivery order from ready to done without it. In 0005, make `move_order` refuse that step for pickup and delivery.
5. **A missing code can pass.** In `handover_order`, a null `p_code` makes the comparison null, so it is not refused. Treat null as wrong.
6. **A category cannot be deleted if it ever held a deleted dish.** The database gives a foreign key error. Handle it so old orders, reports and Restore keep working, and show a clear message.
7. **Two people editing the same dish.** The conflict check runs before the save, not inside it, and `p_expected_updated_at` is never used. Make the check part of the same database transaction.

Then add the test that would have caught these: apply all migrations to PGlite, call **every** database function the app uses with valid input, and check that every table and column named in `src/server` queries exists.

## Part 3: The live site must not crash

The home page, `/bombay` and `/mauli` show "This page couldn't load" on Vercel because `NEXT_PUBLIC_SITE_URL` is missing. I will add it, but one missing setting should not break public pages.

1. When it is not set on Vercel, use Vercel's own `VERCEL_PROJECT_PRODUCTION_URL`. Secrets still get no fallback, and missing Supabase keys must still fail clearly.
2. If only some Supabase variables are set, show a clear message in the server log naming what is missing, never its value.
3. Add friendly error and not-found pages in three languages, with Try again and Home.
4. When `DEMO_ENABLED=true`, show a clear "Try the demo" button on the home page.
5. `/staff/login` without Supabase must show "Staff sign-in is not set up yet", not a crash.

## Part 4: Make the demo good enough to show a cafe owner

The demo works, but the guest side is a separate, much simpler page than the real one, and it hides the best features.

**Guest side, `/demo`**

1. Use the real guest screens from `CafeShowcase` through a small data interface, so the demo has the same splash, hero, animations and design. Remove the separate simple page once the shared one passes. The real pages must not change, and must never import demo code.
2. These must work: search, filters, choosing a size, add-ons, changing quantity, removing from cart, note, dine in, pickup, delivery, booking, live tracking, cancel. Today the demo always adds the first size and has no add-ons.
3. Fill in "Demo Guest" and a sample phone number that is clearly invalid for calling and is accepted only in the demo.
4. At least 16 sample dishes, several with sizes and add-ons, using photos already in the repo.
5. Use only the invented "Demo Cafe". Rename "Bombay Veggie Burger". Remove `democafe@upi`, because it could belong to a real person. Show "UPI payment is off in the demo".

**Admin side, `/demo/admin`**

6. Open on the live board with waiting, cooking and ready orders. Today it opens on a long list of old finished orders with nothing waiting. Put finished orders under History.
7. Use the same order steps as the real app: new, cooking, ready, done. Remove the extra "accepted" step.
8. About 60 days of data with a believable number of orders, roughly 15 to 40 a day, with busier weekends and evenings. The last month now has only about 54 orders. Every dish needs some sales. Keep browser storage small and the page fast on a cheap phone.
9. Never show raw words such as `dine_in`. Translate them.
10. On a phone, the menu list must appear first, with "Add dish" opening a sheet. Keep the tabs on one row that scrolls sideways.
11. Settings and team should look like the real ones. Team is view only.
12. Add ready-made question buttons under "Ask your data".
13. An order placed as guest must appear on the admin board in another tab, then change the graphs, totals, CSV and Excel.

## Part 5: Browser tests that prove it

The current test does not cover menu changes, sizes, add-ons, delivery, reset or the Excel contents, and the 1280px test only opens pages. Add, at 360px and 1280px:

1. Order with a chosen size and add-on. Check the price.
2. Delivery and dine-in orders, cancel, and a booking.
3. A wrong pickup code is refused. The right one works.
4. Add a dish with a photo, see it as guest, change its price, order at the new price, delete, undo.
5. Sold out stops ordering.
6. The sales total rises by exactly the new order. Open the Excel file and compare it with the page.
7. A second tab updates. Reset restores the start.
8. Home, `/bombay` and `/mauli` open without errors.
9. Turn the colour contrast check back on and fix what it finds.
10. No console errors, failed requests or outside requests.

## Part 6: Finish

1. Check docs/ABUSE-CASES.md and docs/FINAL-REVIEW.md against the code. Correct any claim that is not true. Fix the unused line in `src/app/[cafe]/page.tsx`.
2. Update README.md for five migrations, with setup steps for Windows and Mac.
3. Run `npm audit` and search the full git history for secrets.
4. After the last push and green tick, open the live site and check `/`, `/bombay`, `/mauli`, `/demo`, `/demo/admin` and `/staff/login`. If Vercel is still showing an old version, say so.

Final report, short:

- a table of parts with commit, tests and GitHub Actions result
- a table of the live pages with the result you actually saw
- 360px screenshots: home, demo menu, dish sheet, cart, tracking, order board, menu editor, sales, suggestions
- the full text of 0005
- what is not tested with a real Supabase project
- anything I must do myself
