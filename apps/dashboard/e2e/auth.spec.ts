import { expect, test } from '@playwright/test';

import { organiserEmail, PASSWORD } from './support';

test('a signed-out visitor is sent to sign-in', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL('/sign-in');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('sign-up explains what to fix in each field', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText('Enter your name')).toBeVisible();
  await expect(page.getByText('Enter a valid email address')).toBeVisible();
  await expect(page.getByText('Use at least 12 characters')).toBeVisible();
});

test('a wrong password shows a clear message', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(organiserEmail());
  await page.getByLabel('Password').fill('not-the-right-password');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText("That email or password isn't right.")).toBeVisible();
  await expect(page).toHaveURL('/sign-in');
});

test('a dropped connection shows a message instead of stalling', async ({ page }) => {
  await page.route('**/v1/auth/**', (route) => route.abort());
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(organiserEmail());
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText("We couldn't reach the server.")).toBeVisible();
});

test('an organiser can sign in and sign out', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(organiserEmail());
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');
});
