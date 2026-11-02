import type { Page } from '@playwright/test';

import { expect, test, createEvent, openEvent, signIn, STORAGE_STATE } from './support';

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

test.describe('as door staff', () => {
  test('codes stay hidden', async ({ page }) => {
    await signIn(page, DOOR);
    await openEvent(page, 'Riverside Festival 2027');
    await page.getByRole('link', { name: 'Promotions', exact: true }).first().click();

    await expect(page.getByText("Your role can't see promo codes")).toBeVisible();
    await expect(page.getByText('FRIENDS10')).toBeHidden();
  });
});
