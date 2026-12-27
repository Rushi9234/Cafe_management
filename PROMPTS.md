# Antigravity prompts

Send one prompt at a time in the same project. Do not send the next until "You check" passes.

## Prompt 0: Place the files

```
I attached the project files separately. Create a folder alandi-cafes in the workspace and work only inside it. It must not be your home folder. Copy the files with these exact paths and do not change their content. Uploaded names may have extra text like "_(1)" or ".txt", so remove it.

AGENTS.md                      -> AGENTS.md
PROMPTS.md                     -> PROMPTS.md
ARCHITECTURE.md                -> docs/ARCHITECTURE.md
SPEC.md                        -> docs/SPEC.md
0001_init.sql                  -> supabase/migrations/0001_init.sql
menu.json                      -> supabase/menu.json
messages.json                  -> messages/messages.json
env.example.txt                -> .env.example
Alandi-Cafes-Prototype.html    -> prototype/index.html

The food photos are inside the prototype. Extract them with this script, run once with Node:

const fs=require('fs');const line=fs.readFileSync('prototype/index.html','utf8').split('\n').find(l=>l.startsWith('const PH='));const PH=JSON.parse(line.slice(9).replace(/;\s*$/,''));fs.mkdirSync('public/menu',{recursive:true});for(const[k,v]of Object.entries(PH))fs.writeFileSync('public/menu/'+k+'.webp',Buffer.from(v.split(',')[1],'base64'));console.log(Object.keys(PH).length+' photos');

Then write .gitignore (node_modules, .next, .env*, except .env.example, test output, editor and agent folders), run git init inside alandi-cafes, list all tracked files, and read AGENTS.md, docs/ARCHITECTURE.md and docs/SPEC.md fully.

Reply with: the file list, the number of photos (it must be 36), and any contradiction or question you found. Write no app code. Stop.
```

**You check:** 36 photos, and no file from outside the folder is in git.

---

## Prompt 1: Foundation and design

```
Do phase 1 only. Open prototype/index.html in the browser first and try both cafes and all four roles at 360px and 1280px.

- Scaffold Next.js 16 in a temporary folder and move it here without touching my files. Pin exact versions.
- src/server/env.ts: validate every variable with zod when the server starts. A missing one stops the app with its name. No fallbacks.
- Theme files for both cafes, fonts with next/font, and the ui components: Button, Card, Sheet, Toast, Stepper, Segmented, Switch, top bar and phone bottom bar.
- Motion components from SPEC section 6: Splash, SpinningDisc, FloatingToppings, DripDivider, Marquee, FlyToCart, CookingPan, useScrollProgress.
- Lib files: money, dates, i18n, schemas, with unit tests.
- Security headers and a Content-Security-Policy with nonces.
- /[cafe] shows the hero, strip and best-seller rail, using menu.json for now.
- Exclude prototype/ from lint, type checks and the build.

Plan first, then build. Finish with every check in AGENTS.md and side-by-side screenshots against the prototype.
```

**You check:** both splashes, the spinning pizza and waffle, and all three languages on your phone.

---

## Prompt 2: Database and staff login

**Before sending:** create a Supabase project, run `0001_init.sql` once in the SQL Editor, turn off public sign-ups in Auth, and fill `.env.local` yourself.

```
Do phase 2 only, following ARCHITECTURE sections 4, 7 and 8.

- db.ts with the server-only client. Error names from the database map to typed errors in lib/errors.ts.
- tests/db: run the migration on PGlite and cover every function: wrong price sent by the browser, repeated idemKey, sold out, item from another cafe, wrong add-on, quantity 0, 21 and -1, closed one second before opening and exactly at closing, hours past midnight, bad table, minimum order, every role on every function, inactive staff, double status tap, rate limit, privacy clean-up, and no access for anon.
- scripts/seed.ts: loads both cafes and menus from menu.json, converts rupees to paise, keeps taking_orders off, is safe to run twice, and never overwrites a price that staff changed.
- A command that creates the first owner: asks for the email in the terminal and sends a Supabase invite. No password is typed or printed.
- /staff/login, sign out, password reset, optional two-step code for owners, and requireStaff().

Tell me the exact commands to run and what each one changes.
```

