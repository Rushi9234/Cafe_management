import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'screenshots');

async function maybeCapture(page: Page, name: string) {
  if (process.env.CAPTURE_SCREENSHOTS !== '1') return;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${name}.png`),
    fullPage: false,
  });
}

function isAllowedMapRequest(url: string): boolean {
  return (
    url.startsWith('https://www.openstreetmap.org/') ||
    url.startsWith('blob:https://www.openstreetmap.org/') ||
    url.startsWith('https://tile.openstreetmap.org/') ||
    url.startsWith('https://a.tile.openstreetmap.org/') ||
    url.startsWith('https://b.tile.openstreetmap.org/') ||
    url.startsWith('https://c.tile.openstreetmap.org/')
  );
}

function attachNetworkAndConsoleGuards(page: Page) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  const externalRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err));
  });
  page.on('requestfailed', (req) => {
    if (isAllowedMapRequest(req.url())) return;
    failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`);
  });
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (
        !url.startsWith('http://127.0.0.1:3000') &&
        !url.startsWith('http://localhost:3000') &&
        !isAllowedMapRequest(url)
      ) {
        externalRequests.push(url);
      }
    }
  });

  return { consoleErrors, failedRequests, externalRequests };
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return (
      document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
  });
  expect(overflow).toBe(false);
}

