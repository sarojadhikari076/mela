import type { Locator, Page } from '@playwright/test';

import { expect, FINANCE, followLink, signIn, STORAGE_STATE, test } from './support';

/** Settings' own sub-navigation (decision 841): a strip of tabs over the page at every width (900). */
const settingsPages = (page: Page) => page.getByRole('navigation', { name: 'Settings pages' });
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });

/**
 * Types into a settings form until the form has seen it. Each form is its route's own client
 * component, which can still be claiming the server's markup after the shell has hydrated (see
 * `untilHydrated`): text typed then is lost, or, in a text area, lands in front of what the server
 * sent, as "And more.Festivals by the river" once did. Typed again until the field holds exactly
 * this and the save bar shows the form noticed.
 */
async function change(page: Page, field: Locator, value: string) {
  await expect(async () => {
    await field.fill(value);
    await expect(field).toHaveValue(value, { timeout: 1_000 });
    await expect(saveBar(page)).toBeVisible({ timeout: 1_000 });
  }).toPass();
}

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('each settings page has its own address, and old addresses still open it', async ({
    page,
  }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

    for (const [name, path] of [
      ['Branding', '/settings/branding'],
      ['Public profile', '/settings/profile'],
      ['Payments', '/settings/payments'],
      ['Tax', '/settings/tax'],
      ['Plan and limits', '/settings/plan'],
      ['Team', '/settings/team'],
      ['Activity', '/settings/activity'],
      ['General', '/settings'],
    ] as const) {
      const link = settingsPages(page).getByRole('link', { name, exact: true });

      await followLink(page, link);
      await expect(page).toHaveURL(path);
      await expect(link).toHaveAttribute('aria-current', 'page');
    }

    // Links in emails sent before 841, and Stripe accounts that return to the old address.
    await page.goto('/settings?tab=vat');
    await expect(page).toHaveURL('/settings/tax');
    await page.goto('/settings?tab=payouts');
    await expect(page).toHaveURL('/settings/payments');
    await page.goto('/settings?stripe=returned');
    await expect(page).toHaveURL('/settings/payments?stripe=returned');
    await page.goto('/team');
    await expect(page).toHaveURL('/settings/team');
    await page.goto('/audit-log?category=TEAM');
    await expect(page).toHaveURL('/settings/activity?category=TEAM');
  });

  test('a form with changes asks before a link leaves it', async ({ page }) => {
    await page.goto('/settings/profile');

    const about = page.getByLabel('About');
    const saved = await about.inputValue();

    await expect(saveBar(page)).toBeHidden();
    await change(page, about, `${saved} And more.`);

    const question = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    const branding = settingsPages(page).getByRole('link', { name: 'Branding' });

    await branding.click();
    await expect(question).toBeVisible();
    await question.getByRole('button', { name: 'Stay' }).click();
    await expect(question).toBeHidden();
    await expect(page).toHaveURL('/settings/profile');
    await expect(about).toHaveValue(`${saved} And more.`);

    await branding.click();
    await question.getByRole('button', { name: 'Leave' }).click();
    await expect(page).toHaveURL('/settings/branding');

    // Nothing was saved on the way out, and nothing asks once the form is gone.
    await page.goto('/settings/profile');
    await expect(about).toHaveValue(saved);
    await settingsPages(page).getByRole('link', { name: 'Tax' }).click();
    await expect(page).toHaveURL('/settings/tax');
  });

  test('discarding puts a form back as it was saved', async ({ page }) => {
    await page.goto('/settings');

    const name = page.getByLabel('Organisation name');
    const saved = await name.inputValue();

    await change(page, name, 'Somebody Else');
    await saveBar(page).getByRole('button', { name: 'Discard' }).click();
    await expect(name).toHaveValue(saved);
    await expect(saveBar(page)).toBeHidden();
  });

  test('a venue alone waits for the last event, and a refused save points at the field', async ({
    page,
  }) => {
    await page.goto('/settings');

    // Riverside has events to come, so the card says why before anyone picks it (decision 903).
    const venue = page.getByRole('radio', { name: /^A venue/ });

    await expect(venue).toBeDisabled();
    await expect(venue).toHaveAccessibleName(/Once your last event ends/);

    // The bar says where to look and takes the person there (decision 902).
    const name = page.getByLabel('Organisation name');

    await change(page, name, '');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(saveBar(page)).toContainText("Couldn't save. Check the fields marked in red.");
    await expect(name).toBeFocused();
    await saveBar(page).getByRole('button', { name: 'Discard' }).click();
    await expect(saveBar(page)).toBeHidden();
  });
});

test.describe('as finance', () => {
  test('only the pages finance can use are offered, and the rest refuse', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/settings');

    await expect(settingsPages(page).getByRole('link')).toHaveText([
      'General',
      'Payments',
      'Tax',
      'Plan and limits',
    ]);

    await page.goto('/settings/branding');
    await expect(page.getByText('Your role can’t open this page')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Brand colour' })).toHaveCount(0);
  });
});
