import type { Page } from '@playwright/test';

import { expect, FINANCE, NEW_ORGANISER_STATE, signIn, STORAGE_STATE, test } from './support';

const card = (page: Page) => page.locator('#payouts');

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a connected organisation shows it can sell', async ({ page }) => {
    await page.goto('/settings?tab=payouts');

    await expect(card(page).getByText('Active', { exact: true })).toBeVisible();
    await expect(card(page).getByText('You can sell paid tickets.')).toBeVisible();
    await expect(card(page).getByRole('button')).toHaveCount(0);
    await expect(card(page).getByText('set up on this server')).toHaveCount(0);
  });

  test('an expired Stripe link says what to do', async ({ page }) => {
    await page.goto('/settings?stripe=expired');

    await expect(card(page).getByText('That Stripe link has expired.')).toBeVisible();
  });
});

test.describe('as a new organiser', () => {
  test.use({ storageState: NEW_ORGANISER_STATE });

  test('payouts start as not connected', async ({ page }) => {
    await page.goto('/settings?tab=payouts');

    await expect(card(page).getByText('Not connected')).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('payouts can be read, not changed', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/settings?tab=payouts');

    await expect(card(page).getByText('Active', { exact: true })).toBeVisible();
    await expect(card(page).getByText('Only the organisation’s owner')).toBeVisible();
  });
});
