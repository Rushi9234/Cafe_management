# Specification

## 1. Cafes
| | BOMBAY | Mauli Dessert |
|---|---|---|
| Line | Sandwich, burger, pizza | Waffles and bowls |
| Address | Vishweshwar Nagar, Alandi, Maharashtra 412105 | Near PVJ Jewellers, MIT College, Dehu Phata, Alandi, Pune 412105 |
| Phone | +91 82089 06124 (Google listing) | +91 90110 88453 (menu card) |
| Hours | Not listed. Ask the owner | Opens 6 PM on Google. Ask for closing time |
| Menu | **Sample items and prices** | From the owner's menu card of 12 July 2026. Add-on prices are samples |

`supabase/menu.json` holds both menus in **rupees**. The seed script multiplies by 100.

### Ask each owner before launch
- [ ] Written permission to use the name, logo and photos
- [ ] Full menu, prices, sizes and add-ons. For Mauli, confirm the bowl prices because the photo was slightly blurry
- [ ] Which items are pure veg, Jain or contain egg, nuts or milk
- [ ] Opening hours, weekly holiday, number of tables
- [ ] Delivery area, fee and minimum order, or no delivery
- [ ] UPI ID and FSSAI licence number
- [ ] Real photo of each dish

## 2. Guest
1. **Splash** once per visit, then the hero, menu and cart. No login.
2. **Menu:** search by name, description, category or flavour. Category bar follows the scroll. Filters for bestsellers, today's special, under ₹100 and favourites.
3. **Item sheet:** choose one size or flavour, tick add-ons, live total on the button.
4. **Cart:** dine in with table, pickup or delivery, note for the kitchen, payment choice. Cart and favourites stay on the phone per cafe.
5. **Order page:** token, 4-digit code, steps, cooking animation, cancel while it is still new, order again.
6. **Book a table:** a request that staff confirm or decline. Never show it as confirmed before that.
7. When closed, the menu stays visible and the order button explains when it opens.

## 3. Staff
- **Orders:** New, Cooking, Ready columns, oldest first, minutes waiting, red after 15 minutes. Cancel needs a reason.
- **Stock:** one tap to mark sold out.
- **Menu:** add, edit, hide, reorder, sizes, add-ons, photo with preview. Deleting hides the item and old bills stay.
- **Sales:** today, last 7 and 30 days, average order, best sellers, CSV. Cancelled orders are left out.
- **Team:** invite by email, change role, turn off, change log.
- **Settings:** take orders, delivery, hours, tables, fees, QR sheet for tables.

## 4. Languages
English, Hindi, Marathi from `messages/messages.json`. The English text is the key and `{x}` marks a value. Keys contain dots, so use a small own `t(key, vars)`. Keep the choice in a cookie. Dates use `en-IN`, `hi-IN-u-nu-latn`, `mr-IN-u-nu-latn`. Set `<html lang>`.

## 5. Look
| | BOMBAY | Mauli Dessert |
|---|---|---|
| Ground | Black `#14100e` | Light `#fff6f0`, chocolate hero `#4a1f12` |
| Accent | Flame `#ff5a1f`, cheese `#ffc21a` | Caramel `#c9470d` |
| Headings | Anton | Lilita One |
| Body | Hind for all, including Hindi and Marathi | Hind |
| Divider | Melting cheese | Dripping caramel |
Hindi and Marathi headings use Hind 600, because Anton and Lilita One have no Devanagari letters.

## 6. Motion
| Moment | What happens | Time |
|---|---|---|
| Splash, BOMBAY | Letters drop in, three slanted labels slide from the left | 1.9 s, tap to skip, once per session per cafe |
| Splash, Mauli | Chocolate pours down, then the name | 2.3 s, same rules |
| Hero | Pizza or waffle turns with the scroll, `rotate = scrollY × 0.32deg` | Follows the finger |
| Toppings | Leaves, tomato or chocolate drift at different speeds | Follows the finger |
| Strip | Dish names move slowly to the left | 26 s loop, hidden from screen readers |
| Header | Gets smaller after 60px, with a progress line | 0.25 s |
| Cards | Rise and fade in with `animation-timeline: view()` | Browsers without it show them at once |
| Category bar | The current section is highlighted and scrolls into view | Smooth |
| Add to order | The photo flies to the cart, the cart bumps | 0.62 s + 0.35 s |
| Item sheet | Slides up | 0.28 s |
| Cooking | Flames flicker and the pizza is tossed | While cooking |
| Buttons | Shrink to 96% when pressed | Instant |

Rules: animate only `transform` and `opacity`. One passive scroll listener with `requestAnimationFrame`. The splash never delays loading and is skipped for `prefers-reduced-motion`, which turns off every other effect too. Staff pages have no decoration.

## 7. Photos
These are free stock photos under the Unsplash License, cropped to 560 × 400 for the prototype. They are placeholders. Replace each with the cafe's own dish photo before launch, because a menu photo should show what the customer gets. Check the burger photo first, since its patty is not confirmed to be veg. If a stock photo is kept for a time, download the full-size file from its page and show "Photo for reference".

