import { expect, STORAGE_STATE, test } from './support';

const SHOTS = 'test-results/screenshots';

/**
 * The console's saait dates (decisions 665 and 676), as a platform admin: BS 2083 ships loaded,
 * and a year is entered a month at a time from the patro. BS 2084 is written here, so 2083 stays
 * as every environment has it.
 */
test.describe('saait dates in the console', () => {
  test.use({ storageState: STORAGE_STATE });

  test('BS 2083 ships with its marriage dates, Mangsir’s eight among them', async ({ page }) => {
    await page.goto('/platform/saait?year=2083');
    await expect(page.getByRole('heading', { level: 1, name: 'Saait dates' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('41 marriage · 0 bratabandha · 0 pasni')).toBeVisible();

    const mangsir = page.getByRole('list', { name: 'Mangsir 2083' });

    await expect(mangsir.getByRole('listitem')).toHaveCount(8);
    await expect(mangsir.getByRole('listitem').first()).toContainText('9Wed 25 Nov');
    await page.screenshot({ fullPage: true, path: `${SHOTS}/p1c-saait-desktop.png` });
  });

  test('enters a month’s days, refuses one the month lacks, and takes one off', async ({
    page,
  }) => {
    await page.goto('/platform/saait?year=2083');
    await page
      .getByRole('navigation', { name: 'Years' })
      .getByRole('link', { name: 'BS 2084' })
      .click();
    await expect(page.getByRole('heading', { name: 'BS 2084' })).toBeVisible();

    await page.getByRole('button', { name: 'Add dates' }).click();

    const sheet = page.getByRole('dialog', { name: 'Add saait dates to BS 2084' });

    await sheet.getByRole('button', { name: /Month/ }).click();
    await page.getByRole('option', { name: /^Mangsir/ }).click();
    // No Mangsir has 32 days: the server finds each day's AD date and refuses this one.
    await sheet.getByLabel('Days').fill('9, 10 32');
    await sheet.getByRole('button', { name: 'Add the dates' }).click();
    await expect(sheet.getByText('Mangsir 2084 has no day 32')).toBeVisible();

    await sheet.getByLabel('Days').fill('9, 10');
    await sheet.getByRole('button', { name: 'Add the dates' }).click();
    await expect(page.getByText('Added 2 marriage dates')).toBeVisible();

    const mangsir = page.getByRole('list', { name: 'Mangsir 2084' });

    await expect(mangsir.getByRole('listitem')).toHaveCount(2);

    await page.getByRole('button', { name: 'Take off 9 Mangsir 2084, marriage' }).click();
    await page.getByRole('alertdialog').getByLabel('Why?').fill('The patro moved this day');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Take it off' }).click();
    await expect(page.getByText('9 Mangsir 2084 is off the list')).toBeVisible();
    await expect(mangsir.getByRole('listitem')).toHaveCount(1);
  });
});
