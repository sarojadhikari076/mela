import { ADMIN, expect, NEW_ORGANISER_STATE, signIn, test } from './support';

/**
 * Payouts (decision 463): what Mela collected for an organiser through Khalti and eSewa, and its
 * fee on their door sales. Dhun Live is the seeded rupee organiser, with wallet orders on Dhun
 * Nights and box office sales at its door (`seed/ledger.ts`).
 */
test.describe('a rupee organiser', () => {
  // A session of its own: switching organisation changes the session's active one.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('sees what Mela holds for it, until when, and what its door sales owe', async ({ page }) => {
    await signIn(page, ADMIN);
    await page.getByRole('button', { name: 'Search' }).first().click();
    await page.getByRole('searchbox').fill('Dhun');
    await page.getByRole('option', { name: /^Switch to Dhun Live/ }).click();
    await expect(page.getByText("You're managing Dhun Live.")).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Finance' })
      .click();
    await page
      .getByRole('navigation', { name: 'Finance pages' })
      .getByRole('link', { name: 'Payouts' })
      .click();
    await expect(page).toHaveURL(/\/payouts/);

    // Dhun Nights is in March 2027, so everything it took is still held.
    await expect(page.getByText(/^The first part is released on /)).toBeVisible();
    await expect(page.getByText("Mela's fee on door sales, not yet settled")).toBeVisible();

    const statement = page.getByRole('grid', { name: 'Statement' });

    await expect(statement.getByText('Order paid').first()).toBeVisible();
    await expect(statement.getByText('Box office fee').first()).toBeVisible();
    await expect(statement.getByText('Dhun Nights: Kathmandu').first()).toBeVisible();
  });
});

test.describe('a new organiser', () => {
  test.use({ storageState: NEW_ORGANISER_STATE });

  test('has nothing here until a wallet or the door takes money', async ({ page }) => {
    await page.goto('/payouts');

    await expect(page.getByText('Nothing here yet')).toBeVisible();
  });
});