**You check:** log in as owner, then open the other cafe's staff page. It must say not found.

---

## Prompt 3: Guest ordering

```
Do phase 3 only: menu, item sheet, cart, order page and booking request, matching SPEC section 2 and the prototype.

- The menu comes from the database, cached per cafe and refreshed when staff change it.
- Follow the order flow in ARCHITECTURE section 5 exactly, including idemKey and every error message.
- ?table=4 fills the table and asks the guest to confirm it.
- The cart survives a refresh. Removed or sold-out items are shown clearly, not dropped silently.
- The order page polls as in section 6 and uses noindex.
- Works with a keyboard and a screen reader.

Tests: change the price in the request, tap Place order twice, lose the network while placing and retry, item sells out while in the cart, price changes while in the cart, cafe closes while in the cart, open an order with a wrong key.
```

**You check:** order from your phone on mobile data, then switch to flight mode during a second order and retry. There must be only one order.

---

## Prompt 4: Kitchen, stock and menu

```
Do phase 4 only: orders board, stock, menu editor and bookings, matching the prototype and SPEC section 3.

- Board polling with ETag, sound for new orders after "Turn on sound", minutes waiting, offline message.
- All moves use move_order with p_from. When two people tap, the second sees "Already moved" and the board refreshes.
- Menu editor: items, sizes, add-ons, order, hide, delete that only hides, photo upload through sharp as in ARCHITECTURE section 8.
- Mark paid for manager and owner, written to the change log.
- Undo for stock and hide.

Tests for every role on every action, called directly on the server and not only through buttons. Upload a renamed .exe, an SVG with a script, a 20 MB photo and a photo with location data.
```

**You check:** place an order on one phone and watch it arrive on another within 5 seconds.

---

## Prompt 5: Sales, team and settings

```
Do phase 5 only, owner pages from SPEC section 3.

- Sales from the database functions. Add new numbered migrations if you need more. Cards, chart and CSV must show the same totals.
- Team: invite, change role, turn off, change log. Protect the last owner.
- Settings: hours, switches, tables, fees, UPI ID, FSSAI number, and a printable A4 sheet of table QR codes.
- UPI payment shows a QR for the exact amount and says "Show this to staff after paying". It never marks the order paid.
- Daily clean-up route that checks CRON_SECRET, scheduled in vercel.json.

Check the totals against hand-made orders, including cancelled ones and one just before and just after midnight in India.
```

**You check:** add up five orders on paper and compare.

---

## Prompt 6: Strict review

```
Do phase 6 only. Act as a senior security and quality reviewer who did not write this code.

1. For each rule in AGENTS.md and each row of ARCHITECTURE section 8, show the file and line that enforces it and the test that proves it. Say "missing" where there is none.
2. Call every action and route as guest, kitchen, manager, owner and owner of the other cafe.
3. Search the built client files for secret names, keys, phone numbers and test data. Scan the full git history.
4. Playwright at 360px, 768px and 1280px in three languages, with reduced motion on and off, and automatic accessibility checks.
5. Measure the speed targets in ARCHITECTURE section 10 on a slow 4G profile.
6. Compare every screen with the prototype.
7. List every sample price, stock photo and missing owner fact still in the app.

Report first, sorted by risk. Then fix, add a test for each fix, and run everything again.
```

---

## Prompt 7: Launch

**Before sending:** finish the owner checklist in SPEC section 1.

```
Do phase 7 only. Write README.md with setup, environment variables, adding a new cafe, adding staff, backup and restore, and how to turn ordering off in an emergency. Prepare the Vercel settings and list the variables I must enter myself. Confirm that taking_orders is off for both cafes. Give me a test script for the first day. Do not push or deploy.
```

**You check:** use a private GitHub repo, test on the live link with ordering off, then turn on one cafe for one evening.

---

## When something breaks

```
Problem: [what I did, what I expected, what happened].
Reproduce it first and tell me the cause in two lines. Then make the smallest fix, add a test that fails without it, and run all checks. Change nothing else.
```

## Add another cafe later

```
Add a cafe: [name, address, phone, hours, menu photo or list, logo, two brand colours].
Create its row, menu, theme file and photo folder only. Do not change shared components unless something is missing, and tell me before you do. Keep ordering off.
```
