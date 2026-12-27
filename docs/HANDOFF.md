# Handoff Log

- **Last finished part:** Part 1 — Make the project work on any computer (Part 0 baseline checks completed first)
- **What is half done:** Nothing
- **Next exact step:** Part 2 — Fix real database/server faults in `supabase/migrations/0005_corrections.sql`, `src/server/suggestions.ts`, `src/server/staff-menu.ts`, etc., and add full PGlite schema/RPC verification tests
- **Known problems:**
  - Real faults listed in `docs/FINISH-PLAN.md` Part 2 (`sales_paid_summary`, `suggestions.ts`, pagination limits, `move_order` pickup/delivery bypass, null `p_code` in `handover_order`, `delete_category` FK with deleted dishes, `save_menu_item` conflict check) are not fixed yet and will be resolved in Part 2.
  - On Windows inside a restricted AppContainer sandbox, `next build` (Turbopack) fails creating `.next/node_modules/sharp-*` NTFS junctions with `Access is denied (os error 5)`, so `next build` and Playwright tests that rely on `.next` run outside the sandbox when needed.
