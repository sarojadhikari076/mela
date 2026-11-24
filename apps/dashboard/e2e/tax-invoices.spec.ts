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
  // The oldest order's own address, which opens its drawer as a shared link would.
  const first = page.getByRole('grid', { name: 'Orders' }).getByRole('rowheader').first();
  const href = await first.getByRole('link').getAttribute('href');

  await page.goto(`/orders${href ?? ''}`);

  const drawer = page.getByRole('dialog');

  await expect(drawer.getByText(/^Invoice \d+, fiscal year \d{4}\/\d{2}$/)).toBeVisible();

  const download = page.waitForEvent('download');

  await drawer.getByRole('button', { name: 'Invoice', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^invoice-ML-[A-Z0-9]+\.pdf$/);

  await page.goto('/settings/tax');
  await expect(page.getByRole('heading', { name: 'PAN and VAT' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'PAN' })).toHaveValue('301234567');
});

test('Finance reports the entertainment tax on admissions, at a rate the organiser sets', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.getByRole('button', { name: 'Search' }).first().click();
  await page.getByRole('searchbox').fill('Dhun');
  await page.getByRole('option', { name: /^Switch to Dhun Live/ }).click();
  await expect(page.getByText("You're managing Dhun Live.")).toBeVisible();

  await page.goto('/finance');

  // A tab of Finance now, under Finance's own title (decision 742). Found among the tabs, because
  // mid-navigation the breadcrumbs name the page too, and two links of one name is a clash.
  const tab = page
    .getByRole('navigation', { name: 'Finance pages' })
    .getByRole('link', { name: 'Entertainment tax' });

  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText(/^At 5%\./)).toBeVisible();
  await expect(
    page.getByRole('grid', { name: 'Entertainment tax' }).getByText('Dhun Nights: Pokhara'),
  ).toBeVisible();

  await page.getByRole('textbox', { name: 'Rate (%)' }).fill('3');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page).toHaveURL(/rate=3/);
  await expect(page.getByText(/^At 3%\./)).toBeVisible();
});
