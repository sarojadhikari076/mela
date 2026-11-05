import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import { expect, STORAGE_STATE, test } from './support';

const STOREFRONT = 'http://localhost:3000';

/** Buys a free Moonlight ticket in its own tab, so the page under test is never navigated. */
async function buyFreeTicket(page: Page, email: string): Promise<void> {
  const buyer = await page.context().newPage();

  await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = buyer.getByRole('region', { name: 'Tickets' });

  await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await buyer.getByLabel('First name').fill('Live');
  await buyer.getByLabel('Last name').fill('Buyer');
  await buyer.getByLabel('Email', { exact: true }).fill(email);
  await buyer.getByLabel('Phone').fill('07700 900123');
  await buyer.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await buyer.getByLabel('Town or city').fill('Bristol');
  await buyer.getByLabel('Postcode').fill('BS1 5TR');
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await expect(buyer.getByRole('heading', { name: "You're going!" })).toBeVisible();
  await buyer.close();
  await page.bringToFront();
}

/** Marks the page, so a row that arrives by itself can be told from one a reload brought. */
async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { stayed: boolean }).stayed = true;
  });
}

async function hasStayed(page: Page): Promise<boolean | undefined> {
  return page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed);
}

test.describe('live updates', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a sale appears in Orders with no reload', async ({ page }) => {
    test.setTimeout(60_000);

    const email = `live-${randomUUID().slice(0, 8)}@example.com`;

    // Filtered to an address nobody has used, so the only row can be this sale.
    await page.goto(`/orders?q=${email}`);
    await expect(page.getByTestId('live-indicator')).toHaveAttribute('data-status', 'live', {
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: 'No orders found' })).toBeVisible();

    await markPage(page);
    await buyFreeTicket(page, email);

    await expect(page.getByRole('row').filter({ hasText: email })).toBeVisible({
      timeout: 15_000,
    });
    expect(await hasStayed(page)).toBe(true);
  });

  /**
   * An event's own pages are addressed by the event's web address. While the matcher still looked
   * for an id, every one of them was silently left out of live updates, and only the
   * organisation-wide pages, as above, were covered here.
   */
  test("a sale appears on the event's own Orders with no reload", async ({ page }) => {
    test.setTimeout(60_000);

    const email = `live-event-${randomUUID().slice(0, 8)}@example.com`;

    await page.goto(`/events/moonlight-jazz-night/orders?q=${email}`);
    await expect(page.getByTestId('live-indicator')).toHaveAttribute('data-status', 'live', {
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: 'No orders found' })).toBeVisible();
    await markPage(page);
    await buyFreeTicket(page, email);

    await expect(page.getByRole('row').filter({ hasText: email })).toBeVisible({
      timeout: 15_000,
    });
    expect(await hasStayed(page)).toBe(true);
  });
});
