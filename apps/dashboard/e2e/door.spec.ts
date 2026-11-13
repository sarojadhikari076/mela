import { createEvent, expect, STORAGE_STATE, test } from './support';

test.describe('the door', () => {
  test.use({ storageState: STORAGE_STATE });

  test('adds a gate for some tickets, and puts door staff and a manager on it', async ({
    page,
  }) => {
    await createEvent(page, 'E2E Door');
    await page.goto(`${new URL(page.url()).pathname}/door`);
    await expect(page.getByRole('heading', { name: 'One way in' })).toBeVisible();

    await page.getByRole('button', { name: 'Add gate' }).click();
    await page.getByLabel('Name').fill('Main gate');
    await page.getByRole('button', { name: 'Add gate' }).last().click();
    await expect(page.getByRole('button', { name: 'Main gate actions' })).toBeVisible();
    await expect(page.getByText('Every ticket', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add someone' }).click();
    await page.getByRole('button', { name: /Who/ }).click();
    await page.getByRole('option', { name: /door@mela.com/ }).click();
    await page.getByRole('button', { name: 'Add to this event' }).click();
    await expect(page.getByText('door@mela.com', { exact: true })).toBeVisible();
    await expect(page.getByText('Any gate', { exact: true })).toBeVisible();

    // Managers run the whole event, so they're not asked for gates.
    await page.getByRole('button', { name: 'Add someone' }).click();
    await page.getByRole('button', { name: /Who/ }).click();
    await page.getByRole('option', { name: /manager@mela.com/ }).click();
    await expect(page.getByRole('dialog').getByLabel('Gates')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add to this event' }).click();
    await expect(page.getByText('manager@mela.com', { exact: true })).toBeVisible();
    await expect(page.getByText('Event manager', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Main gate actions' }).click();
    await page.getByRole('menuitem', { name: 'Close gate' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close gate' }).click();
    await expect(page.getByRole('heading', { name: 'One way in' })).toBeVisible();

    for (const person of ['Dee Door', 'Eve Manager']) {
      await page.getByRole('button', { name: `${person} actions` }).click();
      await page.getByRole('menuitem', { name: 'Take off this event' }).click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Take off this event' })
        .click();
      await expect(page.getByText(person, { exact: true })).toHaveCount(0);
    }

    await expect(page.getByRole('heading', { name: 'Nobody yet' })).toBeVisible();
  });
});
