import type { Page } from '@playwright/test';

import { expect, test, ADMIN, FINANCE, signIn } from './support';

/*
 * Several accounts on one browser, switched from the account menu (decisions 615 and 893). Each
 * test signs in for itself, so signing out here can't reach the session the rest of the suite
 * shares.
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

/**
 * The menu's header names whoever is signed in now. Switching or signing out loads the home page
 * afresh, so a menu opened just before the load is asked again.
 */
async function expectSignedInAs(page: Page, email: string) {
  await expect(async () => {
    await openAccountMenu(page);
    await expect(page.getByText(email, { exact: true }).first()).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await page.keyboard.press('Escape');
}

/** The other accounts are a submenu of Switch account, which can grow to eight. */
async function openAccounts(page: Page) {
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Switch account' }).click();

  return page.getByRole('menu', { name: 'Switch account' });
}

/**
 * Switches to the account with this address. A switch loads the home page afresh, and the page
 * is often on it already, so the load itself is what to wait for, not the address.
 */
async function switchTo(page: Page, email: string) {
  const accounts = await openAccounts(page);
  const loaded = page.waitForEvent('load');

  await accounts.getByRole('menuitem').filter({ hasText: email }).click();
  await loaded;
  await expect(page).toHaveURL('/');
}

type AddAccountArgs = { email: string; password: string };

async function addAccount(page: Page, { email, password }: AddAccountArgs) {
  const accounts = await openAccounts(page);

  await accounts.getByRole('menuitem', { name: 'Add another account' }).click();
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

  // The list is the others: this account is the menu's header, not a row in it.
  await expect(accounts.getByRole('menuitem').filter({ hasText: ADMIN.email })).toBeVisible();
  await expect(accounts.getByRole('menuitem').filter({ hasText: FINANCE.email })).toHaveCount(0);
  // Once for the submenu, once for the menu.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await switchTo(page, ADMIN.email);
  await expectSignedInAs(page, ADMIN.email);

  await switchTo(page, FINANCE.email);
  await expectSignedInAs(page, FINANCE.email);
});

test('signing out of one account keeps the other, and signing out of all ends both', async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await addAccount(page, FINANCE);

  await openAccountMenu(page);
  const loaded = page.waitForEvent('load');

  await page.getByRole('menuitem', { name: 'Sign out of this account' }).click();
  await loaded;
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
