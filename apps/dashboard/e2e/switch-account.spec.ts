import type { Page } from '@playwright/test';

import { expect, test, ADMIN, FINANCE, signIn } from './support';

/*
 * Several accounts on one browser, switched from the account menu (decision 615). Each test signs
 * in for itself, so signing out here can't reach the session the rest of the suite shares.
 */

/** Every switch loads a whole new page, and the menu only opens once it has hydrated. */
async function openAccountMenu(page: Page) {
  await expect(async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('menuitem', { name: 'Account settings' })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
}

/** The menu's header names whoever is signed in now. */
async function expectSignedInAs(page: Page, email: string) {
  await openAccountMenu(page);
  await expect(page.getByText(email, { exact: true }).first()).toBeVisible();
  await page.keyboard.press('Escape');
}

/** The card at the top of the menu opens the list of accounts, which can grow to eight. */
async function openAccounts(page: Page) {
  await openAccountMenu(page);
  await page.getByRole('button', { name: /Switch account/ }).click();

  return page.getByRole('list', { name: 'Switch account' });
}

type AddAccountArgs = { email: string; password: string };

async function addAccount(page: Page, { email, password }: AddAccountArgs) {
  const accounts = await openAccounts(page);

  await accounts.getByRole('button', { name: 'Add another account' }).click();
  await expect(page).toHaveURL('/add-account');
  await expect(page.getByRole('heading', { level: 1, name: 'Add another account' })).toBeVisible();

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
}

test('a second account signs in beside the first, and the menu switches between them', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await addAccount(page, FINANCE);
  await expectSignedInAs(page, FINANCE.email);

  const accounts = await openAccounts(page);

  // The list is the others: this account is the card above it, not a row in it.
  await expect(accounts.getByRole('button', { name: new RegExp(FINANCE.email) })).toHaveCount(0);
  await accounts.getByRole('button', { name: new RegExp(ADMIN.email) }).click();
  await expect(page).toHaveURL('/');
  await expectSignedInAs(page, ADMIN.email);

  await (await openAccounts(page)).getByRole('button', { name: new RegExp(FINANCE.email) }).click();
  await expectSignedInAs(page, FINANCE.email);
});

test('signing out of one account keeps the other, and signing out of all ends both', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await addAccount(page, FINANCE);

  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Sign out of this account' }).click();
  await expectSignedInAs(page, ADMIN.email);

  await addAccount(page, FINANCE);
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Sign out of all accounts' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');
});

test('adding an account needs one signed in already', async ({ page }) => {
  await page.goto('/add-account');

  await expect(page).toHaveURL('/sign-in');
});
