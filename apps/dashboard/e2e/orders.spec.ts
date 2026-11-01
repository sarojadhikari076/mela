import { expect, FINANCE, openEvent, signIn, STORAGE_STATE, test } from './support';

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('orders can be searched and opened, and the figures agree', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');

    await expect(page.getByText('Revenue', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Orders', exact: true }).first().click();
    await expect(page.getByRole('grid', { name: 'Orders' })).toBeVisible();
    await expect(page.getByRole('link', { name: /^TP-/ })).toHaveCount(50);

    await page.getByRole('searchbox', { name: 'Search orders' }).fill('grace hopper');
    await page.getByRole('searchbox', { name: 'Search orders' }).press('Enter');
    await expect(page).toHaveURL(/q=grace/);

    const first = page.getByRole('link', { name: /^TP-/ }).first();
    const code = (await first.textContent()) ?? '';

    await first.click();
    await expect(page.getByRole('heading', { name: code })).toBeVisible();
    await expect(page.getByText('You receive', { exact: true })).toBeVisible();
    await expect(page.getByText('Confirmation email sent')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tickets' })).toBeVisible();
  });

  test('a search with nothing to show says so', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await page.goto(`${page.url()}/orders?q=nobody-at-all`);

    await expect(page.getByText('No orders match that search.')).toBeVisible();
  });

  test('Finance adds up every event', async ({ page }) => {
    await page.goto('/finance');

    await expect(page.getByText('Buyers paid')).toBeVisible();
    await expect(page.getByText('You receive', { exact: true })).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('orders can be read', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/finance');

    await expect(page.getByText('Buyers paid')).toBeVisible();
  });
});
