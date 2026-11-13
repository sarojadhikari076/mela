import type { Page } from '@playwright/test';

import { expect, test, createEvent, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

async function openOptions(page: Page, name: string) {
  await createEvent(page, name);
  await page.getByRole('link', { name: 'Options', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No options yet' })).toBeVisible();
}

const row = (page: Page, name: string) => page.getByTestId(`option-${name}`);

test('a preset becomes an option with stock, and a ticket picks it up', async ({ page }) => {
  await openOptions(page, `E2E Options ${String(Date.now())}`);
  await page.getByRole('button', { name: 'T-shirt size' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add option' });

  await expect(drawer.getByLabel('Name', { exact: true })).toHaveValue('T-shirt size');
  await expect(
    drawer.getByRole('group', { name: 'Choice 6' }).getByLabel('Choice', { exact: true }),
  ).toHaveValue('XXL');

  const first = drawer.getByRole('group', { name: 'Choice 1' });
  const last = drawer.getByRole('group', { name: 'Choice 6' });

  await first.getByLabel('Stock').fill('25');
  await last.getByLabel('Extra cost (£)').fill('2');
  await drawer.getByRole('button', { name: 'Add option' }).click();
  await expect(drawer).toBeHidden();

  const option = row(page, 'T-shirt size');

  await expect(option).toContainText('XS (25 left)');
  await expect(option).toContainText('XXL +£2.00');
  await expect(option).toContainText('Not on any ticket yet');

  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await page.getByRole('button', { name: 'Add ticket to Merchandise' }).click();

  const ticket = page.getByRole('dialog', { name: 'Add to Merchandise' });

  await ticket.getByRole('textbox', { name: 'Name' }).fill('Tour T-Shirt');
  await ticket.getByLabel('Price (£)').fill('20');
  await ticket.getByLabel('Quantity').fill('100');
  await ticket.getByRole('tab', { name: 'Sales rules' }).click();
  await ticket.getByRole('group').filter({ hasText: 'Nothing extra' }).click();
  await page.getByRole('option', { name: /T-shirt size/ }).click();
  await page.keyboard.press('Escape');
  await ticket.getByRole('button', { name: 'Add ticket' }).click();
  await expect(ticket).toBeHidden();
  await expect(page.getByTestId('ticket-Tour T-Shirt')).toContainText('1 option');

  await page.getByRole('link', { name: 'Options', exact: true }).click();
  await expect(row(page, 'T-shirt size')).toContainText('On Tour T-Shirt');
});

test('an edit keeps its stock, and a removed option leaves the page', async ({ page }) => {
  await openOptions(page, `E2E Option Edit ${String(Date.now())}`);
  await page.getByRole('button', { name: 'Access requirements' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add option' });

  await expect(drawer.getByRole('switch', { name: /health data/ })).toBeChecked();
  await drawer.getByRole('group', { name: 'Choice 1' }).getByLabel('Stock').fill('20');
  await drawer.getByRole('button', { name: 'Add option' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Access requirements')).toContainText('Health data');

  await page.getByRole('button', { name: 'Access requirements actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  const editor = page.getByRole('dialog', { name: 'Edit option' });

  await editor
    .getByRole('group', { name: 'Choice 1' })
    .getByLabel('Choice', { exact: true })
    .fill('Wheelchair spaces');
  await editor.getByRole('button', { name: 'Remove choice 5' }).click();
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toBeHidden();
  await expect(row(page, 'Access requirements')).toContainText('Wheelchair spaces (20 left)');
  await expect(row(page, 'Access requirements')).not.toContainText('Assistance dog');

  await page.getByRole('button', { name: 'Access requirements actions' }).click();
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove option' }).click();
  await expect(page.getByRole('heading', { name: 'No options yet' })).toBeVisible();
});

test('the editor explains the rules before anything is saved', async ({ page }) => {
  await openOptions(page, `E2E Option Rules ${String(Date.now())}`);
  await page.getByRole('button', { name: 'Start from scratch' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add option' });

  await drawer.getByLabel('Name', { exact: true }).fill('Meal');

  const choice = drawer.getByRole('group', { name: 'Choice 1' });

  await choice.getByLabel('Choice', { exact: true }).fill('Three courses');
  await choice.getByLabel('Extra cost (£)').fill('0.20');
  await drawer.getByRole('button', { name: 'Add option' }).click();
  await expect(drawer.getByText('Charge nothing, or at least the minimum price')).toBeVisible();
  await expect(drawer.getByRole('alert')).toContainText('Check the fields marked in red');
  await expect(drawer.getByRole('alert')).toBeInViewport();

  await choice.getByLabel('Extra cost (£)').fill('10');
  // React Aria puts the real input behind the styled control, so Playwright reads the thing it
  // must click as covered. Forcing it is how HeroUI's switches and radios are driven in tests.
  // eslint-disable-next-line playwright/no-force-option -- React Aria's hidden input
  await drawer.getByRole('switch', { name: 'Required' }).click({ force: true });
  await drawer.getByRole('button', { name: 'Add option' }).click();
  await expect(drawer.getByRole('alert')).toContainText(
    'A required option needs a choice with no extra cost',
  );

  // eslint-disable-next-line playwright/no-force-option -- React Aria's hidden input, as above
  await drawer.getByRole('radio', { name: 'Buyers type an answer' }).click({ force: true });
  await expect(drawer.getByRole('group', { name: 'Choice 1' })).toBeHidden();
  await drawer.getByRole('button', { name: 'Add option' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Meal')).toContainText('Typed answer');
});
