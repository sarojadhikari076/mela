import type { Page } from '@playwright/test';

import {
  chooseFilter,
  createEvent,
  expect,
  openEvent,
  signIn,
  STORAGE_STATE,
  test,
} from './support';

const DOOR = { email: 'door@ticketpulse.com', password: 'Admin@123' };

async function openPromotions(page: Page) {
  await page.getByRole('link', { name: 'Promotions', exact: true }).first().click();
  await expect(
    page
      .getByRole('searchbox', { name: 'Search codes' })
      .or(page.getByRole('heading', { name: 'No promo codes yet' })),
  ).toBeVisible();
}

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a code is added, edited, paused and deleted', async ({ page }) => {
    await createEvent(page, `E2E Promo ${String(Date.now())}`);
    await openPromotions(page);
    await expect(page.getByText('No promo codes yet')).toBeVisible();

    await page.getByRole('button', { name: 'Add promo code' }).click();

    const drawer = page.getByRole('dialog', { name: 'Add promo code' });

    await drawer.getByRole('textbox', { name: 'Code' }).fill('summer25');
    await drawer.getByRole('textbox', { name: 'Percentage off' }).fill('150');
    await drawer.getByRole('button', { name: 'Add promo code' }).click();
    await expect(drawer.getByText('A discount can’t be more than 100%')).toBeVisible();

    await drawer.getByRole('textbox', { name: 'Percentage off' }).fill('12.5');
    await drawer.getByRole('textbox', { name: 'Total uses' }).fill('50');
    await drawer.getByRole('button', { name: 'Add promo code' }).click();
    await expect(drawer).toBeHidden();

    const row = page.getByRole('row', { name: /SUMMER25/ });

    await expect(row).toContainText('12.5% off');
    await expect(row).toContainText('Every ticket');
    await expect(row).toContainText('0 of 50');
    await expect(row).toContainText('Active');

    await page.getByRole('button', { name: 'Actions for SUMMER25' }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();

    const editor = page.getByRole('dialog', { name: 'Edit SUMMER25' });

    await editor.getByText('Active', { exact: true }).click();
    await editor.getByRole('button', { name: 'Save changes' }).click();
    await expect(row).toContainText('Paused');

    await page.getByRole('button', { name: 'Actions for SUMMER25' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete code' }).click();
    await expect(page.getByText('No promo codes yet')).toBeVisible();

    await page.goto('/audit-log?category=PROMOTIONS');
    await expect(
      page.getByRole('row', { name: /Deleted promo code SUMMER25/ }).first(),
    ).toBeVisible();
  });

  test('a used code keeps its terms, and can’t be deleted', async ({ page }) => {
    await openEvent(page, 'Riverside Festival 2027');
    await openPromotions(page);

    const row = page.getByRole('row', { name: /FRIENDS10/ });

    await expect(row).toContainText('14 of 200');
    await page.getByRole('button', { name: 'Actions for FRIENDS10' }).click();
    await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.getByRole('menuitem', { name: 'Edit' }).click();

    const editor = page.getByRole('dialog', { name: 'Edit FRIENDS10' });

    await expect(editor.getByText('its name and discount are locked')).toBeVisible();
    await expect(editor.getByRole('textbox', { name: 'Code' })).toBeDisabled();
  });
});

test.describe('in bulk', () => {
  test.use({ storageState: STORAGE_STATE });

  test('codes are generated, downloaded, filtered and paused together', async ({ page }) => {
    await createEvent(page, `E2E Batch ${String(Date.now())}`);
    await openPromotions(page);
    await page.getByRole('button', { name: 'Generate codes' }).click();

    const drawer = page.getByRole('dialog');

    await drawer.getByLabel('Batch name').fill('Street team');
    await drawer.getByLabel('Prefix').fill('street');
    await drawer.getByLabel('How many').fill('5000');
    await drawer.getByRole('textbox', { name: 'Percentage off' }).fill('20');
    await drawer.getByRole('button', { name: 'Generate promo codes' }).click();
    await expect(drawer.getByText('Generate up to 2,000 at a time')).toBeVisible();

    await drawer.getByLabel('How many').fill('30');
    await drawer.getByRole('button', { name: 'Generate promo codes' }).click();
    await expect(drawer.getByRole('heading', { name: '30 codes ready' })).toBeVisible();

    const download = page.waitForEvent('download');

    await drawer.getByRole('button', { name: 'Download codes' }).click();
    expect((await download).suggestedFilename()).toBe('promo-codes-street-team.csv');

    await drawer.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText(/^STREET-/)).toHaveCount(25);
    await expect(page.getByText('1–25 of 30')).toBeVisible();

    await chooseFilter(page, 'Filter by batch', 'Street team (30)');
    await expect(page).toHaveURL(/batch=Street/);

    await page.getByRole('button', { name: 'This batch' }).click();
    await page.getByRole('menuitem', { name: 'Pause every code' }).click();
    await expect(page.getByText('Street team paused')).toBeVisible();
    await expect(page.getByRole('row').getByText('Paused')).toHaveCount(25);
  });
});

test.describe('as door staff', () => {
  test('codes stay hidden', async ({ page }) => {
    await signIn(page, DOOR);
    await openEvent(page, 'Riverside Festival 2027');
    await page.getByRole('link', { name: 'Promotions', exact: true }).first().click();

    await expect(page.getByText("Your role can't see promo codes")).toBeVisible();
    await expect(page.getByText('FRIENDS10')).toBeHidden();
  });
});