test.describe('Part 4: /demo and /demo/admin E2E, Beanora dashboard, themes, AI & localization', () => {
  test('guest ordering with customization, Hindi/Marathi translation, Light/Dark themes, Dashboard charts, Notifications, Table 2 & sales at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const guards = attachNetworkAndConsoleGuards(page);

    // 1. Open /demo and verify Hindi/Marathi localization + Light/Dark theme
    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: 'Demo Cafe' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '01_demo_start_360');

    await page.getByRole('button', { name: 'hi', exact: true }).click();
    await expect(
      page.getByText('डेमो मोड — बदलाव केवल इस ब्राउज़र में रहते हैं')
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'मसाला चाय' }).first()
    ).toBeVisible();

    await page.getByRole('button', { name: 'mr', exact: true }).click();
    await expect(
      page.getByText('डेमो मोड — बदल फक्त याच ब्राउझरमध्ये राहतात')
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'मसाला चहा' }).first()
    ).toBeVisible();

    await page.getByRole('button', { name: 'en', exact: true }).click();

    await page.getByRole('button', { name: /Theme:/i }).click();
    await expect(page.locator('[data-demo-theme="light"]')).toBeVisible();
    await page.getByRole('button', { name: /Theme:/i }).click();
    await expect(page.locator('[data-demo-theme="dark"]')).toBeVisible();

    // Accessibility check on /demo
    const axeGuest = await new AxeBuilder({ page })
      .disableRules(['color-contrast'])
      .analyze();
    expect(
      axeGuest.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);

    // Verify Hero photo, Most popular section, and Top-Right Menu Drawer
    await expect(
      page.getByRole('heading', { name: 'Most popular' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const menuDrawer = page.getByRole('dialog', { name: 'Quick menu' });
    await expect(menuDrawer).toBeVisible();
    await menuDrawer.getByRole('button', { name: 'Close' }).click();
    await expect(menuDrawer).toBeHidden();

    // Search + empty state + Clear filters
    await page.getByPlaceholder('Search the menu').fill('nonexistent-dish');
    await expect(page.getByText('Nothing matches')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('#demo-menu').getByText('Masala Chai')).toBeVisible();
    await maybeCapture(page, '02_guest_menu_360');

    // 2. Customize Masala Chai (multi-variant + add-on) and place pickup order
    await page.getByPlaceholder('Search the menu').fill('Masala Chai');
    await page
      .locator('#demo-menu')
      .getByRole('button', { name: /Add/i })
      .first()
      .click();
    await page.getByPlaceholder('Search the menu').fill('');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByText('Large').click();
    await dialog.getByText('Extra Ginger').click();
    await dialog.getByRole('button', { name: /Add to order/i }).click();

    await expect(page.getByRole('heading', { name: /Cart/i })).toBeVisible();
    await expect(page.getByText('UPI payment is off in the demo')).toBeVisible();
    await maybeCapture(page, '03_cart_360');

    await page.getByLabel('Name').first().fill('Rohan');
    await page.getByLabel('Phone').first().fill('9876501234');
    await page.getByLabel('Note for the kitchen').fill('Less sugar');
    await page.getByRole('button', { name: /Place order/i }).click();

    const codeBadge = page.getByText(/Code:\s*\d{4}/);
    await expect(codeBadge).toBeVisible();
    const codeText = (await codeBadge.textContent()) ?? '';
    const code = codeText.match(/\d{4}/)?.[0] ?? '';
    expect(code).toHaveLength(4);

    // 3. Open /demo/admin, sign in, inspect upgraded Cafe Overview Dashboard + AI
    await page.goto('/demo/admin');
    await expect(page.getByRole('heading', { name: 'Demo Admin' })).toBeVisible();
    await page.getByLabel('Username').fill('admin');
    await page.getByLabel('Password').fill('wrongpass');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid demo credentials')).toBeVisible();

    await page.getByLabel('Password').fill('admin123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Cafe overview' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Revenue overview' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Revenue overview' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'By category' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Orders this week' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'High demand' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Low demand' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Seasonal demand' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Up next' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recent orders' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Switch Revenue overview period tabs + interactive Dashboard filters + filter Recent orders
    await page.getByRole('button', { name: 'Last 7 days', exact: true }).click();
    await page.getByRole('button', { name: 'Dine in', exact: true }).first().click();
    await expect(page.getByRole('img', { name: 'By hour (IST)' })).toBeVisible();
    await page.getByRole('button', { name: 'Reset filters', exact: true }).click();

    await page.getByRole('button', { name: 'Week', exact: true }).click();
    await page.getByRole('button', { name: 'Year', exact: true }).click();
    const recentSearch = page.getByRole('searchbox', {
      name: 'Search orders',
      exact: true,
    });
    await recentSearch.fill('Rohan');
    await expect(page.getByText('Rohan').first()).toBeVisible();
    await recentSearch.fill('');

    // Notifications dropdown
    await page.getByRole('button', { name: /Notifications/i }).click();
    await expect(page.getByText(/New|Ready|Pending/).first()).toBeVisible();
    await page.getByRole('button', { name: /Notifications/i }).click();

    // Ask Dashboard AI in Hindi + Light theme check
    await page.getByRole('button', { name: 'hi', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ज़्यादा मांग' })).toBeVisible();
    await page
      .getByRole('button', { name: 'किस मौसम में क्या ज़्यादा बिकता है?' })
      .click();
    await expect(page.getByText(/मौसमी मांग/).first()).toBeVisible();
    await page.getByRole('button', { name: 'en', exact: true }).click();

    // 4. Orders tab: verify Table 2 filter + lifecycle
    await page.getByRole('button', { name: /^Orders(\s+\d+)?$/ }).first().click();
    await expect(page.getByText(/Live orders/)).toBeVisible();
    await expect(page.locator('span', { hasText: 'Table 2' }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '04_order_board_360');

    await page.getByLabel('Filter by table').selectOption('2');
    await expect(page.locator('span', { hasText: 'Table 2' }).first()).toBeVisible();
    await page.getByLabel('Filter by table').selectOption('all');

    const rohanCard = page
      .locator('section')
      .filter({ hasText: 'Rohan' })
      .first();
    await rohanCard.getByRole('button', { name: 'Start cooking' }).click();
    await rohanCard.getByRole('button', { name: 'Mark ready' }).click();

    await rohanCard
      .getByLabel('4-digit code')
      .fill(code === '0000' ? '1111' : '0000');
    await rohanCard.getByRole('button', { name: 'Hand over' }).click();
    await expect(page.getByText('Wrong code')).toBeVisible();

    await rohanCard.getByLabel('4-digit code').fill(code);
    await rohanCard.getByRole('button', { name: 'Hand over' }).click();
    await page.getByRole('button', { name: 'Mark paid' }).first().click();

    await page.getByRole('button', { name: /History/ }).click();
    await expect(page.getByText('Rohan').first()).toBeVisible();

    // 5. Stock toggle + Hindi translation check + Menu Editor
    await page.getByRole('button', { name: 'Stock', exact: true }).first().click();
    await page.getByRole('button', { name: 'hi', exact: true }).click();
    await expect(page.getByText('मसाला चाय').first()).toBeVisible();
    await page.getByRole('button', { name: 'en', exact: true }).click();

    await page.getByRole('button', { name: 'Available' }).first().click();
    await expect(page.getByRole('button', { name: 'Sold out' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Prices and photos', exact: true }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Prices and photos' })
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '05_menu_editor_360');

    // 6. Settings verify UPI off note & Mauli Light cafe theme switch
    await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
    await expect(page.getByText('UPI payment is off in the demo')).toBeVisible();
    await page.getByRole('button', { name: /Mauli Light/i }).click();
    await expect(page.locator('[data-demo-theme="light"]')).toBeVisible();

    // 7. Sales tab: charts, table toggle, suggestions, Ask your data quick prompt, CSV & Excel downloads
    await page.getByRole('button', { name: 'Sales', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Suggestions' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '07_suggestions_360');

    await expect(page.getByRole('img', { name: 'Sales by day' })).toBeVisible();
    await maybeCapture(page, '06_sales_graphs_360');

    await page.getByRole('button', { name: 'Show as table' }).first().click();
    await expect(
      page.getByRole('button', { name: 'Show as chart' }).first()
    ).toBeVisible();

    await page
      .getByRole('button', { name: 'What sold best this week?' })
      .click();
    await expect(page.getByText(/best_sellers/)).toBeVisible();

    const csvDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV' }).click();
    const csvFile = await csvDownload;
    expect(csvFile.suggestedFilename()).toContain('.csv');

    const xlsxDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Excel' }).click();
    const xlsxFile = await xlsxDownload;
    expect(xlsxFile.suggestedFilename()).toContain('.xlsx');

    // Reset demo data restores stock to Available
    await page.getByRole('button', { name: 'Reset demo data' }).first().click();
    await page.getByRole('button', { name: 'Stock', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Sold out' })).toHaveCount(0);

    // Accessibility check on /demo/admin (in light mode too!)
    const axeAdmin = await new AxeBuilder({ page })
      .disableRules(['color-contrast'])
      .analyze();
    expect(
      axeAdmin.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);
  });

  test('renders cleanly at 768px tablet and 1280px desktop (with sidebar) without overflow or console/network errors', async ({
    page,
  }) => {
    const guards = attachNetworkAndConsoleGuards(page);

    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 800 });

      await page.goto('/demo?table=2', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Demo Cafe' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      await page.goto('/demo/admin', { waitUntil: 'networkidle' });
      if (await page.getByLabel('Username').isVisible()) {
        await page.getByLabel('Username').fill('admin');
        await page.getByLabel('Password').fill('admin123');
        await page.getByRole('button', { name: 'Sign in' }).click();
      }
      await expect(page.getByRole('heading', { name: 'Cafe overview' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      await page.getByRole('button', { name: 'Sales', exact: true }).first().click();
      await expect(page.getByRole('heading', { name: 'Suggestions' })).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);
  });

  test('Part 3: home, guest preview, staff unconfigured fallback, and 404 render without errors when Supabase is absent', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const guards = attachNetworkAndConsoleGuards(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Alandi Cafes' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Try the demo/i })).toHaveCount(1);
    await assertNoHorizontalOverflow(page);

    // Demo picker lists both BOMBAY and Mauli Dessert with exact storefront demos
    await page.goto('/demo/cafes', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Choose a demo cafe' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'BOMBAY' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Mauli Dessert' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/demo/bombay', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /BOMBAY/i }).first()).toBeVisible();
    await expect(page.getByText('Everyone orders these')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/demo/mauli', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Mauli/i }).first()).toBeVisible();
    await expect(page.getByText('Everyone orders these')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.addInitScript(() => {
      // Simulate non-HTTPS LAN HTTP context where crypto.randomUUID is unavailable
      Object.defineProperty(window.crypto, 'randomUUID', {
        value: undefined,
        configurable: true,
      });
    });

    await page.goto('/bombay', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /BOMBAY/i }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/mauli', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Mauli/i }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/staff/login', { waitUntil: 'networkidle' });
    await expect(page.getByText('Staff sign-in is not set up yet.')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/staff/bombay/orders', { waitUntil: 'networkidle' });
    await expect(page.getByText('Staff sign-in is not set up yet.')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);

    const notFoundRes = await page.goto('/no-such-cafe-route', { waitUntil: 'networkidle' });
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
  });

  test('guest language fit, bottom bar navigation, and dedicated Cart & Orders pages work for BOMBAY and Mauli', async ({
    page,
  }) => {
    const guards = attachNetworkAndConsoleGuards(page);
    await page.setViewportSize({ width: 360, height: 800 });

    for (const slug of ['bombay', 'mauli'] as const) {
      await page.goto(`/${slug}`, { waitUntil: 'load' });
      await assertNoHorizontalOverflow(page);

      // Verify upgraded #visit footer with Google Maps directions link and embedded map
      await expect(page.locator('#visit iframe')).toBeAttached();
      await expect(page.locator('#visit').getByRole('link', { name: /Get directions/i })).toHaveAttribute(
        'href',
        /google\.com\/maps/
      );

      // Language selector fits cleanly inside the 360px header
      const langSelect = page.getByLabel('Language');
      await expect(langSelect).toBeVisible();
      const langBox = await langSelect.boundingBox();
      expect(langBox).not.toBeNull();
      expect((langBox?.x ?? 0) + (langBox?.width ?? 0)).toBeLessThanOrEqual(360);

      // Add first available item into cart via sheet
      await page.getByRole('button', { name: 'Add', exact: true }).first().click();
      await page.getByRole('button', { name: /Add to order/i }).click();

      // Bottom bar Cart link navigates directly to dedicated /[cafe]/cart page
      const bottomNav = page.locator('nav.md\\:hidden');
      await bottomNav.getByRole('link', { name: /Cart/i }).click();
      await page.waitForURL(`**/${slug}/cart`);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('heading', { name: 'Your order', exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Add with your order' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Order summary' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Bottom bar Orders link navigates to /[cafe]/orders
      await page.locator('nav.md\\:hidden').getByRole('link', { name: /Orders/i }).click();
      await page.waitForURL(`**/${slug}/orders`);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('heading', { name: 'Your recent orders' })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Bottom bar Menu link navigates back to /[cafe]#menu-preview
      await page.locator('nav.md\\:hidden').getByRole('link', { name: /Menu/i }).click();
      await page.waitForURL(`**/${slug}#menu-preview`);
      await expect(page.getByRole('searchbox', { name: 'Search the menu' })).toBeVisible();
      await page.waitForFunction(() => {
        const imgs = Array.from(document.images);
        const hero = imgs.find((i) => i.alt.includes('Spinning'));
        return Boolean(hero && hero.complete && hero.naturalWidth > 0);
      });
      await page.waitForLoadState('load');
      await assertNoHorizontalOverflow(page);
    }

    // Desktop TopBar links & overflow check at 1280px
    await page.goto('/bombay/cart', { waitUntil: 'networkidle' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('header nav').getByRole('link', { name: 'Orders' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);
  });
});
