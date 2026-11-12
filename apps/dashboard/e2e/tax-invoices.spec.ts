import { ADMIN, expect, signIn, test } from './support';

/**
 * Invoices for rupee orders (decisions 467 and 468). Dhun Live is seeded with a PAN and no VAT,
 * and every paid order it sold has an invoice (`seed/invoices.ts`).
 */
test.use({ storageState: { cookies: [], origins: [] } });

test('a rupee organiser’s order offers its invoice, and Settings ask for a PAN', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.getByRole('button', { name: 'Search' }).first().click();
  await page.getByRole('searchbox').fill('Dhun');
  await page.getByRole('option', { name: /^Switch to Dhun Live/ }).click();
  await expect(page.getByText("You're managing Dhun Live.")).toBeVisible();

  // Oldest first: a seeded order from the Pokhara gig, paid long before any test made one.
  await page.goto('/orders?sort=paidAt&dir=asc');
  await page.getByRole('grid', { name: 'Orders' }).getByRole('rowheader').first().click();

  const drawer = page.getByRole('dialog');

  await expect(drawer.getByText(/^Invoice \d+, fiscal year \d{4}\/\d{2}$/)).toBeVisible();

  const download = page.waitForEvent('download');

  await drawer.getByRole('button', { name: 'Invoice', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^invoice-ME-[A-Z0-9]+\.pdf$/);

  await page.goto('/settings?tab=vat');
  await expect(page.getByRole('heading', { name: 'PAN and VAT' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'PAN' })).toHaveValue('301234567');
});
