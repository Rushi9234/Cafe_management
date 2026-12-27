# Final Security & Quality Review (Prompt 6)

## 1. AGENTS.md & ARCHITECTURE.md §8 Enforcement Matrix

| Rule / Control | Enforcing File & Line | Proving Test |
|---|---|---|
| Never trust browser price/total/status/cafeId/role | [0001_init.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0001_init.sql#L100-L147), [schemas.ts](file:///home/antigravity/alandi-cafes/src/lib/schemas.ts#L31-L40) | [0001_init.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0001_init.test.ts), [abuse-cases.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/abuse-cases.test.ts) |
| Orders only by `place_order`; status by `move_order`/`guest_cancel`; price by `set_price`; stock by `set_sold_out` | [0001_init.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0001_init.sql#L100-L191), [0003_analytics_and_hardening.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0003_analytics_and_hardening.sql#L13-L66) | [0001_init.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0001_init.test.ts), [0003_analytics_and_hardening.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0003_analytics_and_hardening.test.ts) |
| Every staff page/action/route calls `requireStaff` | [auth.ts](file:///home/antigravity/alandi-cafes/src/server/auth.ts#L31-L82), [staff-page.ts](file:///home/antigravity/alandi-cafes/src/server/staff-page.ts#L12-L34) | [errors-auth.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/errors-auth.test.ts), [photos-staff.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/photos-staff.test.ts) |
| No browser DB access; `SUPABASE_SECRET_KEY` server-only | [0001_init.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0001_init.sql#L214-L222), [db.ts](file:///home/antigravity/alandi-cafes/src/server/db.ts#L1-L24) | [0001_init.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0001_init.test.ts), `.next/static/` scan (0 hits) |
| Guest sees order only via UUID `track_key` | [orders.ts](file:///home/antigravity/alandi-cafes/src/server/orders.ts#L102-L109) | [cart-order.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/cart-order.test.ts), [abuse-cases.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/abuse-cases.test.ts) |
| "UPI" never auto-marks paid; staff marks paid | [0002_operations.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0002_operations.sql#L38-L67) | [0002_operations.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0002_operations.test.ts) |
| Missing required env vars fail fast with name; no fallbacks | [env.ts](file:///home/antigravity/alandi-cafes/src/server/env.ts#L41-L57) | [env.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/env.test.ts), [errors-auth.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/errors-auth.test.ts) |
| Never edit run migrations; add numbered files | `0001_init.sql`, `0002_operations.sql`, `0003_analytics_and_hardening.sql` | All 3 PGlite suites pass sequentially |
| Rate limit (`5/10m` browser + `60/10m` network) | [orders.ts](file:///home/antigravity/alandi-cafes/src/server/orders.ts#L28-L30), [rate.ts](file:///home/antigravity/alandi-cafes/src/server/rate.ts#L12-L29) | [cart-order.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/cart-order.test.ts), [abuse-cases.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/abuse-cases.test.ts) |
| CSP nonces, `frame-ancestors 'none'`, `nosniff`, HSTS | [proxy.ts](file:///home/antigravity/alandi-cafes/src/proxy.ts#L12-L43) | Verified via `next build` (`ƒ Proxy`) & browser check |
| Safe uploads (5MB, magic-byte check, sharp WebP, EXIF stripped) | [photos.ts](file:///home/antigravity/alandi-cafes/src/server/photos.ts#L10-L35) | [photos-staff.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/photos-staff.test.ts) |
| CSV formula escaping | [csv.ts](file:///home/antigravity/alandi-cafes/src/lib/csv.ts#L1-L7) | [csv-qr.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/csv-qr.test.ts) |
| Guest privacy (`forget_guests(90)`) & cron secret | [0001_init.sql](file:///home/antigravity/alandi-cafes/supabase/migrations/0001_init.sql#L203-L211), [route.ts](file:///home/antigravity/alandi-cafes/src/app/api/cron/forget/route.ts#L6-L18) | [0001_init.test.ts](file:///home/antigravity/alandi-cafes/tests/db/0001_init.test.ts) |
| AI Assistant read-only, no PII, no raw digits, 30/day | [assistant.ts](file:///home/antigravity/alandi-cafes/src/server/assistant.ts#L45-L56) | [assistant.test.ts](file:///home/antigravity/alandi-cafes/tests/unit/assistant.test.ts) |

## 2. Client Bundle & Git History Scan
* **`.next/static/` secret scan:** 0 secret references found.
* **Client JS gzipped size:** `234,835` bytes total across all `.next/static/chunks/*.js` (all routes combined).
* **Git history:** 0 `.env*` (except `.env.example`), `.gemini`, `.config`, `node_modules`, or `.next` files in history.

## 3. Sample Prices, Stock Photos & Missing Owner Facts Still Remaining
* **BOMBAY:** All menu items and prices in `supabase/menu.json` are samples; opening/closing hours missing.
* **Mauli Dessert:** Bowl prices need owner confirmation; add-on prices are samples; closing time missing.
* **Both cafes:** Written owner permission, pure veg/Jain/egg/nuts/milk flags (currently `NULL` / `"Ask the cafe"`), weekly closing day, table count, delivery area/fee/min order, UPI ID, FSSAI number, and all 36 dish photos (currently Unsplash stock placeholders).
