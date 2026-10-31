import { expect, test, type Page } from '@playwright/test';

import { STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

/** Types into a segmented date field: day, month, year, hour, minute. */
async function fillDateTime(page: Page, label: string, digits: string) {
  await page.getByRole('group', { name: label }).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}

async function fillEvent(page: Page, name: string) {
  await page.getByLabel('Event name').fill(name);
  await page.getByLabel('Description').fill('Three days by the river.');
  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '040720272200');
  await page.getByLabel('Venue').fill('Riverside Park');
  await page.getByLabel('Address').fill('1 River Road');
  await page.getByLabel('City').fill('Bristol');
}

test('an organiser creates a draft, and it appears in the list', async ({ page }) => {
  const name = `Festival ${String(Date.now())}`;

  await page.goto('/events');
  await page.getByRole('link', { name: 'Create event' }).click();
  await fillEvent(page, name);
  await page.getByRole('button', { name: 'Create event' }).click();

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  await page.goto('/events');
  const row = page.getByRole('row', { name: new RegExp(name) });

  await expect(row).toContainText('2 Jul 2027, 19:00 BST');
  await expect(row).toContainText('Riverside Park, Bristol');
  await expect(row).toContainText('Draft');
});

test('the form explains what is missing or wrong', async ({ page }) => {
  await page.goto('/events/new');
  await page.getByRole('button', { name: 'Create event' }).click();

  await expect(page.getByText('Enter the event name')).toBeVisible();
  await expect(page.getByText('Choose when the event starts')).toBeVisible();

  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '010720271900');
  await page.getByRole('button', { name: 'Create event' }).click();

  await expect(page.getByText('End the event after it starts')).toBeVisible();
});

test('times stay as typed in the event timezone', async ({ page }) => {
  const name = `Paris ${String(Date.now())}`;

  await page.goto('/events/new');
  await fillEvent(page, name);
  await page.getByRole('group').filter({ hasText: 'Europe/London' }).click();
  await page.getByRole('searchbox', { name: 'Search timezones' }).fill('Paris');
  await page.getByRole('option', { name: 'Europe/Paris' }).click();
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  // The form still reads 19:00, because 19:00 in Paris was stored, not 19:00 in London.
  const starts = page.getByRole('group', { name: 'Starts' });

  await expect(starts.getByRole('spinbutton', { name: /hour/i })).toHaveText('19');

  await page.goto('/events');
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText(
    '2 Jul 2027, 19:00 CEST',
  );
});

test('saving an edit keeps the form usable for the next one', async ({ page }) => {
  const name = `Editable ${String(Date.now())}`;

  await page.goto('/events/new');
  await fillEvent(page, name);
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  for (const city of ['Bath', 'Leeds']) {
    await page.getByLabel('City').fill(city);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Event saved').last()).toBeVisible();
    await expect(page.getByLabel('City')).toHaveValue(city);
  }

  await page.reload();
  await expect(page.getByLabel('City')).toHaveValue('Leeds');
});

test('a second tab that saves late is told, and nothing is overwritten', async ({
  page,
  context,
}) => {
  const name = `Conflict ${String(Date.now())}`;

  await page.goto('/events/new');
  await fillEvent(page, name);
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  const stale = await context.newPage();

  await stale.goto(page.url());
  await expect(stale.getByLabel('City')).toHaveValue('Bristol');

  await page.getByLabel('City').fill('Bath');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Event saved').last()).toBeVisible();

  await stale.getByLabel('City').fill('Leeds');
  await stale.getByRole('button', { name: 'Save changes' }).click();
  await expect(stale.getByText('Someone else changed this event.')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('City')).toHaveValue('Bath');
});

test('an unknown event shows a helpful page inside the dashboard', async ({ page }) => {
  await page.goto('/events/019a3f0e-0000-7000-8000-000000000000');

  await expect(page.getByText("We couldn't find that event")).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
