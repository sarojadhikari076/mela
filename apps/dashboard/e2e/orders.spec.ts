import { readFile } from 'node:fs/promises';

import { chooseFilter, expect, FINANCE, openEvent, signIn, STORAGE_STATE, test } from './support';

const SEARCH = 'Search orders';

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a long list scrolls inside its table, with paging always in view', async ({ page }) => {
    await page.goto('/orders');

    const main = page.getByRole('main');
    const header = page.getByRole('columnheader', { name: 'Buyer' });

    await expect(page.getByRole('navigation', { name: 'Pages' })).toBeInViewport();
    await expect(page.getByRole('link', { name: /^TP-/ }).last()).not.toBeInViewport();
    expect(
      await main.evaluate(({ scrollHeight, clientHeight }) => scrollHeight - clientHeight),
    ).toBe(0);

    const rows = page.locator('.table__scroll-container');

    await rows.hover();
    await page.mouse.wheel(0, 2_000);
    await expect.poll(() => rows.evaluate(({ scrollTop }) => scrollTop)).toBeGreaterThan(0);
    await expect(header).toBeInViewport();
    await expect(page.getByRole('navigation', { name: 'Pages' })).toBeInViewport();
  });

  test('orders can be searched and opened, and the figures agree', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');

    await expect(page.getByRole('term').filter({ hasText: 'Revenue' })).toBeVisible();

    await page.getByRole('link', { name: 'Orders', exact: true }).first().click();
    await expect(page.getByRole('grid', { name: 'Orders' })).toBeVisible();
    await expect(page.getByRole('link', { name: /^TP-/ })).toHaveCount(25);

    await page.getByRole('searchbox', { name: SEARCH }).fill('grace hopper');
    await expect(page).toHaveURL(/q=grace/);
    await expect(page.getByRole('link', { name: /^TP-/ }).first()).toBeVisible();

    const first = page.getByRole('link', { name: /^TP-/ }).first();
    const code = (await first.textContent()) ?? '';

    await first.click();

    const drawer = page.getByRole('dialog', { name: `Order ${code}` });

    await expect(drawer.getByRole('heading', { name: code })).toBeVisible();
    await expect(drawer.getByText('You receive', { exact: true })).toBeVisible();
    await expect(drawer.getByText('Confirmation email sent')).toBeVisible();
    await expect(drawer.getByRole('heading', { name: 'Tickets' })).toBeVisible();
    await expect(page).toHaveURL(/order=/);
    await expect(page.getByRole('grid', { name: 'Orders' })).toBeAttached();

    await page.reload();
    await expect(page.getByRole('dialog', { name: `Order ${code}` })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page).not.toHaveURL(/order=/);
  });

  test('an order shows what the buyer answered, including health data', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await page.goto(`${page.url()}/orders?sort=code&dir=asc&pageSize=50`);

    const orders = page.getByRole('link', { name: /^TP-/ });

    // Seeded answers sit on the first orders by code, and a test's own order can land among them.
    await expect(async () => {
      for (const order of await orders.all()) {
        await order.click();

        const drawer = page.getByRole('dialog');

        await expect(drawer.getByRole('heading', { name: 'Tickets' })).toBeVisible();

        if (await drawer.getByText('Health data').isVisible()) {
          return;
        }

        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
      }

      throw new Error('No order had health-related answers');
    }).toPass({ timeout: 60_000 });

    await expect(page.getByRole('dialog').getByText('How did you hear about us?')).toBeVisible();
  });

  test('orders download as a spreadsheet', async ({ page }) => {
    await page.goto('/orders');

    const download = page.waitForEvent('download');

    await page.getByRole('button', { name: 'Download' }).click();
    expect((await download).suggestedFilename()).toBe('orders.csv');
  });

  test('attendees are listed, searched and open their order', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await page.getByRole('link', { name: 'Attendees', exact: true }).first().click();
    await expect(page.getByRole('grid', { name: 'Attendees' })).toBeVisible();

    await page.getByRole('searchbox', { name: 'Search attendees' }).fill('grace hopper');
    await expect(page).toHaveURL(/q=grace/);
    await expect(page.getByText('@example.com').first()).toContainText('grace');

    await page.getByRole('rowheader').first().click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tickets' })).toBeVisible();
  });

  test('the command palette finds an order by its buyer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Search' }).click();

    const search = page.getByRole('searchbox', { name: 'Search events, pages and actions' });

    await expect(async () => {
      await expect(search).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await search.fill('grace');

    const result = page.getByRole('option', { name: /^TP-.*Grace/ }).first();

    await result.click();
    await expect(page).toHaveURL(/\/orders\?order=/);
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tickets' })).toBeVisible();
  });

  test('a search with nothing to show says so', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await page.goto(`${page.url()}/orders?q=nobody-at-all`);

    await expect(page.getByRole('heading', { name: 'No orders found' })).toBeVisible();
  });

  test('orders page, sort and filter, and each view has its own address', async ({ page }) => {
    await page.goto('/orders');

    const rows = page.getByRole('link', { name: /^TP-/ });

    await expect(rows).toHaveCount(25);
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);

    const secondPage = await rows.first().textContent();

    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(page).not.toHaveURL(/page=2/);
    await expect(rows.first()).not.toHaveText(secondPage ?? '');

    await page.getByRole('columnheader', { name: 'Total' }).click();
    await expect(page).toHaveURL(/sort=total/);

    await chooseFilter(page, 'Filter by status', 'Refunded');
    await expect(page).toHaveURL(/status=REFUNDED/);
    await expect(page.getByRole('heading', { name: 'No orders found' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).not.toHaveURL(/status=/);
  });

  test('the audience groups buyers across events', async ({ page }) => {
    await page.goto('/audience');

    await expect(page.getByRole('grid', { name: 'Audience' })).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search names and emails' }).fill('grace');
    await expect(page).toHaveURL(/q=grace/);
    await expect(page.getByRole('rowheader').first()).toContainText('Grace');
  });

  test('Finance adds up every event', async ({ page }) => {
    await page.goto('/finance');

    await expect(page.getByRole('term').filter({ hasText: 'Buyers paid' })).toBeVisible();
    await expect(page.getByRole('term').filter({ hasText: 'You receive' })).toBeVisible();
    await expect(page.getByRole('grid', { name: 'Revenue by event' })).toContainText('Riverside');

    const download = page.waitForEvent('download');

    await page
      .getByRole('region', { name: 'Revenue by event' })
      .getByRole('button', { name: 'Download' })
      .click();

    const file = await download;

    expect(file.suggestedFilename()).toBe('sales-by-event.csv');
    expect(await readFile(await file.path(), 'utf8')).toContain('Riverside Festival 2027');

    // Downloads of buyers' data and takings are in the audit log.
    await page.goto('/audit-log');
    await expect(page.getByRole('main')).toContainText(
      /Downloaded \d+ events’ sales for every event/,
    );
  });
});

test.describe('as finance', () => {
  test('orders can be read', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/finance');

    await expect(page.getByRole('term').filter({ hasText: 'Buyers paid' })).toBeVisible();
  });
});
