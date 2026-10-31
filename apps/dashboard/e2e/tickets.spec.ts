import type { Page } from '@playwright/test';

import { expect, test, createEvent, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

async function addPool(page: Page, name: string, capacity: string) {
  await page.getByRole('button', { name: 'Add pool' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add capacity pool' });

  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Capacity').fill(capacity);
  await dialog.getByRole('button', { name: 'Add pool' }).click();
  await expect(dialog).toBeHidden();
}

async function openTickets(page: Page, name: string) {
  await createEvent(page, name);
  await page.getByRole('link', { name: 'Tickets' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Capacity pools' })).toBeVisible();
}

test('a first-time organiser is guided from a pool to an all-in price', async ({ page }) => {
  await openTickets(page, `E2E Pricing ${String(Date.now())}`);

  await expect(page.getByText('Add a capacity pool first')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add ticket' })).toBeDisabled();

  await addPool(page, 'General admission', '500');
  await expect(page.getByRole('row', { name: /General admission/ })).toContainText('500');

  await page.getByRole('button', { name: 'Add ticket' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add ticket' });

  await dialog.getByLabel('Name').fill('Weekend Pass');
  await dialog.getByLabel('Price (£)').fill('20');

  // The only pool is already ticked, and the fee shows before saving.
  await expect(dialog.getByRole('checkbox', { name: 'General admission' })).toBeChecked();
  await expect(dialog.getByText('Buyers pay £20.65. You receive £20.00')).toBeVisible();

  await dialog.getByRole('button', { name: 'Add ticket' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('row', { name: /Weekend Pass/ });

  await expect(row).toContainText('£20.00');
  await expect(row).toContainText('£20.65');
  await expect(row).toContainText('General admission');
});

test('a free ticket hides the price and costs nothing', async ({ page }) => {
  await openTickets(page, `E2E Free ${String(Date.now())}`);
  await addPool(page, 'Guests', '20');
  await page.getByRole('button', { name: 'Add ticket' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add ticket' });

  await dialog.getByLabel('Name').fill('Guest');
  await dialog.getByText('Free', { exact: true }).click();

  await expect(dialog.getByLabel('Price (£)')).toBeHidden();
  await expect(dialog.getByText('Buyers pay £0.00')).toBeVisible();

  await dialog.getByRole('button', { name: 'Add ticket' }).click();
  await expect(page.getByRole('row', { name: /Guest/ }).last()).toContainText('£0.00');
});

test('prices are checked as they are typed', async ({ page }) => {
  await openTickets(page, `E2E Validation ${String(Date.now())}`);
  await addPool(page, 'General admission', '10');
  await page.getByRole('button', { name: 'Add ticket' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add ticket' });
  const price = dialog.getByLabel('Price (£)');
  const submit = dialog.getByRole('button', { name: 'Add ticket' });

  await dialog.getByLabel('Name').fill('Bad');
  await price.fill('12.345');
  await submit.click();
  await expect(dialog.getByText('Enter an amount, like 12.50')).toBeVisible();

  await price.fill('0.10');
  await expect(dialog.getByText('Charge at least £0.50')).toBeVisible();
});

test('a ticket can be edited, and the new price is recalculated', async ({ page }) => {
  await openTickets(page, `E2E Edit ${String(Date.now())}`);
  await addPool(page, 'General admission', '10');
  await page.getByRole('button', { name: 'Add ticket' }).click();

  const add = page.getByRole('dialog', { name: 'Add ticket' });

  await add.getByLabel('Name').fill('Day Pass');
  await add.getByLabel('Price (£)').fill('20');
  await add.getByRole('button', { name: 'Add ticket' }).click();
  await expect(add).toBeHidden();

  await page.getByRole('button', { name: 'Edit Day Pass' }).click();

  const edit = page.getByRole('dialog', { name: 'Edit ticket' });

  await expect(edit.getByLabel('Price (£)')).toHaveValue('20.00');
  await edit.getByLabel('Price (£)').fill('30');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();

  await expect(page.getByRole('row', { name: /Day Pass/ })).toContainText('£30.80');
});

test('a pool capacity can be changed', async ({ page }) => {
  await openTickets(page, `E2E Capacity ${String(Date.now())}`);
  await addPool(page, 'General admission', '10');

  await page.getByRole('button', { name: 'Edit General admission' }).click();

  const dialog = page.getByRole('dialog', { name: 'Edit capacity pool' });

  await dialog.getByLabel('Capacity').fill('not a number');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByText('Enter a whole number')).toBeVisible();

  await dialog.getByLabel('Capacity').fill('25');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('row', { name: /General admission/ })).toContainText('25');
});
