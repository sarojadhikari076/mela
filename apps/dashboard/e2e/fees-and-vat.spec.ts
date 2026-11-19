import type { Page } from '@playwright/test';

import { expect, test, createEvent, FINANCE, signIn, STORAGE_STATE, openEventTab } from './support';

/** The settings form's one save bar, which appears once something changes (decision 766). */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });

test.describe('as the owner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('the fee can be moved to the organiser, and is recorded', async ({ page }) => {
    const name = `E2E Fees ${String(Date.now())}`;

    await createEvent(page, name);
    await openEventTab(page, 'Settings');
    await page.getByRole('tab', { name: 'Sales rules' }).click();

    await expect(page.getByText('buyers pay £20.65 and you receive £20.00')).toBeVisible();
    await page.getByRole('button', { name: /Mela fee/ }).click();
    await page.getByRole('option', { name: 'Taken from your price' }).click();
    await expect(page.getByText('buyers pay £20.00 and you receive £19.35')).toBeVisible();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Event saved')).toBeVisible();
    // The fee lives in Settings now that the overview has no details panel (746).
    await page.reload();
    await page.getByRole('tab', { name: 'Sales rules' }).click();
    await expect(page.getByRole('button', { name: /Mela fee/ })).toContainText(
      'Taken from your price',
    );

    await page.goto('/audit-log?category=EVENTS');
    await expect(
      page.getByText(`Changed the fee on ${name} from added to the buyer’s price`),
    ).toBeVisible();
  });

  test('VAT settings are checked and saved', async ({ page }) => {
    await page.goto('/settings/tax');

    const number = page.getByRole('textbox', { name: 'VAT number' });

    await expect(number).toHaveValue(/^GB[0-9]{9}$/);
    await number.fill('12345');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Enter a VAT number like GB123456789')).toBeVisible();

    await number.fill('gb 123 4567 89');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(number).toHaveValue('GB123456789');
    await expect(page.getByText('a £24.00 ticket contains £4.00')).toBeVisible();
  });
});

test.describe('as finance', () => {
  test('VAT settings can be read and not changed', async ({ page }) => {
    await signIn(page, FINANCE);
    await page.goto('/settings/tax');
    await expect(page.getByText('Only owners and admins can change this.')).toBeVisible();
    await expect(page.getByRole('switch', { name: "We're VAT registered" })).toBeHidden();
  });
});
