import type { Browser, Page } from '@playwright/test';

import { signUpAndConfirm } from './sign-up';
import { expect, PASSWORD, test } from './support';

/**
 * Account › Security's signed-in devices (decision 843), as a new person, so no other test's
 * sessions are on the list and signing devices out reaches nobody else's browser.
 */
const devices = (page: Page) => page.getByRole('list', { name: 'Signed-in devices' });

async function signInElsewhere(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/organizations/new');

  return { context, page };
}

test('someone sees where they are signed in, and signs other devices out', async ({
  page,
  browser,
}) => {
  const email = `e2e-devices-${String(Date.now())}@example.com`;

  await signUpAndConfirm(page, { name: 'Device Owner', email, password: PASSWORD });

  // The old address still opens the page, which now lives under Account (decision 844).
  await page.goto('/security');
  await expect(page).toHaveURL('/account/security');
  await expect(page.getByRole('heading', { level: 1, name: 'Account settings' })).toBeVisible();
  await expect(devices(page).getByRole('listitem')).toHaveCount(1);
  await expect(devices(page)).toContainText('This device');
  await expect(page.getByRole('button', { name: 'Sign out everywhere else' })).toBeHidden();

  // A second device: it gets a Sign out of its own, and this one never does.
  const laptop = await signInElsewhere(browser, email);

  await page.reload();
  await expect(devices(page).getByRole('listitem')).toHaveCount(2);
  await page
    .getByRole('button', { name: /^Actions for / })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByText(/^Signed out of /)).toBeVisible();
  await expect(devices(page).getByRole('listitem')).toHaveCount(1);
  await laptop.page.reload();
  await expect(laptop.page).toHaveURL(/\/sign-in/);
  await laptop.context.close();

  // Two more, ended together, while this one stays signed in.
  const phone = await signInElsewhere(browser, email);
  const tablet = await signInElsewhere(browser, email);

  await page.reload();
  await expect(devices(page).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Sign out everywhere else' }).click();

  const question = page.getByRole('alertdialog', { name: 'Sign out everywhere else?' });

  await expect(question).toContainText('The other 2 devices are signed out straight away.');
  await question.getByRole('button', { name: 'Sign out everywhere else' }).click();
  await expect(page.getByText('Signed out everywhere else')).toBeVisible();
  await expect(devices(page).getByRole('listitem')).toHaveCount(1);

  for (const other of [phone, tablet]) {
    await other.page.reload();
    await expect(other.page).toHaveURL(/\/sign-in/);
    await other.context.close();
  }

  await page.reload();
  await expect(page).toHaveURL('/account/security');
});
