import { expect, test as setup } from '@playwright/test';

import { NAME, organiserEmail, PASSWORD, STORAGE_STATE } from './support';

setup('create an organiser account', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(NAME);
  await page.getByLabel('Email').fill(organiserEmail());
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Welcome, Playwright' })).toBeVisible();
  await page.context().storageState({ path: STORAGE_STATE });
});
