import { createEvent, expect, STORAGE_STATE, test } from './support';

test.describe('the door', () => {
  test.use({ storageState: STORAGE_STATE });

  test('adds a gate for some tickets, and puts door staff on it', async ({ page }) => {
    await createEvent(page, 'E2E Door');
    await page.goto(`${new URL(page.url()).pathname}/door`);
    await expect(page.getByRole('heading', { name: 'One way in' })).toBeVisible();

    await page.getByRole('button', { name: 'Add gate' }).click();
    await page.getByLabel('Name').fill('Main gate');
    await page.getByRole('button', { name: 'Add gate' }).last().click();
    await expect(page.getByRole('button', { name: 'Close Main gate' })).toBeVisible();
    await expect(page.getByText('Every ticket', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add door staff' }).click();
    await page.getByRole('button', { name: /Who/ }).click();
    await page.getByRole('option', { name: /door@ticketpulse.com/ }).click();
    await page.getByRole('button', { name: 'Add to the door' }).click();
    await expect(page.getByText('door@ticketpulse.com', { exact: true })).toBeVisible();
    await expect(page.getByText('Any gate', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Close Main gate' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close gate' }).click();
    await expect(page.getByRole('heading', { name: 'One way in' })).toBeVisible();

    await page.getByRole('button', { name: /Take .* off the door/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Take off the door' }).click();
    await expect(page.getByRole('heading', { name: 'Nobody yet' })).toBeVisible();
  });
});