| File | Used for | Source |
|---|---|---|
| `margherita.webp` | Margherita pizza | https://unsplash.com/photos/x00CzBt4Dfk |
| `tomato.webp` | Tomato basil pizza | https://unsplash.com/photos/otZSAyb65_o |
| `cheesepizza.webp` | Double cheese pizza | https://unsplash.com/photos/MQUqbmszGGM |
| `garden.webp` | Garden veg pizza | https://unsplash.com/photos/tm8LstHxXSI |
| `burger.webp` | Crispy veg burger | https://unsplash.com/photos/uVPV_nV17Tw |
| `corn.webp` | Cheese corn grill | https://unsplash.com/photos/ZB8NK8cB4EE |
| `veggrill.webp` | Bombay veg grill | https://unsplash.com/photos/BiWb1Y8wpZk |
| `mini.webp` | Club bites | https://unsplash.com/photos/SqYmTDQYMjo |
| `green.webp` | Chutney paneer grill | https://unsplash.com/photos/hdhWH1xoYwM |
| `fries.webp` | French fries | https://unsplash.com/photos/8YBHgP0WrEo |
| `peri.webp` | Peri peri fries | https://unsplash.com/photos/vi0kZuoe0-8 |
| `masala.webp` | Masala fries | https://unsplash.com/photos/VzGdnv5URPI |
| `coldcoffee.webp` | Cold coffee | https://unsplash.com/photos/utdcuLvaOW0 |
| `latte.webp` | Iced latte | https://unsplash.com/photos/L-sm1B4L1Ns |
| `shake.webp` | Party freakshake | https://unsplash.com/photos/s8JdNqJJT2U |
| `choco.webp` | Loaded chocolate shake | https://unsplash.com/photos/FwXcGsWdLws |
| `cutting.webp` | Cutting chai | https://unsplash.com/photos/7-PQGUrIGOc |
| `chai3.webp` | Chai for three | https://unsplash.com/photos/n29IYKshCg0 |
| `kulhad.webp` | Kulhad chai | https://unsplash.com/photos/gXYwwTQ_tZw |
| `samosa.webp` | Samosa and chai | https://unsplash.com/photos/Vzvkp94lk_4 |
| `pavbhaji.webp` | Butter pav bhaji | https://unsplash.com/photos/73L6wSNLpSk |
| `vadapav.webp` | Vada pav | https://unsplash.com/photos/nYoXNX5dEL0 |
| `vada2.webp` | Vada plate | https://unsplash.com/photos/nNIHe72pa60 |
| `wsyrup.webp` | Milk chocolate waffle | https://unsplash.com/photos/jXrYgI71XJ8 |
| `wberry.webp` | Dark chocolate waffle | https://unsplash.com/photos/tsn0SrlS5aE |
| `wdrizzle.webp` | Milk + dark chocolate waffle | https://unsplash.com/photos/ODcOMWZDEBc |
| `wstack.webp` | Kit-N-Kat choco waffle | https://unsplash.com/photos/94DeZCA9lAk |
| `wcream.webp` | Oreo delight waffle | https://unsplash.com/photos/DfMNH5Ns3mU |
| `wtray.webp` | Dark + white + milk waffle | https://unsplash.com/photos/ieBE8fYsiJI |
| `brownieice.webp` | Triple chocolate bowl | https://unsplash.com/photos/dKT6Q7q2UKs |
| `brownie.webp` | Classic chocolate bowl | https://unsplash.com/photos/uG1jwfpCRhg |
| `glazed.webp` | Dark chocolate bowl | https://unsplash.com/photos/Qx1K0wwycFc |
| `oreobowl.webp` | Oreo dark bowl | https://unsplash.com/photos/W4FXBANtEUA |
| `cookiecream.webp` | KitKat bowl | https://unsplash.com/photos/jufT3-QnlEI |
| `disc_bombay.webp` | Spinning hero pizza | https://unsplash.com/photos/x00CzBt4Dfk |
| `disc_mauli.webp` | Spinning hero waffle | https://unsplash.com/photos/jXrYgI71XJ8 |

Dish photo guide for owners: daylight, plain table, phone held at 45 degrees, no filter, whole dish in frame, landscape.

## 8. Recorded Decisions
- **Food labels:** Show `Veg`, `Jain option`, `Contains egg`, `Contains nuts`, and `Contains milk`. Show `Ask the cafe` when unknown. Never guess.
- **Translations:** Every visible label—including `Last 30 days`, `Jain`, `Egg`, `Nuts`, `Milk`, `Jain option`, `Contains egg`, `Contains nuts`, `Contains milk`, and `Ask the cafe`—must exist in `messages/messages.json` in `en`, `hi`, and `mr`.
- **Prototype fixes (do not copy):**
  - Never place toast notifications over the cart bar or bottom navigation bar.
  - Prevent cut-off labels at 360px.
  - Place floating toppings behind text (`pointer-events: none`) so they never cover buttons or block taps.
  - Update all visible text and `aria-label` attributes when switching languages.
  - Do not build the dark prototype demo bar in the real app.

