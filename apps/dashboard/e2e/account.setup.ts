import { expect, test as setup } from '@playwright/test';

import { NAME, organizationName, organiserEmail, PASSWORD, STORAGE_STATE } from './support';

setup('create an organiser account', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(NAME);
  await page.getByLabel('Email').fill(organiserEmail());
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  // A new organiser can't reach the dashboard until they have an organization.
  await expect(page).toHaveURL('/organizations/new');
  await page.goto('/events');
  await expect(page).toHaveURL('/organizations/new');

  await page.getByLabel('Organisation name').fill(organizationName());
  await expect(page.getByLabel('Web address')).toHaveValue(/^riverside-\d+$/);
  await page.getByRole('button', { name: 'Create organisation' }).click();

  await expect(page.getByRole('heading', { name: 'Welcome, Playwright' })).toBeVisible();
  await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
  await page.context().storageState({ path: STORAGE_STATE });
});
