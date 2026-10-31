import { expect, test } from '@playwright/test';

import { NAME, organizationName, organiserEmail, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

test('the team page lists the owner', async ({ page }) => {
  await page.goto('/team');

  const row = page.getByRole('row', { name: new RegExp(NAME) });

  await expect(row).toContainText(organiserEmail());
  await expect(row).toContainText('Owner');
});

test('settings shows the organisation and the role', async ({ page }) => {
  await page.goto('/settings');

  await expect(page.getByLabel('Organisation name')).toHaveValue(organizationName());
  await expect(page.getByLabel('Your role')).toHaveValue('Owner');
});

test('a taken web address is explained on the field', async ({ page }) => {
  await page.goto('/organizations/new');
  await page.getByLabel('Organisation name').fill(organizationName());
  await page.getByRole('button', { name: 'Create organisation' }).click();

  await expect(page.getByText('That web address is taken. Try another.')).toBeVisible();
  await expect(page).toHaveURL('/organizations/new');
});

test('a second organisation can be created and switched between', async ({ page }) => {
  const second = `Second ${organizationName()}`;

  await page.goto('/');
  await page.getByRole('button', { name: /Switch organisation/ }).click();
  await page.getByRole('menuitem', { name: 'New organisation' }).click();
  await expect(page).toHaveURL('/organizations/new');

  await page.getByLabel('Organisation name').fill(second);
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await expect(page.getByText(`You're managing ${second}.`)).toBeVisible();

  await page.getByRole('button', { name: /Switch organisation/ }).click();
  await page.getByRole('menuitem', { name: organizationName(), exact: true }).click();
  await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(`You're managing ${organizationName()}.`)).toBeVisible();
});
