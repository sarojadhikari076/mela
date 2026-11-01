import type { Page } from '@playwright/test';

import { expect, test, FINANCE, openEvent, signIn, STORAGE_STATE } from './support';

async function openPreview(page: Page) {
  await page.getByRole('link', { name: 'Preview', exact: true }).first().click();
  await expect(page.getByRole('region', { name: 'Preview of your event page' })).toBeVisible();
}

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('the preview follows what is typed and shows all-in prices', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await openPreview(page);

    const preview = page.getByRole('region', { name: 'Preview of your event page' });

    await expect(preview.getByRole('heading', { name: 'Riverside Festival 2027' })).toBeVisible();
    await expect(preview.getByText('From £122.15, all fees included')).toBeVisible();
    await expect(preview.getByText("Tickets can't be bought", { exact: false })).toBeVisible();

    await page.getByLabel('Event name').fill('A Name Nobody Saved');
    await expect(preview.getByRole('heading', { name: 'A Name Nobody Saved' })).toBeVisible();

    await page.reload();
    await expect(preview.getByRole('heading', { name: 'Riverside Festival 2027' })).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('the preview can be seen, with nothing to edit', async ({ page }) => {
    await signIn(page, FINANCE);
    await openEvent(page, 'Riverside Festival 2027');
    await openPreview(page);
    await expect(page.getByLabel('Event name')).toBeHidden();
  });
});
