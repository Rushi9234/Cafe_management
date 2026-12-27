# Architecture

## 1. Shape
```
Guest phone ──┐
Kitchen tab ──┼─> Next.js on Vercel ──> src/server ──> Postgres functions (all rules)
Owner phone ──┘        │                     └───────> Storage (menu photos)
                       └─ Supabase Auth (staff only)
```
The browser never talks to the database. The database is the final judge for prices, hours, stock and roles, so a bug in a page cannot create a wrong order.

## 2. Addresses
| Path | Who |
|---|---|
| `/` | List of cafes |
| `/[cafe]` | Menu, search, cart |
| `/[cafe]?table=4` | From the QR on table 4, table filled in |
| `/[cafe]/order/[trackKey]` | Live order status, `noindex` |
| `/staff/login` | Staff sign-in |
| `/staff/[cafe]/orders`, `/stock` | Kitchen, manager, owner |
| `/staff/[cafe]/menu`, `/bookings` | Manager, owner |
| `/staff/[cafe]/sales`, `/team`, `/settings` | Owner |

## 3. Folders
```
src/app/(guest)/page.tsx  [cafe]/  [cafe]/order/[trackKey]/
src/app/staff/login/  staff/[cafe]/{orders,stock,menu,bookings,sales,team,settings}/
src/app/api/v1/order/[trackKey]/route.ts      status for polling
src/app/api/v1/staff/[cafe]/board/route.ts    kitchen board for polling
src/app/api/cron/forget/route.ts              daily clean-up, checks CRON_SECRET
src/components/{ui,motion,guest,staff}/
src/themes/bombay.ts  mauli.ts                colours, fonts, hero, splash, drip
src/server/   env.ts db.ts auth.ts menu.ts orders.ts bookings.ts photos.ts reports.ts rate.ts audit.ts
src/lib/      money.ts dates.ts i18n.ts schemas.ts errors.ts cart.ts
messages/  supabase/migrations/  scripts/seed.ts  tests/{unit,db,e2e}/
```
A new cafe = one row in `cafes`, its menu, one theme file and one photo folder. No page is copied.

## 4. Data
See `supabase/migrations/0001_init.sql`. It has been tested. Do not rewrite it.
| Table | Purpose |
|---|---|
| cafes | Hours, switches, fees, daily token counter |
| staff | User, cafe, role. The same person can work in two cafes |
| categories, items, variants, addons | Menu. Every item has at least one variant, which holds the price |
| orders, order_items | Names and prices are copied, so old bills never change |
| bookings, audit_log, rate_hits | Requests, who changed what, limits |

## 5. Placing an order
1. The cart lives in the browser as item, variant, add-on IDs and quantity. Prices there are only for display.
2. The page makes one `idemKey` (UUID) when the cart opens and keeps it until an order succeeds.
3. The action validates with zod, checks `rate_ok`, then calls `place_order`.
4. The database locks the cafe row, checks hours, stock, table and minimum, adds up the price, gives the next token and saves once. A double tap or a retry returns the same order.
5. The guest goes to `/order/[trackKey]`. If the total changed since they saw the cart, show the new price before placing.

| Database error | Guest sees |
|---|---|
| CLOSED | The cafe is not taking orders right now |
| SOLD_OUT | Name of the item, with a remove button |
| ITEM_GONE | The menu changed, cart refreshed |
| MIN_ORDER | How much more to add |
| BAD_TABLE, BAD_GUEST, BAD_ADDRESS | Message beside that field |
| Anything else | A plain "Try again", with an error ID in the log |

## 6. Live updates
Poll every 5 seconds on the kitchen board and every 8 seconds on the guest page, only while the tab is visible. Send an `ETag` so nothing is sent when nothing changed. A new order plays a sound after the staff member has tapped "Turn on sound". Show "Offline, last updated 7:42 PM" when a poll fails.

## 7. Authority
| Action | Kitchen | Manager | Owner |
|---|---|---|---|
| See and move orders, cancel with a reason | Yes | Yes | Yes |
| Mark sold out | Yes | Yes | Yes |
| Mark paid | No | Yes | Yes |
| Menu, prices, photos, bookings | No | Yes | Yes |
| Sales, team, settings, change log | No | No | Yes |

- The role is read from `staff` on every request, never from the login token. Turning a person off works at once.
- An owner cannot remove or demote the last active owner of a cafe.
- Staff of one cafe get "not found" for another cafe.
- Every change by staff writes to `audit_log` without guest details.

## 8. Security checklist
| Risk | Control |
|---|---|
| Changed price or quantity | `place_order` recalculates, quantity 1 to 20, at most 30 lines |
| Fake orders | `rate_ok`: 5 orders per 10 minutes and 30 per day per network address, hashed with `RATE_SALT`. Staff must accept before cooking |
| Guessing orders | Random UUID `track_key`, no lookup by token or phone |
| Stolen staff login | Supabase Auth, 12-character minimum, 5 tries in 15 minutes, optional two-step code for owners. Public sign-up is turned off |
| Script injection | React escaping, no raw HTML, strict Content-Security-Policy with nonces |
| Cross-site requests | Server Actions, SameSite cookies, origin check on route handlers |
| Bad uploads | Manager or owner only, 5 MB, real type checked, re-encoded to WebP by sharp, random file name, location data removed |
| Clickjacking and sniffing | `frame-ancestors 'none'`, `nosniff`, strict referrer policy, HSTS |
| Leaked keys | `env.ts` checks at start, scan the client bundle in tests |
| CSV formulas | Put an apostrophe before cells that start with `=`, `+`, `-` or `@` |
| Guest privacy | Ask only name and phone for pickup, plus address for delivery. Nothing for dine-in. `forget_guests(90)` runs daily |
| Data loss | Database backup before launch and a tested restore |

## 9. Payments
Launch with "Pay at counter" and "UPI" shown as a QR for the exact amount, with staff marking it paid. Online payment is a later phase with a provider, a server-made order and a verified webhook. Never trust a "payment success" message from the browser.

## 10. Speed targets
Menu page: largest image under 2.5 seconds on slow 4G, first-load script under 180 KB compressed, layout shift under 0.1. The menu is cached per cafe and refreshed when staff change it. Stock and hours are checked again by the database when ordering.

## 11. Recorded Decisions
- **Environment:** In Phase 1, only `NEXT_PUBLIC_SITE_URL` is required. All other variables in `.env.example` become required in Phase 2. Still no fallback secrets and no automatic demo mode.
- **Security and caching:** Pages use a CSP nonce, so HTML renders per request. Cache the menu data per cafe, not the page HTML.
- **Order limits:** Enforce 5 orders per 10 minutes per browser (via a random `httpOnly` cookie) and 60 orders per 10 minutes per network (for shared college Wi-Fi), using a separate `rate_ok` key for each limit.
- **Phone normalization:** Accept spaces, a leading `0`, and `+91` in phone inputs, then normalize and save exactly 10 digits.
- **Migrations:** Do not modify `0001_init.sql`. Any missing database functions (e.g., `mark_paid`, `best_sellers`, booking confirmation) go into `0002_*.sql` during Phase 2.

