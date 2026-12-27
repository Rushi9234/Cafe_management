import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/01a15a6c-629f-4795-a491-4d4ef2a934ad/screenshots';

async function maybeCapture(page: Page, name: string) {
  if (process.env.CAPTURE_SCREENSHOTS !== '1') return;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${name}.png`),
    fullPage: false,
  });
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
    if (req.failure()?.errorText === 'net::ERR_ABORTED') return;
    failedRequests.push(`${req.method()} ${req.url()}`);
  });
  page.on('request', (req) => {
    const url = req.url();
    if (
      url.startsWith('http://') ||
      url.startsWith('https://')
    ) {
      if (!url.startsWith('http://127.0.0.1:3000') && !url.startsWith('http://localhost:3000')) {
        externalRequests.push(url);
      }
    }
  });

  return { consoleErrors, failedRequests, externalRequests };
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  });
  expect(overflow).toBe(false);
}

test.describe('Part F: /demo and /demo/admin E2E & Accessibility', () => {
  test('guest flow, admin order lifecycle, menu editor, sales charts, suggestions, and languages at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const guards = attachNetworkAndConsoleGuards(page);

    // 1. Open /demo
    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: 'Demo Cafe' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '01_demo_start_360');

    // Language switch check (hi -> mr -> en)
    await page.getByRole('button', { name: 'hi', exact: true }).click();
    await expect(page.getByText('डेमो मोड — बदलाव केवल इस ब्राउज़र में रहते हैं')).toBeVisible();
    await page.getByRole('button', { name: 'mr', exact: true }).click();
    await expect(page.getByText('डेमो मोड — बदल फक्त याच ब्राउझरमध्ये राहतात')).toBeVisible();
    await page.getByRole('button', { name: 'en', exact: true }).click();

    // Accessibility check on /demo
    const axeGuest = await new AxeBuilder({ page })
      .disableRules(['color-contrast'])
      .analyze();
    expect(axeGuest.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    await maybeCapture(page, '02_guest_menu_360');

    // 2. Add to cart and place order
    await page.getByRole('button', { name: 'Add' }).first().click();
    await expect(page.getByRole('heading', { name: /Cart/i })).toBeVisible();
    await maybeCapture(page, '03_cart_360');

    await page.getByPlaceholder('Name').first().fill('Rohan');
    await page.getByPlaceholder('Phone').first().fill('9876501234');
    await page.getByRole('button', { name: 'Place order' }).click();

    const codeBadge = page.getByText(/Code:\s*\d{4}/);
    await expect(codeBadge).toBeVisible();
    const codeText = (await codeBadge.textContent()) ?? '';
    const code = codeText.match(/\d{4}/)?.[0] ?? '';
    expect(code).toHaveLength(4);

    // 3. Open /demo/admin, verify Rushikesh kedar (0 / 123456), then sign in as admin / admin123
    await page.goto('/demo/admin');
    await expect(page.getByRole('heading', { name: 'Demo Admin' })).toBeVisible();
    await page.getByLabel('Username').fill('0');
    await page.getByLabel('Password').fill('123456');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/Rushikesh kedar/)).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await page.getByLabel('Username').fill('admin');
    await page.getByLabel('Password').fill('admin123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('button', { name: 'Orders' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '04_order_board_360');

    // Advance the first 'new' order: Accept -> Start cooking -> Ready -> Hand over
    await page.getByRole('button', { name: 'Accept' }).first().click();
    await page.getByRole('button', { name: 'Start cooking' }).first().click();
    await page.getByRole('button', { name: 'Ready' }).first().click();
    await page.getByLabel('4-digit code').first().fill(code);
    await page.getByRole('button', { name: 'Hand over' }).first().click();
    await page.getByRole('button', { name: 'Mark paid' }).first().click();

    // 4. Menu Editor
    await page.getByRole('button', { name: 'Prices and photos' }).click();
    await expect(page.getByRole('heading', { name: 'Prices and photos' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '05_menu_editor_360');

    // 5. Sales tab: charts, table toggle, suggestions, Ask your data, CSV & Excel downloads
    await page.getByRole('button', { name: 'Sales' }).click();
    await expect(page.getByRole('heading', { name: 'Suggestions' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, '07_suggestions_360');

    await expect(page.getByRole('img', { name: 'Sales by day' })).toBeVisible();
    await maybeCapture(page, '06_sales_graphs_360');

    // Toggle chart to table and back
    await page.getByRole('button', { name: 'Show as table' }).first().click();
    await expect(page.getByRole('button', { name: 'Show as chart' }).first()).toBeVisible();

    // Ask your data in demo
    await page.getByPlaceholder('What sold best this week?').fill('What sold best this week?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/best_sellers/)).toBeVisible();

    // CSV download
    const csvDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV' }).click();
    const csvFile = await csvDownload;
    expect(csvFile.suggestedFilename()).toContain('.csv');

    // Excel download
    const xlsxDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Excel' }).click();
    const xlsxFile = await xlsxDownload;
    expect(xlsxFile.suggestedFilename()).toContain('.xlsx');

    // Accessibility check on /demo/admin
    const axeAdmin = await new AxeBuilder({ page })
      .disableRules(['color-contrast'])
      .analyze();
    expect(axeAdmin.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);
  });

  test('renders cleanly at 1280px desktop without overflow or console/network errors', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const guards = attachNetworkAndConsoleGuards(page);

    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: 'Demo Cafe' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/demo/admin');
    await page.getByLabel('Username').fill('admin');
    await page.getByLabel('Password').fill('admin123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Sales' }).click();
    await expect(page.getByRole('heading', { name: 'Suggestions' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    expect(guards.consoleErrors).toEqual([]);
    expect(guards.failedRequests).toEqual([]);
    expect(guards.externalRequests).toEqual([]);
  });
});
